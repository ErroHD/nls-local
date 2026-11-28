import { describe, expect, it } from 'vitest'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import type { LibraryItem, LocalState } from '../../shared/types'
import { makeDirs } from '../paths'
import { tempRoot } from '../test/media'
import type { Fetch } from '../net/fetchToFile'
import { createLibrary, isOldLife } from './library'

const html = await readFile(new URL('./__fixtures__/anonym.html', import.meta.url), 'utf8')
const BLOCKED = '1EoDi0IHKjTpsgaIXkgSQlLI1GdGrw3qO'

const fakeFetch = (async (input: string | URL | Request, init?: RequestInit) => {
  const url = String(input)
  if (url.includes('embeddedfolderview')) return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } })
  if (url.includes('drive.usercontent.google.com/download')) {
    const id = new URL(url).searchParams.get('id') ?? ''
    const body = new TextEncoder().encode(`data-${id}`)
    if (new Headers(init?.headers).get('range')) {
      return new Response(body.slice(0, 1), { status: 206, headers: { 'content-range': `bytes 0-0/${body.length}`, 'content-type': 'application/octet-stream' } })
    }
    if (id === BLOCKED) return new Response('<html>quota</html>', { headers: { 'content-type': 'text/html' } })
    return new Response(body, { headers: { 'content-length': String(body.length), 'content-type': 'video/quicktime', 'content-disposition': 'attachment; filename="clip.MOV"' } })
  }
  return new Response('nope', { status: 404 })
}) as Fetch

async function setup() {
  const dirs = makeDirs(await tempRoot())
  const seen: LocalState['state'][] = []
  const lib = createLibrary(dirs, { onLocal: (it: LibraryItem) => seen.push(it.local.state) }, fakeFetch)
  return { dirs, lib, seen }
}

