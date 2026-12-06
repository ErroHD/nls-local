#!/usr/bin/env node
// Sets up Erik's viral package in <NLS_HOME>/Viral-Vorlagen/NLS-Viral-Slideshow-Format (the worker renders the viral
// format from there, worker.mjs renderViralJob; without it the older generator runs).
//   node install/viral-paket.mjs            einrichten (still, wenn alles passt)
//   node install/viral-paket.mjs --status   nur zeigen, ob es bereit ist (Exit 0 bereit, 1 nicht)
//
// The material (fonts, face model, sounds, clip/photo tags, sRGB photos) comes with the material update (delta
// "…-viral-paket", nls-kit clipsync/viral-local.mjs). The code that changes (render.mjs, remix.mjs, vorlagen/*.json)
// comes from this program (nls-studio/local/viral-paket, every .mjs there) and is copied in on every run, so program updates reach it.
// renderer/node_modules: a link to nls-studio/node_modules (it has @napi-rs/canvas and emoji-datasource-apple, ~150 MB
// not loaded twice), else `npm install` in renderer/. A custom NLS_ASSETS gets the absolute clip root in tests/clips.json.
// Idempotent, quick when nothing changed. Exit 0 also when the material has not arrived yet.
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { nlsAssets, nlsHome, ok, ROOT, say, warn } from './lib/common.mjs'

export const paketDir = (home = nlsHome()) => process.env.NLS_VIRAL_PAKET && process.env.NLS_VIRAL_PAKET !== 'off' ? path.resolve(process.env.NLS_VIRAL_PAKET) : path.join(home, 'Viral-Vorlagen', 'NLS-Viral-Slideshow-Format')
const CODE = path.join(ROOT, 'nls-studio', 'local', 'viral-paket')
const DEPS = ['@napi-rs/canvas', 'emoji-datasource-apple']

const same = (a, b) => existsSync(b) && readFileSync(a).equals(readFileSync(b))
/** Copies a file only when its content differs; true when it wrote. */
function sync(from, to) {
  if (same(from, to)) return false
  mkdirSync(path.dirname(to), { recursive: true })
  copyFileSync(from, to)
  return true
}

/** The program's code into the package: render.mjs + remix.mjs into renderer/, the templates into vorlagen/. */
export function syncCode(paket, code = CODE) {
  let n = 0
  // every .mjs of the program folder (render.mjs, remix.mjs, beats.mjs once it lives there too)
  const mjs = existsSync(code) ? readdirSync(code).filter((f) => f.endsWith('.mjs') && !f.endsWith('.test.mjs')) : []
  for (const f of mjs) if (sync(path.join(code, f), path.join(paket, 'renderer', f))) n++
  const vDir = path.join(code, 'vorlagen')
  if (existsSync(vDir)) for (const f of readdirSync(vDir).filter((x) => x.endsWith('.json'))) if (sync(path.join(vDir, f), path.join(paket, 'vorlagen', f))) n++
  return n
}

const hasDeps = (nm) => DEPS.every((d) => existsSync(path.join(nm, ...d.split('/'), 'package.json')))

/** renderer/node_modules: link to the program's packages, else its own npm install. */
export function ensureModules(paket, studioModules = path.join(ROOT, 'nls-studio', 'node_modules')) {
  const nm = path.join(paket, 'renderer', 'node_modules')
  if (hasDeps(nm)) return 'da'
  // a dangling link (program moved, npm ci running) or an empty folder: replace it
  try { if (lstatSync(nm)) rmSync(nm, { recursive: true, force: true }) } catch { /* not there */ }
  if (hasDeps(studioModules)) {
    try {
      symlinkSync(studioModules, nm, process.platform === 'win32' ? 'junction' : 'dir')
      if (hasDeps(nm)) return 'verlinkt'
      rmSync(nm, { recursive: true, force: true })
    } catch { /* no links on this disk: install below */ }
  }
  const r = spawnSync('npm', ['install', '--no-audit', '--no-fund', '--omit=dev'], { cwd: path.join(paket, 'renderer'), stdio: 'inherit', shell: true, timeout: 15 * 60_000 })
  return r.status === 0 && hasDeps(nm) ? 'installiert' : null
}

/** tests/clips.json: the shipped root is relative (<NLS_HOME>/assets/media/anonym); a custom NLS_ASSETS gets its own. */
export function fixClipRoot(paket, home = nlsHome(), assets = nlsAssets()) {
  const f = path.join(paket, 'tests', 'clips.json')
  if (!existsSync(f)) return false
  const j = JSON.parse(readFileSync(f, 'utf8'))
  const want = path.resolve(assets) === path.resolve(home, 'assets') ? '../../../assets/media/anonym' : path.join(assets, 'media', 'anonym').replace(/\\/g, '/')
  if (j.root === want) return false
  j.root = want
  writeFileSync(f, JSON.stringify(j, null, 1))
  return true
}

/** The material is there when the delta's renderer parts and the tags arrived. */
export const materialThere = (paket) => ['renderer/beats.mjs', 'renderer/package.json', 'tests/clips.json', 'tests/fotos.json'].every((f) => existsSync(path.join(paket, ...f.split('/'))))
export const ready = (paket) => materialThere(paket) && existsSync(path.join(paket, 'renderer', 'remix.mjs')) && hasDeps(path.join(paket, 'renderer', 'node_modules'))

function main() {
  const paket = paketDir()
  if (process.env.NLS_VIRAL_PAKET === 'off') return say('Viral-Paket ist ausgeschaltet (NLS_VIRAL_PAKET=off).')
  if (process.argv.includes('--status')) {
    const r = ready(paket)
    say(r ? `Viral-Paket bereit: ${paket}` : materialThere(paket) ? 'Viral-Paket: Material da, noch nicht eingerichtet (node install/viral-paket.mjs)' : 'Viral-Paket: Material kommt noch mit dem nächsten Material-Update')
    process.exit(r ? 0 : 1)
  }
  if (!materialThere(paket)) return say('Viral-Paket: Material kommt noch mit dem nächsten Material-Update (bis dahin der bisherige Viral-Generator).')
  const n = syncCode(paket)
  fixClipRoot(paket)
  const m = ensureModules(paket)
  if (!m) return warn('Viral-Paket: Node-Pakete für den Renderer fehlen (npm install in renderer/ fehlgeschlagen); bis dahin der bisherige Viral-Generator.')
  if (n || m !== 'da') ok(`Viral-Paket eingerichtet (${n} Datei(en) aktualisiert, Node-Pakete ${m}): ${paket}`)
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main()
