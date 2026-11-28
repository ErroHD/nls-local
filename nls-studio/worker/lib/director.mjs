// The Claude "director" for storytelling videos (docs/video-style/rebuild/director.md).
// Once the team has pasted its Anthropic API key in the app (Settings -> public.studio_secrets, read by
// lib/secrets.mjs), every storytelling video is planned by one Claude call before rendering:
//   word fixes (hearing / spelling errors, numbers as digits; timing is never touched), the key word per
//   caption phrase, emphasis strobes, the effects with their anchor words, English Pexels queries per
//   sentence, a font set A-E and the section boundaries.
// directVideo() makes the call and returns the validated plan (or null: no key, API error, refusal,
// invalid output -> the rule-based planners in cinema.mjs run as before). directorScenes() turns the plan
// into overlay scenes with exact timings from the word timestamps, checked against EFFECTS and the
// density budget (docs/video-style/SPEC-1zu1.md §5).
// The model never writes on-screen text from scratch: every word on a card is a word Benya says, at the
// time he says it; the model only picks which words, which effect and where.
import Anthropic from '@anthropic-ai/sdk'
import { forgetAnthropicKey } from './secrets.mjs'

// ------------------------------------------------------------------ model, effort, prices
// Owner 2026-11-23: Claude Haiku 5.5 only, for every choice and every call. No other model.
export const MODEL = 'claude-haiku-5-5'
// Settings -> "Claude-Modell" (studio_settings.director_model). Haiku is the default: 400 videos a day
// stay at about 3 EUR instead of about 70 EUR with Opus (user 2026-11-08: under 20 EUR a day).
export const MODELS = { haiku: 'claude-haiku-5-5', sonnet: 'claude-sonnet-5-5', opus: 'claude-opus-5-5' }
export const modelFor = (_choice) => MODELS.haiku
/**
 * Settings choice -> how the director runs (user 2026-11-08: "das Beste, aber wirklich günstig", under 20 EUR
 * for 400 videos a day). Default "opus-low-batch": Opus 5.5, effort low (most of the cost is thinking), sent as
 * a Message Batch (half price; the plan comes back within minutes, at most 24 h).
 *   "opus-low-batch" | "opus-low" | "opus" | "sonnet-batch" | "sonnet" | "haiku"
 */
export function directorMode(choice) {
  const c = String(choice || 'opus-low-batch')
  return { model: MODEL, effort: /-low(-|$)/.test(c) ? 'low' : EFFORT, batch: false }
}
// medium, not low: one call per video plans every word (fixes, keys, 15-30 effects, queries); medium
// thinks a few thousand tokens more (about 0.02-0.05 EUR) and a weak plan costs a full re-render.
export const EFFORT = 'medium'
export const MAX_TOKENS = 32_000 // streamed, so the size never hits an HTTP timeout
// USD per million tokens (claude-api skill, cached 2026-10-06). Cache write = 1.25 x input (5-minute TTL).
export const PRICES = {
  'claude-opus-5-5': { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5 },
  'claude-sonnet-5-5': { input: 2, output: 10, cacheRead: 0.2, cacheWrite: 2.5 },
  // prompts here stay far under 100K tokens; above that Haiku 5.5 costs $0.50 / $2.50
  'claude-haiku-5-5': { input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite: 0.125 },
  // server-side fallback targets ("default" routing) are billed at their own rates
  'claude-opus-5': { input: 5, output: 25, cacheRead: 0.5, cacheWrite: 6.25 },
  'claude-opus-4-8': { input: 5, output: 25, cacheRead: 0.5, cacheWrite: 6.25 },
}
export const USD_EUR = Number(process.env.DIRECTOR_USD_EUR) || 0.92
const FALLBACK_BETA = 'server-side-fallback-2026-07-01'

// ------------------------------------------------------------------ helpers
const r3 = (x) => Math.round(x * 1000) / 1000
const bare = (w) =>
  String(w ?? '')
    .replace(/[„“"«»]/g, '')
    .replace(/^[^\p{L}\p{N}%€$]+|[^\p{L}\p{N}%€$]+$/gu, '')
const norm = (w) => bare(w).toLowerCase()
const isInt = (x) => Number.isInteger(x)
const str = (x, max = 80) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, max) : '')
/** a word with a finite timestamp and some text (Whisper also emits blank tokens; they keep their index) */
const okw = (w) => !!w && Number.isFinite(w.start) && Number.isFinite(w.end) && !!bare(w.text)

// ------------------------------------------------------------------ German numbers
// Spoken numerals are parsed into values, so a digit on screen must equal a number Benya said
// ("drei Millionen" -> 3 and 3000000; "zweitausendneunzehn" -> 2019; "3.000" -> 3000).
const UNIT = { ein: 1, zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9 }
const SMALL = { null: 0, eins: 1, ein: 1, zwo: 2, ...UNIT, zehn: 10, elf: 11, zwölf: 12, dreizehn: 13, vierzehn: 14, fünfzehn: 15, sechzehn: 16, siebzehn: 17, achtzehn: 18, neunzehn: 19 }
const TENS = { zwanzig: 20, dreißig: 30, dreissig: 30, vierzig: 40, fünfzig: 50, sechzig: 60, siebzig: 70, achtzig: 80, neunzig: 90 }
const SCALES = { million: 1e6, millionen: 1e6, mio: 1e6, milliarde: 1e9, milliarden: 1e9, mrd: 1e9 }
const below100 = (s) => {
  if (s in SMALL) return SMALL[s]
  if (s in TENS) return TENS[s]
  const m = s.match(/^(ein|zwei|drei|vier|fünf|sechs|sieben|acht|neun)und(.+)$/)
  return m && m[2] in TENS ? UNIT[m[1]] + TENS[m[2]] : null
}
const below1000 = (s) => {
  const k = s.indexOf('hundert')
  if (k < 0) return below100(s)
  const h = k === 0 ? 1 : below100(s.slice(0, k)) // "neunzehnhundert" (years) as well as "dreihundert"
  const rest = s.slice(k + 7).replace(/^und/, '')
  const r = rest ? below100(rest) : 0
  return h != null && h > 0 && r != null ? h * 100 + r : null
}
/** value of one German number word ("einundzwanzig", "dreihundertfünfzigtausend", "eine") or null */
export function wordNumber(word) {
  const s = String(word ?? '').toLowerCase()
  if (/^ein(e|en|em|er|es)$/.test(s)) return 1
  if (!s) return null
  const k = s.indexOf('tausend')
  if (k < 0) return below1000(s)
  const th = k === 0 ? 1 : below1000(s.slice(0, k))
  const rest = s.slice(k + 7).replace(/^und/, '')
  const r = rest ? below1000(rest) : 0
  return th != null && th > 0 && r != null ? th * 1000 + r : null
}
/** value of a digit token in German notation ("3.000.000", "3,5", "80000") or null */
export function digitNumber(tok) {
  const s = String(tok ?? '').replace(/^[€$]+|[%€$]+$/g, '')
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) return Number(s.replace(/\./g, '').replace(',', '.'))
  if (/^\d+(,\d+)?$/.test(s)) return Number(s.replace(',', '.'))
  return null
}
const numValue = (t) => digitNumber(t) ?? wordNumber(t)
const sameNum = (a, b) => a != null && b != null && Math.abs(a - b) < 1e-9

/** every number said in `span`: [{ v, k }] with k = index (in span) of the word where it starts.
 *  Single words count alone and as groups with scale words ("drei Millionen" -> 3 and 3000000). */
