import { readFileSync } from 'node:fs'

/** Minimal KEY=VALUE parser. Values are never logged. Existing process.env wins. */
export function loadEnv(file) {
  let text = ''
  try {
    text = readFileSync(file, 'utf8')
  } catch {
    throw new Error(`.env nicht gefunden (${file})`)
  }
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue
    const eq = line.indexOf('=')
    if (eq < 1) continue
    const key = line.slice(0, eq).trim().replace(/^export\s+/, '')
    let val = line.slice(eq + 1).trim()
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) val = val.slice(1, -1)
    if (process.env[key] === undefined) process.env[key] = val
  }
  const need = ['SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'STUDIO_URL', 'STUDIO_DIR']
  return {
    /** Names (never values) of required keys that are absent or empty. */
    missing: need.filter((k) => !process.env[k]),
    supabaseUrl: (process.env.SUPABASE_URL ?? '').replace(/\/+$/, ''),
    secret: process.env.SUPABASE_SECRET_KEY ?? '',
    studioUrl: (process.env.STUDIO_URL || 'http://localhost:5180').replace(/\/+$/, ''),
    studioDir: process.env.STUDIO_DIR ?? '',
    // The Studio writes renders to <STUDIO_ROOT>/output; STUDIO_ROOT defaults to the folder above studio/.
    studioRoot: process.env.STUDIO_ROOT || null,
  }
}
