// The motion-graphics LIBRARY (owner 2026-11-29: "Bau einen Ordner mit 1000+ Motion Graphics, die ALLE KOMPLETT
// unterschiedlich sind, benutze die, mische die ... irgendwann hat jeder die gleichen, das wollen wir nicht").
// A library graphic is one combination of four structural axes (archetype x motion x finish x composition, plus an
// optional accent), drawn by one runtime (mograph/library/runtime.js) inside the scene mograph/compositions/mglib.html.
// mograph/library/generate.mjs enumerates the valid combinations, renders them, and keeps the ones that pass the
// distinctness check (structural: every kept pair differs in >= 2 axes; perceptual: dHash/pHash distance) into
// mograph/library/index.json. Here: the axes, the index, the slots a sentence fills, and the picker that mixes library
// graphics into a video's plan. Rules: local/RULES.md "Motion-Graphics-Bibliothek".
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { rng } from './broll.mjs'
import { kindOf as designKindOf } from './mgdesign.mjs'
import { colours, themeKey, themeVars } from './mgtheme.mjs'
import { REPO_ROOT } from './paths.mjs'
import { dnaWeight } from './styledna.mjs'
import { cleanClause, fixWords, joinNumbers, smallMoney } from './wordfix.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
export const LIB_DIR = path.resolve(here, '..', '..', 'mograph', 'library')
export const INDEX_FILE = path.join(LIB_DIR, 'index.json')
export const EIGENE_DIR = path.join(REPO_ROOT, 'eigene', 'mglib')
export const SCENE = 'mglib'

// ------------------------------------------------------------------------------------------------ the axes
/**
 * Archetypes: `kinds` = the planner contents it can show (number, growth, negation, steps, comparison, call, statement,
 * question), `needs(s)` = whether the slots suffice, `tags` = topics it suits, `dur` = window length it wants (s),
 * `cost` = how busy it is (density), `feats` = what motions it supports (path / fill / rows / chars).
 */
const has = (s, k) => s[k] != null && s[k] !== ''
const nItems = (s) => (Array.isArray(s.items) ? s.items.length : 0)
const words = (s) => String(s.phrase ?? '').split(/\s+/).filter(Boolean).length
const short = (t, n) => String(t ?? '').length > 0 && String(t).length <= n
const isMoney = (s) => /^(€|euro|eur|\$)$/i.test(String(s.unit ?? ''))
const isTimeUnit = (s) => /^(tage?n?|wochen?|monate?n?|nächte|stunden?)$/i.test(String(s.unit ?? ''))
const fmtLen = (v) => new Intl.NumberFormat('de-DE').format(v).length

