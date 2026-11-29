// Idle-time clip warm-up: order, counts, resuming.
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { clipCounts, ensureMezz, mezzArgs, usageOrder } from './mezz.mjs'

describe('clip warm-up', () => {
  it('most-used clips first, the rest by name', () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'wp-'))
    for (const [job, files] of [['a', ['b.mp4', 'c.mp4']], ['b', ['c.mp4']]]) {
      mkdirSync(path.join(dir, job))
      writeFileSync(path.join(dir, job, 'cut.json'), JSON.stringify(files.map((file) => ({ file }))))
    }
    mkdirSync(path.join(dir, 'broken'))
    expect(usageOrder(['a.mp4', 'b.mp4', 'c.mp4', 'd.mp4'], dir)).toEqual(['c.mp4', 'b.mp4', 'a.mp4', 'd.mp4'])
    expect(usageOrder(['b.mp4', 'a.mp4'], path.join(dir, 'nope'))).toEqual(['a.mp4', 'b.mp4'])
  })
  it('limits threads when asked, none otherwise', () => {
    expect(mezzArgs('i.mp4', 'o.mp4', false, 2).filter((x) => x === '-threads')).toHaveLength(2)
    expect(mezzArgs('i.mp4', 'o.mp4', false)).not.toContain('-threads')
  })
  it('counts prepared clips and resumes: finished clips are skipped, a stop request leaves the rest', async () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'wc-'))
    const clips = path.join(dir, 'clips')
    const mezz = path.join(dir, 'mezz')
    mkdirSync(clips)
    for (const n of ['a', 'b']) execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=s=320x568:d=1:r=30', '-pix_fmt', 'yuv420p', path.join(clips, `${n}.mp4`)])
    expect(clipCounts(clips, mezz)).toEqual({ done: 0, total: 2 })
    const first = await ensureMezz(['a.mp4', 'b.mp4'], { clipsDir: clips, mezzDir: mezz, info: {}, par: 1, threads: 2, shouldStop: () => false })
    expect(first.made).toBe(2)
    expect(clipCounts(clips, mezz)).toEqual({ done: 2, total: 2 })
    const again = await ensureMezz(['a.mp4', 'b.mp4'], { clipsDir: clips, mezzDir: mezz, info: {}, par: 1 })
    expect(again.made).toBe(0)
    const stopped = await ensureMezz(['a.mp4'], { clipsDir: clips, mezzDir: path.join(dir, 'm2'), info: {}, par: 1, shouldStop: () => true })
    expect(stopped.made).toBe(0)
  }, 60_000)
})
