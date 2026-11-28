import { statfs } from 'node:fs/promises'

export const MIN_FREE_BYTES = 2 * 1024 ** 3

export class DiskFullError extends Error {
  free: number
  constructor(free: number) {
    super(`Nur noch ${(free / 1e9).toFixed(1)} GB frei – mindestens 2 GB nötig. Erst Platz schaffen.`)
    this.free = free
  }
}

export async function freeBytes(dir: string): Promise<number> {
  const s = await statfs(dir)
  return s.bavail * s.bsize
}

export async function assertDiskSpace(dir: string, min = MIN_FREE_BYTES): Promise<void> {
  const free = await freeBytes(dir)
  if (free < min) throw new DiskFullError(free)
}
