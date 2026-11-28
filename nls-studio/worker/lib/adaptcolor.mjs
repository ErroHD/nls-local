// Colours that follow the footage (Benya's voice memo 2026-11-13, R3: "wenn er etwas Helles im Hintergrund
// sieht, passen sich Untertitel und Motion Graphics an"; recipe in docs/video-style/motion-refs-2026-11-13.md §5.3):
//   - one accent per video from the footage's dominant hue: hue kept, chroma muted to 0.06-0.09 (never neon),
//     lightness moved until it holds 4.5:1 against the dark plate and against the dark ink on accent chips
//   - per graphic, a bright patch behind it gets a dark plate (glass / bare -> dark) or a soft dark scrim
//     behind bare text; nothing switches colour mid-video (user 2026-11-10: one caption colour start to end)
import { spawnSync } from 'node:child_process'

const PLATE = '#101014'
const INK = '#141414'

// ---- colour maths (OKLab / OKLCH, sRGB, WCAG)
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const gam = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)
export function rgbToOklch([r, g, b]) {
  const [R, G, B] = [r, g, b].map((v) => lin(v / 255))
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B)
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B)
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B)
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  return [L, Math.hypot(a, bb), ((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360]
}
function oklchToRgb(L, C, h) {
  const a = C * Math.cos((h * Math.PI) / 180)
  const b = C * Math.sin((h * Math.PI) / 180)
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map(gam)
}
/** OKLCH -> hex inside sRGB (chroma lowered until it fits). */
export function oklchHex(L, C, h) {
  for (let c = C; c >= 0; c -= 0.005) {
    const rgb = oklchToRgb(L, c, h)
    if (rgb.every((v) => v >= -0.0005 && v <= 1.0005)) return '#' + rgb.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('')
  }
  return '#ffffff'
}
const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
/** WCAG contrast ratio of two hex colours. */
export const contrast = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

/** The accent for this footage: its hue, muted, light enough for text on the plate and dark ink on it. */
export function accentFor(samples) {
  // hue weighted by chroma; grey footage keeps the default accent
  let x = 0
  let y = 0
  let w = 0
  for (const s of samples) {
    const [, C, h] = rgbToOklch(s.mean)
    if (C < 0.015) continue
    x += C * Math.cos((h * Math.PI) / 180)
    y += C * Math.sin((h * Math.PI) / 180)
    w += C
  }
  // the footage picks one of three tested accents, never a raw hue (user 2026-11-15: "mir gefallen manchmal die
  // Farben nicht"; warm footage gave salmon pink): warm -> gold, green/teal -> sage, blue/violet -> ice blue.
  // Grey footage gets gold too (Iman Gadzhi: one warm accent on dark).
  if (!w || Math.hypot(x, y) / w < 0.25) return ACCENTS.gold
  const h = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360
  return h >= 115 && h < 200 ? ACCENTS.sage : h >= 200 && h < 320 ? ACCENTS.ice : ACCENTS.gold
}
export const ACCENTS = { gold: '#E0B062', sage: '#8FD3AE', ice: '#9CC3F2' }

/** The whole video sampled once (2 frames/s, band y0..y1, 8x8): t -> nearest sample. One ffmpeg pass. */
export function sampleVideo(video, { y0 = 0.3, y1 = 0.72, fps = 2, ffmpeg = 'ffmpeg' } = {}) {
  const r = spawnSync(ffmpeg, ['-v', 'error', '-i', video, '-vf', `fps=${fps},crop=iw:ih*${(y1 - y0).toFixed(3)}:0:ih*${y0.toFixed(3)},scale=8:8`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', 'pipe:1'], { maxBuffer: 1 << 26 })
  const b = r.stdout ?? Buffer.alloc(0)
  const frames = []
  for (let o = 0; o + 192 <= b.length; o += 192) {
    const px = []
    for (let i = o; i < o + 192; i += 3) px.push([b[i], b[i + 1], b[i + 2]])
    const mean = [0, 1, 2].map((k) => px.reduce((s, p) => s + p[k], 0) / 64)
    const ls = px.map((p) => (0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2]) / 255).sort((p, q) => p - q)
    frames.push({ t: frames.length / fps, mean, luma: ls.reduce((s, v) => s + v, 0) / 64, p90: ls[57] })
  }
  return (t) => frames[Math.max(0, Math.min(frames.length - 1, Math.round(t * fps)))] ?? null
}

/** Mean colour, mean and 90th-percentile luma (0-1) of the band y0..y1 at t. */
export function sampleBand(video, t, { y0 = 0.3, y1 = 0.72, ffmpeg = 'ffmpeg' } = {}) {
  const r = spawnSync(ffmpeg, ['-v', 'error', '-ss', String(Math.max(0, t)), '-i', video, '-frames:v', '1', '-vf', `crop=iw:ih*${(y1 - y0).toFixed(3)}:0:ih*${y0.toFixed(3)},scale=8:8`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', 'pipe:1'], { maxBuffer: 1 << 20 })
  const b = r.stdout
  if (!b || b.length < 192) return null
  const px = []
  for (let i = 0; i + 2 < b.length; i += 3) px.push([b[i], b[i + 1], b[i + 2]])
  const mean = [0, 1, 2].map((k) => px.reduce((s, p) => s + p[k], 0) / px.length)
  const ls = px.map((p) => (0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2]) / 255).sort((p, q) => p - q)
  return { t, mean, luma: ls.reduce((s, v) => s + v, 0) / ls.length, p90: ls[Math.floor(ls.length * 0.9)] }
}

const PLATED = new Set(['moneyShow', 'liveKpi', 'ringGauge', 'lineSpike', 'chatToast', 'postMetric', 'promptBar', 'weekGrid', 'versusCard', 'noList', 'followCard', 'keyPill', 'ctaEnd'])
const BARE = new Set(['titleSlam', 'serifWord', 'verdict', 'badges'])
/** A sample counts as bright when the band is light on average or has a big light patch. */
export const isBright = (s) => !!s && (s.luma > 0.58 || s.p90 > 0.86)
const isMid = (s) => !!s && (s.luma > 0.45 || s.p90 > 0.76)
// styles that bring their own box need no scrim (a dark blob behind the yellow DROPSHIPPING box on plain sky)
const BOXED = (x) => (x.type === 'titleSlam' && x.style === 'box') || (x.type === 'verdict' && x.style === 'tape')

/**
 * Adapts our graphics to the footage under them (in place). sample(t) -> band sample (injectable for tests).
 * Returns { accent, bright, caps } for the log.
 */
export function adaptScenes(scenes, sample) {
  const ours = scenes.filter((x) => !x.caption && (PLATED.has(x.type) || BARE.has(x.type)))
  // no graphics of ours: nothing to adapt (the captions keep their look), but the log names every count (it said
  // "undefined Untertitel", 2026-11-28)
  if (!ours.length) return { accent: null, bright: 0, caps: 0 }
  const samples = ours.map((x) => ({ x, s: sample(x.start + Math.min(0.4, (x.end - x.start) / 2)) }))
  const accent = accentFor(samples.map((o) => o.s).filter(Boolean))
  // the video's own accent is the most common one on our graphics; red ones (losses) stay red
  const tally = {}
  for (const x of ours) if (x.accent) tally[x.accent] = (tally[x.accent] ?? 0) + 1
  const main = Object.entries(tally).sort((a, b) => b[1] - a[1])[0]?.[0]
  let bright = 0
  for (const { x, s } of samples) {
    if (accent && x.accent === main) x.accent = accent
    // bare text needs help sooner than text on a plate (beige WAHRHEIT on a light table, 2026-11-14)
    if (!(isBright(s) || (BARE.has(x.type) && isMid(s)))) continue
    bright++
    if (PLATED.has(x.type)) {
      if (x.surface === 'glass' || x.surface === 'bare' || x.surface == null) x.surface = 'dark'
      if (x.type === 'moneyShow' && ['bare', 'stack', 'glass'].includes(x.box)) x.scrim = true
    } else if (!BOXED(x)) x.scrim = true
  }
  // captions keep their one colour; on a bright patch they get the soft scrim under the words
  let caps = 0
  for (const x of scenes) {
    if (!x.caption) continue
    const s = sample(x.start + Math.min(0.25, (x.end - x.start) / 2))
    if (isBright(s)) {
      x.scrim = true
      caps++
    }
  }
  return { accent, bright, caps }
}
