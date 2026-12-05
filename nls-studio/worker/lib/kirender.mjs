// KI-Story rendering (ki-story/scripts: transcribe.py, seg.sh, render.sh, check.sh as one Node pipeline): probe the
// clips, transcribe the voice with word times, find the faces of every cut for the crop, cut the segments
// frame-exact at 60 fps (3 at a time), join them, burn in the captions and lay the voice under it alone.
// The planning (what to cut where) is lib/kistory.mjs.
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { bandStats, buildKitAss, capFontKey, CAP_FONTS, clipStats, cutColours } from './kicaps.mjs'
import { createRequire } from 'node:module'
import { fontFile, TEXT_FONTS } from '../../shared/textvariants.js'
import { ensureTtf } from './woff.mjs'
import { EDEL_FONTS, edelFontFile } from './kiedel.mjs'

const requireMod = createRequire(import.meta.url)
/** A variant's face as TTF in the render's fonts folder (libass opens no WOFF): made from the bundled @fontsource .woff. */
export function ensureEdelFonts(dir) {
  for (const id of Object.keys(EDEL_FONTS)) ensureTtf(requireMod.resolve(edelFontFile(id)), path.join(dir, `te-${id}.ttf`))
  ensureVariantFont('pop9', dir) // the title card face
}
export function ensureVariantFont(font, dir) {
  const key = capFontKey(font)
  if (!TEXT_FONTS[font] || !key.startsWith('tv-')) return null
  return ensureTtf(requireMod.resolve(fontFile(font, 'latin', 'woff')), path.join(dir, CAP_FONTS[key].file))
}
import { buildAss, CAP_MAX_W, CAP_X, CAP_Y_SQ, cropFrac, envelopeHoles, faceStandIns, facesInside, finalArgs, voiceArgs, FPS, H_FULL, otherIns, segmentArgs, sourceNeed, spliceWords, SQ, W, wantsFace, wordGaps, yearSpans } from './kistory.mjs'

const execFileP = promisify(execFile)
const HERE = path.dirname(fileURLToPath(import.meta.url))
const TOOLS = path.join(HERE, '..', 'tools')
// NLS Local keeps its caches in the customer's folder (WORKER_CACHE_DIR)
const CACHE = process.env.WORKER_CACHE_DIR || path.join(HERE, '..', 'cache')
export const KI_FONTS = ['Poppins-Bold.ttf', 'BarlowCondensed-Bold.ttf', 'Anton-Regular.ttf']

const run = (cmd, args, opts = {}) => execFileP(cmd, args, { maxBuffer: 16 * 1024 * 1024, windowsHide: true, ...opts })

/** Runs async jobs `limit` at a time, in order of the list. */
async function pool(list, limit, fn) {
  const out = new Array(list.length)
  let next = 0
  await Promise.all(
    Array.from({ length: Math.min(limit, list.length) }, async () => {
      while (next < list.length) {
        const i = next++
        out[i] = await fn(list[i], i)
      }
    }),
  )
  return out
}

// ---------- clips ---------------------------------------------------------------------------------------------

const PROBE_FILE = path.join(CACHE, 'ki-probe.json')
let probeCache = null
/** Length, upright size, frame rate and transfer (HLG / PQ) of a clip; cached by path + size + mtime. */
export async function probeClip(file) {
  const st = statSync(file)
  const key = `${file}|${st.size}|${Math.round(st.mtimeMs)}`
  if (!probeCache) {
    try {
      probeCache = JSON.parse(readFileSync(PROBE_FILE, 'utf8'))
    } catch {
      probeCache = {}
    }
  }
  if (probeCache[key]) return probeCache[key]
  const { stdout } = await run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,r_frame_rate,color_transfer:stream_side_data=rotation:format=duration', '-of', 'json', file])
  const j = JSON.parse(stdout)
  const s = j.streams?.[0] ?? {}
  const rot = Math.abs(Number((s.side_data_list ?? []).find((d) => d.rotation != null)?.rotation ?? 0))
  const [w, h] = rot === 90 || rot === 270 ? [s.height, s.width] : [s.width, s.height]
  const [a, b] = String(s.r_frame_rate ?? '30/1').split('/').map(Number)
  const info = { dur: Number(j.format?.duration) || 0, w, h, fps: b ? Math.round((a / b) * 10) / 10 : 30, tr: s.color_transfer ?? '' }
  probeCache[key] = info
  mkdirSync(CACHE, { recursive: true })
  writeFileSync(PROBE_FILE, JSON.stringify(probeCache))
  return info
}