export const ARCHETYPES = {
  counter: { kinds: ['number', 'growth'], needs: (s) => has(s, 'value'), tags: ['number', 'money', 'time', 'growth'], dur: [2.2, 3.4], cost: 1, feats: ['chars'] },
  gauge: { kinds: ['number', 'growth'], needs: (s) => has(s, 'value'), tags: ['number', 'growth', 'money'], dur: [2.4, 3.4], cost: 1, feats: ['path', 'fill'] },
  ring: { kinds: ['number'], needs: (s) => has(s, 'value') && fmtLen(s.value) <= 7, tags: ['number', 'time', 'growth'], dur: [2.2, 3.2], cost: 1, feats: ['path', 'fill'] },
  bars: { kinds: ['growth', 'number'], needs: (s) => has(s, 'value'), tags: ['growth', 'money', 'number'], dur: [2.4, 3.4], cost: 2, feats: ['fill', 'rows'] },
  line: { kinds: ['growth', 'number'], needs: (s) => has(s, 'value'), tags: ['growth', 'money'], dur: [2.6, 3.6], cost: 2, feats: ['path'] },
  area: { kinds: ['growth'], needs: (s) => has(s, 'value'), tags: ['growth', 'number'], dur: [2.4, 3.4], cost: 1, feats: ['fill'] },
  versus: { kinds: ['comparison'], needs: (s) => !!(s.a && s.b), tags: ['comparison', 'money'], dur: [2.6, 3.6], cost: 2, feats: ['rows'] },
  checklist: { kinds: ['steps', 'negation'], needs: (s) => nItems(s) >= 2, tags: ['list', 'steps', 'negation'], dur: [2.6, 4], cost: 2, feats: ['rows', 'path'] },
  timeline: { kinds: ['steps'], needs: (s) => nItems(s) >= 2 && nItems(s) <= 4, tags: ['steps', 'time', 'list'], dur: [2.8, 4], cost: 2, feats: ['rows', 'path'] },
  funnel: { kinds: ['steps'], needs: (s) => nItems(s) >= 3, tags: ['steps', 'list', 'money'], dur: [2.8, 4], cost: 2, feats: ['rows', 'fill'] },
  pyramid: { kinds: ['steps'], needs: (s) => nItems(s) >= 3, tags: ['steps', 'list'], dur: [2.8, 4], cost: 2, feats: ['rows', 'fill'] },
  receipt: { kinds: ['number'], needs: (s) => has(s, 'value') && isMoney(s), tags: ['money'], dur: [2.6, 3.6], cost: 2, feats: ['rows'] },
  pricetag: { kinds: ['number'], needs: (s) => has(s, 'value') && isMoney(s), tags: ['money'], dur: [2.2, 3.2], cost: 1, feats: ['chars'] },
  notif: { kinds: ['number', 'call', 'statement'], needs: (s) => has(s, 'value') || words(s) >= 2 || nItems(s) >= 2, tags: ['statement', 'call', 'money', 'tool'], dur: [2.4, 3.4], cost: 1, feats: ['rows', 'chars'] },
  chat: { kinds: ['statement', 'call', 'question'], needs: (s) => words(s) >= 3 || nItems(s) >= 2, tags: ['statement', 'question', 'call'], dur: [2.6, 3.6], cost: 2, feats: ['rows', 'chars'] },
  calendar: { kinds: ['number'], needs: (s) => has(s, 'value') && isTimeUnit(s) && s.value >= 1 && s.value <= 31, tags: ['time'], dur: [2.6, 3.6], cost: 2, feats: ['rows', 'path'] },
  search: { kinds: ['statement', 'call', 'question'], needs: (s) => short(s.phrase || s.word, 40), tags: ['question', 'tool', 'statement'], dur: [2.4, 3.4], cost: 1, feats: ['chars'] },
  terminal: { kinds: ['steps', 'statement'], needs: (s) => nItems(s) >= 2 || words(s) >= 3, tags: ['tool', 'steps'], dur: [2.6, 3.6], cost: 2, feats: ['rows', 'chars'] },
  mappin: { kinds: ['statement'], needs: (s) => short(s.word || s.phrase, 24), tags: ['place', 'goal'], dur: [2.6, 3.4], cost: 2, feats: ['path'] },
  ticker: { kinds: ['statement', 'call'], needs: (s) => short(s.word, 16) || words(s) >= 2, tags: ['statement', 'call', 'money'], dur: [2.2, 3.2], cost: 1, feats: ['chars'] },
  cards: { kinds: ['steps'], needs: (s) => nItems(s) >= 2, tags: ['steps', 'list'], dur: [2.6, 3.8], cost: 2, feats: ['rows'] },
  headline: { kinds: ['statement', 'question'], needs: (s) => words(s) >= 2 && words(s) <= 10, tags: ['statement', 'question'], dur: [2.4, 3.4], cost: 1, feats: ['chars'] },
  polaroid: { kinds: ['statement', 'call'], needs: (s) => short(s.word, 18), tags: ['statement', 'goal', 'place'], dur: [2.4, 3.4], cost: 1, feats: ['path'] },
  sticky: { kinds: ['steps', 'negation'], needs: (s) => nItems(s) >= 2 && s.items.every((t) => String(t).length <= 28), tags: ['list', 'steps', 'negation'], dur: [2.6, 3.6], cost: 2, feats: ['rows'] },
  stamp: { kinds: ['negation'], needs: (s) => short(s.stamp || 'NEIN', 10), tags: ['negation'], dur: [2.4, 3.4], cost: 1, feats: ['rows'] },
  flow: { kinds: ['steps'], needs: (s) => nItems(s) >= 2 && nItems(s) <= 4, tags: ['steps', 'tool', 'list'], dur: [2.8, 4], cost: 2, feats: ['rows', 'path'] },
  venn: { kinds: ['comparison'], needs: (s) => !!(s.a && s.b && (s.word || s.label)), tags: ['comparison'], dur: [2.6, 3.6], cost: 2, feats: ['fill'] },
  quote: { kinds: ['statement'], needs: (s) => words(s) >= 3 && words(s) <= 14, tags: ['statement'], dur: [2.4, 3.6], cost: 1, feats: ['path', 'chars'] },
  rank: { kinds: ['steps', 'comparison'], needs: (s) => nItems(s) >= 3, tags: ['list', 'comparison'], dur: [2.6, 3.8], cost: 2, feats: ['rows', 'fill'] },
  beforeafter: { kinds: ['comparison'], needs: (s) => !!(s.a && s.b), tags: ['comparison', 'growth'], dur: [2.6, 3.6], cost: 2, feats: ['fill'] },
  statgrid: { kinds: ['steps'], needs: (s) => nItems(s) >= 2 && nItems(s) <= 4, tags: ['list', 'number'], dur: [2.6, 3.6], cost: 2, feats: ['rows'] },
  wordstack: { kinds: ['statement'], needs: (s) => words(s) >= 2 && words(s) <= 6, tags: ['statement'], dur: [2.2, 3.2], cost: 1, feats: ['rows', 'chars'] },
  question: { kinds: ['question'], needs: (s) => /\?\s*$/.test(String(s.phrase ?? '')) && words(s) <= 10, tags: ['question'], dur: [2.2, 3.2], cost: 1, feats: ['path', 'chars'] },
  slider: { kinds: ['statement', 'number'], needs: (s) => (words(s) >= 3 && words(s) <= 16) || (has(s, 'value') && s.unit === '%' && short(s.label, 40)), tags: ['statement', 'growth', 'question'], dur: [2.4, 3.4], cost: 1, feats: ['fill', 'chars'] },
  toggle: { kinds: ['statement', 'negation'], needs: (s) => short(s.phrase || s.items?.[0] || s.word, 44), tags: ['statement', 'negation'], dur: [2.4, 3.2], cost: 1, feats: ['chars'] },
  profile: { kinds: ['statement', 'call'], needs: (s) => short(s.word || s.label, 14), tags: ['statement', 'goal'], dur: [2.4, 3.4], cost: 1, feats: ['fill', 'chars'] },
  pill: { kinds: ['statement', 'negation', 'call'], needs: (s) => short(s.phrase || s.word || s.label, 30), tags: ['negation', 'statement', 'time'], dur: [2.2, 3.2], cost: 1, feats: ['chars'] },
  browser: { kinds: ['number', 'statement'], needs: (s) => has(s, 'value') || short(s.word, 18), tags: ['tool', 'number', 'money'], dur: [2.4, 3.4], cost: 1, feats: ['chars'] },
  loader: { kinds: ['statement'], needs: (s) => words(s) >= 2 && words(s) <= 9, tags: ['time', 'tool', 'statement'], dur: [2.4, 3.4], cost: 1, feats: ['path', 'chars'] },
  dotmatrix: { kinds: ['number', 'growth'], needs: (s) => has(s, 'value') && fmtLen(s.value) <= 6, tags: ['number', 'money', 'time'], dur: [2.4, 3.4], cost: 1, feats: ['fill'] },
  mosaic: { kinds: ['statement'], needs: (s) => short(s.phrase || s.word, 40) && (words(s) >= 1 || s.word), tags: ['statement', 'goal'], dur: [2.4, 3.4], cost: 2, feats: ['rows'] },
  bignum: { kinds: ['number', 'growth'], needs: (s) => has(s, 'value'), tags: ['number', 'money', 'time'], dur: [2.2, 3.2], cost: 1, feats: ['chars'] },
  photoline: { kinds: ['steps'], needs: (s) => nItems(s) >= 2 && nItems(s) <= 3, tags: ['steps', 'time', 'growth'], dur: [2.8, 3.8], cost: 2, feats: ['rows', 'path'] },
}
export const ARCHETYPE_NAMES = Object.keys(ARCHETYPES)
/** The UI-component archetypes of the owner's clean-UI references (preview films per archetype). */
export const CLEAN_UI_ARCHETYPES = ['slider', 'toggle', 'profile', 'pill', 'browser', 'loader', 'dotmatrix', 'mosaic', 'bignum', 'photoline', 'checklist', 'calendar', 'notif', 'search']