export function spokenNumbers(span) {
  const out = []
  let total = 0
  let cur = null
  let k0 = -1
  let last = ''
  const flush = () => {
    if (k0 >= 0) out.push({ v: total + (cur ?? 0), k: k0 })
    total = 0
    cur = null
    k0 = -1
    last = ''
  }
  span.forEach((w, k) => {
    const t = norm(w?.text)
    if (/\d[-–/:]\d/.test(t)) {
      // "24/7", "5.000-10.000": every part is a number said here, never one joined value
      flush()
      for (const p of t.split(/[-–/:]/)) if (digitNumber(p) != null) out.push({ v: digitNumber(p), k })
      return
    }
    if (SCALES[t]) {
      if (k0 >= 0 && last === 'num') {
        total += (cur ?? 1) * SCALES[t]
        cur = null
        last = 'scale'
      } else flush()
      return
    }
    if (t === 'komma' && last === 'num') {
      last = 'komma'
      return
    }
    if ((t === 'tausend' || t === 'hundert') && last === 'num' && cur != null) {
      cur *= t === 'tausend' ? 1000 : 100 // "drei tausend" written apart
      out.push({ v: cur, k: k0 })
      return
    }
    const v = numValue(t)
    if (v == null) return flush()
    out.push({ v, k })
    if (last === 'komma') {
      cur = (cur ?? 0) + v / 10 ** String(v).length
      out.push({ v: cur, k: k0 }) // "drei komma fünf" -> 3.5
      last = 'num'
      return
    }
    if (k0 >= 0 && last === 'num') flush()
    if (k0 < 0) k0 = k
    cur = v
    last = 'num'
  })
  flush()
  return out
}

/** the start times of the spoken words that `text` shows (one per token), or null when any token of `text`
 *  was not said in `span`. Words match case- and punctuation-free; a digit token must equal the value of a
 *  number said in the span; "%", "€" and "$" need "Prozent", "Euro" or "Dollar" (or the sign) in the span. */
export function spokenMatch(text, span) {
  const toks = String(text ?? '').split(/\s+/).map(norm).filter(Boolean)
  const ws = (span || []).filter(okw)
  if (!toks.length || !ws.length) return null
  const said = ws.map((w) => norm(w.text))
  const nums = spokenNumbers(ws)
  const numAt = (v) => nums.find((x) => sameNum(x.v, v))?.k ?? -1
  const sign = (c) => said.findIndex((w) => w.includes(c) || w === { '%': 'prozent', '€': 'euro', $: 'dollar' }[c])
  const times = []
  for (const t of toks) {
    let k = said.indexOf(t)
    if (k < 0) {
      const signs = t.match(/[%€$]/g) || []
      if (signs.some((c) => sign(c) < 0)) return null
      const core = t.replace(/[%€$]/g, '')
      if (!core) k = sign(signs[0])
      else if (/\d/.test(core)) {
        const parts = core.split(/[-–/:]/).map(digitNumber)
        if (parts.some((v) => v == null)) return null
        const ks = parts.map(numAt)
        k = ks.some((x) => x < 0) ? -1 : ks[0]
      } else {
        const v = wordNumber(core)
        k = v == null ? -1 : numAt(v)
      }
    }
    if (k < 0) return null
    times.push(ws[k].start)
  }
  return times
}

/** true when every token of `text` was said in `span` (see spokenMatch) */
export const spokenIn = (text, span) => spokenMatch(text, span) != null

// ------------------------------------------------------------------ word-fix guard
// The model may only correct hearing / spelling errors and write numbers as digits. A fix is accepted
// when its value equals the spoken number, or it sounds / reads close to the original (normalised
// Levenshtein <= 0.5 or the same Kölner Phonetik code). Negations and short function words never change.
const PROTECTED = /^(nicht|nichts|kein|keine|keinen|keinem|keiner|keines|nie|niemals|ja|nein|und|oder|aber|doch|nur|ohne|mit|auch|noch|schon|sehr|viel|wenig|mehr|weniger)$/
const NEGATION = /^(nicht|nichts|kein\p{L}*|nie|niemals|nein|ohne)$/u
function levenshtein(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0]
    row[0] = i
    for (let j = 1; j <= b.length; j++) {
      const tmp = row[j]
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1))
      prev = tmp
    }
  }
  return row[b.length]
}
/** Kölner Phonetik (Postel 1969) code of a German word */
export function koelner(word) {
  const s = String(word ?? '').toLowerCase().replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ß/g, 's').replace(/[^a-z]/g, '')
  const has = (set, ch) => !!ch && set.includes(ch)
  let raw = ''
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    const p = s[i - 1] || ''
    const n = s[i + 1] || ''
    if (has('aeijouy', c)) raw += '0'
    else if (c === 'b') raw += '1'
    else if (c === 'p') raw += n === 'h' ? '3' : '1'
    else if (c === 'd' || c === 't') raw += has('csz', n) ? '8' : '2'
    else if (has('fvw', c)) raw += '3'
    else if (has('gkq', c)) raw += '4'
    else if (c === 'c') raw += (i === 0 ? has('ahkloqrux', n) : has('ahkoqux', n) && !has('sz', p)) ? '4' : '8'
    else if (c === 'x') raw += has('ckq', p) ? '8' : '48'
    else if (c === 'l') raw += '5'
    else if (c === 'm' || c === 'n') raw += '6'
    else if (c === 'r') raw += '7'
    else if (c === 's' || c === 'z') raw += '8'
  }
  let out = ''
  for (const ch of raw) if (ch !== out.at(-1)) out += ch
  return out ? out[0] + out.slice(1).replace(/0/g, '') : ''
}
/** null when the fix may be applied, else the reason it is refused */
export function fixRefusal(original, text) {
  const o = norm(original)
  const t = norm(text)
  if (!o) return 'no spoken word'
  if (!t) return 'empty'
  if (o === t) return null
  const ov = numValue(o)
  const tv = numValue(t)
  if (/\d/.test(t) || (ov != null && tv != null)) return sameNum(ov, tv) ? null : 'number changed'
  if (PROTECTED.test(o)) return 'function word'
  if (NEGATION.test(t) !== NEGATION.test(o)) return 'negation changed'
  if (o.length <= 2) return 'function word'
  const dist = levenshtein(o, t) / Math.max(o.length, t.length)
  if (dist <= 0.5) return null
  const ko = koelner(o)
  return ko.length >= 2 && ko === koelner(t) ? null : 'not a hearing error'
}
// icon names: K tiles (ref-k.js: dollar + engine M.IC), glass pills (M.IC), glass notifications (ICON_FILL in glass.js)
const TILE_ICONS = ['dollar', 'coin', 'clock', 'spark', 'check', 'x', 'search', 'chat', 'arrow']
const PILL_ICONS = ['check', 'coin', 'clock', 'spark', 'search', 'chat', 'arrow']
const NOTE_ICONS = ['chat', 'coin', 'euro', 'user', 'bag', 'bell', 'check']
const ICONS = [...new Set([...TILE_ICONS, ...PILL_ICONS, ...NOTE_ICONS])]
export const FONT_SETS = ['A', 'B', 'C', 'D', 'E'] // worker/motion/scenes/fontsets.js

