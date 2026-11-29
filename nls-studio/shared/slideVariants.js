// Family A: slideshow text styles as generated variants (shared/textvariants.js). The five hand-made styles of
// slideStyles.js stay as they are; the pool adds 1000+ more from these axes:
//   font      14 static OFL faces (TikTok Sans 600/800/900, Libre Baskerville, Poppins 700/900, Barlow Condensed
//             700/900, Anton, Bebas Neue, Archivo Black, DM Serif Display, Playfair 700/900)
//   case      as typed | capitals (never lower case: "KI", "High-Ticket Sales" stay intact)
//   treat     outline | heavy outline | soft shadow | white box | dark pill | key word on a colour box |
//             underline bar | key word in colour | stacked (first line bigger)
//   emph      which word carries the accent: none | the key word (number, High-Ticket, longest) | first line | last word
//   size      1.0 | 1.06 | 1.12 | 1.18 x the base (never under the hand-made styles' size)
//   track     four letter spacings from tight to open
//   pitch     close | normal | airy line pitch
//   accent    the accent colour (colour axis: never counts as a different style)
// Placement stays the slideshow rule (headline on top for headline topics, else centred, off the face); text inside
// 10-90 % of the width; every accent >= 4.5:1 against the outline / pill / box text.
import { BOX, bgStats, contrast, hexLuminance, SLIDE_SAFE_X, treatmentFor } from './slideStyles.js'
import { distinctPool, FONT_SCALE, TEXT_FONTS } from './textvariants.js'
import { POOL } from './textvariants-pool.js'

export const A_AXES = {
  font: Object.keys(TEXT_FONTS),
  case: ['asis', 'upper'],
  // + the owner's four references of 2026-11-29: minimal (white, soft shadow, one red word), blackbox (key word on a
  // black box), band (a dark strip behind each line), hook (big first line, key word on a black box)
  // + the owner's favourites (2026-11-29, weighted highest in picking): edel (white clean sans, the key word in a warm
  // italic serif, text-ref-1337) and naviou (STYLE-SPEC: big tight grotesk, one red word / a #0E0F14 or #ECC86C word box)
  treat: ['outline', 'heavy', 'shadow', 'box', 'pill', 'keybox', 'underline', 'keyink', 'stacked', 'minimal', 'blackbox', 'band', 'hook', 'edel', 'naviou'],
  emph: ['none', 'key', 'first', 'last'],
  size: [1, 1.06, 1.12, 1.18],
  track: [-0.03, -0.015, 0, 0.025],
  pitch: [1.12, 1.22, 1.32],
  accent: ['#FFD60A', '#22D3EE', '#FF5FA2', '#A3E635', '#FF9F1C', '#C4A1FF', '#34F5C5', '#ECC86C'], // #ECC86C: the V4 highlight yellow
}
/** Base text size / width of a variant before its size step (the hand-made styles run 0.054-0.067). */
export const A_BASE = 0.058
const valid = (v) => {
  if (TEXT_FONTS[v.font].caps && v.case === 'asis') return false // Bebas has capitals only: "as typed" would look the same
  if (['keybox', 'underline', 'keyink', 'minimal', 'blackbox', 'hook', 'edel', 'naviou'].includes(v.treat) && v.emph === 'none') return false // those treatments ARE an accent
  if ((v.treat === 'edel' || v.treat === 'naviou') && !['sans', 'geo', 'heavy'].includes(TEXT_FONTS[v.font].kind)) return false // a clean sans only
  if (v.treat === 'edel' && v.case === 'upper') return false // sentence case, like the reference
  return true
}
/** Every structurally distinct variant, before the perceptual check (the library tool renders these). */
/** The owner's favourite families with an own, larger pool (ids AT...): edel, naviou, hook on the clean sans faces. */
export const A_TOP_AXES = { ...A_AXES, font: ['tiktok6', 'tiktok8', 'tiktok9', 'pop7', 'pop9', 'archivo'], treat: ['edel', 'naviou', 'hook'], emph: ['key', 'first', 'last'] }
export const slideVariantsAll = () => {
  const top = distinctPool(A_TOP_AXES, { seed: 0x70b, cap: 1200, colour: ['accent'], valid, prefix: 'AT' })
  // a generated variant that matches a top one in everything but the treatment would differ in one axis only: out
  const rest = ['font', 'case', 'emph', 'size', 'track', 'pitch']
  const taken = new Set(top.map((v) => rest.map((k) => v[k]).join('|')))
  const gen = distinctPool(A_AXES, { seed: 0xa11ce, cap: 2400, colour: ['accent'], valid: (v) => valid(v) && !TOP_TREATS.has(v.treat), prefix: 'A' }).filter((v) => !taken.has(rest.map((k) => v[k]).join('|')))
  return [...top, ...gen]
}
let cache = null
/** The pool: structurally distinct (>= 2 non-colour axes) and, when the library tool ran, perceptually distinct. */
export function slideVariants() {
  if (cache) return cache
  const all = slideVariantsAll()
  const ok = POOL.A ? new Set(POOL.A) : null
  cache = (ok ? all.filter((v) => ok.has(v.id)) : all).filter((v) => !hasBackgroundA(v))
  return cache
}
export const slideVariantById = (id) => slideVariants().find((v) => v.id === id) ?? null
/** Treatments that put a background behind text: never in the pool (owner 2026-11-29: "niemals Hintergrund auf Schrift"). */
export const A_BACKGROUND = new Set(['box', 'pill', 'keybox', 'blackbox', 'band'])
export const hasBackgroundA = (v) => A_BACKGROUND.has(v.treat)