/** Motion grammars; `needs` = an archetype feature the grammar only makes sense with. */
export const MOTIONS = {
  slam: {}, wipe: {}, draw: { needs: 'path' }, flap: { needs: 'chars' }, type: { needs: 'chars' }, elastic: {}, flip: {}, slide: { needs: 'rows' },
  scramble: { needs: 'chars' }, domino: { needs: 'rows' }, liquid: { needs: 'fill' }, assemble: { needs: 'rows' }, rotate: {}, zoom: {}, path: { needs: 'rows' }, rise: {},
  // the grammars of the owner's references (STYLE-SPEC): T1 whip from the right, C04 blur-in, C01 cursor word reveal, C13 drop
  whip: {}, blurin: {}, cursor: { needs: 'chars' }, drop: { needs: 'rows' },
}
/** The reference families move only the way the references move (STYLE-SPEC 2 / 3). */
export const FAMILY_MOTIONS = {
  clean: ['whip', 'cursor', 'blurin', 'drop', 'type', 'wipe', 'draw', 'slide', 'rise', 'scramble'],
  cine: ['type', 'cursor', 'blurin', 'whip', 'rise', 'wipe', 'draw', 'slide', 'drop', 'scramble'],
  // the dark warm line-art reference: calm draw-ons, word-by-word blur reveals, gentle slides
  editorial: ['blurin', 'cursor', 'wipe', 'slide', 'rise', 'type', 'whip', 'drop', 'draw', 'scramble'],
  collage: ['drop', 'blurin', 'cursor', 'slide', 'rise', 'type', 'whip', 'wipe', 'assemble', 'rotate'],
  swiss: ['wipe', 'slide', 'cursor', 'type', 'whip', 'blurin', 'scramble', 'flap', 'rise', 'drop'],
  glass3d: ['blurin', 'rise', 'flip', 'zoom', 'whip', 'cursor', 'slide', 'draw', 'liquid', 'drop'],
  line: ['draw', 'blurin', 'cursor', 'slide', 'rise', 'wipe', 'type', 'path', 'drop', 'liquid'],
}
export const MOTION_NAMES = Object.keys(MOTIONS)

/** Finishes and the look family each belongs to (one family per video). */
export const FINISHES = {
  flat: 'theme', outline: 'theme', paper: 'theme', glass: 'theme', neon: 'theme', halftone: 'theme', duotone: 'theme', extruded: 'theme', brutal: 'theme',
  soft: 'clean', cine: 'cine', lineart: 'line',
  // the visual worlds (owner 2026-11-29: "vom Style aus immer noch alle gleich"): each its own canvas, material and type
  editorial: 'editorial', collage: 'collage', swiss: 'swiss', glass3d: 'glass3d',
}
export const FINISH_NAMES = Object.keys(FINISHES)
export const COMPS = ['center', 'top', 'left', 'split', 'tilt', 'low', 'hero', 'band', 'upper', 'offset']
export const ACCENTS = ['none', 'underline', 'burst', 'arrow', 'corners']

/**
 * Look families: `theme` wears the video's theme (lib/mgtheme.mjs) with the nine theme finishes; `clean` (white or near
 * black canvas, black/white grotesk, one red accent, soft UI cards) and `cine` (cream -> coral or deep red -> black
 * gradient, highlight box) are the owner's reference looks of 2026-11-29 and bring their own theme, in light and dark.
 */
