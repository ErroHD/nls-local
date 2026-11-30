// The owner's showcase: ALLE-ANIMATIONEN.mp4 (9:16, ~1.5 s per graphic, 160+ graphics across all families, the id in
// the corner) and one film per family (FAMILIE-*.mp4). Rendered by the real pipeline (renderHf, one HyperFrames pass
// per family), at 720 x 1280 to keep it light. Start it with `start /low /affinity FF` (the PC must not lag).
//
//   node mograph/library/reel.mjs [--out <folder>] [--per 40]
import { execFile } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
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
const { themeVars, pickTheme } = await imp('mgtheme.mjs')
const { sampleFor } = await import(pathToFileURL(path.join(here, 'samples.mjs')).href)

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const OUT = path.resolve(arg('--out', path.join(os.homedir(), 'Desktop', 'NLS-Motion-Graphics-Bibliothek')))
const PER = Number(arg('--per', 40))
const W = 720, H = 1280, D = 1.8, SHOW = 1.5
const TMP = path.join(os.tmpdir(), 'nls-mglib-reel')
mkdirSync(TMP, { recursive: true })
const lib = loadLibrary({ fresh: true, eigene: null })

// per family: as many different archetypes as possible, then different motions
function spread(list, n) {
  const out = [], seenA = new Map()
  for (let round = 0; out.length < n && round < 8; round++) for (const e of list) { if (out.length >= n) break; if ((seenA.get(e.a) ?? 0) === round && !out.includes(e)) { out.push(e); seenA.set(e.a, round + 1) } }
  return out
}
const FAMS = [['clean', 'Clean-UI'], ['cine', 'Cinematic-Verlauf'], ['line', 'Line-Art-dunkel'], ['editorial', 'Magazin'], ['collage', 'Collage'], ['swiss', 'Swiss-Raster'], ['glass3d', 'Glas-3D'], ['theme', 'Theme-Familie']]
const font = 'C\\:/Windows/Fonts/arial.ttf'
let no = 0
const parts = []
for (const [fam, label] of FAMS) {
  const picks = spread(lib.filter((e) => e.family === fam), fam === 'theme' ? PER + 10 : PER)
  if (!picks.length) continue
  const ins = picks.map((e, k) => {
    const tv = fam === 'theme' ? themeVars(pickTheme(5000 + k * 7919)) : familyVars({ family: fam, light: ['line', 'glass3d'].includes(fam) ? false : ['editorial', 'collage'].includes(fam) ? true : k % 3 !== 2 }).vars
    return { comp: 'mglib', start: k * D, end: (k + 1) * D, lib: e.id, vars: { ...tv, cam: k % 4, dur: D, lib: { a: e.a, m: e.m, f: e.f, c: e.c, x: e.x, s: 900 + k }, slots: sampleFor(e.a, k) } }
  })
  const t0 = performance.now()
  const clip = await renderHf(ins, { width: W, height: H, tmpDir: TMP, tag: `reel-${fam}`, log: () => {} })
  console.log(`${label}: ${ins.length} Grafiken gerendert in ${((performance.now() - t0) / 1000).toFixed(0)} s`)
  const f = ins.map((x, i) => `[0:v]trim=start=${(x.offset + 0.12).toFixed(3)}:end=${(x.offset + 0.12 + SHOW).toFixed(3)},setpts=PTS-STARTPTS,drawtext=fontfile='${font}':text='${++no}  ${label}  ${x.lib.replace(/[:']/g, '')}':x=14:y=14:fontsize=17:fontcolor=white@0.9:box=1:boxcolor=black@0.5:boxborderw=6[v${i}]`)
  const out = path.join(OUT, `FAMILIE-${label}.mp4`)
  await execFileP('ffmpeg', ['-v', 'error', '-y', '-i', clip, '-filter_complex', `${f.join(';')};${ins.map((_, i) => `[v${i}]`).join('')}concat=n=${ins.length}:v=1:a=0,format=yuv420p[v]`, '-map', '[v]', '-c:v', 'libx264', '-preset', 'medium', '-crf', '21', '-threads', '4', '-movflags', '+faststart', out], { maxBuffer: 64 * 1024 * 1024 })
  parts.push(out)
}
const list = path.join(TMP, 'list.txt')
writeFileSync(list, parts.map((p) => `file '${p.replace(/\\/g, '/')}'`).join('\n'))
await execFileP('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', '-movflags', '+faststart', path.join(OUT, 'ALLE-ANIMATIONEN.mp4')])
console.log(`ALLE-ANIMATIONEN.mp4: ${no} Grafiken, ${(no * SHOW / 60).toFixed(1)} min`)
