// Prepared clips ("mezzanine"): every library clip brought to 1080x1920 SDR once, with exactly the scale,
// crop and HDR -> SDR conversion Erik's cutter applies (tools/cut_segments.py), every source frame and its timing
// kept (120 fps slow-motion stays usable). The cutter then reads these small files instead of decoding
// the 4K / HDR iPhone originals for every cut of every video. Measured: the cut step was the largest Erik
// step (76 s of a 339 s render) on a library that is mostly 4K HEVC.
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { BT709, BT709_FLAGS, hdrToSdr, isHdr } from './color.mjs'

const W = 1080
const H = 1920
// Version of the HDR -> SDR conversion. A prepared HDR clip without this stamp beside it was made by an older one
// (mobius tone curve = orange cast, or none at all: the warm-up's HLG probe never matched until 2026-12-05) and is
// made again. SDR clips need no stamp: their conversion never changed.
export const MEZZ_TM = 'clip203-v1'

/**
 * The ffmpeg arguments for one prepared clip. `hdr` = the source's transfer when it is HDR ('arib-std-b67' = iPhone HLG,
 * 'smpte2084' = PQ); `true` means HLG; anything else = SDR.
 */
export function mezzArgs(src, out, hdr, threads = 0) {
  const th = threads > 0 ? ['-threads', String(threads)] : []
  const tr = hdr === true ? 'arib-std-b67' : hdr
  // every prepared clip ends labelled BT.709: ffmpeg 8 keeps a source's HLG / bt2020 frame tags over the -color_* flags
  const vf = `scale=${W}:${H}:force_original_aspect_ratio=increase:flags=bicubic:out_range=tv,crop=${W}:${H},${isHdr(tr) ? hdrToSdr(tr) : ''}setsar=1,format=yuv420p,${BT709}`
  return ['-v', 'error', '-y', ...th, '-i', src, '-an', '-vf', vf, '-fps_mode', 'passthrough',
    // near-transparent: one extra generation must not show after his own cut (CRF 17) and our final encode
    '-c:v', 'libx264', '-preset', 'fast', '-crf', '12', '-g', '30', ...th, ...BT709_FLAGS, out]
}

export const mezzPath = (mezzDir, file) => path.join(mezzDir, `${file}.mp4`)
const stampPath = (out) => `${out}.tm`

/** A prepared clip that is there and current (HDR sources: made with the conversion MEZZ_TM). */
export function mezzReady(out, hdr) {
  try {
    if (statSync(out).size <= 1000) return false
  } catch {
    return false
  }
  if (!isHdr(hdr === true ? 'arib-std-b67' : hdr)) return true
  try {
    return readFileSync(stampPath(out), 'utf8').trim() === MEZZ_TM
  } catch {
    return false
  }
}

function ffmpeg(args) {
  return new Promise((resolve, reject) => {
    const p = spawn('ffmpeg', args, { windowsHide: true })
    let err = ''
    p.stderr.on('data', (d) => (err = (err + d).slice(-2000)))
    p.on('error', reject)
    p.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg ${code}: ${err.trim().split('\n').pop()}`))))
  })
}

/**
 * Makes sure every file in `files` has a prepared copy in `mezzDir`. `info` is his clipinfo.json
 * (file -> { transfer }). Clips that fail stay unprepared: the cutter then reads the original as before.
 * Returns { made, failed }.
 */
export async function ensureMezz(files, { clipsDir, mezzDir, info, par = 4, threads = 0, log = () => {}, shouldStop = () => false }) {
  mkdirSync(mezzDir, { recursive: true })
  const tr = (f) => info[f]?.transfer
  const todo = [...new Set(files)].filter((f) => !mezzReady(mezzPath(mezzDir, f), tr(f)) && existsSync(path.join(clipsDir, f)))
  let made = 0
  let failed = 0
  const next = async () => {
    for (let f = todo.shift(); f && !shouldStop(); f = todo.shift()) {
      const out = mezzPath(mezzDir, f)
      const tmp = `${out}.tmp.mp4`
      try {
        await ffmpeg(mezzArgs(path.join(clipsDir, f), tmp, tr(f), threads))
        renameSync(tmp, out)
        if (isHdr(tr(f))) writeFileSync(stampPath(out), MEZZ_TM)
        made++
      } catch (e) {
        rmSync(tmp, { force: true })
        // an outdated HDR copy must not stay: the cutter would cut it in. Without it he reads the original and
        // converts it himself (tools/cut_segments.py, same conversion).
        if (isHdr(tr(f))) for (const x of [out, stampPath(out)]) rmSync(x, { force: true })
        failed++
        log(`  Clip vorbereiten übersprungen (${f}): ${e.message}`)
      }
    }
  }
  await Promise.all(Array.from({ length: Math.max(1, par) }, next))
  return { made, failed }
}

const CLIP_EXT = /\.(mp4|mov|m4v|mkv|webm)$/i
/** Prepared clips of the library: { done, total } (the status line "Clips vorbereitet: x/y"). */
export function clipCounts(clipsDir, mezzDir) {
  let files = []
  try { files = readdirSync(clipsDir).filter((f) => CLIP_EXT.test(f)) } catch { /* no library yet */ }
  const done = files.filter((f) => { try { return statSync(mezzPath(mezzDir, f)).size > 1000 } catch { return false } }).length
  return { done, total: files.length }
}

/** How often each clip was cut into a finished project (projects/<job>/cut.json). */
export function usageOrder(files, projectsDir) {
  const use = new Map()
  try {
    for (const d of readdirSync(projectsDir)) {
      try {
        for (const c of JSON.parse(readFileSync(path.join(projectsDir, d, 'cut.json'), 'utf8'))) use.set(c.file, (use.get(c.file) ?? 0) + 1)
      } catch { /* a project without a cut */ }
    }
  } catch { /* no projects yet */ }
  return [...files].sort((a, b) => (use.get(b) ?? 0) - (use.get(a) ?? 0) || a.localeCompare(b))
}

