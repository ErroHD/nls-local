import type { FolderKey, JobState, LibraryItem, Project, Quality } from '../../shared/types'

export type LibraryState = Record<FolderKey, LibraryItem[]>

async function json<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string }
    throw new Error(body.error ?? `Serverfehler (HTTP ${res.status})`)
  }
  return (await res.json()) as T
}

const send = (method: string, body?: unknown): RequestInit => ({
  method,
  headers: { 'content-type': 'application/json' },
  body: body === undefined ? undefined : JSON.stringify(body),
})

export const api = {
  library: (folder: FolderKey) => fetch(`/api/library/${folder}`).then(json<LibraryItem[]>),
  download: (ids: string[]) => fetch('/api/download', send('POST', { ids })).then(json<{ ok: true }>),
  disk: () => fetch('/api/disk').then(json<{ free: number }>),
  music: () => fetch('/api/music').then(json<string[]>),
  projects: () => fetch('/api/projects').then(json<Project[]>),
  createProject: (name: string, format: Project['format']) => fetch('/api/projects', send('POST', { name, format })).then(json<Project>),
  project: (id: string) => fetch(`/api/projects/${id}`).then(json<Project>),
  saveProject: (p: Project) => fetch(`/api/projects/${p.id}`, send('PUT', p)).then(json<Project>),
  analyze: (id: string) => fetch(`/api/projects/${id}/analyze`, send('POST')).then(json<JobState>),
  render: (id: string, quality: Quality) => fetch(`/api/projects/${id}/render`, send('POST', { quality })).then(json<JobState>),
  jobs: () => fetch('/api/jobs').then(json<JobState[]>),
}

export const thumbUrl = (id: string) => `/api/thumb/${encodeURIComponent(id)}`

export function mediaUrl(item: LibraryItem): string | null {
  if (item.local.state !== 'local') return null
  const name = item.local.path.split(/[\\/]/).pop() ?? ''
  return `/files/media/${item.folder}/${encodeURIComponent(name)}`
}
