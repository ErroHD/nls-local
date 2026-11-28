import { describe, expect, it } from 'vitest'
import { mkdir, readdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { ensureDirs, makeDirs } from '../paths'
import { tempRoot } from '../test/media'
import { sweepStale } from './sweep'

describe('sweepStale', () => {
  it('removes job folders and half downloads left by a crash, keeps finished files', async () => {
    const dirs = makeDirs(await tempRoot())
    await ensureDirs(dirs)
    await mkdir(path.join(dirs.jobs, 'p-x-0000-abc'), { recursive: true })
    await writeFile(path.join(dirs.jobs, 'p-x-0000-abc', 'take-0.mp4'), 'intermediate')
    await mkdir(path.join(dirs.media, 'anonym'), { recursive: true })
    await writeFile(path.join(dirs.media, 'anonym', 'ID1__clip.mov.part'), 'half')
    await writeFile(path.join(dirs.media, 'anonym', 'ID2__clip.mov'), 'whole')
    await writeFile(path.join(dirs.thumbs, 'ID3.jpg.part'), 'half')

    const freed = await sweepStale(dirs)

    expect(await readdir(dirs.jobs)).toEqual([])
    expect(await readdir(path.join(dirs.media, 'anonym'))).toEqual(['ID2__clip.mov'])
    expect(await readdir(dirs.thumbs)).toEqual([])
    expect(freed).toBe(3)
  })

  it('with partMinAgeMs keeps fresh half downloads of another Studio, still empties its own job folder', async () => {
    const dirs = makeDirs(await tempRoot(), { STUDIO_INSTANCE: '2' })
    await ensureDirs(dirs)
    expect(path.basename(dirs.jobs)).toBe('jobs-2')
    await mkdir(path.join(dirs.jobs, 'p-x-0000-abc'), { recursive: true })
    await mkdir(path.join(dirs.media, 'anonym'), { recursive: true })
    const part = path.join(dirs.media, 'anonym', 'ID1__clip.mov.123.part')
    await writeFile(part, 'half')

    const fresh = await sweepStale(dirs, { partMinAgeMs: 30 * 60_000 })
    expect(fresh).toBe(1)
    expect(await readdir(path.join(dirs.media, 'anonym'))).toEqual(['ID1__clip.mov.123.part'])

    const later = await sweepStale(dirs, { partMinAgeMs: 30 * 60_000, now: Date.now() + 31 * 60_000 })
    expect(later).toBe(1)
    expect(await readdir(path.join(dirs.media, 'anonym'))).toEqual([])
  })
})
