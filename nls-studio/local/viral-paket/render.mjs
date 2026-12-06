#!/usr/bin/env node
// NLS Viral-Slideshow renderer: one plan JSON -> one 1080x1920 MP4 (plus the slide PNGs for a TikTok photo post).
//
//   node render.mjs <plan.json> [more plans…] [--out <dir>]
//
// Two variants (FORMAT.md):
//   "photo"    - one photo per slide, hard cuts, text per slide, optional CTA slide at the end (variants B and C)
//   "video_bg" - lifestyle clips with hard cuts, ONE fixed text over the whole video, no CTA (variant A)
//
// Photo <-> text: a slide names what its photo must show ("need": ["jet"]) or a fixed photo ("photo": "<id>").
// The photo comes from the tag file (plan.photos). No photo with every needed tag = the render stops with an error;
// it never falls back to a random photo (owner 2026-12-05: "die Fotos müssen immer passend zum Text sein").
// No box/plate/band behind text, no effects or filters, no transitions (owner rules).
import { createCanvas, GlobalFonts, loadImage } from '@napi-rs/canvas'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { analyse, cutTimes, decodePcm, slideTimes } from './beats.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const require = createRequire(import.meta.url)
const W = 1080
const H = 1920

// Look: TikTok's in-app "Classic" text, measured 1:1 on the reference posts (FORMAT.md §2, re-measured 2026-12-05 on
// 13 new refs): TikTok Sans SemiBold (600: line width 681 px vs 680, ink 35.4 % vs 35.8 %; 500 is too thin), 5.1 % of the width (55 px), line pitch 1.31, lines wrap at ~64 % of
// the width (12.6 font sizes), a thin dark outline. The same look for photos and video backgrounds. Sizes are fractions of the width.
export const LOOK = {
  weight: 600,
  // Erik 2026-12-05 (screenshot "Diese soll er nehmen, nicht so KI-Schrift für Slideshows"): photo posts in the classic
  // TikTok look: big bold white text, wide lines, a full black outline
  // Erik 2026-12-05 later: "nicht die große Fettschrift", exactly his screenshot: SemiBold (600), a thin full black
  // outline, lines ~1.23 apart. The same look on video backgrounds (a bit smaller there).
  photo: { size: 0.072, maxWidth: 0.84, weight: 600, stroke: 0.14, strokeAlpha: 1, lineHeight: 1.23 },
  video_bg: { size: 0.062, maxWidth: 0.8, weight: 600, stroke: 0.14, strokeAlpha: 1, lineHeight: 1.23 },
  lineHeight: 1.31,
  // the block's centre as a fraction of the height; the refs sit at 45-50 % (owner: "die Texte sind zu weit oben")
  pos: { middle: 0.5, top: 0.4, lower: 0.62 },
  band: [0.36, 0.66], // dodging a face never moves the block's centre out of this band
  stroke: 0.095, // outline width, fraction of the font size
  strokeAlpha: 0.85,
}
const FONT = (fs, weight = LOOK.weight) => `${weight} ${fs}px "TikTok Sans"`
// Every viral video is 8-10 s long (owner 2026-12-05: "Alle viralen Videos sollen maximal 8-10 sek gehen").
export const LENGTH = { min: 8, max: 10, target: 9 }
export const MIN_CTA_SECONDS = 3 // the CTA slide keeps its reading time
export const CLIP_SECONDS = 1.2 // video background: a cut about every 1.2 s, on the beat (Benya: "Clips etwas schneller")

/** Beat grid of the plan's sound, or null (no sound, or plan.beatSync === false). */
function beatInfo(plan, dir) {
  if (!plan.sound || plan.beatSync === false) return null
  return analyse(decodePcm(path.resolve(dir, plan.sound), plan.soundOffset ?? 0))
}

// ---------- fonts and emoji ----------
let fontsReady = false
function registerFonts() {
  if (fontsReady) return
  for (const f of ['tiktok-sans-latin-600-normal.woff2', 'tiktok-sans-latin-ext-600-normal.woff2', 'tiktok-sans-latin-700-normal.woff2', 'tiktok-sans-latin-ext-700-normal.woff2'])
    GlobalFonts.registerFromPath(path.join(HERE, 'fonts', f), 'TikTok Sans')
  fontsReady = true
}

