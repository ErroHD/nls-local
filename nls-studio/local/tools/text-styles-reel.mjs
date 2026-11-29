// ALLE-TEXTSTILE.mp4: a 9:16 showcase reel of the text styles, ~2 s per style with its id as a small label, the
// owner's favourite families first (KI edel, caption edel, slide edel / naviou / hook), then a spread of the rest.
//   node local/tools/text-styles-reel.mjs <footage.mp4> <photo.jpg> [out.mp4] [--per 10]
// Real renderers: slides on the canvas, KI captions through libass over the footage, general captions in the
// caption scene (headless Chrome) over a still of the footage. Low priority, ffmpeg on half the cores, one Chrome.
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { renderSlides } from '../../worker/lib/slideshow.mjs'
import { slideVariants, TOP_TREATS } from '../../shared/slideVariants.js'
import { buildKitAss, CAP_FONTS, cutColours, kiVariants } from '../../worker/lib/kicaps.mjs'
import { ensureEdelFonts, ensureVariantFont } from '../../worker/lib/kirender.mjs'
import { applyCapLook } from '../../worker/lib/caption-fx.mjs'
import { applyCapVariant, capVariants } from '../../worker/lib/capvariants.mjs'
import { KI_MATERIAL } from '../../worker/lib/kistory.mjs'
import { TEXT_FONTS } from '../../shared/textvariants.js'

try {
  os.setPriority(os.constants.priority.PRIORITY_LOW)
} catch {
  /* normal priority */
}
const HERE = path.dirname(fileURLToPath(import.meta.url))
const args = process.argv.slice(2).filter((a, i, l) => !a.startsWith('--') && !l[i - 1]?.startsWith('--'))
const per = Number(process.argv[process.argv.indexOf('--per') + 1]) || 10
const [footage, photo, outArg] = args
if (!footage || !photo) {
  console.log('node local/tools/text-styles-reel.mjs <footage.mp4> <photo.jpg> [out.mp4] [--per 10]')
  process.exit(1)
}
const OUT = path.resolve(outArg ?? path.join(os.homedir(), 'Desktop', 'NLS-Text-Styles-Bibliothek', 'ALLE-TEXTSTILE.mp4'))
const T = String(Math.max(1, Math.floor(os.cpus().length / 2)))
const tmp = mkdtempSync(path.join(os.tmpdir(), 'reel-'))
const fonts = path.join(tmp, 'fonts')
mkdirSync(fonts)
for (const k of ['poppins', 'barlow', 'anton']) writeFileSync(path.join(fonts, CAP_FONTS[k].file), readFileSync(path.join(KI_MATERIAL, 'fonts', CAP_FONTS[k].file)))
for (const id of Object.keys(TEXT_FONTS)) ensureVariantFont(id, fonts)
ensureEdelFonts(fonts)
writeFileSync(path.join(tmp, 'label.ttf'), readFileSync(path.join(KI_MATERIAL, 'fonts', 'Poppins-Bold.ttf')))
const ff = (a, opts = {}) => execFileSync('ffmpeg', ['-v', 'error', '-y', '-threads', T, ...a], { cwd: tmp, maxBuffer: 1 << 26, ...opts })
const label = (txt) => `drawbox=x=12:y=12:w=${12 + txt.length * 11}:h=34:color=black@0.6:t=fill,drawtext=fontfile=label.ttf:text='${txt.replace(/[':]/g, ' ')}':x=20:y=19:fontsize=20:fontcolor=white`
const enc = ['-r', '30', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '24', '-preset', 'veryfast', '-an']
const clips = []
const spread = (list, n) => Array.from({ length: Math.min(n, list.length) }, (_, i) => list[Math.floor((i * list.length) / Math.min(n, list.length))])
// one caption of 6 words, fully on screen for well over a second of the 3 s sample
const SAMPLE = 'Du verdienst endlich dein eigenes Geld'

