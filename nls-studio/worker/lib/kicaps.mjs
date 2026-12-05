// KI-Story caption kits (owner 2026-11-29: "catchier, die Farben früher einsetzen, Untertitel immer mit verschiedenen
// Farben, nicht immer die gleiche Farbe, am besten zu den Hintergrundclips anpassen").
//
// Taken from the reference (D:/nls-refs/2026-11-29/7703636274028023073.mp4, frames at 4 fps): captions as short
// phrases of 2-6 words on at most two centred lines (not one word at a time), Poppins Bold with a thin dark outline
// and soft shadow; the words already spoken white, the words still to come in a light tint OF THE CLIP'S OWN COLOUR
// (lavender on a blue/pink clip, mauve on a maroon shirt, grey on a beige table); one key word per phrase in a bright
// box with dark text, already at 1.6 s ("unangenehm"), later "184 €", "online", "Startkapital", "Zimmer".
//
// Here every video gets ONE kit (consistent inside the video, never the last video's), ONE palette of three bright
// colours (never one of the last four videos), and per cut the palette colour that stands furthest from the clip's
// dominant hue (sampled from the cut itself, kirender sampleClipColors), so the highlight changes with the clips:
//   karaoke  the reference: spoken white, upcoming in the clip tint, key word boxed
//   pop      words pop in one by one as they are spoken, key words in the highlight colour, a bit bigger
//   swap     the whole phrase white, the word being spoken swaps to the highlight colour, key words keep theirs
//   boxword  a highlight box jumps from word to word under the voice, key words coloured
//   single   (the special captions, every 3rd-4th video) one big word at a time popping 125 -> 100 %, key words boxed
// The first key word lands in the first second. Every highlight reaches 4.5:1 against the black outline and against
// the dark text on a box. Text is laid out with the real font metrics (libass sizes a font by winAscent + winDescent,
// checked against a render 2026-11-29), and every word stays inside the caption zone (x 180-900, kistory SAFE).
import { existsSync, readFileSync } from 'node:fs'
import { distinctPool, TEXT_FONTS } from '../../shared/textvariants.js'
import { POOL } from '../../shared/textvariants-pool.js'
import { EDEL_FONTS, edelEvents, edelVariantsAll } from './kiedel.mjs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { ABBR, assTime, CAP_MAX_W, CAP_X, CAP_Y, CAP_Y_SPECIAL, DISPLAY, isKeyword, SAFE, SQ, YEAR_STYLE } from './kistory.mjs'

const require = createRequire(import.meta.url)

// ---------- colour -------------------------------------------------------------------------------------------------

const hexRgb = (hex) => {
  const h = hex.replace('#', '')
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16))
}
const rgbHex = (rgb) => '#' + rgb.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('').toUpperCase()
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
/** WCAG relative luminance. */
export const lum = (hex) => {
  const [r, g, b] = hexRgb(hex)
  return 0.2126 * lin(r / 255) + 0.7152 * lin(g / 255) + 0.0722 * lin(b / 255)
}
export const contrastHex = (a, b) => {
  const x = lum(a)
  const y = lum(b)
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}
/** HSL hue (degrees) of a colour, null for a grey. */
export function hueOf(hex) {
  const [r, g, b] = hexRgb(hex).map((v) => v / 255)
  const mx = Math.max(r, g, b)
  const mn = Math.min(r, g, b)
  const d = mx - mn
  if (d < 0.08) return null
  let h
  if (mx === r) h = ((g - b) / d) % 6
  else if (mx === g) h = (b - r) / d + 2
  else h = (r - g) / d + 4
  return (h * 60 + 360) % 360
}
export const hueDist = (a, b) => (a == null || b == null ? 180 : Math.min(Math.abs(a - b), 360 - Math.abs(a - b)))
function hslHex(h, s, l) {
  const k = (n) => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  return rgbHex([f(0) * 255, f(8) * 255, f(4) * 255])
}
/** ASS colour (&HBBGGRR&) of a #RRGGBB colour. */
export const assColour = (hex) => {
  const [r, g, b] = hexRgb(hex)
  return `&H${[b, g, r].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()}&`
}

/** The outline under every caption and the text on a highlight box. */
export const OUTLINE = '#000000'
export const BOX_TEXT = '#111111'
/** A highlight must reach 4.5:1 against the black outline AND against the dark text on its box. */
export const MIN_CONTRAST = 4.5

/** Ten palettes of three bright colours about a third of the wheel apart (hand-picked; checked in kicaps.test). */
export const PALETTES = {
  sunny: ['#FFD60A', '#22D3EE', '#FF5FA2'],
  lime: ['#A3E635', '#F472D0', '#38BDF8'],
  coral: ['#FF7A59', '#34F5C5', '#FFE066'],
  electric: ['#38BDF8', '#FF9F1C', '#C4A1FF'],
  mint: ['#34F5C5', '#FF7AB8', '#FFC43D'],
  gold: ['#FFC43D', '#7CB7FF', '#FF6B6B'],
  magenta: ['#F472D0', '#4ADE80', '#FFD60A'],
  orange: ['#FF9F1C', '#22D3EE', '#C6F432'],
  red: ['#FF5C5C', '#FFE066', '#2EE6D6'],
  violet: ['#C4A1FF', '#FFE066', '#4ADE80'],
}
export const PALETTE_IDS = Object.keys(PALETTES)

/**
 * Mean luminance and dominant hue of a clip frame (raw rgb24 bytes). The hue is the peak of a saturation x value
 * weighted histogram (24 bins, neighbours smoothed); a clip with little colour has hue null.
 */
