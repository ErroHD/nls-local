// Slide renderer for the local lab, matched to the TikTok in-app text of @elitecoreg / @nls.gen (measured on their
// posts 2026-11-18, see nls-studio SPEC section 8): TikTok Sans (TikTok's "Classic" text), white with a thin black
// outline, line breaks as typed, centred lines. Sizes as a share of the width:
//   medium 0.036 W (most slides), large 0.056 W (statements, POV), small 0.028 W; line pitch 1.27 x size;
//   outline (canvas lineWidth, centred) 0.14 x size. 9:16 like their photos. Text off the face, inside TikTok's safe area.
// Since 2026-11-29 the type is one of nls-studio's five slide styles (shared/slideStyles.js: Classic, Bold, Serif,
// Serif with shadow, Box), one per slideshow (opts.textStyle); the photo under the text decides outline/shadow/box.
// Emoji are drawn as Apple's artwork (emoji-datasource-apple 16.0.0): Apple's copyright, fine for this local test.
import { createRequire } from 'node:module'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
export const STUDIO = path.join(HERE, '..', 'nls-studio')
const studioRequire = createRequire(path.join(STUDIO, 'package.json'))
const { createCanvas, GlobalFonts, loadImage } = studioRequire('@napi-rs/canvas')
const { BOX, bgStats, fontOf, SLIDE_STYLES, treatmentFor } = await import(pathToFileURL(path.join(STUDIO, 'shared', 'slideStyles.js')).href)

export const SIZES = { s: 0.036, m: 0.046, l: 0.064, h: 0.06 } // bigger after the customer: "Schrift zu klein" (2026-11-18)
export const PITCH = 1.27
export const OUTLINE = 0.14
export const ASIDE_SCALE = 0.72
export const ASIDE_FILL = '#93df8f' // TikTok's light green, sampled on @highticket.demian
export const TRACKING = -0.028 // TikTok's text is set tighter than the font's default (measured: lines 9 % narrower)
export const RATIOS = { '9:16': [1080, 1920], '3:4': [1080, 1440] }
const SAFE = { top: 0.1, bottom: 0.78, left: 0.08, right: 0.84 } // TikTok's caption and buttons cover the bottom and right

const EMOJI_DIR = path.join(HERE, 'node_modules', 'emoji-datasource-apple', 'img', 'apple', '64')
const files = new Map()
for (const e of JSON.parse(readFileSync(path.join(HERE, 'node_modules', 'emoji-datasource-apple', 'emoji.json'), 'utf8'))) {
  if (!e.has_img_apple) continue
  files.set(e.unified.toLowerCase(), e.image)
  if (e.non_qualified) files.set(e.non_qualified.toLowerCase(), e.image)
  for (const v of Object.values(e.skin_variations ?? {})) if (v.has_img_apple) files.set(v.unified.toLowerCase(), v.image)
}
const codepoints = (s) => [...s].map((c) => c.codePointAt(0).toString(16)).join('-')
/** The Apple image file for one emoji grapheme, or null. Tolerates a missing or extra U+FE0F. */
export function emojiFile(grapheme) {
  const cp = codepoints(grapheme)
  const name = files.get(cp) ?? files.get(cp.replace(/-fe0f/g, '')) ?? files.get(`${cp}-fe0f`)
  return name && existsSync(path.join(EMOJI_DIR, name)) ? path.join(EMOJI_DIR, name) : null
}
const seg = new Intl.Segmenter('de', { granularity: 'grapheme' })
const PICTO = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u
export function runs(line) {
  const out = []
  for (const { segment } of seg.segment(line)) {
    const file = PICTO.test(segment) ? emojiFile(segment) : null
    if (file) out.push({ emoji: file })
    else if (out.length && out[out.length - 1].text != null) out[out.length - 1].text += segment
    else out.push({ text: segment })
  }
  return out
}

