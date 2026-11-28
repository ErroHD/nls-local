// The motion-graphic DESIGN variants side by side: for each scene kind every design (mid-animation still) in two
// themes, as local/mg-variants-sheet.jpg. Stills come from headless Chrome (worker/lib/dpage.mjs), the engine
// HyperFrames renders with, at low priority.
//   node local/tools/variants-sheet.mjs [out.jpg] [--comps a,b] [--times 0,1,2] [--land]
// --comps with --times: a strip per scene over time (for working on one design).
import { writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { launch, seek } from '../../worker/lib/dpage.mjs'
import { EXAMPLES, KINDS, KIND_NAMES, available, designName, kindOf } from '../../worker/lib/mgdesign.mjs'
import { themeKey, themeVars } from '../../worker/lib/mgtheme.mjs'

try { os.setPriority(os.constants.priority.PRIORITY_LOW) } catch { /* normal */ }
const HERE = path.dirname(fileURLToPath(import.meta.url))
const args = process.argv.slice(2)
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null }
const OUT = path.resolve(args[0] && !args[0].startsWith('--') ? args[0] : path.join(HERE, '..', 'mg-variants-sheet.jpg'))
const LAND = args.includes('--land')
const [W, H] = LAND ? [1920, 1080] : [1080, 1920]
const THEMES = [
  { palette: 'gold', stage: 'black', font: 'montserrat', stroke: 'medium', glow: true },
  { palette: 'coral', stage: 'paper', font: 'playfair', stroke: 'bold', glow: false },
]
const cw = LAND ? 384 : 216, ch = LAND ? 216 : 384, head = 34
const L = await launch()
const shot = async (comp, theme, t) => {
  const k = kindOf(comp), ex = EXAMPLES[k]
  const page = await L.open(comp, { ...ex, ...themeVars(theme), cam: 1 }, { W, H, dur: ex.dur })
  if (page.dkErrors.length) console.log(`  ${comp}: ${page.dkErrors.join(' | ')}`)
  await seek(page, t ?? ex.dur * 0.72)
  const img = await loadImage(await page.screenshot({ type: 'png' }))
  await page.close()
  return img
}
const label = (cx, txt, x, y, w) => { cx.fillStyle = '#d8d8d8'; cx.font = '600 15px sans-serif'; cx.fillText(txt, x + 6, y + 22, w - 10) }
let canvas
if (opt('--comps')) {
  const comps = opt('--comps').split(',')
  const times = (opt('--times') ?? '0,0.6,1.2,1.8,2.4').split(',').map(Number)
  canvas = createCanvas(cw * times.length * THEMES.length, (ch + head) * comps.length)
  const cx = canvas.getContext('2d')
  cx.fillStyle = '#111'; cx.fillRect(0, 0, canvas.width, canvas.height)
  for (const [r, comp] of comps.entries()) for (const [ti, th] of THEMES.entries()) for (const [c, t] of times.entries()) {
    const x = (ti * times.length + c) * cw, y = r * (ch + head)
    cx.drawImage(await shot(comp, th, t), x, y + head, cw, ch)
    label(cx, `${comp} t=${t}`, x, y, cw)
  }
} else {
  const cols = Math.max(...KIND_NAMES.map((k) => available(k).length))
  canvas = createCanvas(cw * cols * THEMES.length + 24, (ch + head) * KIND_NAMES.length + 40)
  const cx = canvas.getContext('2d')
  cx.fillStyle = '#111'; cx.fillRect(0, 0, canvas.width, canvas.height)
  cx.fillStyle = '#fff'; cx.font = '700 22px sans-serif'
  THEMES.forEach((th, ti) => cx.fillText(`Theme ${ti + 1}: ${themeKey(th)}`, ti * (cw * cols + 24) + 8, 28))
  for (const [r, k] of KIND_NAMES.entries()) for (const [ti, th] of THEMES.entries()) for (const [c, comp] of available(k).entries()) {
    const x = ti * (cw * cols + 24) + c * cw, y = 40 + r * (ch + head)
    cx.drawImage(await shot(comp, th), x, y + head, cw, ch)
    label(cx, `${k}: ${designName(comp)} (${comp})`, x, y, cw)
    process.stdout.write('.')
  }
  console.log('')
  for (const k of KIND_NAMES) console.log(`  ${k}: ${available(k).length} von ${KINDS[k].designs.length} Designs gebaut`)
}
writeFileSync(OUT, await canvas.encode('jpeg', 86))
await L.close()
console.log(`Sheet: ${OUT}`)
