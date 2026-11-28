// A render writes several GB of intermediates. A job claimed on a nearly full drive fails half way with ENOSPC
// (2026-11-23: C: on the PC full, storytelling died with ffmpeg exit -28). The worker checks before it claims.
import { existsSync } from 'node:fs'
import { statfs } from 'node:fs/promises'

export const GB = 1024 ** 3

/** Free space required before a job is claimed: WORKER_MIN_FREE_GB, default 5 GB. */
export function minFreeBytes(env = process.env) {
  const n = Number(env.WORKER_MIN_FREE_GB)
  return (Number.isFinite(n) && n > 0 ? n : 5) * GB
}

/** Smallest free space over the given folders (the drives a render writes to). Folders that are missing are skipped. */
export async function freeBytes(dirs, stat = statfs) {
  let min = Infinity
  for (const d of new Set(dirs.filter(Boolean))) {
    if (!existsSync(d)) continue
    try {
      const s = await stat(d)
      min = Math.min(min, Number(s.bavail) * Number(s.bsize))
    } catch {
      // unreadable drive: not a reason to stop the worker
    }
  }
  return min
}

/** { ok, free } for the claim decision. */
export async function diskReady(dirs, { min = minFreeBytes(), stat = statfs } = {}) {
  const free = await freeBytes(dirs, stat)
  return { ok: !(free < min), free }
}
