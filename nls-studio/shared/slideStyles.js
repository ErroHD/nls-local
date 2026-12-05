// Text styles of the viral slideshows (owner 2026-11-29: "eine coolere, viralere TikTok-Schrift, das sieht ein bisschen
// basic aus"). Measured on two viral German photo posts (D:/nls-refs/2026-11-29, slides at 1440 px wide):
//
//   7577308701480996118  TikTok's "Classic" text: TikTok Sans SemiBold, white, black outline ~0.11 x size, faint soft
//                        shadow, size ~0.064 W, line pitch ~1.18 x size, lines centred, block at 0.45-0.6 of the height
//   7588174390286798083  TikTok's "Serif" text: a bookish serif with a crossed W (Libre Baskerville Bold is the closest
//                        OFL face), white, thick black outline ~0.14 x size on bright photos, size ~0.07 W, pitch
//                        ~1.15; on the dark opener only a soft dark shadow, no outline
//
// Five styles: the two looks, a heavier Classic (TikTok Sans ExtraBold, thicker outline), the serif with only a soft
// shadow, and TikTok's own background box (black text on a white box per line). One style per slideshow, never one of
// the last two (pickSlideStyle). Every style is checked against the photo under the block (treatmentFor): the soft
// shadow needs a dark enough photo (white >= 4.5:1 against the brightest tenth), else it falls back to the outline.
// Plain JS on the CanvasRenderingContext2D API, shared by the browser preview and the render PC.

export const SLIDE_STYLES = {
  classic: { label: 'TikTok Classic', family: 'TikTok Sans', weight: 600, size: 0.064, pitch: 1.2, tracking: -0.02, treat: 'outline', outline: 0.12, shadow: 0.35 },
  heavy: { label: 'TikTok Bold', family: 'TikTok Sans', weight: 800, size: 0.067, pitch: 1.16, tracking: -0.03, treat: 'outline', outline: 0.17, shadow: 0.45 },
  serif: { label: 'TikTok Serif', family: 'Libre Baskerville', weight: 700, size: 0.062, pitch: 1.2, tracking: -0.01, treat: 'outline', outline: 0.2, shadow: 0.3 },
  glow: { label: 'Serif mit Schatten', family: 'Libre Baskerville', weight: 700, size: 0.058, pitch: 1.26, tracking: -0.01, treat: 'shadow', outline: 0.16, shadow: 0.8 },
  box: { label: 'TikTok Box', family: 'TikTok Sans', weight: 700, size: 0.056, pitch: 1.3, tracking: -0.015, treat: 'box', outline: 0, shadow: 0 },
}
export const SLIDE_STYLE_IDS = Object.keys(SLIDE_STYLES)
export const DEFAULT_SLIDE_STYLE = 'classic'
/** Left and right edge of the text (share of the width): TikTok's side rail and the screen edge stay free. */
export const SLIDE_SAFE_X = { left: 0.1, right: 0.9 }
/** Box style: padding around a line and corner radius, as a share of the font size; boxes of two lines touch. */
export const BOX = { padX: 0.32, padY: 0.16, radius: 0.28 }

export const styleOf = (id) => SLIDE_STYLES[id] ?? SLIDE_STYLES[DEFAULT_SLIDE_STYLE]
export const fontOf = (style, px) =>
  `${style.weight} ${Math.round(px)}px "${style.family}", "Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", serif`

/** Widest text line (share of the width) so the text, its outline or its box stay inside SLIDE_SAFE_X. */
export function maxTextWidth(style) {
  const room = SLIDE_SAFE_X.right - SLIDE_SAFE_X.left
  // the box pads both sides by padX x size; size <= 0.08 W, so 2 x 0.32 x 0.08 = 0.052 W at most
  return style.treat === 'box' ? room - 0.06 : room - 0.02
}

