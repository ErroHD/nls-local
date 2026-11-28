import { execFile } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import { afterAll } from 'vitest'

const run = promisify(execFile)
const created: string[] = []

// The disk this runs on is nearly full; every test file removes the media it rendered.
afterAll(async () => {
  await Promise.all(created.splice(0).map((d) => rm(d, { recursive: true, force: true })))
})

/** A fresh temp root whose path contains a space, like "Tiktok Videos". */
export async function tempRoot(): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), 'studio test '))
  created.push(dir)
  return dir
}

/** 2 s tone, 1 s silence, repeating — "speech" at [0,2], [3,5], … */
const SPEECHY = (dur: number) =>
  `aevalsrc=exprs='if(lt(mod(t\\,3)\\,2)\\,0.5*sin(2*PI*440*t)\\,0)':d=${dur}:s=48000`

export interface ClipOpts {
  w: number
  h: number
  dur: number
  audio?: 'tone' | 'speechy' | 'none'
  hlg?: boolean
  /** Frame rate of the source; default 30. */
  fps?: number
  /** Encode as HEVC (libx265) instead of H.264. */
  hevc?: boolean
}

export async function makeClip(dir: string, name: string, o: ClipOpts): Promise<string> {
  const out = path.join(dir, name)
  const args = ['-y', '-v', 'error', '-f', 'lavfi', '-i', `testsrc2=s=${o.w}x${o.h}:d=${o.dur}:r=${o.fps ?? 30}`]
  if (o.audio === 'tone') args.push('-f', 'lavfi', '-i', `sine=f=440:d=${o.dur}:sample_rate=48000`)
  if (o.audio === 'speechy') args.push('-f', 'lavfi', '-i', SPEECHY(o.dur))
  // ffmpeg 8 ignores -color_trc as an output option here; tagging the frames is what sticks.
  if (o.hlg) args.push('-vf', 'setparams=color_trc=arib-std-b67:color_primaries=bt2020:colorspace=bt2020nc')
  if (o.hevc) args.push('-c:v', 'libx265', '-preset', 'ultrafast', '-x265-params', 'log-level=error', '-tag:v', 'hvc1', '-pix_fmt', o.hlg ? 'yuv420p10le' : 'yuv420p')
  else args.push('-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p')
  if (o.audio && o.audio !== 'none') args.push('-c:a', 'aac', '-shortest')
  args.push(out)
  await run('ffmpeg', args, { windowsHide: true })
  return out
}

export async function makeTone(dir: string, name: string, o: { dur: number; speechy?: boolean }): Promise<string> {
  const out = path.join(dir, name)
  const src = o.speechy ? SPEECHY(o.dur) : `sine=f=440:d=${o.dur}:sample_rate=48000`
  await run('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', src, '-c:a', 'aac', out], { windowsHide: true })
  return out
}

export async function makeImage(dir: string, name: string, w: number, h: number): Promise<string> {
  const out = path.join(dir, name)
  await run('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', `testsrc2=s=${w}x${h}`, '-frames:v', '1', '-update', '1', out], { windowsHide: true })
  return out
}
