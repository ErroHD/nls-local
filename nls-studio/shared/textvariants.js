// Generative text-style variants (owner 2026-11-29: "1000+ Varianten JE Familie, alle wirklich unterschiedlich, pro
// Installation gemischt, damit Hunderte Kunden nie gleich aussehen"). Shared by the browser and the render PC.
//
// A variant is one value per AXIS (font, case, treatment, emphasis, animation, grouping, position ...). The pool of a
// family is built deterministically: all axis combinations in a seeded order, a variant is kept only when it differs
// from EVERY kept variant in at least two non-colour axes (structural distinctness), then the library tool
// (local/tools/text-styles-library.mjs) renders a sample line of each and drops the ones whose perceptual dHash is
// too close to a kept one; the ids that passed are stored in shared/textvariants-pool.json. Colour axes never count
// towards distinctness: a recolour is not a new style.
//
// Picking: one variant per video/slideshow (never mixed inside one), weighted by the install's style DNA when
// there is one, and never one this customer had until most of the pool has been used.

/** mulberry32: the same numbers in the browser and on the render PC. */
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

/** The static OFL fonts every family can use (all @fontsource, bundled; KI converts their .woff to TTF for libass). */
export const TEXT_FONTS = {
  tiktok6: { family: 'TikTok Sans', weight: 600, pkg: 'tiktok-sans', kind: 'sans' },
  tiktok8: { family: 'TikTok Sans', weight: 800, pkg: 'tiktok-sans', kind: 'sans' },
  tiktok9: { family: 'TikTok Sans', weight: 900, pkg: 'tiktok-sans', kind: 'sans' },
  bask7: { family: 'Libre Baskerville', weight: 700, pkg: 'libre-baskerville', kind: 'serif' },
  pop7: { family: 'Poppins', weight: 700, pkg: 'poppins', kind: 'geo' },
  pop9: { family: 'Poppins', weight: 900, pkg: 'poppins', kind: 'geo' },
  barlow7: { family: 'Barlow Condensed', weight: 700, pkg: 'barlow-condensed', kind: 'condensed' },
  barlow9: { family: 'Barlow Condensed', weight: 900, pkg: 'barlow-condensed', kind: 'condensed' },
  anton: { family: 'Anton', weight: 400, pkg: 'anton', kind: 'condensed' },
  bebas: { family: 'Bebas Neue', weight: 400, pkg: 'bebas-neue', kind: 'condensed', caps: true },
  archivo: { family: 'Archivo Black', weight: 400, pkg: 'archivo-black', kind: 'heavy' },
  dmserif: { family: 'DM Serif Display', weight: 400, pkg: 'dm-serif-display', kind: 'serif' },
  play7: { family: 'Playfair Display', weight: 700, pkg: 'playfair-display', kind: 'serif' },
  play9: { family: 'Playfair Display', weight: 900, pkg: 'playfair-display', kind: 'serif' },
}
/** Size factor so a narrow or a wide face reads as big as TikTok Sans at the same nominal size. */
export const FONT_SCALE = { sans: 1, geo: 0.92, condensed: 1.22, heavy: 0.88, serif: 1 }

/** The @fontsource file of a font (subset latin or latin-ext, ext woff or woff2). */
export const fontFile = (id, sub = 'latin', ext = 'woff2') => {
  const f = TEXT_FONTS[id]
  return `@fontsource/${f.pkg}/files/${f.pkg}-${sub}-${f.weight}-normal.${ext}`
}

