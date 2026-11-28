import { describe, expect, it } from 'vitest'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { tempRoot } from '../test/media'
import { isStockId, listStock, stockFileName, stockPath, STOCK_PREFIX } from './stock'

describe('stock clips', () => {
  it('accepts only plain mp4 file names behind the stock: prefix', () => {
    expect(STOCK_PREFIX).toBe('stock:')
    expect(stockFileName('stock:pexels 123 4k.mp4')).toBe('pexels 123 4k.mp4')
    expect(stockFileName('stock:Clip.MP4')).toBe('Clip.MP4')
    for (const bad of ['stock:../x.mp4', 'stock:..\\x.mp4', 'stock:a/b.mp4', 'stock:a\\b.mp4', 'stock:C:x.mp4', 'stock:.hidden.mp4', 'stock:', 'stock:..', 'stock:x.mov', 'stock:x.mp4\u0000', 'clip.mp4', `stock:${'a'.repeat(200)}.mp4`]) {
      expect(stockFileName(bad)).toBeNull()
    }
    expect(isStockId('stock:a.mp4')).toBe(true)
    expect(isStockId('1VHNZEVPflqO0Y8mt')).toBe(false)
  })

  it('resolves a valid id inside the folder and nothing else', () => {
    const dir = path.join('D:', 'stock')
    expect(stockPath(dir, 'stock:a.mp4')).toBe(path.join(dir, 'a.mp4'))
    expect(stockPath(dir, 'stock:../a.mp4')).toBeNull()
    expect(stockPath(dir, 'abc')).toBeNull()
  })

  it('lists the mp4 files of the folder as local library items', async () => {
    const dir = path.join(await tempRoot(), 'stock')
    await mkdir(path.join(dir, 'unter.mp4'), { recursive: true })
    await writeFile(path.join(dir, 'b clip.mp4'), 'xyz')
    await writeFile(path.join(dir, 'A.MP4'), 'x')
    await writeFile(path.join(dir, 'notiz.txt'), 'x')
    await writeFile(path.join(dir, 'halb.mp4.part'), 'x')
    const items = await listStock(dir)
    expect(items.map((i) => i.id)).toEqual(['stock:A.MP4', 'stock:b clip.mp4'])
    expect(items[1]).toMatchObject({
      id: 'stock:b clip.mp4', title: 'b clip.mp4', kind: 'video', folder: 'stock', thumb: null, size: 3, oldLife: false,
      local: { state: 'local', path: path.join(dir, 'b clip.mp4') },
    })
    expect(Number.isNaN(Date.parse(items[1].modified))).toBe(false)
  })

  it('lists nothing when the folder is missing', async () => {
    expect(await listStock(path.join(await tempRoot(), 'fehlt'))).toEqual([])
  })
})
