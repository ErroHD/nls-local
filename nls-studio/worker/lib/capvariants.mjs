// Family C: the general captions (Just Cut, Storytelling, Viral) as generated variants (shared/textvariants.js).
// Every axis maps onto a look property the caption scene (worker/motion/scenes/cinema.js) already draws, so a variant
// is a real, renderable look, not a recolour:
//   layout   slide (Erik's K1 stack) | snap | karaoke | box (key word on a box) |
//            serif (key word in italic serif) | punch (one or two words at a time)
//   font     Inter | Montserrat | Montserrat Italic | Anton | Unbounded | Fredoka (the faces the scene loads)
//   case     as spoken | capitals (never lower case)
//   anim     cut | riseblur | rise | drop | zoom | flip | stretch | wipe | type | blur (karaoke lights words instead)
//   treat    plain | clean shadow | scrim | strong scrim | side bar | key glow | minimal (owner ref 2026-11-29: clean
//            white, one red word) | cinema (owner ref: mid weight with a dark scrim on bright shots)
//   band     where the block sits (share of the caption band), weight 700 / 800 / 900, scale of the key word
//            (1 / 1.12 / 1.25, never smaller), alignment (centred / left at 12 % of the width)
//   keyInk   the key colour (colour axis: never counts as a different style)
// The storytelling rule (Erik's K1 layout only, user 2026-11-10) keeps storytelling on slide / box / serif.
import { capSystem } from './caption-fx.mjs'
import { loadEigene } from './eigene.mjs'
import { distinctPool, pickVariant, variantWeight } from '../../shared/textvariants.js'
import { POOL } from '../../shared/textvariants-pool.js'

const INKS = ['#FFD43B', '#BEF843', '#4FD8FF', '#FF5CA8', '#FF9A1F', '#B98CFF', '#FFE266', '#4ADE80']
export const C_AXES = {
  layout: ['slide', 'snap', 'karaoke', 'box', 'serif', 'punch'], // 'line' dropped 2026-11-29: too small on a phone
  font: ['inter', 'mont', 'montI', 'anton', 'unbounded', 'fredoka'],
  case: ['asis', 'upper'],
  anim: ['cut', 'riseblur', 'rise', 'drop', 'zoom', 'flip', 'stretch', 'wipe', 'type', 'blur'],
  treat: ['plain', 'clean', 'scrim', 'scrimStrong', 'bar', 'glow', 'minimal', 'cinema'],
  band: [0.7, 0.73, 0.76, 0.79], // owner 2026-11-30: never on his mouth; lower third, above TikTok's bottom bar
  weight: [700, 800, 900],
  scale: [1, 1.12, 1.25], // the key word (or the line) bigger, never smaller than the scene's own size
  align: ['center', 'left'], // left: the block starts at 12 % of the width (inside the safe area)
  keyInk: INKS,
}
/**
 * edel (owner's favourite, text-ref-1337): one calm line of white sentence-case sans with a soft shadow, the key word
 * in the italic serif in a warm accent, words blurring in one by one (STYLE-SPEC: 6-9 frames, blur ~7 px). Its own
 * pool (ids CE...): sans face and weight, accent size, reveal, band, line size, scrim on bright shots, alignment.
 */
export const CE_AXES = {
  font: ['inter', 'mont'],
  weight: [500, 600],
  serifScale: [1.1, 1.2, 1.35],
  anim: ['blur', 'riseblur', 'rise', 'type'],
  band: [0.7, 0.73, 0.76, 0.79], // owner 2026-11-30: never on his mouth; lower third, above TikTok's bottom bar
  lineSize: [0.072, 0.082], // the reel showed 0.046 / 0.052 tiny on a phone
  scrim: ['none', 'soft'],
  align: ['center', 'left'],
  keyInk: ['#E8892B', '#F0923F', '#E9B949', '#F07C6C', '#3FBFB0'],
}
/**
 * zick (Erik 2026-12-06, storytelling TikTok ZGd4yjsnH: "die Untertitel sind sehr gut"): two to four words in the
 * K1 zigzag in the middle of the picture: the words before the key word small and white on the left, the key word
 * in warm yellow (measured #FDD03A) only about 1.8x as big, the rest small on the right under it ("einfach die /
 * Schnauze / voll."). Bold geometric sans, sentence case, no box, no edge, only a soft dark shadow; the words come in
 * one after the other. Its own pool (ids CZ...).
 */
