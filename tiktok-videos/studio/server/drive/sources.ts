import type { FolderKey } from '../../shared/types'

export interface SourceFolder {
  key: FolderKey
  label: string
  driveId: string
}

/** "Audios" is a subfolder of "Anonyme Videos Strategie"; it is listed by its own id. */
export const SOURCES: SourceFolder[] = [
  { key: 'justcut', label: 'Just cut', driveId: '19Aij1NpQ0mRvfzcwwZ8p2rro6ZOaJy9S' },
  { key: 'anonym', label: 'Anonym', driveId: '1VHNZEVPflqO0Y8mt-Sr3B3Mm2cvzKQKx' },
  { key: 'audios', label: 'Audios', driveId: '1PevZzeQsHJkCkyhMrIZrKbF2lZfGNf9C' },
  { key: 'fotos', label: 'Fotos', driveId: '1V-U-lM5dwGyF9CjZcdn4-jpvQZ0I3zcP' },
  // Erik's KI-Story narrator voices (KI-Audio 1-10 ...): only listed when the Drive folder id is set
  // (KI_AUDIOS_DRIVE_ID in the worker's .env; the worker starts the Studio with its environment).
  ...(process.env.KI_AUDIOS_DRIVE_ID ? [{ key: 'kiaudios' as const, label: 'KI-Audios', driveId: process.env.KI_AUDIOS_DRIVE_ID }] : []),
]

export function isFolderKey(v: unknown): v is FolderKey {
  return SOURCES.some((s) => s.key === v)
}
