// Motion graphics on top of a finished Studio render. The Studio exports a card timeline
// (<render>.cards.json: hook title, money count-up, FRÜHER/HEUTE chips, CTA, progress) in
// output-video time; this module poses worker/motion/overlay.html in headless Chrome frame by
// frame (transparent PNGs, only around the cards) and composites them over the video with ffmpeg.
// Approach after motion-kit (github.com/Barty-Bart/motion-graphics, MIT): time-pure seek(t) scenes.
import { execFile, spawn } from 'node:child_process'
import { cpuBudget } from './cpu.mjs'
import { freshProfile, removeProfile } from './chrome.mjs'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { totalmem } from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { promisify } from 'node:util'

const run = promisify(execFile)
const OVERLAY = fileURLToPath(new URL('../motion/overlay.html', import.meta.url))
export const VISUAL = new Set(['hook', 'number', 'chip', 'cta'])

/** Time windows that need overlay frames: each card plus its entrance/exit, merged when they touch.
 *  Accepts the scene list of the planner (every scene is visual) or the Studio's legacy events. */
export function segmentsOf(events, duration, { pre = 0.02, post = 0.5, all = false } = {}) {
  const spans = (events || [])
    .filter((e) => (all || VISUAL.has(e.type)) && Number.isFinite(e.start) && Number.isFinite(e.end) && e.end > e.start)
    .map((e) => [Math.max(0, e.start - pre), Math.min(duration, e.end + post)])
    .filter(([a, b]) => b > a)
    .sort((a, b) => a[0] - b[0])
  const out = []
  for (const [a, b] of spans) {
    const last = out[out.length - 1]
    if (last && a <= last.to + 0.05) last.to = Math.max(last.to, b)
    else out.push({ from: a, to: b })
  }
  return out
}

/** "30000/1001" | "30/1" -> number */
export function parseRate(r) {
  const [n, d] = String(r || '').split('/').map(Number)
  const v = d ? n / d : n
  return Number.isFinite(v) && v > 0 ? v : 30
}

