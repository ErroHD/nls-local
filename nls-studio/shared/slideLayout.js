// The viral slideshow look, measured on Benya's reference (docs/video-style/slideshows-2026-11-18/SPEC.md 1.3) and
// shared by the browser preview (src/lib/slides.ts) and the render PC (worker/lib/slideshow.mjs), so the download and
// the autopilot zip are the same picture. Plain JS on the CanvasRenderingContext2D API that both canvases implement.
//
//   photo as it is (cover, no dim, no zoom)  ·  white TikTok Sans SemiBold, thin black outline, no box
//   type 4.7 % of the width, hook the same size  ·  line pitch 1.6 x size  ·  one empty line after a title
//   every line centred on its own, at most 76 % of the width  ·  block inside 12-85 % of the height, off the face
// Since 2026-11-29 the type itself is one of five styles (shared/slideStyles.js: TikTok Classic, Bold, Serif, Serif
// with shadow, Box), picked per slideshow; the outline / shadow / box is chosen after checking the photo under the text.
import { bgStats, DEFAULT_SLIDE_STYLE, drawStyledRows, fontOf, maxTextWidth, SLIDE_STYLES, styleOf, treatmentFor } from "./slideStyles.js"
import { drawVariantRows, shownText, slideVariantById, variantLayoutStyle, variantMaxWidth } from "./slideVariants.js"

/** 3:4 is what an iPhone shoots and what [S1] posts; 9:16 only as an option. */
export const SLIDE_SIZES = { "3:4": { w: 1080, h: 1440 }, "9:16": { w: 1080, h: 1920 } }
export const SLIDE_FONT_STACK = '"TikTok Sans", "Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", sans-serif'
export const SLIDE_LAYOUT = {
  size: 0.047, // font size / width
  pitch: 1.6, // line pitch / font size
  maxWidth: 0.76, // widest line / width
  stroke: 7 / 1080, // canvas lineWidth / width (centred, so ~3.5 px visible at 1080)
  top: 0.12, // block stays inside 12-85 % of the height
  bottom: 0.85,
  minSize: 0.03,
}
/**
 * TikTok's own buttons on a 9:16 picture posted as is (owner 2026-12-02: the text "geht rechts ins Profilbild rein",
 * and at the very top it sat under "Folge ich | Freunde | Für dich"): smaller type, the block left of the right-hand
 * button column (profile picture, like, comment, share from ~86 % of the width) and between the top bar and the
 * name / caption at the bottom.
 */
export const TIKTOK_SAFE = { size: 0.03, minSize: 0.024, maxWidth: 0.6, x: 0.45, top: 0.17, bottom: 0.7 }
/** Where the text block sits when the team picks it by hand (centre of the block, share of the height). */
export const SLIDE_POSITIONS = { top: 0.24, middle: 0.5, bottom: 0.72 }

const BULLET = /^(❌|✅|✔️|✖️|-|•)\s*/u
const isBullet = (l) => BULLET.test(l)

/** A slide's text as lines: "\n" separates lines, "" is the empty line. A title directly followed by
 *  ❌ / ✅ lines gets the one empty line [S1] has, even when the writer left it out. */
export function slideLines(text) {
  const lines = String(text ?? "").replace(/\r/g, "").split("\n").map((l) => (l.trim() === "." ? "" : l.trim()))
  while (lines.length && !lines[0]) lines.shift()
  while (lines.length && !lines[lines.length - 1]) lines.pop()
  if (lines.length > 1 && !isBullet(lines[0]) && isBullet(lines[1])) lines.splice(1, 0, "")
  return lines
}

function greedy(ctx, words, maxWidth) {
  const out = []
  let line = ""
  for (const w of words) {
    const test = line ? `${line} ${w}` : w
    if (!line || ctx.measureText(test).width <= maxWidth) line = test
    else {
      out.push(line)
      line = w
    }
  }
  if (line) out.push(line)
  return out
}

/** Wraps one line into as few rows as fit, then evens their lengths ("Die Top 4 Business / Modelle für 2026"). */
export function wrapBalanced(ctx, text, maxWidth) {
  const words = text.split(/\s+/).filter(Boolean)
  const rows = greedy(ctx, words, maxWidth)
  if (rows.length < 2) return rows
  let lo = maxWidth * 0.4
  let hi = maxWidth
  for (let i = 0; i < 12; i++) {
    const mid = (lo + hi) / 2
    if (greedy(ctx, words, mid).length <= rows.length) hi = mid
    else lo = mid
  }
  return greedy(ctx, words, hi)
}

