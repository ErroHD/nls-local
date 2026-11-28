import { describe, expect, it } from 'vitest'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import type { LibraryItem } from '../../shared/types'
import { makeDirs } from '../paths'
import { tempRoot } from '../test/media'
import { createLibrary, isOldLife } from './library'
import { localIdentity, parseLocalDirs, scanLocal } from './localLibrary'

describe('local library (NLS Local)', () => {
  it('keeps Drive ids from <id>__<title> names and gives other files a stable id', () => {
    expect(localIdentity('1VHNZEVPflqO0Y8mt-Sr3B3Mm2cvzKQKx__IMG_1.mov')).toEqual({ id: '1VHNZEVPflqO0Y8mt-Sr3B3Mm2cvzKQKx', title: 'IMG_1.mov' })
    const a = localIdentity('Mein Take.mov')
    expect(a.title).toBe('Mein Take.mov')
    expect(a.id).toMatch(/^f[0-9a-f]{24}$/)
    expect(localIdentity('Mein Take.mov').id).toBe(a.id)
  })

  it('parses the folder map and ignores garbage', () => {
    expect(parseLocalDirs('{"justcut":["/a","/b"],"x":5}')).toEqual({ justcut: ['/a', '/b'] })
    expect(parseLocalDirs('nope')).toBeNull()
    expect(parseLocalDirs(undefined)).toBeNull()
  })

  it('lists media files of several dirs as local items, never asking Drive', async () => {
    const root = await tempRoot()
    const a = path.join(root, 'own')
    const b = path.join(root, 'pack')
    await mkdir(a, { recursive: true })
    await mkdir(b, { recursive: true })
    await writeFile(path.join(a, 'take.mov'), 'x')
    await writeFile(path.join(a, 'notes.txt'), 'x')
    await writeFile(path.join(a, 'half.mov.part'), 'x')
    await writeFile(path.join(b, 'ABCDEFGHIJKL__Alter Clip 1.mp4'), 'xy')
    const items = await scanLocal('anonym', [a, b, path.join(root, 'missing')], isOldLife)
    expect(items.map((i) => i.title).sort()).toEqual(['Alter Clip 1.mp4', 'take.mov'])
    const old = items.find((i) => i.id === 'ABCDEFGHIJKL')!
    expect(old.oldLife).toBe(true)
    expect(old.local).toEqual({ state: 'local', path: path.join(b, 'ABCDEFGHIJKL__Alter Clip 1.mp4') })

    const fetchImpl = (async () => {
      throw new Error('no network in local mode')
    }) as unknown as typeof fetch
    const lib = createLibrary(makeDirs(root), { onLocal: (_: LibraryItem) => undefined }, fetchImpl, { localDirs: { anonym: [a, b] } })
    const listed = await lib.list('anonym')
    expect(listed).toHaveLength(2)
    expect(await lib.list('fotos')).toEqual([])
    await lib.download(listed.map((i) => i.id))
    expect(await lib.pathOf('ABCDEFGHIJKL')).toBe(path.join(b, 'ABCDEFGHIJKL__Alter Clip 1.mp4'))
  })
})