describe('library', () => {
  it('lists files without folders, with sizes and old-life tags', async () => {
    const { lib } = await setup()
    const items = await lib.list('anonym')
    expect(items.length).toBeGreaterThan(85)
    expect(items.some((i) => i.kind === 'folder')).toBe(false)
    expect(items.every((i) => typeof i.size === 'number')).toBe(true)
    expect(items.filter((i) => i.oldLife).length).toBeGreaterThanOrEqual(4)
  })

  it('downloads into media/<folder> with a safe name and reports progress', async () => {
    const { dirs, lib, seen } = await setup()
    const items = await lib.list('anonym')
    const target = items.find((i) => i.title.startsWith('Altes Video von mir'))!
    await lib.download([target.id])
    const file = await lib.pathOf(target.id)
    expect(path.dirname(file)).toBe(path.join(dirs.media, 'anonym'))
    expect(path.basename(file)).toBe(`${target.id}__Altes Video von mir( wenn ich über mein altes Leben spreche -_ einsetzen).mov`)
    expect(await readFile(file, 'utf8')).toBe(`data-${target.id}`)
    expect(seen[0]).toBe('downloading')
    expect(seen.at(-1)).toBe('local')
  })

  it('marks HTML responses as error and leaves no file behind', async () => {
    const { dirs, lib } = await setup()
    await lib.list('anonym')
    await lib.download([BLOCKED])
    const item = lib.get(BLOCKED)!
    expect(item.local.state).toBe('error')
    expect(item.local.state === 'error' && item.local.message).toMatch(/Webseite/)
    const names = await readdir(path.join(dirs.media, 'anonym')).catch(() => [] as string[])
    expect(names.filter((n) => n.startsWith(BLOCKED))).toEqual([])
  })

  it('keeps one live item per id when the folder is re-listed during a download', async () => {
    const dirs = makeDirs(await tempRoot())
    let slowId = ''
    let release!: () => void
    const gate = new Promise<void>((r) => (release = r))
    const slowFetch = (async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input)
      const isFile = url.includes('drive.usercontent.google.com/download') && !new Headers(init?.headers).get('range')
      if (isFile && new URL(url).searchParams.get('id') === slowId) {
        const body = new ReadableStream<Uint8Array>({
          async start(c) {
            await gate
            c.enqueue(new TextEncoder().encode('slow'))
            c.close()
          },
        })
        return new Response(body, { headers: { 'content-type': 'video/quicktime', 'content-disposition': 'attachment; filename="a.mov"' } })
      }
      return fakeFetch(input, init)
    }) as Fetch
    const lib = createLibrary(dirs, { onLocal: () => {} }, slowFetch)
    slowId = (await lib.list('anonym'))[0].id
    const done = lib.download([slowId])
    await lib.list('anonym', true)
    release()
    await done
    expect(lib.get(slowId)!.local.state).toBe('local')
    expect((await lib.list('anonym', true)).find((i) => i.id === slowId)!.local.state).toBe('local')
  })

  it('refuses a download that would push the disk under the reserve', async () => {
    const dirs = makeDirs(await tempRoot())
    const asked: number[] = []
    const lib = createLibrary(dirs, { onLocal: () => {} }, fakeFetch, {
      reserve: async (bytes) => {
        asked.push(bytes)
        throw new Error('Nur noch 1,9 GB frei – mindestens 2 GB nötig.')
      },
    })
    const items = await lib.list('anonym')
    const target = items[0]
    await lib.download([target.id])
    expect(asked[0]).toBe(target.size)
    expect(lib.get(target.id)!.local).toEqual({ state: 'error', message: 'Nur noch 1,9 GB frei – mindestens 2 GB nötig.' })
    const names = await readdir(path.join(dirs.media, 'anonym')).catch(() => [] as string[])
    expect(names).toEqual([])
  })

  it('tags old-life titles', () => {
    expect(isOldLife('Alter Clip von mir')).toBe(true)
    expect(isOldLife('Altes Bild von mir')).toBe(true)
    expect(isOldLife('Altes Video von mir( wenn …)')).toBe(true)
    expect(isOldLife('IMG_0158.MOV')).toBe(false)
  })

  it('lists local stock clips, resolves them without a listing and never downloads them', async () => {
    const { dirs, lib, seen } = await setup()
    expect(dirs.stock).toBe(path.join(dirs.media, 'stock'))
    await mkdir(dirs.stock, { recursive: true })
    await writeFile(path.join(dirs.stock, 'pexels 4k.mp4'), 'x')
    const fresh = createLibrary(dirs, { onLocal: () => {} }, fakeFetch)
    // usable straight from a project, before anyone listed the folder
    expect(fresh.get('stock:pexels 4k.mp4')).toMatchObject({ folder: 'stock', kind: 'video', local: { state: 'local' } })
    expect(await fresh.pathOf('stock:pexels 4k.mp4')).toBe(path.join(dirs.stock, 'pexels 4k.mp4'))
    expect((await lib.list('stock')).map((i) => i.id)).toEqual(['stock:pexels 4k.mp4'])
    await writeFile(path.join(dirs.stock, 'neu.mp4'), 'x')
    expect((await lib.list('stock', true)).map((i) => i.id)).toEqual(['stock:neu.mp4', 'stock:pexels 4k.mp4'])
    await lib.download(['stock:neu.mp4', 'stock:fehlt.mp4'])
    expect(seen).toEqual([])
    expect(lib.get('stock:neu.mp4')!.local).toEqual({ state: 'local', path: path.join(dirs.stock, 'neu.mp4') })
  })

  it('refuses stock ids that leave the folder or name a missing file', async () => {
    const { dirs, lib } = await setup()
    await mkdir(dirs.stock, { recursive: true })
    await writeFile(path.join(dirs.media, 'geheim.mp4'), 'x')
    for (const id of ['stock:../geheim.mp4', String.raw`stock:..\geheim.mp4`, 'stock:fehlt.mp4']) {
      expect(lib.get(id)).toBeNull()
      await expect(lib.pathOf(id)).rejects.toThrow()
    }
  })
})
