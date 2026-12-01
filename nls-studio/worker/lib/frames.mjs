// Plans frameWindow scenes (scenes/frames.js): a few framed stretches per video, like the user's
// "Frame Overlays" pack and reference K4 ("cleanere Stock-Videos ... mit Klammern", 2026-11-07).
// Portrait: rounded 16:9 window on black; landscape: 2.35:1 bars. 2-3 stretches of 2-3.5 s in the
// middle of the video, aligned to clip cuts when known, never over cards, inserts or the end.
import { rng } from './broll.mjs'

const r3 = (x) => Math.round(x * 1000) / 1000

/**
 * @param o { duration, orientation, seed, busy: [[t0,t1]], cuts?: number[] (clip starts), count? }
 * @returns frameWindow scenes
 */
export function planFrames(o) {
  const rand = rng((o.seed ?? 1) ^ 0xf4a3e)
  const dur = Number(o.duration) || 0
  if (dur < 20) return []
  const portrait = o.orientation !== 'landscape'
  // owner 2026-12-01: a 9:16 video never shows a 3:4 / 1:1 window inside its picture
  if (portrait) return []
  const busy = o.busy ?? []
  const free = (a, b) => !busy.some(([x, y]) => a < y + 0.2 && b > x - 0.2)
  const cuts = (o.cuts ?? []).filter((t) => t > dur * 0.25 && t < dur * 0.85).sort((a, b) => a - b)
  const want = o.count ?? (dur > 70 ? 3 : 2)
  const out = []
  // candidate starts: clip cuts if known, else evenly spread points
  const starts = cuts.length ? cuts : Array.from({ length: 12 }, (_, k) => dur * (0.25 + (0.6 * k) / 11))
  const order = starts.map((t) => ({ t, k: rand() })).sort((a, b) => a.k - b.k)
  for (const { t } of order) {
    if (out.length >= want) break
    const len = 2 + rand() * 1.5
    // end on a cut when possible (the next clip starts unframed)
    const next = cuts.find((x) => x > t + 1.6 && x <= t + 3.6)
    const end = r3(next ?? t + len)
    const start = r3(t)
    if (end > dur - 3 || !free(start, end)) continue
    if (out.some((x) => start < x.end + 6 && end > x.start - 6)) continue // spread out
    // portrait clips keep their subject in a 3:4 or 1:1 window; landscape gets 2.35:1 bars
    out.push({ type: 'frameWindow', start, end, aspect: portrait ? (rand() < 0.6 ? '3:4' : '1:1') : '2.35:1' })
  }
  return out.sort((a, b) => a.start - b.start)
}