export const FAMILIES = {
  theme: { finishes: FINISH_NAMES.filter((f) => FINISHES[f] === 'theme'), themes: null },
  clean: { finishes: ['soft'], themes: { light: { palette: 'red', stage: 'offwhite', font: 'inter', stroke: 'medium', glow: false }, dark: { palette: 'red', stage: 'black', font: 'inter', stroke: 'medium', glow: false } } },
  editorial: { finishes: ['editorial'], themes: { light: { palette: 'red', stage: 'paper', font: 'playfair', stroke: 'medium', glow: false }, dark: { palette: 'red', stage: 'paper', font: 'playfair', stroke: 'medium', glow: false } } },
  collage: { finishes: ['collage'], themes: { light: { palette: 'orange', stage: 'paper', font: 'instrument', stroke: 'bold', glow: false }, dark: { palette: 'orange', stage: 'paper', font: 'instrument', stroke: 'bold', glow: false } } },
  swiss: { finishes: ['swiss'], themes: { light: { palette: 'red', stage: 'offwhite', font: 'inter', stroke: 'bold', glow: false }, dark: { palette: 'red', stage: 'black', font: 'inter', stroke: 'bold', glow: false } } },
  glass3d: { finishes: ['glass3d'], themes: { light: { palette: 'electric', stage: 'black', font: 'montserrat', stroke: 'medium', glow: true }, dark: { palette: 'electric', stage: 'black', font: 'montserrat', stroke: 'medium', glow: true } } },
  line: { finishes: ['lineart'], themes: { light: { palette: 'orange', stage: 'warm', font: 'montserrat', stroke: 'hairline', glow: false }, dark: { palette: 'orange', stage: 'warm', font: 'montserrat', stroke: 'hairline', glow: false } } },
  cine: { finishes: ['cine'], themes: { light: { palette: 'coral', stage: 'paper', font: 'inter', stroke: 'medium', glow: false }, dark: { palette: 'red', stage: 'black', font: 'inter', stroke: 'medium', glow: false } } },
}

/** Whether a combination makes sense at all (the generator enumerates these). */
export function compatible(a, m, f, c) {
  const A = ARCHETYPES[a]
  if (!A || !MOTIONS[m] || !FINISHES[f] || !COMPS.includes(c)) return false
  const fam = FINISHES[f]
  if (FAMILY_MOTIONS[fam] && !FAMILY_MOTIONS[fam].includes(m)) return false
  const need = MOTIONS[m].needs
  // every archetype has text: the character grammars only need it to be the hero of the graphic
  if (need && need !== 'chars' && !A.feats.includes(need)) return false
  if (need === 'chars' && !A.feats.includes('chars') && !['headline', 'quote', 'wordstack', 'search', 'ticker', 'counter', 'bignum', 'toggle', 'pill', 'loader', 'slider', 'profile', 'mosaic'].includes(a)) return false
  // wide side-by-side layouts need the full width; the narrow left column squeezes them
  if ((c === 'left' || c === 'offset') && ['versus', 'beforeafter', 'timeline', 'photoline', 'venn', 'pyramid'].includes(a)) return false
  // the low composition is a short box: tall list layouts do not fit it
  if ((c === 'low' || c === 'band') && ['funnel', 'pyramid', 'flow', 'cards', 'sticky', 'checklist', 'rank', 'mosaic', 'receipt', 'calendar', 'terminal', 'statgrid', 'wordstack'].includes(a)) return false
  // the split composition puts the label in its header: archetypes whose card already is the label stay out
  if (c === 'split' && ['profile', 'toggle'].includes(a)) return false
  return true
}

/** The structural key of a combination (entries share an archetype, a motion ... but never three of the four axes). */
export const axesOf = (e) => [e.a, e.m, e.f, e.c]
export const tripleKeys = (e) => { const x = axesOf(e); return [0, 1, 2, 3].map((skip) => x.map((v, i) => (i === skip ? '*' : v)).join('|')) }
/** Rule (a): two entries differ in at least 2 of {archetype, motion, finish, composition}. */
export const axisDiff = (p, q) => axesOf(p).reduce((n, v, i) => n + (v !== axesOf(q)[i] ? 1 : 0), 0)
export const entryId = (e) => `${e.a}.${e.m}.${e.f}.${e.c}`

// ------------------------------------------------------------------------------------------------ the index
// 1.7.2: archetypes that stay small with real short text (a notification is a thin bar) are not used
const DISABLED = new Set(['notif'])
let cache = null
let cacheAt = 0
const validEntry = (e) => e && ARCHETYPES[e.a] && MOTIONS[e.m] && FINISHES[e.f] && COMPS.includes(e.c) && (!e.x || ACCENTS.includes(e.x))
/** The shipped index plus the customer's own entries (eigene/mglib/*.json, same schema: one entry or a list). */
export function loadLibrary({ index = INDEX_FILE, eigene = EIGENE_DIR, fresh = false } = {}) {
  if (!fresh && cache && Date.now() - cacheAt < 60_000 && index === INDEX_FILE) return cache
  const out = []
  const ids = new Set()
  const add = (e, own) => {
    if (!validEntry(e) || DISABLED.has(e.a)) return
    const id = e.id || entryId(e)
    if (ids.has(id)) return
    ids.add(id)
    const A = ARCHETYPES[e.a]
    out.push({ id, a: e.a, m: e.m, f: e.f, c: e.c, x: e.x ?? 'none', family: FINISHES[e.f], tags: e.tags ?? A.tags, kinds: A.kinds, dur: e.dur ?? A.dur, cost: e.cost ?? A.cost, ...(own ? { eigen: true } : {}) })
  }
  try {
    const j = JSON.parse(readFileSync(index, 'utf8'))
    for (const e of j.entries ?? []) add(e, false)
  } catch {
    // no index yet (first build): the library is empty, the video uses the designs only
  }
  if (eigene && existsSync(eigene)) {
    for (const f of readdirSync(eigene).filter((n) => n.endsWith('.json')).sort()) {
      try {
        const j = JSON.parse(readFileSync(path.join(eigene, f), 'utf8'))
        for (const e of Array.isArray(j) ? j : Array.isArray(j.entries) ? j.entries : [j]) add(e, true)
      } catch {
        // a broken customer file is skipped, never fatal
      }
    }
  }
  if (index === INDEX_FILE) { cache = out; cacheAt = Date.now() }
  return out
}

