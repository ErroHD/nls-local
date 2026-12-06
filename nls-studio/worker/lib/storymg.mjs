// Storytelling with designed motion graphics (owner 2026-11-29: "Storytelling: achte besonders darauf, nicht immer die
// gleichen Motion Graphics"). Erik's video stays the base (his cuts, captions, sounds); a share of his insert moments
// becomes one of our designed graphics of the same content, full frame over the footage, in a theme of its own and with
// a different design for every graphic, so two storytelling videos never show the same graphics in the same pattern:
//   his balance / slot number / amount title  -> number designs      his stamp / crossed list -> negation designs
//   his list (chips, ticks, word pop)          -> steps designs      his bar compare          -> comparison designs
//   his call to action                         -> call designs       a term / stacked title   -> statement designs
// Which moments, how many and where: the video's structure template (lib/structure.mjs, storytelling: hook, curve,
// share, ending); which designs: rankDesigns over the customer's storytelling history (never the last video's set).
// Rules: local/RULES.md "Storytelling".
import { rng } from './broll.mjs'
import { applyDesigns, designKey, pickDesigns, rankDesigns } from './mgdesign.mjs'
import { graphicSfx } from './mgsfx.mjs'
import { pickTheme, themeKey, themeVars } from './mgtheme.mjs'
import { parseAmount } from './scenes.mjs'
import { allCurves, CURVES, ensureFirstGraphic, pickStructure, structureKey } from './structure.mjs'

const r2 = (x) => Math.round(x * 100) / 100
const bare = (w) => String(w).replace(/[^\p{L}\p{N}]/gu, '')
const SHARE = { light: 0.35, half: 0.55, heavy: 0.8 }
/** His insert kinds that stay his: they have no designed counterpart (the clock, the alarm, the freeze frame). */
const KEEP = new Set(['DigitalAlarm', 'SpinClock', 'PauseFreeze', 'KeyStack', 'CommentCard'])

/**
 * "High-Ticket Sales" as one word (owner rule: always "High-Ticket Sales", never "Sales" alone): a design that shows only
 * the key word of a phrase showed a bare "Sales" (5bde45, 2026-12-03). The transcript has "High-Ticket"/"High" "-Ticket".
 */
export function joinHighTicket(words) {
  const out = []
  const bare = (w) => String(w ?? '').toLowerCase().replace(/[^a-z]/g, '')
  for (let i = 0; i < words.length; i++) {
    const w = words[i]
    const two = bare(w.w) === 'high' && bare(words[i + 1]?.w) === 'ticket'
    const head = bare(w.w) === 'highticket' ? 1 : two ? 2 : 0
    const s = words[i + head]
    if (head && s && /^sales\b/i.test(String(s.w))) {
      out.push({ ...w, w: 'High-Ticket ' + String(s.w), e: s.e ?? w.e })
      i += head
    } else out.push(w)
  }
  return out
}

/** Designs of the negation kind that strike their items through (Stempel, NEIN-Stapel, Schalter aus). */
const STRIKERS = new Set(['lstamp', 'dxkinetic', 'dxtoggle'])
const DEAD = [
  [/^(krypto|crypto|kryptos|cryptos)$/i, 'Crypto'],
  [/^(trading|daytrading)$/i, 'Trading'],
  [/^forex$/i, 'Forex'],
  [/^dropshipping$/i, 'Dropshipping'],
  [/^(ecom|ecommerce)$/i, 'E-Commerce'],
  [/^(amazon|fba)$/i, 'Amazon FBA'],
  [/^nfts?$/i, 'NFTs'],
  [/^sportwetten$/i, 'Sportwetten'],
  [/^gambling$/i, 'Gambling'],
]
const deadName = (w) => DEAD.find(([re]) => re.test(bare(w)))?.[1] ?? null

/**
 * The moments he names business models (Dropshipping, Crypto, Trading ...): [{ start, end, items: [[name, t]],
 * stampAt, missed }]. Names said within 2.5 s form one graphic (max. 3 names); graphics at least 6 s apart, max. 3.
 */
