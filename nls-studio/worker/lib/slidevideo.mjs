// The slideshow as an mp4 beside the zip (the slideshow lab's export, owner 2026-12-05): 1080x1920, 3 s per slide,
// the last one 4 s (the CTA needs reading time), hard cuts like a TikTok photo post (customer 2026-11-18: no fades),
// the sound from the pot under it with a short fade in and out. No sound in the pot: a silent mp4.
// PNG slides to YUV with the BT.709 matrix and the file labelled BT.709 (lib/color.mjs; owner 2026-12-05: no colour shift)
import { BT709, BT709_FLAGS, RGB_TO_709 } from './color.mjs'

export const SLIDE_SECONDS = 3
export const LAST_SLIDE_SECONDS = 4

/** Seconds per slide: SLIDE_SECONDS each, the last one LAST_SLIDE_SECONDS. */
export const slideDurations = (n) => Array.from({ length: n }, (_, i) => (i === n - 1 ? LAST_SLIDE_SECONDS : SLIDE_SECONDS))

/** ffmpeg arguments for pngs (paths, in order) + an optional sound file -> out (mp4). */
export function slideshowMp4Args(pngs, sound, out) {
  const n = pngs.length
  if (!n) throw new Error('Keine Slides für das Video')
  const dur = slideDurations(n)
  const total = dur.reduce((a, b) => a + b, 0)
  const args = ['-v', 'error', '-y']
  pngs.forEach((p, i) => args.push('-loop', '1', '-t', String(dur[i]), '-i', p))
  if (sound) args.push('-stream_loop', '-1', '-i', sound)
  const f = pngs.map((_, i) => `[${i}:v]scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:black,setsar=1,fps=30,${RGB_TO_709},format=yuv420p,${BT709}[v${i}]`)
  f.push(`${pngs.map((_, i) => `[v${i}]`).join('')}concat=n=${n}:v=1:a=0[cat]`)
  if (sound) f.push(`[${n}:a]atrim=0:${total},asetpts=PTS-STARTPTS,afade=t=in:d=0.2,afade=t=out:st=${total - 1}:d=1,aresample=44100[a]`)
  args.push('-filter_complex', f.join(';'), '-map', '[cat]')
  if (sound) args.push('-map', '[a]', '-c:a', 'aac', '-b:a', '192k')
  args.push('-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', ...BT709_FLAGS, '-movflags', '+faststart', '-t', String(total), out)
  return args
}
