import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { mkdir, mkdtemp, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { availableParallelism } from 'node:os'
import path from 'node:path'
import type { Range, Segment } from '../../shared/types'
import { STUDIO_DIR } from '../paths'
import { runFfmpeg } from '../render/ffmpeg'
import { filterPath } from '../render/filters'
import { parseWhisperJson } from './whisperParse'

export interface TranscribeOpts {
  cacheDir: string
  modelPath: string
  vadPath: string | null
  duration: number
  onProgress?: (f: number) => void
  /** Pauses of the file (silencedetect, at least `minSilence` long); with them a long take is transcribed in parts. */
  silences?: (minSilence: number) => Promise<Range[]>
  /** How many parts at most (default: whisperParts()). */
  parts?: number
  /** Transcripts that ship with the program (default SHIPPED_DIR). */
  shippedDir?: string
}

/** Pauses at least this long can take a split: the filter's voice detection ends a chunk at about every pause this long. */
export const SPLIT_SILENCE = 0.6
/** A part ends this long after the last word: the filter skips a rest under 0.1 s at the end of its input (a longer
 *  rest of silence made whisper invent "Vielen Dank."), and the next part starts with the pause, as one run would. */
const SPLIT_PAD = 0.05
/** Parts shorter than this are not worth a second model in memory. */
const MIN_PART = 20

/**
 * Where to split a take for parallel transcription: just after the last word before a pause, at the pause nearest to
 * each of the `n - 1` even marks, never a part under MIN_PART seconds. The whisper filter's voice detection runs on one core and goes over its whole
 * 15 s buffer again every 0.6 s of sound (ffmpeg 8 af_whisper): measured 2026-11-28, 98 s of speech took 618 s in
 * one run on the 8-core PC. Returns the split times (ascending), [] for no split.
 */
export function splitPoints(silences: Range[], duration: number, n: number): number[] {
  if (n < 2 || duration < 2 * MIN_PART) return []
  const mids = silences.filter((r) => r.end - r.start >= SPLIT_SILENCE && r.start > 0.5 && r.end < duration - 0.5).map((r) => r.start + SPLIT_PAD)
  const out: number[] = []
  for (let k = 1; k < n; k++) {
    const want = (duration * k) / n
    const prev = out.at(-1) ?? 0
    const best = mids.filter((m) => m - prev >= MIN_PART && duration - m >= MIN_PART).sort((a, b) => Math.abs(a - want) - Math.abs(b - want))[0]
    if (best != null) out.push(Math.round(best * 1000) / 1000)
  }
  return out
}

/** Parts side by side: STUDIO_WHISPER_PARTS (1 = one run as before), else one per core of the budget, 1 to 4 (each
 *  ffmpeg holds the 0.6 GB model; its voice detection keeps one core busy). */
export function whisperParts(env: Record<string, string | undefined> = process.env, cores = availableParallelism()): number {
  const n = Number(env.STUDIO_WHISPER_PARTS)
  if (Number.isInteger(n) && n > 0) return n
  const budget = Number(env.STUDIO_THREADS) > 0 ? Number(env.STUDIO_THREADS) : cores
  return Math.max(1, Math.min(4, budget))
}

let gpuProbe: Promise<boolean> | null = null

/**
 * Does the whisper filter run on a GPU here? Asked once per Studio (a 0.5 s silent run that loads the model and
 * reports its backend). STUDIO_WHISPER_GPU=0 says no without asking (and keeps the filter off the GPU).
 */
export function whisperGpu(modelPath: string, cwd: string): Promise<boolean> {
  if (process.env.STUDIO_WHISPER_GPU === '0') return Promise.resolve(false)
  gpuProbe ??= new Promise<boolean>((resolve) => {
    const p = spawn('ffmpeg', ['-hide_banner', '-v', 'debug', '-f', 'lavfi', '-i', 'anullsrc=r=16000:cl=mono', '-t', '0.5', '-af', `whisper=model=${argPath(cwd, modelPath)}:language=de`, '-f', 'null', '-'], { cwd, windowsHide: true })
    let err = ''
    p.stderr.on('data', (d: Buffer) => {
      err += String(d)
      if (err.length > 400_000) err = err.slice(-200_000)
    })
    p.on('error', () => resolve(false))
    p.on('close', () => resolve(/whisper_backend_init_gpu: using \S+ backend/.test(err)))
  })
  return gpuProbe
}

/** Cores the Studio may use: STUDIO_THREADS, else the machine. */
function threadBudget(): number {
  return Number(process.env.STUDIO_THREADS) > 0 ? Number(process.env.STUDIO_THREADS) : availableParallelism()
}

/** Relative and colon-free when both live on the same drive; escaped absolute otherwise. */
function argPath(from: string, to: string): string {
  const rel = path.relative(from, to)
  return path.isAbsolute(rel) ? filterPath(to) : rel.split(path.sep).join('/')
}

/**
 * Transcripts that ship with the program (the sample takes of NLS Local), named `<bytes>-<SHA-1 of the file>.json`:
 * a copied take has another path and time but the same bytes. The size comes first so a take of the customer's own
 * is never read through for a hash.
 */
export const SHIPPED_DIR = path.join(STUDIO_DIR, 'transcripts')

/** The shipped transcript of this file (by its content), or null. */
export async function shippedTranscript(file: string, size: number, dir = SHIPPED_DIR): Promise<string | null> {
  const names = await readdir(dir).catch(() => [] as string[])
  if (!names.some((n) => n.startsWith(`${size}-`))) return null
  const hash = createHash('sha1')
  for await (const chunk of createReadStream(file)) hash.update(chunk as Buffer)
  const name = `${size}-${hash.digest('hex')}.json`
  return names.includes(name) ? readFile(path.join(dir, name), 'utf8') : null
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
    // a sample take of the program: its transcript from the render PC (the same words, the same cut), no whisper
    const shipped = await shippedTranscript(file, st.size, opts.shippedDir)
    if (shipped) {
      await writeFile(path.join(work, 'segs.json'), shipped)
      await rename(path.join(work, 'segs.json'), cached)
      return JSON.parse(shipped) as Segment[]
    }
    // with a GPU (Vulkan) one run on one filter thread: the model runs on the GPU and the voice detection on one
    // core; more filter threads only spin against each other. Measured 2026-11-28 on 98 s of speech (RX 7600):
    // 16 threads 618 s, 4 threads 140 s, 1 thread 12.8 s, the very same segments. Without a GPU: parts side by side.
    const gpu = opts.parts == null && (await whisperGpu(opts.modelPath, work))
    const n = opts.parts ?? (gpu ? 1 : whisperParts())
    const cuts = n > 1 && opts.silences ? splitPoints(await opts.silences(SPLIT_SILENCE).catch(() => []), opts.duration, n) : []
    const segs = cuts.length ? await transcribeParts(file, cuts, work, opts) : await transcribeRange(file, null, work, 'out', opts, gpu ? 1 : null, opts.onProgress)
    // written aside and renamed: another Studio on the same cache must never read half a file
    await writeFile(path.join(work, 'segs.json'), JSON.stringify(segs))
    await rename(path.join(work, 'segs.json'), cached)
    return segs
  } finally {
    await rm(work, { recursive: true, force: true })
  }
}

