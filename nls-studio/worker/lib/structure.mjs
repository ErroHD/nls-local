// Structure templates (owner 2026-11-29: "Jedes Video ist bei dir gleich aufgebaut"). Besides the look (theme, designs,
// captions, sounds) every video now gets its own BUILD: how it opens, how dense the graphics are over its length and
// where they peak, how graphics and face (or footage) alternate, how long a graphic stays and how it ends. One template
// per video, picked by the job seed under the install's style DNA (lib/styledna.mjs) and the customer's history: never
// one of the last 5 templates, another hook than the last video, another curve than the last two, another ending than
// the last one. Rules: local/RULES.md "Aufbau".
//
// Customer-invented curves (Variation rule, template CLAUDE.md) live in <repo>/eigene/strukturen.json:
//   { "kurven": { "<name>": [w1, w2, w3, w4, w5] } }   five weights > 0 over the five fifths of the video
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { rng } from './broll.mjs'
import { REPO_ROOT } from './paths.mjs'
import { kineticFromWindow } from './refedit.mjs'
import { INTERJECTION } from './wordfix.mjs'
import { clauseIn } from './mglib.mjs'
import { rankWeighted } from './styledna.mjs'

const r2 = (x) => Math.round(x * 100) / 100

/** Density over the five fifths of a video (the peaks are where the weights are high). */
export const CURVES = {
  even: [1, 1, 1, 1, 1],
  front: [1.7, 1.3, 1, 0.7, 0.55],
  build: [0.6, 0.8, 1, 1.3, 1.5],
  wave: [1.4, 0.7, 1.35, 0.7, 1.2],
  middle: [0.8, 1.2, 1.6, 1.1, 0.6],
  twin: [1.5, 0.7, 0.9, 1.5, 0.7],
}

export function eigeneCurves(file = path.join(REPO_ROOT, 'eigene', 'strukturen.json')) {
  try {
    const k = JSON.parse(readFileSync(file, 'utf8'))?.kurven ?? {}
    return Object.fromEntries(Object.entries(k).filter(([n, w]) => /^[a-z0-9-]{2,30}$/i.test(n) && Array.isArray(w) && w.length === 5 && w.every((x) => Number(x) > 0)).map(([n, w]) => [`eigen-${n}`, w.map(Number)]))
  } catch {
    return {}
  }
}
export const allCurves = () => ({ ...CURVES, ...eigeneCurves() })

/**
 * The axes per format. Just Cut:
 *   hook    graphic (the strongest graphic of the opening lands by 2.8 s), statement (the first clause as a designed
 *           statement), number (a number said in the opening, counted up), question (a question said in the opening),
 *           cold (a full-screen graphic from 0.25 s, before the face)
 *   curve   CURVES: where the graphics bunch up
 *   rhythm  face time between two graphics: steady 1.6 s, tight 0.9 s, bursts (0.6 s pairs, then 3 s of face)
 *   length  snappy 2.4 s, mixed (2.4 / 3.2 s in turn), held 3.2 s
 *   ending  call (the call to action as a graphic, when it is said), statement (the last clause as a statement),
 *           clean (the last 4.5 s are face only), echo (the last graphic is of the opening's kind)
 *   perMin  graphics per minute, 10-14 (owner 2026-11-29: "viel mehr zwischendurch")
 * Storytelling (Erik's video with our designed graphics in it):
 *   hook    erik (his opening), graphic (a designed graphic of the first amount / statement by 3 s), statement
 *   curve   where the designed graphics sit
 *   share   light / half / heavy: how many of his insert moments become one of our designed graphics
 *   ending  call (his CTA as a designed call graphic), erik (his green CTA title), statement
 */
export const AXES = {
  // no 'cold' (a graphic before the face): owner 2026-11-30 "erste Sekunde muss immer Gesicht sein"
  justcut: { hook: ['graphic', 'statement', 'number', 'question'], curve: null, rhythm: ['steady', 'tight', 'bursts'], length: ['snappy', 'mixed', 'held'], ending: ['call', 'statement', 'clean', 'echo'], perMin: ['10', '11', '12', '13', '14'] },
  storytelling: { hook: ['erik', 'graphic', 'statement'], curve: null, share: ['light', 'half', 'heavy'], ending: ['call', 'erik', 'statement'] },
}
const axesOf = (format) => Object.fromEntries(Object.entries(AXES[format]).map(([k, v]) => [k, v ?? Object.keys(allCurves())]))