/** A small seeded random (mulberry32), the same in the browser and on the render PC. */
export function seeded(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** The style of the next slideshow: never one of the last two (recent: ids, oldest first), else random by seed. */
export function pickSlideStyle(recent = [], seed = 1) {
  const block = new Set(recent.slice(-2))
  const free = SLIDE_STYLE_IDS.filter((id) => !block.has(id))
  const from = free.length ? free : SLIDE_STYLE_IDS
  return from[Math.floor(seeded(seed)() * from.length)]
}

// ---------- contrast -----------------------------------------------------------------------------------------------

const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
/** WCAG relative luminance of 0-255 sRGB values. */
export const luminance = (r, g, b) => 0.2126 * lin(r / 255) + 0.7152 * lin(g / 255) + 0.0722 * lin(b / 255)
export function hexLuminance(hex) {
  const h = hex.replace('#', '')
  return luminance(parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16))
}
/** WCAG contrast ratio of two relative luminances. */
export const contrast = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)

/** Luminance spread of the photo under the text: 10th, 50th and 90th percentile of RGBA pixels (every 3rd pixel). */
export function bgStats(data) {
  const ls = []
  for (let i = 0; i + 3 < data.length; i += 12) ls.push(luminance(data[i], data[i + 1], data[i + 2]))
  if (!ls.length) return { p10: 0, p50: 0, p90: 0 }
  ls.sort((x, y) => x - y)
  const at = (q) => ls[Math.min(ls.length - 1, Math.floor(q * ls.length))]
  return { p10: at(0.1), p50: at(0.5), p90: at(0.9) }
}

const WHITE = 1
const BLACK = 0
/**
 * How a style is drawn on this photo, and the contrast that gives (the lowest of the checks):
 *  outline  white fill, black outline: fill vs outline 21:1, and against every part of the photo either the fill or
 *           the outline stands out (max of both is >= 4.58:1 for any grey). A bright photo gets a thicker outline.
 *  shadow   white fill with a soft dark shadow only: white against the brightest tenth of the photo must reach 4.5:1,
 *           else the style falls back to its outline (fellBack).
 *  box      black text on a white box: 21:1 whatever the photo.
 */
export function treatmentFor(style, stats = { p10: 0, p50: 0, p90: 0 }) {
  const bgs = [stats.p10, stats.p50, stats.p90]
  const sep = Math.min(...bgs.map((bg) => Math.max(contrast(WHITE, bg), contrast(BLACK, bg))))
  if (style.treat === 'box') return { kind: 'box', fill: '#000000', box: '#ffffff', outline: 0, shadow: 0, contrast: contrast(BLACK, WHITE), fellBack: false }
  if (style.treat === 'shadow') {
    const c = contrast(WHITE, stats.p90)
    if (c >= 4.5) return { kind: 'shadow', fill: '#ffffff', outline: 0, shadow: style.shadow, contrast: c, fellBack: false }
    return { kind: 'outline', fill: '#ffffff', stroke: '#000000', outline: style.outline, shadow: 0.35, contrast: Math.min(21, sep), fellBack: true }
  }
  const bright = stats.p50 > 0.45
  return { kind: 'outline', fill: '#ffffff', stroke: '#000000', outline: bright ? Math.max(style.outline, 0.16) : style.outline, shadow: bright ? Math.max(style.shadow, 0.5) : style.shadow, contrast: Math.min(21, sep), fellBack: false }
}

// ---------- drawing ------------------------------------------------------------------------------------------------

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

