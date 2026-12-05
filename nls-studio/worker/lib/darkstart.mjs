// Dark stretches in a Just Cut take (owner 2026-12-03: "beim ersten Video wird ein Clip irgendwie kurz schwarz am
// Anfang ... kurz schwarz mit dem Laptop und dann wieder hell. Das sieht irgendwie gefaked aus"). The phone needs a
// moment to set its exposure when he starts a new recording, so a take begins dark and then jumps bright. No filter
// may brighten it (house rule: never video effects or filters): the sentence over the dark part gets a clip instead,
// his voice keeps running.
import { spawn } from 'node:child_process'

const STEP = 0.1

/** Mean brightness (0-255) every STEP seconds of a video, read from tiny frames. */
export function lumaTrack(file, { ffmpeg = 'ffmpeg' } = {}) {
  return new Promise((resolve) => {
    const p = spawn(ffmpeg, ['-v', 'error', '-i', file, '-vf', `fps=${1 / STEP},scale=32:56,format=gray`, '-f', 'rawvideo', '-'], { windowsHide: true })
    const chunks = []
    p.stdout.on('data', (d) => chunks.push(d))
    p.on('error', () => resolve([]))
    p.on('close', () => {
      const buf = Buffer.concat(chunks)
      const n = 32 * 56
      const out = []
      for (let i = 0; i + n <= buf.length; i += n) {
        let s = 0
        for (let k = i; k < i + n; k++) s += buf[k]
        out.push(s / n)
      }
      resolve(out)
    })
  })
}

/**
 * Stretches clearly darker than the take around them (the exposure still settling), as [start, end] seconds.
 * Pure. A whole dark take (filmed at night) has no stretch: the median is low as well.
 */
export function darkStretches(track, { ratio = 0.62, minDur = 0.3, maxDur = 3, step = STEP } = {}) {
  if (track.length < 10) return []
  const med = [...track].sort((a, b) => a - b)[Math.floor(track.length / 2)]
  if (med < 40) return []
  const out = []
  let from = -1
  for (let i = 0; i <= track.length; i++) {
    const dark = i < track.length && track[i] < med * ratio
    if (dark && from < 0) from = i
    if (!dark && from >= 0) {
      // only the short dark-then-bright jump of a settling exposure: a longer dark scene is filmed that way on
      // purpose, and the picture has to come back bright right after it
      const after = track.slice(i, i + 5)
      const back = after.length > 0 && after.reduce((a, b) => a + b, 0) / after.length >= med * 0.85
      const len = (i - from) * step
      if (len >= minDur && len <= maxDur && (back || i === track.length)) out.push([Math.round(from * step * 100) / 100, Math.round(i * step * 100) / 100])
      from = -1
    }
  }
  return out
}

/** Ids of the sentences (source times) that overlap a dark stretch. */
export function sentencesOver(sentences, stretches) {
  return sentences.filter((s) => !s.dropped && stretches.some(([a, b]) => s.start < b && s.end > a)).map((s) => s.id)
}