export const CZ_AXES = {
  font: ['mont', 'inter'],
  weight: [700, 800],
  keyScale: [1.75, 1.9],
  anim: ['type', 'riseblur', 'rise'],
  band: [0.7, 0.73, 0.76, 0.79],
  keyInk: ['#FDD03A', '#FFC928', '#FFD84A'],
}
export const ZICK_SIZE = 0.032 // small words 61 px at 1080x1920 (as edel), the key word ~1.8x (measured on the reference)
// storytelling keeps Erik's K1 layouts, and since 2026-11-29 the owner's favourite edel look as well, since
// 2026-12-06 the zick look
const STORY_LAYOUTS = new Set(['slide', 'box', 'serif', 'edel', 'zick'])
const valid = (v) => {
  if (v.font === 'anton' && v.case === 'asis') return false // Anton is set in capitals in every look
  if (v.layout === 'karaoke' && v.anim !== 'cut') return false // karaoke lights the words, it has no entrance
  if (v.font === 'unbounded' && STORY_LAYOUTS.has(v.layout)) return false // its small lines grow as big as the key word
  if (v.layout === 'serif' && v.treat === 'glow') return false // the thin serif key word blurs under a glow
  if (v.font === 'anton' && v.weight !== 700) return false // one weight only
  return true
}
/** Height of the caption centre in the frame. The band axis (0.70-0.79) keeps its values so the variant ids stay the
 *  same, but it lands at 0.58-0.65 (owner 2026-12-03, second time: "diese Red Zone beachten, dass du da keine Schriften
 *  machst"; at 0.73-0.79 the lines sat in TikTok's description area at the bottom). Still under his mouth. */
export const safeY = (band) => Math.round((0.58 + ((band - 0.7) / 0.09) * 0.07) * 1000) / 1000
/** Every structurally distinct caption variant, before the perceptual check. */
export const capVariantsAll = () => [...distinctPool(CZ_AXES, { seed: 0x21c4, cap: 400, colour: ['keyInk'], prefix: 'CZ' }).map((v) => ({ ...v, layout: 'zick' })), ...distinctPool(CE_AXES, { seed: 0xede1c, cap: 1200, colour: ['keyInk'], prefix: 'CE' }).map((v) => ({ ...v, layout: 'edel' })), ...distinctPool(C_AXES, { seed: 0xc0ffee, cap: 4200, colour: ['keyInk'], valid, prefix: 'C' })]
/** Picking weight of the edel look (owner 2026-11-29: "THE look they like") against one other variant. */
export const CE_WEIGHT = 25 // only ~45 edel captions pass the dHash check (one calm line varies little), so each weighs more
let cache = null
export function capVariants() {
  if (cache) return cache
  const all = capVariantsAll()
  const ok = POOL.C ? new Set(POOL.C) : null
  // the zick looks are new (2026-12-06) and not in the perceptual pool yet: they differ in size, weight and motion
  cache = (ok ? all.filter((v) => v.layout === 'zick' || ok.has(v.id)) : all).filter((v) => !hasBackgroundC(v))
  return cache
}
export const capVariantById = (id) => capVariants().find((v) => v.id === id) ?? null
/** The key word on a box: never in the pool (owner 2026-11-29: "niemals Hintergrund auf Schrift"). */
export const hasBackgroundC = (v) => v.layout === 'box'
export const isStoryVariant = (v) => STORY_LAYOUTS.has(v.layout)

const FLAT = { flat: true, contrast: true, align: 'center', x: 0.5, full: true, track: 0, gap: 0.26 }
const FACE = { inter: {}, mont: { font: 'mont', track: -0.01 }, montI: { font: 'montI', track: 0 }, anton: { font: 'anton', track: 0.01 }, unbounded: { font: 'unbounded', track: -0.01 }, fredoka: { font: 'fredoka', track: 0 } }

/**
 * The look object of a variant for applyCapLook (caption-fx.mjs) plus the caption system to run after it
 * (capSystem: stack / box / serif / punch). Sizes stay the scene's own defaults (the readable ones).
 */
