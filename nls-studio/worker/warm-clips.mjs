// Idle-time warm-up of the prepared clips (lib/mezz.mjs), run by the local server while no video renders
// (local/server.mjs, clipWarm). Incremental: clips that are done are skipped, so a killed run resumes where it stopped.
// Order: the clips earlier videos used most come first (the next jobs most likely pick them again), then the rest.
// Env: ERIK_CLIPS_DIR, ERIK_MEZZ_DIR, ERIK_PROJECTS_DIR; NLS_WARM_THREADS (default 2).
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { parseTransfer } from './lib/color.mjs'
import { ensureMezz, usageOrder } from './lib/mezz.mjs'

const clipsDir = process.env.ERIK_CLIPS_DIR
const mezzDir = process.env.ERIK_MEZZ_DIR
if (!clipsDir || !mezzDir || !existsSync(clipsDir)) process.exit(0)

// iPhone clips print "arib-std-b67," (side data adds a field): parseTransfer keeps the first field. The plain
// === 'arib-std-b67' this replaced never matched, so HLG clips were prepared without a tone map (2026-12-05).
const transferCache = new Map()
const transferOf = (f) => {
  if (!transferCache.has(f)) {
    let tr = ''
    try {
      tr = parseTransfer(execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=color_transfer', '-of', 'csv=p=0', path.join(clipsDir, f)], { encoding: 'utf8', windowsHide: true }))
    } catch { /* unreadable: treated as SDR, ffmpeg then fails on it and the clip stays unprepared */ }
    transferCache.set(f, tr)
  }
  return transferCache.get(f)
}

const files = usageOrder(readdirSync(clipsDir).filter((f) => /\.(mp4|mov|m4v|mkv|webm)$/i.test(f)), process.env.ERIK_PROJECTS_DIR ?? '')
const info = new Proxy({}, { get: (_, f) => ({ transfer: transferOf(String(f)) }) })
const r = await ensureMezz(files, { clipsDir, mezzDir, info, par: 1, threads: Number(process.env.NLS_WARM_THREADS) || 2, log: console.log })
console.log(`Clips vorbereitet: ${r.made} neu, ${r.failed} übersprungen`)
