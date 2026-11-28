import { describe, expect, it } from 'vitest'
import { execFile } from 'node:child_process'
import path from 'node:path'
import { promisify } from 'node:util'
import { makeTone, tempRoot } from '../test/media'
import { runFfmpeg } from './ffmpeg'
import { loudnormFilter, measureLoudness, parseLoudnorm } from './loudness'

const run = promisify(execFile)

const SAMPLE = `[Parsed_loudnorm_0 @ 0x1]
{
	"input_i" : "-27.31",
	"input_tp" : "-9.02",
	"input_lra" : "6.10",
	"input_thresh" : "-37.70",
	"output_i" : "-14.20",
	"output_tp" : "-1.50",
	"output_lra" : "5.00",
	"output_thresh" : "-24.50",
	"normalization_type" : "dynamic",
	"target_offset" : "0.20"
}`

async function integrated(file: string): Promise<number> {
  const { stderr } = await run('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'ebur128=framelog=quiet', '-f', 'null', '-'], { windowsHide: true })
  return Number(/I:\s+(-?[\d.]+) LUFS/.exec(stderr.slice(stderr.lastIndexOf('Summary')))?.[1])
}

describe('loudness', () => {
  it('reads the measurement block that loudnorm prints', () => {
    expect(parseLoudnorm(SAMPLE)).toEqual({ input_i: '-27.31', input_tp: '-9.02', input_lra: '6.10', input_thresh: '-37.70', target_offset: '0.20' })
  })

  it('builds a linear second-pass filter from the measurement', () => {
    expect(loudnormFilter(parseLoudnorm(SAMPLE))).toBe(
      'loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=-27.31:measured_TP=-9.02:measured_LRA=6.10:measured_thresh=-37.70:offset=0.20:linear=true',
    )
  })

  it('lands a quiet tone within 1 LU of -14 LUFS', async () => {
    const dir = await tempRoot()
    const quiet = path.join(dir, 'leise.m4a')
    await runFfmpeg(['-i', await makeTone(dir, 'ton.m4a', { dur: 6, speechy: true }), '-af', 'volume=-18dB', '-c:a', 'aac', quiet], { cwd: dir })
    const filter = loudnormFilter(await measureLoudness(quiet, dir))
    await runFfmpeg(['-i', quiet, '-af', `${filter},aresample=48000`, '-c:a', 'aac', 'laut.m4a'], { cwd: dir })
    expect(Math.abs((await integrated(path.join(dir, 'laut.m4a'))) + 14)).toBeLessThan(1)
  })
})