let emojiIndex = null
const hexKey = (s) => [...s].map((c) => c.codePointAt(0).toString(16)).filter((h) => h !== 'fe0f').join('-')
/** Apple artwork for one emoji (npm emoji-datasource-apple), or null when the package is not installed. */
function emojiFile(g) {
  if (!emojiIndex) {
    emojiIndex = new Map()
    try {
      const root = path.dirname(require.resolve('emoji-datasource-apple/emoji.json'))
      for (const e of require('emoji-datasource-apple/emoji.json'))
        for (const v of [e, ...Object.values(e.skin_variations ?? {})])
          if (v.has_img_apple) emojiIndex.set(v.unified.toLowerCase().split('-').filter((h) => h !== 'fe0f').join('-'), path.join(root, 'img/apple/64', v.image))
    } catch {
      /* without the package emoji are drawn by the font, if it has them */
    }
  }
  return emojiIndex.get(hexKey(g)) ?? null
}
const isEmoji = (g) => /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(g)
const graphemes = (s) => [...new Intl.Segmenter('de', { granularity: 'grapheme' }).segment(s)].map((x) => x.segment)

async function loadEmoji(texts) {
  const map = new Map()
  for (const t of texts)
    for (const g of graphemes(t))
      if (isEmoji(g) && !map.has(g)) {
        const f = emojiFile(g)
        map.set(g, f ? await loadImage(f).catch(() => null) : null)
      }
  return map
}

// ---------- text ----------
/** Splits a line into text and emoji runs. */
function runs(line, emoji) {
  const out = []
  for (const g of graphemes(line)) {
    const img = isEmoji(g) ? emoji.get(g) : null
    if (img) out.push({ img })
    else if (out.length && out.at(-1).text !== undefined) out.at(-1).text += g
    else out.push({ text: g })
  }
  return out
}
const emojiAdvance = (fs) => fs * 1.2
function measure(ctx, line, emoji, fs) {
  return runs(line, emoji).reduce((w, r) => w + (r.img ? emojiAdvance(fs) : ctx.measureText(r.text).width), 0)
}

/** Word wrap inside maxW; a "\n" in the text always breaks. */
export function wrap(ctx, text, maxW, emoji, fs) {
  const lines = []
  for (const para of String(text).split('\n')) {
    if (!para.trim()) {
      lines.push('')
      continue
    }
    let cur = ''
    for (const word of para.split(/ +/)) {
      const next = cur ? `${cur} ${word}` : word
      if (cur && measure(ctx, next, emoji, fs) > maxW) {
        lines.push(cur)
        cur = word
      } else cur = next
    }
    lines.push(cur)
  }
  return lines
}

function drawLine(ctx, line, cx, y, fs, emoji, color, look = {}) {
  const rs = runs(line, emoji)
  let x = cx - measure(ctx, line, emoji, fs) / 2
  for (const r of rs) {
    if (r.img) {
      const s = fs * 1.1
      ctx.drawImage(r.img, x + (emojiAdvance(fs) - s) / 2, y - s * 0.82, s, s)
      x += emojiAdvance(fs)
      continue
    }
    ctx.lineWidth = fs * (look.stroke ?? LOOK.stroke)
    ctx.lineJoin = 'round'
    ctx.strokeStyle = `rgba(0,0,0,${look.strokeAlpha ?? LOOK.strokeAlpha})`
    ctx.strokeText(r.text, x, y)
    ctx.fillStyle = color
    ctx.fillText(r.text, x, y)
    x += ctx.measureText(r.text).width
  }
}

/** Wraps a text block and measures it: { fs, lh, subFs, main, sub, height, width }. */
function layout(ctx, block, variant, emoji) {
  const look = LOOK[variant]
  const fs = Math.round(W * look.size)
  const lhF = look.lineHeight ?? LOOK.lineHeight
  const lh = fs * lhF
  ctx.font = FONT(fs, look.weight)
  const main = wrap(ctx, block.text ?? '', W * look.maxWidth, emoji, fs)
  const width = Math.max(0, ...main.map((l) => measure(ctx, l, emoji, fs)))
  const subFs = Math.round(fs * 0.85)
  ctx.font = FONT(subFs, look.weight)
  const sub = block.sub ? wrap(ctx, block.sub.text, W * look.maxWidth, emoji, subFs) : []
  const subW = Math.max(0, ...sub.map((l) => measure(ctx, l, emoji, subFs)))
  return { fs, lh, subFs, main, sub, height: main.length * lh + sub.length * subFs * lhF, width: Math.max(width, subW) }
}