// ---------- voice ----------------------------------------------------------------------------------------------

/**
 * Word timestamps of the voice (faster-whisper, German, tools/transcribe_nls.py with the niche's hotwords),
 * cached per voice CONTENT so a re-render or another video on the same audio never transcribes twice.
 */
export async function transcribeVoice(voice, { python, model = 'medium', log = () => {}, dur = null }) {
  const hash = createHash('sha1').update(readFileSync(voice)).digest('hex').slice(0, 12)
  const file = path.join(CACHE, 'ki-words', `${hash}-${model}-g1.json`)
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'))
  // the KI voices of the program come with their transcripts (worker/data/ki-words, same names)
  const shipped = path.join(HERE, '..', 'data', 'ki-words', path.basename(file))
  if (existsSync(shipped)) return JSON.parse(readFileSync(shipped, 'utf8'))
  const dir = path.join(CACHE, 'ki-words')
  mkdirSync(dir, { recursive: true })
  const raw = path.join(dir, `${hash}-${model}.json`)
  if (!existsSync(raw)) {
    log(`  Transkript (${model}) …`)
    await run(python, [path.join(TOOLS, 'transcribe_nls.py'), voice, raw, model], { timeout: 20 * 60_000 })
  }
  let words = JSON.parse(readFileSync(raw, 'utf8'))
  // stretches the model skipped: transcribed once more on their own, if there is sound in them
  const total = dur ?? Number((await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', voice])).stdout)
  for (const [a, b] of wordGaps(words, total)) {
    const from = Math.max(0, a - 0.15)
    const to = Math.min(total, b + 0.15)
    const { stderr } = await run('ffmpeg', ['-v', 'info', '-ss', from.toFixed(2), '-to', to.toFixed(2), '-i', voice, '-af', 'volumedetect', '-f', 'null', '-'])
    const mean = Number(/mean_volume: (-?[\d.]+) dB/.exec(stderr)?.[1] ?? -99)
    if (mean < -40) continue
    const wav = path.join(dir, `${hash}-gap.wav`)
    const part = path.join(dir, `${hash}-gap.json`)
    await run('ffmpeg', ['-v', 'error', '-y', '-ss', from.toFixed(2), '-to', to.toFixed(2), '-i', voice, '-ac', '1', '-ar', '16000', wav])
    await run(python, [path.join(TOOLS, 'transcribe_nls.py'), wav, part, model], { timeout: 10 * 60_000 })
    const before = words.length
    words = spliceWords(words, JSON.parse(readFileSync(part, 'utf8')), from, a, b)
    log(`  Lücke ${a.toFixed(1)}-${b.toFixed(1)} s neu transkribiert: ${words.length - before} Wörter`)
  }
  writeFileSync(file, JSON.stringify(words))
  return words
}

// ---------- faces ----------------------------------------------------------------------------------------------

/** Face boxes ([{x, y, w, h, score}] per frame) of clip frames at given times; [] for a frame that failed. */
async function framesFaces(list, { tmpDir, python, log, tag }) {
  const jobs = list.map((x, k) => ({ ...x, jpg: path.join(tmpDir, `face-${tag}-${k}.jpg`) }))
  await pool(jobs, 4, (j) => run('ffmpeg', ['-v', 'error', '-y', '-ss', Math.max(0, j.t).toFixed(3), '-i', j.file, '-frames:v', '1', '-vf', 'scale=-2:640', j.jpg]).catch(() => null))
  const have = jobs.filter((j) => existsSync(j.jpg))
  let boxes = []
  if (have.length) {
    try {
      const { stdout } = await run(python, ['-I', path.join(TOOLS, 'face_boxes.py'), ...have.map((j) => j.jpg)], { timeout: 5 * 60_000 })
      boxes = JSON.parse(stdout)
    } catch (e) {
      log(`  Gesichter nicht erkannt (${String(e.message).slice(0, 80)}): Bildmitte`)
    }
  }
  const byJpg = new Map(have.map((j, k) => [j.jpg, (boxes[k] ?? []).filter((f) => (f.score ?? 1) >= 0.75)]))
  return jobs.map((j) => byJpg.get(j.jpg) ?? [])
}

/**
 * Faces decide two things per cut (tools/face_boxes.py, YuNet on three frames of the piece: start, middle, end):
 * 1. where it starts: a cut that must show his face (the first one, clips marked "face") whose frames show none
 *    (the camera turned away) moves to the in-point of the same clip with the most frames with a face; when no
 *    place of that clip shows one (2026-11-21: "Hotelbett" on the ceiling), another clip of him with a face from
 *    `pool` takes the cut (kistory faceStandIns). At least 2 of the 3 frames must show a face;
 * 2. the crop ({x, y} fractions): every face of the three frames whole in the window. The revenue clip keeps
 *    Erik's 0.75 in 1:1 when its faces fit there. A full 9:16 cut of a 9:16 clip has nothing to crop.
 */
export async function faceCrops(plan, { layout, tmpDir, log = () => {}, python = 'python', pool = null }) {
  const out = { w: W, h: layout === 'sq' ? SQ.size : H_FULL }
  const croppable = (s) => {
    const sc = Math.max(out.w / s.clip.w, out.h / s.clip.h)
    return s.clip.h * sc - out.h > 1 || s.clip.w * sc - out.w > 1
  }
  const times = (s, start) => {
    const need = Math.max(0.1, sourceNeed(s))
    return s.kind === 'freeze' ? [start] : [start + 0.05, start + need / 2, start + Math.max(0.05, need - 0.1)]
  }
  const look = plan.map((s, i) => (s.clip && (croppable(s) || wantsFace(s, i)) ? i : -1)).filter((i) => i >= 0)
  const req = look.flatMap((i) => times(plan[i], plan[i].in).map((t) => ({ i, t, file: plan[i].clip.file })))
  const res = await framesFaces(req, { tmpDir, python, log, tag: 'a' })
  const frames = new Map()
  req.forEach((r, k) => frames.set(r.i, [...(frames.get(r.i) ?? []), res[k]]))
  const seen = (fr) => (fr ?? []).filter((f) => f.length).length
  // a frozen frame is one picture: it needs its face; a running cut needs one in 2 of its 3 frames
  const enough = (i) => (plan[i].kind === 'freeze' ? 1 : 2)

  // 2nd look for face cuts without a face: other in-points of the same clip
  const retry = look.filter((i) => wantsFace(plan[i], i) && seen(frames.get(i)) < enough(i))
  if (retry.length) {
    const req2 = retry.flatMap((i) => otherIns(plan[i]).flatMap((start) => times(plan[i], start).map((t) => ({ i, start, t, file: plan[i].clip.file }))))
    const res2 = await framesFaces(req2, { tmpDir, python, log, tag: 'b' })
    const alt = new Map()
    req2.forEach((r, k) => {
      const key = `${r.i}@${r.start}`
      alt.set(key, { i: r.i, start: r.start, fr: [...(alt.get(key)?.fr ?? []), res2[k]] })
    })
    let moved = 0
    for (const i of retry) {
      const best = [...alt.values()].filter((x) => x.i === i).sort((a, b) => seen(b.fr) - seen(a.fr) || a.start - b.start)[0]
      if (best && seen(best.fr) > seen(frames.get(i))) {
        plan[i].in = best.start
        frames.set(i, best.fr)
        moved++
      }
    }
    log(`  ${retry.length} Schnitt(e) ohne Gesicht, ${moved} auf eine Stelle mit Gesicht verschoben`)
  }

  // 3rd look: still no face -> another clip of him
  const still = look.filter((i) => wantsFace(plan[i], i) && seen(frames.get(i)) < enough(i))
  if (still.length && pool?.length) {
    let swapped = 0
    for (const i of still) {
      const cands = faceStandIns(plan, i, pool)
      const req3 = cands.flatMap((c) => {
        const probe = { ...plan[i], clip: c, in: c.range ? c.range[0] * c.dur : 0 }
        return [probe.in, ...otherIns(probe)].slice(0, 3).flatMap((start) => times(probe, start).map((t) => ({ c, start, t, file: c.file })))
      })
      const res3 = await framesFaces(req3, { tmpDir, python, log, tag: `c${i}` })
      const alt = new Map()
      req3.forEach((r, k) => {
        const key = `${r.c.id}@${r.start}`
        alt.set(key, { c: r.c, start: r.start, fr: [...(alt.get(key)?.fr ?? []), res3[k]] })
      })
      const best = [...alt.values()].sort((a, b) => seen(b.fr) - seen(a.fr))[0]
      if (best && seen(best.fr) >= enough(i)) {
        log(`  Schnitt ${i + 1}: ${plan[i].clip.note ?? plan[i].clip.name} zeigt kein Gesicht, dafür ${best.c.note ?? best.c.name}`)
        plan[i].clip = best.c
        plan[i].in = Math.round(best.start * 100) / 100
        frames.set(i, best.fr)
        swapped++
      }
    }
    log(`  ${still.length} Schnitt(e) weiter ohne Gesicht, ${swapped} mit einem anderen Clip von ihm`)
  }

  let withFace = 0
  for (const [i, s] of plan.entries()) {
    if (!s.clip) continue
    const faces = (frames.get(i) ?? []).flat()
    s.faces = faces
    if (faces.length) withFace++
    if (!croppable(s)) {
      s.crop = { x: 0.5, y: 0.5, faces: faces.length }
      continue
    }
    const src = { w: s.clip.w, h: s.clip.h }
    let crop = cropFrac(faces, src, out, 0.5)
    if (s.clip.role === 'revenue' && layout === 'sq') {
      const erik = { x: 0.5, y: 0.75 }
      if (facesInside(faces, src, out, erik)) crop = { ...erik, faces: faces.length }
    }
    s.crop = crop
  }
  log(`  Gesichter: in ${withFace} von ${plan.filter((s) => s.clip).length} Schnitten, Ausschnitt danach gesetzt`)
  return plan
}

// ---------- render ---------------------------------------------------------------------------------------------

/**
 * Cuts every segment, joins them, burns in the captions and mixes the voice. Returns { out, ass }.
 * workDir: an empty folder for this video (segments, captions, fonts); fontsDir: where Poppins / Barlow / Anton lie.
 */
export async function renderKi({ plan, words, dur, voice, variant, fontsDir, workDir, out, encode, log = () => {}, parallel = 3 }) {
  mkdirSync(path.join(workDir, 'fonts'), { recursive: true })
  for (const f of KI_FONTS) {
    const src = path.join(fontsDir, f)
    if (!existsSync(src)) throw new Error(`Schrift fehlt: ${src}`)
    copyFileSync(src, path.join(workDir, 'fonts', f))
  }
  const segs = plan.map((s, i) => ({ ...s, file: `seg_${String(i + 1).padStart(2, '0')}.mp4` }))
  const t0 = performance.now()
  await pool(segs, parallel, async (s) => {
    for (const args of segmentArgs(s, s.file, { layout: variant.layout })) await run('ffmpeg', args, { cwd: workDir, timeout: 10 * 60_000 })
  })
  log(`  ${segs.length} Segmente in ${((performance.now() - t0) / 1000).toFixed(0)} s`)
  writeFileSync(path.join(workDir, 'list.txt'), segs.map((s) => `file '${s.file}'`).join('\n') + '\n')
  await run('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', 'list.txt', '-c', 'copy', 'cat.mp4'], { cwd: workDir })
  let ass
  if (variant.capKit) {
    // the highlight of every cut is picked against that cut's own colours (kicaps cutColours)
    const stats = await sampleClipColors(segs, workDir, { layout: variant.layout })
    const cols = []
    segs.forEach((s, i) => cols.push({ t0: s.t0, ...cutColours(stats[i], variant.palette, cols[i - 1] ?? null) }))
    const colours = (t) => [...cols].reverse().find((c) => c.t0 <= t + 0.08) ?? cols[0]
    if (variant.capLook?.font) ensureVariantFont(variant.capLook.font, path.join(workDir, 'fonts'))
    if (variant.capLook?.kit === 'edel') ensureEdelFonts(path.join(workDir, 'fonts'))
    ass = buildKitAss({ words, dur, look: variant.capLook ?? { kit: variant.capKit, palette: variant.palette, font: String(variant.capStyle).replace('special-', '') }, layout: variant.layout, years: yearSpans(plan), colours, cutStarts: plan.map((s) => s.t0), fontsDir: path.join(workDir, 'fonts') })
    const plated = cols.filter((c) => c.back.plate).length
    const thick = cols.filter((c) => c.back.bord > 1 && !c.back.plate).length
    log(`  Untertitel-Kit ${variant.capKit}, Palette ${variant.palette}: ${cols.map((c) => c.hi).join(' ')}; Absicherung: ${plated}/${cols.length} Schnitte mit Platte, ${thick} mit dicker Kontur`)
  } else {
    ensureEdelFonts(path.join(workDir, 'fonts')) // the documentary faces (kistory DOC_STYLES)
    ass = buildAss({ words, dur, capStyle: variant.capStyle, layout: variant.layout, years: yearSpans(plan) })
  }
  writeFileSync(path.join(workDir, 'sub.ass'), ass.text)
  await run('ffmpeg', voiceArgs({ voice, dur, out: 'voice.wav' }), { cwd: workDir, timeout: 5 * 60_000 })
  await run('ffmpeg', finalArgs({ cat: 'cat.mp4', audio: 'voice.wav', ass: 'sub.ass', fontsDir: 'fonts', layout: variant.layout, dur, out, encode }), { cwd: workDir, timeout: 20 * 60_000 })
  return { out, ass }
}

/**
 * Colour of every cut (kicaps clipStats: the middle frame at 32x56) and the light under the captions (kicaps
 * bandStats over the caption area x 180-900, y 1100-1350 of the final frame, at the start, middle and end of the
 * cut, the brightest of each percentile kept): the band decides the contrast backstop. 4 cuts at a time. A black cut (no clip) or a frame that
 * cannot be read counts as dark and colourless.
 */
export async function sampleClipColors(segs, workDir, { layout = 'full' } = {}) {
  // the band in the cut's own picture: full 9:16 as is, the 1:1 window sits at y 420 of the final frame
  // the area the caption lines really cover: x 180-900 (CAP_MAX_W around CAP_X), y 1100-1350 (up to three lines
  // around y 1225); in the 1:1 window that is 420 px higher in the cut's own picture
  const band = { x: CAP_X - CAP_MAX_W / 2, w: CAP_MAX_W, y: layout === 'sq' ? CAP_Y_SQ - 125 - SQ.top : 1100, h: 250 }
  const grab = (s, t, vf) =>
    execFileP('ffmpeg', ['-v', 'error', '-ss', t.toFixed(3), '-i', s.file, '-frames:v', '1', '-vf', vf, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { cwd: workDir, encoding: 'buffer', maxBuffer: 1 << 20, windowsHide: true }).then((r) => r.stdout)
  const dark = { lum: 0, hue: null, colour: 0, band: { p10: 0, p50: 0, p90: 0 } }
  return pool(segs, 4, async (s) => {
    if (!s.clip) return dark
    try {
      const len = Math.max(0, (s.frames ?? 0) / FPS)
      const stats = clipStats(await grab(s, len / 2, 'scale=32:56'))
      let worst = { p10: 0, p50: 0, p90: 0 }
      for (const t of [Math.min(0.1, len / 3), len / 2, Math.max(0, len - 0.1)]) {
        const b = bandStats(await grab(s, t, `crop=${band.w}:${band.h}:${band.x}:${band.y},scale=96:34`))
        worst = { p10: Math.max(worst.p10, b.p10), p50: Math.max(worst.p50, b.p50), p90: Math.max(worst.p90, b.p90) }
      }
      return { ...stats, band: worst }
    } catch {
      return dark
    }
  })
}

/**
 * 100 ms RMS envelope (dBFS) of a file's sound. Decoded with aresample async so a hole in the timestamps comes out
 * as silence at its real time instead of shifting everything after it.
 */
export async function envelope(file, win = 0.1) {
  const rate = 8000
  const { stdout } = await execFileP('ffmpeg', ['-v', 'error', '-i', file, '-vn', '-af', 'aresample=async=1:first_pts=0', '-ac', '1', '-ar', String(rate), '-f', 's16le', '-'], { encoding: 'buffer', maxBuffer: 1 << 28, windowsHide: true })
  const pcm = new Int16Array(stdout.buffer, stdout.byteOffset, stdout.length >> 1)
  const n = Math.round(rate * win)
  const out = []
  for (let i = 0; i + n <= pcm.length; i += n) {
    let e = 0
    for (let k = i; k < i + n; k++) e += pcm[k] * pcm[k]
    out.push(10 * Math.log10(e / n / 32768 / 32768 + 1e-12))
  }
  return out
}

/**
 * Check of the result: 1080x1920, 60 fps, as long as the voice (±2 frames), one audio stream with no holes in its
 * timestamps, and, with `voice`, the sound never more than 20 dB under the voice where the voice speaks.
 */
export async function checkKi(file, dur, { voice = null } = {}) {
  const { stdout } = await run('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,width,height,r_frame_rate:format=duration', '-of', 'json', file])
  const j = JSON.parse(stdout)
  const v = j.streams.find((s) => s.codec_type === 'video')
  const a = j.streams.filter((s) => s.codec_type === 'audio')
  const [n, d] = String(v?.r_frame_rate ?? '0/1').split('/').map(Number)
  const got = { w: v?.width, h: v?.height, fps: d ? n / d : 0, dur: Number(j.format?.duration), audio: a.length, holes: [] }
  const bad = []
  if (got.w !== W || got.h !== H_FULL) bad.push(`${got.w}x${got.h}`)
  if (Math.abs(got.fps - FPS) > 0.01) bad.push(`${got.fps} fps`)
  if (Math.abs(got.dur - dur) > 2.5 / FPS + 0.03) bad.push(`Länge ${got.dur.toFixed(2)} statt ${dur.toFixed(2)} s`)
  if (got.audio !== 1) bad.push(`${got.audio} Tonspuren`)
  if (got.audio === 1) {
    // AAC packets one after another (1024 samples at 48 kHz = 21.3 ms): a jump is missing sound
    const { stdout: pk } = await run('ffprobe', ['-v', 'error', '-select_streams', 'a:0', '-show_entries', 'packet=pts_time', '-of', 'csv=p=0', file])
    const ts = pk.split(/\r?\n/).map(Number).filter((x) => Number.isFinite(x))
    const jumps = ts.filter((t, i) => i && t - ts[i - 1] > 0.05)
    if (jumps.length) bad.push(`Ton springt ${jumps.length}× (ab ${jumps[0].toFixed(2)} s)`)
  }
  if (voice && got.audio === 1) {
    got.holes = envelopeHoles(await envelope(voice), await envelope(file))
    if (got.holes.length) bad.push(`Stimme fehlt an ${got.holes.length} Stelle(n), z. B. ${got.holes.slice(0, 3).map((h) => `${h.t} s`).join(', ')}`)
  }
  return { ...got, ok: !bad.length, bad }
}
