// The motion-graphic DESIGN variants in motion: ~10 designs one after the other in three themes, rendered by the same
// HyperFrames pass a video uses (lib/hfinsert.mjs renderHf: kit inlined, theme applied), at low priority (the
// children inherit it), as local/mg-variants-reel.mp4.
//   node local/tools/variants-reel.mjs [out.mp4]
import { copyFileSync, mkdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { blankWindows, renderHf } from '../../worker/lib/hfinsert.mjs'
import { EXAMPLES, designName, kindOf } from '../../worker/lib/mgdesign.mjs'
import { themeKey, themeVars } from '../../worker/lib/mgtheme.mjs'

try { os.setPriority(os.constants.priority.PRIORITY_LOW) } catch { /* normal priority */ }
const HERE = path.dirname(fileURLToPath(import.meta.url))
const OUT = path.resolve(process.argv[2] ?? path.join(HERE, '..', 'mg-variants-reel.mp4'))
const THEMES = [
  { palette: 'gold', stage: 'black', font: 'montserrat', stroke: 'medium', glow: true },
  { palette: 'red', stage: 'offwhite', font: 'oswald', stroke: 'bold', glow: false },
  { palette: 'mint', stage: 'navy', font: 'playfair', stroke: 'hairline', glow: true },
]
const REEL = ['dngold', 'dxslash', 'dstimeline', 'dgstairs', 'dccards', 'dkpoint', 'dtblur', 'dnreceipt', 'dxkinetic', 'dgrace', 'dkkeys', 'dnodo']
let at = 0
const inserts = REEL.map((comp, i) => {
  const ex = EXAMPLES[kindOf(comp)]
  const theme = THEMES[i % THEMES.length]
  const x = { type: 'hfInsert', comp, start: at, end: at + ex.dur, vars: { ...ex, ...themeVars(theme), cam: i % 4 } }
  console.log(`${String(at.toFixed(1)).padStart(5)} s  ${comp} (${designName(comp)})  ${themeKey(theme)}`)
  at += ex.dur
  return x
})
const tmp = path.join(os.tmpdir(), 'nls-mg-reel')
mkdirSync(tmp, { recursive: true })
const file = await renderHf(inserts, { width: 1080, height: 1920, tmpDir: tmp, tag: 'reel', log: console.log })
copyFileSync(file, OUT)
// the render gate on the real pass: no scene window of only stage colour
const blank = await blankWindows(OUT, inserts, { width: 1080, height: 1920 })
console.log(blank.length ? `LEER: ${blank.map((x) => x.comp).join(', ')}` : 'Gate: jede Szene zeigt Inhalt')
console.log(`Reel: ${OUT} (${at.toFixed(1)} s)`)