let fontsReady = false
function fonts() {
  if (fontsReady) return
  for (const sub of ['latin', 'latin-ext']) {
    for (const w of [600, 700, 800]) GlobalFonts.registerFromPath(studioRequire.resolve(`@fontsource/tiktok-sans/files/tiktok-sans-${sub}-${w}-normal.woff2`), 'TikTok Sans')
    GlobalFonts.registerFromPath(studioRequire.resolve(`@fontsource/libre-baskerville/files/libre-baskerville-${sub}-700-normal.woff2`), 'Libre Baskerville')
  }
  fontsReady = true
}
const imgCache = new Map()
async function emojiImage(file) {
  if (!imgCache.has(file)) imgCache.set(file, await loadImage(readFileSync(file)))
  return imgCache.get(file)
}
const EM = 1.18
let TS = SLIDE_STYLES.classic // the text style of the slide being drawn (renderSlide sets it)
const font = (px) => fontOf(TS, px)
function width(ctx, s, size) {
  let w = 0
  for (const r of runs(s)) w += r.emoji ? size * EM : ctx.measureText(r.text).width
  return w
}
/** Cover crop; crop = { zoom >= 1, fx, fy in 0..1 } moves the window inside the photo so the same photo looks new. */
function cover(iw, ih, W, H, crop = {}) {
  const s = Math.max(W / iw, H / ih) * (crop.zoom ?? 1)
  const w = iw * s
  const h = ih * s
  return { x: (W - w) * (crop.fx ?? 0.5), y: (H - h) * (crop.fy ?? 0.5), w, h }
}

/** Vertical centre (share of H) for a block: near `prefer`, inside the safe area, away from face boxes. */
function placeY(blockH, H, faces, prefer, busy = null, strict = false) {
  const half = blockH / H / 2
  const lo = Math.min(SAFE.top + half, 0.5)
  const hi = Math.max(SAFE.bottom - half, lo)
  // strict layout: only the face itself is kept free (text may sit on the body, like the reference posts)
  const boxes = faces.map((f) => (strict ? { y0: f.y - f.h * 0.1, y1: f.y + f.h * 1.05 } : { y0: f.y - f.h * 0.35, y1: f.y + f.h * 1.4, x0: f.x - f.w * 0.2, x1: f.x + f.w * 1.2 }))
  let best = { c: Math.min(hi, Math.max(lo, prefer)), k: Infinity }
  for (let c = lo; c <= hi + 1e-9; c += 0.005) {
    const overlap = boxes.reduce((n, b) => n + Math.max(0, Math.min(c + half, b.y1) - Math.max(c - half, b.y0)), 0)
    // busy: mean texture under the block (0-255 luminance steps); a calm band wins over the exact preferred height
    // strict: clean fixed layout (headline on top, the rest centred), only a face pushes it a little
    const k = overlap * 100 + Math.abs(c - prefer) * (strict ? 60 : 1.5) + (busy && !strict ? busy(c - half, c + half) / 12 : 0)
    if (k < best.k) best = { c, k }
  }
  return best.c
}

/**
 * Renders one slide to PNG.
 * style: { size: 's'|'m'|'l', y: preferred centre (share of H), column: true = a narrow column beside the person }
 * opts: { ratio: '9:16' | '3:4', faces: boxes normalised to the photo, crop: { zoom, fx, fy },
 *         textStyle: id from nls-studio's SLIDE_STYLES (default classic) }
 * Returns { png, check: { ok, whitePx, top, bottom } }: ok is false when a slide that has text shows none in the frame.
 */