/** Rows to draw (a long bullet continues under itself without a marker) and the font size that fits.
 *  start: the font size / width to begin with (default: the style's), shrunk until the block fits.
 *  styleId: one of SLIDE_STYLES (default "classic"); its font, tracking, pitch and widest line apply. */
export function layoutText(ctx, text, W, H, start, styleId = DEFAULT_SLIDE_STYLE, L = SLIDE_LAYOUT) {
  const style = typeof styleId === "object" && styleId ? styleId : styleOf(styleId)
  const lines = slideLines(text)
  const room = (L.bottom - L.top) * H
  const maxW = Math.min(L.maxWidth, style.maxWidth ?? maxTextWidth(style)) * W
  let size = (start ?? style.size) * W
  let rows = []
  for (; size >= L.minSize * W; size -= 2) {
    ctx.font = fontOf(style, size)
    if ("letterSpacing" in ctx) ctx.letterSpacing = `${style.tracking * size}px`
    rows = lines.flatMap((l) => (l ? wrapBalanced(ctx, l, maxW) : [""]))
    if (rows.length * size * style.pitch <= room && Math.max(0, ...rows.map((r) => ctx.measureText(r).width)) <= maxW) break
  }
  if ("letterSpacing" in ctx) ctx.letterSpacing = "0px"
  return { rows, size, pitch: size * style.pitch, height: rows.length * size * style.pitch }
}

/** The cover crop of a photo into W x H: scale and offset, also used to move face boxes into the slide. */
export function coverRect(iw, ih, W, H) {
  const s = Math.max(W / iw, H / ih)
  return { s, x: (W - iw * s) / 2, y: (H - ih * s) / 2, w: iw * s, h: ih * s }
}

/**
 * Centre of the text block (share of the height). Faces are boxes {x, y, w, h} normalised to the slide; the block
 * avoids them (with a margin) and otherwise stays near the middle, inside 12-85 % of the height. Without faces: middle.
 */
export function placeBlock(blockH, H, faces = [], prefer = 0.5, L = SLIDE_LAYOUT) {
  const half = blockH / H / 2
  const lo = Math.min(L.top + half, 0.5)
  const hi = Math.max(L.bottom - half, 0.5)
  if (lo >= hi) return 0.5
  const boxes = faces.map((f) => ({ y0: f.y - f.h * 0.35, y1: f.y + f.h * 1.4 })) // forehead to chin plus a margin
  let best = { c: Math.min(hi, Math.max(lo, prefer)), k: Infinity }
  for (let c = lo; c <= hi + 1e-9; c += 0.01) {
    const y0 = c - half
    const y1 = c + half
    const overlap = boxes.reduce((n, b) => n + Math.max(0, Math.min(y1, b.y1) - Math.max(y0, b.y0)), 0)
    const k = overlap * 100 + Math.abs(c - prefer)
    if (k < best.k) best = { c, k }
  }
  return Math.round(best.c * 1000) / 1000
}

/**
 * Draws one slide. img: anything drawImage takes with width/height (or naturalWidth/naturalHeight).
 * opts: { W, H, dim = 0, faces: boxes normalised to the photo, position: "auto" | "top" | "middle" | "bottom",
 * size: font size / width of the classic look (SLIDE_LAYOUT.size); a bigger value scales the style up by the same
 * factor (the doubter slideshow), style: id from SLIDE_STYLES (default "classic"), info: an object that receives
 * { style, treatment, box } (the drawn text box in pixels) }.
 * Returns the block centre it used.
 */