export const structureKey = (s) => [s.format, ...Object.keys(AXES[s.format]).map((k) => s[k])].join('|')
export function parseStructure(key) {
  const [format, ...vals] = String(key ?? '').split('|')
  if (!AXES[format]) return null
  const axes = axesOf(format)
  const s = { format }
  Object.keys(AXES[format]).forEach((k, i) => (s[k] = vals[i]))
  return Object.entries(axes).every(([k, v]) => v.includes(s[k])) ? s : null
}

/**
 * The template of a video. `recent` = earlier structure keys of this customer (any format), oldest first.
 * Every axis is ranked by the DNA (a weighted random order from the seed); the first combination that passes the
 * history rules wins.
 */
export function pickStructure(format, seed, recent = []) {
  const axes = axesOf(format)
  const mine = recent.map(parseStructure).filter((s) => s?.format === format)
  const last = mine.at(-1)
  const keys5 = new Set(mine.slice(-5).map(structureKey))
  const curves2 = new Set(mine.slice(-2).map((s) => s.curve))
  const r = rng((seed >>> 0) ^ 0x57c3)
  const ranked = Object.fromEntries(Object.entries(axes).map(([k, v]) => [k, rankWeighted(v, r, k, (n) => `${format}:${n}`)]))
  const ok = (s, strict) => !keys5.has(structureKey(s)) && (!strict || ((!last || (s.hook !== last.hook && s.ending !== last.ending)) && !curves2.has(s.curve)))
  for (const strict of [true, false]) {
    // walk the ranked axes in order: the first fitting combination is the most "this install" one
    const names = Object.keys(axes)
    const idx = names.map(() => 0)
    for (let tries = 0; tries < 400; tries++) {
      const s = { format, ...Object.fromEntries(names.map((k, i) => [k, ranked[k][idx[i] % ranked[k].length]])) }
      if (ok(s, strict)) return s
      // next combination: advance a seeded axis (mixed radix, so near-favourite combinations come first)
      const i = Math.floor(r() * names.length)
      idx[i]++
    }
  }
  return { format, ...Object.fromEntries(Object.entries(axes).map(([k, v]) => [k, v[0]])) }
}

/** One plain German line for the log and the plan dump. */
export function describeStructure(s) {
  if (!s) return ''
  const HOOK = { graphic: 'Grafik zuerst', statement: 'Aussage als Grafik', number: 'Zahl zuerst', question: 'Frage zuerst', cold: 'Kalt-Start (Grafik vor dem Gesicht)', erik: 'Eriks Eröffnung' }
  const END = { call: 'Aufruf als Grafik', statement: 'Schluss-Aussage', clean: 'ruhiges Ende (nur Gesicht)', echo: 'Echo der Eröffnung', erik: 'Eriks Aufruf' }
  const parts = [`Einstieg: ${HOOK[s.hook] ?? s.hook}`, `Dichte: ${s.curve}`]
  if (s.rhythm) parts.push(`Rhythmus: ${s.rhythm}`)
  if (s.length) parts.push(`Länge: ${s.length}`)
  if (s.perMin) parts.push(`${s.perMin}/min`)
  if (s.share) parts.push(`Anteil Design-Grafiken: ${s.share}`)
  parts.push(`Ende: ${END[s.ending] ?? s.ending}`)
  return parts.join(' · ')
}

// ------------------------------------------------------------------ Just Cut: the windows of the graphics
export const JC_FIRST_BY = 3.0 // a designed graphic has STARTED by 3 s, always (owner 2026-11-29, hard rule)
const GAP = { steady: [1.6], tight: [0.9], bursts: [0.6, 3.0] }
// Owner 2026-12-14 (Benya): motion graphics were often too long -> no graphic stands longer than MG_MAX seconds.
// NLS_MG_MAX overrides it (seconds, 1.2-4).
const mgEnv = Number(process.env.NLS_MG_MAX)
export const MG_MAX = mgEnv >= 1.2 && mgEnv <= 4 ? mgEnv : 2.0
const LEN = { snappy: [MG_MAX], mixed: [MG_MAX], held: [MG_MAX] }
export const gapOf = (s, i) => (GAP[s?.rhythm] ?? GAP.steady)[i % (GAP[s?.rhythm] ?? GAP.steady).length]
export const lenOf = (s, i) => (LEN[s?.length] ?? LEN.mixed)[i % (LEN[s?.length] ?? LEN.mixed).length]