// ------------------------------------------------------------------------------------------------ slots
/** The planner content kind of an insert (the base scene's kind; statements that ask a question are questions). */
export function contentKind(x) {
  // the orbit line scene carries a list (its items around a centre)
  if ((x.base ?? x.comp) === 'lorbit') return 'steps'
  const k = designKindOf(x.base ?? x.comp) ?? designKindOf(x.comp)
  if (k === 'statement' && /\?\s*$/.test(String(x.vars?.phrases?.[0]?.[0] ?? ''))) return 'question'
  return k
}
const txt = (v) => String(v ?? '').replace(/\s+/g, ' ').trim()
const itemText = (it) => txt(Array.isArray(it) ? it[0] : it)
/** The slots of a planned insert, from its own variables only (nothing invented). Null when the kind is unknown. */
export function slotsOf(x) {
  // a library graphic already carries its slots
  if (x.comp === 'mglib' && x.vars?.slots) return x.vars.slots
  const v = x.vars ?? {}
  const kind = contentKind(x)
  const num = (n) => (Number.isFinite(Number(n)) && n !== '' && n != null ? Number(n) : null)
  switch (kind) {
    case 'number': return { value: num(v.value), unit: txt(v.suffix), label: txt(v.label), word: txt(v.word) }
    case 'growth': return { value: num(v.value), unit: txt(v.suffix), label: txt(v.word || v.label), items: (v.points ?? []).map(itemText).filter(Boolean) }
    case 'negation': return { items: (v.items ?? []).map(itemText).filter(Boolean), stamp: txt(v.stamp) || 'NEIN', label: txt(v.title), word: txt(v.word), neg: true }
    case 'steps': return { items: (v.items ?? []).map(itemText).filter(Boolean), label: txt(v.title || v.label) }
    case 'comparison': {
      const it = (v.items ?? []).map((q) => ({ t: itemText(q), v: num(Array.isArray(q) ? q[1] : null) }))
      return { a: it[0]?.t ? it[0] : null, b: it[1]?.t ? it[1] : null, unit: txt(v.suffix), label: txt(v.title), word: txt(v.word), items: it.map((q) => q.t), vals: it.map((q) => q.v) }
    }
    case 'call': return { word: txt(v.word), label: txt(v.title) }
    case 'statement':
    case 'question': {
      const phrase = txt(v.phrases?.[0]?.[0] ?? (v.words ?? []).map((w) => w[0]).join(' '))
      return { phrase, word: txt(v.hi?.[0]) }
    }
    default: return null
  }
}

/** Topic tags of the words said in a graphic's window. */
export function sentenceTags(text) {
  const t = String(text ?? '')
  const out = new Set()
  if (/€|euro|geld|verdien|umsatz|gehalt|cash|preis|kost|bezahl|provision|reich|sales/i.test(t)) out.add('money')
  if (/\b(tage?n?|stunden?|minuten?|wochen?|monate?n?|jahre?n?|zeit|heute|morgen|uhr|abend)\b/i.test(t)) out.add('time')
  if (/wachs|mehr|steig|verdoppel|skalier|plus|hoch|von .* auf/i.test(t)) out.add('growth')
  if (/\?/.test(t) || /^(was|wie|warum|wieso|wer|wo|wann)\b/i.test(t.trim())) out.add('question')
  if (/\b(nicht|nie|kein\w*|nein|niemals|vergiss|stopp)\b/i.test(t)) out.add('negation')
  if (/\b(schritt|erstens|zweitens|dann|danach|zuerst|zum schluss)\b/i.test(t)) out.add('steps')
  if (/\b(app|tool|ki|ai|chatgpt|software|laptop|handy|online|internet|google|computer)\b/i.test(t)) out.add('tool')
  if (/\b(statt|als|vs|gegen|vorher|nachher|früher|heute)\b/i.test(t)) out.add('comparison')
  if (/\b(kommentier\w*|schreib\w*|folg\w*|link|dm)\b/i.test(t)) out.add('call')
  if (/\b(in|nach|aus)\s+[A-ZÄÖÜ][a-zäöü]+/.test(t)) out.add('place')
  if (/\b(ziel|traum|zukunft|leben|freiheit)\b/i.test(t)) out.add('goal')
  return out
}

/** A money amount the library never shows: small (< 1000) or hourly amounts read as the speaker's income. */
export function moneyRisk(slots, said = '') {
  const money = /^(€|euro|eur)$/i.test(String(slots?.unit ?? '')) || /€|euro/i.test(String(said))
  if (!money || slots?.value == null) return false
  return slots.value < 1000 || /(pro|die|je|in der)\s+stunde|stundenlohn|\/\s*h\b|€\s*\/\s*h/i.test(String(said))
}