/** The block's top for a position key: the block is centred on the key's anchor. */
const topFor = (pos, height) => H * (LOOK.pos[pos] ?? LOOK.pos.middle) - height / 2

/**
 * Where the text goes on a photo: the slide's position (default middle) unless the block would cover a face; then
 * the nearest free spot (middle, lower, upper, further out). faces are canvas rectangles {x, y, w, h}.
 * Returns { top, moved }.
 */
export function placeText(block, height, width, faces) {
  const want = topFor(block.pos ?? 'middle', height)
  const box = (top) => ({ x: (W - width) / 2 - W * 0.02, y: top - H * 0.012, w: width + W * 0.04, h: height + H * 0.024 })
  const overlap = (top) => {
    const b = box(top)
    return faces.reduce((sum, f) => sum + Math.max(0, Math.min(b.x + b.w, f.x + f.w) - Math.max(b.x, f.x)) * Math.max(0, Math.min(b.y + b.h, f.y + f.h) - Math.max(b.y, f.y)), 0)
  }
  if (!faces.length || !overlap(want)) return { top: want, moved: false }
  // only spots near the middle, like the refs: never up at the top edge (owner: "die Texte sind zu weit oben")
  const [lo, hi] = LOOK.band
  const tops = [0.5, 0.58, 0.42, 0.64, 0.38, hi, lo].map((c) => H * Math.min(hi, Math.max(lo, c)) - height / 2)
  const free = tops.find((t) => !overlap(t))
  if (free !== undefined) return { top: free, moved: true }
  // a close-up: no spot is free, so take the one that covers the least of the face (usually forehead or chin)
  const least = tops.reduce((b, t) => (overlap(t) < overlap(b) ? t : b), want)
  return { top: least, moved: least !== want }
}

/**
 * Draws a text block: { text, pos, color, sub: { text, color } } in the variant's look, at opts.top or its position.
 * Returns the block's box.
 */
export function drawText(ctx, block, variant, emoji, opts = {}) {
  const { fs, lh, subFs, main, sub, height } = layout(ctx, block, variant, emoji)
  const look = LOOK[variant]
  ctx.textBaseline = 'alphabetic'
  ctx.font = FONT(fs, look.weight)
  const top = opts.top ?? topFor(block.pos ?? 'middle', height)
  let y = top + fs // first baseline
  for (const l of main) {
    if (l) drawLine(ctx, l, W / 2, y, fs, emoji, block.color ?? '#FFFFFF', look)
    y += lh
  }
  ctx.font = FONT(subFs, look.weight)
  for (const l of sub) {
    if (l) drawLine(ctx, l, W / 2, y, subFs, emoji, block.sub.color ?? '#FFFFFF', look)
    y += subFs * (look.lineHeight ?? LOOK.lineHeight)
  }
  return { top, height, lines: main.length + sub.length }
}

// ---------- photos ----------
/** The tag file: { root, photos: { id: { file, tags: [] } } }. */
export function loadPhotoTags(file) {
  const j = JSON.parse(readFileSync(file, 'utf8'))
  return { root: path.resolve(path.dirname(file), j.root ?? '.'), photos: j.photos }
}

/**
 * The photo for one slide: slide.photo (a fixed id) or the first unused photo whose tags contain every tag of
 * slide.need; ties go to the most matching slide.want tags, then the tag file's order. No match = an error that names
 * the missing tags, never a random photo.
 */
