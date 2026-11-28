#!/usr/bin/env node
// Renders overlay fixtures through the real pipeline (renderMotion from ../lib/motion.mjs) over a
// still of public/media/hero.jpg (landscape: the band above its burned-in captions), in 1080x1920 and 1920x1080, and writes contact sheets.
//
//   node worker/motion/render-fixture.mjs [all house templates planned laut weiss] [--o portrait|landscape|both]
//        [--scale 0.5] [--out <dir>] [--palette navy-mint] [--fonts A|B|C]
//        [--bg <image|video>] [--bg-ss <seconds into the bg video>] [--fps 30|60]
//   --bg renders the overlay over that picture instead of hero.jpg (e.g. the reference clip itself, so a
//   rebuilt effect can be compared 1:1 with tools/compare_strip.py); --fps 60 matches 60 fps references.
//
// Output: <out>/<fixture>-<orientation>.mp4 and <fixture>-<orientation>-sheet-<n>.jpg (one row per
// scene, columns = entrance ... exit). Default out: <tmp>/nls-motion-fixtures.
import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { renderMotion } from '../lib/motion.mjs'
import { FIXTURE_NAMES, fixture } from '../lib/overlay-fixtures.mjs'

const run = promisify(execFile)
const HERE = path.dirname(fileURLToPath(import.meta.url))
const STILL = path.resolve(HERE, '../../public/media/hero.jpg')
let FPS = 30
let BG = null
let BG_SS = 0

function args(argv) {
  const o = { names: [], orient: 'both', scale: 0.5, out: path.join(os.tmpdir(), 'nls-motion-fixtures'), palette: null, fonts: null }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--o') o.orient = argv[++i]
    else if (a === '--scale') o.scale = Number(argv[++i])
    else if (a === '--out') o.out = path.resolve(argv[++i])
    else if (a === '--palette') o.palette = argv[++i]
    else if (a === '--fonts') o.fonts = argv[++i]
    else if (a === '--bg') BG = path.resolve(argv[++i])
    else if (a === '--bg-ss') BG_SS = Number(argv[++i])
    else if (a === '--fps') FPS = Number(argv[++i])
    else o.names.push(a)
  }
  if (!o.names.length) o.names = ['all', 'house', 'templates', 'planned']
  return o
}

async function baseVideo(file, w, h, dur) {
  const fit = `scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},format=yuv420p`
  if (BG && !/\.(jpe?g|png|webp)$/i.test(BG)) {
    // a video background (e.g. the reference clip): its own picture, our silent track
    await run('ffmpeg', ['-v', 'error', '-y', '-ss', String(BG_SS), '-stream_loop', '-1', '-i', BG, '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-t', dur.toFixed(2),
      '-map', '0:v', '-map', '1:a', '-vf', fit, '-r', String(FPS), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-c:a', 'aac', '-shortest', file])
    return
  }
  const still = BG ?? STILL
  await run('ffmpeg', ['-v', 'error', '-y', '-loop', '1', '-i', still, '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-t', dur.toFixed(2),
    '-vf', `${w > h && !BG ? 'crop=iw:iw*9/16:0:ih*0.16,' : ''}${fit}`, '-r', String(FPS),
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '24', '-c:a', 'aac', '-shortest', file])
}

/** sample times per scene: dense on the entrance, then hold, then the exit */
export function sampleTimes(s) {
  const d = s.end - s.start
  const early = [0.03, 0.08, 0.14, 0.22, 0.34].filter((x) => x < d - 0.1).map((x) => s.start + x)
  const rest = 8 - early.length
  const late = Array.from({ length: rest }, (_, k) => s.start + 0.34 + ((d - 0.4) * (k + 1)) / rest)
  return [...early, ...late].map((t) => Math.min(s.end - 0.02, t)).slice(0, 8)
}

async function sheets(video, scenes, base, w, h) {
  const tw = w < h ? 216 : 320, th = Math.round((tw * h) / w)
  const per = w < h ? 4 : 6
  const files = []
  for (let g = 0; g * per < scenes.length; g++) {
    const group = scenes.slice(g * per, g * per + per)
    const frames = group.flatMap((s) => sampleTimes(s).map((t) => Math.round(t * FPS)))
    const uniq = [...new Set(frames)].sort((a, b) => a - b)
    const sel = uniq.map((n) => `eq(n\\,${n})`).join('+')
    const rows = Math.ceil(uniq.length / 8)
    const out = `${base}-sheet-${g + 1}.jpg`
    const font = existsSync('C:/Windows/Fonts/arial.ttf') ? `,drawtext=fontfile='C\\:/Windows/Fonts/arial.ttf':text='%{pts\\:flt}':x=6:y=6:fontsize=18:fontcolor=yellow:box=1:boxcolor=black@0.6` : ''
    await run('ffmpeg', ['-v', 'error', '-y', '-i', video, '-vf', `select='${sel}',scale=${tw}:${th}${font},tile=8x${rows}:padding=4:color=0x202020`, '-frames:v', '1', '-fps_mode', 'vfr', '-q:v', '3', out])
    files.push(out)
  }
  return files
}

async function main() {
  const o = args(process.argv.slice(2))
  for (const n of o.names) if (!FIXTURE_NAMES.includes(n)) throw new Error(`Fixture ${n}? (${FIXTURE_NAMES.join(', ')})`)
  await mkdir(o.out, { recursive: true })
  const orients = o.orient === 'both' ? ['portrait', 'landscape'] : [o.orient]
  for (const name of o.names) {
    for (const orientation of orients) {
      const fx = fixture(name, orientation)
      if (o.palette) fx.look = { ...fx.look, palette: o.palette }
      if (o.fonts) fx.look = { ...fx.look, fonts: o.fonts }
      const [W, H] = orientation === 'portrait' ? [1080, 1920] : [1920, 1080]
      const w = Math.round(W * o.scale / 2) * 2, h = Math.round(H * o.scale / 2) * 2
      const dur = Math.max(...fx.scenes.map((s) => s.end)) + 0.8
      const tag = `${name}${o.palette ? '-' + o.palette : ''}${o.fonts ? '-' + o.fonts : ''}-${orientation}`
      const base = path.join(o.out, `${tag}-base.mp4`)
      const out = path.join(o.out, `${tag}.mp4`)
      await baseVideo(base, w, h, dur)
      const cards = { seed: fx.seed, look: fx.look, scenes: fx.scenes, orientation, duration: dur }
      const t0 = Date.now()
      const r = await renderMotion({ cards, video: base, out, tmpDir: o.out, log: (m) => console.info(m) })
      if (!r) throw new Error('renderMotion: nichts gerendert')
      const files = await sheets(out, fx.scenes, path.join(o.out, tag), w, h)
      await rm(base, { force: true })
      console.info(`${tag}: ${r.frames} Frames in ${((Date.now() - t0) / 1000).toFixed(1)} s -> ${out}`)
      for (const f of files) console.info(`  ${f}`)
    }
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(e.message)
    process.exit(1)
  })
}