const bare = (w) => String(w).replace(/[^\p{L}\p{N}]/gu, '')
const NUMWORD = /^(zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn|zwanzig|dreißig|fünfzig|hundert|tausend|\d[\d.,]*k?)$/i
const NEG = /\b(nicht|kein\w*|nie|niemals|ohne|falsch|vergiss|bringt nichts)\b/i
const STEP = /\b(erst\w*|zuerst|dann|danach|schritt\w*|am ende|zweitens|drittens)\b/i
const CTA = /\b(kommentier\w*|schreib\w*|folg\w*|link|bio|dm|nachricht)\b/i

/** What a window most likely shows, from the words said in it (the planner decides; this is its hint). */
export function hintOf(words) {
  const text = words.map((w) => w.w).join(' ')
  if (words.some((w) => /\d/.test(w.w) || NUMWORD.test(bare(w.w)))) return 'number'
  if (NEG.test(text)) return 'negation'
  if (STEP.test(text)) return 'steps'
  if (CTA.test(text)) return 'call'
  return 'statement'
}

/** Clause starts: words after a punctuation mark or a pause of 0.35 s (where a graphic can begin on a fresh thought). */
export function clauseStarts(words) {
  return words.filter((w, i) => i === 0 || /[,.;:!?…]$/.test(String(words[i - 1].w)) || w.s - (words[i - 1].e ?? words[i - 1].s + 0.3) >= 0.35)
}

/**
 * The Just Cut graphic windows in the build of `structure`: the opening by the hook type (a window that starts by
 * JC_FIRST_BY, always), the ending, then filled up to `perMin` per minute along the curve (new windows on clause
 * starts), every window cut to the template's length and face gap. `ins` = josephPlan's windows (hfInsert objects).
 * `shown` = proof windows nothing may cover. Returns new windows, each with `hint` (number / negation / steps / call /
 * statement) and `role` (open / end / fill / plan).
 */