export function pickPhoto(slide, tags, used) {
  if (slide.photo) {
    if (!tags.photos[slide.photo]) throw new Error(`Foto „${slide.photo}“ steht nicht in der Tag-Datei`)
    if (tags.photos[slide.photo].tags.includes('altes-bild') && slide.zeit !== 'frueher' && !(slide.need ?? []).includes('altes-bild'))
      throw new Error(`Foto „${slide.photo}“ ist ein altes Bild - nur auf einer Slide über früher ("zeit": "frueher")`)
    return slide.photo
  }
  const need = slide.need ?? []
  if (!need.length) throw new Error(`Slide „${slide.text}“: weder "photo" noch "need" angegeben - welches Foto passt zum Text?`)
  const want = slide.want ?? []
  // same rule as the clips: an old photo only on a slide about the past (it asks for "altes-bild" or says zeit frueher)
  const past = need.includes('altes-bild') || slide.zeit === 'frueher'
  const fits = Object.entries(tags.photos)
    .filter(([id, p]) => !used.has(id) && need.every((t) => p.tags.includes(t)) && (past || !p.tags.includes('altes-bild')))
    .map(([id, p], order) => ({ id, score: want.filter((t) => p.tags.includes(t)).length, order }))
    .sort((a, b) => b.score - a.score || a.order - b.order)
  if (!fits.length) throw new Error(`Kein (unbenutztes) Foto mit den Tags [${need.join(', ')}] für „${slide.text}“ - Foto nachliefern oder Tags ergänzen`)
  return fits[0].id
}

/** Fills the frame with the photo (crop, no stretch); returns the faces (photo-normalised) as canvas rectangles. */
function drawCover(ctx, img, focusY = 0.45, faces = []) {
  const s = Math.max(W / img.width, H / img.height)
  const w = img.width * s
  const h = img.height * s
  const x0 = (W - w) / 2
  const y0 = (H - h) * focusY
  ctx.drawImage(img, x0, y0, w, h)
  // a face box covers the face only: pad it so the text also keeps off hair and chin
  return faces.map((f) => ({ x: x0 + (f.x - f.w * 0.15) * w, y: y0 + (f.y - f.h * 0.25) * h, w: f.w * 1.3 * w, h: f.h * 1.5 * h }))
}

// ---------- plans ----------
/**
 * Seconds per slide so the whole post lasts LENGTH.target (9 s): slides with "seconds" keep them, the rest share what
 * is left, a CTA slide gets at least MIN_CTA_SECONDS. A plan whose fixed seconds leave the 8-10 s window is an error.
 */
export function slideTargets(slides) {
  const fixed = slides.reduce((a, s) => a + (s.seconds ?? 0), 0)
  const open = slides.filter((s) => s.seconds === undefined)
  const t = open.length ? Math.max(0, LENGTH.target - fixed) / open.length : 0
  const out = slides.map((s) => s.seconds ?? t)
  const cta = slides.findIndex((s) => s.isCta && s.seconds === undefined)
  if (cta >= 0 && out[cta] < MIN_CTA_SECONDS && open.length > 1) {
    const rest = (LENGTH.target - fixed - MIN_CTA_SECONDS) / (open.length - 1)
    slides.forEach((s, i) => s.seconds === undefined && (out[i] = i === cta ? MIN_CTA_SECONDS : rest))
  }
  const total = out.reduce((a, b) => a + b, 0)
  if (total < LENGTH.min - 1e-6 || total > LENGTH.max + 1e-6) throw new Error(`Slideshow wäre ${total.toFixed(1)} s lang - erlaubt sind ${LENGTH.min}-${LENGTH.max} s`)
  if (out.some((x) => x < 1.2)) throw new Error(`Zu viele Slides für ${LENGTH.max} s: unter 1,2 s pro Slide kann niemand lesen`)
  return out.map((x) => Math.round(x * 1000) / 1000)
}
const sum = (a) => a.reduce((x, y) => x + y, 0)
const inWindow = (t) => t >= LENGTH.min - 0.05 && t <= LENGTH.max + 0.05

