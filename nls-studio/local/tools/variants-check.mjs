// The scene quality gate (worker/lib/mgcheck.mjs) from the command line, for working on scenes:
//   node local/tools/variants-check.mjs [comp,comp|all] [--fonts all] [--vars '{"...":...}'] [--land]
// Default: every design variant with its kind's example, the first two font pairs. Prints the problems; exit 1 if any.
import os from 'node:os'
import { launch } from '../../worker/lib/dpage.mjs'
import { checkScene } from '../../worker/lib/mgcheck.mjs'
import { EXAMPLES, KINDS, KIND_NAMES, available, kindOf } from '../../worker/lib/mgdesign.mjs'
import { FONT_PAIRS } from '../../worker/lib/mgtheme.mjs'

try { os.setPriority(os.constants.priority.PRIORITY_LOW) } catch { /* normal */ }
const args = process.argv.slice(2)
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null }
const first = args[0] && !args[0].startsWith('--') ? args[0] : 'all'
const comps = first === 'all' ? KIND_NAMES.flatMap((k) => available(k).filter((d) => d !== KINDS[k].base)) : first.split(',')
export const THEMES = Object.keys(FONT_PAIRS).map((font, i) => ({
  palette: ['gold', 'coral', 'mint', 'electric', 'rose', 'red', 'violet', 'orange'][i], // allowed pairs only (mgtheme CONSTRAINTS)
  stage: ['black', 'paper', 'navy', 'offwhite', 'warm', 'black', 'paper', 'green'][i],
  font,
  stroke: ['medium', 'bold', 'hairline'][i % 3],
  glow: i % 2 === 0,
}))
const themes = args.includes('--fonts') && opt('--fonts') === 'all' ? THEMES : THEMES.slice(0, 2)
const size = args.includes('--land') ? { W: 1920, H: 1080 } : {}
const L = await launch()
let n = 0
for (const comp of comps) {
  const vars = opt('--vars') ? JSON.parse(opt('--vars')) : EXAMPLES[kindOf(comp)]
  // one page at a time: a page in the background is not painted and its screenshot never comes
  for (const th of themes) for (const r of await checkScene(L, comp, vars, th, { ...size, dur: vars.dur ?? 3, layoutAt: args.includes('--last') ? 'last' : 'all' })) { console.log(r); n++ }
  process.stdout.write(`${comp} done\n`)
}
await L.close()
console.log(n ? `${n} problems` : 'ok')
process.exit(n ? 1 : 0)
