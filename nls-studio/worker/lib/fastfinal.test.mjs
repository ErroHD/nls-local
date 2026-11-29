// The one-pass delivery encode on small machines (owner 2026-11-29: Just Cut in the cloud "VIEL zu lange").
import { execFileSync } from 'node:child_process'
import { mkdtempSync, statSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { fastFinal, fastFinalPreset, shrinkFast, videoBitrate } from './media.mjs'

describe('one-pass delivery encode', () => {
  it('on by default on every machine; NLS_FAST_FINAL=0 forces the two passes; the preset follows the cores', () => {
    expect(fastFinal({}, 4)).toBe(true)
    expect(fastFinal({}, 16)).toBe(true)
    expect(fastFinal({ NLS_FAST_FINAL: '0' }, 4)).toBe(false)
    expect(fastFinal({ NLS_FAST_FINAL: '1' }, 16)).toBe(true)
    expect(fastFinalPreset({}, 4)).toBe('veryfast')
    expect(fastFinalPreset({}, 16)).toBe('faster')
    expect(fastFinalPreset({ WORKER_CPUS: '4' }, 16)).toBe('veryfast')
  })
  it('hits the average bitrate of the two-pass encode', async () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'ff-'))
    const src = path.join(dir, 'src.mp4')
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=s=540x960:d=6:r=30', '-f', 'lavfi', '-i', 'sine=d=6', '-c:v', 'libx264', '-crf', '10', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', src])
    const out = await shrinkFast(src, 6, dir, 't')
    const bytes = statSync(out).size
    const expected = ((videoBitrate(6) + 128_000) * 6) / 8
    expect(bytes).toBeLessThan(expected * 1.15)
  }, 60_000)
})