// a text that stops mid-clause (Benya 2026-12-01: "Leuten schicken oder" struck through with NEIN): its last word is a
// conjunction, article, preposition or pronoun that needs the next word
const OPEN_END = /^(und|oder|aber|denn|sondern|weil|dass|wenn|als|ob|der|die|das|den|dem|des|ein|eine|einen|einem|einer|mit|von|vom|zu|zum|zur|für|auf|in|im|an|am|bei|aus|nach|über|unter|ich|du|er|sie|es|wir|ihr|so|wie|was|mein|meine|dein|deine|sein|seine)$/i
export const openEnd = (t) => OPEN_END.test((String(t ?? '').trim().split(/\s+/).at(-1) ?? '').replace(/[^\p{L}]/gu, ''))
const NEGWORD = /\b(nicht|nichts|kein\w*|nie|niemals|nein)\b/i
/** A negation the library may stamp or strike: every item a whole clause (>= 2 words, no sentence break inside) and
 * the speaker says a negation word in the window. */
export function validNegation(slots, said = '') {
  const items = (slots?.items ?? []).filter(Boolean)
  return items.length > 0 && items.every((t) => String(t).split(/\s+/).length >= 2 && !/[.!?]\s+\S/.test(String(t)) && !openEnd(t)) && NEGWORD.test(String(said))
}

