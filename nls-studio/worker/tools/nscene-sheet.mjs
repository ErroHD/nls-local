// Contact sheet of the new line scenes (lib/scenes-new.mjs): three stills per scene (start 0.2 s / middle / end) of
// each scene's example, laid out by headless Chrome with the real fonts. Stills only, no video render.
//   node worker/tools/nscene-sheet.mjs out.jpg [--landscape] [--only nwaage,nuhr] [--cell 270] [--approved] [--approved-at 2.5,9,32.2,41]
// The sheet in the repo: examples/new-scenes-sheet.jpg (portrait) and examples/new-scenes-sheet-landscape.jpg.
// --approved: stills of the approved video (examples/justcut-approved-mix2-take5.mp4: counter dial, NEIN stamp, growth
// curve, orbit) on top for comparison; the new scenes then wear that video's palette.
import { execFile } from 'node:child_process'
import { mkdirSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import { fileURLToPath } from 'node:url'
import { launch, seek, still } from '../lib/nscene-page.mjs'
import { APPROVED_PALETTE, NEW_SCENES, SHEET_PALETTE } from '../lib/scenes-new.mjs'

const run = promisify(execFile)
const args = process.argv.slice(2)
const flag = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null }
const land = args.includes('--landscape')
const only = flag('--only')?.split(',')
const cell = Number(flag('--cell') ?? (land ? 480 : 270))
const APPROVED = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'examples', 'justcut-approved-mix2-take5.mp4')
const approvedAt = args.includes('--approved') ? (flag('--approved-at') ?? '2.5,9,32.2,41').split(',').map(Number) : []
const approved = []
// with approved stills beside them the scenes wear that video's palette, so only the design is compared
const PAL = approvedAt.length ? APPROVED_PALETTE : SHEET_PALETTE
const out = args.find((a) => /\.jpe?g$/i.test(a))
const W = land ? 1920 : 1080, H = land ? 1080 : 1920
const cw = cell, ch = Math.round((cell * H) / W)
const FONT = process.platform === 'win32' ? "fontfile='C\\:/Windows/Fonts/arial.ttf':" : ''
const tmp = path.join(os.tmpdir(), `nscene-sheet-${process.pid}`)
rmSync(tmp, { recursive: true, force: true })
mkdirSync(tmp, { recursive: true })

for (const [i, t] of approvedAt.entries()) { const f = path.join(tmp, `approved${i}.png`); await run('ffmpeg', ['-v', 'error', '-y', '-ss', String(t), '-i', APPROVED, '-frames:v', '1', f]); approved.push(f) }
const scenes = NEW_SCENES.filter((s) => !only || only.includes(s.comp))
const L = await launch()
let k = 0
try {
  for (const sc of scenes) {
    const dur = sc.example.dur ?? sc.minDur
    const page = await L.open(sc.comp, { ...PAL, ...sc.example, dur }, { W, H, dur })
    if (page.nkErrors.length) console.log(`${sc.comp}: ${page.nkErrors.join(' | ')}`)
    for (const t of [0.2, dur / 2, dur - 0.3]) {
      await seek(page, t)
      const png = path.join(tmp, `raw${k}.png`)
      await still(page, png)
      const label = `${sc.comp}  ${sc.kind}  @${t.toFixed(1)}s`
      await run('ffmpeg', ['-v', 'error', '-y', '-i', png, '-vf', `scale=${cw}:${ch},pad=iw:ih+22:0:0:#101010,drawtext=${FONT}text='${label}':fontcolor=#cfcfcf:fontsize=12:x=5:y=h-17`, path.join(tmp, `t${String(k).padStart(3, '0')}.png`)])
      k++
    }
    await page.close()
  }
} finally {
  await L.close()
}
const cols = Math.min(k, land ? 3 : 6)
const grid = path.join(tmp, 'grid.png')
await run('ffmpeg', ['-v', 'error', '-y', '-framerate', '1', '-i', path.join(tmp, 't%03d.png'), '-vf', `tile=${cols}x${Math.ceil(k / cols)}:padding=4:margin=4:color=#101010`, '-frames:v', '1', grid])
if (approved.length) {
  // the approved stills as one row of the grid's width, a label line above the new scenes
  const gw = cols * cw + (cols + 1) * 4
  const aw = Math.floor(gw / approved.length)
  const inputs = approved.flatMap((f) => ['-i', f])
  const sc = approved.map((_, i) => `[${i}:v]scale=${aw}:-2,setsar=1[a${i}]`).join(';')
  const fc = `${sc};${approved.map((_, i) => `[a${i}]`).join('')}hstack=inputs=${approved.length},pad=${gw}:ih+52:0:26:#101010,drawtext=${FONT}text='FREIGEGEBEN  JustCut-mix2-take5 (Kunde 2026-11-18)':fontcolor=#e8c27a:fontsize=15:x=8:y=6,drawtext=${FONT}text='NEU  ${scenes.length} Szenen, je Start / Mitte / Ende':fontcolor=#e8c27a:fontsize=15:x=8:y=h-20[top];[top][${approved.length}:v]vstack`
  await run('ffmpeg', ['-v', 'error', '-y', ...inputs, '-i', grid, '-filter_complex', fc, '-frames:v', '1', '-q:v', '3', out])
} else await run('ffmpeg', ['-v', 'error', '-y', '-i', grid, '-frames:v', '1', '-q:v', '3', out])
rmSync(tmp, { recursive: true, force: true })
console.log(`${scenes.length} Szenen -> ${out}`)
