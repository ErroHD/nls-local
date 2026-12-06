// Beat and drop detection for "per Beatdrop editen" (Erik, 2026-12-05): slide changes and clip cuts land on the
// beat of the sound, and the first change lands on the drop. Pure JS on the decoded PCM, no extra dependency.
import { execFileSync } from 'node:child_process'

export const SR = 22050
const HOP = 512 // ~23 ms frames

/** Mono float PCM of a sound file (from offset, at most `seconds`) via ffmpeg. */
export function decodePcm(file, offset = 0, seconds = 90) {
  const buf = execFileSync('ffmpeg', ['-v', 'error', '-ss', String(offset), '-t', String(seconds), '-i', file, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 })
  const copy = new Uint8Array(buf) // aligned for Float32Array
  return new Float32Array(copy.buffer, 0, Math.floor(copy.length / 4))
}

/**
 * Tempo, beat grid and drop of a piece of music.
 * Returns { bpm, period (s), beats: [s…], drop: s | null, duration }.
 * Beats: onset strength from two bands (one-pole low-pass at 150 Hz for kick/bass, and the rest), tempo by
 * autocorrelation between 70 and 180 BPM (leaning towards 120), phase by the strongest grid. Drop: the moment the
 * loudness rises most (1.5 s after vs 1.5 s before), snapped to the nearest beat; null when nothing rises clearly.
 */
export function analyse(samples, sr = SR) {
  const fps = sr / HOP
  const n = Math.floor(samples.length / HOP)
  const duration = samples.length / sr
  if (n < fps * 3) return { bpm: null, period: null, beats: [], drop: null, duration }
  const a = Math.exp((-2 * Math.PI * 150) / sr)
  let lp = 0
  const eLow = new Float64Array(n)
  const eHigh = new Float64Array(n)
  const loud = new Float64Array(n)
  for (let f = 0; f < n; f++) {
    let sl = 0
    let sh = 0
    for (let i = f * HOP; i < (f + 1) * HOP; i++) {
      const x = samples[i]
      lp = (1 - a) * x + a * lp
      sl += lp * lp
      sh += (x - lp) * (x - lp)
    }
    eLow[f] = Math.log(1e-10 + sl / HOP)
    eHigh[f] = Math.log(1e-10 + sh / HOP)
    loud[f] = Math.log(1e-10 + (sl + sh) / HOP)
  }
  const onset = new Float64Array(n)
  for (let f = 1; f < n; f++) onset[f] = Math.max(0, eLow[f] - eLow[f - 1]) + Math.max(0, eHigh[f] - eHigh[f - 1])
  const mean = onset.reduce((s, v) => s + v, 0) / n
  for (let f = 0; f < n; f++) onset[f] = Math.max(0, onset[f] - mean)

  // tempo
  const minLag = Math.floor((fps * 60) / 180)
  const maxLag = Math.ceil((fps * 60) / 70)
  const ac = new Float64Array(maxLag + 2)
  for (let lag = minLag - 1; lag <= maxLag + 1; lag++) {
    let s = 0
    for (let i = 0; i + lag < n; i++) s += onset[i] * onset[i + lag]
    ac[lag] = s / (n - lag)
  }
  let lag = minLag
  let best = -1
  for (let l = minLag; l <= maxLag; l++) {
    const bpm = (60 * fps) / l
    const w = Math.exp(-0.5 * (Math.log2(bpm / 120) / 0.6) ** 2)
    if (ac[l] * w > best) {
      best = ac[l] * w
      lag = l
    }
  }
  // parabolic refinement to a fractional lag
  const y0 = ac[lag - 1]
  const y1 = ac[lag]
  const y2 = ac[lag + 1]
  const den = y0 - 2 * y1 + y2
  const lagF = den ? lag + (0.5 * (y0 - y2)) / den : lag
  if (!(best > 0)) return { bpm: null, period: null, beats: [], drop: null, duration }

  // phase
  let phase = 0
  let phaseScore = -1
  for (let p = 0; p < lag; p++) {
    let s = 0
    for (let t = p; t < n; t += lagF) s += onset[Math.round(t)] ?? 0
    if (s > phaseScore) {
      phaseScore = s
      phase = p
    }
  }
  const beats = []
  for (let t = phase; t < n; t += lagF) beats.push(t / fps)
  const period = lagF / fps

  // drop
  // mean power (not mean log) over 1.5 s after vs before; searched from 2 s on so the fade-in of a cut-out sound
  // does not count as a drop
  const win = Math.round(1.5 * fps)
  const pow = loud.map((v) => Math.exp(v))
  let drop = null
  let rise = Math.log(2.5) // at least ~4 dB louder on average
  for (let f = Math.max(win, Math.round(2 * fps)); f < Math.min(n - win, Math.round(12 * fps)); f++) {
    let before = 0
    let after = 0
    for (let i = 0; i < win; i++) {
      before += pow[f - win + i]
      after += pow[f + i]
    }
    const r = Math.log((after + 1e-12) / (before + 1e-12))
    if (r > rise) {
      rise = r
      drop = f / fps
    }
  }
  if (drop !== null) drop = nearest(beats, drop)
  return { bpm: Math.round((60 / period) * 10) / 10, period, beats, drop, duration }
}

