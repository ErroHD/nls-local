import { describe, expect, test, vi } from 'vitest'
import { cleanupExpired } from './cleanup.mjs'

const rows = [
  { id: 'a', storage_path: 'x@y.de/a.mp4' },
  { id: 'b', storage_path: 'x@y.de/b.mp4' },
]

function fakeDb(expired = rows) {
  const order = []
  return {
    order,
    expired: vi.fn(async () => expired),
    removeObjects: vi.fn(async (p) => order.push(['files', p])),
    deleteJobs: vi.fn(async (ids) => order.push(['rows', ids])),
  }
}

describe('cleanupExpired', () => {
  test('deletes the files first, then the rows', async () => {
    const db = fakeDb()
    expect(await cleanupExpired(db, () => {})).toBe(2)
    expect(db.expired).toHaveBeenCalledWith(7)
    expect(db.order).toEqual([
      ['files', ['x@y.de/a.mp4', 'x@y.de/a.jpg', 'x@y.de/b.mp4', 'x@y.de/b.jpg']],
      ['rows', ['a', 'b']],
    ])
  })

  test('nothing expired: no deletes', async () => {
    const db = fakeDb([])
    expect(await cleanupExpired(db, () => {})).toBe(0)
    expect(db.removeObjects).not.toHaveBeenCalled()
    expect(db.deleteJobs).not.toHaveBeenCalled()
  })

  test('if deleting files fails the rows stay, so the next run retries', async () => {
    const db = fakeDb()
    db.removeObjects.mockRejectedValueOnce(new Error('storage down'))
    expect(await cleanupExpired(db, () => {})).toBe(0)
    expect(db.deleteJobs).not.toHaveBeenCalled()
  })
})
