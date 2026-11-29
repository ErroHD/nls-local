// Sample MP4s of the KI "edel" look (lib/kiedel.mjs) over real footage, for the owner's library folder.
//   node local/tools/edel-samples.mjs <dark footage.mp4> <bright footage.mp4> <out folder> [n=4]
// Two samples over the dark take, two over the bright one; the light under the captions is measured on the footage
// (kicaps bandStats), so the backstop (stronger shadow / plate) acts as in a real render.
// Words are timed like a calm voice (2.8 words/s); each sample a different edel variant (title card, script word,
// accent colours). Low priority, ffmpeg on half the cores.
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { bandStats, buildKitAss, CAP_FONTS, clipStats, cutColours } from '../../worker/lib/kicaps.mjs'
import { ensureEdelFonts } from '../../worker/lib/kirender.mjs'
import { KI_MATERIAL } from '../../worker/lib/kistory.mjs'
import { edelVariantsAll } from '../../worker/lib/kiedel.mjs'

try {
  os.setPriority(os.constants.priority.PRIORITY_LOW)
} catch {
  /* normal priority */
}
const [dark, bright, outDir, nArg] = process.argv.slice(2)
if (!dark || !bright || !outDir) {
  console.log('node local/tools/edel-samples.mjs <dark.mp4> <bright.mp4> <out folder> [n]')
  process.exit(1)
}
const TEXT = 'Ein mysteriöses Einkommen. Du könntest diese Person sein. Er verdient 80.000 Euro im Monat von zuhause, weil er sich jeden Tag weiterbringen will.'
const words = TEXT.split(' ').map((w, i) => ({ w, s: Math.round((0.3 + i * 0.36) * 100) / 100, e: Math.round((0.6 + i * 0.36) * 100) / 100 }))
const dur = words.at(-1).e + 0.8
const tmp = mkdtempSync(path.join(os.tmpdir(), 'edel-'))
const fonts = path.join(tmp, 'fonts')
mkdirSync(fonts)
for (const k of ['poppins', 'barlow', 'anton']) writeFileSync(path.join(fonts, CAP_FONTS[k].file), readFileSync(path.join(KI_MATERIAL, 'fonts', CAP_FONTS[k].file)))
ensureEdelFonts(fonts)
mkdirSync(outDir, { recursive: true })
const all = edelVariantsAll()
const picks = [
  all.find((v) => v.title === 'hook' && v.accent === 'amber' && v.script === 'some'),
  all.find((v) => v.title === 'none' && v.script === 'some' && v.serif === 'play9I'),
  all.find((v) => v.title === 'none' && v.accent === 'teal' && v.serif === 'instrI'),
  all.find((v) => v.title === 'hook' && v.accent === 'gold' && v.serif === 'dmserifI'),
].slice(0, Number(nArg || 4))
const light = (file) => {
  const raw = (vf) => execFileSync('ffmpeg', ['-v', 'error', '-ss', '0.5', '-i', path.resolve(file), '-frames:v', '1', '-vf', vf, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 24 })
  return { ...clipStats(raw('scale=32:56')), band: bandStats(raw('scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,crop=720:250:180:1100,scale=96:34')) }
}
for (const [n, v] of picks.entries()) {
  const footage = n < 2 ? dark : bright
  const stats = light(footage)
  const a = buildKitAss({ words, dur, look: v, layout: 'full', colours: () => cutColours(stats, 'sunny'), cutStarts: [0], fontsDir: fonts })
  writeFileSync(path.join(tmp, 's.ass'), a.text)
  const out = path.join(path.resolve(outDir), `edel-${v.id}-${v.accent}-${v.serif}${v.title === 'hook' ? '-titel' : ''}-${n < 2 ? 'dunkel' : 'hell'}.mp4`)
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-threads', String(Math.max(1, Math.floor(os.cpus().length / 2))), '-stream_loop', '-1', '-i', path.resolve(footage), '-t', dur.toFixed(2), '-vf', 'scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,ass=s.ass:fontsdir=fonts,scale=540:960', '-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '22', '-preset', 'veryfast', out], { cwd: tmp })
  console.log(out)
}
rmSync(tmp, { recursive: true, force: true })
