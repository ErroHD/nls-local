// ALLE-KAMERAFAHRTEN.mp4: sequences of the sequence camera (worker/lib/mgseq.mjs), each with another camera path,
// across the families, rendered in one HyperFrames pass at 720 x 1280, the path in the corner.
//   node mograph/library/camreel.mjs [--out <folder>] [--n 8]
import { execFile } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { promisify } from 'node:util'

try { os.setPriority(19) } catch { /* stays normal */ }
const execFileP = promisify(execFile)
const here = path.dirname(fileURLToPath(import.meta.url))
const imp = (f) => import(pathToFileURL(path.join(here, '..', '..', 'worker', 'lib', f)).href)
const { renderHf } = await imp('hfinsert.mjs')
const { loadLibrary, familyVars } = await imp('mglib.mjs')
const { pickPath, pathKey } = await imp('mgseq.mjs')
const { themeVars, pickTheme } = await imp('mgtheme.mjs')
const { sampleFor } = await import(pathToFileURL(path.join(here, 'samples.mjs')).href)
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const OUT = path.resolve(arg('--out', path.join(os.homedir(), 'Desktop', 'NLS-Motion-Graphics-Bibliothek')))
const N = Number(arg('--n', 8))
const W = 720, H = 1280
const lib = loadLibrary({ fresh: true, eigene: null })
const fams = ['clean', 'line', 'cine', 'theme']
const keys = []
let t = 0
const ins = []
for (let k = 0; k < N; k++) {
  const fam = fams[k % fams.length]
  const pool = lib.filter((e) => e.family === fam)
  const n = 3 + (k % 2)
  const beats = Array.from({ length: n }, (_, i) => { const e = pool[(k * 37 + i * 53) % pool.length]; return { at: Math.round((0.15 + i * 1.35) * 100) / 100, lib: { a: e.a, m: e.m, f: e.f, c: e.c, x: e.x, s: 70 + k * 9 + i }, slots: sampleFor(e.a, k + i), id: e.id } })
  const p = pickPath(n, 1000 + k * 7919, keys)
  keys.push(pathKey(p))
  const dur = Math.round((beats.at(-1).at + 2.6) * 100) / 100
  const tv = fam === 'theme' ? themeVars(pickTheme(3000 + k)) : familyVars({ family: fam, light: fam !== 'line' && k % 3 !== 2 }).vars
  ins.push({ comp: 'mgseq', start: t, end: t + dur, key: pathKey(p), vars: { ...tv, dur, seq: { ...p, beats } } })
  t += dur
}
const T0 = performance.now()
const clip = await renderHf(ins, { width: W, height: H, tmpDir: path.join(os.tmpdir(), 'nls-mglib-cam'), tag: 'cam', log: console.log })
console.log(`gerendert in ${((performance.now() - T0) / 1000).toFixed(0)} s`)
mkdirSync(OUT, { recursive: true })
const font = 'C\\:/Windows/Fonts/arial.ttf'
const f = ins.map((x, i) => `[0:v]trim=start=${(x.offset + 0.03).toFixed(3)}:end=${(x.offset + x.end - x.start - 0.03).toFixed(3)},setpts=PTS-STARTPTS,drawtext=fontfile='${font}':text='${i + 1}  ${x.key.replace(/\|/g, ' / ')}':x=14:y=14:fontsize=16:fontcolor=white@0.9:box=1:boxcolor=black@0.5:boxborderw=6[v${i}]`)
await execFileP('ffmpeg', ['-v', 'error', '-y', '-i', clip, '-filter_complex', `${f.join(';')};${ins.map((_, i) => `[v${i}]`).join('')}concat=n=${ins.length}:v=1:a=0,format=yuv420p[v]`, '-map', '[v]', '-c:v', 'libx264', '-preset', 'medium', '-crf', '21', '-threads', '4', '-movflags', '+faststart', path.join(OUT, 'ALLE-KAMERAFAHRTEN.mp4')], { maxBuffer: 64 * 1024 * 1024 })
console.log(`ALLE-KAMERAFAHRTEN.mp4: ${ins.length} Sequenzen (${keys.join(' · ')})`)