export function shapeWindows(ins, { sentences, dur, structure, shown = [], seed = 1 }) {
  const s = structure ?? { hook: 'graphic', curve: 'even', rhythm: 'steady', length: 'mixed', ending: 'statement', perMin: '12' }
  const words = sentences.flatMap((x) => x.words).filter((w) => Number.isFinite(w.s))
  const r = rng((seed >>> 0) ^ 0x3a7d)
  const inWin = (a, b) => words.filter((w) => w.s >= a - 0.05 && w.s < b)
  const blocked = (a, b) => shown.some(([s0, s1]) => a < s1 + 0.2 && b > s0 - 0.2)
  let out = ins.map((x) => ({ ...x, role: 'plan', hint: x.hint ?? hintOf(inWin(x.start, x.end)) }))

  // ---- opening: by the hook type, always started by JC_FIRST_BY (cold: before the face)
  const starts = clauseStarts(words)
  const early = (lo, hi) => starts.filter((w) => w.s >= lo && w.s <= hi)
  let open = null
  const firstFrom = 1.2 // the first second is always his face (owner 2026-11-30); the graphic lands by 3 s
  const latest = JC_FIRST_BY - 0.25
  if (s.hook === 'number') {
    const n = words.find((w) => w.s <= latest && (/\d/.test(w.w) || NUMWORD.test(bare(w.w))))
    if (n) open = { start: Math.min(latest, Math.max(firstFrom, n.s - 0.35)), hint: 'number' }
  }
  if (!open && s.hook === 'question') {
    const q = sentences.find((x) => x.words[0]?.s <= latest && /\?$/.test(String(x.words.at(-1)?.w)))
    if (q) open = { start: Math.min(latest, Math.max(firstFrom, q.words[0].s - 0.05)), hint: 'statement', question: true }
  }
  if (!open && s.hook === 'cold') open = { start: Math.max(0.25, Math.min(0.6, words[0]?.s ?? 0.25)), hint: 'statement', cold: true }
  if (!open) {
    // graphic / statement (and the fallbacks of number / question): a clause that starts in the opening
    const c = early(firstFrom, latest)[0] ?? words.find((w) => w.s >= firstFrom && w.s <= latest)
    const at = c ? c.s - 0.05 : Math.min(latest, Math.max(firstFrom, words.find((w) => w.s >= firstFrom)?.s ?? firstFrom))
    open = { start: Math.min(latest, Math.max(firstFrom, at)), hint: s.hook === 'graphic' ? hintOf(inWin(at, at + 2.6)) : 'statement' }
  }
  open.start = r2(open.start)
  const openLen = Math.min(MG_MAX, Math.max(2.0, lenOf(s, 0)))
  const openWin = { type: 'hfInsert', comp: open.hint === 'number' ? 'jgraph' : 'jkinetic', start: open.start, end: r2(Math.min(dur - 0.6, open.start + openLen)), vars: {}, family: 'full', role: 'open', hint: open.hint, ...(open.cold ? { cold: true } : {}), ...(open.question ? { question: true } : {}) }
  // a planned window that already starts in the opening keeps its scene when the hook allows it (graphic / statement)
  const planned0 = out.find((x) => x.start <= latest && x.start >= firstFrom)
  if (planned0 && ['graphic'].includes(s.hook)) {
    planned0.role = 'open'
  } else {
    out = out.filter((x) => !(x.start < openWin.end + gapOf(s, 0) && x.end > openWin.start - 0.3))
    out.push(openWin)
  }
  out.sort((a, b) => a.start - b.start)

  // ---- ending
  if (s.ending === 'clean') out = out.filter((x) => x.role === 'open' || x.start <= dur - 4.5)
  else if (s.ending === 'call' || s.ending === 'statement') {
    const tail = words.filter((w) => w.s >= dur * 0.65 && w.s <= dur - 2.6)
    const at = s.ending === 'call' ? tail.find((w) => CTA.test(w.w)) : clauseStarts(words).filter((w) => w.s >= dur * 0.65 && w.s <= dur - 2.6).at(-1)
    if (at && !blocked(at.s - 0.1, at.s + MG_MAX)) {
      const w = { type: 'hfInsert', comp: 'jkinetic', start: r2(Math.max(0.2, at.s - 0.1)), end: r2(Math.min(dur - 0.6, at.s - 0.1 + MG_MAX)), vars: {}, family: 'full', role: 'end', hint: s.ending === 'call' ? 'call' : 'statement' }
      out = out.filter((x) => x.role === 'open' || !(x.start < w.end + 0.6 && x.end > w.start - 0.6))
      out.push(w)
    }
  } else if (s.ending === 'echo' && out.length >= 2) {
    const last = out.filter((x) => x.role !== 'open').at(-1)
    if (last) Object.assign(last, { role: 'end', hint: out.find((x) => x.role === 'open')?.hint ?? last.hint, echo: true })
  }
  out.sort((a, b) => a.start - b.start)

  // ---- density along the curve: new windows on clause starts in the fifths below their share
  const curve = allCurves()[s.curve] ?? CURVES.even
  // planned ~20 % over the target: the planner leaves out windows whose words do not carry a graphic (phrase not said as
  // one run, a kind over its cap), the first render test (90 s, 10/min) kept 12 of 14
  const total = Math.max(3, Math.round((dur / 60) * (Number(s.perMin) || 12) * 1.2))
  const sum = curve.reduce((a, b) => a + b, 0)
  const want = curve.map((w) => (total * w) / sum)
  const fifth = (t) => Math.min(4, Math.floor((t / Math.max(1, dur)) * 5))
  const fits = (a, i) => {
    const b = a + lenOf(s, i)
    if (a < 1.2 || b > dur - 0.6 || blocked(a, b)) return false
    if (s.ending === 'clean' && a > dur - 4.5) return false
    const prev = out.filter((x) => x.start <= a).at(-1)
    const next = out.find((x) => x.start > a)
    if (prev && a < prev.end + gapOf(s, out.indexOf(prev))) return false
    if (next && b + gapOf(s, out.length) > next.start) return false
    return true
  }
  // where a new graphic may begin: clause starts first, else a strong word (a noun, a number) said on its own
  const strong = words.filter((w, i) => i > 0 && (/\d/.test(w.w) || NUMWORD.test(bare(w.w)) || (/^\p{Lu}/u.test(bare(w.w)) && bare(w.w).length >= 5)))
  const cands0 = [...new Map([...starts.map((w) => [w.s, { w, k: 0 }]), ...strong.map((w) => [w.s, { w, k: 0.6 }])]).values()].sort((a, b) => a.w.s - b.w.s)
  for (let round = 0; round < 3 * total && out.length < total + 2; round++) {
    const have = [0, 0, 0, 0, 0]
    for (const x of out) have[fifth(x.start)]++
    // the fifth that lacks most (seeded tie-break)
    const order = [0, 1, 2, 3, 4].map((k) => ({ k, need: want[k] - have[k] + r() * 0.01 })).sort((a, b) => b.need - a.need)
    let added = false
    for (const { k, need } of order) {
      if (need < 0.5) break
      const lo = (k * dur) / 5, hi = ((k + 1) * dur) / 5
      const cands = cands0.filter(({ w }) => w.s >= lo && w.s < hi).map(({ w, k }) => ({ a: r2(Math.max(0.2, w.s - 0.05)), k })).filter((c) => fits(c.a, out.length))
      if (!cands.length) continue
      // the earliest candidate that fits (packing from the left keeps the rest of a gap in one piece, so it can still
      // take another graphic; placing in the middle of a gap left two halves too short for one), clause starts before
      // strong words, seeded among near-equals
      const early = (c) => c.a + c.k * 1.5 + r() * 0.8
      const a = cands.sort((p, q) => early(p) - early(q))[0].a
      out.push({ type: 'hfInsert', comp: 'jpaper', start: a, end: r2(a + lenOf(s, out.length)), vars: {}, family: 'full', role: 'fill', hint: hintOf(inWin(a, a + 2.6)) })
      out.sort((p, q) => p.start - q.start)
      added = true
      break
    }
    if (!added) break
  }
  // a fifth far above its share gives up planned windows (never the opening or the ending)
  for (let k = 0; k < 5; k++) {
    const here = out.filter((x) => fifth(x.start) === k && x.role === 'plan')
    // a quiet fifth of the curve (weight under 1) keeps no more than its share, so the curve is visible even where the
    // planner's windows (the spoken moments) are the same from video to video; which ones go is seeded
    const extra = out.filter((x) => fifth(x.start) === k).length - Math.ceil(want[k] + (curve[k] < 1 ? 0 : 1))
    for (const x of [...here].sort(() => r() - 0.5).slice(0, Math.max(0, extra))) out = out.filter((y) => y !== x)
  }

  // ---- lengths and face gaps of the template; a window squeezed under 1.4 s goes (never the opening)
  out.sort((a, b) => a.start - b.start)
  const kept = []
  out.forEach((x, i) => {
    const nx = out[i + 1]
    const end = Math.min(x.start + lenOf(s, i), dur - 0.6, nx ? nx.start - Math.min(gapOf(s, i), 0.3 + gapOf(s, i) * 0.5) : Infinity)
    const y = { ...x, end: r2(end) }
    if (y.end - y.start >= 1.4 || y.role === 'open') kept.push(y)
  })
  return kept
}

