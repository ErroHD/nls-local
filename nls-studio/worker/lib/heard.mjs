// Real word timing for the Studio formats (Just cut). The Studio's cards carry ESTIMATED word times
// (wordTiming: 'estimated'): measured 2026-11-12 on a test, the captions started 4.5 s before the first word
// was spoken and drifted up to 0.7 s later on (user: "da sind 5 Sekunden, wo er nichts sagt und da blendest
// du die Untertitel ein ... du musst darauf hören, was gesagt wird"). So the rendered audio is transcribed
// with word timestamps (Erik's faster-whisper tool) and every caption, card and graphic is timed by that.
import { execFile } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { threadEnv, venvPython } from './cpu.mjs'

const execFileP = promisify(execFile)
export const SHIPPED_HEARD = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data', 'heard')
const norm = (x) => String(x).toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

/**
 * MD5 of the decoded sound of a file (ffmpeg's md5 muxer over the PCM), or null. The same take cut the same way
 * gives the same sound whatever b-roll lies over it, so this names a transcript independent of the picture.
 */
export async function audioHash(file) {
  try {
    const { stdout } = await execFileP('ffmpeg', ['-v', 'error', '-i', file, '-map', '0:a:0', '-f', 'md5', '-'], { maxBuffer: 1024 * 1024, timeout: 120_000, windowsHide: true })
    const m = /MD5=([0-9a-f]{32})/i.exec(stdout)
    return m ? m[1].toLowerCase() : null
  } catch {
    return null
  }
}

/**
 * Outline of a file's sound: its length in samples and its RMS per 0.5 s (mono, 16 kHz), or null. The MD5 above is
 * not the same on another machine: measured 2026-11-29 on a Just cut soundtrack, ffmpeg's decode alone gave another
 * MD5 with -cpuflags -fma3 (and a Linux build also has other maths in its C library); the outline stays within a
 * fraction of a percent, while another cut or take differs in its length or by far more.
 */
