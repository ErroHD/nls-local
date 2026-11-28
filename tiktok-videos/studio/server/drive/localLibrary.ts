import { createHash } from 'node:crypto'
import { readdir, stat } from 'node:fs/promises'
import path from 'node:path'
import type { EntryKind, FolderKey, LibraryItem } from '../../shared/types'

/**
 * NLS Local (one customer, no Google Drive): every library folder is one or more plain folders on disk.
 * STUDIO_LOCAL_LIBRARY = JSON { "<folder key>": ["<dir>", ...] }. Files keep the Drive naming `<id>__<title>` where
 * they came from Drive (the clip catalogues are keyed by those ids); any other file gets a stable id from its name.
 */
export type LocalDirs = Partial<Record<FolderKey, string[]>>

export function parseLocalDirs(raw: string | undefined): LocalDirs | null {
  if (!raw) return null
  try {
    const v = JSON.parse(raw) as Record<string, unknown>
    const out: LocalDirs = {}
    for (const [k, dirs] of Object.entries(v)) if (Array.isArray(dirs)) out[k as FolderKey] = dirs.filter((d): d is string => typeof d === 'string' && d.length > 0)
    return out
  } catch {
    return null
  }
}

const DRIVE_NAME = /^([A-Za-z0-9_-]{10,})__(.+)$/

export function localKind(name: string): EntryKind {
  const ext = name.toLowerCase().split('.').pop() ?? ''
  if (['mov', 'mp4', 'm4v', 'webm', 'mkv'].includes(ext)) return 'video'
  if (['heic', 'heif', 'jpg', 'jpeg', 'png', 'webp'].includes(ext)) return 'image'
  if (['m4a', 'mp3', 'wav', 'aac', 'ogg', 'flac'].includes(ext)) return 'audio'
  return 'other'
}

/** Id and title of a file: `<id>__<title>` keeps its id, anything else gets `f<sha1(name)>` (stable while the name stays). */
export function localIdentity(name: string): { id: string; title: string } {
  const m = DRIVE_NAME.exec(name)
  if (m) return { id: m[1], title: m[2] }
  return { id: `f${createHash('sha1').update(name).digest('hex').slice(0, 24)}`, title: name }
}

/** Every media file directly in the folder's dirs (no subfolders, no hidden or half-written files), newest first. */
export async function scanLocal(folder: FolderKey, dirs: string[], oldLife: (title: string) => boolean): Promise<LibraryItem[]> {
  const out: LibraryItem[] = []
  const seen = new Set<string>()
  for (const dir of dirs) {
    const names = await readdir(dir).catch(() => [] as string[])
    for (const name of names) {
      if (name.startsWith('.') || name.endsWith('.part') || name.endsWith('.tmp')) continue
      const kind = folder === 'audios' || folder === 'kiaudios' ? 'audio' : localKind(name)
      if (localKind(name) === 'other') continue
      const file = path.join(dir, name)
      const st = await stat(file).catch(() => null)
      if (!st?.isFile()) continue
      const { id, title } = localIdentity(name)
      if (seen.has(id)) continue
      seen.add(id)
      out.push({ id, title, kind, thumb: null, modified: st.mtime.toISOString(), folder, size: st.size, oldLife: oldLife(title), local: { state: 'local', path: file } })
    }
  }
  return out.sort((a, b) => b.modified.localeCompare(a.modified))
}