/** Index of the accent word in the flat word list of the rows, -1 for none. */
export function accentWord(rows, emph) {
  const words = rows.flatMap((r, ri) => (r ? r.split(' ').map((w, wi) => ({ w, ri, wi })) : []))
  if (!words.length || emph === 'none') return -1
  if (emph === 'first') return words.findIndex((x) => x.ri === words[0].ri) // first word of the first line (the whole line is coloured below)
  if (emph === 'last') return words.length - 1
  const clean = (w) => w.replace(/[^\p{L}\p{N}-]/gu, '')
  const key = words.findIndex((x) => /\d/.test(x.w) || /high-ticket|start|ja\b/i.test(x.w))
  if (key >= 0) return key
  let best = 0
  words.forEach((x, i) => (clean(x.w).length > clean(words[best].w).length ? (best = i) : 0))
  return best
}

const font = (v, px) => `${TEXT_FONTS[v.font].weight} ${Math.round(px)}px "${TEXT_FONTS[v.font].family}", "Noto Color Emoji", sans-serif`
/** The style-like description layoutText needs (font, tracking, pitch, start size). */
export function variantLayoutStyle(v) {
  const f = TEXT_FONTS[v.font]
  return {
    family: f.family,
    weight: f.weight,
    size: A_BASE * v.size * FONT_SCALE[f.kind] * (v.treat === 'naviou' ? 1.12 : 1), // naviou: big tight type
    pitch: v.treat === 'box' || v.treat === 'pill' ? Math.max(1.3, v.pitch) : v.pitch,
    tracking: v.track,
    treat: v.treat === 'box' || v.treat === 'pill' ? 'box' : 'outline',
  }
}
export const shownText = (v, text) => (v.case === 'upper' ? String(text).toLocaleUpperCase('de-DE') : String(text))

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/**
 * Draws the rows of one slide in variant v (centred at x, first row's middle at y0). stats: the photo under the text
 * (slideStyles bgStats) for the shadow fallback. Returns { box: [x0, y0, x1, y1], contrast } where contrast is the
 * lowest of: fill vs outline / box / pill, accent vs its backing, and (shadow) white vs the brightest tenth.
 */