const CL_END = /[,.;:!?…]["“]?$/
const CONJ = /^(und|aber|oder|denn|sondern|weil|dass|wenn|als|bis|damit|obwohl)$/i
const COORD = /^(und|aber|oder|denn|sondern)$/i
const bareCl = (w) => String(w ?? '').replace(/[^\p{L}]/gu, '')
/**
 * The first whole clean clause said in a window (1.7.2c): it starts on a clause start at or after `start` (never in the
 * middle of a clause), ends on a clause end said before `end`, 2-`max` words, real words only (wordfix cleanClause: no
 * misheard word, no interjection first, no small or hourly money). Returns { text, run: [{w, s, e}] } or null.
 */
export function clauseIn(words, start, end, { max = 10 } = {}) {
  const ws = joinNumbers(fixWords((words ?? []).filter((q) => Number.isFinite(q.s) && String(q.w ?? '').trim())))
  for (let i = 0; i < ws.length; i++) {
    if (ws[i].s < start - 0.2) continue
    if (ws[i].s >= end - 0.6) break
    // a clause starts after a clause end or on a conjunction ("... funktioniert und habe das Ganze ausgebaut.")
    if (i > 0 && !CL_END.test(String(ws[i - 1].w)) && !CONJ.test(bareCl(ws[i].w))) continue
    let j = i
    while (j < ws.length - 1 && j - i + 1 < max && !CL_END.test(String(ws[j].w))) j++
    if (!CL_END.test(String(ws[j].w)) || ws[j].s > end - 0.3) continue
    // a coordinating "und" / "aber" / "oder" in front is not shown: the clause reads on its own
    const run = ws.slice(COORD.test(bareCl(ws[i].w)) && j > i + 1 ? i + 1 : i, j + 1)
    const text = cleanClause(run.map((q) => q.w).join(' '), { min: 2, max })
    if (!text) continue
    // the interjections cleanClause dropped in front are not shown either
    const n = text.split(' ').length
    return { text, run: run.slice(run.length - n) }
  }
  return null
}

/** True when a statement's phrase is a whole clean clause as said (its last word ends a clause in the window). */
function wholeStatement(phrase, words, x) {
  if (!cleanClause(phrase, { min: 2, max: 10 })) return false
  const last = String(phrase).trim().split(/\s+/).at(-1).replace(/[^\p{L}\p{N}€%]/gu, '').toLowerCase()
  const ws = joinNumbers(fixWords((words ?? []).filter((q) => Number.isFinite(q.s) && q.s >= x.start - 0.5 && q.s < x.end + 0.5)))
  const tok = [...ws].reverse().find((q) => String(q.w).replace(/[^\p{L}\p{N}€%]/gu, '').toLowerCase() === last)
  return !ws.length || !tok || CL_END.test(String(tok.w))
}

/**
 * 1.7.2: a planned graphic that would show something wrong (a small or hourly amount as income, a number without the
 * unit it was said with, a stamp over a sentence fragment) becomes a statement of the whole clause said in its window,
 * or null when no clean whole clause is said there. 1.7.2c: a statement that is a fragment ("starten wegen sowas weil
 * ich so"), has a misheard word or a small amount is treated the same way. Everything else is returned unchanged.
 */
export function replaceWrong(x, words = []) {
  const k = contentKind(x)
  if (!k) return x
  const sl = slotsOf(x)
  const inWin = words.filter((q) => Number.isFinite(q.s) && q.s >= x.start - 0.2 && q.s < x.end)
  const txt = inWin.map((q) => q.w).join(' ')
  const statement = k === 'statement' || k === 'question'
  const wrong = ((k === 'number' || k === 'growth') && sl && (moneyRisk(sl, txt) || (sl.value != null && !String(sl.unit ?? '').trim()))) ||
    (k === 'negation' && !validNegation(sl, txt)) ||
    (statement && sl && x.comp !== 'kommentar' && (smallMoney(sl.phrase) || !wholeStatement(sl.phrase, words, x)))
  if (!wrong) return x
  const c = clauseIn(words, x.start, x.end)
  // 1.7.3: never a 2-word scrap ("habe gemerkt") as the replacement; the density floor finds a better clause
  if (!c || c.text.split(' ').length < 3) return null
  const start = Math.max(x.start, Math.round((c.run[0].s - 0.05) * 100) / 100)
  if (x.end - start < 1.4) return null
  const ws = c.text.split(' ').map((w, i) => [w, Math.max(0.02, Math.round(((c.run[i]?.s ?? c.run.at(-1).s) - start) * 100) / 100), 0])
  const hi = [...ws].sort((a, b) => b[0].length - a[0].length)[0][0]
  // type + family: the worker renders only hfInsert scenes (1.7.2b lost 3 graphics here: the replacement had no type)
  return { type: 'hfInsert', family: 'full', start, end: x.end, comp: 'jkinetic', vars: { ...Object.fromEntries(Object.entries(x.vars ?? {}).filter(([kk]) => /^(bg|bg2|ink|dim|accent|accent2|mg\w+|hues|cam)$/.test(kk))), phrases: [[c.text, 0.02]], words: ws, hi: [hi] }, fixed: true }
}

/** Entries whose archetype can show this content and whose slots it has, fitting the window length. */
export function matching(lib, kind, slots, { dur = 3, tags = new Set(), family = null } = {}) {
  if (!kind || !slots) return []
  // 1.7.2: a number only with the unit it was said with (a ring showed "4" over unrelated words)
  if ((kind === 'number' || kind === 'growth') && !String(slots.unit ?? '').trim()) return []
  return lib.filter((e) => {
    if (family && e.family !== family) return false
    const A = ARCHETYPES[e.a]
    if (!A.kinds.includes(kind) || !A.needs(slots)) return false
    if (dur < e.dur[0] - 0.4) return false
    // place / goal-only archetypes need the sentence to talk about one
    if (e.a === 'mappin' && !tags.has('place')) return false
    return true
  })
}

// ------------------------------------------------------------------------------------------------ the customer's history
/** Library ids this customer was shown, oldest first (NLS_HOME/mglib-history.json, per owner). */
export function historyFile(env = process.env) {
  return env.NLS_HOME ? path.join(env.NLS_HOME, 'mglib-history.json') : path.join(here, '..', 'cache', 'mglib-history.json')
}
export function readHistory(owner, file = historyFile()) {
  try {
    const j = JSON.parse(readFileSync(file, 'utf8'))
    const h = j[owner] ?? {}
    return { used: Array.isArray(h.used) ? h.used : [], families: Array.isArray(h.families) ? h.families : [], seqs: Array.isArray(h.seqs) ? h.seqs : [] }
  } catch {
    return { used: [], families: [], seqs: [] }
  }
}
export function writeHistory(owner, add, file = historyFile()) {
  let j = {}
  try { j = JSON.parse(readFileSync(file, 'utf8')) } catch { j = {} }
  const h = j[owner] ?? { used: [], families: [] }
  // a full cycle of the library is ~1000 ids; keep twice that
  h.used = [...(h.used ?? []), ...(add.ids ?? [])].slice(-2500)
  if (add.family) h.families = [...(h.families ?? []), add.family].slice(-10)
  if (add.seqs?.length) h.seqs = [...(h.seqs ?? []), ...add.seqs].slice(-30)
  j[owner] = h
  mkdirSync(path.dirname(file), { recursive: true })
  writeFileSync(`${file}.tmp`, JSON.stringify(j))
  renameSync(`${file}.tmp`, file)
}

// ------------------------------------------------------------------------------------------------ the picker
/**
 * The look family of a video: seeded, leaned by the install's DNA, never the same as the customer's last video when
 * another is possible. `light` = the light or the dark variant of a reference family. Owner 2026-11-29: the clean-UI and
 * cinematic references are top priority, so they carry more base weight than the theme family.
 */
export function pickFamily(seed, recent = [], { only = null } = {}) {
  const r = rng((seed >>> 0) ^ 0x3a7f1)
  const base = { clean: 0.2, cine: 0.12, line: 0.12, theme: 0.14, editorial: 0.11, collage: 0.11, swiss: 0.1, glass3d: 0.1 }
  const last = String(recent.at(-1) ?? '')
  const names = only ? [only] : Object.keys(base)
  // the same family again is allowed (the owner's favourite looks), never the same family AND variant twice in a row
  const ws = names.map((f) => base[f] * dnaWeight('mgFamily', f))
  const total = ws.reduce((x, y) => x + y, 0)
  let u = r() * total
  let family = names.at(-1)
  for (let k = 0; k < names.length; k++) { if (u < ws[k]) { family = names[k]; break } u -= ws[k] }
  let light = r() < 0.6
  if (['line', 'editorial', 'collage', 'glass3d'].includes(family)) light = family !== 'line' && family !== 'glass3d'
  if (`${family}:${light ? 'light' : 'dark'}` === last && family !== 'theme') { if (['line', 'editorial', 'collage', 'glass3d'].includes(family)) family = 'clean'; else light = !light }
  return { family, light }
}
/** The video theme a reference family brings (null for the theme family: the video keeps its own theme). */
export function familyTheme(f) {
  const t = FAMILIES[f.family]?.themes?.[f.light ? 'light' : 'dark']
  return t && colours(t.palette, t.stage) ? t : null
}
export const familyKey = (f) => `${f.family}:${f.light ? 'light' : 'dark'}`

/**
 * Mixes library graphics into a video's inserts (after designs and scenes were chosen). For every insert whose content
 * the library can show: the matching entries of the video's family, by topic match, the install's DNA lean and the
 * customer's history (ids not shown yet first; a used id only when 80 % of the matching pool is used). Inside a video:
 * never the same archetype twice in a row, at least 3 motion grammars, never the same id twice. `share` = the part of the
 * eligible inserts that become library graphics. A picked entry may take another motion than its stored one when the
 * combination still differs from every index entry in >= 2 axes (mixing). Returns { inserts, picked: [ids], log }.
 */
export function mixLibrary(inserts, { seed = 1, lib = loadLibrary(), used = [], family = { family: 'theme', light: true }, palette = null, words = [], share = null } = {}) {
  const r = rng((seed >>> 0) ^ 0x1b2c3)
  const usedSet = new Set(used)
  const famName = family.family
  const pool = lib.filter((e) => e.family === famName)
  if (!pool.length) return { inserts, picked: [], log: [] }
  const tri = new Set(lib.flatMap(tripleKeys))
  // owner 2026-12-01 "immer die gleichen": the library takes almost every fitting graphic (MG_LIB_SHARE overrides)
  const shareV = share ?? (Number(process.env.MG_LIB_SHARE) || 0.85 + 0.15 * r())
  const said = (x) => words.filter((w) => w.s >= x.start - 0.4 && w.s < x.end).map((w) => w.w).join(' ')
  const out = []
  const picked = []
  const log = []
  const motions = new Set()
  let prevArch = null
  const inVideo = new Set()
  inserts.forEach((x, i) => {
    const kind = contentKind(x)
    const slots = kind ? slotsOf(x) : null
    const text = said(x)
    const prevKey = prevArch
    // a graphic that is not a library one still counts as "an archetype" for the no-repeat rule
    const keepAsIs = () => { out.push(x); prevArch = `comp:${x.comp}` }
    // the orbit line scene (small in 9:16) always becomes a library graphic when one fits
    if (!slots || x.fixedComp || moneyRisk(slots, text) || (x.comp !== 'lorbit' && r() > shareV)) return keepAsIs()
    const tags = new Set([...sentenceTags(text), kind])
    const cand = matching(pool, kind, slots, { dur: x.end - x.start, tags }).filter((e) => !inVideo.has(e.id) && e.a !== prevKey)
    if (!cand.length) return keepAsIs()
    // the 80 % rule: only ids not shown to this customer, until most of the matching pool has been shown
    const fresh = cand.filter((e) => !usedSet.has(e.id))
    const from = fresh.length >= Math.max(1, cand.length * 0.2) ? fresh : cand
    const needMotion = motions.size < 3
    const score = (e) => {
      const topic = e.tags.filter((t) => tags.has(t)).length
      const newMotion = needMotion && !motions.has(e.m) ? 1.2 : 0
      const seen = usedSet.has(e.id) ? used.length - used.lastIndexOf(e.id) : 1e6
      return topic * 0.8 + newMotion + Math.log(dnaWeight('mgArch', e.a)) * 0.5 + Math.log(dnaWeight('mgMotion', e.m)) * 0.35 + Math.log(dnaWeight('mgFinish', e.f)) * 0.25 + Math.min(1, seen / 500) * 0.3 + r() * 1.1
    }
    const best = from.map((e) => ({ e, k: score(e) })).sort((p, q) => q.k - p.k)[0].e
    let e = best
    // mixing: another motion than the stored one, when the combination stays structurally distinct (rule a)
    if (r() < 0.3) {
      const ms = Object.keys(MOTIONS).filter((m) => m !== e.m && compatible(e.a, m, e.f, e.c) && (!needMotion || !motions.has(m)))
      const m = ms[Math.floor(r() * ms.length)]
      const mixed = m ? { ...e, m, id: `${e.id}~${m}`, mixed: true } : null
      if (mixed && !tripleKeys(mixed).some((k) => tri.has(k))) e = mixed
    }
    inVideo.add(best.id)
    motions.add(e.m)
    prevArch = e.a
    picked.push(best.id)
    const d = Math.max(e.dur[0], Math.min(e.dur[1], x.end - x.start))
    log.push(`${e.id}${e.mixed ? ' (gemischt)' : ''}@${x.start}`)
    out.push({ ...x, base: x.base ?? x.comp, comp: SCENE, lib: e.id, vars: { ...(palette ?? {}), ...(x.vars?.mgTheme ? pickTheme(x.vars) : {}), cam: x.vars?.cam ?? 0, dur: Math.round(Math.min(d, x.end - x.start) * 100) / 100, lib: { a: e.a, m: e.m, f: e.f, c: e.c, x: e.x, s: (seed + i * 7919) >>> 0 }, slots } })
  })
  return { inserts: out, picked, motions: [...motions], log }
}
const THEME_KEYS = ['bg', 'bg2', 'ink', 'dim', 'accent', 'accent2', 'mgDisplay', 'mgBody', 'mgStroke', 'mgGlow', 'mgTheme', 'hues']
function pickTheme(v) { return Object.fromEntries(THEME_KEYS.filter((k) => v[k] != null).map((k) => [k, v[k]])) }

/** The theme variables of a family's own theme (for the worker: the whole video then wears it). */
export function familyVars(f) {
  const t = familyTheme(f)
  return t ? { theme: t, key: themeKey(t), vars: themeVars(t) } : null
}

/** How many library graphics the index holds per axis value (for the dump and the sheet). */
export function summary(lib = loadLibrary()) {
  const count = (k) => lib.reduce((m, e) => ((m[e[k]] = (m[e[k]] ?? 0) + 1), m), {})
  return { total: lib.length, archetypes: count('a'), motions: count('m'), finishes: count('f'), comps: count('c'), families: count('family') }
}
