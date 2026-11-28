// Measures the camera zoom of a render from its filter graph (the <job>-zoom-vf.txt the zoom pass writes next to it):
// the scale factor of every frame, evaluated from the perspective filter's own expression, against the zoom budget
// (rule 29: at most 1.04x over the constant 1.03 base crop, every move over 2 s or more, at most one per 15 s), and the
// frames where the zoom jumps from one frame to the next (the single-frame flashes of 2026-11-28).
//
//   node tools/zoom-measure.mjs <zoom-vf.txt> <duration s> [fps]
import { readFileSync } from 'node:fs'

const [file, durArg, fpsArg] = process.argv.slice(2)
if (!file || !durArg) {
  console.error('node tools/zoom-measure.mjs <zoom-vf.txt> <duration s> [fps]')
  process.exit(2)
}
const fps = Number(fpsArg) || 30
const dur = Number(durArg)
const vf = readFileSync(file, 'utf8')
const x0 = vf.match(/x0='([^']*)'/)[1]
const pre = x0.slice(0, x0.indexOf(';st(2,'))
const body = pre.slice(pre.indexOf(';st(4,') + 1).replace(/\bif\(/g, 'iff(')
const mem = []
const fns = {
  st: (i, v) => (mem[i] = v),
  ld: (i) => mem[i],
  between: (x, a, b) => (x >= a && x <= b ? 1 : 0),
  gte: (x, a) => (x >= a ? 1 : 0),
  lt: (x, a) => (x < a ? 1 : 0),
  clip: (v, a, b) => Math.min(b, Math.max(a, v)),
  iff: (c, a, b) => (c ? a : b),
  PI: Math.PI,
  pow: Math.pow,
  cos: Math.cos,
  sin: Math.sin,
  sqrt: Math.sqrt,
}
// eslint-disable-next-line no-new-func
const run = new Function(...Object.keys(fns), `${body};`)
const base = 1.03
const z = []
for (let n = 0; n < Math.round(dur * fps); n++) {
  mem[0] = n / fps
  run(...Object.values(fns))
  z.push(mem[1] / base)
}
const peak = Math.max(...z)
const low = Math.min(...z)
const jumps = []
for (let n = 1; n + 1 < z.length; n++) if (Math.abs(z[n] - z[n - 1]) > 0.02 && Math.abs(z[n + 1] - z[n]) > 0.02) jumps.push(`${(n / fps).toFixed(2)} s ${z[n].toFixed(3)}x`)
// moves: stretches where the scale keeps changing
const moves = []
let cur = null
for (let n = 1; n < z.length; n++) {
  const moving = Math.abs(z[n] - z[n - 1]) > 2e-5
  if (moving && !cur) cur = { a: (n - 1) / fps, lo: z[n - 1], hi: z[n - 1] }
  if (cur) { cur.lo = Math.min(cur.lo, z[n]); cur.hi = Math.max(cur.hi, z[n]) }
  if (!moving && cur) { cur.b = (n - 1) / fps; moves.push(cur); cur = null }
}
if (cur) { cur.b = dur; moves.push(cur) }
const real = moves.filter((m) => m.hi / m.lo > 1.003)
console.log(`frames ${z.length} @${fps} · zoom over the base crop: min ${low.toFixed(4)}x, max ${peak.toFixed(4)}x (budget 1.04x)`)
console.log(`moves: ${real.map((m) => `${m.a.toFixed(2)}-${m.b.toFixed(2)} s ${(m.hi / m.lo).toFixed(3)}x`).join(', ') || 'none'}`)
console.log(`single-frame zoom jumps: ${jumps.length ? jumps.join(', ') : 'none'}`)
const fast = real.filter((m) => m.b - m.a < 2 - 1e-3)
const crowded = real.some((m, i) => real.some((o, k) => k > i && o.a < m.a + 15))
const ok = peak <= 1.04 + 1e-3 && !fast.length && !crowded && !jumps.length
console.log(ok ? 'within budget' : `OVER BUDGET${fast.length ? ` · ${fast.length} faster than 2 s` : ''}${crowded ? ' · two within 15 s' : ''}${jumps.length ? ' · jumps' : ''}`)
process.exit(ok ? 0 : 1)