/** True when a designed graphic starts within `by` seconds (the first-3-s rule; QA and tests use it). */
export const graphicByStart = (inserts, by = JC_FIRST_BY) => inserts.some((x) => x.start <= by + 1e-6)

/**
 * The hard rule (owner 2026-11-29: "in den ersten 3 Sekunden muss immer eine Motion Graphic sein"): when the plan left
 * nothing that starts by `by` (Claude chose "none", a phrase was not said that way, a window fell to the face rules),
 * the clause said there becomes a designed statement graphic (`comp`, the video's next unused statement design, in the
 * theme `palette`). Only spoken words: the scene shows the words as they are said. A graphic right after it is moved
 * back to keep 0.3 s between them, or, when that leaves it under 1.4 s, gives way. Returns { inserts, added }.
 */
export function ensureFirstGraphic(inserts, { words, dur, by = JC_FIRST_BY, from = 1.2, comp = 'jkinetic', palette = {} }) {
  if (graphicByStart(inserts, by)) return { inserts, added: null }
  const toks = words.filter((w) => Number.isFinite(w.s) && bare(w.w))
  const first = toks.find((w) => w.s >= from - 0.35) ?? toks[0]
  const start = r2(Math.min(by - 0.2, Math.max(Math.min(from, first?.s ?? from) - 0.05, 1.0)))
  let next = inserts.filter((x) => x.end > start).sort((a, b) => a.start - b.start)[0]
  let maxEnd = Math.min(dur - 0.6, start + MG_MAX, next ? next.start - 0.3 : Infinity)
  let rest = inserts
  if (next && maxEnd - start < 1.6) {
    // the next graphic starts too close: it gives way (it keeps its moment only when it still has 1.4 s after us)
    rest = inserts.filter((x) => x !== next)
    maxEnd = Math.min(dur - 0.6, start + MG_MAX, rest.find((x) => x.start > start)?.start - 0.3 || Infinity)
    next = null
  }
  const k = kineticFromWindow(toks, { start, end: maxEnd }, { minStart: start, maxEnd })
  let vars
  let end = maxEnd
  if (k && k.start <= by) {
    vars = { phrases: [[k.text, 0.02]], words: k.words }
    end = k.end
  } else {
    // no whole clause fits: the words said from here, as they are said (at most 6)
    const ws = toks.filter((w) => w.s >= start - 0.05 && w.s < maxEnd - 0.45).slice(0, 6)
    if (!ws.length) return { inserts, added: null }
    vars = { phrases: [[ws.map((w) => String(w.w).replace(/[,;:.]+$/, '')).join(' '), 0.02]], words: ws.map((w, i) => [String(w.w).replace(/[,;:.]+$/, ''), r2(Math.max(0.02 + i * 0.03, w.s - start)), 0]) }
  }
  const added = { type: 'hfInsert', comp, base: comp === 'jkinetic' ? undefined : 'jkinetic', start, end: r2(Math.max(start + 1.4, end)), land: 0.3, family: 'full', role: 'open', first: true, vars: { ...palette, ...vars, cam: 0 } }
  if (!added.base) delete added.base
  return { inserts: [...rest, added].sort((a, b) => a.start - b.start), added }
}

