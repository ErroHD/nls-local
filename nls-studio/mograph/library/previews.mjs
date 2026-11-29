// Short MP4 previews of the library for the owner, the render-speed comparison and the QA probe.
//
//   node mograph/library/previews.mjs [--out <folder>] [--speed]
//
// All graphics render in ONE HyperFrames pass (the same renderHf the Just Cut uses), then ffmpeg cuts each into its own
// 9:16 clip, framed by a still of the customer's own footage (~/NLS/Material/JustCut) so it reads as in a video.
// --speed: before/after on the same windows, 8 designed graphics (today) against 8 library graphics.
// Start it with `start /low /affinity FF` (the PC must not lag).
import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { promisify } from 'node:util'

try { os.setPriority(19) } catch { /* stays normal */ }
const execFileP = promisify(execFile)
const here = path.dirname(fileURLToPath(import.meta.url))
const STUDIO = path.resolve(here, '..', '..')
const imp = (f) => import(pathToFileURL(path.join(STUDIO, 'worker', 'lib', f)).href)
const { renderHf } = await imp('hfinsert.mjs')
const { loadLibrary, CLEAN_UI_ARCHETYPES, familyVars } = await imp('mglib.mjs')
const { themeVars, pickTheme } = await imp('mgtheme.mjs')
const { EXAMPLES, KINDS } = await imp('mgdesign.mjs')
const { sampleFor } = await import(pathToFileURL(path.join(here, 'samples.mjs')).href)

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const OUT = path.resolve(arg('--out', path.join(os.homedir(), 'Desktop', 'NLS-Motion-Graphics-Bibliothek')))
const TMP = path.join(os.tmpdir(), 'nls-mglib-prev')
mkdirSync(TMP, { recursive: true })
const log = (m) => console.log(m)
const W = 1080, H = 1920, D = 2.8

// a still of the customer's own footage (first take found), scaled into 9:16
async function footageStill() {
  const dir = path.join(os.homedir(), 'NLS', 'Material', 'JustCut')
  const f = existsSync(dir) ? readdirSync(dir).find((n) => /\.(mov|mp4|m4v)$/i.test(n)) : null
  const out = path.join(TMP, 'still.png')
  if (!f) { await execFileP('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', `color=c=0x2a2a2e:s=${W}x${H}`, '-frames:v', '1', out]); return out }
  await execFileP('ffmpeg', ['-v', 'error', '-y', '-ss', '6', '-i', path.join(dir, f), '-frames:v', '1', '-vf', `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H}`, out])
  return out
}

const lib = loadLibrary({ fresh: true, eigene: null })
const byFam = (f) => lib.filter((e) => e.family === f)
const themeOf = (e, k) => {
  if (e.family !== 'theme') return familyVars({ family: e.family, light: k % 3 !== 2 }).vars
  return themeVars(pickTheme(1000 + k * 7919))
}
const insert = (e, k, at) => ({ comp: 'mglib', start: at, end: at + D, lib: e.id, vars: { ...themeOf(e, k), cam: k % 4, dur: D, lib: { a: e.a, m: e.m, f: e.f, c: e.c, x: e.x, s: 1000 + k }, slots: sampleFor(e.a, k) } })

if (process.argv.includes('--speed')) {
  // before: 8 designed graphics (today's pipeline); after: the same 8 windows as library graphics. Same pass, same machine.
  const kinds = Object.keys(KINDS)
  const tv = themeVars({ palette: 'gold', stage: 'black', font: 'montserrat', stroke: 'medium', glow: true })
  const before = Array.from({ length: 8 }, (_, k) => { const kind = kinds[k % kinds.length]; const d = KINDS[kind].designs[1 + (k % (KINDS[kind].designs.length - 1))]; return { comp: d, start: k * 4, end: k * 4 + D, vars: { ...tv, ...EXAMPLES[kind], dur: D, cam: k % 4 } } })
  const pool = byFam('theme')
  const after = Array.from({ length: 8 }, (_, k) => insert(pool[(k * 131) % pool.length], k, k * 4))
  const time = async (ins, tag) => { const t0 = performance.now(); await renderHf(ins, { width: W, height: H, tmpDir: TMP, tag, log: () => {} }); return (performance.now() - t0) / 1000 }
  const res = { designs_s: await time(before, 'speed-designs'), library_s: await time(after, 'speed-library'), graphics: 8, seconds_of_graphics: 8 * D }
  writeFileSync(path.join(OUT, 'render-tempo.json'), JSON.stringify(res, null, 1))
  log(`Render-Tempo (8 Grafiken, ein HyperFrames-Durchgang): Designs ${res.designs_s.toFixed(1)} s, Bibliothek ${res.library_s.toFixed(1)} s`)
  process.exit(0)
}

