import { statSync } from 'node:fs'
import { mkdir, readFile, readdir, rename, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import type { FolderKey, LibraryFolder, LibraryItem, LocalState } from '../../shared/types'
import { isStockId, listStock, stockItem, stockPath } from '../media/stock'
import type { Dirs } from '../paths'
import { fetchToFile, type Fetch } from '../net/fetchToFile'
import { downloadUrl, extFromDisposition, findLocal, localName, remoteSize } from './files'
import { scanLocal, type LocalDirs } from './localLibrary'
import { parseFolderHtml } from './parse'
import { SOURCES } from './sources'

const LIST_TTL_MS = 10 * 60 * 1000
const MAX_PARALLEL_DOWNLOADS = 2
const SIZE_WORKERS = 6
const OLD_LIFE = /^alte[rs]? (clip|video|bild)\b/i

export function isOldLife(title: string): boolean {
  return OLD_LIFE.test(title.trim())
}

export interface LibraryEvents {
  onLocal(item: LibraryItem): void
}

export interface LibraryOptions {
  /** Throws when `bytes` more would leave too little free space; checked before every file. */
  reserve?: (bytes: number) => Promise<void>
  /** NLS Local: folders are plain dirs on disk (STUDIO_LOCAL_LIBRARY), Google Drive is never asked. */
  localDirs?: LocalDirs | null
}

export function createLibrary(dirs: Dirs, events: LibraryEvents, fetchImpl: Fetch = fetch, opts: LibraryOptions = {}) {
  const listed = new Map<FolderKey, { at: number; items: LibraryItem[] }>()
  const byId = new Map<string, LibraryItem>()
  const inflight = new Map<string, Promise<void>>()
  const queue: { item: LibraryItem; done: () => void }[] = []
  const sizesFile = path.join(dirs.cache, 'sizes.json')
  let sizes: Record<string, number> | null = null
  let active = 0
  let reserved = 0

  async function loadSizes(): Promise<Record<string, number>> {
    if (!sizes) {
      try {
        sizes = JSON.parse(await readFile(sizesFile, 'utf8')) as Record<string, number>
      } catch {
        sizes = {}
      }
    }
    return sizes
  }

  async function fillSizes(items: LibraryItem[]): Promise<void> {
    const missing = items.filter((i) => i.size === null)
    let next = 0
    const worker = async () => {
      while (next < missing.length) {
        const it = missing[next++]
        it.size = await remoteSize(it.id, fetchImpl).catch(() => null)
      }
    }
    await Promise.all(Array.from({ length: SIZE_WORKERS }, worker))
    const known = await loadSizes()
    for (const i of items) if (i.size !== null) known[i.id] = i.size
    await mkdir(dirs.cache, { recursive: true })
    const tmp = `${sizesFile}.${process.pid}.tmp`
    await writeFile(tmp, JSON.stringify(known))
    await rename(tmp, sizesFile)
  }

  /** Stock clips are a local folder: listing always rescans it, `force` changes nothing. */
  async function listStockFolder(): Promise<LibraryItem[]> {
    const items = await listStock(dirs.stock)
    for (const id of [...byId.keys()]) if (isStockId(id)) byId.delete(id)
    for (const it of items) byId.set(it.id, it)
    return items
  }

  async function list(folder: LibraryFolder, force = false): Promise<LibraryItem[]> {
    if (folder === 'stock') return listStockFolder()
    if (opts.localDirs) {
      const items = await scanLocal(folder, opts.localDirs[folder] ?? [], isOldLife)
      for (const it of items) byId.set(it.id, it)
      listed.set(folder, { at: Date.now(), items })
      return items
    }
    const hit = listed.get(folder)
    if (hit && !force && Date.now() - hit.at < LIST_TTL_MS) return hit.items
    const source = SOURCES.find((s) => s.key === folder)
    if (!source) throw new Error(`Unbekannter Ordner: ${folder}`)
    const res = await fetchImpl(`https://drive.google.com/embeddedfolderview?id=${source.driveId}`)
    if (!res.ok) throw new Error(`Drive-Ordner „${source.label}“ nicht lesbar (HTTP ${res.status})`)
    const entries = parseFolderHtml(await res.text()).filter((e) => e.kind !== 'folder')
    const known = await loadSizes()
    const folderDir = path.join(dirs.media, folder)
    const items = await Promise.all(
      entries.map(async (e): Promise<LibraryItem> => {
        const prev = byId.get(e.id)
        const localPath = await findLocal(folderDir, e.id)
        let local: LocalState = { state: 'remote' }
        if (inflight.has(e.id) && prev) local = prev.local
        else if (localPath) local = { state: 'local', path: localPath }
        else if (prev?.local.state === 'error') local = prev.local
        const fresh: LibraryItem = {
          ...e,
          kind: folder === 'audios' || folder === 'kiaudios' ? 'audio' : e.kind,
          folder,
          size: known[e.id] ?? prev?.size ?? null,
          oldLife: isOldLife(e.title),
          local,
        }
        // A running download holds a reference to the old object; update it in place so its
        // progress and final state stay visible to get(), pathOf() and the next listing.
        return prev ? Object.assign(prev, fresh) : fresh
      }),
    )
    await fillSizes(items)
    for (const it of items) byId.set(it.id, it)
    listed.set(folder, { at: Date.now(), items })
    return items
  }

  function setLocal(it: LibraryItem, local: LocalState): void {
    it.local = local
    events.onLocal(it)
  }

  async function fetchOne(it: LibraryItem): Promise<void> {
    // `reserved` already holds this file plus every download still running: all of them must fit.
    await opts.reserve?.(reserved)
    const dir = path.join(dirs.media, it.folder)
    const file = await fetchToFile(
      downloadUrl(it.id),
      (res) => path.join(dir, localName(it.id, it.title, extFromDisposition(res.headers.get('content-disposition')))),
      (received, total) => setLocal(it, { state: 'downloading', received, total: total ?? it.size }),
      fetchImpl,
    )
    setLocal(it, { state: 'local', path: file })
  }

  function pump(): void {
    while (active < MAX_PARALLEL_DOWNLOADS && queue.length) {
      const job = queue.shift()!
      const it = job.item
      const claim = it.size ?? 0
      active++
      reserved += claim
      fetchOne(it)
        .catch((err: unknown) => setLocal(it, { state: 'error', message: err instanceof Error ? err.message : String(err) }))
        .finally(() => {
          active--
          reserved -= claim
          job.done()
          pump()
        })
    }
  }

  function download(ids: string[]): Promise<void> {
    const waits: Promise<void>[] = []
    for (const id of ids) {
      // Stock clips are already local: nothing to fetch.
      const it = isStockId(id) ? null : byId.get(id)
      if (!it || it.local.state === 'local') continue
      let p = inflight.get(id)
      if (!p) {
        setLocal(it, { state: 'downloading', received: 0, total: it.size })
        p = new Promise<void>((resolve) => queue.push({ item: it, done: resolve })).finally(() => inflight.delete(id))
        inflight.set(id, p)
      }
      waits.push(p)
    }
    pump()
    return Promise.all(waits).then(() => undefined)
  }

  /** A stock id resolves straight from the folder, listed or not; anything outside it is null. */
  function stockGet(id: string): LibraryItem | null {
    const file = stockPath(dirs.stock, id)
    if (!file) return null
    try {
      const st = statSync(file)
      return st.isFile() ? stockItem(file, st.size, st.mtime) : null
    } catch {
      return null
    }
  }

  function get(id: string): LibraryItem | null {
    if (isStockId(id)) return stockGet(id)
    return byId.get(id) ?? null
  }

  async function pathOf(id: string): Promise<string> {
    if (isStockId(id)) {
      const file = stockPath(dirs.stock, id)
      if (file && (await stat(file).then((s) => s.isFile(), () => false))) return file
      throw new Error(`„${id.slice(6)}“ liegt nicht im Stock-Ordner.`)
    }
    const it = byId.get(id)
    if (it?.local.state === 'local') return it.local.path
    for (const s of SOURCES) {
      const found = await findLocal(path.join(dirs.media, s.key), id)
      if (found) return found
    }
    throw new Error(`„${it?.title ?? id}“ liegt nicht lokal – erst laden.`)
  }

  async function thumb(id: string): Promise<string | null> {
    const file = path.join(dirs.thumbs, `${id}.jpg`)
    const cached = await readdir(dirs.thumbs).catch(() => [] as string[])
    if (cached.includes(`${id}.jpg`)) return file
    const it = byId.get(id)
    if (!it?.thumb) return null
    const url = it.thumb.replace(/=s\d+$/, '=s400')
    return fetchToFile(url, file, () => {}, fetchImpl).catch(() => null)
  }

  return { list, get, pathOf, download, thumb }
}

export type Library = ReturnType<typeof createLibrary>
