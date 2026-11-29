// Local KI-Story render without Supabase/Studio, from the clips already on this PC (like worker/viral/try.mjs).
//   node worker/ki/try.mjs <voice.mp3|m4a> <out.mp4> [sq|full] [poppins|barlow|anton|special-barlow|special-anton] [seed] [technique,technique]
//   KI_KIT / KI_PALETTE force the caption kit and palette (lib/kicaps.mjs).
// Clips: NLS_ANONYM_DIR (default <tiktok-videos>/media/anonym). Fonts: NLS_FONTS_DIR (default <tiktok-videos>/fonts).
// Python (faster-whisper): NLS_PY or the storytelling editor's venv. Face boxes: system python -I (tools/face_boxes.py).
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { TIKTOK_DIR } from '../lib/paths.mjs'
import { finalEncodeArgs, probeDuration } from '../lib/media.mjs'
import { KI_MATERIAL, kiPool, kiWords, planKi, scriptFor } from '../lib/kistory.mjs'
import { checkKi, faceCrops, probeClip, renderKi, transcribeVoice } from '../lib/kirender.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ANONYM = process.env.NLS_ANONYM_DIR || path.join(TIKTOK_DIR, 'media', 'anonym')
const FONTS = process.env.NLS_FONTS_DIR || path.join(KI_MATERIAL, 'fonts')
const win = process.platform === 'win32'
const PY = process.env.NLS_PY || path.join(TIKTOK_DIR, 'erik-editor', '.venv', win ? 'Scripts' : 'bin', win ? 'python.exe' : 'python')
const [voice, out, layout, capStyle, seedArg, techArg] = process.argv.slice(2)
if (!voice || !out) {
  console.log('node worker/ki/try.mjs <voice> <out.mp4> [sq|full] [capStyle] [seed] [technique,technique]')
  process.exit(1)
}
const seed = Number(seedArg || 4242)
const exclude = JSON.parse(readFileSync(path.join(HERE, '..', 'data', 'clip-exclude.json'), 'utf8'))
const files = readdirSync(ANONYM).filter((f) => /\.(mov|mp4)$/i.test(f))
const t0 = performance.now()
const items = []
for (const f of files) {
  const file = path.join(ANONYM, f)
  try {
    items.push({ id: f.split('__')[0], name: f.split('__').slice(1).join('__'), file, ...(await probeClip(file)) })
  } catch (e) {
    console.log(`- ${f}: ${e.message}`)
  }
}
const pool = kiPool(items, { exclude })
console.log(`${items.length} Clips, ${pool.length} für KI-Story, Python ${PY}`)

const dur = await probeDuration(voice)
const { words, matched } = kiWords(await transcribeVoice(voice, { python: PY, log: console.log, dur }), scriptFor(voice))
if (matched) console.log(`Text bekannt: ${Math.round(matched * 100)} % der Wörter erkannt`)
console.log(`Stimme ${dur.toFixed(2)} s, ${words.length} Wörter: ${words.map((w) => w.w).join(' ')}`)
const force = {}
if (layout) force.layout = layout
if (capStyle) force.capStyle = capStyle
if (techArg) force.technique = techArg.split(',')
// caption kit / palette (lib/kicaps.mjs): KI_KIT=karaoke|pop|swap|boxword, KI_PALETTE=sunny|lime|…
if (process.env.KI_KIT) force.capKit = process.env.KI_KIT
if (process.env.KI_PALETTE) force.palette = process.env.KI_PALETTE
const { variant, plan } = planKi({ words, dur, pool, seed, force })
console.log(`Format ${variant.layout}, Untertitel ${variant.capStyle}${variant.capKit ? ` (Kit ${variant.capKit}, Palette ${variant.palette})` : ''}, Technik ${variant.technique.join(' + ')}`)

const work = path.join(HERE, '..', 'tmp', `ki-try-${seed}-${variant.layout}`)
rmSync(work, { recursive: true, force: true })
mkdirSync(work, { recursive: true })
await faceCrops(plan, { layout: variant.layout, tmpDir: work, log: console.log, pool: variant.layout === 'full' ? pool.filter((c) => c.h > c.w) : pool })
for (const s of plan) console.log(`  ${s.t0.toFixed(2).padStart(6)} ${(s.t1 - s.t0).toFixed(2)} s ${s.kind.padEnd(7)} ${(s.topic ?? '').padEnd(6)} ${s.clip ? `${s.clip.role.padEnd(7)} in ${s.in} y ${s.crop?.y} ${s.speed !== 1 ? `speed ${s.speed} ` : ''}${s.zoom ? `zoom ${s.zoom} ` : ''}${s.clip.note ?? s.clip.name}` : 'SCHWARZ'}`)
mkdirSync(path.dirname(path.resolve(out)), { recursive: true })
await renderKi({ plan, words, dur, voice: path.resolve(voice), variant, fontsDir: FONTS, workDir: work, out: path.resolve(out), encode: finalEncodeArgs(dur), log: console.log })
const check = await checkKi(path.resolve(out), dur, { voice: path.resolve(voice) })
writeFileSync(`${work}/plan.json`, JSON.stringify({ variant, plan: plan.map((s) => ({ ...s, clip: s.clip && { id: s.clip.id, name: s.clip.name, role: s.clip.role } })) }, null, 1))
console.log(`${check.ok ? 'OK' : 'FEHLER'} ${out}: ${check.w}x${check.h}, ${check.fps} fps, ${check.dur.toFixed(3)} s (Stimme ${dur.toFixed(3)} s)${check.bad.length ? ' | ' + check.bad.join(', ') : ''} ⏱ ${((performance.now() - t0) / 1000).toFixed(0)} s`)
if (!existsSync(out)) process.exit(1)