const nearest = (beats, t) => beats.reduce((b, x) => (Math.abs(x - t) < Math.abs(b - t) ? x : b), beats[0] ?? t)

/**
 * Slide lengths on the beat. targets are the wanted seconds per slide; their sum (the post's length) stays about the
 * same. The first change lands on the drop when the drop comes after 1.5 s and not much later than the first slide
 * wants; the other slides then share the rest of the length (each still readable, else the drop is ignored). Every
 * other change lands on the beat nearest to its target, never shorter than 60 % of it (90 % for the last slide, the
 * CTA). Without beats the targets stay as they are.
 */
export function slideTimes(targets, info) {
  if (!info?.beats?.length) return targets
  const total = targets.reduce((a, b) => a + b, 0)
  let goals = targets
  let onDrop = false
  if (targets.length > 1 && info.drop !== null && info.drop >= 1.5 && info.drop <= targets[0] + 2.5 && info.drop < total - 2.4) {
    const rest = targets.slice(1)
    const scaled = rest.map((x) => (x * (total - info.drop)) / (total - targets[0]))
    if (scaled.every((x) => x >= 1.2) && scaled.at(-1) >= Math.min(2.5, rest.at(-1))) {
      goals = [info.drop, ...scaled]
      onDrop = true
    }
  }
  const cuts = []
  let t = 0
  goals.forEach((want, i) => {
    let cut
    if (i === 0 && onDrop) cut = info.drop
    else {
      const min = i === goals.length - 1 ? 0.9 : 0.6
      // never under 1.2 s: nobody reads a slide that is shorter
      const cands = info.beats.filter((b) => b >= t + Math.max(want * min, Math.min(want, 1.2)))
      cut = cands.length ? nearest(cands, t + want) : t + want
    }
    cuts.push(cut)
    t = cut
  })
  return cuts.map((c, i) => Math.round((c - (i ? cuts[i - 1] : 0)) * 1000) / 1000)
}

/**
 * Clip cuts for a video background: the first cut on the drop (when it comes between 1 and 4 s), then every k beats,
 * k chosen so a clip lasts about `target` seconds (faster cuts = smaller target). Ends on the beat nearest to total.
 * Returns clip lengths in seconds. Without beats: equal pieces of `target`.
 */
export function cutTimes(total, info, target = 1.2) {
  const out = []
  if (!info?.beats?.length) {
    for (let t = 0; t < total - 0.05; t += target) out.push(Math.min(target, total - t))
    return out
  }
  const k = Math.max(1, Math.round(target / info.period))
  const beats = info.beats
  const end = nearest(beats.filter((b) => b > total * 0.8), total)
  const cuts = []
  if (info.drop !== null && info.drop >= 1 && info.drop <= 4) cuts.push(info.drop)
  let idx = cuts.length ? beats.indexOf(cuts[0]) : beats.findIndex((b) => b >= target * 0.8)
  if (!cuts.length && idx >= 0) cuts.push(beats[idx])
  while (idx >= 0 && beats[idx + k] !== undefined && beats[idx + k] < end - info.period * 0.5) {
    idx += k
    cuts.push(beats[idx])
  }
  // a last piece much shorter than the rest flashes by: merge it into the one before
  if (cuts.length > 1 && end - cuts.at(-1) < info.period * k * 0.6) cuts.pop()
  cuts.push(end)
  return cuts.map((c, i) => Math.round((c - (i ? cuts[i - 1] : 0)) * 1000) / 1000).filter((d) => d > 0.05)
}
