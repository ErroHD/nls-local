// The render speed-ups (2026-11-09): every piece must leave the picture exactly as the slow path drew it.
import { describe, expect, it } from 'vitest'
import { busyWindows, parallelism, passPlan, pieceRanges, segmentMismatch } from './erik.mjs'
import { laneCuts, pagesFor } from './motion.mjs'
import { finalEncodeArgs, videoBitrate } from './media.mjs'
import { mezzArgs } from './mezz.mjs'

describe('overlay lanes (parallel Chrome)', () => {
  const times = Array.from({ length: 600 }, (_, f) => f / 60)
  it('splits only where every visible scene starts', () => {
    const scenes = [
      { start: 0, end: 2.5 },
      { start: 2.5, end: 6 },
      { start: 6.2, end: 9.9 },
    ]
    const cuts = laneCuts(times, scenes, 4)
    expect(cuts[0]).toBe(0)
    for (const i of cuts.slice(1)) {
      const on = (s, t) => t >= s.start - 1e-6 && t <= s.end + 1e-6
      for (const s of scenes) expect(on(s, times[i]) && on(s, times[i - 1])).toBe(false)
    }
  })
  it('one lane when asked for one or nothing can be split', () => {
    expect(laneCuts(times, [{ start: 0, end: 10 }], 6)).toEqual([0])
    expect(laneCuts(times, [], 1)).toEqual([0])
  })
  it('lane count from MOTION_PAGES or half the cores, at most 8', () => {
    const big = 64 * 1024 ** 3
    expect(pagesFor({ MOTION_PAGES: '3' }, 16, big)).toBe(3)
    expect(pagesFor({}, 16, big)).toBe(8)
    expect(pagesFor({}, 4, big)).toBe(2)
    expect(pagesFor({}, 64, big)).toBe(8)
  })
  it('one lane per 4 GB of memory, at least one (8 GB Mac swapped with three)', () => {
    expect(pagesFor({}, 8, 8 * 1024 ** 3)).toBe(2)
    expect(pagesFor({}, 8, 2 * 1024 ** 3)).toBe(1)
    expect(pagesFor({ MOTION_PAGES: '3' }, 8, 8 * 1024 ** 3)).toBe(3)
  })
})

describe('Erik effects pass', () => {
  it('parallelism from ERIK_PAR or cores minus two, 3 to 12', () => {
    expect(parallelism({ ERIK_PAR: '5' }, 16)).toBe(5)
    expect(parallelism({}, 16)).toBe(12)
    expect(parallelism({}, 4)).toBe(3)
  })
  it('piece ranges cover every frame once and keep the hook whole', () => {
    const r = pieceRanges(5950, 12, 3.2)
    expect(r[0][0]).toBe(0)
    expect(r.at(-1)[1]).toBe(5950)
    for (let i = 1; i < r.length; i++) expect(r[i][0]).toBe(r[i - 1][1])
    expect(r[0][1]).toBeGreaterThanOrEqual(Math.ceil(3.2 * 60) + 1)
  })
  it('busy windows: hook, flashes, inserts, captions unless hidden', () => {
    const project = { hook: { end: 1, impacts: [5], cuts: [7] }, inserts: [{ t0: 10, t1: 12 }], hide_caps: [[20, 30]] }
    const chunks = [[{ s: 21, e: 22 }], [{ s: 40, e: 41 }]]
    const w = busyWindows(project, chunks)
    expect(w).toContainEqual([0, 1])
    expect(w).toContainEqual([5, 5.4])
    expect(w).toContainEqual([7, 7.06])
    expect(w).toContainEqual([10, 12])
    expect(w.some(([a]) => a === 20.95)).toBe(false) // hidden chunk
    expect(w.some(([a]) => Math.abs(a - 39.95) < 1e-9)).toBe(true)
  })
  it('copies quiet segments, renders busy runs, order covers the whole video', () => {
    const segFrames = [120, 120, 120, 120, 120]
    const plan = passPlan({ segFrames, frames: 600, busy: [[0, 0.5], [6.5, 7]], par: 4 })
    expect(plan.copied).toBe(3)
    let k = 0
    for (const x of plan.order) {
      if (x.seg != null) k += segFrames[x.seg]
      else {
        expect(x.range[0]).toBe(k)
        k = x.range[1]
      }
    }
    expect(k).toBe(600)
  })
  it('a segment with a foreign header is rendered, not copied', () => {
    const plan = passPlan({ segFrames: [120, 120], frames: 240, busy: [], par: 2, forceRender: [false, true] })
    expect(plan.copied).toBe(1)
    expect(plan.renders).toEqual([[120, 240]])
  })
  it('renders everything when the segments do not add up', () => {
    const plan = passPlan({ segFrames: [100, 100], frames: 240, busy: [], par: 2 })
    expect(plan.copied).toBe(0)
    expect(plan.renders.at(-1)[1]).toBe(240)
  })
  it('header check: colour tags and codec header bytes', () => {
    const good = { sample_aspect_ratio: '1:1', color_range: 'tv', color_space: 'bt709', color_transfer: 'bt709', color_primaries: 'bt709', extradata_hash: 'MD5:a' }
    expect(segmentMismatch([good, good, { ...good, color_transfer: 'iec61966-2-1' }, { ...good, color_range: 'pc' }, { ...good, extradata_hash: 'MD5:b' }, null])).toEqual([false, false, true, true, true, true])
  })
})

describe('encoding', () => {
  it('final encode caps at the shrink bitrate minus the larger audio', () => {
    const a = finalEncodeArgs(99)
    const max = Number(a[a.indexOf('-maxrate') + 1])
    expect(max).toBe(videoBitrate(99) - 64_000)
    expect(a).toContain('medium')
  })
  it('prepared clips: TV range, every source frame kept, tone map only for HLG', () => {
    const sdr = mezzArgs('in.mov', 'out.mp4', false)
    const hlg = mezzArgs('in.mov', 'out.mp4', true)
    expect(sdr.join(' ')).toContain('out_range=tv')
    expect(sdr).toContain('passthrough')
    expect(sdr.join(' ')).not.toContain('tonemap')
    expect(hlg.join(' ')).toContain('tonemap')
  })
})
