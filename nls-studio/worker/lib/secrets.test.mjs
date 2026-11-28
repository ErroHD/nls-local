import { beforeEach, describe, expect, test } from 'vitest'
import { forgetAnthropicKey, getAnthropicKey, KEY_TTL_MS, MISS_TTL_MS } from './secrets.mjs'

const KEY = 'sk-ant-api03-SECRET-test-value'
const src = { supabaseUrl: 'https://x.supabase.co/', secret: 'service-role' }

function fakeFetch(rows, calls) {
  return async (url, init) => {
    calls.push({ url: String(url), headers: init?.headers })
    return new Response(JSON.stringify(rows()), { status: 200, headers: { 'Content-Type': 'application/json' } })
  }
}

describe('getAnthropicKey', () => {
  beforeEach(() => forgetAnthropicKey())

  test('env ANTHROPIC_API_KEY wins and Supabase is not asked', async () => {
    const calls = []
    const k = await getAnthropicKey(src, { env: { ANTHROPIC_API_KEY: ' env-key ' }, fetchImpl: fakeFetch(() => [{ value: KEY }], calls) })
    expect(k).toBe('env-key')
    expect(calls).toHaveLength(0)
  })

  test('reads public.studio_secrets with the service-role key and caches it for a few minutes', async () => {
    const calls = []
    let now = 1_000_000
    let rows = [{ value: ` ${KEY} ` }]
    const opts = { env: {}, fetchImpl: fakeFetch(() => rows, calls), now: () => now }
    expect(await getAnthropicKey(src, opts)).toBe(KEY)
    expect(calls[0].url).toBe('https://x.supabase.co/rest/v1/studio_secrets?select=value&name=eq.anthropic_api_key&limit=1')
    expect(calls[0].headers.Authorization).toBe('Bearer service-role')
    rows = [{ value: 'sk-ant-new' }]
    now += KEY_TTL_MS - 1
    expect(await getAnthropicKey(src, opts)).toBe(KEY) // cached
    expect(calls).toHaveLength(1)
    now += 2
    expect(await getAnthropicKey(src, opts)).toBe('sk-ant-new') // TTL over: the replaced key is read
    expect(calls).toHaveLength(2)
  })

  test('no row -> null, re-checked after a minute; forgetAnthropicKey() drops the cache', async () => {
    const calls = []
    let now = 0
    let rows = []
    const opts = { env: {}, fetchImpl: fakeFetch(() => rows, calls), now: () => now }
    expect(await getAnthropicKey(src, opts)).toBeNull()
    rows = [{ value: KEY }]
    expect(await getAnthropicKey(src, opts)).toBeNull()
    now += MISS_TTL_MS
    expect(await getAnthropicKey(src, opts)).toBe(KEY)
    forgetAnthropicKey()
    rows = [{ value: 'other' }]
    expect(await getAnthropicKey(src, opts)).toBe('other')
  })

  test('a Supabase error keeps the last key and never logs it', async () => {
    let now = 0
    let fail = false
    const lines = []
    const fetchImpl = async () => (fail ? new Response('{"message":"boom"}', { status: 500 }) : new Response(JSON.stringify([{ value: KEY }]), { status: 200 }))
    const opts = { env: {}, fetchImpl, now: () => now, log: (l) => lines.push(l) }
    expect(await getAnthropicKey(src, opts)).toBe(KEY)
    fail = true
    now += KEY_TTL_MS + 1
    expect(await getAnthropicKey(src, opts)).toBe(KEY)
    expect(lines).toHaveLength(1)
    expect(lines.join('\n')).not.toContain(KEY)
    expect(lines.join('\n')).not.toContain('service-role')
  })

  test('supabase-js style client and getSecret() clients work too; no source -> null', async () => {
    const sb = { from: (t) => ({ select: () => ({ eq: (c, v) => ({ maybeSingle: async () => ({ data: t === 'studio_secrets' && c === 'name' && v === 'anthropic_api_key' ? { value: KEY } : null, error: null }) }) }) }) }
    expect(await getAnthropicKey(sb, { env: {} })).toBe(KEY)
    forgetAnthropicKey()
    expect(await getAnthropicKey({ getSecret: async (n) => (n === 'anthropic_api_key' ? 'k2' : null) }, { env: {} })).toBe('k2')
    expect(await getAnthropicKey(null, { env: {} })).toBeNull()
  })
})