// ------------------------------------------------------------------ Just Cut density floor (1.7.2c)
// The 1.7.2b test take had 8 graphics in 89 s with 14 s of face only (owner: >= 10 a minute, never more than 6 s of
// face only, except the proof footage). Windows went at four places (a replacement without type, the kinetic cap of 4,
// a clause the rules could not draw, the end); the floor below closes every stretch that is left.
export const JC_MAX_FACE = 6
export const JC_MIN_PER_MIN = 10

/** A fill graphic must say something (1.7.3 at 5 fps: "habe gemerkt", "Was passiert ist" stood alone): at least 3
 * words and a noun (a capitalised word after the first) or a number. */
export function saysSomething(text) {
  const ws = String(text ?? '').split(/\s+/).filter(Boolean)
  return ws.length >= 3 && ws.some((w, i) => /\d/.test(w) || (i > 0 && /^\p{Lu}/u.test(w)))
}

/** The face-only stretches between graphics (proof footage in `shown` does not count), graphics per minute (a template
 * counts its beats) and the longest stretch. */
export function densityOf(inserts, { dur, shown = [] }) {
  const xs = [...inserts].sort((a, b) => a.start - b.start)
  const gaps = []
  let t = 0
  for (const x of xs) {
    if (x.start > t) gaps.push([t, x.start])
    t = Math.max(t, x.end)
  }
  if (dur > t) gaps.push([t, dur])
  // the longest piece of face in the stretch: proof footage (shown) cuts it, it is no face-only time
  const face = ([a, b]) => {
    let best = 0
    let t = a
    for (const [p, q] of [...shown].sort((u, v) => u[0] - v[0])) {
      if (q <= t || p >= b) continue
      best = Math.max(best, Math.max(t, Math.min(b, p)) - t)
      t = Math.max(t, Math.min(b, q))
    }
    return Math.max(best, b - t)
  }
  const count = xs.reduce((acc, x) => acc + (x.beats ?? 1), 0)
  const fs = gaps.map((g) => ({ a: r2(g[0]), b: r2(g[1]), face: r2(face(g)) }))
  return { count, perMin: r2(count / (Math.max(1, dur) / 60)), maxGap: r2(Math.max(0, ...fs.map((g) => g.face))), gaps: fs }
}

