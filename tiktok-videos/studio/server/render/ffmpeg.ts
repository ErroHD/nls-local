import { spawn } from 'node:child_process'
import { writeFile } from 'node:fs/promises'
import path from 'node:path'

export class FfmpegError extends Error {
  log: string[]
  constructor(message: string, log: string[]) {
    super(message)
    this.log = log
  }
}

export interface RunOpts {
  cwd: string
  duration?: number
  onProgress?: (fraction: number) => void
  signal?: AbortSignal
}

const TAIL = 20

export function runFfmpeg(args: string[], opts: RunOpts): Promise<void> {
  return new Promise((resolve, reject) => {
    const p = spawn('ffmpeg', ['-hide_banner', '-nostats', '-progress', 'pipe:1', '-y', ...args], {
      cwd: opts.cwd,
      windowsHide: true,
    })
    const tail: string[] = []
    let buf = ''
    let last = 0
    p.stdout.setEncoding('utf8').on('data', (chunk: string) => {
      buf += chunk
      const lines = buf.split(/\r?\n/)
      buf = lines.pop() ?? ''
      for (const line of lines) {
        const m = /^out_time_us=(\d+)/.exec(line)
        if (m && opts.duration && opts.onProgress) {
          const f = Math.min(1, Number(m[1]) / 1e6 / opts.duration)
          if (f >= last) {
            last = f
            opts.onProgress(f)
          }
        }
      }
    })
    p.stderr.setEncoding('utf8').on('data', (chunk: string) => {
      for (const line of chunk.split(/\r?\n/)) {
        if (!line.trim()) continue
        tail.push(line)
        if (tail.length > TAIL) tail.shift()
      }
    })
    opts.signal?.addEventListener('abort', () => p.kill())
    p.on('error', (e) => reject(new FfmpegError(`ffmpeg nicht startbar: ${e.message}`, tail)))
    p.on('close', (code) => {
      if (code === 0) {
        opts.onProgress?.(1)
        resolve()
      } else {
        reject(new FfmpegError(`ffmpeg ist mit Code ${code} abgebrochen`, tail))
      }
    })
  })
}

/** Joins identically encoded parts without re-encoding. */
export async function concatCopy(work: string, parts: string[], out: string): Promise<void> {
  const list = `${out}.list.txt`
  await writeFile(path.join(work, list), parts.map((p) => `file '${p}'`).join('\n'))
  await runFfmpeg(['-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', out], { cwd: work })
}
