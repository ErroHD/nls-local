import path from 'node:path'
import { warmProxy } from './render/proxy'
import { ensureModels, VAD_MODEL, WHISPER_MODEL } from './analyze/models'
import type { AnalyzeDeps, MediaDeps } from './analyze/run'
import { detectSilence } from './analyze/silence'
import { transcribe } from './analyze/transcribe'
import { createLibrary } from './drive/library'
import { parseLocalDirs } from './drive/localLibrary'
import { createHub } from './jobs/hub'
import { createQueue } from './jobs/queue'
import { canDecode, probe } from './media/probe'
import { stillPath } from './media/still'
import { ensureDirs, makeDirs, type Dirs } from './paths'
import { createStore } from './projects/store'
import { detectEncoder } from './render/encoder'
import { assertDiskSpace, freeBytes, MIN_FREE_BYTES } from './system/disk'
import { sweepStale } from './system/sweep'

const NOISE_DB = -35
const DISK_EVERY_MS = 15_000

export async function createContext(dirs: Dirs = makeDirs()) {
  await ensureDirs(dirs)
  // a second Studio on the same STUDIO_ROOT may be downloading right now: leave its fresh .part files alone
  await sweepStale(dirs, { partMinAgeMs: process.env.STUDIO_INSTANCE ? 30 * 60_000 : 0 })
  const hub = createHub()
  const library = createLibrary(
    dirs,
    // Stock clips are local from the start and never download, so they never raise this event.
    {
      onLocal: (it) => {
        if (it.folder === 'justcut') void warmJustCut(it.id)
        if (it.folder !== 'stock') hub.send({ type: 'download', id: it.id, folder: it.folder, local: it.local })
      },
    },
    fetch,
    { reserve: (bytes) => assertDiskSpace(dirs.root, MIN_FREE_BYTES + bytes), localDirs: parseLocalDirs(process.env.STUDIO_LOCAL_LIBRARY) },
  )
  // a Just Cut take that arrives (or is found at start) gets its 1080p / 30 fps proxy in idle time (render/proxy.ts); STUDIO_PROXY=0 = off
  async function warmJustCut(id: string): Promise<void> {
    if (process.env.STUDIO_PROXY === '0') return
    try {
      const file = await library.pathOf(id)
      const info = await probe(file)
      if (!info.hasVideo || info.isImage) return
      const [w, h] = info.width > info.height ? [1920, 1080] : [1080, 1920]
      warmProxy(file, { dir: path.join(dirs.cache, 'proxy'), w, h, hdr: info.hdr })
    } catch {
      /* no proxy: the job makes it, or cuts from the original */
    }
  }
  const store = createStore(dirs.projects)
  const queue = createQueue((job) => hub.send({ type: 'job', job }))
  const encoder = await detectEncoder()
  const media: MediaDeps = {
    item: library.get,
    pathOf: library.pathOf,
    probe,
    canDecode,
    still: (file) => stillPath(file, path.join(dirs.cache, 'stills')),
  }
  const analyzeDeps: AnalyzeDeps = {
    ...media,
    transcribe: (file, duration, onProgress) =>
      transcribe(file, {
        cacheDir: dirs.transcripts,
        modelPath: path.join(dirs.models, WHISPER_MODEL.file),
        vadPath: path.join(dirs.models, VAD_MODEL.file),
        duration,
        onProgress,
        // long takes are transcribed in parts at their long pauses, side by side (analyze/transcribe.ts)
        silences: (minSilence) => detectSilence(file, duration, { noiseDb: NOISE_DB, minSilence }),
      }),
    detectSilence: (file, duration, minSilence) => detectSilence(file, duration, { noiseDb: NOISE_DB, minSilence }),
    ensureModels: (onProgress) => ensureModels(dirs.models, onProgress),
  }
  const diskTimer = setInterval(() => {
    if (hub.size()) void freeBytes(dirs.root).then((free) => hub.send({ type: 'disk', free }))
  }, DISK_EVERY_MS)
  diskTimer.unref()
  // takes already on disk at start
  void library.list('justcut').then((items) => items.filter((i) => i.local?.state === 'local').forEach((i) => void warmJustCut(i.id))).catch(() => undefined)
  return { dirs, hub, library, store, queue, encoder, media, analyzeDeps }
}

export type AppContext = Awaited<ReturnType<typeof createContext>>
