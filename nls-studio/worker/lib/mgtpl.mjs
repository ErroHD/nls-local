// Camera sequences from the owner's reference templates (mograph/library/templates.js, scene mgtpl), replacing the
// generated camera paths the owner rejected ("nicht gut und viel zu verbuggt", 2026-11-29). Planned graphics whose
// content fits a template become a template sequence, filled only with what was said (1.7.2: matched to what the real
// planner hands over, a single beat may fill a template on its own, at least 2 templates in a 60-90 s Just Cut):
//   zaehler    any number said with its unit       -> dot-matrix counter (+ bigger counter / mail chip when they follow)
//   polaroid   2-3 list items, photos of the take  -> polaroid timeline, the camera pans along
//   liste      2-3 list items                      -> checklist (+ calendar with the next statement)
//   frage      a question                          -> question card (+ card 2, composite, histogram)
//   stapel     a money / result statement, photos  -> photo stack with the caption
//   kommentar  a call to comment                   -> comment card, the word typed, cursor clicks send
// Opt-in (MG_SEQ=on), like the whole library since 1.7.1.
import { contentKind, moneyRisk, slotsOf } from './mglib.mjs'
import { cleanClause, fixWords, joinNumbers } from './wordfix.mjs'

export const TEMPLATES = ['frage', 'liste', 'zaehler', 'polaroid', 'stapel', 'kommentar']
const r2 = (v) => Math.round(v * 100) / 100
const QUESTION = /\?\s*$|^(wie|was|warum|wieso|wer|wo|wann|willst|kannst|hast|bist|weißt)\b/i
const RESULT = /verdien|geld|euro|€|umsatz|kunden|ergebnis|geschafft|erfolg|frei|sale/i
const isQuestion = (s) => QUESTION.test(String(s?.phrase ?? '').trim())

/** The template for a group of 1-3 planned inserts (their own slots only), or null. */
export function templateFor(group, { photos = [], seed = 1, recent = [], dur = null } = {}) {
  const ks = group.map(contentKind)
  // 1.7.2c: only real words of whole spoken clauses (no "Heitige", no lone "Boah" / "Traum"): a phrase or label of at
  // least 2 clean words, list items from the clauses said in the window (buildTemplates `words`), else left empty
  const ss = group.map(slotsOf).map((s, i) => s && cleanSlots(s, group[i].clauseItems))
  if (ss.some((s) => !s)) return null
  const t0 = group[0].start
  const D = dur ?? group.at(-1).end - t0
  const at = (i) => r2(group[i].start - t0)
  const k0 = ks[0], s0 = ss[0]
  const out = []
  // a number with the unit it was said with (never a small or hourly amount)
  if ((k0 === 'number' || k0 === 'growth') && s0.value != null && String(s0.unit ?? '').trim() && !moneyRisk(s0)) {
    const n2 = (ks[1] === 'number' || ks[1] === 'growth') && ss[1].value > s0.value && ss[1].unit ? ss[1].value : 0
    const mail = group.findIndex((_, i) => i > 0 && (ks[i] === 'statement' || ks[i] === 'call'))
    out.push({ name: 'zaehler', tpl: { head1: [s0.label, `${new Intl.NumberFormat('de-DE').format(s0.value)} ${s0.unit}`].filter(Boolean).join(' '), hi1: new Intl.NumberFormat('de-DE').format(s0.value), label: s0.unit, n1: s0.value, at1: 0.05, head2: n2 ? ss[1].label || '' : '', n2, at2: n2 ? at(1) : 0, mailLabel: '', mailText: mail > 0 ? ss[mail].phrase || ss[mail].word || '' : '', limitLabel: '', limitWord: '', at3: mail > 0 ? at(mail) : 0 } })
  }
  // 2-3 list items
  const items = (s0.items ?? []).filter(Boolean)
  if ((k0 === 'steps' || k0 === 'negation') && items.length >= 2) {
    const its = items.slice(0, 3)
    if (photos.length >= its.length && k0 === 'steps') out.push({ name: 'polaroid', tpl: { head: ss[1]?.phrase || s0.label || '', hi: ss[1]?.word || '', headAt: 0.05, items: its, itemsAt: its.map((_, k) => r2(k ? Math.min(D - 0.9, (D * k) / its.length) : 0.05)), photos } })
    const next = ks[1] === 'statement' ? ss[1] : null
    out.push({ name: 'liste', tpl: { label: s0.label || '', items: its, itemsAt: its.map((_, k) => r2(0.05 + k * Math.min(0.6, (D * 0.5) / its.length))), calLabel: '', calHead: next?.phrase || '', hi: next?.word || '', calAt: next ? at(1) : 0, head: '', compAt: D } })
  }
  // a question
  if ((k0 === 'statement' || k0 === 'question') && s0.phrase && isQuestion(s0)) {
    const s1 = ss[1] && ks[1] !== 'number' ? ss[1] : null, s2 = ss[2] && ks[2] !== 'number' ? ss[2] : null
    // 1.7.3 (5 fps check): a beat with nothing to say left the card standing still for 4.6 s; every beat needs a phrase
    if ((group.length < 2 || s1?.phrase) && (group.length < 3 || s2?.phrase)) out.push({ name: 'frage', tpl: { text1: s0.phrase, t1: 0.05, text2: s1?.phrase || '', t2: s1 ? at(1) : 0, head: s2?.phrase || '', hi: s2?.word || '', t3: s2 ? at(2) : D, t4: D, label1: '', label2: '' } })
  }
  // a money / result statement over the take's own photos
  if (k0 === 'statement' && s0.phrase && photos.length >= 3 && RESULT.test(String(s0.phrase))) {
    out.push({ name: 'stapel', tpl: { caption: s0.phrase, hi: s0.word || '', at1: 0.05, caption2: ks[1] === 'statement' ? ss[1].phrase : '', hi2: ss[1]?.word || '', at2: ks[1] === 'statement' ? at(1) : 0, photos } })
  }
  // a call to comment
  const ci = ks.indexOf('call')
  if (ci >= 0 && ss[ci].word) out.push({ name: 'kommentar', tpl: { head: ss.find((s, k) => k !== ci && s.phrase)?.phrase || ss[ci].label || '', headAt: 0.05, label: ss[ci].label || '', word: ss[ci].word, wordAt: r2(Math.min(1.4, D * 0.35)) } })
  if (!out.length) return null
  const fresh = out.filter((c) => !recent.includes(c.name))
  return (fresh.length ? fresh : out)[0]
}

