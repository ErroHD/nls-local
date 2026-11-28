import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import type { Segment } from '../../shared/types'
import { runFfmpeg } from '../render/ffmpeg'
import { filterPath } from '../render/filters'
import { parseWhisperJson } from './whisperParse'

export interface TranscribeOpts {
  cacheDir: string
  modelPath: string
  vadPath: string | null
  duration: number
  onProgress?: (f: number) => void
}

/** Relative and colon-free when both live on the same drive; escaped absolute otherwise. */
function argPath(from: string, to: string): string {
  const rel = path.relative(from, to)
  return path.isAbsolute(rel) ? filterPath(to) : rel.split(path.sep).join('/')
}

export async function transcribe(file: string, opts: TranscribeOpts): Promise<Segment[]> {
  const st = await stat(file)
  const key = createHash('sha1').update(`${file}|${st.size}|${st.mtimeMs}`).digest('hex').slice(0, 16)
  await mkdir(opts.cacheDir, { recursive: true })
  const cached = path.join(opts.cacheDir, `${key}.json`)
  try {
    return JSON.parse(await readFile(cached, 'utf8')) as Segment[]
  } catch {
    // not cached yet
  }
  const work = await mkdtemp(path.join(opts.cacheDir, 'w-'))
  try {
    const filter = [
      `whisper=model=${argPath(work, opts.modelPath)}`,
      'language=de',
      'queue=15',
      'format=json',
      'destination=out.jsonl',
      opts.vadPath ? `vad_model=${argPath(work, opts.vadPath)}` : null,
    ]
      .filter(Boolean)
      .join(':')
    // whisper.cpp takes ffmpeg's filter thread count (all cores by default); STUDIO_THREADS caps it when
    // several Studios share one server
    const threads = Number(process.env.STUDIO_THREADS) > 0 ? ['-filter_threads', String(Number(process.env.STUDIO_THREADS))] : []
    await runFfmpeg([...threads, '-i', file, '-vn', '-af', filter, '-f', 'null', '-'], {
      cwd: work,
      duration: opts.duration,
      onProgress: opts.onProgress,
    })
    const segs = parseWhisperJson(await readFile(path.join(work, 'out.jsonl'), 'utf8').catch(() => ''))
    // written aside and renamed: another Studio on the same cache must never read half a file
    await writeFile(path.join(work, 'segs.json'), JSON.stringify(segs))
    await rename(path.join(work, 'segs.json'), cached)
    return segs
  } finally {
    await rm(work, { recursive: true, force: true })
  }
}
