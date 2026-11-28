import { randomBytes } from 'node:crypto'
import { mkdir, readFile, readdir, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { defaultProject } from '../../shared/project'
import type { Format, Project } from '../../shared/types'

const ID_RE = /^p-[a-z0-9]+-[a-f0-9]{4}$/

export function createStore(dir: string) {
  const file = (id: string) => path.join(dir, `${id}.json`)
  const locks = new Map<string, Promise<unknown>>()

  async function write(p: Project): Promise<Project> {
    await mkdir(dir, { recursive: true })
    const tmp = `${file(p.id)}.tmp`
    await writeFile(tmp, JSON.stringify(p, null, 2))
    await rename(tmp, file(p.id))
    return p
  }

  async function get(id: string): Promise<Project | null> {
    if (!ID_RE.test(id)) return null
    try {
      return JSON.parse(await readFile(file(id), 'utf8')) as Project
    } catch {
      return null
    }
  }

  async function list(): Promise<Project[]> {
    const names = await readdir(dir).catch(() => [] as string[])
    const all = await Promise.all(names.filter((n) => n.endsWith('.json')).map((n) => get(n.slice(0, -5))))
    return all.filter((p): p is Project => p !== null).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  }

  async function create(name: string, format: Format): Promise<Project> {
    const id = `p-${Date.now().toString(36)}-${randomBytes(2).toString('hex')}`
    return write(defaultProject(id, name, format))
  }

  function update(id: string, mutate: (p: Project) => Project, opts: { touch?: boolean } = {}): Promise<Project> {
    const prev = locks.get(id) ?? Promise.resolve()
    const next = prev.then(async () => {
      const cur = await get(id)
      if (!cur) throw new Error(`Projekt ${id} nicht gefunden`)
      const changed = mutate(cur)
      return write({ ...changed, id: cur.id, createdAt: cur.createdAt, updatedAt: opts.touch === false ? cur.updatedAt : new Date().toISOString() })
    })
    locks.set(id, next.catch(() => undefined))
    return next
  }

  return { list, get, create, update }
}

export type Store = ReturnType<typeof createStore>
