import { execFileSync } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { findFlashes, findOddFrames, qaGate, repairFrames } from './qagate.mjs'

const tmp = () => mkdtempSync(path.join(os.tmpdir(), 'qa-'))

describe('QA gate (owner 2026-11-24: "manchmal wird es schwarz, flackert")', () => {
  it('a flash is a jump that comes back within 3 frames; a cut to a held scene is not', () => {
    const y = [100, 100, 20, 100, 100, 100, 200, 200, 200, 200, 200]
    expect(findFlashes({ t: y.map((_, i) => i / 30), y })).toEqual([{ t: 2 / 30, jump: -80, back: 80, frames: 1 }])
  })
  it('an odd single frame is found, a cut is not', () => {
    const f = (v) => Buffer.alloc(16, v)
    expect(findOddFrames([f(10), f(10), f(200), f(12), f(12)]).map((o) => o.frame)).toEqual([2])
    expect(findOddFrames([f(10), f(10), f(200), f(200), f(200)])).toEqual([])
  })
  it('finds black and flash frames in a real file and repairs them with the frame before', async () => {
    const dir = tmp()
    const f = path.join(dir, 'g.mp4')
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=s=180x320:d=3:r=30', '-vf', "drawbox=c=black:t=fill:enable='between(n,40,42)',drawbox=c=white:t=fill:enable='eq(n,70)'", '-pix_fmt', 'yuv420p', f])
    const r = await qaGate(f, {})
    expect(r.ok).toBe(false)
    expect(r.black.length + r.flashes.length).toBeGreaterThanOrEqual(2)
    const fixed = await repairFrames(f, path.join(dir, 'fixed.mp4'), r)
    expect((await qaGate(fixed, {})).ok).toBe(true)
  }, 60_000)
  it('finds one frame of a huge crop as bright as the picture (cloud Just Cut 2026-11-28, 65.4 s) and repairs it', async () => {
    const dir = tmp()
    const f = path.join(dir, 'crop.mp4')
    // a still picture; frame 45 is a 2.2x crop of its corner (about the same brightness, other content)
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=s=180x320:d=3:r=30', '-vf', "split[a][b];[b]crop=82:146:0:0,scale=180:320[c];[a][c]overlay=enable='eq(n,45)'", '-pix_fmt', 'yuv420p', f])
    const r = await qaGate(f, {})
    expect(r.odd.map((o) => o.frame)).toEqual([45])
    const fixed = await repairFrames(f, path.join(dir, 'fixed.mp4'), r)
    const again = await qaGate(fixed, {})
    expect(again.ok).toBe(true)
  }, 60_000)
  it('black at the very end is cut off', async () => {
    const dir = tmp()
    const f = path.join(dir, 'tail.mp4')
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=s=180x320:d=3:r=30', '-vf', "drawbox=c=black:t=fill:enable='gte(n,88)'", '-pix_fmt', 'yuv420p', f])
    const r = await qaGate(f, {})
    expect(r.black.length).toBe(1)
    const fixed = await repairFrames(f, path.join(dir, 'fixed.mp4'), r)
    expect((await qaGate(fixed, {})).black).toEqual([])
  }, 60_000)
  it('the zoom budget of the plan is part of the gate', async () => {
    const dir = tmp()
    const f = path.join(dir, 'z.mp4')
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=s=90x160:d=1:r=30', '-pix_fmt', 'yuv420p', f])
    const seg = (a, b, z0, z1) => ({ a, b, z0, z1, ax0: 0.5, ax1: 0.5, ay0: 0.5, ay1: 0.5, ease: 'expo.out' })
    const bad = await qaGate(f, { zoom: { dur: 10, footage: { open: 'blur', track: [seg(0, 1, 1, 1.2), seg(1, 11, 1.2, 1.2)] } } })
    expect(bad.ok).toBe(false)
    expect(bad.reasons.join(' ')).toMatch(/Zoom/)
  }, 60_000)
})