export function clipStats(rgb) {
  const bins = new Float64Array(24)
  let n = 0
  let L = 0
  let coloured = 0
  for (let i = 0; i + 2 < rgb.length; i += 3) {
    const r = rgb[i] / 255
    const g = rgb[i + 1] / 255
    const b = rgb[i + 2] / 255
    n++
    L += 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
    const mx = Math.max(r, g, b)
    const mn = Math.min(r, g, b)
    const s = mx ? (mx - mn) / mx : 0
    if (s < 0.2 || mx < 0.15) continue
    let h
    const d = mx - mn
    if (mx === r) h = ((g - b) / d) % 6
    else if (mx === g) h = (b - r) / d + 2
    else h = (r - g) / d + 4
    h = (h * 60 + 360) % 360
    const w = s * mx
    bins[Math.floor(h / 15) % 24] += w
    coloured += w
  }
  if (!n) return { lum: 0, hue: null, colour: 0 }
  let best = -1
  let bestW = 0
  for (let k = 0; k < 24; k++) {
    const w = bins[k] * 2 + bins[(k + 23) % 24] + bins[(k + 1) % 24]
    if (w > bestW) {
      bestW = w
      best = k
    }
  }
  const colour = coloured / n
  return { lum: L / n, hue: colour >= 0.06 && best >= 0 ? best * 15 + 7.5 : null, colour }
}

/** Lifts a colour's lightness (HSL, hue kept) until it reaches MIN_CONTRAST against black and the box text. */
export function ensureContrast(hex) {
  let c = hex
  for (let k = 0; k < 40 && (contrastHex(c, OUTLINE) < MIN_CONTRAST || contrastHex(c, BOX_TEXT) < MIN_CONTRAST); k++) c = rgbHex(hexRgb(c).map((v) => v + (255 - v) * 0.08))
  return c
}

/** The light tint of the clip's own colour for words still to come (karaoke); a grey for a colourless clip. */
export const tintOf = (hue) => (hue == null ? '#D2D2D2' : ensureContrast(hslHex(hue, 0.75, 0.84)))

/**
 * Highlight colours of one cut: the palette colours ordered by distance from the clip's dominant hue (furthest first).
 * prev: the previous cut's { hi }; when the furthest colour is the same and another palette colour is also far
 * enough from the clip (>= 60°, or the clip has no colour), that one is taken, so the colour moves along the video.
 */
/**
 * Luminance under the captions (10th, 50th and 90th percentile of rgb24 bytes of the caption band, every pixel).
 */
export function bandStats(rgb) {
  const ls = []
  for (let i = 0; i + 2 < rgb.length; i += 3) ls.push(0.2126 * lin(rgb[i] / 255) + 0.7152 * lin(rgb[i + 1] / 255) + 0.0722 * lin(rgb[i + 2] / 255))
  if (!ls.length) return { p10: 0, p50: 0, p90: 0 }
  ls.sort((a, b) => a - b)
  const at = (q) => ls[Math.min(ls.length - 1, Math.floor(q * ls.length))]
  return { p10: at(0.1), p50: at(0.5), p90: at(0.9) }
}

/** Base outline and shadow of the caption text (share of the ASS size). */
export const BORD = 0.055
export const SHAD = 0.035
/** White against the MEDIAN of the caption area under 1.6:1: only then the plate (lead decision 2026-11-29: keep the
 *  reference look, the black outline carries the readability; plate on about 30 % of cuts at most). */
export const PLATE_BELOW = 1.6
/**
 * The contrast backstop of one cut, from the light under its captions (band: the brightest tenth p90 and the median
 * p50 of the caption area, the brightest of the sampled frames), in three steps:
 *   white >= 4.5:1 on p90   the base outline and shadow;
 *   otherwise               outline x 1.7 and a darker shadow, no plate: against light that bright the black outline
 *                           itself reaches >= 4.5:1 (p90 >= 0.18), so every letter keeps a 4.5:1 edge;
 *   white < 1.6:1 on p50    (the caption area is mostly bright, p50 > 0.61) also a soft dark plate behind the phrase
 *                           whose opacity brings white back to >= 4.5:1 over the brightest tenth (at most 85 %).
 * contrast: the readable edge this gives (white on the light, the outline on the light, or white on the plate).
 * Coloured words keep their 4.5:1 against their own black outline in every step.
 */
export function backstopFor(band) {
  const p90 = Math.max(0, Math.min(1, band?.p90 ?? 0))
  const p50 = Math.max(0, Math.min(p90, band?.p50 ?? 0))
  const plain = (1 + 0.05) / (p90 + 0.05)
  if (plain >= MIN_CONTRAST) return { bord: 1, shadow: 1, plate: 0, contrast: plain }
  // owner 2026-11-29: "niemals Hintergrund auf Schrift" - no plate ever; a really bright cut gets an even stronger
  // outline and shadow. The black outline reaches >= 4.5:1 against any light this bright (p90 >= 0.18).
  const outlineC = (p90 + 0.05) / 0.05
  if ((1 + 0.05) / (p50 + 0.05) >= PLATE_BELOW) return { bord: 1.7, shadow: 1.6, plate: 0, contrast: Math.max(plain, outlineC) }
  return { bord: 2.2, shadow: 2, plate: 0, contrast: Math.max(plain, outlineC) }
}

export function cutColours(stats, palette, prev = null) {
  const cols = PALETTES[palette] ?? PALETTES.sunny
  const hue = stats?.hue ?? null
  const ranked = [...cols].sort((a, b) => hueDist(hueOf(b), hue) - hueDist(hueOf(a), hue))
  let hi = ranked[0]
  if (prev && prev.hi === hi) {
    const alt = ranked.slice(1).find((c) => hue == null || hueDist(hueOf(c), hue) >= 60)
    if (alt) hi = alt
  }
  const hi2 = ranked.find((c) => c !== hi)
  return { hi: ensureContrast(hi), hi2: ensureContrast(hi2), tint: tintOf(hue), hue, back: backstopFor(stats?.band) }
}

// ---------- look per video -----------------------------------------------------------------------------------------

/** Phrase kits (standard captions) and the special one. */
export const CAP_KITS = ['karaoke', 'pop', 'swap', 'boxword']
/** Kits of the generated variants on top (captions2): bounce (drops in), rise (slides up), type (plain word by word),
 *  static (the whole phrase at once, only the accents coloured). */
export const MORE_KITS = ['bounce', 'rise', 'type', 'static']
/** edel: the owner's favourite look (lib/kiedel.mjs), weighted high in picking */
export const ALL_KITS = [...CAP_KITS, 'single', ...MORE_KITS, 'edel']