export async function soundOutline(file, inputArgs = []) {
  try {
    const { stdout } = await execFileP('ffmpeg', ['-v', 'error', ...inputArgs, '-i', file, '-map', '0:a:0', '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], { encoding: 'buffer', maxBuffer: 512 * 1024 * 1024, timeout: 120_000, windowsHide: true })
    const n = stdout.length >> 2
    const rms = []
    for (let i = 0; i < n; i += OUTLINE_BLOCK) {
      const e = Math.min(n, i + OUTLINE_BLOCK)
      let s = 0
      for (let k = i; k < e; k++) s += stdout.readFloatLE(k * 4) ** 2
      rms.push(Math.round(Math.sqrt(s / (e - i)) * 1e5) / 1e5)
    }
    return n ? { n, rms } : null
  } catch {
    return null
  }
}
const OUTLINE_BLOCK = 8000

/** The same sound by its outline: length within 1 ms, every half second's RMS within 2 % (+0.0005 for silence). */
export function sameOutline(a, b) {
  if (!a || !b || Math.abs(a.n - b.n) > 16 || a.rms.length !== b.rms.length) return false
  return a.rms.every((x, i) => Math.abs(x - b.rms[i]) <= 0.02 * Math.max(x, b.rms[i]) + 0.0005)
}

/**
 * The shipped words of this sound (the Just cut soundtracks of the program's sample takes, worker/data/heard): by its
 * MD5 on the machine that made them, else by its outline (outlines.json), so another machine's MD5 still finds them.
 */
export async function shippedHeard(file, hash, model, dir = SHIPPED_HEARD) {
  const exact = path.join(dir, `${hash}-${model}.json`)
  if (existsSync(exact)) return exact
  let outlines = {}
  try {
    outlines = JSON.parse(readFileSync(path.join(dir, 'outlines.json'), 'utf8'))
  } catch {
    return null
  }
  const names = Object.keys(outlines).filter((f) => f.endsWith(`-${model}.json`) && existsSync(path.join(dir, f)))
  if (!names.length) return null
  // the length first: only a sound as long as a shipped one is decoded for its outline
  const d = await soundDuration(file)
  const near = names.filter((f) => d == null || !(outlines[f].d > 0) || Math.abs(outlines[f].d - d) <= 0.05)
  if (!near.length) return null
  const mine = await soundOutline(file)
  const hit = near.find((f) => sameOutline(mine, outlines[f]))
  return hit ? path.join(dir, hit) : null
}

/** Seconds of the file's sound stream (ffprobe), or null. */
export async function soundDuration(file) {
  try {
    const { stdout } = await execFileP('ffprobe', ['-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=duration', '-of', 'csv=p=0', file], { timeout: 30_000, windowsHide: true })
    const d = Number.parseFloat(stdout)
    return Number.isFinite(d) ? d : null
  } catch {
    return null
  }
}

/**
 * Words as they are heard in the file: [{ text, start, end }], or null when the tool is not there. `cacheDir`: one
 * transcript per sound content and model (faster-whisper gives the same words for the same sound; measured
 * 2026-11-28: 126 s for a 90 s Just cut on the 8-core PC, more threads did not help), so a second video from the
 * same take skips it.
 */
export async function heardWords(videoFile, { erikRoot, tmpDir, model = 'medium', cacheDir = null }) {
  const py = venvPython(erikRoot)
  const tool = path.join(erikRoot, 'tools', 'transcribe_whisper.py')
  if (!existsSync(py) || !existsSync(tool)) return null
  const hash = cacheDir ? await audioHash(videoFile) : null
  const cached = hash ? path.join(cacheDir, `${hash}-${model}.json`) : null
  const out = path.join(tmpDir, `heard-${path.basename(videoFile, path.extname(videoFile))}.json`)
  const shipped = cached && !existsSync(cached) ? await shippedHeard(videoFile, hash, model) : null
  if (cached && existsSync(cached)) copyFileSync(cached, out)
  else {
    if (shipped) copyFileSync(shipped, out)
    else await execFileP(py, [tool, videoFile, out, model], { env: { ...process.env, ...threadEnv(), PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8' }, maxBuffer: 64 * 1024 * 1024, timeout: 15 * 60_000 })
    if (cached) {
      try {
        mkdirSync(cacheDir, { recursive: true })
        // written aside and renamed: a second worker never reads half a file
        copyFileSync(out, `${cached}.tmp`)
        renameSync(`${cached}.tmp`, cached)
      } catch {
        /* no cache this time */
      }
    }
  }
  const words = JSON.parse(readFileSync(out, 'utf8')).map((w) => ({ text: String(w.w), start: Number(w.s), end: Number(w.e) }))
  rmSync(out, { force: true })
  return words.filter((w) => norm(w.text) && w.end > w.start)
}

/**
 * The cards with heard word times: `words` replaced, every sentence moved to where its own words are
 * spoken (matched in order by its first words; a sentence without a match keeps its place in line).
 */
export function retime(cards, heard) {
  if (!heard?.length) return cards
  let j = 0
  const sentences = (cards.sentences ?? []).map((s) => {
    const ws = String(s.text).split(/\s+/).map(norm).filter(Boolean)
    if (!ws.length || j >= heard.length) return s
    let a = -1
    for (let k = j; k < Math.min(heard.length, j + 14) && a < 0; k++) {
      const h = norm(heard[k].text)
      if (h === ws[0]) a = k
      else if (ws[1] && norm(heard[k + 1]?.text ?? '') === ws[1] && h.slice(0, 3) === ws[0].slice(0, 3)) a = k
    }
    if (a < 0) a = j
    let b = Math.min(heard.length - 1, a + ws.length - 1)
    // the sentence's last word, looked for around where it should be
    for (let k = Math.max(a, b - 3); k <= Math.min(heard.length - 1, b + 3); k++) if (norm(heard[k].text) === ws.at(-1)) b = k
    j = b + 1
    return { ...s, start: heard[a].start, end: heard[b].end }
  })
  // words by a global alignment; every sentence then spans its own words (the first-word search above drifted
  // where the Studio text and the heard text differ, up to 20 s at the end of a 65 s video, 2026-11-14)
  const words = alignDP(cards.words ?? [], heard)
  const src = cards.sentences ?? []
  // every word belongs to exactly one sentence: the last one that has started by then
  const owner = (cards.words ?? []).map((w) => { let o = -1; src.forEach((s0, k) => { if (s0.start <= w.start + 0.01) o = k }); return o })
  const byWords = src.map((s0, k) => {
    const idx = owner.map((o, n) => [o, n]).filter(([o]) => o === k).map(([, n]) => n)
    if (!idx.length) return sentences[k]
    return { ...s0, start: words[idx[0]].start, end: words[idx.at(-1)].end }
  })
  for (let k = 1; k < byWords.length; k++) if (byWords[k].start < byWords[k - 1].end) byWords[k] = { ...byWords[k], start: byWords[k - 1].end }
  return { ...cards, words, sentences: byWords, wordTiming: 'heard' }
}

const same = (n, h) => n === h || (n.length >= 5 && h.length >= 5 && (h.startsWith(n.slice(0, 5)) || n.startsWith(h.slice(0, 5))))
/**
 * The Studio's words with heard times by a global alignment (Needleman-Wunsch: match +2, gap / mismatch -1): the
 * Studio text stays, matched words take the heard time, the rest are spread between their matched neighbours.
 */
export function alignDP(studio, heard) {
  if (!studio.length || !heard?.length) return alignWords(studio, heard ?? [])
  const A = studio.map((w) => norm(w.text))
  const B = heard.map((w) => norm(w.text))
  const n = A.length
  const m = B.length
  const S = Array.from({ length: n + 1 }, () => new Int32Array(m + 1))
  const P = Array.from({ length: n + 1 }, () => new Uint8Array(m + 1)) // 1 diag, 2 up (skip studio), 3 left (skip heard)
  for (let a = 1; a <= n; a++) { S[a][0] = -a; P[a][0] = 2 }
  for (let b = 1; b <= m; b++) { S[0][b] = -b; P[0][b] = 3 }
  for (let a = 1; a <= n; a++) {
    for (let b = 1; b <= m; b++) {
      const d = S[a - 1][b - 1] + (A[a - 1] && same(A[a - 1], B[b - 1]) ? 2 : -1)
      const u = S[a - 1][b] - 1
      const l = S[a][b - 1] - 1
      if (d >= u && d >= l) { S[a][b] = d; P[a][b] = 1 } else if (u >= l) { S[a][b] = u; P[a][b] = 2 } else { S[a][b] = l; P[a][b] = 3 }
    }
  }
  const out = studio.map((w) => ({ text: w.text, start: null, end: null }))
  for (let a = n, b = m; a > 0 || b > 0; ) {
    const p = P[a][b]
    if (p === 1) {
      if (A[a - 1] && same(A[a - 1], B[b - 1])) { out[a - 1].start = heard[b - 1].start; out[a - 1].end = heard[b - 1].end }
      a--; b--
    } else if (p === 2) a--
    else b--
  }
  // the rest evenly between matched neighbours
  let i = 0
  while (i < out.length) {
    if (out[i].start != null) { i++; continue }
    let e = i
    while (e < out.length && out[e].start == null) e++
    const t0 = i > 0 ? out[i - 1].end : heard[0].start
    const t1 = e < out.length ? out[e].start : heard.at(-1).end
    const step = Math.max(0.05, (t1 - t0) / (e - i))
    for (let k = i; k < e; k++) {
      out[k].start = Math.round((t0 + (k - i) * step) * 1000) / 1000
      out[k].end = Math.round((t0 + (k - i + 1) * step - 0.01) * 1000) / 1000
    }
    i = e
  }
  return out.filter((w) => w.end > w.start)
}

/**
 * The Studio's words with heard times. Its transcript reads better than the timing pass (which gave "Geh mal
 * hier" for "komm mal kurz her", user 2026-11-12: "du hast die Untertitel verkackt"), so the text stays and
 * every word takes the time of its match in order; words without a match are spread between their neighbours.
 */
export function alignWords(studio, heard) {
  if (!studio.length) return heard
  const out = studio.map((w) => ({ text: w.text, start: null, end: null }))
  let j = 0
  out.forEach((w, i) => {
    const n = norm(studio[i].text)
    if (!n) return
    for (let k = j; k < Math.min(heard.length, j + 8); k++) {
      const h = norm(heard[k].text)
      if (h === n || (n.length >= 5 && h.length >= 5 && (h.startsWith(n.slice(0, 5)) || n.startsWith(h.slice(0, 5))))) {
        w.start = heard[k].start
        w.end = heard[k].end
        j = k + 1
        return
      }
    }
  })
  // fill the gaps between matched words evenly
  let i = 0
  while (i < out.length) {
    if (out[i].start != null) { i++; continue }
    let b = i
    while (b < out.length && out[b].start == null) b++
    const t0 = i > 0 ? out[i - 1].end : heard[0].start
    const t1 = b < out.length ? out[b].start : heard.at(-1).end
    const step = Math.max(0.05, (t1 - t0) / (b - i))
    for (let k = i; k < b; k++) {
      out[k].start = Math.round((t0 + (k - i) * step) * 1000) / 1000
      out[k].end = Math.round((t0 + (k - i + 1) * step - 0.01) * 1000) / 1000
    }
    i = b
  }
  return out.filter((w) => w.end > w.start)
}

/**
 * Where the sound really starts (s): the end of the silence the file opens with, measured on the audio. The
 * first transcribed word can be stamped late; cutting by it clipped the first words (user: "die Audio verkackt").
 */
export async function soundOnset(videoFile) {
  const r = await execFileP('ffmpeg', ['-hide_banner', '-nostats', '-t', '12', '-i', videoFile, '-vn', '-af', 'silencedetect=noise=-30dB:d=0.25', '-f', 'null', '-'], { maxBuffer: 16 * 1024 * 1024 }).catch((e) => e)
  const log = String(r?.stderr ?? '')
  const starts = [...log.matchAll(/silence_start:\s*(-?[\d.]+)/g)].map((m) => Number(m[1]))
  const ends = [...log.matchAll(/silence_end:\s*([\d.]+)/g)].map((m) => Number(m[1]))
  return starts.length && starts[0] <= 0.05 && ends.length ? ends[0] : 0
}

/** Seconds of silence to cut from the start (the picture starts 0.3 s before the first word), 0 when under 0.6 s. */
export const leadSilence = (heard) => {
  // by the first heard word, with half a second of air in front (a word stamped a little late must not clip
  // speech). Measuring the sound instead failed twice on 2026-11-12: room noise and a click at 0.3 s both
  // read as "sound has started" and the 4 s before the first word stayed in.
  const first = heard?.length ? heard[0].start : Infinity
  return Number.isFinite(first) && first > 0.9 ? Math.round((first - 0.5) * 100) / 100 : 0
}

/** Everything timed in the cards moved `cut` seconds earlier (after the start was trimmed). */
export function shiftCards(cards, cut) {
  if (!(cut > 0)) return cards
  const mv = (t) => Math.max(0, Math.round((Number(t) - cut) * 1000) / 1000)
  const span = (x) => ({ ...x, start: mv(x.start), end: mv(x.end) })
  return {
    ...cards,
    duration: Math.max(0, Number(cards.duration) - cut),
    words: (cards.words ?? []).map(span),
    ...(cards.heard ? { heard: cards.heard.map(span) } : {}),
    sentences: (cards.sentences ?? []).map(span),
    events: (cards.events ?? []).filter((e) => Number(e.end) > cut + 0.2).map(span),
    sfx: (cards.sfx ?? []).filter((f) => Number(f.t) >= cut).map((f) => ({ ...f, t: mv(f.t) })),
  }
}
