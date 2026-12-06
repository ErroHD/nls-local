// KI-Story videos (Erik's format, ki-story/ANLEITUNG.md): a documentary narrator (an ElevenLabs voice Erik makes)
// tells the story in the 3rd person, underneath run clips in which he is filmed by others, with small
// word-by-word captions synced to the voice. This module is the pure planning: word fixes, cut times, the clip of
// each cut, the crop that keeps faces in the picture, the caption file and the look of this video against the
// owner's last ones. lib/kirender.mjs does the ffmpeg / Python work, worker.mjs renderKiJob the job around it.
import { existsSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { REPO_ROOT } from './paths.mjs'
import { rng } from './broll.mjs'
import { isParty, sceneOf } from './clip-match.mjs'
import { overlayStamp, withOverlay } from './data-overlay.mjs'
import { fixWords } from './wordfix.mjs'
import { EDEL_WEIGHT, hasBackgroundKI, KI_AXES, kiVariantById, kiVariants, pickCapLook } from './kicaps.mjs'
import { loadEigene } from './eigene.mjs'
import { BT709, BT709_FLAGS, hdrToSdr, isHdr, RGB_TO_709 } from './color.mjs'
import { pickVariant as pickTextVariant, variantWeight } from '../../shared/textvariants.js'

export const FPS = 60
export const W = 1080
export const H_FULL = 1920
/** 1:1 window: the picture sits at y 360-1440, black above and below (ANLEITUNG §1 Abwechslung); a bit above the
 * middle like the owner's documentary references of 2026-12-03 (@therealgoldmann) */
export const SQ = { top: 360, size: 1080 }
/** Nothing at y < 220 or y > 1545; nothing right of x = 900 while y is 970-1545 (§1 Gestaltung). */
export const SAFE = { top: 220, bottom: 1545, right: 900, rightFrom: 970 }
export const CAP_X = 540
export const CAP_Y = 1225
export const CAP_Y_SPECIAL = 1250
/** In the 1:1 window the word sits in the picture's lower middle (references: on the picture, not under it). */
export const CAP_Y_SQ = SQ.top + 650
/** Widest a caption may be: centred on x 540 it must end left of x 900. */
export const CAP_MAX_W = 2 * (SAFE.right - CAP_X)
export const YELLOW = '&H0033D6FF'
/** Cuts sit this much before the word they belong to (§2.4 "kurz vor einem Satz- oder Wortanfang"). */
export const LEAD = 0.06
export const MIN_SEG = 1.2
export const MAX_SEG = 3
/** The revenue clip runs at least this long so both revenues are seen (§1 Feste Clip-Zuordnungen). */
export const REVENUE_MIN = 3.4
export const BLACK = 0.2

const frame = (t) => Math.round(t * FPS) / FPS
const r2 = (x) => Math.round(x * 100) / 100

// ---------- words ----------------------------------------------------------------------------------------------

const strip = (w) => String(w).replace(/[„“"'‚‘’.,!?:;]/g, '')
const CTA_WORD = { skill: '„SKILL“', zusammenarbeit: '„ZUSAMMENARBEIT“', start: '„START“', staat: '„START“' }
// Whisper's mishearings in Erik's KI voices (NACHTRAG §2): "lente" is "lernte" (Audio 8), "Self-Make" is
// "Self-Made" (Audio 10); "Staat" after "Kommentiere" is "Start" (Audio 6, handled as a CTA word above)
const KI_FIX = [
  [/^lente(?=[.,!?]?$)/, 'lernte'],
  [/^Self-Make(?=-|[.,!?]?$)/, 'Self-Made'],
]

/**
 * Whisper words [{w, s, e}] with Erik's fixes (§2.2, NACHTRAG §2): Schreibt -> Schreib, Kommentiert -> Kommentiere,
 * lente -> lernte, Self-Make -> Self-Made, and split numbers joined again ("18" + "-jährige", "80" + ".000",
 * "0" + ",02"). The CTA word is quoted in capitals („SKILL“, „ZUSAMMENARBEIT“, „START“): a quoted one, one up to
 * three words after "Kommentiere"/"Schreib", or "Skill." closing a sentence. "ein Skill, den er lernte" stays.
 */
export function fixKiWords(words) {
  const out = []
  for (const raw of fixWords(words ?? [])) {
    let w = String(raw.w ?? '').trim()
    if (!w) continue
    const prev = out.at(-1)
    // a split number or a hyphen part goes back onto the word before
    if (prev && (/^-\p{L}/u.test(w) || /^[.,]\d/.test(w))) {
      prev.w += w
      prev.e = raw.e
      continue
    }
    const core = strip(w).toLowerCase()
    const afterCta = out.slice(-3).some((x) => /^(kommentier|schreib)/i.test(strip(x.w)))
    const quoted = /[„“"‚‘]/.test(w)
    const cta = CTA_WORD[core] && (afterCta || (quoted && core !== 'staat') || (core === 'skill' && /[.!]$/.test(w)))
    for (const [re, to] of KI_FIX) w = w.replace(re, to)
    if (cta) w = CTA_WORD[core]
    else if (/^Schreibt\b/.test(w)) w = w.replace(/^Schreibt/, 'Schreib')
    else if (/^Kommentiert\b/.test(w)) w = w.replace(/^Kommentiert/, 'Kommentiere')
    out.push({ w, s: raw.s, e: raw.e })
  }
  return out
}

// ---------- the known text of a voice ------------------------------------------------------------------------

/**
 * Erik's texts per KI audio (ki-story/material/texte.md, table "Vertont"): { 1: 'Der 18-jährige …', … }.
 * [brackets] mark his corrections and are kept as words; "(Untertitel: …)" and "(kein CTA)" notes go.
 */
export function parseTexte(md) {
  const out = {}
  for (const line of String(md).split(/\r?\n/)) {
    const m = /^\|\s*KI-Audio (\d+)\s*\|[^|]*\|[^|]*\|\s*(.+?)\s*\|\s*$/.exec(line)
    if (!m) continue
    out[Number(m[1])] = m[2].replace(/\((Untertitel|kein CTA)[^)]*\)/g, '').replace(/[[\]]/g, '').replace(/\s+/g, ' ').trim()
  }
  return out
}

/** The KI-Audio number in a file name ("KI-Audio 7.mp3", "kiaudio:KI-Audio 7.mp3"), else null. */
export const audioNumber = (name) => {
  const m = /KI-Audio[ _-]?(\d+)/i.exec(String(name))
  return m ? Number(m[1]) : null
}

const letters = (w) => String(w).toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
function similar(a, b) {
  const x = letters(a)
  const y = letters(b)
  if (!x || !y) return x === y ? 1 : 0
  if (x === y) return 1
  // Levenshtein ratio
  const d = Array.from({ length: x.length + 1 }, (_, i) => [i, ...new Array(y.length).fill(0)])
  for (let j = 1; j <= y.length; j++) d[0][j] = j
  for (let i = 1; i <= x.length; i++) for (let j = 1; j <= y.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1))
  return 1 - d[x.length][y.length] / Math.max(x.length, y.length)
}

/**
 * Whisper's words corrected by the known text (NACHTRAG: "Staat", "lente", "Self-Make" …): the two word lists are
 * aligned (edit distance on letters), every heard word takes the written form, its time stays. A written word
 * Whisper missed gets time from its neighbours; a heard word that is not in the text goes. Only when at least
 * 60 % of the words line up (else the text belongs to another audio and the transcript stays as it is).
 * Returns { words, matched } (matched: share of written words found).
 */
export function alignScript(words, script) {
  const want = String(script ?? '').split(/\s+/).filter((t) => letters(t))
  if (!want.length || !words.length) return { words, matched: 0 }
  const n = words.length
  const m = want.length
  const GAP = 0.7
  const cost = Array.from({ length: n + 1 }, () => new Float64Array(m + 1))
  const move = Array.from({ length: n + 1 }, () => new Uint8Array(m + 1))
  for (let i = 1; i <= n; i++) {
    cost[i][0] = i * GAP
    move[i][0] = 1
  }
  for (let j = 1; j <= m; j++) {
    cost[0][j] = j * GAP
    move[0][j] = 2
  }
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const options = [cost[i - 1][j - 1] + (1 - similar(words[i - 1].w, want[j - 1])) * 1.2, cost[i - 1][j] + GAP, cost[i][j - 1] + GAP]
      const k = options.indexOf(Math.min(...options))
      cost[i][j] = options[k]
      move[i][j] = k
    }
  }
  const pairs = []
  for (let i = n, j = m; i > 0 || j > 0; ) {
    const mv = i === 0 ? 2 : j === 0 ? 1 : move[i][j]
    if (mv === 0) {
      pairs.push([i - 1, j - 1])
      i--
      j--
    } else if (mv === 1) {
      pairs.push([i - 1, null])
      i--
    } else {
      pairs.push([null, j - 1])
      j--
    }
  }
  pairs.reverse()
  const good = pairs.filter(([a, b]) => a != null && b != null && similar(words[a].w, want[b]) >= 0.5).length
  const matched = good / m
  if (matched < 0.6) return { words, matched }
  const out = []
  for (let k = 0; k < pairs.length; k++) {
    const [a, b] = pairs[k]
    if (b == null) continue // heard, not written
    if (a != null) {
      out.push({ w: want[b], s: words[a].s, e: words[a].e })
      continue
    }
    // written, not heard: between the words around it
    const prev = out.at(-1)
    const next = pairs.slice(k + 1).find(([x]) => x != null)
    const from = prev ? prev.e : Math.max(0, (next ? words[next[0]].s : 0) - 0.3)
    const to = next ? words[next[0]].s : from + 0.3
    if (to - from >= 0.08) out.push({ w: want[b], s: r2(from), e: r2(Math.min(to, from + 0.4)) })
    else if (prev) {
      // no room: it shares the time of the word before
      const mid = r2((prev.s + prev.e) / 2)
      out.push({ w: want[b], s: mid, e: prev.e })
      prev.e = mid
    } else out.push({ w: want[b], s: r2(from), e: r2(from + 0.1) })
  }
  return { words: out, matched }
}