/**
 * Kit and palette of the next video from the owner's history ({kits, palettes}, oldest first). special (the existing
 * every-3rd-4th-video special captions) means the single-word kit. A standard video never repeats the last two
 * standard kits; the palette is never one of the last four.
 */
export function pickCapLook(hist = {}, rand = Math.random, special = false) {
  const kits = (hist.kits ?? []).filter((k) => CAP_KITS.includes(k))
  const block = new Set(kits.slice(-2))
  const freeKits = CAP_KITS.filter((k) => !block.has(k))
  const kit = special ? 'single' : freeKits[Math.floor(rand() * freeKits.length)]
  const usedPal = new Set((hist.palettes ?? []).slice(-4))
  const freePal = PALETTE_IDS.filter((p) => !usedPal.has(p))
  const palette = freePal[Math.floor(rand() * freePal.length)]
  return { kit, palette }
}

// ---------- generated variants (captions2) ---------------------------------------------------------------------------

/**
 * Family B: KI-Story caption variants (shared/textvariants.js). Axes: the face (14 OFL faces), case, the kit
 * (animation: karaoke, pop, swap, boxword, single, bounce, rise, type, static), grouping (1 word / 2-3 / phrase),
 * position band, emphasis rule (key words / dense / numbers only), treatment (outline / heavy outline / soft
 * shadow box); the palette is the colour axis and stays the per-video palette rotation. The contrast backstop,
 * the minimum sizes (KIT_EM, x 1.25 since the review) and the caption zone hold for every variant.
 */
export const KI_AXES = {
  font: Object.keys(TEXT_FONTS),
  case: ['asis', 'upper'],
  kit: [...CAP_KITS, 'single', ...MORE_KITS],
  group: ['word', 'short', 'phrase'],
  band: ['high', 'mid', 'low'],
  emph: ['key', 'dense', 'numbers'],
  // + the owner's references of 2026-11-29: minimal (no outline on dark cuts, soft shadow, words blur in, one red
  // accent), blackbox (accents on a black box), band (a dark strip behind every phrase), hook (bigger first phrase,
  // accents on a black box)
  treat: ['outline', 'heavy', 'shadowbox', 'minimal', 'blackbox', 'band', 'hook'],
  track: [0, 3, 7], // letter spacing in px (ASS \fsp)
}
const kiValid = (v) => {
  if (TEXT_FONTS[v.font].caps && v.case === 'asis') return false
  if (v.kit === 'single' && v.group !== 'word') return false // the single kit IS one word at a time
  if (v.kit !== 'single' && v.group === 'word' && !['pop', 'bounce', 'type'].includes(v.kit)) return false // a phrase kit needs a phrase
  if (v.kit === 'boxword' && v.group === 'word') return false
  return true
}
/** Every structurally distinct KI variant, before the perceptual check. */
export const kiVariantsAll = () => [...distinctPool(KI_AXES, { seed: 0xb0b, cap: 2400, valid: kiValid, prefix: 'B' }), ...edelVariantsAll()]
/** Picking weight of the edel look against one generated variant (owner 2026-11-29: "THE look they like"). */
export const EDEL_WEIGHT = 5
let kiPoolCache = null
export function kiVariants() {
  if (kiPoolCache) return kiPoolCache
  const all = kiVariantsAll()
  const ok = POOL.B ? new Set(POOL.B) : null
  kiPoolCache = (ok ? all.filter((v) => ok.has(v.id)) : all).filter((v) => !hasBackgroundKI(v))
  return kiPoolCache
}
export const kiVariantById = (id) => kiVariants().find((v) => v.id === id) ?? null
/** Treatments and kits that put a background behind text: never in the pool (owner 2026-11-29). */
export const KI_BACKGROUND = { treat: new Set(['shadowbox', 'band', 'blackbox']), kit: new Set(['boxword']) }
export const hasBackgroundKI = (v) => KI_BACKGROUND.treat.has(v.treat) || KI_BACKGROUND.kit.has(v.kit) || v.title === 'hook' // the bokeh title card is a background too

// ---------- fonts ----------------------------------------------------------------------------------------------------

/** The three caption fonts (ki-story/material/fonts): file, ASS name, bold flag, base size, capitals, letter spacing. */
export const CAP_FONTS = {
  poppins: { file: 'Poppins-Bold.ttf', name: 'Poppins', bold: -1, size: 46, upper: false, spacing: 0 },
  barlow: { file: 'BarlowCondensed-Bold.ttf', name: 'Barlow Condensed', bold: -1, size: 58, upper: true, spacing: 1 },
  anton: { file: 'Anton-Regular.ttf', name: 'Anton', bold: 0, size: 54, upper: false, spacing: 1 },
}
/**
 * Type size per kit as the em in pixels at 1080 wide (the reference's captions: Poppins Bold at ~44 px em, twice the
 * old 26 px; raised 1.25x on review, they read small on a phone), and per font a factor so the condensed faces read
 * as big as Poppins.
 */
export const KIT_EM = { karaoke: 52, pop: 62, swap: 58, boxword: 58, single: 75, bounce: 60, rise: 58, type: 54, static: 56, edel: 73 } // edel 1.4x after the lead's review: it read tiny on a phone // x 1.25 after review 2026-11-29: phone size
export const FONT_EM = { poppins: 1, barlow: 1.18, anton: 1.04 }
/** Largest scale a word reaches while animating (layout keeps that inside the zone). */
export const KIT_POP = { karaoke: 1, pop: 1.14, swap: 1.08, boxword: 1, single: 1.25, bounce: 1, rise: 1, type: 1, static: 1 }
export const KIT_WORDS = { karaoke: 5, pop: 4, swap: 4, boxword: 3, single: 1, bounce: 3, rise: 4, type: 5, static: 4 }
/** Words per phrase of a variant's grouping axis (overrides the kit's own). */
export const GROUP_WORDS = { word: 1, short: 3, phrase: 5 }
/** Lines a phrase may take before its type shrinks (the bigger type wraps more, the size stays). */
export const MAX_LINES = 3
/** Box around a word: padding as a share of the ASS font size. */
export const BOX_PAD = { x: 0.16, y: 0.06 }