/**
 * Every face-only stretch over `maxGap` s gets a kinetic graphic of the clause said there (a designed word stack of the
 * spoken words, never an empty window), and while the video has fewer than `perMin` graphics a minute the longest
 * stretch that leaves face on both sides gets one. Clause starts first, interjections ("Boah", "Digga") and clauses with
 * a misheard word (wordfix) are skipped. Only spoken words: a stretch where nothing clean is said stays as it is.
 * `vars` dress the new graphics (the video's theme). Returns { inserts, added }.
 */
export function fillFaceGaps(inserts, { words, dur, shown = [], maxGap = JC_MAX_FACE, perMin = JC_MIN_PER_MIN, len = 2.6, pad = 0.3, minLen = 1.4, vars = {} }) {
  const toks = (words ?? []).filter((w) => Number.isFinite(w.s) && bare(w.w))
  const starts = new Set(clauseStarts(toks).map((w) => w.s))
  const blocked = (a, b) => shown.some(([s0, s1]) => a < s1 + 0.2 && b > s0 - 0.2)
  let out = [...inserts].sort((a, b) => a.start - b.start)
  const added = []
  const tried = new Set()
  const place = (g, need) => {
    const lo = g.a + pad
    const hi = Math.min(g.b, dur - 0.6) - pad
    if (hi - lo < minLen) return null
    // the target: the middle of the stretch, but never more than maxGap after its start (the rest is the next round's)
    const L = Math.min(len, MG_MAX)
    const target = Math.min(g.a + (g.b - g.a - L) / 2, g.a + maxGap - 1)
    const cands = toks
      .filter((w) => w.s - 0.05 >= lo && w.s + minLen <= hi && !INTERJECTION.test(bare(w.w)))
      .map((w) => ({ w, score: Math.abs(w.s - 0.05 - target) + (starts.has(w.s) ? 0 : 1.5) }))
      .sort((p, q) => p.score - q.score)
    let best = null
    for (const { w, score } of cands.slice(0, 16)) {
      // the whole clean clause that starts here (mglib clauseIn: clause start to clause end, real words, no small money)
      // clauseIn drops a leading "und" / "aber", so the first shown word may sit a little after the candidate
      let c = clauseIn(toks, w.s - 0.05, hi + 0.3, { max: 12 })
      // a list said in short pieces ("Kunden generieren, weiterleiten, fertig."): the comma pieces of one sentence are
      // one clause together (seed 3 of the density test had 8.5 s of face because every piece was under 3 words)
      for (let k = 0; c && k < 3 && c.text.split(' ').length < 3 && /,$/.test(String(c.run.at(-1).w)); k++) {
        const next = toks.find((q) => q.s > c.run.at(-1).s + 0.01)
        const d = next && clauseIn(toks, next.s - 0.05, hi + 0.3, { max: 12 })
        if (!d || d.run[0].s > next.s + 0.01 || c.text.split(' ').length + d.text.split(' ').length > 7) break
        c = { text: `${c.text} ${d.text}`, run: [...c.run, ...d.run] }
      }
      // a clause that says little ("Was passiert ist") only closes a face stretch over maxGap, never for density alone
      if (!c || c.run[0].s < w.s - 0.01 || c.run[0].s > w.s + 0.6 || c.text.split(' ').length < 3 || (need && !saysSomething(c.text))) continue
      const start = r2(Math.max(lo, c.run[0].s - 0.05))
      const end = r2(Math.min(hi, Math.max(start + minLen, (c.run.at(-1).e ?? c.run.at(-1).s + 0.3) + 0.45)))
      // floating point: 62.73 + 1.4 rounds to 64.13, but 64.13 - 62.73 < 1.4 (lost "Was passiert ist" in a 6.4 s gap)
      if (end - start < minLen - 0.011 || blocked(start, end)) continue
      // short clauses read big (1.7.3 at 5 fps: 11-12 words came out as small print); a long one only when nothing else
      const n = c.text.split(' ').length
      const s = score + (n > 7 ? 2 + (n - 7) * 0.5 : 0) + (saysSomething(c.text) ? 0 : 3)
      if (best && best.s <= s) continue
      const ws = c.text.split(' ').map((t, i) => [t, r2(Math.max(0.02, (c.run[i]?.s ?? c.run.at(-1).s) - start)), 0])
      best = { s, x: { type: 'hfInsert', comp: 'jkinetic', start, end, vars: { ...vars, phrases: [[c.text, 0.02]], words: ws }, family: 'full', fixed: true, role: 'fill', hint: 'statement' } }
    }
    return best?.x ?? null
  }
  for (let guard = 0; guard < 80; guard++) {
    const d = densityOf(out, { dur, shown })
    const need = d.count < (perMin * dur) / 60
    const todo = d.gaps
      .filter((g) => !tried.has(`${g.a}-${g.b}`) && (g.face > maxGap || (need && g.b - g.a >= 4.2)))
      .sort((p, q) => q.face - p.face)
    if (!todo.length) break
    const g = todo[0]
    const x = place(g, g.face <= maxGap)
    if (!x) { tried.add(`${g.a}-${g.b}`); continue }
    out = [...out, x].sort((a, b) => a.start - b.start)
    added.push(x)
  }
  return { inserts: out, added }
}