/** The top families of A (picked far more often): the owner's favourites. */
export const TOP_TREATS = new Set(['edel', 'naviou', 'hook'])
/** edel: the italic serif of the accent word by sans face, and the warm accents (sampled on the reference: #E8892B). */
const EDEL_SERIF = { tiktok6: ['Playfair Display', 700], tiktok8: ['DM Serif Display', 400], tiktok9: ['Playfair Display', 900], pop7: ['Instrument Serif', 400], pop9: ['Playfair Display', 700], archivo: ['DM Serif Display', 400] }
const EDEL_INK = ['#E8892B', '#F0923F', '#E9B949', '#F07C6C', '#3FBFB0', '#E8892B', '#F0923F', '#E9B949']

/** edel / naviou: white (or black on a bright photo) type without outline, a soft shadow, a dark band where needed. */
function drawCleanRows(ctx, rows, { x, y0, pitch, size, v, stats }) {
  const p90 = stats?.p90 ?? 1
  const p10 = stats?.p10 ?? 1
  const edel = v.treat === 'edel'
  const blackInk = !edel && p10 >= 0.2 // naviou on a light photo: black type like the light canvas of the reference
  const ink = blackInk ? '#000000' : '#ffffff'
  // no band behind the text (owner 2026-11-29): a bright photo gets a thin dark outline and a stronger shadow
  const needEdge = !blackInk && contrast(1, p90) < 4.5
  const needBand = false
  const accent = edel ? EDEL_INK[A_AXES.accent.indexOf(v.accent)] ?? '#E8892B' : '#F84824'
  const at = accentWord(rows, v.emph)
  const mode = edel ? 'serif' : v.emph === 'last' ? 'yellowink' : 'red' // colour only, never a word box
  const serif = EDEL_SERIF[v.font] ?? ['Playfair Display', 700]
  ctx.save()
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  let k = 0
  const placed = rows.map((r, ri) => {
    const ws = r ? r.split(' ') : []
    const items = ws.map((w) => {
      const acc = k++ === at || (mode === 'darkbox' && ri === rows.findIndex(Boolean))
      const px = acc && edel ? size * 1.12 : size
      const f = acc && edel ? `italic ${serif[1]} ${Math.round(px)}px "${serif[0]}", serif` : font(v, px)
      ctx.font = f
      if ('letterSpacing' in ctx) ctx.letterSpacing = acc && edel ? '0px' : `${v.track * px}px`
      return { w, f, px, acc, width: ctx.measureText(w).width, track: acc && edel ? 0 : v.track * px }
    })
    ctx.font = font(v, size)
    const space = ctx.measureText(' ').width
    const total = items.reduce((a, b) => a + b.width, 0) + space * Math.max(0, items.length - 1)
    let cx = x - total / 2
    for (const it of items) {
      it.x = cx
      cx += it.width + space
    }
    return { items, y: y0 + ri * pitch, x0: x - total / 2, x1: x + total / 2 }
  })
  const ext = [Infinity, Infinity, -Infinity, -Infinity]
  const grow = (a, b, c, d) => ((ext[0] = Math.min(ext[0], a)), (ext[1] = Math.min(ext[1], b)), (ext[2] = Math.max(ext[2], c)), (ext[3] = Math.max(ext[3], d)))
  const checks = []
  if (needBand) {
    const a = Math.min(0.88, Math.max(0.45, 1 - (1.05 / 4.6 - 0.05) / Math.max(p90, 0.01)))
    ctx.fillStyle = `rgba(0,0,0,${a})`
    for (const p of placed) {
      if (!p.items.length) continue
      ctx.fillRect(p.x0 - size * 0.45, p.y - pitch / 2, p.x1 - p.x0 + size * 0.9, pitch)
      grow(p.x0 - size * 0.45, p.y - pitch / 2, p.x1 + size * 0.45, p.y + pitch / 2)
    }
    checks.push(1.05 / ((1 - a) * p90 + 0.05))
  } else checks.push(blackInk ? contrast(0, p10) : needEdge ? 21 : contrast(1, p90))
  for (const p of placed) {
    for (const it of p.items) {
      ctx.font = it.f
      if ('letterSpacing' in ctx) ctx.letterSpacing = `${it.track}px`
      let fill = ink
      if (it.acc && (mode === 'darkbox' || mode === 'yellow')) {
        const bx = it.px * 0.18
        ctx.fillStyle = mode === 'darkbox' ? '#0E0F14' : '#ECC86C'
        ctx.fillRect(it.x - bx, p.y - it.px * 0.6, it.width + 2 * bx, it.px * 1.16)
        fill = mode === 'darkbox' ? '#ffffff' : '#000000'
        checks.push(mode === 'darkbox' ? contrast(1, hexLuminance('#0E0F14')) : contrast(0, hexLuminance('#ECC86C')))
      } else if (it.acc && mode === 'yellowink') {
        fill = '#ECC86C'
        checks.push(contrast(hexLuminance('#ECC86C'), 0))
      } else if (it.acc) {
        fill = accent
        checks.push(contrast(hexLuminance(accent), needBand ? 0.02 : blackInk ? Math.max(p10, 0.5) : 0) >= 4.5 ? contrast(hexLuminance(accent), needBand ? 0.02 : 0) : contrast(hexLuminance(accent), 0))
      }
      // a subtle shadow only (no outline): the reference's 0 1px 6px rgba(0,0,0,.45) on white type
      if (!blackInk) {
        ctx.shadowColor = 'rgba(0,0,0,0.5)'
        ctx.shadowBlur = size * 0.14
        ctx.shadowOffsetY = size * 0.03
      }
      if (needEdge) {
        ctx.lineJoin = 'round'
        ctx.lineWidth = it.px * 0.1
        ctx.strokeStyle = 'rgba(0,0,0,0.9)'
        ctx.strokeText(it.w, it.x, p.y)
      }
      ctx.fillStyle = fill
      ctx.fillText(it.w, it.x, p.y)
      ctx.shadowColor = 'transparent'
      ctx.shadowBlur = 0
      ctx.shadowOffsetY = 0
      grow(it.x - 2, p.y - it.px * 0.62, it.x + it.width + 2, p.y + it.px * 0.62)
    }
  }
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'
  ctx.restore()
  return { box: ext[0] === Infinity ? null : ext, contrast: Math.min(...checks) }
}