export function capLookOf(v) {
  if (v.layout === 'zick') {
    const look = { name: v.id, system: 'zick', motion: 'cut', align: 'center', x: 0.5, full: true, ...FACE[v.font], weight: v.weight, upper: false, keyInk: v.keyInk, size: ZICK_SIZE, keySize: Math.round(ZICK_SIZE * v.keyScale * 1000) / 1000, y: safeY(v.band), clean: true, contrast: false, scrim: 'soft', anim: v.anim }
    return { look, system: 'stack' }
  }
  if (v.layout === 'edel') {
    // readable on any picture without a box (lead 2026-11-29): a big soft dark glow (scrim strong) and a thin dark edge
    const look = { name: v.id, system: 'edel', motion: 'cut', align: 'center', x: 0.5, full: true, track: -0.01, scrim: 'strong', contrast: true, ...FACE[v.font], weight: v.weight, upper: false, keyInk: v.keyInk, keySerif: true, serifScale: v.serifScale, clean: true, anim: v.anim }
    void v.scrim
    if (v.align === 'left') Object.assign(look, { align: 'left', x: 0.12 })
    return { look, system: 'stack' }
  }
  const look = { name: v.id, ...FACE[v.font], weight: v.font === 'anton' ? 400 : v.weight, upper: v.case === 'upper' || v.font === 'anton', keyInk: v.keyInk, y: safeY(v.band) }
  let system = 'stack'
  if (v.layout === 'slide') Object.assign(look, { system: 'slide', motion: 'slide' })
  else if (v.layout === 'snap') Object.assign(look, { system: 'snap', motion: 'cut' })
  else if (v.layout === 'karaoke') Object.assign(look, { system: 'karaoke', motion: 'cut', karaoke: true, size: 0.11, dim: 0.55, y: safeY(v.band) + 0.02 })
  else if (v.layout === 'line') Object.assign(look, { system: 'line', motion: 'cut', ...FLAT, flatSize: 0.034, y: safeY(v.band) + 0.03 })
  else {
    Object.assign(look, { system: 'slide', motion: 'slide' })
    system = v.layout // box / serif / punch
  }
  if (v.layout !== 'karaoke') look.anim = v.anim === 'cut' ? undefined : v.anim
  if (v.anim === 'cut' && look.motion === 'slide') look.motion = 'cut'
  if (v.treat === 'clean' || v.treat === 'minimal') look.clean = true
  if (v.treat === 'scrim') look.scrim = 'soft'
  if (v.treat === 'scrimStrong' || v.treat === 'cinema') look.scrim = 'strong'
  if (v.treat === 'bar') look.bar = v.keyInk
  if (v.treat === 'glow') look.keyGlow = true
  if (v.treat === 'minimal') look.keyInk = '#F84824' // the reference's accent red (STYLE-SPEC 1.1)
  if (v.treat === 'cinema') look.weight = 500
  if (v.scale !== 1) {
    if (v.layout === 'karaoke') look.size = Math.round(look.size * v.scale * 1000) / 1000
    else if (v.layout === 'line') look.flatSize = Math.round(look.flatSize * v.scale * 1000) / 1000
    else look.keySize = Math.round((v.layout === 'punch' ? 0.15 : 0.165) * v.scale * 1000) / 1000
  }
  if (v.align === 'left') Object.assign(look, { align: 'left', x: 0.12 })
  // every caption carries a thin dark edge and at least a soft dark glow: white words stay readable on a white wall
  look.contrast = true
  if (!look.scrim) look.scrim = 'soft'
  return { look, system }
}

/** Puts a variant on caption scenes: the look, then its system (one look for the whole video). */
/** edel captions (lead 2026-11-29): ~63 px sans at 1080 wide (0.0315 of the frame height), serif accent ~1.15x,
 *  4-7 words per caption on at most 2 balanced centred lines (<= 72 % of the width), centred at 62-68 % height. */