const setSpacing = (ctx, px) => {
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${px}px`
}

/**
 * Draws centred rows (empty string = an empty line) at x, the first row's middle at y0, with the treatment t.
 * Returns the drawn box [x0, y0, x1, y1] in pixels (text, outline and boxes).
 */
const PICTO = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u
const graphemes = (s) => (typeof Intl !== 'undefined' && Intl.Segmenter ? [...new Intl.Segmenter('de', { granularity: 'grapheme' }).segment(s)].map((g) => g.segment) : [...s])

/**
 * One centred row, drawn with op ('fillText' | 'strokeText'). emoji(grapheme) -> an image (Apple's artwork, owner
 * 2026-12-05: "die Emojis sind kacke, benutze Apple-Emojis") draws each emoji as that image in the advance the font
 * gives it, so the layout measured with the font stays right; outlines skip emoji. Without emoji: plain text.
 */
export function drawRow(ctx, op, row, x, y, size, emoji) {
  if (!emoji || !PICTO.test(row)) return ctx[op](row, x, y)
  const runs = []
  for (const g of graphemes(row)) {
    const img = PICTO.test(g) ? emoji(g) : null
    if (img) runs.push({ img, text: g })
    else if (runs.length && !runs[runs.length - 1].img) runs[runs.length - 1].text += g
    else runs.push({ text: g })
  }
  const align = ctx.textAlign
  let cx = x - ctx.measureText(row).width / 2
  ctx.textAlign = 'left'
  for (const r of runs) {
    const w = ctx.measureText(r.text).width
    if (!r.img) ctx[op](r.text, cx, y)
    else if (op === 'fillText') {
      const s = size * 1.18
      ctx.drawImage(r.img, cx + (w - s) / 2, y - s / 2 - size * 0.04, s, s)
    }
    cx += w
  }
  ctx.textAlign = align
}

export function drawStyledRows(ctx, rows, { x, y0, pitch, size, style, t, emoji }) {
  ctx.save()
  ctx.font = fontOf(style, size)
  setSpacing(ctx, style.tracking * size)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'
  ctx.miterLimit = 2
  const ys = rows.map((_, i) => y0 + i * pitch)
  const widths = rows.map((r) => (r ? ctx.measureText(r).width : 0))
  const ext = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }
  const grow = (a, b, c, d) => {
    ext.x0 = Math.min(ext.x0, a)
    ext.y0 = Math.min(ext.y0, b)
    ext.x1 = Math.max(ext.x1, c)
    ext.y1 = Math.max(ext.y1, d)
  }
  if (t.kind === 'box') {
    const padX = BOX.padX * size
    const hBox = pitch
    ctx.fillStyle = t.box
    rows.forEach((r, i) => {
      if (!r) return
      const w = widths[i] + 2 * padX
      roundRect(ctx, x - w / 2, ys[i] - hBox / 2, w, hBox, BOX.radius * size)
      ctx.fill()
      grow(x - w / 2, ys[i] - hBox / 2, x + w / 2, ys[i] + hBox / 2)
    })
    ctx.fillStyle = t.fill
    rows.forEach((r, i) => r && drawRow(ctx, 'fillText', r, x, ys[i] + size * 0.02, size, emoji))
  } else {
    const half = (t.outline * size) / 2
    rows.forEach((r, i) => r && grow(x - widths[i] / 2 - half, ys[i] - size * 0.62 - half, x + widths[i] / 2 + half, ys[i] + size * 0.62 + half))
    if (t.kind === 'shadow') {
      // two soft passes: a wide haze and a tighter core, like TikTok's shadow-only text on dark photos
      ctx.fillStyle = t.fill
      for (const [blur, alpha] of [[0.55, 0.75], [0.22, 0.85]]) {
        ctx.shadowColor = `rgba(0,0,0,${alpha * t.shadow})`
        ctx.shadowBlur = blur * size
        ctx.shadowOffsetY = size * 0.04
        rows.forEach((r, i) => r && drawRow(ctx, 'fillText', r, x, ys[i], size, emoji))
      }
    } else {
      ctx.lineWidth = t.outline * size
      ctx.strokeStyle = t.stroke
      // the soft shadow sits under the outline; all outlines first, then all fills (an outline never cuts a line above)
      if (t.shadow) {
        ctx.shadowColor = `rgba(0,0,0,${0.6 * t.shadow})`
        ctx.shadowBlur = size * 0.3
        ctx.shadowOffsetY = size * 0.05
      }
      rows.forEach((r, i) => r && drawRow(ctx, 'strokeText', r, x, ys[i], size, emoji))
    }
    ctx.shadowColor = 'transparent'
    ctx.shadowBlur = 0
    ctx.shadowOffsetY = 0
    ctx.fillStyle = t.fill
    rows.forEach((r, i) => r && drawRow(ctx, 'fillText', r, x, ys[i], size, emoji))
  }
  ctx.restore()
  return ext.x0 === Infinity ? null : [ext.x0, ext.y0, ext.x1, ext.y1]
}