/** Erik's material in the repo (branch ki-material): voices, his texts, fonts. */
export const KI_MATERIAL = path.join(REPO_ROOT, 'ki-story', 'material')
let textsCache = null
/**
 * The known text of a voice file: a "<name>.txt" next to it, else Erik's texte.md by its KI-Audio number. null when
 * there is none (a new voice without text still works, with Whisper's words only).
 */
export function scriptFor(file, { texts } = {}) {
  const side = String(file).replace(/\.[^.\\/]+$/, '.txt')
  if (side !== file && existsSync(side)) return readFileSync(side, 'utf8').trim() || null
  if (!texts) {
    if (!textsCache) {
      const md = path.join(KI_MATERIAL, 'texte.md')
      textsCache = existsSync(md) ? parseTexte(readFileSync(md, 'utf8')) : {}
    }
    texts = textsCache
  }
  const n = audioNumber(path.basename(String(file)))
  return n != null ? (texts[n] ?? null) : null
}

/** Whisper's words as shown: Erik's fixes, then the known text where it lines up, then the fixes again. */
export function kiWords(raw, script) {
  const fixed = fixKiWords(raw)
  if (!script) return { words: fixed, matched: 0 }
  const { words, matched } = alignScript(fixed, script)
  return { words: fixKiWords(words), matched }
}

/**
 * Stretches of the voice without words longer than `min` s (inside, and at the end before `dur`): faster-whisper
 * with its voice filter sometimes drops a whole sentence (2026-11-21 test: 4 s and the last 3 s missing), and a
 * caption gap there reads as broken. These get transcribed again on their own.
 */
export function wordGaps(words, dur, min = 1.5) {
  const out = []
  if (!words.length) return dur > min ? [[0, dur]] : []
  if (words[0].s > min) out.push([0, words[0].s])
  for (let i = 1; i < words.length; i++) if (words[i].s - words[i - 1].e > min) out.push([words[i - 1].e, words[i].s])
  if (dur - words.at(-1).e > min) out.push([words.at(-1).e, dur])
  return out
}

/**
 * Words of a re-transcribed slice (times relative to `from`) put into the gap [a, b] of the transcript. A word of
 * the old transcript that the slice heard again (same letters/digits, starting before the slice's last word ends:
 * "1470€" at 2.6 s when the slice has "1470 Euro" from 0.4 s) goes, so nothing is shown twice.
 */
export function spliceWords(words, extra, from, a, b) {
  const add = extra.map((x) => ({ ...x, s: r2(x.s + from), e: r2(x.e + from) })).filter((x) => x.s >= a - 0.05 && x.s < b)
  if (!add.length) return words
  const norm = (w) => String(w).toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
  const heard = add.map((x) => norm(x.w)).join('')
  const end = Math.max(...add.map((x) => x.e))
  const keep = words.filter((x) => !(x.s >= b - 0.05 && x.s < end && norm(x.w) && heard.includes(norm(x.w))))
  return [...keep, ...add].sort((x, y) => x.s - y.s)
}

const ENDS = /[.!?“]$/
/** "ca." in Erik's texts is no sentence end and keeps its dot on screen. */
export const ABBR = /^(ca|bzw|etc|usw|inkl|z\.b|u\.a|vs)\.$/i
const ends = (w) => ENDS.test(w) && !ABBR.test(w)
/** Sentences: [{from, to, words}] by word index; a word ending in . ! ? or a closing „…“ closes one. */
export function sentences(words) {
  const out = []
  let from = 0
  words.forEach((x, i) => {
    if (ends(x.w) || i === words.length - 1) {
      out.push({ from, to: i, words: words.slice(from, i + 1), s: words[from].s, q: x.w.endsWith('?') })
      from = i + 1
    }
  })
  return out
}