/** The slots with only clean words (wordfix cleanClause); `clauseItems` replaces the items when given. */
export function cleanSlots(s, clauseItems = null) {
  const P = (t) => (t == null ? t : cleanClause(t, { min: 2, max: 8 }) || '')
  const phrase = P(s.phrase)
  const word0 = s.word == null ? s.word : cleanClause(s.word, { min: 1, max: 2 }) || ''
  // the highlighted word belongs to the phrase it lights up
  const word = word0 && phrase && !phrase.toLowerCase().includes(word0.toLowerCase()) ? '' : word0
  const items = clauseItems ?? (Array.isArray(s.items) ? s.items.map((t) => cleanClause(t, { min: 1, max: 4 })).filter(Boolean) : s.items)
  return { ...s, phrase, label: P(s.label), word, items }
}

const CLAUSE_END = /[,.;:!?…]$/
/** The clauses said in [a, b) as list items: whole clauses of 1-4 clean words (wordfix), at most 3, or []. */
export function clauseItems(words, a, b) {
  const all = joinNumbers(fixWords(words.filter((w) => Number.isFinite(w.s))))
  let i0 = all.findIndex((w) => w.s >= a - 0.4)
  if (i0 < 0) return []
  // never the tail of a clause begun before the window ("habe." of "Bis ich dann gestartet habe.")
  while (i0 > 0 && i0 < all.length && !CLAUSE_END.test(String(all[i0 - 1].w))) i0++
  const ws = all.slice(i0).filter((w) => w.s < b)
  const out = []
  let cur = []
  for (const w of ws) {
    cur.push(w.w)
    if (CLAUSE_END.test(String(w.w))) { out.push(cur.join(' ')); cur = [] }
  }
  // the clause still running at the window's end is not whole: left out
  const clean = out.map((t) => cleanClause(t, { min: 1, max: 4 })).filter(Boolean)
  return [...new Set(clean)].slice(0, 3)
}

/**
 * Template sequences in a video: groups of 3, 2 or 1 planned graphics (gaps <= 2.2 s, span <= 9 s) whose content fits
 * a template become one mgtpl insert over their span. At most every second graphic becomes a template, and at least
 * `min` templates fire when anything fits. Returns { inserts, used: [template names] }.
 */
export function buildTemplates(inserts0, { seed = 1, photos = [], recent = [], world = 'light', gap = 2.2, span = 9, min = 2, words = null, keepPlanned = false } = {}) {
  // with the take's words, list items are the clauses said in the window (fewer than 2 clean ones: no list template).
  // Erik 2026-12-05 ("macht logisch keinen Sinn"): a plan written by Claude keeps its own items ("Kunden generieren,
  // Weiterleiten, Gespräche"); the clauses ("leitst sie weiter", "heißt") only stand in for the rule plan's items
  const own = (x) => keepPlanned && (cleanSlots(slotsOf(x) ?? {}).items ?? []).filter(Boolean).length >= 2
  const inserts = words?.length ? inserts0.map((x) => (['steps', 'negation'].includes(contentKind(x)) && !own(x) ? { ...x, clauseItems: (() => { const c = clauseItems(words, x.start, x.end); return c.length >= 2 ? c : [] })() } : x)) : inserts0
  const pass = (singles, quota) => {
    const out = []
    const used = []
    let i = 0
    let lastTpl = -9
    while (i < inserts.length) {
      let done = false
      if (used.length < quota && i - lastTpl >= 2) {
        for (const n of singles ? [3, 2, 1] : [3, 2]) {
          const group = inserts.slice(i, i + n)
          if (group.length < n || group.some((x, k) => k && x.start - group[k - 1].end > gap) || group.at(-1).end - group[0].start > span) continue
          const t = templateFor(group, { photos, seed: seed + i, recent: [...recent, ...used] })
          if (!t) continue
          const dur = r2(group.at(-1).end - group[0].start)
          const { lib, slots, ...theme } = group[0].vars ?? {}
          const { clauseItems: _c, ...g0 } = group[0]
          out.push({ ...g0, comp: 'mgtpl', end: group.at(-1).end, tplName: t.name, beats: n, vars: { ...theme, dur, tpl: { name: t.name, world, seed: seed + i, ...t.tpl } } })
          used.push(t.name)
          lastTpl = i + n - 1
          i += n
          done = true
          break
        }
      }
      if (!done) { const { clauseItems: _c, ...x } = inserts[i]; out.push(x); i++ }
    }
    return { inserts: out, used }
  }
  const quota = Math.max(min, Math.floor(inserts.length / 2))
  const multi = pass(false, quota)
  return multi.used.length >= min ? multi : pass(true, quota)
}
