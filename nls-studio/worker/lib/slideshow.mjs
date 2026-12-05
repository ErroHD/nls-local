// Slideshows without paid AI: text from the team's text bank (viral only since 2026-11-18), photos only from the
// Slideshow Drive folder, rendered as 1080x1440 (3:4) PNGs + caption in a zip. The look is shared/slideLayout.js,
// the same code the Slideshows page draws its preview with.
import { createCanvas, GlobalFonts, loadImage } from '@napi-rs/canvas'
import { zipSync } from 'fflate'
import { createRequire } from 'node:module'
import { drawViralSlide, SLIDE_SIZES } from '../../shared/slideLayout.js'
import { rng } from './broll.mjs'
import { othersOf } from './unique.mjs'
import { fontFile, TEXT_FONTS } from '../../shared/textvariants.js'

const require = createRequire(import.meta.url)
let fontReady = false
/** The fonts of the slide styles (shared/slideStyles.js), all OFL: TikTok Sans SemiBold / Bold / ExtraBold, Libre
 *  Baskerville Bold, and Noto Color Emoji for 🚨 ❌ ✅ 🏆, under the names the styles ask for. */
export function registerSlideFonts() {
  if (fontReady) return
  for (const sub of ['latin', 'latin-ext']) {
    for (const w of [600, 700, 800]) GlobalFonts.registerFromPath(require.resolve(`@fontsource/tiktok-sans/files/tiktok-sans-${sub}-${w}-normal.woff2`), 'TikTok Sans')
    GlobalFonts.registerFromPath(require.resolve(`@fontsource/libre-baskerville/files/libre-baskerville-${sub}-700-normal.woff2`), 'Libre Baskerville')
    // the italic serifs of the edel look (OFL; only the latin subset exists for some)
    for (const [pkg, fam, w] of [['playfair-display', 'Playfair Display', 700], ['playfair-display', 'Playfair Display', 900], ['dm-serif-display', 'DM Serif Display', 400], ['instrument-serif', 'Instrument Serif', 400]]) {
      try {
        GlobalFonts.registerFromPath(require.resolve(`@fontsource/${pkg}/files/${pkg}-${sub}-${w}-italic.woff2`), fam)
      } catch {
        /* no such subset */
      }
    }
    // the faces of the generated variants (shared/textvariants.js TEXT_FONTS), all OFL
    for (const id of Object.keys(TEXT_FONTS)) {
      try {
        GlobalFonts.registerFromPath(require.resolve(fontFile(id, sub)), TEXT_FONTS[id].family)
      } catch {
        /* a face without this subset */
      }
    }
  }
  GlobalFonts.registerFromPath(require.resolve('@fontsource/noto-color-emoji/files/noto-color-emoji-emoji-400-normal.woff2'), 'Noto Color Emoji')
  fontReady = true
}

// Apple's emoji artwork (emoji-datasource-apple, 64 px), owner 2026-12-05: "die Emojis sind kacke, benutze dafür die
// Apple-Emojis". Noto stays registered for the layout (the advance of each emoji); the image is drawn in its place.
let appleIndex = null
const hexKey = (s) => [...s].map((c) => c.codePointAt(0).toString(16)).filter((h) => h !== 'fe0f').join('-')
/** The Apple PNG path for one emoji grapheme, or null (unknown emoji, package missing). Tolerates a missing/extra FE0F. */
export function appleEmojiFile(grapheme) {
  if (!appleIndex) {
    appleIndex = new Map()
    try {
      const root = require.resolve('emoji-datasource-apple/emoji.json').replace(/emoji\.json$/, '')
      for (const e of require('emoji-datasource-apple/emoji.json')) {
        for (const v of [e, ...Object.values(e.skin_variations ?? {})]) {
          if (!v.has_img_apple) continue
          appleIndex.set(v.unified.toLowerCase().split('-').filter((h) => h !== 'fe0f').join('-'), `${root}img/apple/64/${v.image}`)
        }
      }
    } catch {
      /* without the package the font's emoji stay */
    }
  }
  return appleIndex.get(hexKey(grapheme)) ?? null
}
/** grapheme -> loaded image for every emoji in texts (a sync lookup for drawing). */
export async function appleEmojiImages(texts) {
  const map = new Map()
  const seg = new Intl.Segmenter('de', { granularity: 'grapheme' })
  for (const t of texts)
    for (const { segment: g } of seg.segment(String(t ?? ''))) {
      if (map.has(g) || !/\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(g)) continue
      const f = appleEmojiFile(g)
      map.set(g, f ? await loadImage(f).catch(() => null) : null)
    }
  return (g) => map.get(g) ?? null
}

