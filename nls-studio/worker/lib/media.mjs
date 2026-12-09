import { spawn } from 'node:child_process'
import { rm, stat } from 'node:fs/promises'
import { availableParallelism } from 'node:os'
import path from 'node:path'
import { BT709_FLAGS } from './color.mjs'
import { UserError } from './select.mjs'

export const MB = 1024 * 1024
/** Above this the file is re-encoded; the bucket itself allows 50 MB. Kept small (user 2026-11-08, "7 Tage ok")
 *  so a week of videos fits Supabase's free 1 GB; TikTok re-encodes to about 2 Mbit/s anyway. */
export const CAP_BYTES = 20 * MB
export const TARGET_BYTES = 18 * MB
/** Long videos never drop below this video bitrate: they come out larger than TARGET_BYTES instead of soft. */
const MIN_VIDEO_BPS = 1_000_000 // was 2 Mbit/s: videos over ~80 s could not fit 20 MB (24.5 MB at 93 s, 2026-11-16)
export const HARD_LIMIT = 50 * MB
const AUDIO_BPS = 128_000

/**
 * High quality on the customer's own disk (Erik 2026-12-08: "Die Qualität ist sehr oft schlecht ... in wirklich guter
 * Qualität"): NLS Local keeps the videos on his Mac, so no 20 MB upload cap there; the video goes out at ~12 Mbit/s
 * (CRF 16 in the one-pass encode). NLS_QUALITY=small brings the cap back.
 */
export const highQuality = (env = process.env) => env.NLS_LOCAL === '1' && env.NLS_QUALITY !== 'small'
export const HQ_VIDEO_BPS = 12_000_000
/** Above this the finished file is re-encoded (high quality: only far above 12 Mbit/s). */
export const capBytes = (duration, env = process.env) => (highQuality(env) ? Math.ceil((Number(duration) * (HQ_VIDEO_BPS * 1.4 + 192_000)) / 8) : CAP_BYTES)

function run(cmd, args, cwd) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { cwd, windowsHide: true })
    let out = ''
    let err = ''
    p.stdout.on('data', (d) => (out += d))
    p.stderr.on('data', (d) => {
      err += d
      if (err.length > 8000) err = err.slice(-4000)
    })
    p.on('error', () => reject(new UserError(`${cmd} nicht gefunden`)))
    p.on('close', (code) => (code === 0 ? resolve(out) : reject(new Error(`${cmd} Code ${code}: ${err.trim().split(/\r?\n/).pop()}`))))
  })
}

export async function probeDuration(file) {
  const out = await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', file])
  const d = Number.parseFloat(out.trim())
  if (!Number.isFinite(d) || d <= 0) throw new UserError('Videolänge nicht lesbar')
  return d
}

export async function sizeOf(file) {
  return (await stat(file)).size
}

/** Video bitrate so video + 128k AAC lands near TARGET_BYTES; 3 % kept back for container overhead. */
export function videoBitrate(duration, target = TARGET_BYTES) {
  if (highQuality() && target === TARGET_BYTES) return HQ_VIDEO_BPS
  const total = (target * 8 * 0.97) / duration
  return Math.max(MIN_VIDEO_BPS, Math.floor(total - AUDIO_BPS))
}

/**
 * Encoder settings for writing the final file in one pass (the overlay composite), instead of a fast
 * intermediate plus a two-pass re-encode: CRF 20 capped at the shrink bitrate, preset medium. Measured on a
 * 99 s Storytelling video: SSIM 0.968 against 0.970 for the two passes, same size, about 30 s faster.
 * `audioBps` is what the composite spends on audio (192k AAC), taken off the video budget.
 */
export function finalEncodeArgs(duration, audioBps = 192_000) {
  if (highQuality()) return ['-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-maxrate', String(Math.round(HQ_VIDEO_BPS * 1.4)), '-bufsize', String(HQ_VIDEO_BPS * 3), '-pix_fmt', 'yuv420p', ...BT709_FLAGS]
  const bv = videoBitrate(duration) - Math.max(0, audioBps - AUDIO_BPS)
  return ['-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-maxrate', String(bv), '-bufsize', String(bv * 2), '-pix_fmt', 'yuv420p', ...BT709_FLAGS]
}