export const EDEL_EM = 0.033 // 63 px at 1080x1920: capital height >= 4 % of the width
const EDEL_CHARS = 26 // one line at that size stays inside 72 % of the width
const SMALL = /^(und|oder|aber|der|die|das|den|dem|ein|eine|ich|du|er|sie|es|wir|in|im|an|am|auf|zu|mit|von|für|ist|so|da|wie|was|nur|noch|nicht|dann|wenn|dass|auch|bei|aus|um|sich|hat)$/i
function edelCaps(caps, v, applyCapLook) {
  const { look } = capLookOf(v)
  const out = []
  const centre = safeY(v.band)
  const pitch = EDEL_EM * 1.32
  for (const c of applyCapLook(caps, look)) {
    const ws = c.words ?? []
    const len = (list) => list.reduce((n, w) => n + String(w[0]).length + 1, -1)
    // chunks of up to 7 words, each fitting 2 lines
    // balanced chunks (9 words -> 5 + 4, never a lonely 2-word tail), each fitting 2 lines
    let n = Math.max(1, Math.ceil(ws.length / 7), Math.ceil(len(ws) / (EDEL_CHARS * 2)))
    let chunks = []
    for (; n <= ws.length; n++) {
      chunks = Array.from({ length: n }, (_, i) => ws.slice(Math.round((i * ws.length) / n), Math.round(((i + 1) * ws.length) / n)))
      if (chunks.every((ch) => len(ch) <= EDEL_CHARS * 2)) break
    }
    chunks.forEach((ch, ci) => {
      const from = ws.indexOf(ch[0])
      const start = ci ? Math.max(c.start, ch[0][1] - 0.02) : c.start
      const end = ci < chunks.length - 1 ? Math.max(start + 0.2, chunks[ci + 1][0][1] - 0.02) : c.end
      let key = Number.isInteger(c.key) && c.key >= from && c.key < from + ch.length ? c.key - from : -1
      if (key < 0) {
        const cand = ch.map((w, i) => ({ i, l: String(w[0]).replace(/[^\p{L}\p{N}]/gu, '').length, small: SMALL.test(String(w[0]).replace(/[^\p{L}]/gu, '')) })).filter((x) => !x.small)
        key = cand.length ? cand.reduce((a, b) => (b.l >= a.l ? b : a)).i : ch.length - 1
      }
      // two balanced lines from 4 words, or when one line would be too long
      let rows = [ch.map((_, i) => i)]
      if (ch.length >= 4 || len(ch) > EDEL_CHARS) {
        let best = null
        for (let k = 1; k < ch.length; k++) {
          const m = Math.max(len(ch.slice(0, k)), len(ch.slice(k)))
          if (!best || m < best.m) best = { m, k }
        }
        rows = [ch.slice(0, best.k).map((_, i) => i), ch.slice(best.k).map((_, i) => i + best.k)]
      }
      const x = look.align === 'left' ? 0.12 : 0.5
      const lines = rows.map((r, li) => ({ w: r, size: EDEL_EM, align: look.align === 'left' ? 'left' : 'center', x, base: centre + (li - (rows.length - 1) / 2) * pitch + EDEL_EM * 0.36 }))
      const { flat, flatSize, ...rest } = c
      void flat
      void flatSize
      out.push({ ...rest, start: Math.round(start * 1000) / 1000, end: Math.round(end * 1000) / 1000, words: ch, key, lines, full: true, flat: undefined })
    })
  }
  return out
}

export function applyCapVariant(caps, v, applyCapLook) {
  if (v.layout === 'edel') return edelCaps(caps, v, applyCapLook)
  const { look, system } = capLookOf(v)
  const out = applyCapLook(caps, look)
  return system === 'stack' ? out : capSystem(out, system)
}

/** The variant for the next video; story: storytelling (K1 layouts only). */
export function pickCapVariant(seed, recent = [], { story = false } = {}) {
  const pool = [...capVariants(), ...loadEigene('C', C_AXES)].filter((v) => !hasBackgroundC(v) && (!story || isStoryVariant(v)))
  // zick weighs as much in all as edel (two favourite looks), the generated K1 variants share the rest
  const nE = pool.filter((v) => v.layout === 'edel').length
  const nZ = pool.filter((v) => v.layout === 'zick').length
  const zw = nZ ? (Math.max(1, nE) * CE_WEIGHT) / nZ : 1
  return pickVariant(pool, recent, seed, (v) => variantWeight('C')(v) * (v.layout === 'edel' ? CE_WEIGHT : v.layout === 'zick' ? zw : 1))
}