async function renderPhotoPlan(plan, dir, outDir) {
  const tags = loadPhotoTags(path.resolve(dir, plan.photos))
  const slides = [...plan.slides, ...(plan.cta ? [{ ...plan.cta, isCta: true }] : [])]
  const emoji = await loadEmoji(slides.flatMap((s) => [s.text ?? '', s.sub?.text ?? '']))
  const used = new Set()
  const pngs = []
  const report = []
  for (const [i, s] of slides.entries()) {
    const id = pickPhoto(s, tags, used)
    used.add(id)
    const img = await loadImage(path.join(tags.root, tags.photos[id].file))
    const c = createCanvas(W, H)
    const ctx = c.getContext('2d')
    const faces = drawCover(ctx, img, s.focusY, tags.photos[id].faces ?? [])
    let moved = false
    if (s.text) {
      const { height, width } = layout(ctx, s, 'photo', emoji)
      const place = placeText(s, height, width, faces)
      moved = place.moved
      drawText(ctx, s, 'photo', emoji, { top: place.top })
    }
    const png = path.join(outDir, `${plan.name}-${String(i + 1).padStart(2, '0')}.png`)
    writeFileSync(png, c.toBuffer('image/png'))
    pngs.push({ png })
    report.push({ slide: i + 1, text: s.text, photo: id, tags: tags.photos[id].tags, ...(moved ? { text_verschoben: 'Gesicht' } : {}) })
  }
  // slide changes on the beat, the first one on the drop (Erik: "mehr per Beatdrop editen")
  const beats = beatInfo(plan, dir)
  const targets = slideTargets(slides)
  let timed = slideTimes(targets, beats)
  if (!inWindow(sum(timed))) timed = targets // the beat grid may not push the post out of 8-10 s
  pngs.forEach((p, i) => (p.seconds = timed[i]))
  report.push({ takt: beats ? { bpm: beats.bpm, drop: beats.drop, sekunden: timed } : 'kein Sound / beatSync aus: feste Zeiten' })
  const out = path.join(outDir, `${plan.name}.mp4`)
  ffmpeg(photoArgs(pngs, plan.sound && path.resolve(dir, plan.sound), plan.soundOffset ?? 0, out))
  return { out, report }
}

/** The clip tag file: { root, clips: { id: { file, dur, tags, people, hdr } } }. */
export function loadClipTags(file) {
  const j = JSON.parse(readFileSync(file, 'utf8'))
  return { root: path.resolve(path.dirname(file), j.root ?? '.'), clips: j.clips }
}

/**
 * Hard rule (customer 2026-12-05): an old clip ("Alter Clip / Altes Video von mir" in the Drive, `alt: true` in the
 * tag file) only goes with text about the past (`zeit: "frueher"` on the caption or the plan). Everything else is
 * about now, and now means the newer clips. A clip the customer deleted from the Drive (`geloescht`) is never used.
 */
export function checkClip(id, c, zeit = 'jetzt') {
  if (c.geloescht) throw new Error(`Clip ${id} hat der Kunde im Drive gelöscht - nicht mehr nehmen`)
  if (c.alt && zeit !== 'frueher') throw new Error(`Clip ${id} ist ein alter Clip - nur bei Text über früher ("zeit": "frueher"), nie bei jetzt`)
}

/** Pool entries: { file, from, dur } directly, or { id } from the clip tag file (the middle 70 % of the clip). */
function clipPool(plan, dir, list = plan.clips, zeit = plan.zeit ?? 'jetzt') {
  const tags = plan.clipTags ? loadClipTags(path.resolve(dir, plan.clipTags)) : null
  return list.map((k) => {
    if (k.id !== undefined) {
      const c = tags?.clips[String(k.id)]
      if (!c) throw new Error(`Clip ${k.id} steht nicht in der Clip-Tag-Datei`)
      checkClip(k.id, c, zeit)
      // the middle 70 % (no shaky start/end); a short clip is used whole
      const mid = c.dur * 0.7 >= 1.6
      return { file: path.join(tags.root, c.file), from: k.from ?? (mid ? Math.round(c.dur * 0.15 * 100) / 100 : 0), dur: k.dur ?? Math.round((mid ? c.dur * 0.7 : c.dur - 0.05) * 100) / 100 }
    }
    return { ...k, from: k.from ?? 0, file: path.resolve(dir, plan.clipRoot ?? '.', k.file) }
  })
}

/**
 * Captions of a video background: one fixed text (plan.text) or a story of captions that change on the cuts
 * (plan.captions: [{ text, sub, pos, seconds }], like refs 7699547140464364821 and 7713954708594986258). Each change
 * snaps to the nearest cut. Returns [{ block, start, end }].
 */