// what a word asks the picture for (§1 Feste Clip-Zuordnungen), strongest first
const TOPICS = [
  // his revenue: 80.000 / 50.000 € or "Umsatz"; 4.000 (an average salary) is not his
  ['money', (w) => /^\d{2,3}\.\d{3}/.test(w) || /^(umsatz|umsätze|fünfstellig|sechsstellig)/i.test(w)],
  ['past', (w) => /^(kinderzimmer|früher|früheres|damals|schule|klassenzimmer)/i.test(w)],
  // owner 2026-12-05: what he talks about is what we see ("wo er über seine Rolex redet, zeigst du einen Clip von der
  // Uhr", the private jet -> a clip in the jet)
  ['jet', (w) => /^(privatjets?|jets?|flugzeugs?|fliegen|fliege|geflogen|flug|flüge)$/i.test(w)],
  ['watch', (w) => /^(rolex|uhr|uhren|armbanduhr|audemars|patek|richard)$/i.test(w)],
  ['car', (w) => /^(auto|autos|wagen|ferrari|lamborghini|lambo|porsche|mercedes|amg|g-klasse|bmw|audi|fahre|fahren|gefahren)$/i.test(w)],
  ['dubai', (w) => /^(dubai|burj|emirate)$/i.test(w)],
  ['sea', (w) => /^(meer|strand|urlaub|pool|insel|bali|thailand)$/i.test(w)],
  ['collab', (w) => /^(zusammen|zusammenarbeit|zusammenarbeitet|unternehmern?|kunden|anderen|gespräche?n?|zeigt)$/i.test(w)],
  ['laptop', (w) => /^(laptop|beigebracht|gelernt|lernen|marketing|vertrieb|online|internet|anleitung|aufgeschrieben|high-ticket|sales)/i.test(w)],
]
export function topicOfWord(w) {
  const c = String(w).replace(/^[„"'‚]+|[„“"'‘’.,!?:;]+$/g, '')
  return TOPICS.find(([, f]) => f(c))?.[0] ?? null
}
const topicRank = (t) => (t ? TOPICS.findIndex(([k]) => k === t) : 99)
// what a clip shows, from its hand-made note/group/name or its tags (never the jet ski as a jet)
const CLIP_TOPIC = {
  jet: /privatjet|flugzeug|\bjet\b|jet-|plane|cockpit/i,
  watch: /\buhr\b|rolex|watch/i,
  car: /\bauto\b|car-|\bcar\b|fahrt|fahren|autohaus/i,
  dubai: /dubai|burj/i,
  sea: /\bmeer\b|strand|beach|\bpool\b|\bsea\b|terrace-sea/i,
}
export const clipShows = (c, topic) => {
  if (!CLIP_TOPIC[topic]) return false
  if (topic === 'jet' && /jetski/i.test(`${c.group ?? ''} ${c.note ?? ''}`) && !c.jet) return false
  if (c[topic]) return true
  return CLIP_TOPIC[topic].test(`${c.note ?? ''} ${c.group ?? ''} ${c.name ?? ''} ${(c.tags ?? []).join(' ')}`.replace(/jetski/gi, ''))
}

// ---------- variety between one owner's videos ------------------------------------------------------------------

export const CAP_STYLES = {
  poppins: 'Style: S,Poppins,46,&H00FFFFFF,&H00FFFFFF,&H40000000,&H80000000,-1,0,0,0,100,100,0.5,0,1,2.6,2,5,0,0,0,1',
  barlow: 'Style: S,Barlow Condensed,58,&H00FFFFFF,&H00FFFFFF,&H40000000,&H80000000,-1,0,0,0,100,100,1,0,1,2.6,2,5,0,0,0,1',
  anton: 'Style: S,Anton,54,&H00FFFFFF,&H00FFFFFF,&H40000000,&H80000000,0,0,0,0,100,100,1,0,1,2.4,2,5,0,0,0,1',
}
// documentary captions in calm faces, a size smaller (owner 2026-12-03: "das muss viel kleiner und das muss seriöse
// Schriftarten sein ... muss zwar Variationen auch reinbringen können"): the default pool, never the same face twice in
// a row. The faces come as TTF from kirender ensureEdelFonts (te-pop5 = "Poppins Medium" ...).
export const DOC_STYLES = {
  docpop: 'Style: S,Poppins,40,&H00FFFFFF,&H00FFFFFF,&H40000000,&H80000000,-1,0,0,0,100,100,0.5,0,1,2.2,2,5,0,0,0,1',
  docpop6: 'Style: S,Poppins SemiBold,41,&H00FFFFFF,&H00FFFFFF,&H40000000,&H80000000,0,0,0,0,100,100,0.5,0,1,2.2,2,5,0,0,0,1',
  docpop5: 'Style: S,Poppins Medium,42,&H00FFFFFF,&H00FFFFFF,&H40000000,&H80000000,0,0,0,0,100,100,0.5,0,1,2.2,2,5,0,0,0,1',
  doctiktok: 'Style: S,TikTok Sans Medium,42,&H00FFFFFF,&H00FFFFFF,&H40000000,&H80000000,0,0,0,0,100,100,0.5,0,1,2.2,2,5,0,0,0,1',
}
Object.assign(CAP_STYLES, DOC_STYLES)
/** Special captions (§4): a big single word popping 140 % -> 100 %, keywords in a box. */
export const SPECIAL_STYLES = {
  barlow: [
    'Style: S,Barlow Condensed,66,&H00FFFFFF,&H00FFFFFF,&H50000000,&H80000000,-1,0,0,0,100,100,1,0,1,3,3,5,0,0,0,1',
    'Style: K,Barlow Condensed,66,&H00111111,&H00111111,&H00FFFFFF,&H00FFFFFF,-1,0,0,0,100,100,1,0,3,10,0,5,0,0,0,1',
  ],
  anton: [
    'Style: S,Anton,66,&H00FFFFFF,&H00FFFFFF,&H50000000,&H80000000,0,0,0,0,100,100,1,0,1,3,3,5,0,0,0,1',
    'Style: K,Anton,66,&H00111111,&H00111111,&H0000D7FF,&H0000D7FF,0,0,0,0,100,100,1,0,3,10,0,5,0,0,0,1',
  ],
}
export const YEAR_STYLE = 'Style: Y,Barlow Condensed,34,&H00FFFFFF,&H00FFFFFF,&H00000000,&H80000000,0,0,0,0,100,100,3,0,1,1.5,1,7,0,0,0,1'
// average glyph width per font size (bold, measured loosely on the three fonts) and whether the style is capitals
const GLYPH = { poppins: 0.62, barlow: 0.5, anton: 0.47, docpop: 0.62, docpop6: 0.6, docpop5: 0.59, doctiktok: 0.57 }
const UPPER = { poppins: false, barlow: true, anton: false, docpop: false, docpop6: false, docpop5: false, doctiktok: false }
const SIZE = { docpop: 40, docpop6: 41, docpop5: 42, doctiktok: 42, poppins: 46, barlow: 58, anton: 54, 'special-barlow': 66, 'special-anton': 66 } // Anton 66 since 22.11. (NACHTRAG §1, Audio 10)

/** Spannungs-Techniken (§3), alternated between videos. */
// 'zoom' is out (owner 2026-11-30: no effects)
// serious like a documentary (owner 2026-12-02: "seriös, keine Clips, wie er in den Pool springt, oder was halt einfach mal
// zwei Geschwindigkeit ist, was nicht so lustig dargestellt werden soll"): no speed ramps and no slow motion any more
export const TECHNIQUES = ['black', 'freeze', 'openq', 'minicuts']
export const ALL_TECHNIQUES = ['slowfast', 'black', 'freeze', 'openq', 'slowmo', 'minicuts']

/**
 * The look of the next video from the owner's KI history ({layouts, caps, styles, techniques}, oldest first):
 * every 2nd-3rd video full 9:16, the rest the 1:1 window; every 3rd-4th video special captions, else one of the
 * three standard styles (never the last one); two tension techniques other than the last video's.
 */
export function pickVariant(hist = {}, rand = Math.random, { money = true, question = true } = {}) {
  const layouts = hist.layouts ?? []
  const caps = hist.caps ?? []
  const trail = (list, v) => {
    let n = 0
    for (let i = list.length - 1; i >= 0 && list[i] === v; i--) n++
    return n
  }
  // Benya 2026-12-01 had all of them full 9:16; the owner 2026-12-03 (two documentary references): "jedes dritte Video
  // nur in 9:16 ... grundsätzlich soll das so 'n Quadratformat der Rest sein": two square windows, then one 9:16
  const layout = trail(layouts, 'sq') >= 2 ? 'full' : 'sq'

  const plain = trail(caps.map((c) => (String(c).startsWith('special') ? 'special' : 'standard')), 'standard')
  // documentary captions (owner 2026-12-02: "die Untertitel sind viel zu groß und die Farben passen nicht, das muss wie
  // eine Dokumentation aussehen, so seriös"): the look of his approved KI-Storys of 21-23.11. (small Poppins, white,
  // one word at a time, only amounts in yellow) on every video; KI_CAPS=kits brings back the special and kit looks
  const kits = process.env.KI_CAPS === 'kits'
  const special = kits && caps.length > 0 && (plain >= 3 || (plain === 2 && rand() < 0.5))
  let capStyle
  if (!kits) {
    const last = [...caps].reverse().find((c) => DOC_STYLES[c])
    const opts = Object.keys(DOC_STYLES).filter((k) => k !== last)
    capStyle = opts[Math.floor(rand() * opts.length)]
  } else if (special) {
    const last = [...caps].reverse().find((c) => String(c).startsWith('special-'))
    capStyle = last === 'special-barlow' ? 'special-anton' : last === 'special-anton' ? 'special-barlow' : rand() < 0.5 ? 'special-barlow' : 'special-anton'
  } else {
    const last = [...caps].reverse().find((c) => CAP_STYLES[c])
    const opts = Object.keys(CAP_STYLES).filter((k) => k !== last && !DOC_STYLES[k])
    capStyle = opts[Math.floor(rand() * opts.length)]
  }

  const lastTech = new Set((hist.techniques ?? []).at(-1) ?? [])
  const ok = TECHNIQUES.filter((t) => (t !== 'black' || money) && ((t !== 'freeze' && t !== 'openq') || question))
  const fresh = ok.filter((t) => !lastTech.has(t))
  const draw = (from, technique = []) => {
    const bag = from.filter((t) => !technique.includes(t))
    while (technique.length < 2 && bag.length) {
      const t = bag.splice(Math.floor(rand() * bag.length), 1)[0]
      // one question technique per video (a frozen frame and a long calm clip on the same question contradict)
      if ((t === 'freeze' || t === 'openq') && technique.some((x) => x === 'freeze' || x === 'openq')) continue
      if (t === 'minicuts' && technique.includes('slowfast')) continue
      technique.push(t)
    }
    return technique
  }
  // fewer techniques since 2026-12-02: the fresh ones may not give two that go together, then any two that do
  let technique = draw(fresh)
  if (technique.length < 2) technique = draw(ok, technique)
  return { layout, capStyle, special: capStyle.startsWith('special'), technique }
}

/** The owner's history after this video (kept short: only the last few decide the next). */
export function remember(hist = {}, v, audioId, clipIds = []) {
  const keep = (list, x, n) => [...(list ?? []), x].slice(-n)
  return {
    layouts: keep(hist.layouts, v.layout, 6),
    caps: keep(hist.caps, v.capStyle, 6),
    techniques: keep(hist.techniques, v.technique, 4),
    ...(v.capKit ? { kits: keep(hist.kits, v.capKit, 6), palettes: keep(hist.palettes, v.palette, 6) } : {}),
    ...(v.capLook?.id ? { kiVariants: keep(hist.kiVariants, v.capLook.id, 3000) } : {}),
    audios: keep(hist.audios, audioId, 12),
    clips: [...(hist.clips ?? []), ...clipIds].slice(-60),
  }
}

// ---------- clip pool --------------------------------------------------------------------------------------------

const KI_FILE = new URL('../data/ki-clips.json', import.meta.url)
let kiCache = null
let kiStamp = 0
export function loadKiClips(file = KI_FILE) {
  // the shipped list counts too: a clip blocked while the worker runs is out from the next video on
  const stamp = file === KI_FILE ? Math.max(overlayStamp('ki-clips.json'), statSync(file).mtimeMs) : 0
  if (!kiCache || stamp !== kiStamp) {
    const base = JSON.parse(readFileSync(file, 'utf8'))
    kiCache = file === KI_FILE ? withOverlay('ki-clips.json', base) : base
    kiStamp = stamp
  }
  return kiCache
}

/**
 * The KI role of a library clip: from data/ki-clips.json (looked at by hand), else from its tags in
 * clip-scenes.json (old clips, money screens, laptop, the rest as a scene without known face). null = never.
 */
// playful clips never carry a case story (owner 2026-12-02, same message): jumping into the pool, jet ski, quad, arcade
// owner 2026-12-03 again ("nur seriöse Clips ... unseriöse Clips wie das mit dem Billard"): also the green smoke at the
// restaurant, the energy-drink can, cash spread on a table and the lounge table with drinks and snacks
const PLAYFUL_GROUPS = new Set(['jetski', 'arcade', 'quad', 'golf', 'money-whirlpool', 'boat', 'smoke-terrace', 'hands', 'cash'])
const PLAYFUL_TAGS = new Set(['schwimmen', 'jetski', 'quad', 'arcade', 'spass', 'abenteuer', 'golf', 'whirlpool', 'zocken', 'boot', 'billard', 'shisha', 'feiern', 'drinks'])
const PLAYFUL_NOTE = /spring|sprung|jetski|quad|arcade|whirlpool|rutsch|tanz|wirft|schwimm|billard|kicker|bowling|dose|rauch|bargeld/i
export const playful = (k, tags = []) => PLAYFUL_GROUPS.has(k?.group) || PLAYFUL_NOTE.test(`${k?.note ?? ''} ${k?.name ?? ''}`) || tags.some((t) => PLAYFUL_TAGS.has(t))

export function kiRole(id, name, { ki = loadKiClips(), scene } = {}) {
  const k = ki[id]
  if (k) return k.block || playful(k) ? null : k
  const sc = scene !== undefined ? scene : sceneOf(`${id}__${name}`)
  if (!sc || sc.exclude || isParty(sc.tags) || playful(null, sc.tags ?? [])) return null
  const t = new Set(sc.tags ?? [])
  if (/selfie|sperrbildschirm/.test([...t].join(' '))) return null
  const role = sc.pastOnly || t.has('vergangenheit') ? 'old' : t.has('dashboard') || t.has('umsatz') ? 'money' : 'scene'
  return { role, group: `tag-${[...t].slice(0, 2).join('-') || id}`, laptop: t.has('laptop'), calm: t.has('sonnenuntergang') || t.has('meer'), range: sc.range, auto: true, tags: [...t] }
}

/** Library items (+ probe {dur, w, h, fps}) to pool entries; blocked and party clips are left out. */
export function kiPool(items, { ki, exclude = {} } = {}) {
  const out = []
  for (const it of items) {
    if (!it.dur) continue
    const role = kiRole(it.id, it.name ?? it.title ?? '', { ki })
    // a clip Erik named for KI-Story (allow) stays even when storytelling excludes it (#81 at the table)
    if (!role || (exclude[it.id] && !role.allow)) continue
    out.push({ ...role, id: it.id, name: it.name ?? it.title ?? role.name ?? it.id, file: it.file, dur: it.dur, w: it.w, h: it.h, fps: it.fps, hdr: !!it.hdr, tr: it.tr })
  }
  return out
}

// ---------- cuts --------------------------------------------------------------------------------------------------

/**
 * Cut times for one voice: [{t0, t1, kind, topic, label}] covering 0..dur, on whole frames.
 * Fixed places first: the revenue clip on the big number (≥ 3.4 s, optional 0.2 s black before it), 2-3 old clips
 * on the past sentence (a cut exactly on "Kinderzimmer"), a freeze or a long calm clip on a short question.
 * Between them a cut shortly before a word start every 1.2-3 s, preferring sentence starts.
 */
export function planCuts({ words, dur, technique = [], seed = 1 }) {
  const rand = rng(seed)
  const T = new Set(technique)
  const sents = sentences(words)
  const startOf = (i) => Math.max(0, words[i].s - LEAD)
  const sentStart = new Set(sents.map((x) => x.from))
  const fixed = []
  const free = (a, b) => fixed.every((f) => b <= f.t0 + 1e-6 || a >= f.t1 - 1e-6)

  // the big number first (Erik: "immer"): revenue clip from the cut on the number, black just before it
  const mi = words.findIndex((w) => topicOfWord(w.w) === 'money')
  if (mi >= 0) {
    const a = startOf(mi)
    // it ends on the next word start after 3.4 s, a sentence start when one comes within 1.2 s
    const ends = words.map((_, i) => ({ t: startOf(i), sent: sentStart.has(i) })).filter((x) => x.t >= a + REVENUE_MIN && x.t <= a + REVENUE_MIN + 1.2)
    let b = Math.min(dur, (ends.find((x) => x.sent) ?? ends[0])?.t ?? a + REVENUE_MIN)
    if (dur - b < MIN_SEG) b = dur
    const withBlack = T.has('black') && a - BLACK >= 0.5
    const a0 = withBlack ? a - BLACK : a
    if (b - a >= REVENUE_MIN - 1e-6 && free(a0, b)) {
      if (withBlack) fixed.push({ t0: a - BLACK, t1: a, kind: 'black', topic: 'money' })
      fixed.push({ t0: a, t1: b, kind: 'revenue', topic: 'money', zoom: T.has('zoom') ? 0.07 : 0 })
    }
  }


  // the past: the first sentence naming it, 2-3 old clips, one cut exactly on "Kinderzimmer"
  const past = sents.find((x) => x.words.some((w) => topicOfWord(w.w) === 'past'))
  if (past) {
    const nxt = sents[sents.indexOf(past) + 1]
    const kidIdx = past.words.findIndex((w) => /^kinderzimmer/i.test(strip(w.w)))
    const kidAt = kidIdx > 0 ? startOf(past.from + kidIdx) : null
    let a = past.from === 0 ? 0 : startOf(past.from)
    let b = nxt ? startOf(nxt.from) : dur
    if (kidAt != null) {
      // a long sentence: the old clips start a word or two before "Kinderzimmer" (Erik: first the classroom,
      // then exactly on the word the room with the headset), not at the start of the sentence
      const from = past.words.map((_, k) => startOf(past.from + k)).find((t) => t >= kidAt - 3)
      if (from != null && from > a && kidAt - from >= 0.7) a = from
      b = Math.min(b, kidAt + 3)
    } else if (b - a > 5) b = a + 5
    // the revenue clip keeps its place: the old clips take what is left of the sentence around it
    for (const f of fixed) {
      if (f.t0 <= a + 1e-6 && f.t1 > a) a = f.t1
      if (f.t0 > a && f.t0 < b) b = f.t0
    }
    const cuts = b - a >= 1.2 ? [a] : []
    // the headset clip on "Kinderzimmer"; when the word comes less than 0.7 s after the start (the revenue clip
    // just ended), the old clips start with it
    let kidCut = null
    if (cuts.length && kidAt != null && b - kidAt >= 0.7) kidCut = kidAt - a >= 0.7 ? kidAt : kidAt >= a - 1e-6 ? a : null
    if (kidCut != null && kidCut !== a) cuts.push(kidCut)
    // a long past sentence gets a third old clip in its longest piece
    const pieces = [...cuts, b]
    if (cuts.length && b - a > 3.2 && cuts.length < 3) {
      let k = 0
      for (let i = 1; i < pieces.length - 1; i++) if (pieces[i + 1] - pieces[i] > pieces[k + 1] - pieces[k]) k = i
      const lo = pieces[k] + 0.8
      const hi = pieces[k + 1] - 0.8
      const near = words.map((_, i) => startOf(i)).filter((t) => t > lo && t < hi)
      if (near.length) cuts.push(near[Math.floor(near.length / 2)])
      else if (hi > lo) cuts.push((lo + hi) / 2)
    }
    cuts.sort((x, y) => x - y)
    cuts.forEach((t, i) => fixed.push({ t0: t, t1: cuts[i + 1] ?? b, kind: kidCut != null && Math.abs(t - kidCut) < 1e-6 ? 'kid' : 'past', topic: 'past', label: '2024' }))
  }

  // a short question ("Der Unterschied?"): frozen frame with a slow zoom, or one long calm clip
  if (T.has('freeze') || T.has('openq')) {
    for (const q of sents) {
      if (!q.q || q.words.length > 6) continue
      const nxt = sents[sents.indexOf(q) + 1]
      const a = q.from === 0 ? 0 : startOf(q.from)
      const want = T.has('openq') ? 4 : 3
      const b = Math.min(nxt ? startOf(nxt.from) : dur, a + want)
      if (b - a < 1 || !free(a, b)) continue
      fixed.push({ t0: a, t1: b, kind: T.has('freeze') ? 'freeze' : 'calm', topic: null, zoom: T.has('freeze') ? 0.065 : 0 })
      break
    }
  }

  fixed.sort((x, y) => x.t0 - y.t0)
  // fill the gaps with regular cuts
  const segs = []
  const starts = words.map((_, i) => ({ t: startOf(i), sent: sentStart.has(i) }))
  let mini = T.has('minicuts') ? 1 : 0
  const fill = (a, b) => {
    let t = a
    while (b - t > MAX_SEG + 1e-6) {
      const pos = t / Math.max(1, dur)
      let target
      let lo = MIN_SEG
      if (mini === 1 && b - t > 5 && segs.length >= 2) {
        // 3-4 very short clips in a row, once
        const n = 3 + (rand() < 0.5 ? 1 : 0)
        for (let k = 0; k < n && b - t > 2.2; k++) {
          const c = pick(t + 0.8, t + 1.2, t + 0.95 + rand() * 0.2)
          segs.push({ t0: t, t1: c, kind: 'cut', mini: true })
          t = c
        }
        mini = 2
        continue
      }
      if (T.has('slowfast')) target = segs.length < 2 && t < 6 ? 2.2 + rand() * 0.8 : Math.max(1.1, 2 - pos * 1.2) + rand() * 0.3
      else target = 1.4 + rand() * 1.4
      if (T.has('slowfast') && segs.length >= 2) lo = 1.05
      const c = pick(t + lo, Math.min(t + MAX_SEG, b - lo), t + target)
      segs.push({ t0: t, t1: c, kind: 'cut' })
      t = c
    }
    if (b - t > 1e-6) {
      // a remainder under a second joins the cut before it when that stays under 4 s
      const last = segs.at(-1)
      if (b - t < 1 && last && Math.abs(last.t1 - t) < 1e-6 && last.kind === 'cut' && b - last.t0 <= 4) last.t1 = b
      else segs.push({ t0: t, t1: b, kind: 'cut' })
    }
  }
  // the word start (minus lead) nearest the target inside [lo, hi], sentence starts preferred
  function pick(lo, hi, target) {
    const c = starts.filter((x) => x.t >= lo - 1e-6 && x.t <= hi + 1e-6)
    if (!c.length) return Math.max(lo, Math.min(hi, target))
    const cost = (x) => Math.abs(x.t - target) - (x.sent ? 0.6 : 0)
    c.sort((x, y) => cost(x) - cost(y))
    return c[0].t
  }
  let t = 0
  for (const f of fixed) {
    const seg = { ...f }
    // a gap too short for a clip of its own: the cut before (or the start) takes it
    if (f.t0 - t < 0.5) {
      if (segs.length) segs.at(-1).t1 = f.t0
      else seg.t0 = 0
    } else fill(t, f.t0)
    segs.push(seg)
    t = f.t1
  }
  if (dur > t + 1e-6) fill(t, dur)

  // whole frames; a piece that rounds to nothing is merged away
  const out = []
  for (const s of segs) {
    const t0 = out.length ? out.at(-1).t1 : 0
    const t1 = s === segs.at(-1) ? frame(dur) : frame(s.t1)
    if (t1 - t0 < 1 / FPS - 1e-9) continue
    out.push({ ...s, t0, t1 })
  }
  out.at(-1).t1 = frame(dur)
  // topic of each regular cut: the strongest the words inside it ask for
  for (const s of out) {
    if (s.kind !== 'cut') continue
    let best = null
    for (const w of words) if (w.s >= s.t0 - 1e-6 && w.s < s.t1) best = topicRank(topicOfWord(w.w)) < topicRank(best) ? topicOfWord(w.w) : best
    s.topic = best === 'past' ? null : best // old clips only on the planned past cuts
  }
  // slow motion on the strongest picture: one regular cut in the middle of the video
  if (T.has('slowmo')) {
    const mid = out.filter((s) => s.kind === 'cut' && !s.topic && s.t1 - s.t0 >= 1.4 && s.t0 > 2).sort((a, b) => Math.abs((a.t0 + a.t1) / 2 - dur / 2) - Math.abs((b.t0 + b.t1) / 2 - dur / 2))[0]
    if (mid) mid.kind = 'slow'
  }
  return out.map((s) => ({ ...s, frames: Math.round((s.t1 - s.t0) * FPS) }))
}

// ---------- clips ------------------------------------------------------------------------------------------------

// one file in the folder twice (IMG_0158, IMG_5181 ...) is one clip; "Alter Clip von mir" is the name of many
const sameKey = (c) => (/^alte[rs]? (clip|video)/i.test(c.name ?? '') ? c.id : c.name ?? c.id)
const usable = (c) => {
  const [a, b] = c.range ?? [0, 1]
  return { lo: a * c.dur, hi: b * c.dur - 0.05 }
}

/**
 * Other in-points of a cut's clip to try when the planned one shows no face (the camera turned away): the start,
 * thirds and the end of its usable range, at least 0.3 s from the current one.
 */
export function otherIns(seg) {
  const { lo, hi } = usable(seg.clip)
  const top = hi - sourceNeed(seg)
  if (top < lo) return []
  return [lo, lo + (top - lo) / 3, lo + (2 * (top - lo)) / 3, top].map(r2).filter((t, i, l) => Math.abs(t - seg.in) >= 0.3 && l.indexOf(t) === i)
}

/** Cuts that must show his face: the first one, a frozen frame and every clip marked with a visible face (not revenue). */
export const wantsFace = (seg, i) => !!seg.clip && seg.clip.role !== 'revenue' && (i === 0 || seg.kind === 'freeze' || !!seg.clip.face)

/** Seconds of source a cut needs (slow motion 0.5 needs half). */
export const sourceNeed = (seg) => (seg.kind === 'freeze' ? 0.1 : (seg.t1 - seg.t0) * (seg.kind === 'slow' ? 0.5 : 1))

/**
 * The clip of each cut (§1): the first one shows him filmed by someone else (in motion when possible), the
 * revenue clip on the number, old clips only on the past ("Kinderzimmer" -> the headset clip), someone at a table
 * on collaboration, laptop clips on learning; otherwise clips of him, his face often, a scene now and then.
 * Never a clip twice, never two of one group in a row. Returns the cuts with {clip, in, speed, zoom}.
 */
export function assignClips(cuts, pool, { seed = 1, recent = [] } = {}) {
  const rand = rng(seed)
  const used = new Set()
  const usedNames = new Set()
  const seen = new Set(recent)
  let prevGroup = null
  let scenesInRow = 0
  const wanted = [...new Set(cuts.map((s) => s.topic).filter((t) => CLIP_TOPIC[t]))]
  const out = []
  for (let i = 0; i < cuts.length; i++) {
    const s = cuts[i]
    if (s.kind === 'black') {
      out.push({ ...s, clip: null, in: 0, speed: 1, zoom: 0 })
      continue
    }
    const need = sourceNeed(s)
    const score = (c) => {
      if (used.has(c.id) || usedNames.has(sameKey(c)) || (prevGroup && c.group === prevGroup)) return -Infinity
      const { lo, hi } = usable(c)
      if (hi - lo < need + (s.kind === 'freeze' ? 0 : 0.05)) return -Infinity
      // Erik's old start/end clips (#19, #58, #62, #64, #70, #76, #83, #88, #108, #110): only now and then
      let v = rand() * 1.2 - (seen.has(c.id) ? 1.5 : 0) - (c.heavy ? 0.6 : 0) - (c.rare ? 2.5 : 0)
      switch (s.kind) {
        case 'revenue':
          // #1 always; when it does not fit, one of his other revenue clips (NACHTRAG §3)
          return c.role === 'revenue' ? v + 20 : c.revenueAlt ? v + 10 + (c.laptop ? 1 : 0) : c.role === 'money' ? v + 5 : -Infinity
        case 'kid':
          return c.kid ? v + 20 : c.role === 'old' ? v + 6 : -Infinity
        case 'past':
          // the classroom (#14) right before the headset clip (#13) on "Kinderzimmer"
          if (c.class && cuts[i + 1]?.kind === 'kid') v += 8
          return c.role === 'old' && !c.kid ? v + 10 : c.role === 'old' ? v + 3 : -Infinity
        case 'freeze':
          return c.role === 'him' && c.face ? v + 8 + (c.calm ? 1 : 0) : -Infinity
        case 'calm':
          return c.calm ? v + 8 + (c.role === 'him' ? 1 : 0) : c.role === 'scene' ? v + 2 : -Infinity
        case 'slow':
          return c.strong ? v + 8 : c.calm ? v + 3 : -Infinity
      }
      if (c.role === 'old' || c.role === 'revenue') return -Infinity
      // the opener: any clip of him with his face, drawn at random (owner 2026-12-03 "fängt alles mit dem ersten Clip
      // an, wo er im Auto sitzt ... Hauptsache, da ist dein Gesicht drin. Ansonsten kannst du fast jeden Clip nehmen");
      // the clips checked on the contact sheet of 2026-12-03 as a clear shot of his face carry `opener` (no hug, no hands only)
      // a clip a later cut's words ask for (the Rolex, the jet) stays for that cut
      if (i === 0) return c.role === 'him' && c.face && !c.rare && !playful(c) ? v * 8 + (c.opener ? 50 : 0) - (wanted.some((t) => clipShows(c, t)) ? 400 : 0) : -Infinity
      if (i === cuts.length - 1 && c.rare) return -Infinity
      if (s.topic === 'money') v += c.role === 'money' ? 6 : c.money ? 4 : 0
      if (s.topic === 'collab') v += c.with || c.table ? 6 : 0
      if (s.topic === 'laptop') v += c.laptop ? 6 : 0
      if (CLIP_TOPIC[s.topic]) v += clipShows(c, s.topic) ? 14 : 0
      if (c.role === 'him') v += 3 + (c.face ? 1.5 : 0)
      if (c.role === 'money' && s.topic !== 'money') v -= 2
      if (c.role === 'scene') v += scenesInRow >= 1 ? -4 : 0.5
      if (s.mini) v += c.motion ? 1 : 0
      return v
    }
    let best = null
    let bestV = -Infinity
    for (const c of pool) {
      const v = score(c)
      if (v > bestV) [best, bestV] = [c, v]
    }
    // nothing fits the rule: any unused clip of him or a scene that is long enough (never an old one)
    if (!best) {
      for (const c of pool) {
        const { lo, hi } = usable(c)
        if (used.has(c.id) || c.role === 'old' || hi - lo < need) continue
        if (!best || c.dur > best.dur) best = c
      }
    }
    if (!best) throw new Error(`Kein passender Clip für Schnitt ${i + 1} (${(s.t1 - s.t0).toFixed(2)} s)`)
    used.add(best.id)
    usedNames.add(sameKey(best))
    prevGroup = best.group
    scenesInRow = best.role === 'scene' ? scenesInRow + 1 : 0
    const { lo, hi } = usable(best)
    let start
    if (best.role === 'revenue') start = Math.min(hi - need, 0.9 + rand() * 0.1)
    else start = lo + rand() * Math.max(0, hi - need - lo)
    out.push({ ...s, clip: best, in: Math.max(0, r2(start)), speed: s.kind === 'slow' ? 0.5 : 1, zoom: s.zoom ?? 0 })
  }
  return out
}

/**
 * Other clips for a cut that must show his face but whose clip has none in any tried place (the camera stayed on
 * the ceiling): unused clips of him with a visible face that fit the cut, its neighbours' groups left out, best
 * first. faces then decide among them (lib/kirender.mjs faceCrops).
 */
export function faceStandIns(plan, i, pool, n = 4) {
  const s = plan[i]
  const need = sourceNeed(s)
  const taken = new Set(plan.filter((x) => x.clip).map((x) => x.clip.id))
  const names = new Set(plan.filter((x) => x.clip).map((x) => sameKey(x.clip)))
  const groups = new Set([plan[i - 1]?.clip?.group, plan[i + 1]?.clip?.group].filter(Boolean))
  return pool
    .filter((c) => c.role === 'him' && c.face && !c.rare && !taken.has(c.id) && !names.has(sameKey(c)) && !groups.has(c.group))
    .filter((c) => {
      const { lo, hi } = usable(c)
      return hi - lo >= need + 0.05
    })
    .sort((a, b) => (s.topic && (a[s.topic] || (s.topic === 'collab' && a.with)) ? -1 : 0) - (s.topic && (b[s.topic] || (s.topic === 'collab' && b.with)) ? -1 : 0) || (a.heavy ? 1 : 0) - (b.heavy ? 1 : 0) || b.dur - a.dur)
    .slice(0, n)
}

// ---------- crop -------------------------------------------------------------------------------------------------

/**
 * Where the crop window sits (0 = top/left, 1 = bottom/right) so every face is fully inside, never cut at the top
 * (§1 "Gesichter immer ganz im Bild"). faces: [{x, y, w, h}] normalised to the source frame. The face sits at
 * ~40 % of the window height when there is room. fallback: the fraction without a face.
 */
export function cropFrac(faces, src, out, fallback = 0.5) {
  const s = Math.max(out.w / src.w, out.h / src.h)
  const fw = src.w * s - out.w
  const fh = src.h * s - out.h
  const big = (faces ?? []).filter((f) => f && f.w > 0 && f.h > 0)
  const top = big.length ? Math.max(...big.map((f) => f.w * f.h)) : 0
  const fs = big.filter((f) => f.w * f.h >= top * 0.25)
  const res = { x: 0.5, y: fh > 1 ? fallback : 0.5, faces: fs.length }
  if (!fs.length) return res
  const box = (axis, size, free) => {
    if (free <= 1) return 0.5
    const a = Math.min(...fs.map((f) => (axis === 'y' ? f.y : f.x))) * (axis === 'y' ? src.h : src.w) * s
    const b = Math.max(...fs.map((f) => (axis === 'y' ? f.y + f.h : f.x + f.w))) * (axis === 'y' ? src.h : src.w) * s
    const m = (b - a) * (axis === 'y' ? 0.25 : 0.1) // hair above, chin below
    const want = (a + b) / 2 - size * (axis === 'y' ? 0.4 : 0.5)
    let off = Math.max(b + m - size, Math.min(a - m, want))
    if (b - a + 2 * m > size) off = a - m // taller than the window: keep the top of the head
    off = Math.max(0, Math.min(free, off))
    return Math.round((off / free) * 1000) / 1000
  }
  res.y = box('y', out.h, fh)
  res.x = box('x', out.w, fw)
  return res
}

/** True when every face lies fully inside the crop window at (x, y) fractions. */
export function facesInside(faces, src, out, frac) {
  const s = Math.max(out.w / src.w, out.h / src.h)
  const ox = (src.w * s - out.w) * frac.x
  const oy = (src.h * s - out.h) * frac.y
  return (faces ?? []).every((f) => f.y * src.h * s >= oy - 1 && (f.y + f.h) * src.h * s <= oy + out.h + 1 && f.x * src.w * s >= ox - 1 && (f.x + f.w) * src.w * s <= ox + out.w + 1)
}

// ---------- captions -------------------------------------------------------------------------------------------

const KEYWORDS = new Set(['16', '18', '80.000', '4.000', '0,02', 'High-Ticket', 'High-Ticket-Sales', 'Kinderzimmer', '„SKILL“', '„ZUSAMMENARBEIT“', '„START“'])
/** Shown instead of what is spoken (§1: "Online-Wissensbereich" is shown as "Online-Business-Bereich"). */
export const DISPLAY = { 'Online-Wissensbereich': 'Online-Business-Bereich' }
export const isKeyword = (w) => {
  const c = String(w).replace(/[.,?!]+$/, '')
  return KEYWORDS.has(c) || /^\d{1,3}(\.\d{3})+$/.test(c) || /^\d+,\d+$/.test(c) || /^\d+-jährige[nr]?$/.test(c) || /^High-Ticket/.test(c)
}

export const assTime = (x) => {
  const cs = Math.max(0, Math.round(x * 100))
  return `0:${String(Math.floor(cs / 6000)).padStart(2, '0')}:${String(Math.floor((cs % 6000) / 100)).padStart(2, '0')}.${String(cs % 100).padStart(2, '0')}`
}

/** Estimated width in px of a caption at 100 %; the box style adds its border. */
export function textWidth(text, capStyle, box = false) {
  const font = capStyle.replace('special-', '')
  const size = SIZE[capStyle]
  return [...text].length * GLYPH[font] * size + (box ? 20 : 6)
}

/**
 * The caption file (§4, mkass.py): one word at a time at x 540 / y 1225, keyword yellow, standard pop 92 -> 100 %,
 * after a sentence end at most 0.8 s on screen. Special: 140 -> 100 % at y 1250, keywords in a box. Long words
 * shrink so nothing crosses x 900. years: [[t0, t1]] for the small "2024" top left on old clips.
 */
export function buildAss({ words, dur, capStyle, layout, years = [] }) {
  const special = capStyle.startsWith('special')
  const font = capStyle.replace('special-', '')
  const styles = special ? SPECIAL_STYLES[font] : [CAP_STYLES[capStyle]]
  const caps = special || UPPER[font]
  const lines = [
    '[Script Info]',
    'ScriptType: v4.00+',
    'PlayResX: 1080',
    'PlayResY: 1920',
    'WrapStyle: 2',
    'ScaledBorderAndShadow: yes',
    '',
    '[V4+ Styles]',
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
    ...styles,
    YEAR_STYLE,
    '',
    '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
  ]
  const events = []
  words.forEach((x, i) => {
    const next = i + 1 < words.length ? words[i + 1].s : dur - 0.05
    let e = /[.,?“!]$/.test(x.w) && !ABBR.test(x.w) ? Math.min(next, x.s + 0.8) : next
    if (i + 1 === words.length) e = dur - 0.05
    if (e - x.s < 0.04) e = x.s + 0.04
    const spoken = x.w.endsWith('?') || ABBR.test(x.w) ? x.w : x.w.replace(/[.,]+$/, '')
    const base = spoken.replace(/[?!]$/, '')
    let txt = DISPLAY[base] ? spoken.replace(base, DISPLAY[base]) : spoken
    if (caps) txt = txt.toLocaleUpperCase('de-DE')
    const key = isKeyword(x.w)
    const box = special && key
    const fit = Math.min(100, Math.floor((CAP_MAX_W / textWidth(txt, capStyle, box)) * 100))
    const pop = special ? Math.min(Math.round(fit * 1.4), Math.floor((CAP_MAX_W / textWidth(txt, capStyle, box)) * 100)) : Math.round(fit * 0.92)
    const y = layout === 'sq' ? CAP_Y_SQ : special ? CAP_Y_SPECIAL : CAP_Y
    const anim = `{\\pos(${CAP_X},${y})\\fscx${pop}\\fscy${pop}\\t(0,${special ? 120 : 90},\\fscx${fit}\\fscy${fit})}`
    const col = !special && key ? `{\\c${YELLOW}}` : ''
    events.push({ s: x.s, e, scale: Math.max(pop, fit), text: txt, box, line: `Dialogue: 0,${assTime(x.s)},${assTime(e)},${box ? 'K' : 'S'},,0,0,0,,${anim}${col}${txt.replace(/[{}]/g, '')}` })
  })
  const yy = layout === 'sq' ? SQ.top + 28 : 250
  for (const [a, b] of years) lines.push(`Dialogue: 3,${assTime(a)},${assTime(b)},Y,,0,0,0,,{\\pos(70,${yy})\\fad(200,200)}2024`)
  return { text: [...lines, ...events.map((x) => x.line)].join('\n') + '\n', events, y: layout === 'sq' ? CAP_Y_SQ : special ? CAP_Y_SPECIAL : CAP_Y, yearY: yy }
}

/** Spans of the "2024" label: the old-clip cuts, joined when they follow each other. */
export function yearSpans(plan) {
  const out = []
  for (const s of plan) {
    if (s.label !== '2024') continue
    const last = out.at(-1)
    if (last && Math.abs(last[1] - s.t0) < 1e-6) last[1] = s.t1
    else out.push([s.t0, s.t1])
  }
  return out
}

// ---------- ffmpeg ------------------------------------------------------------------------------------------------

/**
 * HLG / PQ clips are converted to SDR (seg.sh: scale first, then convert, which is faster). No tone curve: mobius gave
 * an orange cast, the owner's "Farbfilter" (2026-12-05; lib/color.mjs).
 */
export function toneMap(tr) {
  if (!isHdr(tr)) return ''
  return `${hdrToSdr(tr)}format=yuv420p,`
}

/** ffmpeg args of one cut (seg.sh): crop by the face fractions, 60 fps, exact frame count, no audio. */
export function segmentArgs(seg, out, { layout }) {
  const H = layout === 'sq' ? SQ.size : H_FULL
  const n = seg.frames
  const enc = ['-an', '-c:v', 'libx264', '-preset', 'fast', '-crf', '17', '-pix_fmt', 'yuv420p', ...BT709_FLAGS, out]
  if (!seg.clip) return [['-v', 'error', '-y', '-f', 'lavfi', '-i', `color=black:s=${W}x${H}:r=${FPS}`, '-frames:v', String(n), ...enc]]
  const fx = seg.crop?.x ?? 0.5
  const fy = seg.crop?.y ?? 0.5
  const pre = toneMap(seg.clip.tr)
  const zoom = seg.zoom ? `,scale=w='trunc(${W}*(1+${seg.zoom}*n/${n})/2)*2':h='trunc(${H}*(1+${seg.zoom}*n/${n})/2)*2':eval=frame,crop=${W}:${H}` : ''
  const fit = `scale=${W}:${H}:force_original_aspect_ratio=increase:flags=lanczos:out_range=tv,${pre}crop=${W}:${H}:(iw-${W})*${fx}:(ih-${H})*${fy}`
  if (seg.kind === 'freeze') {
    const png = out.replace(/\.mp4$/, '.png')
    return [
      ['-v', 'error', '-y', '-ss', String(seg.in), '-i', seg.clip.file, '-frames:v', '1', '-vf', fit, png],
      ['-v', 'error', '-y', '-loop', '1', '-framerate', String(FPS), '-i', png, '-vf', `${RGB_TO_709},format=yuv420p${zoom},setsar=1,format=yuv420p,${BT709}`, '-frames:v', String(n), ...enc],
    ]
  }
  const slow = seg.speed && seg.speed !== 1 ? `setpts=PTS/${seg.speed},` : ''
  // a clip that ends a frame early holds its last frame instead of shortening the cut (sync with the voice)
  return [['-v', 'error', '-y', '-ss', String(seg.in), '-i', seg.clip.file, '-vf', `${slow}${fit},fps=${FPS}${zoom},tpad=stop_mode=clone:stop_duration=1,setsar=1,format=yuv420p,${BT709}`, '-frames:v', String(n), ...enc]]
}

/**
 * The voice, mastered on its own to a WAV first (render.sh: aud_<v>.wav): -14 LUFS / TP -1.5, 48 kHz stereo, padded
 * to the video length. Bug 2026-11-22: with loudnorm inside the video graph its 3 s lookahead came out with
 * jumping timestamps, and the AAC in the MP4 had holes (13.3 s of a 25 s voice, words gone). asetpts numbers
 * every sample again, so the WAV is gapless whatever loudnorm does.
 */
export function voiceArgs({ voice, dur, out }) {
  return [
    '-v', 'error', '-y', '-i', voice, '-vn',
    '-af', `aresample=48000,aformat=channel_layouts=stereo,apad=whole_dur=${dur.toFixed(3)},loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000,asetpts=N/SR/TB`,
    '-t', dur.toFixed(3), '-c:a', 'pcm_s16le', out,
  ]
}

/** The final pass (render.sh): window padding for 1:1, captions burnt in, the mastered voice (voiceArgs) as the only sound. */
export function finalArgs({ cat, audio, ass, fontsDir, layout, dur, out, encode }) {
  const pad = layout === 'sq' ? `pad=${W}:${H_FULL}:0:${SQ.top}:black,` : ''
  return [
    '-v', 'error', '-y', '-i', cat, '-i', audio,
    '-filter_complex', `[0:v]${pad}ass=${ass}:fontsdir=${fontsDir},fps=${FPS},format=yuv420p[v]`,
    '-map', '[v]', '-map', '1:a:0', '-t', dur.toFixed(3), '-r', String(FPS),
    ...encode, '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', out,
  ]
}

/**
 * Where the output is quieter than the voice it was made from: 100 ms RMS windows (dBFS) of both; a window in which
 * the voice speaks (louder than `speech`) and the output is more than `drop` dB quieter is a hole. loudnorm moves the
 * level by a few dB at most, so 20 dB only happens when sound is missing. Returns [{t, src, out}].
 */
export function envelopeHoles(src, out, { speech = -45, drop = 20, win = 0.1 } = {}) {
  const holes = []
  for (let i = 0; i < src.length; i++) {
    const o = out[i] ?? -120
    if (src[i] > speech && o < src[i] - drop) holes.push({ t: Math.round(i * win * 10) / 10, src: Math.round(src[i] * 10) / 10, out: Math.round(o * 10) / 10 })
  }
  return holes
}

/**
 * One video's plan: the look from the owner's history (force overrides parts of it), the cuts and their clips.
 * Full 9:16 takes portrait clips only (§1). attempt > 0 gives another plan for the same job (a taken combination).
 */
export function planKi({ words, dur, pool, hist = {}, seed = 1, attempt = 0, force = {}, tail = null }) {
  const s = (seed + attempt * 7919) >>> 0
  const rand = rng(s)
  const money = words.some((w) => topicOfWord(w.w) === 'money')
  const question = sentences(words).some((x) => x.q && x.words.length <= 6)
  const variant = { ...pickVariant(hist, rand, { money, question }), ...force }
  variant.special = String(variant.capStyle).startsWith('special')
  // the caption kit and palette (lib/kicaps.mjs): one per video, never the last ones; KI_CAPS=classic keeps the old captions
  if (process.env.KI_CAPS === 'kits') {
    const look = pickCapLook(hist, rand, variant.special)
    variant.capKit = variant.special ? 'single' : force.capKit && force.capKit !== 'single' ? force.capKit : look.kit
    variant.palette = force.palette ?? look.palette
    // the generated caption variant (kicaps kiVariants, family B): one per video, never one this customer had until
    // most of the pool is used, weighted by the install's style DNA; KI_VARIANTS=off keeps the kits above
    if (process.env.KI_VARIANTS !== 'off') {
      const pool = [...kiVariants(), ...loadEigene('B', KI_AXES).filter((v) => !hasBackgroundKI(v))].filter((v) => (variant.special ? v.kit === 'single' : v.kit !== 'single') && (!force.capKit || v.kit === force.capKit))
      const pick = force.capVariant ? kiVariantById(force.capVariant) : pickTextVariant(pool, hist.kiVariants ?? [], s ^ 0x7e57, (v) => variantWeight('B')(v) * (v.kit === 'edel' ? EDEL_WEIGHT : 1))
      if (pick) {
        variant.capLook = { ...pick, palette: variant.palette }
        variant.capKit = pick.kit
      }
    }
  }
  const clips = variant.layout === 'full' ? pool.filter((c) => c.h > c.w) : pool
  // Audio 10 (owner 2026-12-04 §6): the voice part ends on the drop, the beat edit after it (beatTail)
  const cuts = tail ? [...planCuts({ words, dur: tail[0].t0, technique: variant.technique, seed: s }), ...tail] : planCuts({ words, dur, technique: variant.technique, seed: s })
  const plan = assignClips(cuts, clips, { seed: s, recent: hist.clips ?? [] })
  return { variant, plan }
}

// ---------- Audio 10 (owner 2026-12-04, §6) -----------------------------------------------------------------
/**
 * KI-Audio 10 (9 s, no call to action) is the one voice with a song of its own: the whole video in the 1:1 window,
 * the TwoFaced sound from its 13.5 s on so its drop (23.1 s) lands on video second 9.6, about -9 dB under the voice,
 * silent from 9.25 to 9.6 (the pause before the drop), about -3.5 dB from the drop; after the drop an edit up to
 * 17.3 s with a clip change every 0.55 s and longer ones at the end (1.1, 1.1, 2.2 s). Captions only while she speaks.
 */
export const A10 = { pauseAt: 9.25, drop: 9.6, end: 17.3, songFrom: 13.5, under: -9, after: -3.5, beat: 0.55, last: [1.1, 1.1, 2.2] }
export const isAudio10 = (title = '') => /audio[\s_-]*0?10(?!\d)/i.test(String(title))
/** The cuts of the beat edit after the drop: 0.55 s each, then the longer ones, the last ending on A10.end. */
export function beatTail({ from = A10.drop, end = A10.end, beat = A10.beat, last = A10.last } = {}) {
  const tailLen = last.reduce((a, b) => a + b, 0)
  const fast = Math.max(0, Math.round((end - from - tailLen) / beat))
  const lens = [...Array(fast).fill(beat), ...last]
  const out = []
  let t = from
  for (const [i, len] of lens.entries()) {
    const t1 = i === lens.length - 1 ? end : t + len
    out.push({ t0: frame(t), t1: frame(t1), kind: 'cut', topic: null, beat: true })
    t = t1
  }
  return out.map((c) => ({ ...c, frames: Math.round((c.t1 - c.t0) * FPS) }))
}

/** The material that makes this video: claimed once in studio_used_combos (lib/unique.mjs). */
export const comboIds = (audioId, v, plan) => [audioId, `ki-layout:${v.layout}`, `ki-cap:${v.capStyle}`, ...plan.filter((s) => s.clip).map((s) => s.clip.id)]
