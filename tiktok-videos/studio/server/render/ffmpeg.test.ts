import { describe, expect, it } from 'vitest'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { tempRoot } from '../test/media'
import { detectEncoder, frameSize, videoArgs } from './encoder'
import { FfmpegError, runFfmpeg } from './ffmpeg'

describe('runFfmpeg', () => {
  it('reports monotonic progress up to 1', async () => {
    const dir = await tempRoot()
    const seen: number[] = []
    await runFfmpeg(['-f', 'lavfi', '-i', 'testsrc2=s=320x240:d=2:r=30', '-c:v', 'libx264', '-preset', 'ultrafast', 'a.mp4'], {
      cwd: dir,
      duration: 2,
      onProgress: (f) => seen.push(f),
    })
    expect(existsSync(path.join(dir, 'a.mp4'))).toBe(true)
    expect(seen.at(-1)).toBe(1)
    expect(seen.every((f, i) => i === 0 || f >= seen[i - 1])).toBe(true)
  })

  it('rejects with the stderr tail', async () => {
    const dir = await tempRoot()
    const err = await runFfmpeg(['-f', 'lavfi', '-i', 'testsrc2=d=1', '-vf', 'doesnotexist', 'b.mp4'], { cwd: dir }).catch((e: unknown) => e)
    expect(err).toBeInstanceOf(FfmpegError)
    expect((err as FfmpegError).log.join('\n')).toMatch(/doesnotexist/i)
  })
})

describe('encoder', () => {
  it('detects a working H.264 encoder', async () => {
    expect(['amf', 'x264']).toContain(await detectEncoder())
  })

  it('maps quality to frame size and encoder flags', () => {
    expect(frameSize('preview')).toEqual({ w: 540, h: 960 })
    expect(frameSize('final')).toEqual({ w: 1080, h: 1920 })
    expect(frameSize('final', 'portrait')).toEqual({ w: 1080, h: 1920 })
    expect(frameSize('final', 'landscape')).toEqual({ w: 1920, h: 1080 })
    expect(frameSize('preview', 'landscape')).toEqual({ w: 960, h: 540 })
    // the worker encodes the final again: veryfast four CRF steps finer by default, STUDIO_FAST_FINAL=0 = as before
    const was = process.env.STUDIO_FAST_FINAL
    delete process.env.STUDIO_FAST_FINAL
    expect(videoArgs('x264', 'final')).toEqual(['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16'])
    process.env.STUDIO_FAST_FINAL = '0'
    expect(videoArgs('x264', 'final')).toEqual(['-c:v', 'libx264', '-preset', 'medium', '-crf', '20'])
    if (was === undefined) delete process.env.STUDIO_FAST_FINAL
    else process.env.STUDIO_FAST_FINAL = was
    expect(videoArgs('amf', 'preview')[1]).toBe('h264_amf')
  })
})