function ttfMetrics(file) {
  const b = readFileSync(file)
  const n = b.readUInt16BE(4)
  const t = {}
  for (let i = 0; i < n; i++) {
    const o = 12 + i * 16
    t[b.toString('latin1', o, o + 4)] = b.readUInt32BE(o + 8)
  }
  const os2 = t['OS/2']
  const version = b.readUInt16BE(os2)
  return {
    upem: b.readUInt16BE(t.head + 18),
    winAscent: b.readUInt16BE(os2 + 74),
    winDescent: b.readUInt16BE(os2 + 76),
    capHeight: version >= 2 ? b.readInt16BE(os2 + 88) : 0,
  }
}

const measurers = new Map()
/**
 * Width (ASS pixels at PlayRes 1080) of a text in one caption font at one ASS size, from the real font: libass sizes
 * a font so that winAscent + winDescent equal the ASS size (render check 2026-11-29: canvas prediction within 1 %).
 * Also the vertical metrics for the boxes.
 */
/** Full name (name id 4) of a TTF: what libass matches a Fontname against. */
export function ttfFullName(file) {
  const b = readFileSync(file)
  const n = b.readUInt16BE(4)
  let name = 0
  for (let i = 0; i < n; i++) if (b.toString('latin1', 12 + i * 16, 16 + i * 16) === 'name') name = b.readUInt32BE(20 + i * 16)
  const count = b.readUInt16BE(name + 2)
  const strings = name + b.readUInt16BE(name + 4)
  let best = null
  for (let i = 0; i < count; i++) {
    const r = name + 6 + i * 12
    const [pid, , , nid, len, off] = [0, 2, 4, 6, 8, 10].map((o) => b.readUInt16BE(r + o))
    if (nid !== 4) continue
    const raw = b.subarray(strings + off, strings + off + len)
    const txt = pid === 3 || pid === 0 ? Buffer.from(raw).swap16().toString('utf16le') : raw.toString('latin1')
    if (!best || pid === 3) best = txt
  }
  return best
}

/** The TEXT_FONTS faces as caption fonts: tv-<id>.ttf in the fonts folder (kirender ensureVariantFonts writes them). */
for (const [id, t] of Object.entries(TEXT_FONTS)) CAP_FONTS[`tv-${id}`] = { file: `tv-${id}.ttf`, name: null, bold: 0, size: 46, upper: !!t.caps, spacing: 0, kind: t.kind }
for (const id of Object.keys(EDEL_FONTS)) CAP_FONTS[`te-${id}`] = { file: `te-${id}.ttf`, name: null, bold: 0, size: 46, upper: false, spacing: 0, kind: 'sans' }
/** The caption-font key of a variant's face (Anton is the same file as the base Anton). */
export const capFontKey = (font) => (font === 'anton' || CAP_FONTS[font]?.file?.startsWith('Anton') ? 'anton' : TEXT_FONTS[font] ? `tv-${font}` : font)
{
  for (const [id, t] of Object.entries(TEXT_FONTS)) FONT_EM[`tv-${id}`] = { sans: 1, geo: 0.96, condensed: 1.2, heavy: 0.92, serif: 1.04 }[t.kind] ?? 1
}

export function fontMeasurer(fontsDir) {
  if (measurers.has(fontsDir)) return measurers.get(fontsDir)
  const { createCanvas, GlobalFonts } = require('@napi-rs/canvas')
  const ctx = createCanvas(8, 8).getContext('2d')
  const info = {}
  for (const [key, f] of Object.entries(CAP_FONTS)) {
    const file = path.join(fontsDir, f.file)
    if (!existsSync(file)) continue // a variant face that this render does not use
    if (!f.name) f.name = ttfFullName(file)
    const m = ttfMetrics(file)
    const alias = `KICap ${key}`
    GlobalFonts.registerFromPath(file, alias)
    info[key] = { ...m, alias, cell: m.winAscent + m.winDescent }
  }
  const api = {
    has: (key) => !!info[key],
    width(key, text, size) {
      const m = info[key]
      ctx.font = `${(size * m.upem) / m.cell}px "${m.alias}"`
      return ctx.measureText(text).width + CAP_FONTS[key].spacing * [...text].length
    },
    /** The ASS font size that gives an em of `em` pixels. */
    assSize(key, em) {
      const m = info[key]
      return Math.round((em * m.cell) / m.upem)
    },
    /** Line box of a size: baseline below the top of the line box, cap height, em (all ASS pixels). */
    vertical(key, size) {
      const m = info[key]
      const em = (size * m.upem) / m.cell
      return { baseline: (size * m.winAscent) / m.cell, cap: ((m.capHeight || m.upem * 0.7) * size) / m.cell, em }
    },
  }
  measurers.set(fontsDir, api)
  return api
}

// ---------- words -------------------------------------------------------------------------------------------------

