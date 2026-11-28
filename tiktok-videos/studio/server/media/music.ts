import { readdir, stat } from 'node:fs/promises'
import path from 'node:path'

const AUDIO = /\.(mp3|m4a|wav|aac|ogg|flac)$/i

/** A bare file name in the music folder — no separators, no dot-dot, an audio extension. */
export function isMusicName(name: unknown): name is string {
  return typeof name === 'string' && name.length < 200 && !/[\\/]/.test(name) && !name.includes('..') && AUDIO.test(name)
}

export async function listMusic(dir: string): Promise<string[]> {
  const names = await readdir(dir).catch(() => [] as string[])
  return names.filter(isMusicName).sort((a, b) => a.localeCompare(b, 'de', { sensitivity: 'base' }))
}

export async function musicPath(dir: string, name: string): Promise<string | null> {
  if (!isMusicName(name)) return null
  const file = path.join(dir, name)
  return (await stat(file).then((s) => s.isFile()).catch(() => false)) ? file : null
}
