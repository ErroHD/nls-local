// Bright pictures under the captions (user 2026-11-09: "der Kontrast muss immer so sein, weißer Hintergrund
// mit gelb-schwarzen Untertiteln"): the band where a caption sits is measured in the rendered video; where
// it is bright (a whiteboard, a white wall, a screen), the caption gets `light`, its plain words turn black
// and the key word keeps its colour with the black edge (motion/scenes/cinema.js).
import { spawn } from 'node:child_process'

const GW = 54 // the video is read at 54 x 96 grey: enough for a mean brightness per band
const GH = 96
const FPS = 4

/** Mean brightness (0-255) of the rows y0..y1 (fractions of the height) of one grey frame. */
export function bandMean(frame, y0, y1, w = GW, h = GH) {
  const r0 = Math.max(0, Math.floor(y0 * h))
  const r1 = Math.min(h, Math.ceil(y1 * h))
  let sum = 0
  let n = 0
  for (let y = r0; y < r1; y++) for (let x = 0; x < w; x++) (sum += frame[y * w + x]), n++
  return n ? sum / n : 0
}

/** Brightest picture that still counts as dark under white words with a black edge. */
export const LIGHT_AT = 165

/**
 * Sets `light: true` on every caption scene whose band is bright over most of its time. `scenes` are the
 * cinema scenes; only those with `caption` and a `y` are looked at. `frames` (tests) skips reading the video.
 */
export async function markLight(video, scenes, { frames = null } = {}) {
  const caps = scenes.filter((s) => s.caption && Number.isFinite(s.start) && Number.isFinite(s.end))
  if (!caps.length) return 0
  const fr = frames ?? (await greyFrames(video))
  let n = 0
  for (const s of caps) {
    // y is a fraction of the whole frame for full captions, else of the centred 16:9 band (portrait K frame)
    const band = 9 / 16 / (16 / 9)
    const y = s.full ? Number(s.y ?? 0.5) : (1 - band) / 2 + Number(s.y ?? 0.45) * band
    const half = s.flat ? 0.035 : 0.06
    const k0 = Math.max(0, Math.floor(s.start * FPS))
    const k1 = Math.min(fr.length - 1, Math.ceil(s.end * FPS))
    const vals = []
    for (let k = k0; k <= k1; k++) if (fr[k]) vals.push(bandMean(fr[k], y - half, y + half))
    if (!vals.length) continue
    const bright = vals.filter((v) => v >= LIGHT_AT).length / vals.length
    if (bright >= 0.5) {
      s.light = true
      s.ink = '#111111'
      n++
    }
  }
  return n
}

/** The whole video as 4 grey frames per second at 54 x 96 (one ffmpeg pass, a few seconds). */
function greyFrames(video) {
  return new Promise((resolve, reject) => {
    const p = spawn('ffmpeg', ['-v', 'error', '-i', video, '-vf', `fps=${FPS},scale=${GW}:${GH}:flags=area,format=gray`, '-f', 'rawvideo', '-'], { windowsHide: true })
    const chunks = []
    p.stdout.on('data', (d) => chunks.push(d))
    p.on('error', reject)
    p.on('close', (code) => {
      if (code !== 0) return reject(new Error(`ffmpeg ${code}`))
      const buf = Buffer.concat(chunks)
      const size = GW * GH
      const out = []
      for (let o = 0; o + size <= buf.length; o += size) out.push(buf.subarray(o, o + size))
      resolve(out)
    })
  })
}