// KI captions over the footage
function kiClip(v, name) {
  const words = SAMPLE.split(' ').map((w, i) => ({ w, s: Math.round((0.1 + i * 0.15) * 100) / 100, e: Math.round((0.24 + i * 0.15) * 100) / 100 }))
  const a = buildKitAss({ words, dur: 3, look: { ...v, palette: 'coral' }, layout: 'full', colours: () => cutColours({ hue: 30, band: { p50: 0.1, p90: 0.3 } }, 'coral'), cutStarts: [0], fontsDir: fonts })
  writeFileSync(path.join(tmp, 'k.ass'), a.text)
  const out = `c${String(clips.length).padStart(3, '0')}.mp4`
  ff(['-ss', String(2 + clips.length * 1.3), '-stream_loop', '-1', '-i', path.resolve(footage), '-t', '3', '-vf', `scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,ass=k.ass:fontsdir=fonts,scale=540:960,${label(name)}`, ...enc, out])
  clips.push(out)
}
// a slide as a 2 s still
async function slideClip(v, name) {
  const [png] = await renderSlides(['Nein Bro, ich verdiene in der Woche mit High-Ticket Sales, was du im Jahr verdienst'], [readFileSync(path.resolve(photo))], { style: v.id ?? v, ratio: '9:16' })
  writeFileSync(path.join(tmp, 's.png'), png)
  const out = `c${String(clips.length).padStart(3, '0')}.mp4`
  ff(['-loop', '1', '-i', 's.png', '-t', '2.5', '-vf', `scale=540:960,${label(name)}`, ...enc, out])
  clips.push(out)
}
// general captions in the caption scene over a still of the footage
let page = null
let browser = null
async function capClip(v, name) {
  if (!page) {
    ff(['-ss', '3', '-i', path.resolve(footage), '-frames:v', '1', '-vf', 'scale=540:960:force_original_aspect_ratio=increase,crop=540:960', 'bg.png'])
    browser = await (await import('puppeteer')).default.launch({ headless: true, args: ['--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files'] })
  }
  if (page) await page.close()
  page = await browser.newPage()
  await page.setViewport({ width: 540, height: 960, deviceScaleFactor: 1 })
  await page.goto(pathToFileURL(path.join(HERE, '..', '..', 'worker', 'motion', 'overlay.html')).href)
  await page.evaluate(() => document.fonts.ready)
  const scene = { type: 'wordCluster', caption: true, band: 'center', start: 0.1, end: 2.95, words: SAMPLE.split(' ').map((w, i) => [w, Math.round((0.12 + i * 0.13) * 1000) / 1000]), key: 3, fontSet: 'A' }
  await page.evaluate((d) => window.setup(d), { seed: 1, look: { palette: 'navy-mint', fonts: 'A', transition: 'none' }, scenes: applyCapVariant([scene], v, applyCapLook), stageW: 540, stageH: 960, orientation: 'portrait' })
  const bg = `data:image/png;base64,${readFileSync(path.join(tmp, 'bg.png')).toString('base64')}`
  await page.evaluate((u) => (document.body.style.background = `url(${u}) center/cover`), bg)
  const dir = mkdtempSync(path.join(tmp, 'f-'))
  for (let f = 0; f < 90; f++) {
    await page.evaluate((t) => window.seek(t), f / 30)
    writeFileSync(path.join(dir, `${String(f + 1).padStart(3, '0')}.png`), await page.screenshot({ type: 'png', optimizeForSpeed: true }))
  }
  const out = `c${String(clips.length).padStart(3, '0')}.mp4`
  ff(['-framerate', '30', '-i', path.join(dir, '%03d.png'), '-vf', label(name), ...enc, out])
  rmSync(dir, { recursive: true, force: true })
  clips.push(out)
}

const B = kiVariants()
const C = capVariants()
const A = slideVariants()
const plan = [
  ...spread(B.filter((v) => v.kit === 'edel'), per).map((v) => ['B', v, `KI edel ${v.id}`]),
  ...spread(C.filter((v) => v.layout === 'edel'), per).map((v) => ['C', v, `Untertitel edel ${v.id}`]),
  ...spread(A.filter((v) => v.treat === 'edel'), Math.ceil(per * 0.7)).map((v) => ['A', v, `Slide edel ${v.id}`]),
  ...spread(A.filter((v) => v.treat === 'naviou'), Math.ceil(per * 0.7)).map((v) => ['A', v, `Slide naviou ${v.id}`]),
  ...spread(A.filter((v) => v.treat === 'hook'), Math.ceil(per * 0.6)).map((v) => ['A', v, `Slide hook ${v.id}`]),
  ...spread(B.filter((v) => v.kit !== 'edel'), per).map((v) => ['B', v, `KI ${v.kit} ${v.id}`]),
  ...spread(C.filter((v) => v.layout !== 'edel'), per).map((v) => ['C', v, `Untertitel ${v.layout} ${v.id}`]),
  ...spread(A.filter((v) => !TOP_TREATS.has(v.treat)), per).map((v) => ['A', v, `Slide ${v.treat} ${v.id}`]),
]
for (const [fam, v, name] of plan) {
  try {
    if (fam === 'A') await slideClip(v, name)
    else if (fam === 'B') kiClip(v, name)
    else await capClip(v, name)
  } catch (e) {
    console.log(`  ${name}: ${String(e.message).slice(0, 120)}`)
  }
}
if (browser) await browser.close()
writeFileSync(path.join(tmp, 'list.txt'), clips.map((c) => `file '${c}'`).join('\n'))
ff(['-f', 'concat', '-safe', '0', '-i', 'list.txt', '-c', 'copy', '-movflags', '+faststart', OUT])
console.log(`${OUT}: ${clips.length} Stile`)
rmSync(tmp, { recursive: true, force: true })
