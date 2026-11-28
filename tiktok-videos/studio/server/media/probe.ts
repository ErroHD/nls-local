import { execFile } from 'node:child_process'
import { stat } from 'node:fs/promises'
import { promisify } from 'node:util'
import type { MediaInfo } from '../../shared/types'

const run = promisify(execFile)
const IMAGE_EXT = /\.(heic|heif|jpe?g|png|webp)$/i
const HDR_TRC = new Set(['arib-std-b67', 'smpte2084'])

interface FfStream {
  codec_type?: string
  width?: number
  height?: number
  color_transfer?: string
  disposition?: { attached_pic?: number }
  side_data_list?: { rotation?: number }[]
  tags?: { rotate?: string }
}

export interface FfJson {
  streams?: FfStream[]
  format?: { duration?: string }
}

const cache = new Map<string, MediaInfo>()

export function parseProbe(j: FfJson, isImage: boolean): MediaInfo {
  const streams = j.streams ?? []
  const v = streams.find((s) => s.codec_type === 'video' && s.disposition?.attached_pic !== 1)
  const a = streams.find((s) => s.codec_type === 'audio')
  const rot = Number(v?.side_data_list?.find((d) => typeof d.rotation === 'number')?.rotation ?? v?.tags?.rotate ?? 0)
  const turned = Math.abs(rot) % 180 === 90
  const w = v?.width ?? 0
  const h = v?.height ?? 0
  return {
    duration: isImage ? 0 : Number(j.format?.duration ?? 0) || 0,
    width: turned ? h : w,
    height: turned ? w : h,
    hasAudio: Boolean(a),
    hasVideo: Boolean(v),
    hdr: HDR_TRC.has(v?.color_transfer ?? ''),
    isImage,
  }
}

export async function probe(file: string): Promise<MediaInfo> {
  const st = await stat(file)
  const key = `${file}|${st.size}|${st.mtimeMs}`
  const hit = cache.get(key)
  if (hit) return hit
  const { stdout } = await run('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file], {
    maxBuffer: 16 * 1024 * 1024,
    windowsHide: true,
  })
  const info = parseProbe(JSON.parse(stdout) as FfJson, IMAGE_EXT.test(file))
  cache.set(key, info)
  return info
}

const decodable = new Map<string, boolean>()

/** Decodes one frame. ffprobe happily reads HEIC containers that ffmpeg then cannot decode. */
export async function canDecode(file: string): Promise<boolean> {
  const hit = decodable.get(file)
  if (hit !== undefined) return hit
  const ok = await run('ffmpeg', ['-v', 'error', '-i', file, '-frames:v', '1', '-f', 'null', '-'], { windowsHide: true }).then(
    () => true,
    () => false,
  )
  decodable.set(file, ok)
  return ok
}
