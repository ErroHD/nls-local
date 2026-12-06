#!/usr/bin/env node
// Beat-Edits (format "edits", Erik 2026-12-06): the Python packages of its engine in the NLS venv.
//   node install/edit-paket.mjs            einrichten (still, wenn alles passt)
//   node install/edit-paket.mjs --status   nur zeigen, ob es bereit ist (Exit 0 bereit, 1 nicht)
//
// The code (run_edit.py, kit.py, engine/) comes with this program (nls-studio/local/edit-paket) and the worker runs it
// with the venv's Python (worker.mjs renderEditsJob). The material (lib/g, lib/m, lib/n, lib/words.json, sounds/,
// tools/fonts) comes with the material update (delta "…-edit-paket", nls-kit clipsync/edit-local.mjs) into
// <NLS_HOME>/Edit-Paket. The packages (librosa, scipy, soundfile, soxr, pyloudnorm, pillow) are installed once from
// nls-studio/local/edit-paket/requirements.txt, again only when that file changes (stamp <venv>/.nls-edit-req).
// Idempotent; never fails a start (the other formats run without it).
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { nlsHome, ok, ROOT, say, warn } from './lib/common.mjs'

export const paketDir = (home = nlsHome()) => (process.env.NLS_EDIT_PAKET ? path.resolve(process.env.NLS_EDIT_PAKET) : path.join(home, 'Edit-Paket'))
export const venvPy = (home = nlsHome(), platform = process.platform) => process.env.NLS_EDIT_PYTHON || process.env.NLS_PYTHON || path.join(home, 'venv', platform === 'win32' ? 'Scripts\\python.exe' : 'bin/python')
const REQ = path.join(ROOT, 'nls-studio', 'local', 'edit-paket', 'requirements.txt')
// the modules run_edit.py -> kit.py -> engine/edit.py import
const IMPORTS = 'import numpy, scipy, soundfile, soxr, pyloudnorm, librosa, PIL'

/** The stamp of a requirements file: its first 16 hex of sha256. */
export const stampOf = (req) => createHash('sha256').update(readFileSync(req)).digest('hex').slice(0, 16)
const stampFile = (py) => path.join(path.dirname(path.dirname(py)), '.nls-edit-req')

/** The material is there when the worker's own check passes (renderEditsJob: lib/words.json and sounds/). */
export const materialThere = (paket) => existsSync(path.join(paket, 'lib', 'words.json')) && existsSync(path.join(paket, 'sounds'))

const importsOk = (py) => existsSync(py) && spawnSync(py, ['-c', IMPORTS], { stdio: 'ignore', timeout: 120_000 }).status === 0

/** true when the venv has the packages of the current requirements file. */
export function pythonReady(py = venvPy(), req = REQ) {
  if (!existsSync(req)) return true // an older program without the format
  let stamp = ''
  try { stamp = readFileSync(stampFile(py), 'utf8').trim() } catch { /* never installed */ }
  return stamp === stampOf(req) && importsOk(py)
}

/** pip install -r requirements.txt into the venv; true when the imports work afterwards. */
export function ensurePython(py = venvPy(), req = REQ) {
  if (pythonReady(py, req)) return 'da'
  if (!existsSync(py)) return null // no venv yet: the install script makes it
  say('Beat-Edits: Python-Pakete werden einmalig installiert (librosa, scipy, ...; 1-3 Minuten) ...')
  const r = spawnSync(py, ['-m', 'pip', 'install', '-q', '--disable-pip-version-check', '-r', req], { stdio: 'inherit', timeout: 20 * 60_000 })
  if (r.status !== 0 || !importsOk(py)) return null
  writeFileSync(stampFile(py), stampOf(req))
  return 'installiert'
}

function main() {
  const paket = paketDir()
  const py = venvPy()
  if (process.argv.includes('--status')) {
    const p = pythonReady(py)
    const m = materialThere(paket)
    say(p && m ? `Beat-Edits bereit: ${paket}` : `Beat-Edits: ${p ? 'Python-Pakete da' : 'Python-Pakete fehlen (node install/edit-paket.mjs)'}, ${m ? 'Material da' : 'Material kommt mit dem nächsten Material-Update'}`)
    process.exit(p && m ? 0 : 1)
  }
  if (!existsSync(REQ)) return
  const r = ensurePython(py)
  if (!r) return warn(`Beat-Edits: Python-Pakete ließen sich nicht installieren (${py}). Die anderen Formate laufen; das Installationsskript nochmal starten.`)
  if (r !== 'da') ok('Beat-Edits: Python-Pakete installiert')
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main()