const score = (counts, id) => othersOf(counts, id) * 1e6 + (counts.mine.get(id) ?? 0) * 1000 + (counts.all.get(id) ?? 0)

/** Nothing another person got first (lib/unique.mjs), then least used by this customer, then least used overall,
 *  random tie-break by seed. */
function ranked(items, counts, seed) {
  const rand = rng(seed)
  return items.map((it) => ({ it, k: score(counts, it.id) + rand() * 0.99 })).sort((a, b) => a.k - b.k).map((x) => x.it)
}

/** Viral texts only (Benya 2026-11-18: "Die deepen Slideshows funktionieren nicht mehr"): the bank's deep and
 *  normal rows stay stored but are never used again. Least used by this customer first. */
export function pickSlideText(texts, counts, seed, skip = 0) {
  const viral = texts.filter((t) => t.kind === 'viral')
  return viral.length ? ranked(viral, counts, seed)[Math.min(skip, viral.length - 1)] : null
}

export function pickPhotos(library, count, counts, seed) {
  return ranked(library.filter((i) => i.kind === 'image'), counts, seed).slice(0, count).map((i) => i.id)
}

/**
 * One PNG per slide in the viral look. photoBuffers are cycled when there are fewer photos than slides; an
 * unreadable photo is skipped, never a black slide. opts.faces[i] are the face boxes of photoBuffers[i]
 * (normalised, worker/tools/face_boxes.py) so the text block sits off the face; opts.ratio '3:4' (default) or '9:16';
 * opts.size the font size / width (default the shared look's 0.047; bigger scales the style up), opts.style one of
 * SLIDE_STYLES (default "classic"), opts.positions[i] a fixed SLIDE_POSITIONS key for slide i ('top' for a headline;
 * null = centred, only a face pushes the text), opts.info an array that receives each slide's { style, treatment, box }.
 */
export async function renderSlides(slides, photoBuffers, opts = {}) {
  registerSlideFonts()
  const { w: W, h: H } = SLIDE_SIZES[opts.ratio] ?? SLIDE_SIZES['3:4']
  const photos = []
  for (const [i, b] of photoBuffers.entries()) {
    const img = await loadImage(b).catch(() => null)
    if (img) photos.push({ img, faces: opts.faces?.[i] ?? [] })
  }
  const emoji = opts.emoji === false ? null : await appleEmojiImages(slides)
  return slides.map((text, i) => {
    const c = createCanvas(W, H)
    const p = photos.length ? photos[i % photos.length] : null
    const info = {}
    drawViralSlide(c.getContext('2d'), text, p?.img ?? null, { W, H, faces: p?.faces, size: opts.size, style: opts.style, safe: opts.safe, position: opts.positions?.[i] ?? undefined, emoji, info })
    opts.info?.push(info)
    return c.toBuffer('image/png')
  })
}

/** extra: more files for the zip: text, e.g. { 'sound.txt': '…' }, or bytes, e.g. { 'sound.mp3': buffer } (sound pot). */
export function zipSlides(pngs, caption, extra = {}) {
  const files = {}
  pngs.forEach((p, i) => (files[`${String(i + 1).padStart(2, '0')}.png`] = new Uint8Array(p)))
  files['caption.txt'] = new TextEncoder().encode(caption || '')
  for (const [name, v] of Object.entries(extra)) if (v) files[name] = typeof v === 'string' ? new TextEncoder().encode(v) : new Uint8Array(v)
  return Buffer.from(zipSync(files, { level: 0 }))
}
