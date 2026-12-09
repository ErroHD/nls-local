// The app outro at the end of a take (Erik 2026-12-08: "am Ende ist 'n CapCut-Logo ... das musst du rauscutten"): a
// black screen with a small logo (CapCut, InShot, VN ...) in the last seconds. The finished video is cut where that
// black tail starts, unless one of our own (dark) graphics stands there.

import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const run = promisify(execFile)
const WIN = 4

/** Black stretches from ffmpeg blackdetect output ([{ start, end }], seconds from the start of the scanned window). */
export function parseBlack(stderr) {
  return [...String(stderr).matchAll(/black_start:([\d.]+)\s+black_end:([\d.]+)/g)].map((m) => ({ start: Number(m[1]), end: Number(m[2]) }))
}

/** Where to cut (s) or null: a black stretch that runs to the end, >= 0.3 s, not under one of our graphics. */
export function outroCut(blacks, { dur, win = WIN, scenes = [] }) {
  const off = Math.max(0, dur - win)
  for (const b of blacks) {
    const a = off + b.start
    const e = off + b.end
    if (e < dur - 0.25 || e - a < 0.3) continue
    if (scenes.some((x) => x.start <= a + 0.1 && x.end > a)) return null
    return Math.round((a - 0.02) * 1000) / 1000
  }
  return null
}

/** Cuts the outro off `file` into `out` (near-lossless; the video is compressed once more afterwards). Returns the file. */
export async function trimOutro(file, out, { scenes = [], log = () => {} } = {}) {
  const { stdout } = await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file])
  const dur = Number(stdout.trim())
  if (!(dur > WIN + 1)) return file
  const { stderr } = await run('ffmpeg', ['-v', 'info', '-sseof', String(-WIN), '-i', file, '-vf', 'blackdetect=d=0.2:pic_th=0.88:pix_th=0.12', '-an', '-f', 'null', '-'], { maxBuffer: 16 * 1024 * 1024 })
  const cut = outroCut(parseBlack(stderr), { dur, scenes })
  if (cut == null) return file
  await run('ffmpeg', ['-v', 'error', '-y', '-i', file, '-t', String(cut), '-map', '0', '-c:v', 'libx264', '-crf', '12', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-movflags', '+faststart', out])
  log(`  Abspann-Logo am Ende weggeschnitten (${(dur - cut).toFixed(2)} s schwarz mit Logo)`)
  return out
}
