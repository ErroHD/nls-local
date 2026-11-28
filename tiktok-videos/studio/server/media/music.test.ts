import { describe, expect, it } from 'vitest'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { tempRoot } from '../test/media'
import { isMusicName, listMusic, musicPath } from './music'

describe('music folder', () => {
  it('lists audio files only, sorted', async () => {
    const dir = path.join(await tempRoot(), 'musik')
    await mkdir(dir, { recursive: true })
    for (const n of ['Zeta.mp3', 'alpha.m4a', 'notiz.txt', 'beat.wav']) await writeFile(path.join(dir, n), 'x')
    expect(await listMusic(dir)).toEqual(['alpha.m4a', 'beat.wav', 'Zeta.mp3'])
    expect(await listMusic(path.join(dir, 'fehlt'))).toEqual([])
  })

  it('resolves only plain file names that exist', async () => {
    const dir = path.join(await tempRoot(), 'musik')
    await mkdir(dir, { recursive: true })
    await writeFile(path.join(dir, 'beat.mp3'), 'x')
    expect(await musicPath(dir, 'beat.mp3')).toBe(path.join(dir, 'beat.mp3'))
    expect(await musicPath(dir, 'fehlt.mp3')).toBeNull()
    expect(await musicPath(dir, '../beat.mp3')).toBeNull()
    expect(isMusicName('..\\x.mp3')).toBe(false)
    expect(isMusicName('notiz.txt')).toBe(false)
    expect(isMusicName('Mein Beat (slow).mp3')).toBe(true)
  })
})