// ------------------------------------------------------------------ Just Cut clean (Erik 2026-12-07)
// "wirklich cleane Untertitel und nur ab und zu paar Motion Graphics ... nicht zu viele, das soll nicht scammy
// ausschauen": after every planning step a Just Cut keeps only a few graphics, far apart. The first one (the 3-second
// rule) and the comment call stay; the rest are ranked by how much they show (a number or a comparison before a
// process before a negation before a statement) and taken while they are at least `minGap` seconds from the others.
// Erik 2026-12-08 reference (ZGd4yRpva): calm full-screen cards every few seconds, so a few more than on 12-07
export const JC_CLEAN = { perMin: 6, minGap: 6, min: 2 }
const RANK = [
  [/^(lcounter|lbars|lcurve|dn|dc|dg|nwaage|nlupe|moneyShow)/, 5],
  [/^(lgears|lorbit|ds|ntrichter|ncheck)/, 4],
  [/^(lstamp|dx)/, 3],
  [/^(kommentar|dk)/, 2],
]
const rankOf = (x) => {
  if (x.role === 'end' && /^(kommentar|dk)/.test(String(x.comp))) return 6
  const hit = RANK.find(([re]) => re.test(String(x.base ?? '')) || re.test(String(x.comp ?? '')))
  return hit ? hit[1] : 1
}
/** The few graphics a clean Just Cut keeps (sorted by time); `keepFirstBy`: the graphic that starts by then stays. */
export function cleanGraphics(inserts, { dur, perMin = JC_CLEAN.perMin, minGap = JC_CLEAN.minGap, min = JC_CLEAN.min, keepFirstBy = 3.2 } = {}) {
  const xs = [...inserts].sort((a, b) => a.start - b.start)
  const max = Math.max(min, Math.round(((Number(dur) || 60) / 60) * perMin))
  const chosen = []
  const far = (x) => chosen.every((c) => Math.abs(x.start - c.start) >= minGap)
  const first = xs.find((x) => x.start <= keepFirstBy)
  if (first) chosen.push(first)
  const order = xs.filter((x) => x !== first).map((x, i) => ({ x, r: rankOf(x), i })).sort((a, b) => b.r - a.r || a.i - b.i)
  // a plain statement (text the captions already say) only when nothing that shows something is left
  for (const { x, r } of order) {
    if (chosen.length >= max) break
    if ((r > 1 || chosen.length < min) && far(x)) chosen.push(x)
  }
  return chosen.sort((a, b) => a.start - b.start)
}
