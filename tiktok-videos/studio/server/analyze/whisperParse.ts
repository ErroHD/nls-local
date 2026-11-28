import type { Segment } from '../../shared/types'

/** ffmpeg's whisper filter with format=json writes one object per line, times in milliseconds. */
export function parseWhisperJson(text: string): Segment[] {
  const out: Segment[] = []
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) continue
    let o: { start?: unknown; end?: unknown; text?: unknown }
    try {
      o = JSON.parse(line) as typeof o
    } catch {
      const m = /"start":\s*(\d+)[^}]*?"end":\s*(\d+)[^}]*?"text":\s*"(.*)"\s*}\s*$/.exec(line)
      if (!m) continue
      o = { start: Number(m[1]), end: Number(m[2]), text: m[3] }
    }
    const t = String(o.text ?? '').trim()
    const start = Number(o.start) / 1000
    const end = Number(o.end) / 1000
    if (t && Number.isFinite(start) && end > start) out.push({ start, end, text: t })
  }
  return out
}
