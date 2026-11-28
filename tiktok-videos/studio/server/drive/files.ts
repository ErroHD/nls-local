import { readdir } from 'node:fs/promises'
import path from 'node:path'
import type { Fetch } from '../net/fetchToFile'

export const downloadUrl = (id: string) =>
  `https://drive.usercontent.google.com/download?id=${encodeURIComponent(id)}&export=download&confirm=t`

export function safeName(title: string): string {
  const cleaned = title
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[. ]+$/, '')
    .slice(0, 100)
  return cleaned || 'datei'
}

export function extFromDisposition(header: string | null): string {
  if (!header) return ''
  const star = /filename\*=UTF-8''([^;]+)/i.exec(header)
  const plain = /filename="?([^";]+)"?/i.exec(header)
  const name = star ? decodeURIComponent(star[1]) : (plain?.[1] ?? '')
  return path.extname(name).toLowerCase()
}

export function localName(id: string, title: string, ext: string): string {
  const own = path.extname(title)
  const hasOwn = own.length > 1 && own.length <= 5
  const base = hasOwn ? title.slice(0, -own.length) : title
  return `${id}__${safeName(base)}${ext || (hasOwn ? own.toLowerCase() : '')}`
}

export async function findLocal(folderDir: string, id: string): Promise<string | null> {
  const names = await readdir(folderDir).catch(() => [] as string[])
  const hit = names.find((n) => n.startsWith(`${id}__`) && !n.endsWith('.part'))
  return hit ? path.join(folderDir, hit) : null
}

export async function remoteSize(id: string, fetchImpl: Fetch = fetch): Promise<number | null> {
  const res = await fetchImpl(downloadUrl(id), { headers: { range: 'bytes=0-0' } })
  await res.body?.cancel()
  const m = /\/(\d+)\s*$/.exec(res.headers.get('content-range') ?? '')
  if (m) return Number(m[1])
  if ((res.headers.get('content-type') ?? '').startsWith('text/html')) return null
  const len = Number(res.headers.get('content-length'))
  return res.ok && len ? len : null
}
