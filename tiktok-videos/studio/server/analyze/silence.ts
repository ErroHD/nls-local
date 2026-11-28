import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import type { Range } from '../../shared/types'

const run = promisify(execFile)

export function parseSilence(stderr: string, duration: number): Range[] {
  const out: Range[] = []
  let start: number | null = null
  for (const line of stderr.split(/\r?\n/)) {
    const s = /silence_start: (-?[\d.]+)/.exec(line)
    if (s) start = Math.max(0, Number(s[1]))
    const e = /silence_end: ([\d.]+)/.exec(line)
    if (e && start !== null) {
      out.push({ start, end: Number(e[1]) })
      start = null
    }
  }
  if (start !== null) out.push({ start, end: duration })
  return out
}

export async function detectSilence(
  file: string,
  duration: number,
  opts: { noiseDb: number; minSilence: number },
): Promise<Range[]> {
  const { stderr } = await run(
    'ffmpeg',
    ['-hide_banner', '-nostats', '-i', file, '-vn', '-af', `silencedetect=noise=${opts.noiseDb}dB:d=${opts.minSilence}`, '-f', 'null', '-'],
    { maxBuffer: 64 * 1024 * 1024, windowsHide: true },
  )
  return parseSilence(stderr, duration)
}
