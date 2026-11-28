import path from 'node:path'
import express, { type NextFunction, type Request, type Response } from 'express'
import type { Project, Quality } from '../shared/types'
import type { AppContext } from './context'
import { isFolderKey } from './drive/sources'
import { listMusic } from './media/music'
import { isStockId } from './media/stock'
import { loadSfxLibrary, sfxDir } from './media/sfxLibrary'
import { startAnalyze, startRender } from './jobs/projectJobs'
import { applyEdits } from './projects/edits'
import { assertDiskSpace, DiskFullError, freeBytes } from './system/disk'

class HttpError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function mustProject(ctx: AppContext, id: string): Promise<Project> {
  const p = await ctx.store.get(id)
  if (!p) throw new HttpError(404, 'Projekt nicht gefunden')
  return p
}

function notBusy(ctx: AppContext, id: string): void {
  if (ctx.queue.busy(id)) throw new HttpError(409, 'Für dieses Video läuft schon ein Job')
}

export function createApp(ctx: AppContext) {
  const app = express()
  app.use(express.json({ limit: '2mb' }))

  // who answers here: NLS Local checks `ident` (STUDIO_IDENT, set by the server that started this Studio) so a worker
  // never renders through another install's Studio that happens to sit on the same port
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, app: 'tiktok-studio', ident: process.env.STUDIO_IDENT ?? '', root: ctx.dirs.root })
  })

  app.get('/api/library/:folder', async (req, res) => {
    const { folder } = req.params
    if (!isFolderKey(folder) && folder !== 'stock') throw new HttpError(404, 'Unbekannter Ordner')
    res.json(await ctx.library.list(folder, req.query.force === '1'))
  })

  app.get('/api/thumb/:id', async (req, res) => {
    const file = await ctx.library.thumb(req.params.id)
    if (!file) {
      res.status(404).end()
      return
    }
    res.set('cache-control', 'max-age=86400').sendFile(file)
  })

  app.post('/api/download', async (req, res) => {
    const ids: unknown = req.body?.ids
    if (!Array.isArray(ids) || !ids.every((i): i is string => typeof i === 'string')) throw new HttpError(400, 'ids fehlt')
    // Stock clips are local already; only Drive ids need room on the disk.
    const remote = ids.filter((id) => !isStockId(id))
    if (remote.length) {
      await assertDiskSpace(ctx.dirs.root)
      void ctx.library.download(remote)
    }
    res.status(202).json({ ok: true })
  })

  app.get('/api/music', async (_req, res) => {
    res.json(await listMusic(ctx.dirs.music))
  })

  /** The sound pack for the worker's graphic-synced effects: absolute paths, length cap and hit point. */
  app.get('/api/sfx', async (_req, res) => {
    const lib = await loadSfxLibrary()
    const roles = Object.fromEntries(Object.entries(lib).map(([role, files]) => [role, files.map((f) => ({ file: path.basename(f.path), ...f }))]))
    res.json({ dir: sfxDir(), roles })
  })

  app.get('/api/disk', async (_req, res) => {
    res.json({ free: await freeBytes(ctx.dirs.root) })
  })

  app.get('/api/projects', async (_req, res) => {
    res.json(await ctx.store.list())
  })

  app.post('/api/projects', async (req, res) => {
    const raw: unknown = req.body?.name
    const name = typeof raw === 'string' && raw.trim() ? raw.trim().slice(0, 80) : 'Neues Video'
    const format = req.body?.format === 'anonym' ? 'anonym' : 'justcut'
    res.status(201).json(await ctx.store.create(name, format))
  })

  app.get('/api/projects/:id', async (req, res) => {
    res.json(await mustProject(ctx, req.params.id))
  })

  app.put('/api/projects/:id', async (req, res) => {
    await mustProject(ctx, req.params.id)
    res.json(await ctx.store.update(req.params.id, (cur) => applyEdits(cur, req.body)))
  })

  app.post('/api/projects/:id/analyze', async (req, res) => {
    await mustProject(ctx, req.params.id)
    notBusy(ctx, req.params.id)
    res.status(202).json(startAnalyze(ctx, req.params.id))
  })

  app.post('/api/projects/:id/render', async (req, res) => {
    await mustProject(ctx, req.params.id)
    notBusy(ctx, req.params.id)
    await assertDiskSpace(ctx.dirs.root)
    const quality: Quality = req.body?.quality === 'final' ? 'final' : 'preview'
    res.status(202).json(startRender(ctx, req.params.id, quality))
  })

  app.get('/api/jobs', (_req, res) => {
    res.json(ctx.queue.list())
  })

  app.get('/api/events', async (_req, res) => {
    ctx.hub.add(res)
    res.write(`data: ${JSON.stringify({ type: 'disk', free: await freeBytes(ctx.dirs.root) })}\n\n`)
  })

  app.use('/files/media', express.static(ctx.dirs.media))
  app.use('/files/output', express.static(ctx.dirs.output))

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const status = err instanceof HttpError ? err.status : err instanceof DiskFullError ? 507 : 500
    res.status(status).json({ error: err instanceof Error ? err.message : String(err) })
  })

  return app
}
