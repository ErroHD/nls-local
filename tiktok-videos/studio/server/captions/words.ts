import type { Word } from '../../shared/types'

/** Whisper gives sentence timings only; spread them over the words by letter count. */
export function splitWords(seg: { start: number; end: number; text: string }): Word[] {
  const tokens = seg.text.trim().split(/\s+/).filter(Boolean)
  if (!tokens.length) return []
  const weights = tokens.map((t) => Math.max(1, t.replace(/[^\p{L}\p{N}]/gu, '').length))
  const total = weights.reduce((a, b) => a + b, 0)
  const span = seg.end - seg.start
  let t = seg.start
  return tokens.map((text, i) => {
    const d = (span * weights[i]) / total
    const word = { text, start: t, end: t + d }
    t += d
    return word
  })
}