/** ffmpeg arguments: one PNG-sequence input per segment, each shifted to its start time. */
export function compositeArgs({ video, segments, fps, out, progress = null, sfx = [], sfxDir = '', master = false, baseFilter = null, finalFilter = null, extraInputs = [], encode = null, audioPad = 0 }) {
  const args = ['-v', 'error', '-y', '-i', video]
  const parts = []
  let last = '0:v'
  // extra inputs (masks, plates) come after the segments and sound effects; their first index:
  const extraIndex = 1 + segments.length + sfx.length
  // baseFilter(extraIndex): a filter chain from [0:v] to [base] for the video under the graphics
  // (zoom punches, frosted-glass blur regions); finalFilter(extraIndex): from [fin_in] to [fin_out]
  // on the finished picture (flash frames, glitch)
  if (baseFilter) {
    parts.push(baseFilter(extraIndex))
    last = 'base'
  }
  segments.forEach((s, i) => {
    args.push('-framerate', String(fps), '-i', s.pattern)
    const k = i + 1
    parts.push(`[${k}:v]format=rgba,setpts=N/${fps}/TB+${s.from.toFixed(3)}/TB[o${k}]`)
    parts.push(`[${last}][o${k}]overlay=${s.x || s.y ? `x=${s.x}:y=${s.y}:` : ''}eof_action=pass:format=auto:enable='between(t,${s.from.toFixed(3)},${(s.to + 0.1).toFixed(3)})'[v${k}]`)
    last = `v${k}`
  })
  if (progress) {
    parts.push(`color=c=${progress.color}:s=${progress.width}x${progress.height}:r=${fps}[bar]`)
    parts.push(`[${last}][bar]overlay=x='-w+w*t/${progress.duration.toFixed(3)}':y=0:shortest=1[vp]`)
    last = 'vp'
  }
  if (finalFilter) {
    parts.push(`[${last}]null[fin_in]`)
    parts.push(finalFilter(extraIndex))
    last = 'fin_out'
  }
  parts.push(`[${last}]format=yuv420p[vout]`)
  // Sound effects of the graphics: each file trimmed to its length with a short fade, its own
  // level minus 6 dB headroom (nine pack files decode over 0 dBFS), delayed to its time, mixed
  // under the voice, limited; then the whole mix mastered to -14 LUFS / -1 dBTP (house rule).
  let audio = null
  if (sfx.length || master) {
    const first = segments.length + 1
    const labels = []
    sfx.forEach((e, j) => {
      args.push('-i', path.resolve(sfxDir, e.file)) // absolute paths (Erik's sounds) work too
      // at least 0.6 s with a fade over the last third: whooshes and hits cut at 0.3 s sounded chopped (user 2026-11-15)
      const len = Math.max(0.6, e.maxDur || 1)
      const ms = Math.max(0, Math.round(e.t * 1000))
      parts.push(`[${first + j}:a]aformat=sample_rates=48000:channel_layouts=stereo,atrim=0:${len.toFixed(3)},highpass=f=150:poles=2,afade=t=out:curve=qsin:st=${Math.max(0, len - Math.min(0.35, len * 0.4)).toFixed(3)}:d=${Math.min(0.35, len * 0.4).toFixed(3)},volume=${((e.gainDb ?? -14) - 6).toFixed(1)}dB,adelay=${ms}|${ms}[sx${j}]`)
      labels.push(`[sx${j}]`)
    })
    parts.push('[0:a]aformat=sample_rates=48000:channel_layouts=stereo[voice]')
    // sounds marked `duck` (the graphics' matched sounds, lib/mgsfx.mjs) go on a bus the voice ducks: while he talks
    // they sit ~6 dB lower, in his pauses they ring out (owner 2026-11-29: sounds under the voice, never over it)
    const ducked = labels.filter((_, j) => sfx[j].duck)
    const plain = labels.filter((_, j) => !sfx[j].duck)
    if (ducked.length) {
      parts.push('[voice]asplit=2[voicem][vkey]')
      // padded with silence: the bus runs as long as the voice that keys it (no waiting on a finished input)
      parts.push(`${ducked.join('')}${ducked.length > 1 ? `amix=inputs=${ducked.length}:duration=longest:dropout_transition=0:normalize=0` : 'anull'},apad[dbus]`)
      parts.push('[dbus][vkey]sidechaincompress=threshold=0.04:ratio=4:attack=8:release=220:makeup=1[dduck]')
      parts.push(`[voicem]${plain.join('')}[dduck]amix=inputs=${plain.length + 2}:duration=first:dropout_transition=0:normalize=0,alimiter=limit=0.89:level=false[mixed]`)
    } else if (labels.length) parts.push(`[voice]${labels.join('')}amix=inputs=${labels.length + 1}:duration=first:dropout_transition=0:normalize=0,alimiter=limit=0.89:level=false[mixed]`)
    else parts.push('[voice]anull[mixed]')
    const tp = 'aresample=192000,alimiter=limit=0.708:attack=0.5:release=50:level=false,aresample=48000' // 4x oversampled, -3 dB: hard clicks (shutter + slam) came out at +0.5 dBTP after AAC at -2 dB (2026-11-15)
    parts.push(master ? `[mixed]loudnorm=I=-14:TP=-1.5:LRA=11,${tp}${audioPad > 0 ? `,apad=pad_dur=${audioPad.toFixed(4)}` : ''}[aout]` : `[mixed]${tp}${audioPad > 0 ? `,apad=pad_dur=${audioPad.toFixed(4)}` : ''}[aout]`) // 4x oversampled limiter: true peak stays under -1 dBTP after AAC
    audio = '[aout]'
  } else if (audioPad > 0) {
    // the finish adds black frames at the end: the sound is padded by as much (refPost did -af apad)
    parts.push(`[0:a]apad=pad_dur=${audioPad.toFixed(4)}[aout]`)
    audio = '[aout]'
  }
  for (const x of extraInputs) args.push(...(Array.isArray(x) ? x : ['-i', x]))
  args.push('-filter_complex', parts.join(';'), '-map', '[vout]')
  if (audio) args.push('-map', audio, '-c:a', 'aac', '-b:a', '192k', '-ar', '48000')
  else args.push('-map', '0:a?', '-c:a', 'copy')
  args.push(...(encode ?? ['-c:v', 'libx264', '-crf', '19', '-preset', 'veryfast']), '-movflags', '+faststart', out)
  return args
}

export async function probeVideo(file) {
  const { stdout } = await run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,r_frame_rate:format=duration', '-of', 'json', file])
  const j = JSON.parse(stdout)
  const s = j.streams?.[0] ?? {}
  return { width: s.width, height: s.height, fps: parseRate(s.r_frame_rate), duration: Number(j.format?.duration) || 0 }
}

