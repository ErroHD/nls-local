import { createHash } from 'node:crypto'
import { mkdir, open, rename, rm, stat } from 'node:fs/promises'
import path from 'node:path'
import { runFfmpeg } from './ffmpeg'
import { fitChain, FPS } from './filters'

/**
 * Just Cut proxy of a take (lead decision 2026-11-29): the picture is cut at 1080x1920 / 30 fps, so decoding a 4K 120 fps
 * HEVC take for every job is waste (136 s of a 98 s take on 8 cores). The proxy is the very `fps=30,fit` chain of the cut,
 * written once near-lossless (x264 crf 13, preset faster) and cached by content hash; the cut then reads it in a few seconds.
 * The sound is not in it: the cut takes the sound from the original (untouched).
 */
export const PROXY_CRF = 13

const SAMPLE = 1 << 20
/** Size plus the first and last MiB: a content key that does not read a 1 GB take whole. */
export async function contentKey(file: string): Promise<string> {
  const st = await stat(file)
  const h = createHash('sha1').update(String(st.size))
  const fh = await open(file, 'r')
  try {
    for (const at of [0, Math.max(0, st.size - SAMPLE)]) {
      const buf = Buffer.alloc(Math.min(SAMPLE, st.size))
      const { bytesRead } = await fh.read(buf, 0, buf.length, at)
      h.update(buf.subarray(0, bytesRead))
    }
  } finally {
    await fh.close()
  }
  return h.digest('hex').slice(0, 20)
}

export function proxyArgs(src: string, out: string, w: number, h: number, hdr: boolean): string[] {
  return [
    '-i', src, '-an',
    '-vf', `fps=${FPS},${fitChain(w, h, hdr)}`,
    '-c:v', 'libx264', '-preset', 'faster', '-crf', String(PROXY_CRF), '-pix_fmt', 'yuv420p',
    '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv',
    '-r', String(FPS), '-movflags', '+faststart', out,
  ]
}

const running = new Map<string, Promise<string | null>>()

/** The cached proxy (made now when missing, once even for concurrent callers); null when it cannot be made: the caller cuts from the original. */
export function ensureProxy(src: string, o: { dir: string; w: number; h: number; hdr: boolean; signal?: AbortSignal }): Promise<string | null> {
  const run = async (): Promise<string | null> => {
    try {
      await mkdir(o.dir, { recursive: true })
      const key = `${await contentKey(src)}-${o.w}x${o.h}${o.hdr ? '-hdr' : ''}`
      const file = path.join(o.dir, `${key}.mp4`)
      if ((await stat(file).catch(() => null))?.size) return file
      const inflight = running.get(key)
      if (inflight) return await inflight
      const job = (async () => {
        const tmp = path.join(o.dir, `${key}.part.mp4`)
        try {
          await runFfmpeg(proxyArgs(src, path.basename(tmp), o.w, o.h, o.hdr), { cwd: o.dir, signal: o.signal })
          await rename(tmp, file)
          return file
        } catch {
          await rm(tmp, { force: true })
          return null
        } finally {
          running.delete(key)
        }
      })()
      running.set(key, job)
      return await job
    } catch {
      return null
    }
  }
  return run()
}

/** Background warm-up: one take after the other, so idle time makes the proxies and a job never waits for two at once. */
let chain: Promise<unknown> = Promise.resolve()
export function warmProxy(src: string, o: { dir: string; w: number; h: number; hdr: boolean }): void {
  chain = chain.then(() => ensureProxy(src, o)).catch(() => undefined)
}