export async function renderSlide(text, photo, style = {}, opts = {}) {
  fonts()
  TS = SLIDE_STYLES[opts.textStyle] ?? SLIDE_STYLES.classic
  const PITCH = TS.pitch
  const TRACKING = TS.tracking
  const [W, H] = RATIOS[opts.ratio] ?? RATIOS['9:16']
  const c = createCanvas(W, H)
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#0d0f12'
  ctx.fillRect(0, 0, W, H)
  let faces = []
  const img = photo ? await loadImage(photo).catch(() => null) : null
  if (img) {
    const r = cover(img.width, img.height, W, H, opts.crop)
    ctx.drawImage(img, r.x, r.y, r.w, r.h)
    faces = (opts.faces ?? []).map((f) => ({ x: (r.x + f.x * r.w) / W, y: (r.y + f.y * r.h) / H, w: (f.w * r.w) / W, h: (f.h * r.h) / H }))
  }
  const lines = String(text ?? '').replace(/\r/g, '').split('\n')
  if (!lines.join('').trim()) return { png: c.toBuffer('image/png'), check: { ok: false, whitePx: 0, reason: 'leerer Text' } }

  // size: the preset, shrunk only when a typed line would leave the safe width
  let size = (SIZES[style.size] ?? SIZES.m) * W * (TS.size / SLIDE_STYLES.classic.size)
  const maxW = (style.column ? 0.42 : SAFE.right - SAFE.left - (TS.treat === 'box' ? 0.1 : 0.04)) * W
  ctx.font = font(size)
  ctx.letterSpacing = `${TRACKING * size}px`
  const widest = Math.max(...lines.map((l) => width(ctx, l, size)))
  if (widest > maxW) size *= maxW / widest
  // and when the block is taller than the safe area (it would run off the frame)
  const room = (SAFE.bottom - SAFE.top) * H
  if (lines.length * size * PITCH > room) size = room / (lines.length * PITCH)
  ctx.font = font(size)
  ctx.letterSpacing = `${TRACKING * size}px`
  const pitch = size * PITCH
  // Demian's aside: a smaller light-green line in brackets right under the main text, e.g. "(Hat mich 4 Sales gekostet)"
  const aside = String(opts.aside ?? '').trim() ? String(opts.aside).split('\n') : null
  const asideSize = size * ASIDE_SCALE
  const asideH = aside ? aside.length * asideSize * PITCH + size * 0.1 : 0
  const blockH = lines.length * pitch + asideH
  // texture per row across the text width, from the photo as drawn: where text would sit on a busy spot
  const img0 = ctx.getImageData(0, 0, W, H).data
  const rowBusy = new Float32Array(H)
  for (let y = 0; y < H; y += 2) {
    let sum = 0
    let n = 0
    for (let x = Math.round(W * 0.12); x < W * 0.88 - 4; x += 4) {
      const i = (y * W + x) * 4
      const j = i + 16
      sum += Math.abs(img0[i] + img0[i + 1] + img0[i + 2] - img0[j] - img0[j + 1] - img0[j + 2]) / 3
      n++
    }
    rowBusy[y] = rowBusy[y + 1] = sum / n
  }
  const busy = (a, b) => {
    const y0b = Math.max(0, Math.round(a * H))
    const y1b = Math.min(H - 1, Math.round(b * H))
    let t = 0
    for (let y = y0b; y <= y1b; y++) t += rowBusy[y]
    return t / Math.max(1, y1b - y0b + 1)
  }
  const centreY = placeY(blockH, H, faces, style.y ?? 0.5, busy, !!style.strict) * H

  // x: centred, or a column on the side away from the face
  let cx = W / 2
  if (style.column) {
    const face = faces[0]
    const side = face ? (face.x + face.w / 2 < 0.5 ? 1 : -1) : 1
    const half = Math.max(...lines.map((l) => width(ctx, l, size))) / 2
    cx = side > 0 ? Math.min(SAFE.right * W - half, W * 0.66) : Math.max(SAFE.left * W + half, W * 0.34)
  }
  const cta = String(opts.cta ?? '').trim() ? String(opts.cta).replace(/\r/g, '').split('\n') : null

  async function drawLines(ls, sz, cy, x0, fill = '#ffffff', outline = '#000000', outlineScale = null) {
    // the photo under these lines decides the treatment (outline, soft shadow, box); an aside keeps its own colours
    const bh = ls.length * sz * PITCH
    const by = Math.max(0, Math.round(cy - bh / 2))
    const t = treatmentFor(TS, bgStats(ctx.getImageData(Math.round(W * 0.1), by, Math.round(W * 0.8), Math.max(1, Math.min(H - by, Math.round(bh)))).data))
    const own = outlineScale == null
    if (own) {
      lastTreatment = t
      outlineScale = t.kind === 'outline' ? t.outline : 0
      if (t.kind === 'box') fill = t.fill
    }
    ctx.font = font(sz)
    ctx.letterSpacing = `${TRACKING * sz}px`
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.lineJoin = 'round'
    ctx.miterLimit = 2
    ctx.lineWidth = outlineScale * sz
    ctx.strokeStyle = outline
    ctx.fillStyle = fill
    const p = sz * PITCH
    const yStart = cy - (ls.length * p) / 2 + p / 2
    const placed = ls.map((line, i) => {
      let x = x0 - width(ctx, line, sz) / 2
      const y = yStart + i * p
      return runs(line).map((r) => {
        const at = { ...r, x, y }
        x += r.emoji ? sz * EM : ctx.measureText(r.text).width
        return at
      })
    })
    if (own && t.kind === 'box') {
      ctx.fillStyle = t.box
      placed.forEach((row, i) => {
        if (!row.some((r) => r.emoji || r.text?.trim())) return
        const w = width(ctx, ls[i], sz) + 2 * BOX.padX * sz
        const y = yStart + i * p
        roundRect(x0 - w / 2, y - p / 2, w, p, BOX.radius * sz)
        ctx.fill()
      })
      ctx.fillStyle = fill
    } else if (own && t.kind === 'shadow') {
      for (const [blur, alpha] of [[0.55, 0.75], [0.22, 0.85]]) {
        ctx.shadowColor = `rgba(0,0,0,${alpha * t.shadow})`
        ctx.shadowBlur = blur * sz
        ctx.shadowOffsetY = sz * 0.04
        for (const row of placed) for (const r of row) if (r.text?.trim()) ctx.fillText(r.text, r.x, r.y)
      }
    } else {
      // a soft shadow under the outline (TikTok's text has one too) keeps it readable on bright or busy photos
      ctx.shadowColor = 'rgba(0,0,0,0.45)'
      ctx.shadowBlur = sz * 0.25
      ctx.shadowOffsetY = sz * 0.04
      for (const row of placed) for (const r of row) if (r.text?.trim()) ctx.strokeText(r.text, r.x, r.y)
    }
    ctx.shadowColor = 'transparent'
    ctx.shadowBlur = 0
    ctx.shadowOffsetY = 0
    for (const row of placed) for (const r of row) if (r.text?.trim()) ctx.fillText(r.text, r.x, r.y)
    const e = sz * EM
    for (const row of placed) for (const r of row) if (r.emoji) ctx.drawImage(await emojiImage(r.emoji), r.x + e * 0.04, r.y - e * 0.5, e * 0.92, e * 0.92)
  }
  function roundRect(x, y, w, h, r) {
    ctx.beginPath()
    ctx.moveTo(x + r, y)
    ctx.arcTo(x + w, y, x + w, y + h, r)
    ctx.arcTo(x + w, y + h, x, y + h, r)
    ctx.arcTo(x, y + h, x, y, r)
    ctx.arcTo(x, y, x + w, y, r)
    ctx.closePath()
  }
  let lastTreatment = null
  function whiteIn(top, bottom) {
    const bx = Math.round(W * 0.05)
    const by = Math.max(0, Math.round(top))
    const data = ctx.getImageData(bx, by, W - 2 * bx, Math.max(1, Math.min(H, Math.round(bottom)) - by)).data
    let n = 0
    for (let i = 0; i < data.length; i += 4) if (data[i] >= 250 && data[i + 1] >= 250 && data[i + 2] >= 250) n++
    return n
  }

  // the CTA (last slide): its own medium block low in the safe area, or above the main text when they would touch
  let ctaBox = null
  if (cta) {
    const m = SIZES.m * W
    ctx.font = font(m)
    ctx.letterSpacing = `${TRACKING * m}px`
    const widestCta = Math.max(...cta.map((l) => width(ctx, l, m)))
    const csz = Math.min(m, (m * (SAFE.right - SAFE.left - 0.04) * W) / widestCta)
    const ch = cta.length * csz * PITCH
    const gap = csz * 1.2
    let cy = 0.7 * H
    if (centreY + blockH / 2 + gap > cy - ch / 2) cy = centreY - blockH / 2 - gap - ch / 2
    if (cy - ch / 2 < SAFE.top * H) cy = Math.min(SAFE.bottom * H - ch / 2, centreY + blockH / 2 + gap + ch / 2)
    ctaBox = { size: csz, cy, top: cy - ch / 2, bottom: cy + ch / 2 }
  }

  const mainH = lines.length * pitch
  await drawLines(lines, size, centreY - asideH / 2, cx)
  if (aside) await drawLines(aside, asideSize, centreY - blockH / 2 + mainH + size * 0.1 + (aside.length * asideSize * PITCH) / 2, cx, ASIDE_FILL, '#ffffff', 0.12)
  const top = Math.round(centreY - blockH / 2)
  const bottom = Math.round(centreY + blockH / 2)
  const whitePx = whiteIn(top, bottom)
  const hasLetters = lines.some((l) => /[\p{L}\p{N}]/u.test(l))
  let ok = top >= 0 && bottom <= H && (!hasLetters || whitePx > size * size * 0.4)
  let reason = ok ? '' : 'Text nicht sichtbar'
  if (ctaBox) {
    await drawLines(cta, ctaBox.size, ctaBox.cy, W / 2)
    const ctaWhite = whiteIn(ctaBox.top, ctaBox.bottom)
    const ctaOk = ctaBox.top >= 0 && ctaBox.bottom <= H && ctaWhite > ctaBox.size * ctaBox.size * 0.4
    if (!ctaOk) {
      ok = false
      reason = 'CTA nicht sichtbar'
    }
  }
  const treat = lastTreatment ? { treatment: lastTreatment.kind, contrast: Math.round(lastTreatment.contrast * 10) / 10 } : {}
  return { png: c.toBuffer('image/png'), check: { ok, whitePx, top, bottom, cta: !!ctaBox, reason, textStyle: opts.textStyle ?? 'classic', ...treat } }
}
