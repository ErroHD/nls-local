import { readdir, stat } from 'node:fs/promises'
import path from 'node:path'
import type { LibraryItem } from '../../shared/types'

/**
 * Stock clips the worker downloads (Pexels mp4) into a local folder. They are library items like
 * Drive clips, but always local: id `stock:<file name>`, folder `stock`, no download step.
 */
export const STOCK_PREFIX = 'stock:'
const MP4 = /\.mp4$/i
/** Separators, drive colons, wildcards, control characters: none of these in a plain file name. */
const UNSAFE = /[\\/:*?"<>|\u0000-\u001f]/

export const isStockId = (id: string): boolean => id.startsWith(STOCK_PREFIX)

/** The plain file name behind a stock id, or null for anything that could leave the folder. */
export function stockFileName(id: string): string | null {
  if (!isStockId(id)) return null
  const name = id.slice(STOCK_PREFIX.length)
  if (name.length < 5 || name.length > 200 || name.startsWith('.') || name.includes('..') || UNSAFE.test(name) || !MP4.test(name)) return null
  return name
}

export function stockPath(dir: string, id: string): string | null {
  const name = stockFileName(id)
  return name ? path.join(dir, name) : null
}

export function stockItem(file: string, size: number, modified: Date): LibraryItem {
  const name = path.basename(file)
  return {
    id: `${STOCK_PREFIX}${name}`,
    title: name,
    kind: 'video',
    thumb: null,
    modified: modified.toISOString(),
    folder: 'stock',
    size,
    oldLife: false,
    local: { state: 'local', path: file },
  }
}

/** Every mp4 file directly in `dir`, sorted by name; a missing folder lists nothing. */
export async function listStock(dir: string): Promise<LibraryItem[]> {
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => [])
  const items: LibraryItem[] = []
  for (const e of entries) {
    if (!e.isFile() || !stockFileName(`${STOCK_PREFIX}${e.name}`)) continue
    const file = path.join(dir, e.name)
    const st = await stat(file).catch(() => null)
    if (st) items.push(stockItem(file, st.size, st.mtime))
  }
  return items.sort((a, b) => a.title.localeCompare(b.title, 'de', { sensitivity: 'base' }))
}
