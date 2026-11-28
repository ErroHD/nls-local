// npm run local: builds the site for local mode when needed, then starts the local server (site + API + Studio + worker).
//   npm run local -- --build-only   only build
//   NLS_REBUILD=1 npm run local     build even when the build is current
import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { SITE_DIR, STUDIO_APP } from './lib/config.mjs'

const say = (m) => process.stdout.write(`${m}\n`)

/** Newest modification time below `dir` (sources of the site). */
function newest(dir) {
  let t = 0
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) t = Math.max(t, newest(p))
    else t = Math.max(t, statSync(p).mtimeMs)
  }
  return t
}

function needsBuild() {
  if (process.env.NLS_REBUILD === '1') return true
  const index = path.join(SITE_DIR, 'index.html')
  if (!existsSync(index)) return true
  const built = statSync(index).mtimeMs
  return [path.join(STUDIO_APP, 'src'), path.join(STUDIO_APP, 'shared'), path.join(STUDIO_APP, 'public'), path.join(STUDIO_APP, 'index.html')].some((p) => existsSync(p) && (statSync(p).isDirectory() ? newest(p) : statSync(p).mtimeMs) > built)
}

const vite = path.join(STUDIO_APP, 'node_modules', 'vite', 'bin', 'vite.js')
if (!existsSync(vite)) {
  say('Die Node-Pakete fehlen: im Ordner nls-studio einmal "npm ci" ausführen (danach "npm run local").')
  process.exit(1)
}

if (needsBuild()) {
  say('Baue die Seite (lokaler Modus) …')
  const env = { ...process.env, VITE_LOCAL: '1' }
  for (const k of Object.keys(env)) if (k.startsWith('VITE_SUPABASE') || k === 'VITE_MOCK') delete env[k]
  const r = spawnSync(process.execPath, [vite, 'build', '--outDir', SITE_DIR, '--emptyOutDir', '--logLevel', 'warn'], { cwd: STUDIO_APP, env, stdio: 'inherit' })
  if (r.status !== 0) {
    say('Der Bau der Seite ist fehlgeschlagen (siehe oben).')
    process.exit(1)
  }
}
if (process.argv.includes('--build-only')) process.exit(0)
await import('./server.mjs')
