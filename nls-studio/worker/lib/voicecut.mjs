// Cuts the pauses out of a voiceover (user 2026-11-08: "manchmal redet er nicht, das musst du immer
// rausschneiden"). Speech is taken from the word timestamps: words closer than `maxGap` stay one span, every
// longer pause shrinks to a short breath (padOut after the last word + padIn before the next one). The words
// are moved to the new timeline so captions, cuts and graphics stay on the voice.
import { spawn } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import path from 'node:path'

const r3 = (x) => Math.round(x * 1000) / 1000
/** How far a cut point may move to reach silence (seconds). */
const MAX_WALK = 3
/** Frames (10 ms) of silence in a row that count as a pause a cut may sit in. */
const QUIET_RUN = 10

/**
 * @param words [{ s, e, w }] in seconds (Erik's word format)
 * @returns { spans: [{ a, b, at }], words (moved), duration, removed }  at = start of the span in the new audio
 */
export function speechSpans(words, { maxGap = 0.35, padIn = 0.1, padOut = 0.15, maxWord = 1.2, duration = Infinity, energy = null } = {}) {
  const ws = words.filter((w) => Number.isFinite(w.s) && Number.isFinite(w.e)).map((w) => ({ ...w, e: Math.min(w.e, w.s + maxWord) }))
  if (!ws.length) return { spans: [], words: [], duration: 0, removed: 0 }
  const groups = []
  let cur = [ws[0]]
  for (const w of ws.slice(1)) {
    if (w.s - cur.at(-1).e <= maxGap) cur.push(w)
    else {
      groups.push(cur)
      cur = [w]
    }
  }
  groups.push(cur)
  const spans = []
  // the transcript can stamp the very first word seconds late when it is long (user 2026-11-10: a voiceover
  // opening with "zweitausendfünfhundertfünfundneunzig Euro" was cut to "...fünfundneunzig": speech from 0.25 s,
  // first word stamped at 3.02 s, and a breath at 2.4 s stopped the walk back). When there is speech between
  // the first sound in the file and the first word, the voice starts at that sound and so does the first word.
  let lead = null
  if (energy && typeof energy.firstSound === 'function') {
    const onset = energy.firstSound()
    if (onset < ws[0].s - 0.3 && energy.loudShare(onset, ws[0].s) > 0.35) lead = onset
  }
  for (const [gi, g] of groups.entries()) {
    let a = Math.max(0, (gi === 0 && lead != null ? lead : g[0].s) - padIn)
    let b = Math.min(duration, g.at(-1).e + padOut)
    // word timestamps can be off by 0.1-0.3 s: move each cut out of the speech by the audio level itself
    // (user 2026-11-08: "die Audio ist noch ein bisschen verbuggt" = cuts into the first / last syllable)
    if (energy) {
      // walk until it is really quiet, however far: a cut must never land in sound. 0.45 s was not enough when
      // the transcript put the first word 0.7 s late (user 2026-11-08: "ganz am Anfang ist es verbuggt")
      a = Math.max(0, energy.quietBefore(a, MAX_WALK) - 0.04)
      b = Math.min(duration, energy.quietAfter(b, MAX_WALK) + 0.06)
    }
    const last = spans.at(-1)
    // a pause shorter than 0.15 s is not worth a cut (and would only clip a breath or syllable)
    // never cut a "pause" that is not quiet: words or a laugh the transcript missed stay in (user 2026-11-08:
    // "die Audios sind manchmal verbuggt" = a chopped half-word in the middle of the voice)
    const loud = last && energy ? energy.loudShare(last.b, a) : 0
    if (last && (a <= last.b + 0.15 || loud > 0.12)) last.b = Math.max(last.b, b)
    else spans.push({ a, b })
  }
  let at = 0
  for (const sp of spans) {
    sp.at = r3(at)
    sp.a = r3(sp.a)
    sp.b = r3(sp.b)
    at += sp.b - sp.a
  }
  const move = (t) => {
    const sp = spans.findLast((x) => x.a <= t + 1e-6) ?? spans[0]
    return r3(sp.at + Math.min(Math.max(0, t - sp.a), sp.b - sp.a))
  }
  const first = words.findIndex((w) => Number.isFinite(w.s) && Number.isFinite(w.e))
  const moved = words.map((w, i) => {
    const s0 = i === first && lead != null ? lead : w.s
    return { ...w, s: move(s0), e: move(Math.max(s0, Math.min(w.e, w.s + maxWord))) }
  })
  const total = r3(at)
  const orig = Number.isFinite(duration) ? duration : ws.at(-1).e + padOut
  return { spans, words: moved, duration: total, removed: r3(Math.max(0, orig - total)) }
}