const STOP = new Set(
  'der die das den dem des ein eine einen einem einer eines und oder aber doch denn ich du er sie es wir ihr ihm ihn ihnen mir mich dir dich uns euch sich sein seine seinem seinen seiner mein meine dein deine zu zum zur im in an am auf aus bei mit von vom für über unter nach vor ist sind war waren hat haben hatte wird werden wie was wer wo wenn dass als auch nicht nur noch schon so mal ja nein bis um ob man kein keine einen sehr dann jetzt hier da weil heute genau'.split(
    ' ',
  ),
)
const bare = (w) => String(w).replace(/^[„"'‚(]+|[„“"'‘’.,!?:;)]+$/g, '')
const endsSentence = (w) => /[.?!“]$/.test(w) && !ABBR.test(w)

/**
 * Emphasis per word: 2 = a number, an amount or a known keyword (High-Ticket, „START“ …), 1 = a strong word (a noun
 * inside a sentence, a long word), 0 = none. At most one per phrase (two in a long karaoke phrase), and the first one
 * lands in the first second: when nothing strong starts before 1.0 s, the best plain word there is taken.
 */
export function wordScore(words, i) {
  const w = words[i].w
  const b = bare(w)
  if (!b) return { score: 0, level: 0 }
  if (isKeyword(w) || /^„.+“$/.test(w)) return { score: 10, level: 2 }
  if (/\d/.test(b)) return { score: 9, level: 2 }
  if (STOP.has(b.toLowerCase())) return { score: 0, level: 0 }
  const first = i === 0 || endsSentence(words[i - 1].w)
  if (/^\p{Lu}/u.test(b) && !first && b.length >= 4) return { score: 5 + Math.min(3, b.length / 4), level: 1 }
  if (b.length >= 8) return { score: 3 + b.length / 10, level: 1 }
  return { score: b.length >= 4 ? 1 : 0.5, level: 1 }
}

export function pickEmphasis(words, phrases, rule = 'key') {
  const level = new Array(words.length).fill(0)
  for (const [pi, p] of phrases.entries()) {
    const idx = []
    for (let i = p.from; i <= p.to; i++) idx.push(i)
    const scored = idx.map((i) => ({ i, ...wordScore(words, i) })).sort((a, b) => b.score - a.score)
    // the first phrase always, a phrase of 3+ words with any real word (catchier: colour in almost every phrase)
    let min = pi === 0 ? 0.5 : p.to - p.from >= 2 ? 1 : 3
    if (rule === 'dense' && pi > 0) min = 0.5 // every phrase carries a colour
    if (rule === 'numbers' && pi > 0) min = 8 // only numbers, amounts and the known keywords
    const take = scored.filter((x) => x.score >= min).slice(0, p.to - p.from + 1 >= 5 && scored[1]?.score >= 8 ? 2 : 1)
    for (const x of take) level[x.i] = Math.max(1, x.level)
  }
  // the first second: an emphasis must start before 1.0 s (or on the first word when the voice starts later)
  const t0 = Math.max(1.0, (words[0]?.s ?? 0) + 0.05)
  if (!level.some((l, i) => l && words[i].s <= t0)) {
    const early = words.map((w, i) => ({ i, ...wordScore(words, i) })).filter((x) => words[x.i].s <= t0 && x.score > 0)
    const best = early.sort((a, b) => b.score - a.score)[0] ?? { i: 0, level: 1 }
    level[best.i] = Math.max(1, best.level)
  }
  return level
}

/** What is shown for a word: the display fixes, capitals for the capital fonts; the single kit drops . and , */
export function shownWord(w, { upper, single }) {
  let t = single ? (w.endsWith('?') || ABBR.test(w) ? w : w.replace(/[.,]+$/, '')) : w
  const base = bare(t)
  if (DISPLAY[base]) t = t.replace(base, DISPLAY[base])
  if (upper) t = t.toLocaleUpperCase('de-DE')
  return t.replace(/[{}\\]/g, '')
}

/**
 * Words into phrases: a new phrase after a sentence end, after a comma once it has 2+ words, before a pause over
 * 0.5 s, on a cut (cutStarts: cut start times, so a new clip brings a new caption), and at the kit's word limit.
 */
export function makePhrases(words, kit, cutStarts = [], maxWords = null) {
  const max = maxWords ?? KIT_WORDS[kit] ?? 4
  const cuts = [...cutStarts].sort((a, b) => a - b)
  const out = []
  let from = 0
  for (let i = 0; i < words.length; i++) {
    const n = i - from + 1
    const next = words[i + 1]
    const last = !next
    const cutBetween = next && cuts.some((c) => c > words[i].s + 0.05 && c <= next.s + 0.02)
    // the limit leaves no single word behind before a sentence end ("Er ist 18 Jahre | alt.")
    const full = n >= max && !(max > 1 && n === max && next && endsSentence(next.w) && words.length > i + 1)
    const brk = last || full || n > max || endsSentence(words[i].w) || (/,$/.test(words[i].w) && n >= 2) || next.s - (words[i].e ?? words[i].s) > 0.5 || cutBetween
    if (brk) {
      out.push({ from, to: i })
      from = i + 1
    }
  }
  return out
}

// ---------- layout ------------------------------------------------------------------------------------------------

/**
 * Positions of a phrase's words: centred lines of at most `maxW` px (the widest moment of the pop included), at most
 * two lines, the block centred on y; a phrase that does not fit two lines shrinks. Returns { size, lines, words }.
 */
export function layoutPhrase(texts, { font, kit, size, measure, y, maxW = CAP_MAX_W }) {
  const pop = KIT_POP[kit] ?? 1
  const boxed = kit === 'karaoke' || kit === 'boxword' || kit === 'single'
  let s = size
  for (let k = 0; k < 40; k++) {
    const pad = boxed ? 2 * BOX_PAD.x * s : 0
    const limit = maxW / pop - pad
    const sp = measure.width(font, ' ', s)
    // a word wider than the line on its own shrinks alone; the rest of the phrase keeps the full size
    const raw = texts.map((t) => measure.width(font, t, s))
    const own = raw.map((w) => (w > limit ? limit / w : 1))
    const ws = raw.map((w, i) => w * own[i])
    const lines = []
    let cur = []
    let curW = 0
    ws.forEach((w, i) => {
      const add = cur.length ? sp + w : w
      if (cur.length && curW + add > limit) {
        lines.push({ idx: cur, w: curW })
        cur = [i]
        curW = w
      } else {
        cur.push(i)
        curW += add
      }
    })
    if (cur.length) lines.push({ idx: cur, w: curW })
    // two lines of similar length read better than a long one and a single word under it
    if (lines.length === 2 && lines[1].idx.length === 1 && lines[0].idx.length >= 3) {
      const moved = lines[0].idx.pop()
      lines[1].idx.unshift(moved)
      lines[0].w = lines[0].idx.reduce((a, i, j) => a + ws[i] + (j ? sp : 0), 0)
      lines[1].w = lines[1].idx.reduce((a, i, j) => a + ws[i] + (j ? sp : 0), 0)
    }
    const fits = lines.length <= MAX_LINES && lines.every((l) => l.w <= limit + 0.5)
    if (fits || s <= size * 0.2) {
      const pitch = measure.vertical(font, s).em * 1.3 // line pitch 1.3 em (the reference); the ASS size is the whole cell
      const placed = []
      lines.forEach((l, li) => {
        const ly = y + (li - (lines.length - 1) / 2) * pitch
        let x = CAP_X - l.w / 2
        for (const i of l.idx) {
          placed[i] = { x: x + ws[i] / 2, y: ly, w: ws[i], ws: own[i] }
          x += ws[i] + sp
        }
      })
      return { size: s, lines: lines.length, words: placed, pitch }
    }
    s *= 0.94
  }
  throw new Error('layoutPhrase: no fit')
}

// ---------- ASS -----------------------------------------------------------------------------------------------------

const styleLine = (name, f, size, { outline, shadow }) =>
  `Style: ${name},${f.name},${Math.round(size)},&H00FFFFFF,&H00FFFFFF,&H00000000,&H70000000,${f.bold},0,0,0,100,100,${f.spacing},0,1,${outline},${shadow},5,0,0,0,1`

/** A rounded box (ASS drawing) w x h, centred by \an5 on its \pos. */
function boxDrawing(w, h, r) {
  const W = Math.round(w)
  const H = Math.round(h)
  const R = Math.round(Math.min(r, H / 2))
  return `m ${R} 0 l ${W - R} 0 b ${W} 0 ${W} 0 ${W} ${R} l ${W} ${H - R} b ${W} ${H} ${W} ${H} ${W - R} ${H} l ${R} ${H} b 0 ${H} 0 ${H} 0 ${H - R} l 0 ${R} b 0 0 0 0 ${R} 0`
}

/**
 * The caption file in a kit. words: [{w, s, e}]; colours(t): the cut colours at time t ({hi, hi2, tint});
 * look: { kit, palette, font } (font = poppins | barlow | anton); cutStarts: where the cuts begin; years: [[t0, t1]].
 * Returns { text, events, phrases, emphasis } (events: what the tests check: every word's box at its biggest).
 */
export function buildKitAss({ words, dur, look, layout, years = [], colours, cutStarts = [], fontsDir }) {
  const kit = ALL_KITS.includes(look.kit) ? look.kit : 'karaoke'
  const measure = fontMeasurer(fontsDir)
  if (kit === 'edel') return buildEdelAss({ words, dur, look, layout, years, colours, cutStarts, measure })
  const want = capFontKey(look.font)
  const fontKey = CAP_FONTS[want] && measure.has(want) ? want : 'poppins'
  const f = CAP_FONTS[fontKey]
  const single = kit === 'single'
  const size = measure.assSize(fontKey, (KIT_EM[kit] ?? 44) * (FONT_EM[fontKey] ?? 1))
  const colourAt = colours ?? (() => cutColours(null, look.palette))
  // a variant's position band moves the whole caption block (always inside SAFE, see insideZone)
  const y = (single ? CAP_Y_SPECIAL : CAP_Y) + ({ high: -80, mid: 0, low: 70 }[look.band] ?? 0)
  const upperAll = f.upper || single || look.case === 'upper'
  const track = Number(look.track ?? 0)
  const fsp = track ? `\fsp${track}` : ''
  // the variant's letter spacing widens every word: the layout measures it too
  const measureT = track ? { ...measure, width: (key, t, px) => measure.width(key, t, px) + track * [...t].length } : measure
  const heavy = look.treat === 'heavy' ? 1.5 : 1
  const minimal = look.treat === 'minimal'
  const onBox = 'ACCENT' // a word that used to sit on a box: drawn in its accent colour with the normal edge
  const outline = Math.max(2, Math.round(size * 0.055 * 10) / 10)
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
    styleLine('S', f, size, { outline, shadow: 1.5 }),
    styleLine('B', f, size, { outline: 0, shadow: 0 }),
    YEAR_STYLE,
    '',
    '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
  ]
  const phrases = makePhrases(words, kit, cutStarts, single ? 1 : GROUP_WORDS[look.group] ?? null)
  // emphasis is chosen on karaoke-sized phrases in every kit: the same density whether words come alone or in groups
  const emphasis = pickEmphasis(words, makePhrases(words, 'karaoke', cutStarts), look.emph ?? 'key')
  const texts = words.map((x) => shownWord(x.w, { upper: upperAll, single }))
  const events = []
  const plates = []
  const dlg = (layer, s, e, style, body) => `Dialogue: ${layer},${assTime(s)},${assTime(e)},${style},,0,0,0,,${body}`
  const out = []

  phrases.forEach((p, pi) => {
    const ws = words.slice(p.from, p.to + 1)
    const next = phrases[pi + 1] ? words[phrases[pi + 1].from].s : dur - 0.05
    const lastW = words[p.to]
    let pe = next
    if (endsSentence(lastW.w)) pe = Math.min(next, Math.max(lastW.e ?? lastW.s, lastW.s + 0.3) + 0.5)
    if (pi === phrases.length - 1) pe = dur - 0.05
    const ps = ws[0].s
    if (pe - ps < 0.08) pe = ps + 0.08
    const c0 = colourAt(ps)
    // minimal: the one accent is the reference's red (>= 4.5:1 against black, the backstop outline on bright cuts)
    const c = minimal ? { ...c0, hi: '#F84824', hi2: '#F84824' } : c0
    // STYLE-SPEC C03: black box + white text (blackbox), white box + black text (the hook)
    const boxFill = (lvl) => (lvl === 2 ? c.hi2 : c.hi)
    // hook: the first phrase is the title, 1.25x bigger
    const L = layoutPhrase(texts.slice(p.from, p.to + 1), { font: fontKey, kit, size: look.treat === 'hook' && pi === 0 ? Math.round(size * 1.25) : size, measure: measureT, y })
    const sz = L.size
    const sc = Math.round((sz / size) * 100) // shrink of a long phrase, as \fscx/\fscy
    const v = measure.vertical(fontKey, sz)
    // the box hugs caps and descenders: from a bit above the cap line to a bit under the baseline
    const boxTop = v.baseline - v.cap - BOX_PAD.y * sz - sz * 0.04
    const boxBottom = v.baseline + v.em * (upperAll ? 0.1 : 0.26) + BOX_PAD.y * sz
    const boxH = boxBottom - boxTop
    const boxDy = (boxTop + boxBottom) / 2 - sz / 2 // box centre relative to the line centre
    const at = (k) => L.words[k - p.from]
    const colOf = (k, onBox = false) => (onBox ? BOX_TEXT : emphasis[k] === 2 ? c.hi2 : emphasis[k] ? c.hi : '#FFFFFF')
    const back0 = c.back ?? backstopFor(null)
    // the shadow-box treatment: a soft dark plate behind every phrase (at least 55 %), the backstop may raise it
    const back = back0 // no plates, no bands (owner 2026-11-29)
    // minimal and band: no outline while the cut is dark enough (the backstop brings it back on bright cuts)
    const noEdge = (minimal || look.treat === 'band') && back.bord === 1
    const edge = noEdge ? `\\bord0\\shad${Math.round(size * SHAD * 1.6 * 10) / 10}\\4a&H50&\\blur1` : `\\bord${Math.round(size * BORD * back.bord * heavy * 10) / 10}\\shad${Math.round(size * SHAD * back.shadow * 10) / 10}${back.plate ? '\\4a&H20&' : ''}`
    const scOf = (k) => Math.round(sc * (at(k).ws ?? 1))
    const word = (layer, s, e, k, colour0, extra0 = '') => {
      const accentNow = colour0 === 'ACCENT'
      const colour = accentNow ? boxFill(emphasis[k] || 1) : colour0
      const extra = accentNow ? extra0.replace('\\bord0\\shad0', '') : extra0
      out.push(dlg(layer, s, e, 'S', `{\\an5\\pos(${Math.round(at(k).x)},${Math.round(at(k).y)})\\fscx${scOf(k)}\\fscy${scOf(k)}${edge}${fsp}\\1c${assColour(colour)}${extra}}${texts[k]}`))
    }
    // per-word kits: the plate comes once the last word has landed (never an empty plate before the words)
    const plateFrom = ['pop', 'bounce', 'rise', 'type'].includes(kit) ? Math.min(pe - 0.05, words[p.to].s) : ps
    if (back.plate) {
      // a soft dark plate behind the whole phrase: white reaches 4.5:1 even over the brightest part of this cut
      const xs = L.words.map((w) => [w.x - w.w / 2, w.x + w.w / 2])
      const padX = sz * 0.3
      const x0 = Math.max(CAP_X - CAP_MAX_W / 2, Math.min(...xs.map((v) => v[0])) - padX)
      const x1 = Math.min(SAFE.right, Math.max(...xs.map((v) => v[1])) + padX)
      const ys = L.words.map((w) => w.y)
      const top = Math.min(...ys) - L.pitch * 0.62
      const bottom = Math.max(...ys) + L.pitch * 0.62
      const alpha = Math.round((1 - back.plate) * 255).toString(16).padStart(2, '0').toUpperCase()
      out.push(dlg(0, plateFrom, pe, 'B', `{\\an5\\pos(${Math.round((x0 + x1) / 2)},${Math.round((top + bottom) / 2)})\\bord0\\shad0\\blur6\\1c&H000000&\\1a&H${alpha}&\\p1}${boxDrawing(x1 - x0, bottom - top, sz * 0.35)}{\\p0}`))
      plates.push({ s: plateFrom, e: pe, x0, x1, top, bottom, alpha: back.plate })
    }
    // owner 2026-11-29: never a background behind text. A boxed accent becomes the accent colour on the word itself.
    const box = () => {}
    const boxDisabled = (layer, s, e, k, colour, extra = '') => {
      const a = at(k)
      out.push(dlg(layer, s, e, 'B', `{\\an5\\pos(${Math.round(a.x)},${Math.round(a.y + boxDy)})\\bord0\\shad0\\1c${assColour(colour)}${extra}\\p1}${boxDrawing(a.w + 2 * BOX_PAD.x * sz, boxH, sz * 0.18)}{\\p0}`))
    }
    const startOf = (k) => words[k].s
    const endOf = (k) => (k < p.to ? words[k + 1].s : pe)
    for (let k = p.from; k <= p.to; k++) {
      const a = at(k)
      const boxed = (kit === 'karaoke' && emphasis[k]) || kit === 'boxword' || (single && emphasis[k])
      const grow = KIT_POP[kit] ?? 1
      events.push({ s: ['pop', 'bounce', 'rise', 'type'].includes(kit) || single ? startOf(k) : ps, e: pe, text: texts[k], x: a.x, y: a.y, w: (a.w + (boxed ? 2 * BOX_PAD.x * sz : 0)) * grow, h: (boxed ? boxH : sz) * grow, scale: grow, box: !!boxed, emphasis: emphasis[k], colour: colOf(k), em: v.em * (a.ws ?? 1), back: c.back ?? backstopFor(null) })
    }
    if (kit === 'karaoke') {
      for (let k = p.from; k <= p.to; k++) {
        if (emphasis[k]) {
          const bc = boxFill(emphasis[k])
          box(1, ps, pe, k, bc, '')
          word(2, ps, pe, k, onBox, '\\bord0\\shad0')
        } else {
          if (startOf(k) > ps + 0.01) word(2, ps, startOf(k), k, c.tint, '')
          word(2, Math.max(ps, startOf(k)), pe, k, '#FFFFFF', '')
        }
      }
    } else if (kit === 'pop') {
      // each word pops in when it is spoken: 55 % -> 114 % -> its size (key words stay 8 % bigger)
      for (let k = p.from; k <= p.to; k++) {
        const from = Math.round(sc * 0.55)
        const peak = Math.round(sc * KIT_POP.pop)
        const rest = Math.round(sc * (emphasis[k] ? 1.08 : 1))
        word(2, startOf(k), pe, k, colOf(k), `\\fscx${from}\\fscy${from}\\t(0,70,\\fscx${peak}\\fscy${peak})\\t(70,150,\\fscx${rest}\\fscy${rest})`)
      }
    } else if (kit === 'swap') {
      for (let k = p.from; k <= p.to; k++) {
        const s = startOf(k)
        const e = endOf(k)
        const done = emphasis[k] ? colOf(k) : '#FFFFFF'
        if (s > ps + 0.01) word(2, ps, s, k, '#FFFFFF', '')
        const big = Math.round(sc * KIT_POP.swap)
        word(2, s, e, k, emphasis[k] ? colOf(k) : c.hi, `\\fscx${big}\\fscy${big}\\t(0,90,\\fscx${sc}\\fscy${sc})`)
        if (e < pe - 0.01) word(2, e, pe, k, done)
      }
    } else if (kit === 'boxword') {
      for (let k = p.from; k <= p.to; k++) {
        const s = startOf(k)
        const e = endOf(k)
        const plain = emphasis[k] ? colOf(k) : '#FFFFFF'
        if (s > ps + 0.01) word(2, ps, s, k, plain, '')
        box(1, s, e, k, boxFill(emphasis[k]))
        word(2, s, e, k, onBox, '\\bord0\\shad0')
        if (e < pe - 0.01) word(2, e, pe, k, plain)
      }
    } else if (kit === 'bounce' || kit === 'rise' || kit === 'type') {
      // bounce drops each word in from above, rise slides it up from below, type just sets it when it is spoken
      for (let k = p.from; k <= p.to; k++) {
        const a = at(k)
        const dy = kit === 'bounce' ? -Math.round(sz * 0.45) : kit === 'rise' ? Math.round(sz * 0.4) : 0
        const mv = dy ? `\\move(${Math.round(a.x)},${Math.round(a.y) + dy},${Math.round(a.x)},${Math.round(a.y)},0,${kit === 'bounce' ? 110 : 140})` : ''
        out.push(dlg(2, startOf(k), pe, 'S', `{\\an5${mv || `\\pos(${Math.round(a.x)},${Math.round(a.y)})`}\\fscx${scOf(k)}\\fscy${scOf(k)}${edge}${fsp}${minimal ? '\\blur6\\t(0,220,\\blur0)' : ''}\\1c${assColour(colOf(k))}}${texts[k]}`))
      }
    } else if (kit === 'static') {
      // the whole phrase at once, only the accents in colour
      for (let k = p.from; k <= p.to; k++) word(2, ps, pe, k, colOf(k))
    } else {
      // single: one word, 125 -> 100 %, key words boxed in the highlight colour, numbers in the second colour
      const k = p.from
      const fit = sc
      const pop = Math.round(fit * KIT_POP.single)
      const anim = `\\fscx${pop}\\fscy${pop}\\t(0,120,\\fscx${fit}\\fscy${fit})`
      if (emphasis[k]) {
        const bc = boxFill(emphasis[k])
        const a = at(k)
        if (false) out.push(dlg(1, ps, pe, 'B', `{\\an5\\pos(${Math.round(a.x)},${Math.round(a.y + boxDy)})\\bord0\\shad0\\1c${assColour(bc)}${anim}\\p1}${boxDrawing(a.w + 2 * BOX_PAD.x * sz, boxH, sz * 0.18)}{\\p0}`))
        word(2, ps, pe, k, onBox, `\\bord0\\shad0${anim}`)
      } else word(2, ps, pe, k, '#FFFFFF', anim)
    }
  })
  const yy = layout === 'sq' ? SQ.top + 28 : 250
  for (const [a, b] of years) out.push(dlg(3, a, b, 'Y', `{\\pos(70,${yy})\\fad(200,200)}2024`))
  return { text: [...lines, ...out].join('\n') + '\n', events, plates, phrases, emphasis, y, yearY: yy, size, kit }
}

/** The edel look (lib/kiedel.mjs) as a caption file: its faces as styles S (sans), I (italic serif), X (script), T (title). */
function buildEdelAss({ words, dur, look, layout, years, colours, cutStarts, measure }) {
  const keyOf = (id) => (measure.has(`te-${id}`) ? `te-${id}` : 'poppins')
  const keys = { sans: keyOf(look.sans), serif: keyOf(look.serif), script: keyOf('script'), title: measure.has('tv-pop9') ? 'tv-pop9' : 'poppins' }
  const size = measure.assSize(keys.sans, KIT_EM.edel)
  const st = (name, key, px) => `Style: ${name},${CAP_FONTS[key].name},${Math.round(px)},&H00FFFFFF,&H00FFFFFF,&H00000000,&H70000000,0,0,0,0,100,100,0,0,1,0,2,5,0,0,0,1`
  const em = measure.vertical(keys.sans, size).em
  // phrases of up to 7 words, set as two balanced lines like the reference ("Du könnt diese / eine Person sein.")
  const phrases = makePhrases(words, 'karaoke', cutStarts, 7)
  const emphasis = pickEmphasis(words, phrases, 'key')
  const texts = words.map((x) => shownWord(x.w, { upper: false, single: false }))
  const colourAt = colours ?? (() => cutColours(null, 'sunny'))
  const r = edelEvents({ words, phrases, emphasis, texts, dur, look, colourAt, backstopFor, measure, keys, size, CAP_X, maxW: CAP_MAX_W })
  const yy = layout === 'sq' ? SQ.top + 28 : 250
  const head = ['[Script Info]', 'ScriptType: v4.00+', 'PlayResX: 1080', 'PlayResY: 1920', 'WrapStyle: 2', 'ScaledBorderAndShadow: yes', '', '[V4+ Styles]',
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
    st('S', keys.sans, size), st('I', keys.serif, measure.assSize(keys.serif, em * look.ascale)), st('X', keys.script, measure.assSize(keys.script, em * 2.6)), st('T', keys.title, measure.assSize(keys.title, 92)), st('B', keys.sans, size), YEAR_STYLE, '', '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text']
  const yl = years.map(([a, b]) => `Dialogue: 3,${assTime(a)},${assTime(b)},Y,,0,0,0,,{\\pos(70,${yy})\\fad(200,200)}2024`)
  return { text: [...head, ...r.lines, ...yl].join('\n') + '\n', events: r.events, plates: [], phrases, emphasis, y: CAP_Y, yearY: yy, size, kit: 'edel' }
}

/** Every word's biggest moment inside the caption zone (x 180-900 around CAP_X, SAFE top/bottom). */
export function insideZone(ev) {
  const x0 = ev.x - ev.w / 2
  const x1 = ev.x + ev.w / 2
  return x0 >= CAP_X - CAP_MAX_W / 2 - 1 && x1 <= SAFE.right + 1 && ev.y - ev.h / 2 >= SAFE.top && ev.y + ev.h / 2 <= SAFE.bottom
}
