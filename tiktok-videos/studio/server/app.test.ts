import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { mkdir, writeFile } from 'node:fs/promises'
import type { Server } from 'node:http'
import path from 'node:path'
import type { AddressInfo } from 'node:net'
import type { JobState, Project } from '../shared/types'
import { createApp } from './app'
import { createContext, type AppContext } from './context'
import { makeDirs } from './paths'
import { tempRoot } from './test/media'

let ctx: AppContext
let server: Server
let base = ''

const json = (method: string, body?: unknown): RequestInit => ({
  method, headers: { 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body),
})

async function waitJob(id: string): Promise<JobState> {
  for (let i = 0; i < 100; i++) {
    const jobs = (await (await fetch(`${base}/api/jobs`)).json()) as JobState[]
    const j = jobs.find((x) => x.id === id)
    if (j && (j.status === 'done' || j.status === 'error')) return j
    await new Promise((r) => setTimeout(r, 50))
  }
  throw new Error('job did not finish')
}

beforeAll(async () => {
  ctx = await createContext(makeDirs(await tempRoot()))
  ctx.analyzeDeps.ensureModels = async () => false // never pull 574 MB inside a test
  server = createApp(ctx).listen(0)
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})

afterAll(() => {
  server.close()
})

describe('api', () => {
  it('answers /api/health', async () => {
    expect(await (await fetch(`${base}/api/health`)).json()).toEqual({ ok: true, app: 'tiktok-studio', ident: process.env.STUDIO_IDENT ?? '', root: ctx.dirs.root })
  })

  it('creates, edits and reads a project; server-owned fields stay put', async () => {
    const created = (await (await fetch(`${base}/api/projects`, json('POST', { name: 'Test', format: 'justcut' }))).json()) as Project
    const put = await fetch(`${base}/api/projects/${created.id}`, json('PUT', { hook: 'Hallo', renders: [{ file: 'evil' }] }))
    expect(put.status).toBe(200)
    const read = (await (await fetch(`${base}/api/projects/${created.id}`)).json()) as Project
    expect(read.hook).toBe('Hallo')
    expect(read.renders).toEqual([])
  })

  it('returns 404 for unknown projects and folders', async () => {
    const p = await fetch(`${base}/api/projects/p-x-0000`)
    expect(p.status).toBe(404)
    expect(await p.json()).toEqual({ error: 'Projekt nicht gefunden' })
    expect((await fetch(`${base}/api/library/nope`)).status).toBe(404)
  })

  it('runs analysis as a job and reports a readable failure', async () => {
    const created = (await (await fetch(`${base}/api/projects`, json('POST', { name: 'Leer', format: 'justcut' }))).json()) as Project
    const job = (await (await fetch(`${base}/api/projects/${created.id}/analyze`, json('POST'))).json()) as JobState
    const done = await waitJob(job.id)
    expect(done.status).toBe('error')
    expect(done.message).toMatch(/Keine Takes/)
  })

  it('lists the music folder', async () => {
    await writeFile(path.join(ctx.dirs.music, 'beat.mp3'), 'x')
    expect(await (await fetch(`${base}/api/music`)).json()).toEqual(['beat.mp3'])
  })

  it('lists the stock folder like a Drive folder and treats stock downloads as done', async () => {
    await mkdir(ctx.dirs.stock, { recursive: true })
    await writeFile(path.join(ctx.dirs.stock, 'pexels 1.mp4'), 'x')
    const items = (await (await fetch(`${base}/api/library/stock`)).json()) as { id: string; folder: string; local: { state: string } }[]
    expect(items.map((i) => [i.id, i.folder, i.local.state])).toEqual([['stock:pexels 1.mp4', 'stock', 'local']])
    await writeFile(path.join(ctx.dirs.stock, 'pexels 2.mp4'), 'x')
    const again = (await (await fetch(`${base}/api/library/stock?force=1`)).json()) as { id: string }[]
    expect(again.map((i) => i.id)).toEqual(['stock:pexels 1.mp4', 'stock:pexels 2.mp4'])
    const dl = await fetch(`${base}/api/download`, json('POST', { ids: ['stock:pexels 1.mp4'] }))
    expect(dl.status).toBe(202)
    expect(await dl.json()).toEqual({ ok: true })
  })

  it('lists the sound library with absolute paths, length and hit point per role', async () => {
    const body = (await (await fetch(`${base}/api/sfx`)).json()) as { dir: string; roles: Record<string, unknown[]> }
    expect(typeof body.dir).toBe('string')
    expect(Object.keys(body.roles)).toContain('shutter')
    expect(Object.values(body.roles).every(Array.isArray)).toBe(true)
  })

  it('reports free disk space', async () => {
    const d = (await (await fetch(`${base}/api/disk`)).json()) as { free: number }
    expect(d.free).toBeGreaterThan(0)
  })

  it('streams server-sent events', async () => {
    const ac = new AbortController()
    const res = await fetch(`${base}/api/events`, { signal: ac.signal })
    expect(res.headers.get('content-type')).toContain('text/event-stream')
    const { value } = await res.body!.getReader().read()
    expect(new TextDecoder().decode(value)).toContain(': ok')
    ac.abort()
  })
})