// the preview set: one per clean-UI archetype (light and dark), 8 cinematic, 8 line-art, 10 across the theme family
const pick = []
const seen = new Set()
const add = (e, name, k) => { if (e && !seen.has(e.id)) { seen.add(e.id); pick.push({ e, name, k }) } }
for (const [k, a] of CLEAN_UI_ARCHETYPES.entries()) add(byFam('clean').find((x) => x.a === a && !seen.has(x.id)), `clean-ui-${String(k + 1).padStart(2, '0')}-${a}`, k)
const spreadOf = (list, n) => { const out = [], arch = new Set(); for (const e of list) { if (out.length >= n) break; if (!arch.has(e.a)) { arch.add(e.a); out.push(e) } } return out }
for (const [k, e] of spreadOf(byFam('cine').filter((_, i) => i % 3 === 0), 8).entries()) add(e, `cinematic-${String(k + 1).padStart(2, '0')}-${e.a}-${e.m}`, 20 + k)
for (const [k, e] of spreadOf(byFam('line').filter((_, i) => i % 2 === 0), 8).entries()) add(e, `lineart-${String(k + 1).padStart(2, '0')}-${e.a}-${e.m}`, 40 + k)
for (const [k, e] of spreadOf(byFam('theme').filter((_, i) => i % 29 === 0), 10).entries()) add(e, `theme-${String(k + 1).padStart(2, '0')}-${e.a}-${e.m}-${e.f}`, 60 + k)
const ins = pick.map((p, i) => insert(p.e, p.k, i * D))
log(`${ins.length} Vorschauen in einem HyperFrames-Durchgang ...`)
const t0 = performance.now()
const clip = await renderHf(ins, { width: W, height: H, tmpDir: TMP, tag: 'prev', log })
log(`gerendert in ${((performance.now() - t0) / 1000).toFixed(1)} s`)
const still = await footageStill()
const dir = path.join(OUT, 'vorschau-filme')
mkdirSync(dir, { recursive: true })
for (const [i, p] of pick.entries()) {
  const x = ins[i]
  // 0.35 s footage, the graphic with the pipeline's 0.18 s alpha fades, 0.35 s footage
  const f = `[1:v]trim=start=${(x.offset + 1 / 30).toFixed(3)}:end=${(x.offset + D - 1 / 30).toFixed(3)},setpts=PTS-STARTPTS,format=yuva420p,fade=t=in:st=0:d=0.18:alpha=1,fade=t=out:st=${(D - 0.3).toFixed(2)}:d=0.2:alpha=1,setpts=PTS+0.35/TB[g];[0:v]scale=${W}:${H},trim=duration=${(D + 0.7).toFixed(2)}[b];[b][g]overlay=0:0:eof_action=pass,format=yuv420p[v]`
  await execFileP('ffmpeg', ['-v', 'error', '-y', '-loop', '1', '-framerate', '30', '-i', still, '-i', clip, '-filter_complex', f, '-map', '[v]', '-t', (D + 0.7).toFixed(2), '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-movflags', '+faststart', path.join(dir, `${p.name}.mp4`)])
}
// the QA probe: the whole pass over the footage still, windows as the pipeline excuses them (dark stages are no black)
const probe = path.join(OUT, 'qa-probe.mp4')
const total = ins.length * D
await execFileP('ffmpeg', ['-v', 'error', '-y', '-loop', '1', '-framerate', '30', '-i', still, '-i', clip, '-filter_complex', `[0:v]scale=${W}:${H},trim=duration=${total}[b];[1:v]format=yuva420p[g];[b][g]overlay=0:0:eof_action=pass,format=yuv420p[v]`, '-map', '[v]', '-t', String(total), '-c:v', 'libx264', '-preset', 'fast', '-crf', '22', probe])
writeFileSync(path.join(OUT, 'qa-probe.json'), JSON.stringify(ins.map((x) => ({ start: x.offset, end: x.offset + D, id: x.lib }))))
log(`${pick.length} Filme in ${dir}, QA-Probe ${probe}`)
