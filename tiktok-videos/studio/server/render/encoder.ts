import { tmpdir } from 'node:os'
import type { Orientation, Quality } from '../../shared/types'
import { runFfmpeg } from './ffmpeg'

export type Encoder = 'amf' | 'x264'
export type EncodeQuality = Quality | 'intermediate'

let detected: Encoder | null = null

export async function detectEncoder(): Promise<Encoder> {
  if (detected) return detected
  try {
    await runFfmpeg(['-f', 'lavfi', '-i', 'color=s=256x256:d=0.2:r=30', '-c:v', 'h264_amf', '-f', 'null', '-'], { cwd: tmpdir() })
    detected = 'amf'
  } catch {
    detected = 'x264'
  }
  return detected
}

export function videoArgs(enc: Encoder, q: EncodeQuality): string[] {
  if (enc === 'amf') {
    if (q === 'final') return ['-c:v', 'h264_amf', '-quality', 'quality', '-rc', 'cqp', '-qp_i', '18', '-qp_p', '20']
    if (q === 'intermediate') return ['-c:v', 'h264_amf', '-quality', 'balanced', '-rc', 'cqp', '-qp_i', '16', '-qp_p', '16']
    return ['-c:v', 'h264_amf', '-quality', 'speed', '-rc', 'cqp', '-qp_i', '26', '-qp_p', '28']
  }
  // The worker encodes this file again and delivers a two-pass at 20 MB: by default it is written at veryfast and
  // four CRF steps finer: about half the time, the same delivered quality (see midEncode in
  // nls-studio/worker/lib/cpu.mjs for the measurement). STUDIO_FAST_FINAL=0 = medium CRF 20 as before.
  if (q === 'final' && process.env.STUDIO_FAST_FINAL !== '0') return ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16']
  if (q === 'final') return ['-c:v', 'libx264', '-preset', 'medium', '-crf', '20']
  if (q === 'intermediate') return ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16']
  return ['-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '26']
}

export const COMMON_VIDEO = ['-pix_fmt', 'yuv420p', '-r', '30']

export function audioArgs(q: Quality): string[] {
  return ['-c:a', 'aac', '-b:a', q === 'final' ? '192k' : '128k', '-ar', '48000', '-ac', '2']
}

/** Final 1080×1920 (portrait) or 1920×1080 (landscape); the preview renders at half size. */
export function frameSize(q: Quality, orientation: Orientation = 'portrait'): { w: number; h: number } {
  const [long, short] = q === 'final' ? [1920, 1080] : [960, 540]
  return orientation === 'landscape' ? { w: long, h: short } : { w: short, h: long }
}
