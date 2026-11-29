// QA gate on the finished MP4, before it is delivered (owner 2026-11-24: "manchmal wird es schwarz, flackert"; ported
// from branch video-quality, lib/qagate.mjs, for NLS Local after the cloud Just Cut of 2026-11-28 flickered).
//
//   black    blackdetect: any black stretch of one frame or more (we never cut to black on purpose)
//   flash    per-frame mean brightness (YAVG 0-255): a jump of more than 35 that reverses within 3 frames
//   frame    a single frame that belongs to neither neighbour while the neighbours match each other (a huge crop of
//            the picture for one frame, a frame of the next scene at a cut): what the brightness check misses when the
//            odd frame is about as bright as the picture around it (cloud Just Cut 2026-11-28, 65.4 s)
//   zoom     the camera of the plan against the zoom budget (rule 29, lib/zoom.mjs checkZoom)
// Single bad frames are repaired with the frame before them (repairFrames); what is left is reported, never hidden.
import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { checkZoom } from './zoom.mjs'

export const QA = { flashJump: 35, flashBack: 3, blackMin: 1 / 30, frame: { w: 48, h: 84, jump: 18, ratio: 0.45 } }

function ffRun(args, { binary = false } = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn('ffmpeg', ['-hide_banner', '-nostats', ...args], { windowsHide: true })
    let err = ''
    const out = []
    p.stderr.on('data', (d) => { err += d })
    p.stdout.on('data', (d) => out.push(d))
    p.on('error', reject)
    p.on('close', () => resolve({ err, out: binary ? Buffer.concat(out) : Buffer.concat(out).toString() }))
  })
}

/** The file's frame rate and duration (from ffmpeg's own header line). */
export async function videoInfo(file) {
  const { err } = await ffRun(['-i', file])
  const fm = err.match(/(\d+(?:\.\d+)?) fps/)
  const dm = err.match(/Duration: (\d+):(\d+):([\d.]+)/)
  return { fps: fm ? Number(fm[1]) : 30, duration: dm ? Number(dm[1]) * 3600 + Number(dm[2]) * 60 + Number(dm[3]) : null }
}

/** Parses signalstats' metadata print into frame times and mean luma. */
function parseLuma(out) {
  const t = []
  const y = []
  let cur = null
  for (const line of out.split(/\r?\n/)) {
    const m = line.match(/pts_time:([\d.]+)/)
    if (m) cur = Number(m[1])
    const v = line.match(/YAVG=([\d.]+)/)
    if (v && cur != null) { t.push(cur); y.push(Number(v[1])) }
  }
  return { t, y }
}

/** The black stretches blackdetect printed into ffmpeg's log. */
function parseBlack(err) {
  return [...err.matchAll(/black_start:([\d.]+)\s+black_end:([\d.]+)\s+black_duration:([\d.]+)/g)].map((m) => ({ start: Number(m[1]), end: Number(m[2]), dur: Number(m[3]) }))
}

function splitGrey(buf, w, h) {
  const n = Math.floor(buf.length / (w * h))
  return Array.from({ length: n }, (_, i) => buf.subarray(i * w * h, (i + 1) * w * h))
}

/**
 * Black, luma track and small grey frames of a file in ONE decode (was three parallel full-resolution decodes: the
 * 1080p decode is what costs, the three small scalers are cheap). Same filters as lumaTrack / greyFrames / findBlack,
 * except blackdetect looks at a 360 px wide picture (nearest-neighbour: sampled pixels, no blur) (black stays black; a 1080 px decode of it was the dearest of the three).
 */