/** All combinations of the axes (object of arrays), in a seeded order. */
export function combos(axes, seed) {
  const keys = Object.keys(axes)
  const sizes = keys.map((k) => axes[k].length)
  const total = sizes.reduce((a, b) => a * b, 1)
  const order = Array.from({ length: total }, (_, i) => i)
  const r = seeded(seed)
  for (let i = total - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  return order.map((n) => {
    const v = {}
    for (let k = keys.length - 1; k >= 0; k--) {
      v[keys[k]] = axes[keys[k]][n % sizes[k]]
      n = Math.floor(n / sizes[k])
    }
    return v
  })
}

/** Number of non-colour axes in which two variants differ. */
export const axisDistance = (a, b, axes, colour = []) => axes.filter((k) => !colour.includes(k) && a[k] !== b[k]).length

/**
 * The structurally distinct pool: combinations in seeded order, each kept only when it differs from every kept one in
 * >= `min` non-colour axes and passes `valid`. Stops at `cap`. Bucketed check: two variants that differ in >= 2 axes
 * can not share all-but-one axes, so a variant is rejected when one of its "leave one axis out" keys is taken.
 */
export function distinctPool(axes, { seed = 1, cap = 1400, colour = [], valid = () => true, prefix = 'v' } = {}) {
  const keys = Object.keys(axes).filter((k) => !colour.includes(k))
  const taken = new Set()
  const out = []
  for (const v of combos(axes, seed)) {
    if (!valid(v)) continue
    const leave = keys.map((skip) => `${skip}|` + keys.filter((k) => k !== skip).map((k) => v[k]).join('|'))
    if (leave.some((l) => taken.has(l))) continue
    leave.forEach((l) => taken.add(l))
    out.push({ id: `${prefix}${String(out.length + 1).padStart(4, '0')}`, ...v })
    if (out.length >= cap) break
  }
  return out
}

// ---------- perceptual hash ----------------------------------------------------------------------------------------

/**
 * dHash of a greyscale image (Uint8 luminance, w x h): the image box-averaged to (n+1) x n, one bit per horizontal
 * neighbour pair (left brighter than right). n = 16 gives 256 bits.
 */
export function dhash(grey, w, h, n = 16) {
  const cw = n + 1
  const cells = new Float64Array(cw * n)
  for (let y = 0; y < h; y++) {
    const cy = Math.min(n - 1, Math.floor((y * n) / h))
    for (let x = 0; x < w; x++) cells[cy * cw + Math.min(cw - 1, Math.floor((x * cw) / w))] += grey[y * w + x]
  }
  const bits = new Uint8Array(n * n)
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) bits[y * n + x] = cells[y * cw + x] > cells[y * cw + x + 1] ? 1 : 0
  return bits
}
export function hamming(a, b) {
  let d = 0
  for (let i = 0; i < a.length; i++) d += a[i] !== b[i] ? 1 : 0
  return d
}
/** Greedy perceptual filter: keeps a hash when it is >= `min` bits from every kept one. Returns kept indexes. */
export function perceptualFilter(hashes, min) {
  const kept = []
  for (let i = 0; i < hashes.length; i++) if (kept.every((k) => hamming(hashes[k], hashes[i]) >= min)) kept.push(i)
  return kept
}
/** Min / median / max of the nearest-neighbour distance inside a set of hashes. */
export function nearestStats(hashes) {
  const nn = hashes.map((h, i) => Math.min(...hashes.map((g, j) => (i === j ? Infinity : hamming(h, g)))))
  const s = [...nn].sort((a, b) => a - b)
  return { min: s[0] ?? 0, median: s[Math.floor(s.length / 2)] ?? 0, max: s.at(-1) ?? 0 }
}

// ---------- picking ------------------------------------------------------------------------------------------------

let dna = null
/** The install's style DNA (variety branch, worker/lib/styledna.mjs dnaWeight), set by the worker when it exists. */
export const setDnaWeight = (fn) => (dna = typeof fn === 'function' ? fn : null)
/** Weight of a variant from the DNA: the product of its axis values' weights (1 without a DNA). */
export const variantWeight = (family) => (v) => {
  if (!dna) return 1
  let w = 1
  for (const [k, x] of Object.entries(v)) if (k !== 'id') w *= dna(`text${family}.${k}`, String(x))
  return w
}

/**
 * One variant for the next video: never one of this customer's recent ids until most of the pool (85 %) has been
 * used, then the oldest come back first. weight(v) (the install's style DNA, 1 without) leans the draw.
 */
export function pickVariant(pool, recent = [], seed = 1, weight = () => 1) {
  if (!pool.length) return null
  const window = Math.floor(pool.length * 0.85)
  const block = new Set(recent.slice(-window))
  const free = pool.filter((v) => !block.has(v.id))
  const from = free.length ? free : pool
  const r = seeded(seed)
  const ws = from.map((v) => Math.max(1e-6, weight(v)))
  let x = r() * ws.reduce((a, b) => a + b, 0)
  for (let i = 0; i < from.length; i++) if ((x -= ws[i]) <= 0) return from[i]
  return from.at(-1)
}