// ------------------------------------------------------------------ effect catalog
// One entry per overlay scene type the director may use. Adding a type = adding an entry here (the JSON
// schema, the system prompt and the validation are all generated from this object).
//   kind     card (full frame) | insert (over the footage) | flash (a few frames)
//   hide     blank the captions while it is on (cards and big inserts; small glass pills stay with them)
//   group    budget group (BUDGET below)
//   dur      [min, max] seconds on screen; perItem: max per list item (lists)
//   lead     seconds before the anchor word's start the scene cuts in; tail: after the last word's end
//   variants allowed values of `variant` ('' = default)
//   use      the rule the model reads (when to pick it, which fields it fills)
//   build    (effect, ctx, span) -> scene fields (start/end are added by directorScenes) or a string = reject reason
// Generic effect fields (all present on every effect; unused: -1, '' or []):
//   type, anchor (word index where it starts), until (last word index it covers), variant, text, label,
//   n, icon, strike (word indices), items ([{ text, at }] at = word index of the item's first word)
const wt = (w) => [w.text.replace(/[„“"]/g, ''), r3(w.start)]
const itemsOf = (e, ctx) =>
  (e.items || [])
    .filter((it) => it && isInt(it.at) && it.at >= 0 && it.at < ctx.words.length && okw(ctx.words[it.at]) && str(it.text, 40))
    .sort((a, b) => a.at - b.at)
    .filter((it) => spokenIn(it.text, ctx.words.slice(it.at, it.at + 5)))
    .map((it) => ({ text: str(it.text, 40), t: r3(ctx.words[it.at].start - 0.07), at: it.at }))

export const EFFECTS = {
  colorCard: {
    kind: 'card', hide: true, group: 'card', dur: [0.57, 1.5], lead: 0.12, tail: 0.35, maxWords: 6,
    variants: ['light', 'blue', 'huge'],
    use: 'Full-frame word card (white "light" or "blue" plate), the spoken words land one by one. For a short punchy clause (2-6 words), each item of an enumeration of 3+ ("deine Eltern, deine Stadt, deine Schule": one card per item, alternate light/blue), and negations ("kein Kurs, kein Coaching": variant blue, strike = the indices of the negated nouns). variant "huge": one giant word or number on a plate (percent, age, a shout word like "ALLES"); text = that word as shown, e.g. "100%". anchor = first word, until = last word (max 6 words, max 1.3 s of speech).',
    build(e, ctx, span) {
      const variant = e.variant || 'light'
      if (variant === 'huge') {
        const text = str(e.text, 14) || bare(span[0].text)
        const at = spokenMatch(text, span)
        if (!at) return 'huge text not spoken'
        return { variant, dark: ctx.anchorIndex % 2 === 1, words: [[text, r3(at[0])]], _say: at }
      }
      if (span.length < 2) return 'card needs 2+ words'
      const scene = { variant, words: span.map(wt) }
      const key = span.findIndex((w) => ctx.keys.has(w.i))
      if (key > 0 && variant === 'blue') scene.key = key
      const strike = (e.strike || []).map((i) => span.findIndex((w) => w.i === i)).filter((k) => k >= 0)
      if (strike.length) scene.strike = strike
      return scene
    },
  },
  chapterCard: {
    kind: 'card', hide: true, group: 'card', dur: [0.57, 0.9], fixed: 0.72, lead: 0.1, tail: 0, variants: [],
    use: 'Numbered point ("Fehler Nummer zwei", "der dritte Schritt", "Erstens"): paper note "#n". anchor = the word "Nummer" / the ordinal, n = the number (1-9), label = the noun of the series as spoken ("Fehler", "Schritt", "Tipp"; "" if none). Use it for EVERY numbered point.',
    build(e, ctx) {
      const n = isInt(e.n) && e.n >= 1 && e.n <= 9 ? e.n : null
      if (!n) return 'chapter needs n 1-9'
      const a = ctx.anchorIndex
      const label = str(e.label, 16)
      // the number itself must be said around the anchor (digit, number word or ordinal) ...
      const t = (i) => (i >= 0 && i < ctx.words.length && okw(ctx.words[i]) ? norm(ctx.words[i].text) : '')
      const said = (i) => sameNum(numValue(t(i)), n) || ordinalOf(t(i)) === n
      const win = Array.from({ length: 6 }, (_, k) => a - 2 + k)
      if (!win.some(said)) return 'chapter number not spoken'
      // ... and announced as one: "Nummer" / the ordinal at the anchor or next to it, or "<label> <n>" ("Tipp drei")
      const near = [a - 1, a, a + 1]
      const numbered = near.some((i) => t(i) === 'nummer' || t(i) === 'nr' || ordinalOf(t(i)) === n) || near.some((i) => said(i) && label && t(i - 1) === norm(label))
      if (!numbered) return 'chapter number not announced ("Nummer" or an ordinal at the anchor)'
      const lw = ctx.words.slice(Math.max(0, a - 4), a + 4)
      const lat = label ? spokenMatch(label, lw) : null
      return { n, label: lat ? label[0].toUpperCase() + label.slice(1) : '', _lab: lat ?? [] }
    },
  },
  giantWord: {
    kind: 'insert', hide: true, group: 'giant', dur: [0.9, 1.5], lead: 0.12, tail: 0.5, maxWords: 2, variants: ['right', 'left', 'full'],
    use: 'Huge white caps over the footage with a strobe-in, for a turn word at a sentence start ("Aber", "Doch", "Trotzdem") or a place ("Dubai"). text = the word (one word; variant "full": two words on two lines, e.g. "NIEMALS AUFGEBEN"), variant = the empty side of the picture (right / left) or full.',
    build(e, ctx, span) {
      const text = str(e.text, 24) || bare(span[0].text)
      const toks = text.split(/\s+/)
      const at = toks.length <= 2 ? spokenMatch(text, span) : null
      if (!at) return 'giant text not spoken (or more than 2 words)'
      if (toks.length === 2) return { side: 'full', lines: toks.map((tok, k) => ({ text: bare(tok), t: r3(at[k] - 0.12) })), _say: at }
      return { text: bare(toks[0]), side: e.variant === 'left' ? 'left' : e.variant === 'full' ? 'full' : 'right', _say: at }
    },
  },
  scrambleWord: {
    kind: 'card', hide: true, group: 'special', dur: [1.2, 1.8], lead: 0.05, tail: 0.45, total: 1, maxWords: 4, variants: [],
    use: 'The biggest number of the video ("über 3 Millionen", "eine Milliarde"): white card, the number scrambles and locks letter by letter, the other words of the phrase as small labels. text = the number as shown in digits or caps ("3.000.000", "MILLIARDE"), anchor = first word of the phrase, until = last (max 4 words). Once per video.',
    build(e, ctx, span) {
      const text = str(e.text, 12)
      const at = text ? spokenMatch(text, span) : null
      if (!at) return 'scramble text not spoken'
      const bigT = at[0]
      const labels = span.filter((w) => okw(w) && w.start !== bigT && !at.includes(w.start)).slice(0, 3).map((w) => [bare(w.text).toUpperCase(), r3(w.start)])
      return { text: text.toUpperCase(), t: r3(bigT + 0.04), labels, _say: at }
    },
  },
  strikeList: {
    kind: 'card', hide: true, group: 'card', dur: [0.87, 3.4], perItem: 1.13, lead: 0.07, tail: 0.6, total: 2, variants: [],
    use: 'A negated list of 2-4 items ("kein Kurs, keine Upsells, kein Bullshit"): one struck-through item per card, each slides in from another side. items = [{ text: the item as spoken, e.g. "keine Upsells,", at: index of its first word }]. anchor = first item word, until = last word.',
    build(e, ctx) {
      const items = itemsOf(e, ctx)
      if (items.length < 2) return 'strikeList needs 2+ spoken items'
      return { items: items.slice(0, 4).map(({ text, t }) => ({ text, t })) }
    },
  },
  iconTile: {
    kind: 'card', hide: true, group: 'special', dur: [1.2, 2.5], lead: 0.06, tail: 0.5, maxWords: 8, variants: ['blue', 'white'],
    use: 'A price / effort / object phrase ("ein Vermögen für einen Kurs"): blue or white card, a drawn icon tile on one side, the phrase builds word by word. icon = one of ' + TILE_ICONS.join(', ') + '. anchor = first word, until = last (max 8 words).',
    build(e, ctx, span) {
      if (span.length < 2) return 'iconTile needs 2+ words'
      return { icon: TILE_ICONS.includes(e.icon) ? e.icon : 'dollar', bg: e.variant === 'white' ? 'white' : 'blue', words: span.map(wt) }
    },
  },
  framedSerif: {
    kind: 'insert', hide: true, group: 'special', dur: [0.9, 1.5], lead: 0.1, tail: 0.5, total: 1, maxWords: 2, variants: [],
    use: 'A value word ("Freiheit", "Ruhe", "Vertrauen"): a thin frame over the footage, the word in italic serif flickers in, an optional small label word above it. text = the value word, label = the spoken word before it ("absolute") or "". anchor = the value word. At most once per video.',
    build(e, ctx, span) {
      const text = str(e.text, 20) || bare(span[0].text)
      const at = text.split(/\s+/).length === 1 ? spokenMatch(text, span) : null
      if (!at) return 'serif text not spoken (one word)'
      const near = ctx.words.slice(Math.max(0, ctx.anchorIndex - 3), ctx.anchorIndex + 4)
      const scene = { text: bare(text), wordAt: r3(at[0] - 0.07), flash: false, _say: at, _lab: [] }
      const label = str(e.label, 20)
      const lat = label ? spokenMatch(label, near) : null
      if (lat) {
        scene.label = { text: bare(label), t: r3(Math.max(span[0].start, lat[0])) }
        scene._lab = lat
      }
      return scene
    },
  },
  flashBurst: {
    kind: 'flash', hide: false, group: 'flash', dur: [0.1, 0.4], lead: 0, tail: 0, maxWords: 2, variants: ['flash', 'white', 'word'],
    use: 'Flash transition: "flash" = two single-frame white flashes (a section change, the first word after it as anchor), "white" = one washed-out frame, "word" = one strong word strobes in big over the footage (text = that word; counts as a giant moment).',
    build(e, ctx, span) {
      if (e.variant === 'word') {
        const text = str(e.text, 16) || bare(span[0].text)
        const at = text.split(/\s+/).length === 1 ? spokenMatch(text, span) : null
        if (!at) return 'flash word not spoken (one word)'
        return { text: bare(text), hideCaptions: true, _say: at }
      }
      return e.variant === 'white' ? { n: 1, on: 1 / 30, alpha: 0.88 } : { n: 2 }
    },
  },
  // glass*: worker/motion/scenes/glass.js (Apple liquid glass). The frosted picture under each plate is
  // blurred by ffmpeg (worker/lib/glass.mjs glassBlurFilter, same geometry), so the integrator must pass
  // these scenes to that filter too. One focus point: every glass scene blanks the captions (glassHide).
  glassCard: {
    kind: 'insert', hide: true, group: 'glass', dur: [0.9, 1.5], lead: 0.1, tail: 0.5, maxWords: 6, variants: ['', 'left', 'right'],
    use: 'Glass plate floating over the footage with one big number or a short statement (1-4 spoken words, "80.000 €", "Kein Hobby") and a small label under it (spoken words, "im Monat", or ""). text = the big line as shown, label = the small line, variant = band in landscape ("" centre, "left", "right" third). anchor = the first word of the big line.',
    build(e, ctx, span) {
      const a = ctx.anchorIndex
      const text = str(e.text, 24) || span.map((w) => bare(w.text)).join(' ')
      const at = text.split(' ').length <= 4 ? spokenMatch(text, ctx.words.slice(a, a + 6)) : null
      if (!at) return 'glassCard text not spoken (or longer than 4 words)'
      const label = str(e.label, 30)
      const lat = label ? spokenMatch(label, ctx.words.slice(Math.max(0, a - 2), a + 8)) : null
      const scene = { text, display: text, label: lat ? label : '', _say: at, _lab: lat ?? [] }
      const value = countValue(text)
      if (value != null) scene.value = value // glass.js counts up to it; set only when the last frame shows `text` unchanged
      if (e.variant && ctx.orientation === 'landscape') scene.band = e.variant
      return scene
    },
  },
  glassPill: {
    kind: 'insert', hide: true, group: 'glass', dur: [0.7, 1.5], lead: 0.08, tail: 0.5, maxWords: 5, variants: [],
    use: 'Glass capsule with one strong short phrase (1-5 spoken words, a statement, not a question: "Ohne Startkapital", "Selbstständig mit 19") and an optional icon (' + PILL_ICONS.join(', ') + '). text = the phrase, icon or "". anchor = the first word.',
    build(e, ctx, span) {
      const text = str(e.text, 40) || span.map((w) => bare(w.text)).join(' ')
      const at = text.split(' ').length <= 5 ? spokenMatch(text, ctx.words.slice(ctx.anchorIndex, ctx.anchorIndex + 6)) : null
      if (!at) return 'pill text not spoken (or longer than 5 words)'
      const scene = { text, _say: at }
      if (PILL_ICONS.includes(e.icon)) scene.icon = e.icon
      return scene
    },
  },
  glassNotification: {
    // a banner shows its whole message at once, like a real notification; Benya reads it out while it is
    // up, so its words may run up to NOTE_READ s past the banner (the other types allow no word after it)
    kind: 'insert', hide: true, group: 'glass', dur: [1.0, 1.5], lead: 0.1, tail: 0.5, maxWords: 10, variants: [],
    use: 'iOS-style glass banner sliding in from the top for a message / client / money moment ("ein Kunde hat mir geschrieben", "die erste Zahlung kam rein"). label = the banner title (a spoken name or word, or "Neue Nachricht"), text = the one-line message (spoken words, max 8), icon = one of ' + NOTE_ICONS.join(', ') + '. anchor = first word of the message.',
    build(e, ctx, span) {
      const a = ctx.anchorIndex
      const text = str(e.text, 70) || span.map((w) => bare(w.text)).join(' ')
      const at = text.split(' ').length <= 8 ? spokenMatch(text, ctx.words.slice(a, a + 10)) : null
      if (!at) return 'notification text not spoken (or longer than 8 words)'
      const label = str(e.label, 24)
      const lat = label ? spokenMatch(label, ctx.words.slice(Math.max(0, a - 8), a + 10)) : null
      return { title: lat ? label : 'Neue Nachricht', text, time: 'jetzt', icon: NOTE_ICONS.includes(e.icon) ? e.icon : 'chat', _read: at, _lab: lat ?? [] }
    },
  },
  glassList: {
    kind: 'insert', hide: true, group: 'glass', dur: [1.2, 3.4], perItem: 1.13, lead: 0.07, tail: 0.6, variants: [],
    use: 'Glass panel with 2-4 positive items checked off as they are said (steps, ingredients, what you get: "Hook, Angebot und Abschluss"). items = [{ text: the item as spoken, at: index of its first word }], label = optional title (spoken) or "". anchor = first item word.',
    build(e, ctx) {
      const items = itemsOf(e, ctx)
      if (items.length < 2) return 'glassList needs 2+ spoken items'
      const scene = { items: items.slice(0, 4).map(({ text, t }) => ({ text, t })) }
      const label = str(e.label, 30)
      const lat = label ? spokenMatch(label, ctx.words.slice(Math.max(0, ctx.anchorIndex - 8), ctx.anchorIndex + 1)) : null
      if (lat) scene.title = label
      scene._lab = lat ?? []
      return scene
    },
  },
  glassStat: {
    kind: 'insert', hide: true, group: 'glass', dur: [1.0, 1.5], perItem: 0.75, lead: 0.1, tail: 0.5, variants: [],
    use: 'Glass plate with two values side by side, before -> after ("von 0 auf 5.000 € im Monat", "früher 2 Kunden, heute 30"). items = exactly two [{ text: the value as shown ("0 €", "5.000 €"), at: index of its number word }], label = the two small column labels separated by "|" (spoken words, e.g. "früher|heute") or "". anchor = the first value word.',
    build(e, ctx) {
      const items = itemsOf(e, ctx)
      if (items.length !== 2 || !items.every((it) => /\d/.test(it.text))) return 'glassStat needs two spoken values'
      const near = ctx.words.slice(Math.max(0, ctx.anchorIndex - 4), items[1].at + 6)
      const labs = str(e.label, 40).split('|').map((x) => x.trim())
      const lats = [0, 1].map((k) => (labs[k] ? spokenMatch(labs[k], near) : null))
      const lab = (k) => (lats[k] ? labs[k] : '')
      return { before: { display: items[0].text, label: lab(0), t: r3(items[0].t + 0.07) }, after: { display: items[1].text, label: lab(1), t: r3(items[1].t + 0.07) }, _lab: lats.flatMap((x) => x ?? []) }
    },
  },
}
const NOTE_READ = 1.5
const LABEL_BACK = 3 // a label / title may name a word said up to 3 s before the graphic ("absolute" Freiheit, "früher")

const ORDINALS = [null, 'erst', 'zweit', 'dritt', 'viert', 'fünft', 'sechst', 'sieb(?:en)?t', 'acht', 'neunt']
/** 1-9 for an ordinal word ("erstens", "zweite", "dritten", "siebte"), else null */
function ordinalOf(t) {
  for (let n = 1; n <= 9; n++) if (new RegExp(`^(?:${ORDINALS[n]})(?:e|er|en|es|em|ens)$`).test(t)) return n
  return null
}

/** the value glass.js may count up to for `text`: only one number, not joined to another by / : -, not a
 *  year, and formatted exactly like the last count-up frame (de-DE), so the card ends on `text` itself */
export function countValue(text) {
  const all = String(text ?? '').match(/\d[\d.,]*/g) || []
  if (all.length !== 1 || /\d\s*[/:\-–]\s*\d/.test(text)) return null
  const m = all[0]
  if (/^(19|20)\d\d$/.test(m)) return null
  const v = digitNumber(m)
  if (v == null) return null
  const dec = /,\d{1,2}$/.test(m) ? m.split(',')[1].length : 0
  return v.toLocaleString('de-DE', { minimumFractionDigits: dec, maximumFractionDigits: dec }) === m ? v : null
}

// Density budget per 60 s (SPEC-1zu1.md §5.1 / §5.5, plus the 2026-11-07 wish for more glass motion:
// clean, never two graphics at once). per60 scales with the video length (rounded up, at least 1).
export const BUDGET = {
  card: { per60: 7, gap: 0.3 }, // card moments incl. chapters; full-frame share capped by CARD_SHARE
  giant: { per60: 2, gap: 20 },
  special: { per60: 2, gap: 15 },
  flash: { per60: 3, gap: 12 },
  glass: { per60: 6, gap: 7 }, // glass.mjs planGlass: one every ~10 s, at least 7 s apart
}
export const CARD_SHARE = 0.22 // at most 22 % of the runtime under full-frame cards
export const EMPHASIS_GAP = 9 // seconds between caption strobes
const GROUPS = ['card', 'giant', 'special', 'flash', 'glass']
const PRIORITY = ['chapterCard', 'strikeList', 'scrambleWord', 'framedSerif', 'iconTile', 'giantWord', 'colorCard', 'glassList', 'glassStat', 'glassCard', 'glassNotification', 'glassPill', 'flashBurst']
const prio = (type) => {
  const i = PRIORITY.indexOf(type)
  return i < 0 ? PRIORITY.length : i
}

// ------------------------------------------------------------------ prompt
/** The stable system prompt (cached): role, style, rules, the effect catalog. Deterministic. */
export function systemPrompt() {
  const catalog = Object.entries(EFFECTS)
    .map(([type, d]) => {
      const v = d.variants.length ? ` variants: ${d.variants.join(' | ')}.` : ''
      const lim = d.total ? ` At most ${d.total} per video.` : ''
      return `- ${type} (${d.kind}, ${d.dur[0]}-${d.dur[1]} s, budget group ${d.group}):${v}${lim} ${d.use}`
    })
    .join('\n')
  const budget = GROUPS.map((g) => `${g}: up to ${BUDGET[g].per60} per 60 s, at least ${BUDGET[g].gap} s apart`).join('; ')
  return `You are the director of short German storytelling videos for NLS: Benya, a business coach, speaks a voice-over over cinematic B-roll; continuous kinetic captions carry every word; full-frame word cards, chapter cards, giant words and Apple-style liquid-glass panels punctuate the story. You receive the word-level transcript (Whisper, with timestamps) and return one JSON plan. The renderer builds every graphic from Benya's own words at the moment he says them, so you decide WHAT is shown and WHERE; you never invent on-screen text.

STYLE (the client's taste)
- Apple glass / glassmorphism, heavy motion graphics, everything moving, bold effects, but clean: one graphic at a time, big type, no small cluttered graphics.
- No background music, no film looks (no VHS, grain, film damage, black-and-white film look, film strips).
- Pacing like the K references: a card moment every 8-12 s, a giant moment about every 30 s, a flash about every 25 s, the full-frame cards at most ${Math.round(CARD_SHARE * 100)} % of the runtime. Leave the first 0.9 s free (letterbox intro).

WORD FIXES (fixes)
- Only real hearing / spelling errors of the transcription (a misheard word that sounds like the right one: "Bisnes" -> "Business", "Koutsching" -> "Coaching"), wrong compound spelling, and numbers as digits ("drei" -> "3", "zweitausendneunzehn" -> "2019", "fünfzig" -> "50", "Prozent" stays a word).
- One fix = one word index -> its corrected text. Never merge or split words (the text has no spaces), never change timing, never rephrase, never fix grammar or style. Keep the word's punctuation. When unsure, leave the word.
- The renderer refuses any fix that does not read or sound like the original word, that changes a number's value, or that touches a negation or a short function word (nicht, kein, nie, ja, nein, und, oder, ...).

CAPTIONS (keys, emphasis)
- Captions run as phrases of at most 4 words (broken at punctuation and pauses). keys = for each phrase the index of its one key word: the noun, number or strong verb that carries the meaning. Skip phrases of only filler words.
- emphasis = key words that strobe in (a strong adjective or verb, the punchline of a sentence), at most one per ${EMPHASIS_GAP} s, about 1-2 per 60 s.

EFFECTS (effects)
Each effect: type, anchor (word index where it starts), until (last word index it covers, or -1 for the default), variant, text, label, n, icon, strike, items. Fill only the fields the type uses; unused fields: "" / -1 / [].
${catalog}
Choice rules: every numbered point gets a chapterCard; enumerations of 3+ get a colorCard run (one card per item, light/blue alternating); a negated list gets a strikeList; the biggest number gets the scrambleWord; a value word may get the framedSerif; a sentence-initial turn word ("Aber", "Doch") a giantWord; section changes a flashBurst flash; between the cards, glass panels keep the picture moving (glassCard for a strong statement, glassStat for a number, glassList for a positive list, glassNotification for a message or money moment, glassPill for a keyword tag). Prefer fewer, bigger moments over many small ones. Effects never overlap; leave at least 0.3 s between them.
Budget: ${budget}.

B-ROLL (broll)
- One Pexels search query per sentence index: English, 2-5 words, cinematic and concrete, on topic (what the sentence is about, shown as a real scene: "entrepreneur laptop night city", "man walking airport golden hour"). No text, logos, brands, celebrities or stock clichés like handshakes in front of a white background.

FONT SET (fontSet)
- A: heavy grotesk + italic serif accent (calm, premium, the default); B: condensed caps + italic serif (loud, energetic); C: wide geometric + grotesk (modern, tech, money); D: display serif + grotesk (story, emotion, past); E: grotesk + handwritten script (personal, warm). Pick by the video's tone and avoid the recently used sets.

SECTIONS (sections)
- The boundaries of the story's parts (hook, problem, each numbered point, turn, call to action): at = index of the first word of the part, title = 1-3 German words. The first section starts at 0.

All indices are word indices from the transcript. Return only the JSON plan.`
}

/** The per-video user message: duration, format, history and the numbered transcript. */
export function userPrompt({ words, sentences, duration, orientation, seed, history }) {
  // every word keeps its own index, blank or untimed ones too ("[7]…@?"), so the plan's indices are the
  // indices of the words the caller passes on to directorScenes
  const ws = (words || []).map((w, i) => ({ i, text: String(w?.text ?? '').trim() || '…', start: Number(w?.start) }))
  const fmtW = (w) => `[${w.i}]${w.text}@${Number.isFinite(w.start) ? w.start.toFixed(2) : '?'}`
  const lines = []
  const ranges = sentenceRanges(words, sentences)
  ranges.forEach(([a, b], si) => {
    if (a > b) return
    const s = sentences[si]
    lines.push(`S${si} ${Number(s.start).toFixed(2)}-${Number(s.end).toFixed(2)}: ` + ws.slice(a, b + 1).map(fmtW).join(' '))
  })
  const covered = new Set(ranges.flatMap(([a, b]) => (a <= b ? Array.from({ length: b - a + 1 }, (_, k) => a + k) : [])))
  const loose = ws.filter((w) => !covered.has(w.i))
  if (loose.length) lines.push('outside sentences: ' + loose.map(fmtW).join(' '))
  const h = Array.isArray(history) ? { fontSets: history } : history || {}
  const recent = [
    Array.isArray(h.fontSets) && h.fontSets.length ? `Recently used font sets: ${h.fontSets.slice(0, 5).join(', ')}.` : '',
    Array.isArray(h.effects) && h.effects.length ? `Effects used in the last videos: ${h.effects.slice(0, 20).join(', ')}.` : '',
    typeof h.notes === 'string' && h.notes.trim() ? `Notes from the team: ${h.notes.trim().slice(0, 400)}` : '',
  ].filter(Boolean)
  return [
    `Video: ${Number(duration).toFixed(1)} s, ${orientation === 'landscape' ? 'landscape 16:9' : 'portrait 9:16'}, ${ws.length} words, ${sentences?.length ?? 0} sentences. Variation seed ${seed ?? 1}.`,
    ...recent,
    'Transcript ([word index]word@start seconds), one line per sentence S<index>:',
    ...lines,
  ].join('\n')
}

/** [firstWordIndex, lastWordIndex] per sentence (words starting inside the sentence; a > b when empty). */
export function sentenceRanges(words, sentences) {
  return (sentences || []).map((s) => {
    let a = -1
    let b = -2
    ;(words || []).forEach((w, i) => {
      const t = Number(w?.start)
      if (t >= Number(s.start) - 0.05 && t < Number(s.end) - 0.01) {
        if (a < 0) a = i
        b = i
      }
    })
    return a < 0 ? [0, -1] : [a, b]
  })
}

// ------------------------------------------------------------------ JSON schema (structured output)
const INT = { type: 'integer' }
export function planSchema() {
  const variants = [...new Set(Object.values(EFFECTS).flatMap((d) => d.variants))].filter(Boolean)
  const obj = (properties) => ({ type: 'object', additionalProperties: false, required: Object.keys(properties), properties })
  return obj({
    fixes: { type: 'array', items: obj({ i: INT, text: { type: 'string' } }) },
    keys: { type: 'array', items: INT },
    emphasis: { type: 'array', items: INT },
    effects: {
      type: 'array',
      items: obj({
        type: { type: 'string', enum: Object.keys(EFFECTS) },
        anchor: INT,
        until: INT,
        variant: { type: 'string', enum: ['', ...variants] },
        text: { type: 'string' },
        label: { type: 'string' },
        n: INT,
        icon: { type: 'string', enum: ['', ...ICONS] },
        strike: { type: 'array', items: INT },
        items: { type: 'array', items: obj({ text: { type: 'string' }, at: INT }) },
      }),
    },
    broll: { type: 'array', items: obj({ sentence: INT, query: { type: 'string' } }) },
    fontSet: { type: 'string', enum: FONT_SETS },
    sections: { type: 'array', items: obj({ at: INT, title: { type: 'string' } }) },
  })
}

/** The full request body (exported for tests and the token estimate). */
export function buildRequest(input, { effort = EFFORT, maxTokens = MAX_TOKENS, model = MODEL } = {}) {
  return {
    model,
    max_tokens: maxTokens,
    thinking: { type: 'adaptive' },
    output_config: { effort, format: { type: 'json_schema', schema: planSchema() } },
    // refusals are re-run server-side on the model Anthropic recommends for the refusal category; Claude
    // Haiku 5.5 has no server-side fallback (a fallbacks list returns 400)
    ...(model === MODELS.haiku ? {} : { betas: [FALLBACK_BETA], fallbacks: 'default' }),
    system: [{ type: 'text', text: systemPrompt(), cache_control: { type: 'ephemeral' } }],
    messages: [{ role: 'user', content: userPrompt(input) }],
  }
}

// ------------------------------------------------------------------ cost
/** USD and EUR of one response from response.usage (fallback iterations billed at their model's price). */
export function costOf(usage, model = MODEL, usdEur = USD_EUR, factor = 1) {
  const price = (m) => PRICES[m] ?? PRICES[MODEL]
  const parts = []
  const its = Array.isArray(usage?.iterations) ? usage.iterations.filter((x) => x && (x.type === 'message' || x.type === 'fallback_message')) : []
  // the primary iteration ran on the requested model even when the response names the fallback model
  if (its.length) for (const x of its) parts.push({ u: x, p: price(x.model || model) })
  else parts.push({ u: usage || {}, p: price(model) })
  let usd = 0
  const tokens = { input: 0, cacheWrite: 0, cacheRead: 0, output: 0 }
  for (const { u, p } of parts) {
    const t = { input: +u.input_tokens || 0, cacheWrite: +u.cache_creation_input_tokens || 0, cacheRead: +u.cache_read_input_tokens || 0, output: +u.output_tokens || 0 }
    for (const k of Object.keys(tokens)) tokens[k] += t[k]
    usd += (t.input * p.input + t.cacheWrite * p.cacheWrite + t.cacheRead * p.cacheRead + t.output * p.output) / 1e6
  }
  usd *= factor // Message Batches: half price on every token
  return { usd, eur: usd * usdEur, tokens }
}

/**
 * One request as a Message Batch (50 % of the price). Server-side fallbacks are a beta of the live endpoint,
 * so the batch request goes without them. Returns the message, or null when it is not done within `wait`
 * (the batch is cancelled then and the caller plans live).
 */
async function viaBatch(client, req, { wait, poll, log }) {
  const { betas, fallbacks, ...params } = req
  const b = await client.messages.batches.create({ requests: [{ custom_id: 'video', params }] })
  log(`director: Sammelauftrag ${b.id} gesendet`)
  const t0 = Date.now()
  let cur = b
  while (cur.processing_status !== 'ended') {
    if (Date.now() - t0 > wait) {
      await client.messages.batches.cancel(b.id).catch(() => undefined)
      return null
    }
    await new Promise((r) => setTimeout(r, poll))
    cur = await client.messages.batches.retrieve(b.id)
  }
  log(`director: Sammelauftrag fertig nach ${Math.round((Date.now() - t0) / 1000)} s`)
  for await (const r of await client.messages.batches.results(b.id)) {
    if (r.result.type === 'succeeded') return r.result.message
    log(`director: Sammelauftrag ${r.result.type}${r.result.error?.type ? ' (' + r.result.error.type + ')' : ''}`)
  }
  return null
}

// ------------------------------------------------------------------ plan validation
/**
 * Shape-checks and cleans the model output against the transcript; null when it is not a plan.
 * @param words  the transcript as sent (or only its length; then the fixes are checked later, in applyFixes)
 * @param log    optional: one line listing the refused word fixes
 */
export function validatePlan(raw, words, nSentences, log) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.effects) || !Array.isArray(raw.keys)) return null
  const list = Array.isArray(words) ? words : null
  const nWords = list ? list.length : Number(words) || 0
  const inRange = (i) => isInt(i) && i >= 0 && i < nWords
  const seen = new Set()
  const refused = []
  const fixes = (Array.isArray(raw.fixes) ? raw.fixes : [])
    .filter((f) => f && inRange(f.i) && typeof f.text === 'string' && f.text.trim() && !/\s/.test(f.text.trim()) && f.text.trim().length <= 32)
    .filter((f) => !seen.has(f.i) && seen.add(f.i))
    .filter((f) => {
      const why = list ? fixRefusal(list[f.i]?.text, f.text) : null
      if (why) refused.push(`${f.i}:"${bare(list[f.i]?.text)}"->"${f.text.trim()}" (${why})`)
      return !why
    })
    .slice(0, Math.max(3, Math.ceil(nWords * 0.15))) // a director that rewrites the transcript is wrong
    .map((f) => ({ i: f.i, text: f.text.trim() }))
  if (refused.length && log) log(`director: ${refused.length} Wortkorrektur(en) verworfen: ${refused.slice(0, 8).join(', ')}`)
  const uniq = (a) => [...new Set((Array.isArray(a) ? a : []).filter(inRange))].sort((x, y) => x - y)
  const effects = raw.effects
    .filter((e) => e && EFFECTS[e.type] && inRange(e.anchor))
    .map((e) => ({
      type: e.type,
      anchor: e.anchor,
      until: inRange(e.until) && e.until >= e.anchor ? e.until : -1,
      variant: EFFECTS[e.type].variants.includes(e.variant) ? e.variant : '',
      text: str(e.text, 60),
      label: str(e.label, 40),
      n: isInt(e.n) ? e.n : -1,
      icon: ICONS.includes(e.icon) ? e.icon : '',
      strike: uniq(e.strike),
      items: (Array.isArray(e.items) ? e.items : []).filter((it) => it && inRange(it.at) && str(it.text, 40)).map((it) => ({ text: str(it.text, 40), at: it.at })),
    }))
  const broll = (Array.isArray(raw.broll) ? raw.broll : [])
    .filter((b) => b && isInt(b.sentence) && b.sentence >= 0 && b.sentence < nSentences)
    .map((b) => ({ sentence: b.sentence, query: str(b.query, 60).replace(/[^A-Za-z0-9 '-]/g, '').trim() }))
    .filter((b) => b.query.split(' ').length >= 1 && b.query.length >= 3)
  const sections = (Array.isArray(raw.sections) ? raw.sections : [])
    .filter((s) => s && inRange(s.at))
    .map((s) => ({ at: s.at, title: str(s.title, 30) }))
    .sort((a, b) => a.at - b.at)
  return {
    fixes,
    keys: uniq(raw.keys),
    emphasis: uniq(raw.emphasis),
    effects,
    broll,
    fontSet: FONT_SETS.includes(raw.fontSet) ? raw.fontSet : 'A',
    sections,
  }
}

/** The transcript with the plan's word fixes applied: same count, same timing, only `text` changes.
 *  Every fix passes fixRefusal() again here (hearing errors and number digits only). */
export function applyFixes(words, plan, refused = []) {
  const fix = new Map((plan?.fixes || []).map((f) => [f.i, f.text]))
  return (words || []).map((w0, i) => {
    const w = { ...(w0 || {}), text: String(w0?.text ?? '') }
    if (!fix.has(i)) return w
    const why = typeof fix.get(i) === 'string' && !/\s/.test(fix.get(i).trim()) ? fixRefusal(w.text, fix.get(i)) : 'not one word'
    if (why) {
      refused.push({ i, text: fix.get(i), reason: why })
      return w
    }
    let text = fix.get(i).trim()
    const punct = String(w.text).match(/[.,!?;:…]+$/)?.[0] ?? ''
    if (punct && !/[.,!?;:…]$/.test(text)) text += punct // keep the phrase breaks of the original
    return { ...w, text }
  })
}

// ------------------------------------------------------------------ the call
/**
 * Plans one storytelling video with Claude. Returns { plan, usage, costEur } or null (no key, API
 * error, refusal, truncated or invalid output); the caller then keeps the rule-based planners.
 * @param o { apiKey, words:[{text,start,end}], sentences:[{start,end,text}], duration, orientation,
 *            seed, history, client?, effort?, usdEur?, log? }
 */
export async function directVideo(o) {
  const log = o.log ?? ((line) => process.stdout.write(line + '\n'))
  if (!o.client && !o.apiKey) return null
  // never filter: the plan's word indices must be the indices of o.words, which the caller hands to
  // directorScenes (blank / untimed Whisper tokens are shown to the model as "[i]…@?")
  const words = Array.isArray(o.words) ? o.words : []
  if (!words.some((w) => w && Number.isFinite(Number(w.start)) && String(w.text ?? '').trim())) return null
  const sentences = o.sentences || []
  const input = { words, sentences, duration: o.duration, orientation: o.orientation, seed: o.seed, history: o.history }
  const client = o.client ?? new Anthropic({ apiKey: o.apiKey, maxRetries: 2, timeout: 300_000 })
  let msg
  let batched = false
  try {
    const req = buildRequest(input, { effort: o.effort ?? EFFORT, model: o.model ?? MODEL })
    if (o.batch) msg = await viaBatch(client, req, { wait: o.batchWait ?? 25 * 60_000, poll: o.batchPoll ?? 20_000, log })
    if (msg) batched = true
    else {
      if (o.batch) log('director: Sammelauftrag nicht rechtzeitig fertig, plane sofort (voller Preis)')
      const stream = client.beta.messages.stream(req)
      msg = await stream.finalMessage()
    }
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError || err?.status === 401) {
      forgetAnthropicKey() // a replaced key in Settings is read again on the next video
      log('director: Anthropic-Schlüssel ungültig (401), Regel-Planung')
    } else if (err instanceof Anthropic.RateLimitError || err?.status === 429) log('director: Rate-Limit (429), Regel-Planung')
    else if (err instanceof Anthropic.APIError && err.status) log(`director: API-Fehler ${err.status}, Regel-Planung`)
    else log(`director: nicht erreichbar (${String(err?.name || 'Fehler')}), Regel-Planung`)
    return null
  }
  const model = msg?.model || o.model || MODEL
  const usage = msg?.usage ?? {}
  const cost = costOf(usage, model, o.usdEur ?? USD_EUR, batched ? 0.5 : 1)
  const tk = cost.tokens
  log(`director: ${model}${batched ? ' (Sammelauftrag, halber Preis)' : ''} ${tk.input} in + ${tk.cacheWrite} cache-write + ${tk.cacheRead} cache-read + ${tk.output} out = ${cost.eur.toFixed(3)} EUR (${msg?.stop_reason ?? '?'})`)
  if (msg?.stop_reason === 'refusal') {
    log(`director: abgelehnt (${msg.stop_details?.category ?? 'ohne Kategorie'}), Regel-Planung`)
    return null
  }
  if (msg?.stop_reason === 'max_tokens') {
    log('director: Antwort abgeschnitten (max_tokens), Regel-Planung')
    return null
  }
  const text = (msg?.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('')
  let raw
  try {
    raw = JSON.parse(text)
  } catch {
    log('director: Antwort ist kein JSON, Regel-Planung')
    return null
  }
  const plan = validatePlan(raw, words, sentences.length, log)
  if (!plan) {
    log('director: Plan unvollständig, Regel-Planung')
    return null
  }
  return { plan, usage, costEur: Math.round(cost.eur * 10000) / 10000 }
}

// ------------------------------------------------------------------ plan -> scenes
/**
 * Converts a plan into overlay scenes with exact timings from the word timestamps.
 * @param plan   validated plan (directVideo().plan)
 * @param words  the transcript as given to directVideo (fixes are applied here)
 * @param o      { orientation, duration, sentences, busy:[[t0,t1]] (windows already taken, e.g. Erik's inserts), minStart }
 * @returns { scenes, hide, emphasis, keys, fontSet, sections:[{t,title}], broll:[{sentence,start,end,query}], words, rejected:[{type,anchor,reason}] }
 */
export function directorScenes(plan, words, o = {}) {
  const rejectedFixes = []
  const fixed = applyFixes(words, plan, rejectedFixes).map((w, i) => ({ ...w, i, start: Number(w.start), end: Number(w.end) }))
  const n = fixed.length
  const lastOk = fixed.findLast(okw)
  const duration = Number(o.duration) || (lastOk ? lastOk.end + 0.5 : 0)
  const minStart = o.minStart ?? 0.9
  const keys = new Set(plan?.keys || [])
  const rejected = []
  const reject = (e, reason) => rejected.push({ type: e.type, anchor: e.anchor, reason })
  const candidates = []

  for (const e of plan?.effects || []) {
    const d = EFFECTS[e.type]
    if (!d || !isInt(e.anchor) || e.anchor < 0 || e.anchor >= n) {
      reject(e, 'unknown type or anchor')
      continue
    }
    if (d.variants.length && e.variant && !d.variants.includes(e.variant)) {
      reject(e, 'variant')
      continue
    }
    const a = e.anchor
    if (!okw(fixed[a])) {
      reject(e, 'anchor word is blank or has no time')
      continue
    }
    // the words the effect covers: anchor..until (or the default: up to maxWords within 1.3 s), never more
    // than the type's maxWords (list types are bounded by their items and the late check below)
    let b = isInt(e.until) && e.until >= a && e.until < n ? e.until : a
    if (!(isInt(e.until) && e.until >= a)) {
      const maxW = d.maxWords ?? 1
      while (b + 1 < n && b + 1 - a < maxW && okw(fixed[b + 1]) && fixed[b + 1].start - fixed[a].start <= 1.3 && !/[.,!?;:…]$/.test(fixed[b].text)) b++
    }
    if (d.maxWords) b = Math.min(b, a + d.maxWords - 1)
    const items = d.perItem ? itemsOf(e, { words: fixed }) : null
    if (items?.length) b = Math.max(b, items.at(-1).at)
    while (b > a && !okw(fixed[b])) b--
    const span = fixed.slice(a, b + 1).filter(okw)
    const ctx = { words: fixed, keys, anchorIndex: a, orientation: o.orientation }
    const built = d.build(e, ctx, span)
    if (typeof built === 'string' || !built) {
      reject(e, built || 'build failed')
      continue
    }
    // timing: cut in at the anchor word minus the lead; hold to the last word + tail, clamped to the type's range
    const first = items?.length ? Math.min(fixed[a].start, items[0].t + 0.07) : fixed[a].start
    let start = first - d.lead
    const max = d.perItem && items?.length ? Math.min(d.dur[1], d.perItem * items.length) : d.dur[1]
    let end = d.fixed ? start + d.fixed : Math.max(start + d.dur[0], Math.min(fixed[b].end + d.tail, start + max))
    if (d.kind === 'flash' && !built.text) end = start + (built.n === 1 ? 0.1 : 0.2)
    if (built.text && d.kind === 'flash') {
      start -= 0.12 // a strobed word lands with the K1 strobe lead
      end = Math.max(start + 0.6, Math.min(fixed[b].end + 0.5, start + 1.0))
    }
    if (start < minStart) {
      reject(e, 'before the intro ends')
      continue
    }
    end = Math.min(end, duration - 0.05)
    if (end - start < (d.kind === 'flash' ? 0.05 : d.dur[0]) - 1e-6) {
      reject(e, 'too short before the video ends')
      continue
    }
    const { _say: say = [], _lab: lab = [], _read: read = [], ...fields } = built
    const scene = { type: e.type, start: r3(start), end: r3(end), ...fields }
    // every word must be on screen for 0.3 s before the scene cuts out
    const late = (t) => t > scene.end - 0.3
    // the words a graphic shows are said while it is up: big text / numbers between its start and 0.3 s
    // before its end; a small label may echo a word said up to LABEL_BACK s before and must be said
    // before the graphic is gone ("der dritte Schritt"); a notification banner is read out while it is up
    // (NOTE_READ s past its end)
    if (say.some((t) => t < scene.start - 1e-6 || late(t))) {
      reject(e, 'text not said while the graphic is up')
      continue
    }
    if (lab.some((t) => t < scene.start - LABEL_BACK || t > scene.end)) {
      reject(e, 'label not said while the graphic is up')
      continue
    }
    if (read.some((t) => t < scene.start - 1e-6 || t > scene.end + NOTE_READ)) {
      reject(e, 'message not said while the banner is up')
      continue
    }
    if (Array.isArray(scene.labels)) scene.labels = scene.labels.filter(([, t]) => !late(t))
    if (Array.isArray(scene.words) && scene.variant !== 'huge') {
      const keep = scene.words.filter(([, t]) => !late(t)).length
      if (keep < Math.min(2, scene.words.length)) {
        reject(e, 'words too late for the card')
        continue
      }
      scene.words = scene.words.slice(0, keep)
      if (scene.strike) scene.strike = scene.strike.filter((k) => k < keep)
      if (isInt(scene.key) && scene.key >= keep) delete scene.key
    }
    if (scene.after && late(scene.after.t)) {
      reject(e, 'second value too late')
      continue
    }
    if (Array.isArray(scene.items)) {
      scene.items = scene.items.filter((it) => !late(it.t))
      if (scene.items.length < 2) {
        reject(e, 'items too late')
        continue
      }
    }
    // a strobed flash word spends the giant budget, not the flash budget
    candidates.push({ e, d, scene, group: built.hideCaptions ? 'giant' : d.group, hide: d.hide || !!built.hideCaptions })
  }

  // accept by priority, then time: no overlaps (flashes may touch), budgets per group, card share
  const scale = Math.max(1, duration / 60)
  const accepted = []
  const busy = (o.busy || []).map(([x, y]) => [Number(x), Number(y)])
  let cardTime = 0
  const perType = {}
  candidates.sort((x, y) => prio(x.e.type) - prio(y.e.type) || x.scene.start - y.scene.start)
  for (const c of candidates) {
    const { scene, d } = c
    const gap = d.kind === 'flash' ? 0 : 0.3
    const clash = [...accepted.map((x) => [x.scene.start, x.scene.end]), ...busy].some(([x, y]) => scene.start < y + gap && scene.end > x - gap)
    if (clash) {
      reject(c.e, 'overlaps another graphic')
      continue
    }
    if (d.total && (perType[c.e.type] ?? 0) >= d.total) {
      reject(c.e, d.total === 1 ? 'once per video' : `at most ${d.total} per video`)
      continue
    }
    const group = accepted.filter((x) => x.group === c.group)
    const B = BUDGET[c.group]
    if (group.length >= Math.ceil(B.per60 * scale)) {
      reject(c.e, `budget ${c.group}`)
      continue
    }
    if (group.some((x) => Math.abs(x.scene.start - scene.start) < B.gap) && c.group !== 'card') {
      reject(c.e, `too close to another ${c.group}`)
      continue
    }
    const giantish = c.e.type === 'colorCard' && scene.variant === 'huge'
    if (giantish && accepted.some((x) => (x.group === 'giant' || x.scene.variant === 'huge') && Math.abs(x.scene.start - scene.start) < BUDGET.giant.gap)) {
      reject(c.e, 'too close to another giant')
      continue
    }
    if (d.kind === 'card' && cardTime + (scene.end - scene.start) > duration * CARD_SHARE) {
      reject(c.e, 'card share')
      continue
    }
    if (d.kind === 'card') cardTime += scene.end - scene.start
    perType[c.e.type] = (perType[c.e.type] ?? 0) + 1
    accepted.push(c)
  }
  accepted.sort((x, y) => x.scene.start - y.scene.start)
  const scenes = accepted.map((x) => {
    const s = { ...x.scene }
    delete s.hideCaptions
    return s
  })
  const hide = accepted.filter((x) => x.hide).map((x) => [x.scene.start, x.scene.end])

  // emphasis strobes: >= EMPHASIS_GAP apart, never under a graphic that hides the captions
  const emphasis = []
  for (const i of plan?.emphasis || []) {
    if (!isInt(i) || i < 0 || i >= n || !okw(fixed[i])) continue
    const t = fixed[i].start
    if (t < minStart || hide.some(([x, y]) => t >= x - 0.2 && t <= y + 0.2)) continue
    if (emphasis.length && t - fixed[emphasis.at(-1)].start < EMPHASIS_GAP) continue
    emphasis.push(i)
  }

  const ranges = sentenceRanges(fixed, o.sentences || [])
  const broll = (plan?.broll || [])
    .filter((b) => (o.sentences || [])[b.sentence])
    .map((b) => ({ sentence: b.sentence, start: Number(o.sentences[b.sentence].start), end: Number(o.sentences[b.sentence].end), query: b.query, words: ranges[b.sentence] }))
  const sections = []
  for (const s of plan?.sections || []) {
    if (!isInt(s.at) || s.at < 0 || s.at >= n || !okw(fixed[s.at])) continue
    const t = r3(fixed[s.at].start)
    if (sections.length && t - sections.at(-1).t < 5) continue
    sections.push({ t, title: s.title })
  }
  return {
    scenes,
    hide,
    emphasis,
    keys: [...keys].filter((i) => isInt(i) && i >= 0 && i < n).sort((x, y) => x - y),
    fontSet: FONT_SETS.includes(plan?.fontSet) ? plan.fontSet : 'A',
    sections,
    broll,
    words: fixed.map(({ i: _i, ...w }) => w),
    rejected,
    rejectedFixes,
  }
}

/**
 * Puts the director's key words, strobes and font set onto planCaptions() scenes (worker/lib/cinema.mjs).
 * Captions carry [text, t] with t = r3(word.start); the director's indices are matched by that time.
 * Phrases without a director key keep the rule-based key; strobes come only from the director.
 */
export function applyCaptionPlan(captions, directed, words) {
  const byT = new Map((words || []).map((w, i) => [r3(Number(w.start)), i]))
  const keys = new Set(directed?.keys || [])
  const strobe = new Set(directed?.emphasis || [])
  return (captions || []).map((c) => {
    if (c.type !== 'wordCluster' || !Array.isArray(c.words)) return c
    const idx = c.words.map((w) => byT.get(r3(Number(Array.isArray(w) ? w[1] : w.t))))
    const out = { ...c }
    const s = idx.findIndex((i) => i != null && strobe.has(i))
    const k = idx.findIndex((i) => i != null && keys.has(i))
    if (s >= 0) {
      out.key = s
      out.strobe = true
    } else {
      delete out.strobe
      if (k >= 0) out.key = k
    }
    if (directed?.fontSet && Number.isInteger(out.key)) out.fontSet = directed.fontSet
    return out
  })
}
