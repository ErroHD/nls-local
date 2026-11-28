// The camera on the talking head (user 2026-11-14: "keine Kamerafahrten, kein nichts ... extrem langweilig").
// Measured on the Just cut references (docs/video-style/camera-refs-2026-11-14.md, 10.30.14 / 21.33.01 / 10.30.12):
//   breath  push 1.00 -> 1.14-1.20 in ~0.7 s (expo ease-out), hold 1.0-1.6 s, back over ~1.2 s (cosine), centred on
//           the face (eye line at 42 % of the height), drifting 3 % sideways; one after the other, the camera is
//           never still for more than ~2 s
//   snap    on a stressed word: hard jump to 1.22-1.32, held ~0.45 s, hard back (the jump-cut punch)
//   settle  when the speaker comes back after a full-screen graphic: starts at 1.3 and lands on 1.0 in 0.6 s
// Pure planning; lib/videofx.mjs turns the moves into the per-frame camera expression.
import { rng } from './broll.mjs'

const STOPW = /^(und|oder|aber|weil|dass|wenn|dann|also|auch|noch|schon|nur|mal|einfach|wirklich|genau|ich|du|er|sie|es|wir|ihr|der|die|das|den|dem|ein|eine|einen|nicht|kein\w*)$/i
const bare = (x) => String(x).replace(/[^\p{L}\p{N}]/gu, '')
/** A word worth a punch: a number, an amount, or a long noun. */
const stressed = (w) => /\d/.test(w) || (/^\p{Lu}/u.test(bare(w)) && bare(w).length >= 7 && !STOPW.test(bare(w)))

/**
 * words: [{ text, start, end }], blocked: [[t0, t1]] where the speaker is hidden (full-screen graphics),
 * portrait: the face sits in the upper half. Returns [{ kind, t0, amp, rin, hold, rout, dx, dy }] (dx/dy in px at full move).
 */
export function planSpeakerCam({ words = [], duration, blocked = [], width = 1080, height = 1920, portrait = true, seed = 1 }) {
  const R = rng(seed ^ 0x5ca)
  const D = Number(duration) || 0
  const moves = []
  const faceDy = (amp) => (portrait ? Math.round(0.08 * height * amp) : 0)
  const busy = (a, b, pad = 0) => blocked.some(([x, y]) => a < y + pad && b > x - pad) || moves.some((m) => a < end(m) + pad && b > m.t0 - pad)
  // settle after every full-screen moment
  for (const [, b] of blocked) {
    if (b > D - 0.5) continue
    const amp = 0.3
    moves.push({ kind: 'settle', t0: r3(b), amp, rin: 0.6, hold: 0, rout: 0, dx: 0, dy: faceDy(amp) })
  }
  // snaps on stressed words, at least 4 s apart
  let lastSnap = -9
  for (const w of words) {
    if (w.start < 1.2 || w.start > D - 1 || w.start - lastSnap < 4 || !stressed(w.text)) continue
    const hold = Math.min(0.6, Math.max(0.35, w.end - w.start + 0.2))
    if (busy(w.start, w.start + hold, 0.25)) continue
    const amp = r3(0.22 + R() * 0.1)
    moves.push({ kind: 'snap', t0: r3(w.start), amp, rin: 0, hold: r3(hold), rout: 0, dx: 0, dy: faceDy(amp) })
    lastSnap = w.start
  }
  // breaths fill everything else
  let t = 0.4
  let side = R() < 0.5 ? 1 : -1
  while (t < D - 2) {
    const rin = 0.7
    const hold = r3(1.0 + R() * 0.6)
    const rout = 1.2
    const len = rin + hold + rout
    if (t + len > D - 0.2 || busy(t, t + len, 0.15)) {
      // a short breath where a long one does not fit (gaps of 1.7-3 s would otherwise stand still)
      if (t + 1.6 <= D - 0.2 && !busy(t, t + 1.6, 0.15)) {
        const a2 = r3(0.08 + R() * 0.04)
        moves.push({ kind: 'breath', t0: r3(t), amp: a2, rin: 0.5, hold: 0.4, rout: 0.7, dx: Math.round(side * 0.02 * width), dy: faceDy(a2) })
        side = -side
        t = r3(t + 1.9)
        continue
      }
      t = r3(t + 0.25)
      continue
    }
    const amp = r3(0.14 + R() * 0.06)
    moves.push({ kind: 'breath', t0: r3(t), amp, rin, hold, rout, dx: Math.round(side * 0.03 * width), dy: faceDy(amp) })
    side = -side
    t = r3(t + len + 0.3 + R() * 0.4)
  }
  return moves.sort((a, b) => a.t0 - b.t0)
}

/** When a move is over. */
export const end = (m) => m.t0 + (m.kind === 'settle' ? m.rin : m.rin + m.hold + m.rout)
const r3 = (x) => Math.round(x * 1000) / 1000