export function deadModels(words, dur) {
  const hits = joinHighTicket(words).map((w) => ({ w, name: deadName(w.w) })).filter((h) => h.name && h.w.s > 1.2 && h.w.s < dur - 3)
  const groups = []
  for (const h of hits) {
    const g = groups.at(-1)
    if (g && h.w.s - g.at(-1).w.s < 2.5) { if (!g.some((x) => x.name === h.name) && g.length < 3) g.push(h) } else groups.push([h])
  }
  const out = []
  for (const g of groups) {
    const start = r2(Math.max(0.2, g[0].w.s - 0.1))
    if (out.length >= 3 || (out.length && start < out.at(-1).end + 6)) continue
    const last = g.at(-1).w
    const end = r2(Math.min(dur - 0.4, start + 3.2, Math.max(start + 2.6, (last.e ?? last.s + 0.4) + 1.4)))
    const items = g.map((h, i) => [h.name, r2(Math.max(0.2 + i * 0.3, h.w.s - start))])
    const after = words.filter((w) => w.s >= g[0].w.s - 2 && w.s <= last.s + 3).map((w) => bare(w.w).toLowerCase())
    out.push({ start, end, items, stampAt: r2(Math.min(end - start - 0.8, Math.max(1.1, items.at(-1)[1] + 0.6))), missed: after.includes('verpasst') })
  }
  return out
}

/** The words said from a to b ([w, s from a, 0]) and their text. */
function said(words, a, b, max = 7) {
  words = joinHighTicket(words)
  const ws = words.filter((w) => w.s >= a - 0.05 && w.s < b).slice(0, max)
  return { text: ws.map((w) => String(w.w).replace(/[,;:.]+$/, '')).join(' '), words: ws.map((w, i) => [String(w.w).replace(/[,;:.]+$/, ''), r2(Math.max(0.02 + i * 0.03, w.s - a)), 0]) }
}

/**
 * One of his inserts as a base line scene with the same content ({ comp, vars } or null). Only what he shows or what is
 * said: amounts from his insert, items and words as he extracted them, never a label he did not have.
 */
export function asDesign(ins, words) {
  const t0 = ins.t0
  const amount = (txt) => parseAmount(String(txt ?? '').replace(/[–-].*$/, ''))
  switch (ins.kind) {
    case 'BalanceCard':
    case 'DayCard':
      return Number(ins.v1) > 0 ? { comp: 'lcounter', vars: { value: Number(ins.v1), suffix: '€', label: '', word: '', landAt: r2(Math.max(1, Math.min(2.2, (ins.t_end ?? t0 + 1.5) - t0))) } } : null
    case 'SlotNumber': {
      const a = amount(ins.text)
      return a ? { comp: 'lcounter', vars: { value: a.value, suffix: '€', label: '', word: '', landAt: r2(Math.max(1, Math.min(2, (ins.lock0 ?? 1) + 0.3))) } } : null
    }
    case 'BigTitle': {
      if (ins.sub === 'IN DIE KOMMENTARE' && ins.text) return { comp: 'kommentar', vars: { word: String(ins.text).slice(0, 14), title: 'Kommentiere' } }
      const a = /€/.test(ins.text ?? '') ? amount(ins.text) : null
      if (a) return { comp: 'lcounter', vars: { value: a.value, suffix: '€', label: '', word: ins.sub && /monat/i.test(ins.sub) ? 'im Monat' : '', landAt: 1.2 } }
      const s = said(words, t0, t0 + 2.4)
      return s.words.length >= 2 ? { comp: 'jkinetic', vars: { phrases: [[s.text, 0.02]], words: s.words } } : null
    }
    case 'Stamp': {
      const before = said(words, t0 - 1.6, t0 + 0.2, 4)
      return before.words.length ? { comp: 'lstamp', vars: { items: [[before.text, 0.25]], stamp: String(ins.text ?? 'NEIN').slice(0, 12), stampAt: 1.1, title: '', word: '' } } : null
    }
    case 'Checklist': {
      const rows = (ins.items ?? []).filter((x) => x?.[0])
      if (rows.length < 2) return null
      const neg = rows.filter((x) => x[2] === false)
      if (neg.length >= 2) return { comp: 'lstamp', vars: { items: neg.slice(0, 3).map((x) => [String(x[0]), r2(Math.max(0.2, x[1] - t0))]), stamp: 'NEIN', stampAt: r2(Math.max(1, Math.min(2.2, neg.at(-1)[1] - t0 + 0.6))), title: '', word: '' } }
      return { comp: 'lgears', vars: { items: rows.slice(0, 3).map((x) => [String(x[0]), r2(Math.max(0.2, x[1] - t0))]), title: '', label: '' } }
    }
    case 'Chips':
    case 'WordPop': {
      const rows = (ins.items ?? ins.words ?? []).filter((x) => x?.[0])
      return rows.length >= 2 ? { comp: 'lgears', vars: { items: rows.slice(0, 3).map((x) => [String(x[0]), r2(Math.max(0.2, x[1] - t0))]), title: '', label: '' } } : null
    }
    case 'BarCompare': {
      const a = amount(ins.v0txt), b = amount(ins.v1txt)
      return a && b ? { comp: 'lbars', vars: { items: [[String(ins.l0 ?? 'Vorher'), a.value], [String(ins.l1 ?? 'Heute'), b.value]], suffix: '€', winner: 1, title: '' } } : null
    }
    case 'StackTitle': {
      const s = said(words, t0, t0 + 2.6)
      return s.words.length >= 2 ? { comp: 'jkinetic', vars: { phrases: [[s.text, 0.02]], words: s.words } } : null
    }
    default:
      return null
  }
}