/** Each part in its own ffmpeg at once; the parts' times moved back onto the take. */
async function transcribeParts(file: string, cuts: number[], work: string, opts: TranscribeOpts): Promise<Segment[]> {
  const bounds = [0, ...cuts, opts.duration]
  // the cores shared out: every whisper.cpp spinning on all cores at once was slower than one run
  const threads = Math.max(1, Math.floor(threadBudget() / (bounds.length - 1)))
  const done = new Array<number>(bounds.length - 1).fill(0)
  const report = () => opts.onProgress?.(done.reduce((a, f, i) => a + f * (bounds[i + 1] - bounds[i]), 0) / opts.duration)
  const parts = await Promise.all(
    bounds.slice(0, -1).map((a, i) =>
      transcribeRange(file, { start: a, end: bounds[i + 1] }, work, `out${i}`, opts, threads, (f) => {
        done[i] = f
        report()
      }).then((segs) => shiftSegments(segs, a)),
    ),
  )
  return parts.flat()
}

/** A part's segments on the take's clock (times in seconds, to the millisecond as the filter writes them). */
export function shiftSegments(segs: Segment[], by: number): Segment[] {
  return segs.map((s) => ({ ...s, start: Math.round((s.start + by) * 1000) / 1000, end: Math.round((s.end + by) * 1000) / 1000 }))
}

/** One whisper run over the file or a range of it; segment times from the start of that range. */
async function transcribeRange(file: string, range: Range | null, work: string, name: string, opts: TranscribeOpts, threadCount: number | null, onProgress?: (f: number) => void): Promise<Segment[]> {
  const filter = [
    `whisper=model=${argPath(work, opts.modelPath)}`,
    'language=de',
    'queue=15',
    'format=json',
    `destination=${name}.jsonl`,
    opts.vadPath ? `vad_model=${argPath(work, opts.vadPath)}` : null,
    process.env.STUDIO_WHISPER_GPU === '0' ? 'use_gpu=0' : null,
  ]
    .filter(Boolean)
    .join(':')
  // whisper.cpp takes ffmpeg's filter thread count (all cores by default); STUDIO_THREADS caps it when
  // several Studios share one server, a part of a take gets its share
  const n = threadCount ?? (Number(process.env.STUDIO_THREADS) > 0 ? Number(process.env.STUDIO_THREADS) : null)
  const threads = n ? ['-filter_threads', String(n)] : []
  const seek = range ? ['-ss', range.start.toFixed(3), '-to', range.end.toFixed(3)] : []
  await runFfmpeg([...threads, ...seek, '-i', file, '-vn', '-af', filter, '-f', 'null', '-'], {
    cwd: work,
    duration: range ? range.end - range.start : opts.duration,
    onProgress,
  })
  return parseWhisperJson(await readFile(path.join(work, `${name}.jsonl`), 'utf8').catch(() => ''))
}
