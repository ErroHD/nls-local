// Colours for the line graphics from the footage itself (user 2026-11-17: "zu scammy ... wenn der Hintergrund rot-blau ist,
// nimmst du das Rot und das Blau und nimmst eine Farbe tiefer und eine Farbe höher"): the two dominant hues of the
// picture, each as a deep variant (stage) and a light variant (lines, accents), muted so nothing looks like a money ad.
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const execFileP = promisify(execFile)

function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b)
  const l = (mx + mn) / 2
  if (mx === mn) return [0, 0, l]
  const d = mx - mn
  const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn)
  const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [h * 60, s, l]
}

export function hslHex(h, s, l) {
  h = ((h % 360) + 360) % 360
  const c = (1 - Math.abs(2 * l - 1)) * s
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
  const m = l - c / 2
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]
  return '#' + [r, g, b].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('').toUpperCase()
}

/** The two dominant hues (degrees) of RGB24 pixels, weighted by saturation x mid-lightness; the second at least 40 deg away. */
export function dominantHues(rgb) {
  const bins = new Float64Array(36)
  for (let i = 0; i + 2 < rgb.length; i += 3) {
    const [h, s, l] = rgbToHsl(rgb[i], rgb[i + 1], rgb[i + 2])
    if (s < 0.18 || l < 0.12 || l > 0.9) continue
    bins[Math.floor(h / 10) % 36] += s * (1 - Math.abs(l - 0.5) * 1.4)
  }
  // smooth over neighbours, then the strongest peak and the strongest one >= 40 deg away
  const sm = Array.from(bins, (_, k) => bins[(k + 35) % 36] * 0.5 + bins[k] + bins[(k + 1) % 36] * 0.5)
  const order = sm.map((v, k) => [v, k]).sort((a, b) => b[0] - a[0])
  if (!order[0][0]) return [215, 25] // no colour in the picture: cool blue + warm amber, both muted
  const a = order[0][1] * 10 + 5
  const dist = (x, y) => Math.min(Math.abs(x - y), 360 - Math.abs(x - y))
  const second = order.find(([v, k]) => v > order[0][0] * 0.12 && dist(k * 10 + 5, a) >= 40)
  return [a, second ? second[1] * 10 + 5 : (a + 150) % 360]
}

/** The scene palette: deep stage of hue A, light lines leaning to hue B, muted accents of both. */
export function paletteFromHues([a, b]) {
  return {
    bg: hslHex(a, 0.32, 0.06),
    bg2: hslHex(b, 0.3, 0.1),
    ink: hslHex(b, 0.18, 0.9),
    dim: hslHex(b, 0.08, 0.58),
    accent: hslHex(a, 0.42, 0.62),
    accent2: hslHex(b, 0.4, 0.64),
    hues: [a, b],
  }
}

/**
 * The two dominant hues of the BACKGROUND (Erik 2026-12-06, reference: orange light on wood slats -> orange graphics
 * and an orange key word): 12 small portrait-or-landscape frames, the middle where the speaker sits left out, so his
 * skin does not decide the colour. Falls back to the whole picture when the edges have no colour.
 */
export async function footageHues(video, duration = 60, { w = 36, h = 64 } = {}) {
  const fps = Math.max(0.05, 12 / Math.max(1, duration))
  const { stdout } = await execFileP('ffmpeg', ['-v', 'error', '-i', video, '-vf', `fps=${fps.toFixed(4)},scale=${w}:${h}`, '-frames:v', '12', '-f', 'rawvideo', '-pix_fmt', 'rgb24', 'pipe:1'], { encoding: 'buffer', maxBuffer: 16 * 1024 * 1024 })
  return backgroundHues(stdout, w, h)
}

/** dominantHues of the pixels outside the centre box (x 22-78 %, y 30-100 %: head and body of a talking head). */
export function backgroundHues(rgb, w, h) {
  const frame = w * h * 3
  const keep = []
  for (let i = 0; i + 2 < rgb.length; i += 3) {
    const p = (i % frame) / 3
    const x = (p % w) / w
    const y = Math.floor(p / w) / h
    if (x > 0.22 && x < 0.78 && y > 0.3) continue
    keep.push(rgb[i], rgb[i + 1], rgb[i + 2])
  }
  const colourful = keep.length / 3 >= 40 && hasColour(Buffer.from(keep))
  return dominantHues(colourful ? Buffer.from(keep) : rgb)
}

function hasColour(rgb) {
  let n = 0
  for (let i = 0; i + 2 < rgb.length; i += 3) {
    const [, s, l] = rgbToHsl(rgb[i], rgb[i + 1], rgb[i + 2])
    if (s >= 0.18 && l >= 0.12 && l <= 0.9) n++
  }
  return n >= rgb.length / 3 * 0.04
}

/** Samples 12 small frames of the video and returns the palette. */
export async function footagePalette(video, duration = 60) {
  const fps = Math.max(0.05, 12 / Math.max(1, duration))
  const { stdout } = await execFileP('ffmpeg', ['-v', 'error', '-i', video, '-vf', `fps=${fps.toFixed(4)},scale=64:36`, '-frames:v', '12', '-f', 'rawvideo', '-pix_fmt', 'rgb24', 'pipe:1'], { encoding: 'buffer', maxBuffer: 16 * 1024 * 1024 })
  return paletteFromHues(dominantHues(stdout))
}
