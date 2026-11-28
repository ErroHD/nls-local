import type { DriveEntry, EntryKind } from '../../shared/types'

const ENTRY_RE =
  /<div class="flip-entry" id="entry-([^"]+)"[\s\S]*?<div class="flip-entry-last-modified"><div>([^<]*)<\/div><\/div><\/div>/g

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }

function decodeEntities(s: string): string {
  return s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, code: string) => {
    if (code[0] === '#') {
      const n = code[1] === 'x' || code[1] === 'X' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10)
      return Number.isFinite(n) ? String.fromCodePoint(n) : m
    }
    return NAMED[code.toLowerCase()] ?? m
  })
}

function kindOf(isFolder: boolean, typeIcon: string, title: string): EntryKind {
  if (isFolder) return 'folder'
  if (typeIcon === 'video' || typeIcon === 'image' || typeIcon === 'audio') return typeIcon
  const ext = title.toLowerCase().split('.').pop() ?? ''
  if (['mov', 'mp4', 'm4v', 'webm'].includes(ext)) return 'video'
  if (['heic', 'heif', 'jpg', 'jpeg', 'png', 'webp'].includes(ext)) return 'image'
  if (['m4a', 'mp3', 'wav', 'aac', 'ogg'].includes(ext)) return 'audio'
  return 'other'
}

export function parseFolderHtml(html: string): DriveEntry[] {
  const out: DriveEntry[] = []
  for (const m of html.matchAll(ENTRY_RE)) {
    const [block, id, modified] = m
    const title = decodeEntities(/<div class="flip-entry-title">([^<]*)<\/div>/.exec(block)?.[1] ?? '').trim()
    const thumbRaw = /<div class="flip-entry-thumb"><img src="([^"]+)"/.exec(block)?.[1]
    const typeIcon = /\/type\/([a-z]+)\//.exec(block)?.[1] ?? ''
    out.push({
      id,
      title,
      kind: kindOf(block.includes('/drive/folders/'), typeIcon, title),
      thumb: thumbRaw ? decodeEntities(thumbRaw) : null,
      modified: modified.trim(),
    })
  }
  return out
}