function ffmpeg(args) {
  return new Promise((resolve, reject) => {
    const p = spawn('ffmpeg', args, { windowsHide: true })
    let err = ''
    p.stderr.on('data', (d) => (err += d))
    p.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg ${code}: ${err.slice(-400)}`))))
  })
}

/** Writes the tightened voice (48 kHz WAV, 10 ms fades at every join so nothing clicks). */
export async function cutVoice(input, output, spans, tmpDir) {
  const parts = spans.map((sp, i) => {
    const len = r3(sp.b - sp.a)
    const fo = Math.max(0, r3(len - 0.02))
    return `[0:a]atrim=${sp.a}:${sp.b},asetpts=PTS-STARTPTS,afade=t=in:d=0.02,afade=t=out:st=${fo}:d=0.02[s${i}]`
  })
  const graph = `${parts.join(';')};${spans.map((_, i) => `[s${i}]`).join('')}concat=n=${spans.length}:v=0:a=1[out]`
  const script = path.join(tmpDir, 'voicecut.txt')
  writeFileSync(script, graph)
  // "-/filter_complex <file>" reads the graph from a file (ffmpeg 7+); -filter_complex_script is gone in ffmpeg 8+
  await ffmpeg(['-v', 'error', '-y', '-i', input, '-/filter_complex', script, '-map', '[out]', '-ar', '48000', '-c:a', 'pcm_s16le', output])
}

/**
 * Level of the voice in 10 ms frames, for moving cut points out of speech. quietBefore(t) walks back from t
 * while the voice is still speaking (louder than the median speech level minus 20 dB), at most `max` s;
 * quietAfter(t) walks forward the same way.
 */
export async function loadEnergy(file) {
  const raw = await new Promise((resolve, reject) => {
    const p = spawn('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', '16000', '-f', 's16le', '-'], { windowsHide: true })
    const chunks = []
    p.stdout.on('data', (d) => chunks.push(d))
    p.on('close', (code) => (code === 0 ? resolve(Buffer.concat(chunks)) : reject(new Error(`ffmpeg ${code}`))))
  })
  return energyFrom(new Int16Array(raw.buffer, raw.byteOffset, Math.floor(raw.length / 2)), 16000)
}

export function energyFrom(samples, rate) {
  const hop = Math.round(rate / 100)
  const n = Math.floor(samples.length / hop)
  const db = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    let sum = 0
    for (let j = i * hop; j < (i + 1) * hop; j++) sum += (samples[j] / 32768) ** 2
    db[i] = 10 * Math.log10(sum / hop + 1e-12)
  }
  const sorted = [...db].sort((x, y) => x - y)
  const speech = sorted[Math.floor(sorted.length * 0.7)] // the loud 30 % is speech
  const thr = speech - 20
  const at = (t) => db[Math.min(n - 1, Math.max(0, Math.round(t * 100)))] ?? -120
  return {
    thr,
    // a cut point needs real silence, not the 20-40 ms dip between two syllables: walk until QUIET_RUN of
    // quiet frames in a row and cut at the speech-side end of that run
    quietBefore(t, max) {
      let x = t
      let run = 0
      while (x > 0 && t - x < max) {
        if (at(x - 0.01) > thr) run = 0
        else if (++run >= QUIET_RUN) return r3(x + (run - 1) * 0.01)
        x -= 0.01
      }
      return x <= 0 ? 0 : t - max
    },
    /** Start of the first sound in the file (50 ms above the threshold), 0 when there is none. */
    firstSound() {
      let run = 0
      for (let i = 0; i < n; i++) {
        if (db[i] > thr) {
          if (++run >= 5) return r3((i - run + 1) / 100)
        } else run = 0
      }
      return 0
    },
    loudShare(a, b) {
      let n0 = 0
      let k = 0
      for (let x = a; x < b; x += 0.01, n0++) if (at(x) > thr) k++
      return n0 ? k / n0 : 0
    },
    quietAfter(t, max) {
      let x = t
      let run = 0
      while (x < n / 100 && x - t < max) {
        if (at(x) > thr) run = 0
        else if (++run >= QUIET_RUN) return r3(x - (run - 1) * 0.01)
        x += 0.01
      }
      return Math.min(x, t + max)
    },
  }
}