export async function analyzeFile(file, { minDur = QA.blackMin, w = QA.frame.w, h = QA.frame.h } = {}) {
  const dir = mkdtempSync(path.join(tmpdir(), 'qa1-'))
  const greyFile = path.join(dir, 'grey.raw')
  try {
    const graph = `[0:v]split=3[a][b][c];[a]scale=180:-2,signalstats,metadata=print:file=-[l];[b]scale=360:-2:flags=neighbor,blackdetect=d=${minDur.toFixed(3)}:pic_th=0.98:pix_th=0.10[k];[c]scale=${w}:${h},format=gray[g]`
    const { err, out } = await ffRun(['-i', file, '-filter_complex', graph, '-map', '[l]', '-an', '-f', 'null', '-', '-map', '[k]', '-an', '-f', 'null', '-', '-map', '[g]', '-an', '-f', 'rawvideo', greyFile])
    return { luma: parseLuma(out), black: parseBlack(err), grey: splitGrey(readFileSync(greyFile), w, h) }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

/** Per-frame mean luma (YAVG) and the frame times. */
export async function lumaTrack(file) {
  const { out } = await ffRun(['-i', file, '-vf', 'scale=180:-2,signalstats,metadata=print:file=-', '-an', '-f', 'null', '-'])
  return parseLuma(out)
}

/** Flashes: a jump > jump that comes back (opposite sign, > jump/2) within `back` frames. */
export function findFlashes({ t, y }, { jump = QA.flashJump, back = QA.flashBack } = {}) {
  const out = []
  for (let i = 1; i < y.length; i++) {
    const d = y[i] - y[i - 1]
    if (Math.abs(d) <= jump) continue
    for (let k = i + 1; k <= Math.min(y.length - 1, i + back); k++) {
      const r = y[k] - y[i]
      if (Math.sign(r) === -Math.sign(d) && Math.abs(r) > jump / 2) { out.push({ t: t[i], jump: Math.round(d), back: Math.round(r), frames: k - i }); break }
    }
  }
  return out
}

/**
 * Odd single frames in a list of small grey frames (each w*h bytes): frame i differs from both neighbours by more than
 * `jump` (mean absolute difference, 0-255) while the neighbours are close to each other (under `ratio` of the smaller
 * jump). A cut is no flash: there the frame matches one side.
 */
export function findOddFrames(frames, { fps = 30, jump = QA.frame.jump, ratio = QA.frame.ratio } = {}) {
  const mad = (a, b) => { let s = 0; for (let k = 0; k < a.length; k++) s += Math.abs(a[k] - b[k]); return s / a.length }
  const out = []
  for (let i = 1; i + 1 < frames.length; i++) {
    const a = mad(frames[i - 1], frames[i])
    if (a <= jump) continue
    const b = mad(frames[i], frames[i + 1])
    if (b <= jump) continue
    const c = mad(frames[i - 1], frames[i + 1])
    if (c < Math.min(a, b) * ratio) out.push({ t: Math.round((i / fps) * 1000) / 1000, frame: i, jump: Math.round(Math.max(a, b)), frames: 1 })
  }
  return out
}

/** Every frame of the file as small grey pictures (QA.frame.w x QA.frame.h). */
export async function greyFrames(file, { w = QA.frame.w, h = QA.frame.h } = {}) {
  const { out } = await ffRun(['-v', 'error', '-i', file, '-vf', `scale=${w}:${h},format=gray`, '-an', '-f', 'rawvideo', '-'], { binary: true })
  return splitGrey(out, w, h)
}

export async function findBlack(file, minDur = QA.blackMin) {
  const { err } = await ffRun(['-i', file, '-vf', `blackdetect=d=${minDur.toFixed(3)}:pic_th=0.98:pix_th=0.10`, '-an', '-f', 'null', '-'])
  return parseBlack(err)
}

/**
 * The gate. `scenes`: the full-screen graphics of the plan ({ start, end }); their dark stages read as black to
 * blackdetect, inside a scene window that is no failure. `zoom`: the camera plan for checkZoom (null = not checked).
 * Returns { ok, reasons[], black, flashes, odd, zoom, frames }.
 */
export async function qaGate(file, { scenes = [], zoom = null, log = () => {} } = {}) {
  const [info, { black: black0, luma, grey }] = await Promise.all([videoInfo(file), analyzeFile(file)])
  const sceneWin = scenes.map((x) => [x.start, x.end])
  const black = black0.filter((b) => !sceneWin.some(([a, z]) => b.start >= a - 0.05 && b.end <= z + 0.05))
  const flashes = findFlashes(luma)
  // an odd frame the brightness check already found is one problem, not two
  const odd = findOddFrames(grey, { fps: info.fps }).filter((o) => !flashes.some((f) => Math.abs(f.t - o.t) < 0.5 / info.fps))
  const zoomRes = zoom ? checkZoom(zoom) : null
  const reasons = []
  if (black.length) reasons.push(`Schwarz: ${black.map((b) => `${b.start.toFixed(2)}+${b.dur.toFixed(2)}s`).join(', ')}`)
  if (flashes.length) reasons.push(`Blitz: ${flashes.map((f) => `${f.t.toFixed(2)} (${f.jump}/${f.back})`).join(', ')}`)
  if (odd.length) reasons.push(`Einzelbild: ${odd.map((o) => o.t.toFixed(2)).join(', ')}`)
  if (zoomRes && !zoomRes.ok) reasons.push(`Zoom: ${zoomRes.reasons.join('; ')}`)
  const res = { ok: !reasons.length, reasons, black, flashes, odd, zoom: zoomRes, frames: luma.y.length, fps: info.fps }
  log(`  QA: ${res.ok ? 'bestanden' : 'NICHT bestanden'} · ${luma.y.length} Bilder · ${black.length} Schwarz · ${flashes.length} Blitze · ${odd.length} Einzelbilder · Zoom ${zoomRes ? `max ${zoomRes.peak}x, ${zoomRes.moves.length} leichte` : '-'}${res.ok ? '' : ` · ${reasons.join(' | ')}`}`)
  return res
}

/**
 * Repairs isolated bad frames in place of a re-render: a flash of 1-3 frames, an odd single frame or a black stretch of
 * up to ~0.35 s is replaced by the frame before it (ffmpeg freezeframes); black at the very end is cut off. Returns the
 * new file or null when there was nothing repairable.
 */
export async function repairFrames(file, out, { flashes = [], odd = [], black = [], fps: fps0 = null } = {}) {
  // the file's own frame rate (Storytelling renders at 60 fps: frame numbers at 30 missed the black frame)
  const info = await videoInfo(file)
  const fps = fps0 ?? info.fps
  const total = info.duration ?? Infinity
  const spans = []
  for (const f of [...flashes, ...odd]) if (f.frames <= 3) { const a = Math.round(f.t * fps); if (a > 0) spans.push([a, a + f.frames - 1]) }
  let tail = null
  for (const b of black) {
    if (b.start > 1 && b.end >= total - 0.1 && b.dur <= 1) tail = Math.min(tail ?? Infinity, b.start)
    else if (b.dur <= 0.36 && b.start > 0) { const a = Math.round(b.start * fps); spans.push([a, Math.max(a, Math.round(b.end * fps) - 1)]) }
  }
  if (!spans.length && tail == null) return null
  // overlapping spans are one
  spans.sort((x, y) => x[0] - y[0])
  const merged = []
  for (const s of spans) { const p = merged.at(-1); if (p && s[0] <= p[1] + 1) p[1] = Math.max(p[1], s[1]); else merged.push([...s]) }
  // freezeframes takes the replacement frame from a second input: the same video, split
  const n = merged.length
  const parts = n ? [`[0:v]split=${n + 1}[v0]${merged.map((_, i) => `[r${i}]`).join('')}`] : ['[0:v]null[v0]']
  merged.forEach(([a, b], i) => parts.push(`[v${i}][r${i}]freezeframes=first=${a}:last=${b}:replace=${Math.max(0, a - 1)}[v${i + 1}]`))
  const { err } = await ffRun(['-v', 'error', '-y', '-i', file, '-filter_complex', parts.join(';'), '-map', `[v${n}]`, '-map', '0:a?', ...(tail != null ? ['-t', (tail - 0.001).toFixed(3)] : []), '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-movflags', '+faststart', out])
  if (err.trim()) throw new Error(`Reparatur: ${err.trim().slice(-200)}`)
  return out
}

/** The delivery message: "Fertig", plus in plain words what the video is missing or what the check still found. */
export function deliveryMessage(job) {
  const notes = []
  if (job.format === 'justcut' && job.mgIssues?.length) notes.push(`ACHTUNG: ${job.mgShown ? 'nicht alle' : 'keine'} Motion Graphics im Video (${job.mgIssues.join('; ')})`)
  if (job.qaIssues?.length) notes.push(`Prüfung: ${job.qaIssues.join('; ')}`)
  return notes.length ? `Fertig · ${notes.join(' · ')}`.slice(0, 500) : 'Fertig'
}