export function drawViralSlide(ctx, text, img, opts) {
  const { W, H } = opts
  const variant = opts.style && typeof opts.style === "object" ? opts.style : slideVariantById(opts.style)
  const styleId = SLIDE_STYLES[opts.style] ? opts.style : DEFAULT_SLIDE_STYLE
  const style = styleOf(styleId)
  ctx.fillStyle = "#0d0f12"
  ctx.fillRect(0, 0, W, H)
  const iw = img ? img.naturalWidth || img.width : 0
  const ih = img ? img.naturalHeight || img.height : 0
  let faces = []
  if (img && iw && ih) {
    const r = coverRect(iw, ih, W, H)
    ctx.drawImage(img, r.x, r.y, r.w, r.h)
    if (opts.dim) {
      ctx.fillStyle = `rgba(0,0,0,${opts.dim})`
      ctx.fillRect(0, 0, W, H)
    }
    faces = (opts.faces ?? []).map((f) => ({ x: (r.x + f.x * r.w) / W, y: (r.y + f.y * r.h) / H, w: (f.w * r.w) / W, h: (f.h * r.h) / H }))
  } else {
    const g = ctx.createLinearGradient(0, 0, 0, H)
    g.addColorStop(0, "#1b1f26")
    g.addColorStop(1, "#08090b")
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, H)
  }
  // a bigger size (the doubter slideshow) scales the style up, at most 12 %: the styles are already reference-sized
  // opts.safe (TIKTOK_SAFE): the block keeps clear of TikTok's buttons and is drawn smaller
  const L = opts.safe ? { ...SLIDE_LAYOUT, ...opts.safe } : SLIDE_LAYOUT
  const scale = (opts.size ? Math.min(1.12, opts.size / SLIDE_LAYOUT.size) : 1) * (opts.safe ? L.size / SLIDE_LAYOUT.size : 1)
  const cx = W * (L.x ?? 0.5)
  // a generated variant (shared/slideVariants.js, ids A0001 ...) or one of the five hand-made styles
  const vStyle = variant ? { ...variantLayoutStyle(variant), maxWidth: variantMaxWidth(variant) } : null
  if (variant) text = shownText(variant, text)
  const { rows, size, pitch, height } = layoutText(ctx, text, W, H, (vStyle ?? style).size * scale, vStyle ?? styleId, L)
  const fixed = SLIDE_POSITIONS[opts.position]
  const centre = fixed ? placeBlock(height, H, [], fixed, L) : placeBlock(height, H, faces, 0.5, L)
  const y0 = centre * H - height / 2 + pitch / 2
  // the photo under the text decides outline, shadow or fallback (slideStyles.js treatmentFor)
  let stats
  try {
    const top = Math.max(0, Math.round(centre * H - height / 2))
    const x0 = Math.round(Math.max(0, cx - W * 0.4))
    stats = bgStats(ctx.getImageData(x0, top, Math.round(W * 0.8), Math.max(1, Math.min(H - top, Math.round(height)))).data)
  } catch {
    stats = undefined // a tainted browser canvas (photo from another origin): the safe default
  }
  if (variant) {
    const r = drawVariantRows(ctx, rows, { x: cx, y0, pitch, size, v: variant, stats: stats ?? { p10: 1, p50: 1, p90: 1 } })
    if (opts.info) Object.assign(opts.info, { style: variant.id, variant, treatment: { kind: variant.treat, contrast: r.contrast }, box: r.box, size, rows })
    return centre
  }
  const t = treatmentFor(style, stats ?? { p10: 1, p50: 1, p90: 1 })
  const box = drawStyledRows(ctx, rows, { x: cx, y0, pitch, size, style, t, emoji: opts.emoji })
  if (opts.info) Object.assign(opts.info, { style: styleId, treatment: t, box, size, rows })
  return centre
}

/** Checks a viral slideshow against the format; returns German hints for the team, [] when it fits. */
export function lintViral(slides) {
  const out = []
  // words with letters or digits only: ❌ ✅ 🏆 🚨 and "-" markers do not count
  const words = (s) => slideLines(s).join(" ").split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length
  if (slides.length < 3 || slides.length > 6) out.push(`${slides.length} Slides, gut sind 3 bis 6`)
  const hook = slides[0] ?? ""
  const countdown = /\btop\s*\d/i.test(hook) || slides.some((s) => /^platz\s*\d/i.test(slideLines(s)[0] ?? ""))
  if (countdown) {
    if (!/\d{4}/.test(hook)) out.push("Hook ohne Jahr")
    if (!/:/.test(hook)) out.push("Hook ohne Doppelpunkt")
    if (!/🏆/u.test(slides[slides.length - 1] ?? "")) out.push("Letzte Slide ohne 🏆")
  }
  slides.forEach((s, i) => {
    if (words(s) > 14) out.push(`Slide ${i + 1} hat ${words(s)} Wörter, höchstens 14`)
  })
  if (/\bDM\b|schreib mir/i.test(slides[slides.length - 1] ?? "")) out.push("Letzte Slide ist ein Call to Action, der gehört in die Caption")
  return out
}