/**
 * Picks which of his inserts become designed graphics and builds them. Returns { inserts (his, the converted ones
 * removed), cues and hideCaps (theirs removed / added), hf (our graphics: hfInsert objects in the theme, each another
 * design), sfx (their matched sounds), names: { structure, design, theme } for the history }.
 * `words` = his transcript words { w, s, e }; `history` = the customer's history.
 */
export function storyGraphics({ inserts, cues = [], hideCaps = [], words, dur, seed = 1, history = {} }) {
  const structure = pickStructure('storytelling', seed, history.structures ?? [])
  const r = rng((seed >>> 0) ^ 0x51a7)
  const theme = pickTheme(seed ^ 0x5707, history.storyThemes ?? [])
  const palette = themeVars(theme)
  const designs = pickDesigns(seed ^ 0x5d00, history.storyDesigns ?? [])
  const ranked = rankDesigns(seed ^ 0x5d00, designs, history.storyDesigns ?? [])
  const curve = allCurves()[structure.curve] ?? CURVES.even
  const fifth = (t) => Math.min(4, Math.floor((t / Math.max(1, dur)) * 5))
  const isCta = (x) => x.kind === 'BigTitle' && x.sub === 'IN DIE KOMMENTARE'
  // candidates: his inserts that have a designed counterpart (the opening counts too)
  const cands = inserts.map((x) => ({ x, d: KEEP.has(x.kind) ? null : asDesign(x, words) })).filter((c) => c.d)
  const want = Math.max(1, Math.round(cands.length * (SHARE[structure.share] ?? 0.55)))
  // by the curve: a moment in a heavy fifth first (seeded); the ending's and the hook's moments by their rule
  const score = (c) => curve[fifth(c.x.t0)] + r() * 0.8 + (isCta(c.x) ? (structure.ending === 'call' ? 9 : structure.ending === 'erik' ? -9 : 0) : 0) + (c.x.t0 < 3.2 ? (structure.hook === 'erik' ? -9 : 9) : 0)
  const chosen = new Set(cands.sort((a, b) => score(b) - score(a)).slice(0, want).filter((c) => score(c) > -5).map((c) => c.x))
  // our graphic's window: his moment, 2.4-3.2 s long, never into his next insert or ours
  const all = [...inserts].sort((a, b) => a.t0 - b.t0)
  let hf = []
  for (const x of all) {
    if (!chosen.has(x)) continue
    const d = asDesign(x, words)
    const next = all.find((y) => y.t0 > x.t0 + 0.01 && !chosen.has(y))
    const nextOurs = all.find((y) => y.t0 > x.t0 + 0.01 && chosen.has(y))
    const start = r2(Math.max(0.2, x.t0))
    const end = r2(Math.min(dur - 0.4, Math.max(x.t1, start + 2.4), start + 3.2, next ? next.t0 - 0.3 : Infinity, nextOurs ? nextOurs.t0 - 0.3 : Infinity))
    if (end - start < 1.6) { chosen.delete(x); continue }
    hf.push({ type: 'hfInsert', comp: d.comp, start, end, land: 0.3, family: 'full', his: x.kind, vars: { ...d.vars, ...palette, cam: hf.length % 4 } })
  }
  // owner 2026-12-05 ("bei dem Video über Dropshipping, Trading und so ... so hinmachen wie Dropshipping und dann es
  // durchstreichen, als Graphic Motion"): the business models he left behind as a negation graphic whose design strikes
  // the words through; it wins over any other graphic in its window and never becomes a camera world
  for (const d of deadModels(words, dur)) {
    const stamp = d.missed ? 'VERPASST' : 'NEIN'
    const striker = (ranked?.negation ?? []).find((c) => STRIKERS.has(c)) ?? 'lstamp'
    const keep = hf.filter((h) => !(h.start < d.end + 0.3 && h.end > d.start - 0.3))
    hf.length = 0
    hf.push(...keep)
    for (const x of all) if (x.t0 < d.end + 0.3 && x.t1 > d.start - 0.3) chosen.add(x)
    hf.push({ type: 'hfInsert', comp: 'lstamp', design: striker, fixedComp: true, dead: true, start: d.start, end: d.end, land: 0.3, family: 'full', vars: { ...palette, items: d.items, stamp, stampAt: d.stampAt, title: '', word: '', cam: 0 } })
  }
  hf = applyDesigns(hf, designs, palette, ranked)
  // the hook: a designed graphic by 3 s (graphic / statement hooks), from the words said there
  if (structure.hook !== 'erik') {
    const used = new Set(hf.map((x) => x.comp))
    const comp = ranked.statement.find((c) => !used.has(c)) ?? 'jkinetic'
    const blockers = all.filter((x) => !chosen.has(x) && x.t0 < 3.4).map((x) => ({ start: x.t0, end: x.t1 }))
    if (!blockers.some((b) => b.start < 3)) {
      const fg = ensureFirstGraphic([...hf, ...blockers.map((b) => ({ ...b, blocker: true }))], { words, dur, comp, palette, from: 0.6 })
      hf = fg.inserts.filter((x) => !x.blocker)
    }
  }
  // ending "statement": the last whole clause as a statement graphic, when nothing else stands there
  if (structure.ending === 'statement') {
    const tail = words.filter((w, i) => w.s > dur * 0.7 && w.s < dur - 3 && (i === 0 || /[,.;:!?]$/.test(String(words[i - 1].w))))
    const at = tail.at(-1)
    const busy = (a, b) => [...all.filter((y) => !chosen.has(y)).map((y) => [y.t0, y.t1]), ...hf.map((y) => [y.start, y.end])].some(([p, q]) => a < q + 0.3 && b > p - 0.3)
    if (at && !busy(at.s - 0.05, at.s + 2.6)) {
      const used = new Set(hf.map((x) => x.comp))
      const comp = ranked.statement.find((c) => !used.has(c)) ?? 'jkinetic'
      const s = said(words, at.s - 0.05, Math.min(dur - 0.5, at.s + 2.6))
      if (s.words.length >= 2) hf.push({ type: 'hfInsert', comp, ...(comp !== 'jkinetic' ? { base: 'jkinetic' } : {}), start: r2(at.s - 0.05), end: r2(Math.min(dur - 0.5, at.s + 2.7)), land: 0.3, family: 'full', role: 'end', vars: { ...palette, phrases: [[s.text, 0.02]], words: s.words, cam: 1 } })
    }
  }
  hf.sort((a, b) => a.start - b.start)
  // his inserts, cues and caption pauses of the converted moments go; our windows pause his captions
  const gone = [...chosen]
  const inGone = (t) => gone.some((x) => t >= x.t0 - 0.15 && t <= x.t1 + 0.05)
  return {
    structure,
    inserts: inserts.filter((x) => !chosen.has(x) && !hf.some((h) => x.t0 < h.end && x.t1 > h.start)),
    cues: cues.filter((c) => !inGone(c[0]) && !hf.some((h) => c[0] >= h.start - 0.1 && c[0] <= h.end)),
    hideCaps: [...hideCaps.filter(([a]) => !gone.some((x) => Math.abs(x.t0 - a) < 0.01)), ...hf.map((h) => [h.start, h.end])],
    hf,
    names: { structure: structureKey(structure), design: designKey(designs), theme: themeKey(theme) },
  }
}

/** The matched sounds of the storytelling graphics (same rules as Just Cut, lib/mgsfx.mjs). */
export const storySfx = (hf, { dir, seed, exists }) => graphicSfx(hf, { dir, seed: seed ^ 0x2f1, exists })