export function captionTimes(plan, lengths) {
  const total = sum(lengths)
  if (!plan.captions?.length) return [{ block: plan, start: 0, end: total }]
  const cuts = lengths.reduce((a, d) => [...a, (a.at(-1) ?? 0) + d], []).slice(0, -1)
  const want = plan.captions.map((c) => c.seconds ?? total / plan.captions.length)
  const out = []
  let t = 0
  plan.captions.forEach((c, i) => {
    let end = total
    if (i < plan.captions.length - 1) {
      const goal = t + want[i]
      const cands = cuts.filter((x) => x > t + 0.6)
      end = cands.length ? cands.reduce((best, x) => (Math.abs(x - goal) < Math.abs(best - goal) ? x : best)) : goal
    }
    out.push({ block: { pos: plan.pos, ...c }, start: t, end })
    t = end
  })
  return out
}

async function renderVideoPlan(plan, dir, outDir) {
  const blocks = plan.captions?.length ? plan.captions : [plan]
  const emoji = await loadEmoji(blocks.flatMap((b) => [b.text ?? '', b.sub?.text ?? '']))
  // a story whose captions bring their own clips: each caption's cuts come from its clips (text and picture match)
  const ownClips = plan.captions?.length && plan.captions.every((c) => c.clips?.length)
  if (!ownClips && !plan.clips?.length) throw new Error('"clips" fehlt (oder jede Caption braucht eigene "clips")')
  const pools = ownClips ? plan.captions.map((c) => clipPool(plan, dir, c.clips, c.zeit ?? plan.zeit ?? 'jetzt')) : [clipPool(plan, dir)]
  for (const k of pools.flat()) if (!existsSync(k.file)) throw new Error(`Clip fehlt: ${k.file}`)
  const total = plan.seconds ?? LENGTH.target
  if (!inWindow(total)) throw new Error(`Video wäre ${total} s lang - erlaubt sind ${LENGTH.min}-${LENGTH.max} s`)
  const beats = beatInfo(plan, dir)
  const lengths = cutTimes(total, beats, plan.cutSeconds ?? CLIP_SECONDS)
  if (!inWindow(sum(lengths))) throw new Error(`Schnitte ergeben ${sum(lengths).toFixed(2)} s statt ${LENGTH.min}-${LENGTH.max} s`)
  const caps = captionTimes(plan, lengths)
  let pieces
  if (ownClips) {
    pieces = []
    let t = 0
    let i = 0
    caps.forEach((c, ci) => {
      const mine = []
      while (i < lengths.length && t < c.end - 0.01) {
        mine.push(lengths[i])
        t += lengths[i++]
      }
      pieces.push(...cutPieces(pools[ci], mine))
    })
  } else pieces = cutPieces(pools[0], lengths)
  const clips = pieces.map((k) => ({ ...k, ...probeClip(k.file, k.from, k.dur) }))
  const overlays = caps.map((c, i) => {
    const cv = createCanvas(W, H)
    drawText(cv.getContext('2d'), c.block, 'video_bg', emoji)
    const png = path.join(outDir, `${plan.name}-text${blocks.length > 1 ? `-${i + 1}` : ''}.png`)
    writeFileSync(png, cv.toBuffer('image/png'))
    return { png, start: c.start, end: c.end, text: c.block.text }
  })
  const out = path.join(outDir, `${plan.name}.mp4`)
  ffmpeg(videoArgs(clips, overlays, plan.sound && path.resolve(dir, plan.sound), plan.soundOffset ?? 0, out))
  const report = clips.map((k, i) => ({ schnitt: i + 1, file: path.basename(k.file).slice(0, 28), from: k.from, dur: k.dur, ...(k.hdr ? { hdr: 'HLG->SDR' } : {}), ...(k.crop ? { balken_weg: k.crop } : {}) }))
  if (overlays.length > 1) report.push({ texte: overlays.map((o) => ({ text: o.text, von: Math.round(o.start * 100) / 100, bis: Math.round(o.end * 100) / 100 })) })
  report.push({ laenge: Math.round(sum(lengths) * 100) / 100, takt: beats ? { bpm: beats.bpm, drop: beats.drop } : 'kein Sound / beatSync aus' })
  return { out, report }
}

/**
 * What a clip needs before it is cut in: iPhone HDR (HLG, bt2020) is converted to plain SDR, and bars baked into the
 * source (a landscape clip letterboxed into 9:16) are cropped away. No grading, no look: the conversion keeps the
 * colours as the phone shows them (checked against ref 7668439854027476257, same footage).
 */