function ffmpeg(args) {
  return new Promise((resolve, reject) => {
    const p = spawn('ffmpeg', args, { windowsHide: true })
    let err = ''
    p.stderr.on('data', (d) => (err = (err + d).slice(-2000)))
    p.on('error', reject)
    p.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg ${code}: ${err.trim().split('\n').pop()}`))))
  })
}

/**
 * Renders the cards over `video` into `out`. Returns { out, frames, segments } or null when there
 * is nothing to draw. `launch` is injectable for tests; defaults to puppeteer's bundled Chrome.
 */
/**
 * Where the frame list may be split between Chrome instances without changing a pixel: only at a frame
 * where every visible scene appears for the first time. Chrome keeps a layer's first raster (its scale, its
 * tiles), so a run that started in the middle of a scene drew its first frames a little differently.
 * Returns the start index of each run (always 0 first), aiming at equal runs. `scenes` without times
 * (Studio cards) can split anywhere.
 */
export function laneCuts(times, scenes, lanes) {
  if (lanes <= 1 || times.length < 2) return [0]
  const on = (s, t) => t >= s.start - 1e-6 && t <= s.end + 1e-6
  const ok = (i) => scenes.every((s) => !on(s, times[i]) || !on(s, times[i - 1]))
  const cuts = [0]
  for (let k = 1; k < lanes; k++) {
    const want = Math.round((times.length * k) / lanes)
    let best = -1
    for (let d = 0; d < times.length && best < 0; d++) {
      for (const i of [want - d, want + d]) if (i > cuts.at(-1) && i < times.length && ok(i)) { best = i; break }
    }
    if (best > cuts.at(-1)) cuts.push(best)
  }
  return [...new Set(cuts)].sort((a, b) => a - b)
}

/** Frames per overlay chunk (one PNG sequence, one clip area). */
export const CHUNK = 120
/** A screenshot normally takes well under a second: 3 min without an answer is a hung Chrome, not a slow one. */
const PROTOCOL_TIMEOUT = Number(process.env.MOTION_PROTOCOL_TIMEOUT) || 180_000
const LANE_RETRIES = 3
/** MOTION_CLIP=1 switches the clipping on (not yet verified on all scene types, so off by default). */
const CLIP = process.env.MOTION_CLIP === '1' // off until checked pixel for pixel on every scene type
/** Reach of the widest shadow or glow outside an element's box (box-shadow up to 120 px blur + offset). */
export const CLIP_MARGIN = 240

/**
 * The capture area of one chunk from the drawn boxes of its frames ({ x0, y0, x1, y1 } in stage pixels,
 * null when nothing is drawn): their union plus CLIP_MARGIN, on even device pixels, inside the stage.
 * No clip when it would cover more than 70 % of the frame. Returns { clip, x, y } (x, y in video pixels).
 */
export function chunkClip(boxes, stageW, stageH, k = 1) {
  const bs = boxes.filter(Boolean)
  if (!bs.length) return { clip: { x: 0, y: 0, width: 2 / k, height: 2 / k }, x: 0, y: 0 }
  const even = (v) => Math.floor((v * k) / 2) * 2
  const x0 = even(Math.max(0, Math.min(...bs.map((b) => b.x0)) - CLIP_MARGIN))
  const y0 = even(Math.max(0, Math.min(...bs.map((b) => b.y0)) - CLIP_MARGIN))
  const x1 = Math.min(stageW * k, Math.ceil((Math.min(stageW, Math.max(...bs.map((b) => b.x1)) + CLIP_MARGIN) * k / 2) * 2))
  const y1 = Math.min(stageH * k, Math.ceil((Math.min(stageH, Math.max(...bs.map((b) => b.y1)) + CLIP_MARGIN) * k / 2) * 2))
  if ((x1 - x0) * (y1 - y0) > 0.7 * stageW * stageH * k * k) return { clip: null, x: 0, y: 0 }
  return { clip: { x: x0 / k, y: y0 / k, width: (x1 - x0) / k, height: (y1 - y0) / k }, x: x0, y: y0 }
}

/** Parallel Chrome instances for the overlay frames: MOTION_PAGES, else half the cores (each Chrome keeps
 *  about two busy: renderer and raster), at most 8. */
// one capturing Chrome per 4 GB of memory: on an 8 GB Mac three Chromes pushed it into swap until a single
// screenshot took longer than puppeteer's 180 s and the whole video failed (2026-12-02)
const GB = 1024 ** 3
/** `caffeinate -du -w <worker>`: display on (and woken if it was off) until killed or the worker exits. */
export function keepDisplayAwake(pid = process.pid) {
  try {
    const p = spawn('caffeinate', ['-d', '-u', '-w', String(pid)], { stdio: 'ignore' })
    p.on('error', () => undefined)
    return p
  } catch {
    return null
  }
}

export function pagesFor(env = process.env, cores = cpuBudget(env), mem = totalmem()) {
  const n = Number(env.MOTION_PAGES)
  if (Number.isInteger(n) && n > 0) return n
  return Math.max(1, Math.min(8, Math.floor(cores / 2), Math.floor(mem / (4 * GB))))
}

export async function renderMotion({ cards, video, out, tmpDir, log = () => {}, launch, profileRoot = '', sfx = [], sfxDir = '', master = false, baseFilter = null, finalFilter = null, extraInputs = [], encode = null, layers = null }) {
  const info = await probeVideo(video)
  const duration = info.duration || cards.duration || 0
  const planned = Array.isArray(cards.scenes)
  let segments = planned ? segmentsOf(cards.scenes, duration, { all: true }) : segmentsOf(cards.events, duration)
  const nSegments = segments.length
  const bar = planned ? null : (cards.events || []).find((e) => e.type === 'progress')
  if (!segments.length && !bar && !sfx.length && !master && !baseFilter && !finalFilter) return null

  const k = Math.min(info.width, info.height) / 1080
  const stageW = Math.round(info.width / k)
  const stageH = Math.round(info.height / k)
  const dir = path.join(tmpDir, `motion-${process.pid}-${Date.now()}`)
  await mkdir(dir, { recursive: true })
  let frames = 0
  const tCap = performance.now()
  // every Chrome gets its own fresh profile (lib/chrome.mjs), removed when it disconnects: a profile left locked by a
  // killed Chrome can never block a later launch
  const doLaunch = launch ?? (async () => {
    const userDataDir = profileRoot ? freshProfile(profileRoot) : undefined
    const browser = await (await import('puppeteer')).default
      .launch({ headless: true, protocolTimeout: PROTOCOL_TIMEOUT, args: ['--disable-gpu', '--hide-scrollbars'], ...(userDataDir ? { userDataDir } : {}) })
      .catch((e) => {
        if (userDataDir) removeProfile(userDataDir)
        throw e
      })
    if (userDataDir) browser.once('disconnected', () => removeProfile(userDataDir))
    return browser
  })
  // every frame is a pure function of its time (seek(t) poses each scene from t alone), so the frames are
  // split into contiguous runs, one Chrome each, all in parallel. One browser per run, not one tab: tabs of
  // the same page share a renderer process and would draw one after another again.
  // Each segment is cut into chunks of CHUNK frames; each chunk becomes its own PNG sequence holding only the
  // area where something is drawn in it (plus a margin for shadows and glows), placed back at its offset in
  // the composite. A caption band is a third of the frame: Chrome encodes and ffmpeg decodes a third of the
  // pixels. A chunk that would cover most of the frame stays full size.
  const jobs = []
  const chunks = []
  for (const [i, s] of segments.entries()) {
    const n = Math.max(1, Math.round((s.to - s.from) * info.fps))
    for (let f0 = 0; f0 < n; f0 += CHUNK) {
      const cDir = path.join(dir, `s${i}c${f0}`)
      await mkdir(cDir)
      const c = { from: s.from + f0 / info.fps, to: f0 + CHUNK >= n ? s.to : s.from + (f0 + CHUNK) / info.fps, pattern: path.join(cDir, '%05d.png'), jobs: [] }
      for (let f = f0; f < Math.min(n, f0 + CHUNK); f++) {
        const j = { t: s.from + f / info.fps, file: path.join(cDir, `${String(f - f0).padStart(5, '0')}.png`), chunk: c }
        jobs.push(j)
        c.jobs.push(j)
      }
      chunks.push(c)
    }
    frames += n
  }
  const cuts = laneCuts(jobs.map((j) => j.t), planned ? cards.scenes : [], Math.max(1, Math.min(pagesFor(), Math.ceil(jobs.length / 120))))
  const lanes = cuts.length
  const parts = cuts.map((c, i) => jobs.slice(c, cuts[i + 1] ?? jobs.length))
  const setupData = { ...cards, stageW, stageH, orientation: info.width > info.height ? 'landscape' : 'portrait' }
  const errors = []
  const open = async () => {
    const browser = await doLaunch()
    const page = await browser.newPage()
    page.on('pageerror', (e) => errors.push(e.message))
    await page.setViewport({ width: stageW, height: stageH, deviceScaleFactor: k })
    await page.goto(pathToFileURL(OVERLAY).href)
    await page.evaluate(() => document.fonts.ready)
    await page.evaluate((d) => window.setup(d), setupData)
    return { browser, page }
  }
  // 1. where is something drawn? Measured in browsers of their own (no screenshot, no paint), so the
  //    capturing browsers below draw exactly as before
  if (jobs.length && CLIP) {
    await Promise.all(
      parts.map(async (part) => {
        const { browser, page } = await open()
        try {
          const boxes = await page.evaluate((ts) => ts.map((t) => (window.seek(t), window.drawnBox())), part.map((j) => j.t))
          part.forEach((j, x) => (j.box = boxes[x]))
        } finally {
          await browser.close().catch(() => undefined)
        }
      }),
    )
    for (const c of chunks) Object.assign(c, chunkClip(c.jobs.map((j) => j.box), stageW, stageH, k))
  }
  // 2. capture, each lane in parallel, each chunk clipped to its area
  // a Chrome that hangs on one screenshot (seen on an 8 GB Mac under swap, 2026-12-02: the same frame never came
  // back, not even after 10 min) is closed and a fresh one goes on from that frame. Every frame is a pure
  // function of its time, so the restart draws exactly what the hung one would have.
  const lane = async (part) => {
    let x = 0
    for (let attempt = 0; ; attempt++) {
      const { browser, page } = await open()
      try {
        for (; x < part.length; x++) {
          const j = part[x]
          await page.evaluate((t) => window.seek(t), j.t)
          const clip = j.chunk.clip ? { ...j.chunk.clip, scale: 1 } : undefined
          await writeFile(j.file, await page.screenshot({ type: 'png', omitBackground: true, optimizeForSpeed: true, ...(clip ? { clip } : {}) }))
        }
        return
      } catch (e) {
        if (attempt >= LANE_RETRIES || !/timed out|Target closed|Session closed|detached/i.test(String(e?.message))) throw e
        log(`  Motion Graphics: Chrome hing bei Bild ${x + 1}/${part.length}, neu gestartet (${attempt + 1}/${LANE_RETRIES})`)
      } finally {
        await browser.close().catch(() => undefined)
      }
    }
  }
  // macOS: while the display sleeps, headless Chrome stops drawing and a screenshot never returns (2026-12-02:
  // every failed Just Cut on the Mac fell exactly into a display-off span, every one with the screen on passed).
  // Keep the display awake just for the capture; caffeinate ends with us even if the worker is killed.
  const awake = process.platform === 'darwin' && jobs.length ? keepDisplayAwake() : null
  try {
    if (jobs.length) await Promise.all(parts.map(lane))
  } finally {
    awake?.kill()
  }
  if (errors.length) throw new Error(`Overlay-Fehler: ${errors[0]}`)
  const area = chunks.reduce((a, c) => a + c.jobs.length * (c.clip ? c.clip.width * c.clip.height : stageW * stageH), 0) / Math.max(1, frames * stageW * stageH)
  log(`  Motion Graphics: ${nSegments} Einblendung(en), ${frames} Frames, ${lanes} parallel, ${Math.round(area * 100)} % der Fläche ⏱ Aufnahme ${((performance.now() - tCap) / 1000).toFixed(1)} s`)
  segments = chunks
  const tMix = performance.now()
  const progress = bar ? { color: 'white@0.85', width: info.width, height: Math.max(6, Math.round(8 * k)), duration } : null
  try {
    // the layers of the one-pass finish (lib/onepass.mjs) render while the captions were captured; they are awaited
    // only now
    const more = layers ? await layers() : {}
    const args = compositeArgs({ video, segments, fps: info.fps, out, progress, sfx, sfxDir, master, baseFilter, finalFilter, extraInputs, encode, ...more })
    // a long graph (the zoom track's expressions) goes into a file: Windows ends a command line at 32k characters
    const fc = args.indexOf('-filter_complex')
    if (fc >= 0 && args[fc + 1].length > 8000) {
      const gf = path.join(dir, 'graph.txt')
      await writeFile(gf, args[fc + 1])
      args.splice(fc, 2, '-/filter_complex', gf)
    }
    await ffmpeg(args)
    log(`  ⏱ Zusammensetzen ${((performance.now() - tMix) / 1000).toFixed(1)} s`)
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => undefined)
  }
  return { out, frames, segments: nSegments }
}

/** The Studio writes <render>.cards.json next to the mp4 (cards mode 'json'). */
export async function readCards(videoFile, cardsFile) {
  const p = cardsFile ? path.join(path.dirname(videoFile), cardsFile) : videoFile.replace(/\.mp4$/i, '.cards.json')
  try {
    const j = JSON.parse(await readFile(p, 'utf8'))
    return Array.isArray(j?.events) || Array.isArray(j?.sentences) ? j : null
  } catch {
    return null
  }
}
