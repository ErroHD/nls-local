import { tmpdir } from 'node:os'
import { describe, expect, it } from 'vitest'
import { GB, diskReady, freeBytes, minFreeBytes } from './disk.mjs'

const stat = (free) => async () => ({ bavail: free / 4096, bsize: 4096 })

describe('disk guard', () => {
  it('needs 5 GB by default, WORKER_MIN_FREE_GB overrides', () => {
    expect(minFreeBytes({})).toBe(5 * GB)
    expect(minFreeBytes({ WORKER_MIN_FREE_GB: '12' })).toBe(12 * GB)
    expect(minFreeBytes({ WORKER_MIN_FREE_GB: 'x' })).toBe(5 * GB)
  })

  it('does not claim on a nearly full drive', async () => {
    expect(await diskReady([tmpdir()], { min: 5 * GB, stat: stat(0.8 * GB) })).toEqual({ ok: false, free: 0.8 * GB })
    expect((await diskReady([tmpdir()], { min: 5 * GB, stat: stat(47 * GB) })).ok).toBe(true)
  })

  it('skips missing folders and never blocks when nothing can be read', async () => {
    expect(await freeBytes(['/does/not/exist'], stat(1))).toBe(Infinity)
    expect((await diskReady([tmpdir()], { stat: async () => { throw new Error('x') } })).ok).toBe(true)
  })
})