export function probeClip(file, from, dur) {
  const probe = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,color_transfer:format=duration', '-of', 'json', file], { encoding: 'utf8' }))
  const info = { ...probe.streams[0], duration: Number(probe.format.duration) }
  if (from + dur > info.duration + 0.05) throw new Error(`${path.basename(file)} ist nur ${info.duration.toFixed(2)} s lang, gebraucht bis ${(from + dur).toFixed(2)} s`)
  const hdr = info.color_transfer === 'arib-std-b67' || info.color_transfer === 'smpte2084'
  let crop = null
  const r = spawnSync('ffmpeg', ['-hide_banner', '-ss', String(from), '-t', String(dur), '-i', file, '-vf', 'cropdetect=limit=0.09:round=2:reset=0', '-f', 'null', '-'], { encoding: 'utf8' })
  const m = [...String(r.stderr).matchAll(/crop=(\d+):(\d+):(\d+):(\d+)/g)].at(-1)
  if (m) {
    const [cw, ch, cx, cy] = m.slice(1).map(Number)
    const top = cy
    const bottom = info.height - cy - ch
    // only a real letterbox: bars at top AND bottom, about the same size (a dark night sky is not a bar)
    if (top > info.height * 0.03 && bottom > info.height * 0.03 && Math.abs(top - bottom) < info.height * 0.03 && cw > info.width * 0.9) crop = `${cw}:${ch}:${cx}:${cy}`
  }
  return { hdr, crop }
}

/**
 * The pieces of the video: cut i takes the next clip of the pool (round robin); a clip used again continues where its
 * last piece ended, inside its window [from, from + dur], and starts over at `from` when the window runs out. A clip
 * whose window is shorter than the piece is skipped for that cut (it would end early and leave a hole).
 */
export function cutPieces(pool, lengths) {
  const cursor = pool.map((k) => k.from)
  let next = 0
  return lengths.map((d) => {
    for (let tries = 0; tries < pool.length; tries++) {
      const c = (next + tries) % pool.length
      const k = pool[c]
      if (k.dur + 1e-6 < d) continue
      let start = cursor[c]
      if (start + d > k.from + k.dur + 1e-6) start = k.from
      cursor[c] = start + d
      next = c + 1
      return { file: k.file, from: Math.round(start * 1000) / 1000, dur: d }
    }
    throw new Error(`Kein Clip im Pool ist ${d.toFixed(2)} s lang - längere Clips nehmen`)
  })
}

