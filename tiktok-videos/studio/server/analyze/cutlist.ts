import type { Range } from '../../shared/types'

export function mergeRanges(rs: Range[]): Range[] {
  const sorted = [...rs].filter((r) => r.end > r.start).sort((a, b) => a.start - b.start)
  const out: Range[] = []
  for (const r of sorted) {
    const last = out.at(-1)
    if (last && r.start <= last.end) last.end = Math.max(last.end, r.end)
    else out.push({ ...r })
  }
  return out
}

function invert(silences: Range[], duration: number): Range[] {
  const out: Range[] = []
  let t = 0
  for (const s of mergeRanges(silences)) {
    if (s.start > t) out.push({ start: t, end: Math.min(s.start, duration) })
    t = Math.max(t, s.end)
  }
  if (t < duration) out.push({ start: t, end: duration })
  return out
}

const round3 = (n: number) => Math.round(n * 1000) / 1000

export function keepRanges(silences: Range[], duration: number, opts = { pad: 0.08, minKeep: 0.25 }): Range[] {
  const padded = invert(silences, duration).map((r) => ({
    start: round3(Math.max(0, r.start - opts.pad)),
    end: round3(Math.min(duration, r.end + opts.pad)),
  }))
  return mergeRanges(padded).filter((r) => r.end - r.start >= opts.minKeep)
}

export function subtractRanges(keeps: Range[], cuts: Range[]): Range[] {
  let out = mergeRanges(keeps)
  for (const c of mergeRanges(cuts)) {
    out = out.flatMap((k) => {
      if (c.end <= k.start || c.start >= k.end) return [k]
      const parts: Range[] = []
      if (c.start > k.start) parts.push({ start: k.start, end: c.start })
      if (c.end < k.end) parts.push({ start: c.end, end: k.end })
      return parts
    })
  }
  return out
}

export function totalLength(rs: Range[]): number {
  return rs.reduce((s, r) => s + (r.end - r.start), 0)
}

const EDGE = 0.05
const HEAD_AIR = 0.05
const TAIL_AIR = 0.1

/**
 * The spoken part of a voiceover: dead air at the head and tail is dropped (it buries the hook),
 * keeping a hair of air so the first consonant and last breath survive. All-silent → untouched.
 */
export function speechSpan(silences: Range[], duration: number): Range {
  const merged = mergeRanges(silences)
  const head = merged.find((s) => s.start <= EDGE)
  const tail = [...merged].reverse().find((s) => s.end >= duration - EDGE)
  const start = head ? Math.max(0, head.end - HEAD_AIR) : 0
  const end = tail ? Math.min(duration, tail.start + TAIL_AIR) : duration
  return end - start > TAIL_AIR ? { start: round3(start), end: round3(end) } : { start: 0, end: duration }
}

/** Where the surviving part of [start, end] lands on the cut timeline. */
export function remapInterval(start: number, end: number, keeps: Range[]): Range | null {
  let acc = 0
  let outStart: number | null = null
  let outEnd: number | null = null
  for (const k of keeps) {
    const s = Math.max(start, k.start)
    const e = Math.min(end, k.end)
    if (e > s) {
      outStart ??= acc + (s - k.start)
      outEnd = acc + (e - k.start)
    }
    acc += k.end - k.start
  }
  return outStart === null || outEnd === null ? null : { start: round3(outStart), end: round3(outEnd) }
}

const words = (t: string) =>
  t
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .split(/\s+/)
    .filter(Boolean)

/** Indices of sentences that a later sentence restarts (same first `words` words within `window` s). */
export function dropRetakes(
  rows: { start: number; end: number; text: string }[],
  opts = { words: 3, window: 20 },
): Set<number> {
  const dropped = new Set<number>()
  for (let i = 0; i < rows.length; i++) {
    const head = words(rows[i].text)
    if (head.length < opts.words) continue
    const key = head.slice(0, opts.words).join(' ')
    for (let j = i + 1; j < rows.length && rows[j].start - rows[i].start <= opts.window; j++) {
      if (words(rows[j].text).slice(0, opts.words).join(' ') === key) {
        dropped.add(i)
        break
      }
    }
  }
  return dropped
}
