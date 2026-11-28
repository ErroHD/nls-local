// Team secrets the worker needs at render time. Today: the Anthropic API key the team pastes into the
// app (Settings -> public.studio_secrets, name 'anthropic_api_key', column value; supabase/schema-v8.sql).
// The table is service-role only: the worker reads it with SUPABASE_SECRET_KEY, the app can only set it.
// Rules: env ANTHROPIC_API_KEY wins; the value is cached for a few minutes; it is never logged, never
// put into an error message and never returned in a log line (only "set" / "not set").

const NAME = 'anthropic_api_key'
export const KEY_TTL_MS = 5 * 60_000 // a key pasted in Settings is picked up within 5 minutes
export const MISS_TTL_MS = 60_000 // "no key" is re-checked every minute

const cache = new Map() // source id -> { value: string | null, at: number }

const clean = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null)

/** Forget the cached key (all sources), e.g. after the API answered 401 for it. */
export function forgetAnthropicKey() {
  cache.clear()
}

function sourceId(src) {
  if (!src) return 'none'
  if (typeof src.supabaseUrl === 'string') return `url:${src.supabaseUrl}`
  return 'db'
}

/** Reads the secret row; returns the value or null. Throws on transport / HTTP errors (without the key). */
async function readRow(src, fetchImpl) {
  // 1. a client that knows the secrets table itself (duck-typed, for a future db.getSecret)
  if (typeof src.getSecret === 'function') return clean(await src.getSecret(NAME))
  // 2. a supabase-js client created with the service-role key
  if (typeof src.from === 'function') {
    const { data, error } = await src.from('studio_secrets').select('value').eq('name', NAME).maybeSingle()
    if (error) throw new Error(`Supabase: ${String(error.message || 'Fehler').slice(0, 120)}`)
    return clean(data?.value)
  }
  // 3. plain { supabaseUrl, secret } (worker/lib/env.mjs) -> PostgREST
  if (typeof src.supabaseUrl === 'string' && typeof src.secret === 'string' && src.supabaseUrl && src.secret) {
    const url = `${src.supabaseUrl.replace(/\/+$/, '')}/rest/v1/studio_secrets?select=value&name=eq.${NAME}&limit=1`
    const res = await fetchImpl(url, {
      headers: { apikey: src.secret, Authorization: `Bearer ${src.secret}` },
      signal: AbortSignal.timeout(15_000),
    })
    if (!res.ok) throw new Error(`Supabase ${res.status}`)
    const rows = await res.json()
    return clean(Array.isArray(rows) ? rows[0]?.value : null)
  }
  return null
}

/**
 * The Anthropic API key, or null when none is set (the director is then skipped).
 * @param src  the worker's db client (getSecret() or supabase-js from()) or { supabaseUrl, secret }
 * @param opts { env, fetchImpl, now, log } for tests; log gets one line without the key on errors
 */
export async function getAnthropicKey(src, { env = process.env, fetchImpl = globalThis.fetch, now = Date.now, log = () => {} } = {}) {
  const fromEnv = clean(env?.ANTHROPIC_API_KEY)
  if (fromEnv) return fromEnv
  if (!src) return null
  const id = sourceId(src)
  const hit = cache.get(id)
  const t = now()
  if (hit && t - hit.at < (hit.value ? KEY_TTL_MS : MISS_TTL_MS)) return hit.value
  try {
    const value = await readRow(src, fetchImpl)
    cache.set(id, { value, at: t })
    return value
  } catch (err) {
    // keep serving a key we already had (Supabase hiccup), else report "no key" for a minute
    log(`secrets: Anthropic-Schlüssel nicht lesbar (${String(err?.message || err).slice(0, 80)})`)
    const value = hit?.value ?? null
    cache.set(id, { value, at: t })
    return value
  }
}