/**
 * Two-pass H.264 at a bitrate computed from the duration. Resolution stays as rendered (1080x1920).
 * Returns the path of the new file; the caller deletes it after upload.
 */
export async function shrink(input, duration, workDir, tag) {
  const out = path.join(workDir, `${tag}-klein.mp4`)
  const passlog = path.join(workDir, `${tag}-2pass`)
  const bv = String(videoBitrate(duration))
  const common = ['-y', '-hide_banner', '-loglevel', 'error', '-i', input, '-c:v', 'libx264', '-preset', 'slow', '-b:v', bv, '-x264-params', 'aq-mode=3:aq-strength=0.9:deblock=-1,-1', '-pix_fmt', 'yuv420p', ...BT709_FLAGS, '-passlogfile', passlog]
  try {
    await run('ffmpeg', [...common, '-pass', '1', '-an', '-f', 'null', process.platform === 'win32' ? 'NUL' : '/dev/null'], workDir)
    await run('ffmpeg', [...common, '-pass', '2', '-c:a', 'aac', '-b:a', highQuality() ? '192k' : '128k', '-movflags', '+faststart', out], workDir)
  } catch (err) {
    await rm(out, { force: true })
    throw err
  } finally {
    for (const suffix of ['-0.log', '-0.log.mbtree', '-0.log.temp', '-0.log.mbtree.temp']) await rm(`${passlog}${suffix}`, { force: true })
  }
  return out
}

/**
 * The delivery encode in one pass (owner 2026-11-29: Just Cut in the cloud "VIEL zu lange"): the two-pass `slow` encode
 * above took 83-91 s for a 63 s video on the cloud box's 4 cores. One pass at the same average bitrate with a capped peak
 * (x264 `preset`), measured against the master (WORKER_KEEP_MASTER). Used on small machines only (fastFinal); a result
 * over the cap is thrown away and the caller falls back to shrink().
 */
export async function shrinkFast(input, duration, workDir, tag, { preset = fastFinalPreset() } = {}) {
  const out = path.join(workDir, `${tag}-klein1.mp4`)
  const bv = videoBitrate(duration)
  try {
    await run('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-i', input, '-c:v', 'libx264', '-preset', preset, '-b:v', String(bv), '-maxrate', String(Math.round(bv * 1.5)), '-bufsize', String(bv * 2), '-x264-params', 'aq-mode=3:aq-strength=0.9:deblock=-1,-1', '-pix_fmt', 'yuv420p', ...BT709_FLAGS, '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', out], workDir)
  } catch (err) {
    await rm(out, { force: true })
    throw err
  }
  return out
}
// measured on the 4-core cloud box against the master (63 s Just Cut, 2.19 Mbit/s): two-pass slow 91 s SSIM 0.98973,
// one-pass faster 42 s 0.98900, one-pass veryfast 31 s 0.98908 (18.0-18.1 MB each)
export const FAST_FINAL_PRESET = 'veryfast'
// a PC (more than 4 cores) takes `faster`: same measured SSIM (0.98900), a little finer motion search, still ~3x quicker
// than the two passes at `slow` there (Just Cut 89 s on 8 cores: 62 s two-pass)
export const FAST_FINAL_PRESET_PC = 'faster'
export function fastFinalPreset(env = process.env, cores = undefined) {
  const n = Number(env.WORKER_CPUS) > 0 ? Number(env.WORKER_CPUS) : cores ?? availableParallelism()
  return n <= 4 ? FAST_FINAL_PRESET : FAST_FINAL_PRESET_PC
}

/**
 * One-pass delivery encode? On everywhere now (owner: "viel schneller"; SSIM 0.9890 against 0.9897 for the two passes,
 * not visible); NLS_FAST_FINAL=0 brings the two passes back. A result over the cap still falls back to them.
 */
export function fastFinal(env = process.env, cores = undefined) {
  if (env.NLS_FAST_FINAL === '1') return true
  if (env.NLS_FAST_FINAL === '0') return false
  return true
}
