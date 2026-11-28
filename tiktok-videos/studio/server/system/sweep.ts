import { readdir, rm, stat } from 'node:fs/promises'
import path from 'node:path'
import type { Dirs } from '../paths'

const list = (dir: string) => readdir(dir, { withFileTypes: true }).catch(() => [])

export interface SweepOpts {
  /**
   * Half downloads younger than this stay. 0 on the PC (one Studio: nothing can be in flight at start-up);
   * on a render server several Studios share the media folder, and a running download keeps its .part fresh.
   */
  partMinAgeMs?: number
  now?: number
}

/**
 * Runs once at startup, when no job or download of this Studio can be in flight: a crash or a closed console
 * window leaves render intermediates and .part files behind, and the disk is nearly full.
 * Returns how many entries were removed.
 */
export async function sweepStale(dirs: Dirs, opts: SweepOpts = {}): Promise<number> {
  const { partMinAgeMs = 0, now = Date.now() } = opts
  const stale = async (p: string) => partMinAgeMs <= 0 || now - (await stat(p).then((s) => s.mtimeMs, () => now)) >= partMinAgeMs
  const doomed: string[] = []
  for (const e of await list(dirs.jobs)) doomed.push(path.join(dirs.jobs, e.name))
  const parts: string[] = []
  for (const e of await list(dirs.thumbs)) if (e.name.endsWith('.part')) parts.push(path.join(dirs.thumbs, e.name))
  for (const folder of await list(dirs.media)) {
    if (!folder.isDirectory()) continue
    const dir = path.join(dirs.media, folder.name)
    for (const e of await list(dir)) if (e.name.endsWith('.part')) parts.push(path.join(dir, e.name))
  }
  for (const p of parts) if (await stale(p)) doomed.push(p)
  await Promise.all(doomed.map((p) => rm(p, { recursive: true, force: true })))
  return doomed.length
}