// ---------- ffmpeg ----------
function audioTail(n, total) {
  return `[${n}:a]atrim=0:${total},asetpts=PTS-STARTPTS,afade=t=out:st=${Math.max(0, total - 0.8)}:d=0.8,aresample=44100[a]`
}
// Every output is plain SDR BT.709 and says so: an untagged or HLG-tagged file is shown with shifted colours (that was
// the "Farbfilter" of 2026-12-05: the first clip's HLG tag was copied onto the whole video).
const BT709 = 'setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv'
const ENCODE = ['-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-r', '30', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-movflags', '+faststart']
// RGB (the PNGs) to video YUV with the BT.709 matrix (ffmpeg's default would be BT.601)
const RGB_TO_709 = 'scale=out_color_matrix=bt709:out_range=tv'
// HLG to SDR without a tone curve: linear light with reference white at 203 nits, bt2020 -> bt709 primaries, clip
const HLG_TO_SDR = 'zscale=tin=arib-std-b67:min=bt2020nc:pin=bt2020:rin=tv:t=linear:npl=203,format=gbrpf32le,zscale=p=bt709,tonemap=clip,zscale=t=bt709:m=bt709:r=tv'

/** Slides as hard cuts (concat, no xfade, no zoom), the sound from frame 0. */
export function photoArgs(pngs, sound, soundOffset, out) {
  const total = pngs.reduce((a, p) => a + p.seconds, 0)
  const args = ['-v', 'error', '-y']
  pngs.forEach((p) => args.push('-loop', '1', '-t', String(p.seconds), '-framerate', '30', '-i', p.png))
  if (sound) args.push('-ss', String(soundOffset), '-stream_loop', '-1', '-i', sound)
  const f = pngs.map((_, i) => `[${i}:v]fps=30,setsar=1,${RGB_TO_709},format=yuv420p,${BT709}[v${i}]`)
  f.push(`${pngs.map((_, i) => `[v${i}]`).join('')}concat=n=${pngs.length}:v=1:a=0[cat]`)
  if (sound) f.push(audioTail(pngs.length, total))
  args.push('-filter_complex', f.join(';'), '-map', '[cat]')
  if (sound) args.push('-map', '[a]', '-c:a', 'aac', '-b:a', '192k')
  return [...args, ...ENCODE, '-t', String(total), out]
}

/**
 * Clips cut hard one after the other, cropped to 9:16 (no zoom, no filter, no grading), the caption PNG(s) on top;
 * overlays: [{ png, start, end }] or one PNG path. HDR clips become SDR, baked-in bars are cropped away (probeClip).
 */
export function videoArgs(clips, overlays, sound, soundOffset, out) {
  const ovs = typeof overlays === 'string' ? [{ png: overlays, start: 0, end: 1e9 }] : overlays
  const total = clips.reduce((a, k) => a + k.dur, 0)
  const args = ['-v', 'error', '-y']
  clips.forEach((k) => args.push('-ss', String(k.from ?? 0), '-t', String(k.dur), '-i', k.file))
  ovs.forEach((o) => args.push('-i', o.png))
  if (sound) args.push('-ss', String(soundOffset), '-stream_loop', '-1', '-i', sound)
  const n = clips.length
  const f = clips.map((k, i) => `[${i}:v]${k.hdr ? `${HLG_TO_SDR},` : ''}${k.crop ? `crop=${k.crop},` : ''}scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},fps=30,setsar=1,format=yuv420p,${BT709},setpts=PTS-STARTPTS[c${i}]`)
  f.push(`${clips.map((_, i) => `[c${i}]`).join('')}concat=n=${n}:v=1:a=0[cat]`)
  let last = 'cat'
  ovs.forEach((o, j) => {
    f.push(`[${n + j}:v]format=rgba,${RGB_TO_709},format=yuva420p[o${j}]`)
    const en = ovs.length > 1 ? `:enable='between(t,${o.start.toFixed(3)},${(o.end - 0.001).toFixed(3)})'` : ''
    f.push(`[${last}][o${j}]overlay=0:0${en}[v${j}]`)
    last = `v${j}`
  })
  f.push(`[${last}]format=yuv420p,${BT709}[v]`)
  if (sound) f.push(audioTail(n + ovs.length, total))
  args.push('-filter_complex', f.join(';'), '-map', '[v]')
  if (sound) args.push('-map', '[a]', '-c:a', 'aac', '-b:a', '192k')
  return [...args, ...ENCODE, '-t', String(total), out]
}

function ffmpeg(args) {
  try {
    execFileSync('ffmpeg', args, { stdio: ['ignore', 'ignore', 'pipe'] })
  } catch (e) {
    throw new Error(`ffmpeg fehlgeschlagen: ${String(e.stderr ?? e.message).slice(0, 600)}`)
  }
}

export async function renderPlan(file, outDir) {
  registerFonts()
  const plan = JSON.parse(readFileSync(file, 'utf8'))
  if (!plan.name) throw new Error(`${file}: "name" fehlt`)
  mkdirSync(outDir, { recursive: true })
  const dir = path.dirname(path.resolve(file))
  if (plan.variant === 'photo') return renderPhotoPlan(plan, dir, outDir)
  if (plan.variant === 'video_bg') return renderVideoPlan(plan, dir, outDir)
  throw new Error(`${file}: variant muss "photo" oder "video_bg" sein, ist "${plan.variant}"`)
}

// ---------- CLI ----------
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2)
  const o = argv.indexOf('--out')
  const outDir = o >= 0 ? path.resolve(argv[o + 1]) : path.resolve('out')
  const plans = argv.filter((a, i) => a !== '--out' && i !== o + 1)
  if (!plans.length) {
    console.error('node render.mjs <plan.json> [more…] [--out <dir>]')
    process.exit(2)
  }
  let failed = 0
  for (const p of plans) {
    try {
      const { out, report } = await renderPlan(p, outDir)
      process.stdout.write(`OK   ${path.basename(out)}\n${report.map((r) => `     ${JSON.stringify(r)}`).join('\n')}\n`)
    } catch (e) {
      failed++
      process.stdout.write(`FAIL ${path.basename(p)}: ${e.message}\n`)
    }
  }
  process.exit(failed ? 1 : 0)
}