export function drawVariantRows(ctx, rows, { x, y0, pitch, size, v, stats }) {
  if (v.treat === 'edel' || v.treat === 'naviou') return drawCleanRows(ctx, rows, { x, y0, pitch, size, v, stats })
  const shadowOnly = (v.treat === 'shadow' || v.treat === 'minimal' || v.treat === 'band') && treatmentFor({ treat: 'shadow', outline: 0.14, shadow: 0.8 }, stats).kind === 'shadow'
  // the band keeps its white type readable by the strip itself, so it never needs the outline
  const band = v.treat === 'band'
  const outlined = !['box', 'pill', 'band'].includes(v.treat) && !shadowOnly
  const accentInk = v.treat === 'minimal' ? '#F84824' : v.accent // minimal: the reference's accent red (STYLE-SPEC 1.1)
  const outlineW = (v.treat === 'heavy' ? 0.2 : 0.13) * size * (stats && stats.p50 > 0.45 ? 1.25 : 1)
  const accentAt = accentWord(rows, v.emph)
  const firstLine = v.emph === 'first'
  const sizes = rows.map((_, i) => ((v.treat === 'stacked' || v.treat === 'hook') && i === 0 ? size * 1.2 : size))
  ctx.save()
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'
  ctx.miterLimit = 2
  // lay every word out: centred rows, per-word x so one word can carry the accent
  let k = 0
  const placed = rows.map((r, ri) => {
    const px = sizes[ri]
    ctx.font = font(v, px)
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${v.track * px}px`
    const ws = r ? r.split(' ') : []
    const widths = ws.map((w) => ctx.measureText(w).width)
    const space = ctx.measureText(' ').width
    const total = widths.reduce((a, b) => a + b, 0) + space * Math.max(0, ws.length - 1)
    let cx = x - total / 2
    const y = y0 + ri * pitch + ((v.treat === 'stacked' || v.treat === 'hook') && ri > 0 ? (sizes[0] - size) * 0.5 : 0)
    const out = ws.map((w, wi) => {
      const it = { w, x: cx, y, width: widths[wi], px, accent: k === accentAt || (firstLine && ri === rows.findIndex(Boolean)) }
      cx += widths[wi] + space
      k++
      return it
    })
    return { words: out, x0: x - total / 2, x1: x + total / 2, y, px }
  })
  const ext = [Infinity, Infinity, -Infinity, -Infinity]
  const grow = (a, b, c, d) => {
    ext[0] = Math.min(ext[0], a)
    ext[1] = Math.min(ext[1], b)
    ext[2] = Math.max(ext[2], c)
    ext[3] = Math.max(ext[3], d)
  }
  const checks = []
  const all = placed.flatMap((p) => p.words)
  // backings: white box / dark pill per row, colour box under the accent word
  if (v.treat === 'box' || v.treat === 'pill') {
    const bg = v.treat === 'box' ? '#ffffff' : '#111111'
    ctx.fillStyle = bg
    for (const p of placed) {
      if (!p.words.length) continue
      const pad = BOX.padX * p.px
      const h = pitch
      roundRect(ctx, p.x0 - pad, p.y - h / 2, p.x1 - p.x0 + 2 * pad, h, v.treat === 'pill' ? h / 2 : BOX.radius * p.px)
      ctx.fill()
      grow(p.x0 - pad, p.y - h / 2, p.x1 + pad, p.y + h / 2)
    }
    checks.push(contrast(hexLuminance(v.treat === 'box' ? '#000000' : '#ffffff'), hexLuminance(bg)))
  }
  if (band) {
    // a dark strip behind each line, dark enough for white to reach 4.5:1 over the brightest tenth of the photo
    const p90 = stats?.p90 ?? 1
    const a = Math.min(0.9, Math.max(0.62, 1 - (1.05 / 4.6 - 0.05) / Math.max(p90, 0.01)))
    ctx.fillStyle = `rgba(0,0,0,${a})`
    for (const p of placed) {
      if (!p.words.length) continue
      const pad = 0.5 * p.px
      ctx.fillRect(p.x0 - pad, p.y - pitch / 2, p.x1 - p.x0 + 2 * pad, pitch)
      grow(p.x0 - pad, p.y - pitch / 2, p.x1 + pad, p.y + pitch / 2)
    }
    checks.push(1.05 / ((1 - a) * p90 + 0.05))
  }
  // STYLE-SPEC C03: black box + white text (blackbox), white box + black text (the hook: "15-jährigen Ich"),
  // sharp corners, padding 0.18 x 0.08 em
  const dark = v.treat === 'blackbox'
  const whiteBox = false // the hook keeps its big first line, its key word is coloured (no box, owner 2026-11-29)
  const keyBox = (it) => {
    const pad = (dark || whiteBox ? 0.18 : 0.14) * it.px
    ctx.fillStyle = dark ? '#0E0F14' : whiteBox ? '#ffffff' : v.accent
    roundRect(ctx, it.x - pad, it.y - it.px * 0.62, it.width + 2 * pad, it.px * 1.2, (dark || whiteBox ? 0.04 : 0.18) * it.px)
    ctx.fill()
    grow(it.x - pad, it.y - it.px * 0.62, it.x + it.width + pad, it.y + it.px * 0.58)
  }
  const boxedTreat = ['keybox', 'box', 'pill', 'blackbox']
  for (const it of all) if (it.accent && boxedTreat.includes(v.treat)) keyBox(it)
  // outlines (and their soft shadow) first, then fills
  if (outlined) {
    ctx.strokeStyle = '#000000'
    ctx.shadowColor = 'rgba(0,0,0,0.35)'
    ctx.shadowBlur = size * 0.28
    ctx.shadowOffsetY = size * 0.04
    for (const it of all) {
      if (it.accent && ['keybox', 'blackbox'].includes(v.treat)) continue
      ctx.font = font(v, it.px)
      if ('letterSpacing' in ctx) ctx.letterSpacing = `${v.track * it.px}px`
      ctx.lineWidth = outlineW * (it.px / size)
      ctx.strokeText(it.w, it.x, it.y)
      grow(it.x - outlineW, it.y - it.px * 0.62, it.x + it.width + outlineW, it.y + it.px * 0.62)
    }
    ctx.shadowColor = 'transparent'
    ctx.shadowBlur = 0
    ctx.shadowOffsetY = 0
    checks.push(21)
  } else if (shadowOnly) {
    for (const [blur, alpha] of [[0.55, 0.6], [0.22, 0.7]]) {
      ctx.shadowColor = `rgba(0,0,0,${alpha})`
      ctx.shadowBlur = blur * size
      ctx.fillStyle = '#ffffff'
      for (const it of all) {
        ctx.font = font(v, it.px)
        ctx.fillText(it.w, it.x, it.y)
        grow(it.x, it.y - it.px * 0.62, it.x + it.width, it.y + it.px * 0.62)
      }
    }
    ctx.shadowColor = 'transparent'
    ctx.shadowBlur = 0
    if (!band) checks.push(contrast(1, stats?.p90 ?? 0))
  }
  // fills: the accent word coloured / dark on its box, the rest white (black on the white box)
  for (const it of all) {
    ctx.font = font(v, it.px)
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${v.track * it.px}px`
    const boxed = it.accent && boxedTreat.includes(v.treat)
    let ink = v.treat === 'box' ? '#000000' : '#ffffff'
    if (boxed) ink = dark ? '#ffffff' : whiteBox ? '#000000' : '#111111'
    else if (it.accent && v.emph !== 'none' && v.treat !== 'underline') ink = accentInk
    ctx.fillStyle = ink
    ctx.fillText(it.w, it.x, it.y)
    if (boxed) checks.push(dark ? contrast(1, hexLuminance('#0E0F14')) : whiteBox ? 21 : contrast(hexLuminance('#111111'), hexLuminance(v.accent)))
    else if (ink === accentInk && !shadowOnly) checks.push(contrast(hexLuminance(accentInk), v.treat === 'box' ? 1 : 0))
    else if (ink === accentInk) checks.push(contrast(hexLuminance(accentInk), stats?.p90 ?? 0) >= 4.5 ? 21 : contrast(hexLuminance(accentInk), 0))
    if (it.accent && v.treat === 'underline') {
      const h = Math.max(3, it.px * 0.12)
      const yb = it.y + it.px * 0.5
      ctx.fillStyle = '#000000'
      ctx.fillRect(it.x - 2, yb - 2, it.width + 4, h + 4)
      ctx.fillStyle = v.accent
      ctx.fillRect(it.x, yb, it.width, h)
      grow(it.x - 2, yb - 2, it.x + it.width + 2, yb + h + 2)
      checks.push(contrast(hexLuminance(v.accent), 0))
    }
  }
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'
  ctx.restore()
  return { box: ext[0] === Infinity ? null : ext, contrast: Math.min(...checks) }
}

/** Does the variant keep its words inside the slide's safe width at this layout? (layoutText wraps to maxW) */
export const variantMaxWidth = (v) => SLIDE_SAFE_X.right - SLIDE_SAFE_X.left - (v.treat === 'box' || v.treat === 'pill' ? 0.08 : v.treat === 'band' ? 0.14 : v.treat === 'stacked' || v.treat === 'hook' ? 0.16 : 0.04)
export { bgStats }
