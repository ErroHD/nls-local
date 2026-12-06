// Variants of the money display (motion/scenes/money.js moneyShow). 9 boxes x 4 counters x 4 faces x 6 accents
// x 2 themes x 6 entrances x 3 badges x 3 heights = 93,312 combinations; the next video's never shares box,
// counter or entrance with the last two (user 2026-11-13: 75,000 videos a month, every one different).
export const MONEY_AXES = {
  // phone last (Erik 2026-12-06): appended so the saved look names of earlier videos keep their meaning
  box: ['bare', 'card', 'glass', 'bank', 'push', 'dashboard', 'chart', 'compare', 'stack', 'phone'],
  counter: ['count', 'roll', 'slot', 'live'],
  face: ['inter', 'anton', 'montI', 'unbounded'],
  accent: ['#4ADE80', '#F2C94C', '#9CC9F5', '#F2A7A7', '#F6B98A', '#A8D5A2'],
  theme: ['dark', 'light'],
  enter: ['pop', 'rise', 'drop', 'slide', 'flip', 'zoom'],
  badge: ['none', 'delta', 'mult'],
  y: [0.42, 0.5, 0.58],
}
const r2 = (x) => Math.round(x * 100) / 100
const rng = (seed) => {
  let s = (Number(seed) >>> 0) || 1
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
}
const DIGITS = { vier: 4, fünf: 5, fuenf: 5, sechs: 6, sieben: 7 }
/** The amount an opener can count to: a said amount, or "5-stellig" / "fünfstellig" (-> 10.000 €). */
export function openAmount(text, parse) {
  const a = parse(text)
  if (a && a.value >= 100) return { value: a.value, label: 'Kontostand' }
  const m = String(text).match(/\b(\d|vier|fünf|fuenf|sechs|sieben)[- ]?stellig/i)
  if (!m) return null
  const n = Number(m[1]) || DIGITS[m[1].toLowerCase()]
  return n >= 4 && n <= 7 ? { value: 10 ** (n - 1), label: `${n}-stellig${/monat/i.test(text) ? ' im Monat' : ''}` } : null
}
export const moneyName = (m) => Object.keys(MONEY_AXES).map((k) => MONEY_AXES[k].indexOf(m[k])).join('.')

/** One money look; never the box / counter / entrance of the last two (names from moneyName). */
export function nextMoney(seed, recent = []) {
  const r = rng(seed ^ 0x6d0)
  const last = recent.slice(-2).map((n) => String(n).split('.').map(Number))
  const keys = Object.keys(MONEY_AXES)
  for (let i = 0; i < 60; i++) {
    const m = Object.fromEntries(keys.map((k) => [k, MONEY_AXES[k][Math.floor(r() * MONEY_AXES[k].length)]]))
    // the full-screen 3D phone (Erik 2026-12-06: "die Motion Graphics ... sind ganz gut") about every fourth video
    if (r() < 0.18) m.box = 'phone'
    // a plate-less number has no light theme
    if (m.box === 'bare') m.theme = 'dark'
    const idx = keys.map((k) => MONEY_AXES[k].indexOf(m[k]))
    const clash = last.some((l) => l[0] === idx[0] || l[1] === idx[1] || l[5] === idx[5])
    if (!clash || i === 59) return m
  }
}

/** Erik's money inserts (BalanceCard, SlotNumber) as moneyShow scenes in this look; the rest stays his. */
export function moneyScenes(inserts, look) {
  const scenes = []
  const keep = []
  for (const i of inserts) {
    // the card comes in ~0.9 s before the count lands on the said amount, not seconds ahead of it (Benya
    // 2026-11-14: "diese Einblendung macht er immer zu früh"; a 612 € card stood from frame 0)
    if (i.kind === 'BalanceCard') {
      const start = r2(Math.max(i.t0, i.t_end - 0.9))
      scenes.push({ type: 'moneyShow', start, end: i.t1, v0: i.v0, v1: i.v1, tc: r2(Math.max(0.05, i.t_count - start)), te: r2(Math.max(0.3, i.t_end - start)), label: i.label1 || i.label0 || 'Kontostand', ...look })
    } else if (i.kind === 'SlotNumber') {
      const v1 = Number(String(i.text).replace(/[^\d]/g, '')) || 0
      const lock = i.lock0 + 0.1
      const start = r2(Math.max(i.t0, lock - 0.9))
      scenes.push({ type: 'moneyShow', start, end: i.t1, v0: 0, v1, tc: 0.05, te: r2(Math.max(0.4, lock - start)), label: i.sub || 'Kontostand', ...look, counter: look.counter === 'count' ? 'slot' : look.counter })
    } else if (i.kind === 'BarCompare') {
      const num = (x) => Number(String(x).replace(/[^\d]/g, '')) || 0
      scenes.push({ type: 'moneyShow', start: i.t0, end: i.t1, v0: num(i.v0txt), v1: num(i.v1txt), tc: Math.max(0.2, i.t_b - i.t0 - 0.3), te: Math.max(0.6, i.t_b - i.t0 + 0.6), label0: i.l0 || 'Vorher', label1: i.l1 || 'Heute', ...look, box: 'compare', counter: 'count', badge: 'mult' })
    } else keep.push(i)
  }
  return { scenes, inserts: keep }
}
