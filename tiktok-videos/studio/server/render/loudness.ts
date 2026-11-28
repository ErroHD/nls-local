import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const run = promisify(execFile)
const TARGET = 'I=-14:TP=-1.5:LRA=11'

export interface LoudnessStats {
  input_i: string
  input_tp: string
  input_lra: string
  input_thresh: string
  target_offset: string
}

/** loudnorm with print_format=json writes one JSON block at the end of stderr. */
export function parseLoudnorm(stderr: string): LoudnessStats {
  const block = stderr.slice(stderr.lastIndexOf('{'), stderr.lastIndexOf('}') + 1)
  const j = JSON.parse(block) as Record<string, string>
  return { input_i: j.input_i, input_tp: j.input_tp, input_lra: j.input_lra, input_thresh: j.input_thresh, target_offset: j.target_offset }
}

/** Second pass: linear gain from the measurement. Single-pass loudnorm missed -14 by ~2 LU on real speech. */
export function loudnormFilter(s: LoudnessStats): string {
  return `loudnorm=${TARGET}:measured_I=${s.input_i}:measured_TP=${s.input_tp}:measured_LRA=${s.input_lra}:measured_thresh=${s.input_thresh}:offset=${s.target_offset}:linear=true`
}

export async function measureLoudness(file: string, cwd: string): Promise<LoudnessStats> {
  const { stderr } = await run('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-vn', '-af', `loudnorm=${TARGET}:print_format=json`, '-f', 'null', '-'], {
    cwd,
    maxBuffer: 16 * 1024 * 1024,
    windowsHide: true,
  })
  return parseLoudnorm(stderr)
}
