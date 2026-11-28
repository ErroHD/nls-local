import { describe, expect, it } from 'vitest'
import { tmpdir } from 'node:os'
import { assertDiskSpace, DiskFullError, freeBytes } from './disk'

describe('disk', () => {
  it('reports free bytes', async () => {
    expect(await freeBytes(tmpdir())).toBeGreaterThan(0)
  })

  it('throws DiskFullError below the minimum', async () => {
    await expect(assertDiskSpace(tmpdir(), Number.MAX_SAFE_INTEGER)).rejects.toBeInstanceOf(DiskFullError)
    await expect(assertDiskSpace(tmpdir(), 1)).resolves.toBeUndefined()
  })
})
