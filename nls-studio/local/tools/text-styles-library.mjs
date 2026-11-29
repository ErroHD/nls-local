// The text-style library (captions2): renders a sample line of EVERY generated variant of the three families with
// the real renderers (A slides: the slide canvas, B KI captions: libass through ffmpeg, C general captions: the
// caption scene in headless Chrome), drops the variants whose perceptual dHash (256 bit, greyscale) is too close to
// one already kept, writes the ids that passed to shared/textvariants-pool.js, and puts labelled contact sheets,
// 3-second animation samples and a German LIESMICH.txt into the owner's folder.
//   node local/tools/text-styles-library.mjs [--out <folder>] [--only A,B,C] [--no-mp4]
// Runs at low priority, ffmpeg with half the cores, one Chrome.
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { dhash, hamming, nearestStats, perceptualFilter } from '../../shared/textvariants.js'
import { A_AXES, slideVariantsAll } from '../../shared/slideVariants.js'
import { renderSlides } from '../../worker/lib/slideshow.mjs'
import { buildKitAss, CAP_FONTS, cutColours, kiVariantsAll } from '../../worker/lib/kicaps.mjs'
import { ensureEdelFonts, ensureVariantFont } from '../../worker/lib/kirender.mjs'
import { applyCapLook } from '../../worker/lib/caption-fx.mjs'
import { applyCapVariant, capVariantsAll } from '../../worker/lib/capvariants.mjs'
import { KI_MATERIAL } from '../../worker/lib/kistory.mjs'

try {
  os.setPriority(os.constants.priority.PRIORITY_LOW)
} catch {
  /* normal priority */
}
const HERE = path.dirname(fileURLToPath(import.meta.url))
const STUDIO = path.join(HERE, '..', '..')
const args = process.argv.slice(2)
const opt = (k) => {
  const i = args.indexOf(k)
  return i >= 0 ? args[i + 1] : null
}
const OUT = path.resolve(opt('--out') ?? path.join(os.homedir(), 'Desktop', 'NLS-Text-Styles-Bibliothek'))
const ONLY = (opt('--only') ?? 'A,B,C').split(',')
const LIMIT = Number(opt('--limit') ?? Infinity) // a quick trial: render only the first N, write no pool
const THREADS = String(Math.max(1, Math.floor(os.cpus().length / 2)))
const TMP = mkdtempSync(path.join(os.tmpdir(), 'textlib-'))
mkdirSync(OUT, { recursive: true })
const log = (...a) => console.log(...a)

import { TEXT_FONTS } from '../../shared/textvariants.js'

/** Greyscale + dHash of an image buffer (PNG), cropped to a box [x, y, w, h] in its pixels. */
async function hashOf(buf, crop, mask = false) {
  const img = await loadImage(buf)
  const [x, y, w, h] = crop ?? [0, 0, img.width, img.height]
  const c = createCanvas(136, 128)
  const g = c.getContext('2d')
  g.drawImage(img, x, y, w, h, 0, 0, 136, 128)
  const d = g.getImageData(0, 0, 136, 128).data
  const grey = new Uint8Array(136 * 128)
  for (let i = 0; i < grey.length; i++) grey[i] = (d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114) | 0
  // mask: text against the plain #3a3f47 ground as a black/white shape, so a different key colour (C draws its key
  // word big and coloured) does not read as a different style
  if (mask) for (let i = 0; i < grey.length; i++) grey[i] = Math.abs(grey[i] - 62) > 28 ? 255 : 0
  return dhash(grey, 136, 128, 16)
}

/** Labelled contact sheets of all thumbnails (cols x rows per sheet). */
async function sheets(family, items, { tw, th, cols = 12, rows = 10, label }) {
  const per = cols * rows
  const dir = path.join(OUT, family)
  mkdirSync(dir, { recursive: true })
  for (const f of readdirSync(dir)) if (/^blatt-\d+\.jpg$/.test(f)) rmSync(path.join(dir, f))
  for (let s = 0; s * per < items.length; s++) {
    const part = items.slice(s * per, (s + 1) * per)
    const c = createCanvas(cols * tw, Math.ceil(part.length / cols) * (th + 18))
    const g = c.getContext('2d')
    g.fillStyle = '#16181c'
    g.fillRect(0, 0, c.width, c.height)
    for (const [i, it] of part.entries()) {
      const x = (i % cols) * tw
      const y = Math.floor(i / cols) * (th + 18)
      const [sx, sy, sw, sh] = it.crop
      g.drawImage(await loadImage(it.png), sx, sy, sw, sh, x + 2, y + 2, tw - 4, th - 4)
      g.fillStyle = '#d6d6d6'
      g.font = '600 12px sans-serif'
      g.fillText(label(it.v), x + 4, y + th + 13, tw - 8)
    }
    writeFileSync(path.join(dir, `blatt-${String(s + 1).padStart(2, '0')}.jpg`), c.toBuffer('image/jpeg', 82))
  }
}

/**
 * Near-duplicate calibration: the same variant with only its colour axis changed must count as "the same".
 * The threshold is one bit over the largest such distance.
 */
function threshold(pairs, floor = 6) {
  const d = pairs.map(([a, b]) => hamming(a, b))
  // a floor of 6 of 256 bits per frame: a style must also differ from its neighbours by more than a few stray pixels
  return { th: Math.max(Math.max(...d) + 1, floor), colourOnlyMax: Math.max(...d), colourOnlyMedian: [...d].sort((a, b) => a - b)[Math.floor(d.length / 2)] }
}

// ---------- A: slides ----------------------------------------------------------------------------------------------
async function familyA() {
  const all = slideVariantsAll().slice(0, LIMIT)
  const bg = (() => {
    const c = createCanvas(540, 720)
    const g = c.getContext('2d')
    const gr = g.createLinearGradient(0, 0, 0, 720)
    gr.addColorStop(0, '#5b6b7d')
    gr.addColorStop(1, '#2b3038')
    g.fillStyle = gr
    g.fillRect(0, 0, 540, 720)
    return c.toBuffer('image/png')
  })()
  const text = 'Nein Bro, ich verdiene in der Woche mit High-Ticket Sales, was du im Jahr verdienst'
  const render = async (v) => (await renderSlides([text], [bg], { style: v, ratio: '3:4' }))[0]
  log(`A: ${all.length} Varianten rendern`)
  const items = []
  for (const [i, v] of all.entries()) {
    const png = await render(v)
    items.push({ v, png, hash: await hashOf(png, [0, 300, 1080, 840]), crop: [0, 260, 1080, 920] })
    if (i % 400 === 0) log(`  A ${i}`)
  }
  const pairs = []
  for (const it of items.slice(0, 40)) {
    const other = A_AXES.accent.find((a) => a !== it.v.accent)
    pairs.push([it.hash, await hashOf(await render({ ...it.v, accent: other }), [0, 300, 1080, 840])])
  }
  return { items, cal: threshold(pairs), label: (v) => `${v.id} ${v.font} ${v.treat} ${v.case === 'upper' ? 'CAPS' : ''}`, tw: 180, th: 160 }
}

// ---------- B: KI captions (libass) ----------------------------------------------------------------------------------
const SAMPLE = 'Er verdient 80.000 Euro im Monat mit High-Ticket Sales von zuhause'
const sampleWords = (t0) => SAMPLE.split(' ').map((w, i) => ({ w, s: Math.round((t0 + 0.1 + i * 0.16) * 100) / 100, e: Math.round((t0 + 0.24 + i * 0.16) * 100) / 100 }))
function kiFonts() {
  const dir = path.join(TMP, 'fonts')
  mkdirSync(dir, { recursive: true })
  for (const k of ['poppins', 'barlow', 'anton']) writeFileSync(path.join(dir, CAP_FONTS[k].file), readFileSync(path.join(KI_MATERIAL, 'fonts', CAP_FONTS[k].file)))
  for (const id of Object.keys(TEXT_FONTS)) ensureVariantFont(id, dir)
  ensureEdelFonts(dir)
  return dir
}
/** One ASS with every variant in its own 3 s slot (styles renamed per slot), rendered to frames at `at` s into each. */
function kiBatch(vs, fontsDir, { at = 1.05, slot = 3, palette = 'sunny', band = { p50: 0.1, p90: 0.2 } } = {}) {
  const head = []
  const styles = []
  const events = []
  vs.forEach((v, i) => {
    const t0 = i * slot
    const words = sampleWords(t0)
    const a = buildKitAss({ words, dur: t0 + slot - 0.1, look: { ...v, palette }, layout: 'full', colours: () => cutColours({ hue: null, band }, palette), cutStarts: [t0], fontsDir })
    const lines = a.text.split('\n')
    if (!head.length) head.push(...lines.slice(0, lines.indexOf('[V4+ Styles]') + 2))
    for (const l of lines) {
      if (/^Style: (S|B|I|X|T),/.test(l)) styles.push(l.replace(/^Style: (S|B|I|X|T),/, `Style: $1${i},`))
      // the words before t0 of this slot never show: buildKitAss times them from t0
      if (/^Dialogue:/.test(l) && !/,Y,,/.test(l)) events.push(l.replace(/^(Dialogue: \d+,[^,]+,[^,]+,)(S|B|I|X|T),/, `$1$2${i},`))
    }
  })
  const ass = [...head, ...styles, '', '[Events]', 'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text', ...events].join('\n') + '\n'
  const file = path.join(TMP, 'batch.ass')
  writeFileSync(file, ass)
  const frames = path.join(TMP, `b-${Date.now()}`)
  mkdirSync(frames)
  const n = vs.length
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-threads', THREADS, '-f', 'lavfi', '-i', `color=c=0x3a3f47:s=1080x1920:r=10:d=${n * slot}`, '-vf', `ass=batch.ass:fontsdir=fonts,select='eq(mod(n\\,${slot * 10})\\,${Math.round(at * 10)})',scale=540:960`, '-vsync', '0', path.join(frames, '%05d.png')], { cwd: TMP, maxBuffer: 1 << 26 })
  return readdirSync(frames).sort().map((f) => readFileSync(path.join(frames, f)))
}
async function familyB() {
  const fontsDir = kiFonts()
  const all = kiVariantsAll().slice(0, LIMIT)
  log(`B: ${all.length} Varianten rendern (libass)`)
  const items = []
  for (let i = 0; i < all.length; i += 200) {
    const part = all.slice(i, i + 200)
    const pngs = kiBatch(part, fontsDir)
    for (const [k, v] of part.entries()) items.push({ v, png: pngs[k], hash: await hashOf(pngs[k], [60, 470, 420, 260]), crop: [60, 470, 420, 260] })
    log(`  B ${i + part.length}`)
  }
  const pairs = []
  const alt = kiBatch(all.slice(0, 40), fontsDir, { palette: 'violet' })
  for (const [k, png] of alt.entries()) pairs.push([items[k].hash, await hashOf(png, [60, 470, 420, 260])])
  return { items, cal: threshold(pairs), label: (v) => `${v.id} ${v.font} ${v.kit} ${v.treat}`, tw: 240, th: 150, fontsDir }
}
// ---------- C: general captions (Chrome) -------------------------------------------------------------------------------
const OVERLAY = path.join(STUDIO, 'worker', 'motion', 'overlay.html')
const capScene = (t0, words = 'Du verdienst mit High-Ticket Sales mehr') => ({
  type: 'wordCluster',
  caption: true,
  band: 'center',
  start: t0,
  end: t0 + 2.6,
  words: words.split(' ').map((w, i) => [w, Math.round((t0 + 0.05 + i * 0.12) * 1000) / 1000]),
  key: 3,
  fontSet: 'A',
})
async function chrome() {
  const puppeteer = (await import('puppeteer')).default
  const browser = await puppeteer.launch({ headless: true, args: ['--disable-gpu', '--hide-scrollbars'] })
  const page = await browser.newPage()
  await page.setViewport({ width: 540, height: 960, deviceScaleFactor: 1 })
  await page.goto(pathToFileURL(OVERLAY).href)
  await page.evaluate(() => document.fonts.ready)
  return { browser, page }
}
const C_TIMES = [0.3, 0.6, 1.9] // two moments of the entrance and the settled caption: animations count too
async function capFrames(page, vs, { ats = C_TIMES, slot = 3, ink = null } = {}) {
  const scenes = []
  vs.forEach((v, i) => scenes.push(...applyCapVariant([capScene(i * slot)], ink ? { ...v, keyInk: ink } : v, applyCapLook)))
  await page.evaluate((d) => window.setup(d), { seed: 1, look: { palette: 'navy-mint', fonts: 'A', transition: 'none' }, scenes, stageW: 540, stageH: 960, orientation: 'portrait' })
  await page.evaluate(() => (document.body.style.background = '#3a3f47'))
  const out = []
  for (let i = 0; i < vs.length; i++) {
    const shots = []
    for (const at of ats) {
      await page.evaluate((t) => window.seek(t), i * slot + at)
      shots.push(Buffer.from(await page.screenshot({ type: 'png', optimizeForSpeed: true })))
    }
    out.push(shots)
  }
  return out
}
/** The hash of a caption over time: the shape-mask dHash of each moment, one after the other. */
async function strip(shots) {
  const hs = []
  for (const png of shots) hs.push(await hashOf(png, [0, 240, 540, 520], true))
  const out = new Uint8Array(hs.reduce((n, h) => n + h.length, 0))
  let o = 0
  for (const h of hs) (out.set(h, o), (o += h.length))
  return out
}
async function familyC() {
  const all = capVariantsAll().slice(0, LIMIT)
  log(`C: ${all.length} Varianten rendern (Chrome)`)
  const { browser, page } = await chrome()
  const items = []
  try {
    let pg = page
    for (let i = 0; i < all.length; i += 150) {
      const part = all.slice(i, i + 150)
      if (i) {
        await pg.close()
        pg = await browser.newPage()
        await pg.setViewport({ width: 540, height: 960, deviceScaleFactor: 1 })
        await pg.goto(pathToFileURL(OVERLAY).href)
        await pg.evaluate(() => document.fonts.ready)
      }
      const pngs = await capFrames(pg, part)
      for (const [k, v] of part.entries()) items.push({ v, png: pngs[k].at(-1), hash: await strip(pngs[k]), crop: [0, 240, 540, 520] })
      log(`  C ${i + part.length}`)
    }
    const pairs = []
    const alt = await capFrames(pg, all.slice(0, 40), { ink: '#4FD8FF' })
    for (const [k, shots] of alt.entries()) pairs.push([items[k].hash, await strip(shots)])
    return { items, cal: threshold(pairs, 6 * C_TIMES.length), label: (v) => `${v.id} ${v.layout} ${v.font} ${v.anim} ${v.treat}`, tw: 200, th: 192, page, browser }
  } catch (e) {
    await browser.close()
    throw e
  }
}
// ---------- samples (3 s MP4 per animation) ----------------------------------------------------------------------------
function mp4FromFrames(dir, out, fps = 30) {
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-threads', THREADS, '-framerate', String(fps), '-i', path.join(dir, '%04d.png'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '23', '-preset', 'veryfast', out])
}
function kiSample(v, fontsDir, out) {
  const words = sampleWords(0.2)
  const a = buildKitAss({ words, dur: 3, look: { ...v, palette: 'coral' }, layout: 'full', colours: () => cutColours({ hue: 220, band: { p50: 0.1, p90: 0.2 } }, 'coral'), cutStarts: [0], fontsDir })
  writeFileSync(path.join(TMP, 's.ass'), a.text)
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-threads', THREADS, '-f', 'lavfi', '-i', 'gradients=s=1080x1920:c0=0x1d2733:c1=0x55606e:d=3:r=30', '-vf', 'ass=s.ass:fontsdir=fonts,scale=540:960', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '23', '-preset', 'veryfast', '-t', '3', out], { cwd: TMP })
}
async function capSample(browser, v, out) {
  // a fresh page per sample: one page re-setup over and over crashed Chrome (Target closed)
  const page = await browser.newPage()
  await page.setViewport({ width: 540, height: 960, deviceScaleFactor: 1 })
  await page.goto(pathToFileURL(OVERLAY).href)
  await page.evaluate(() => document.fonts.ready)
  await page.evaluate((d) => window.setup(d), { seed: 1, look: { palette: 'navy-mint', fonts: 'A', transition: 'none' }, scenes: applyCapVariant([capScene(0.2)], v, applyCapLook), stageW: 540, stageH: 960, orientation: 'portrait' })
  await page.evaluate(() => (document.body.style.background = 'linear-gradient(#1d2733,#55606e)'))
  const dir = mkdtempSync(path.join(TMP, 'cs-'))
  for (let f = 0; f < 90; f++) {
    await page.evaluate((t) => window.seek(t), f / 30)
    writeFileSync(path.join(dir, `${String(f + 1).padStart(4, '0')}.png`), await page.screenshot({ type: 'png', optimizeForSpeed: true }))
  }
  await page.close()
  mp4FromFrames(dir, out)
}

// ---------- run ----------------------------------------------------------------------------------------------------------
const results = {}
const poolFile = path.join(STUDIO, 'shared', 'textvariants-pool.js')
const prev = (await import(pathToFileURL(poolFile).href)).POOL
const keep = { ...prev }
const stats = { ...(prev.stats ?? {}) }
for (const fam of ONLY) {
  const t0 = performance.now()
  const r = fam === 'A' ? await familyA() : fam === 'B' ? await familyB() : await familyC()
  const kept = perceptualFilter(r.items.map((x) => x.hash), r.cal.th)
  const keptItems = kept.map((i) => r.items[i])
  const st = nearestStats(keptItems.map((x) => x.hash))
  const all = nearestStats(r.items.map((x) => x.hash))
  keep[fam] = keptItems.map((x) => x.v.id)
  stats[fam] = { structural: r.items.length, kept: keptItems.length, threshold: r.cal.th, colourOnlyMax: r.cal.colourOnlyMax, colourOnlyMedian: r.cal.colourOnlyMedian, nearest: st, nearestBeforeFilter: all, seconds: Math.round((performance.now() - t0) / 1000) }
  log(`${fam}: ${r.items.length} strukturell, ${keptItems.length} behalten (Schwelle ${r.cal.th} Bit, Farbe allein max ${r.cal.colourOnlyMax}), nächster Nachbar min ${st.min} / Median ${st.median}`)
  await sheets(fam, keptItems, { tw: r.tw, th: r.th, label: r.label })
  if (!args.includes('--no-mp4')) {
    const dir = path.join(OUT, fam, 'animationen')
    mkdirSync(dir, { recursive: true })
    if (fam === 'B') {
      // one sample per kit, plus the owner's four reference treatments
      const byKit = new Map()
      for (const it of keptItems) if (!byKit.has(it.v.kit)) byKit.set(it.v.kit, it.v)
      for (const tr of ['minimal', 'blackbox', 'band', 'hook']) {
        const v = keptItems.find((it) => it.v.treat === tr && it.v.kit !== 'single')?.v
        if (v) byKit.set(`ref-${tr}`, v)
      }
      for (const [k, v] of byKit) kiSample(v, r.fontsDir, path.join(dir, `${k}-${v.id}.mp4`))
    }
    if (fam === 'C') {
      const byAnim = new Map()
      for (const it of keptItems) {
        const key = it.v.layout === 'edel' ? `edel-${it.v.anim}` : it.v.layout === 'karaoke' ? 'karaoke' : it.v.layout === 'punch' ? 'punch' : it.v.anim
        if (!byAnim.has(key)) byAnim.set(key, it.v)
      }
      for (const tr of ['minimal', 'cinema']) {
        const v = keptItems.find((it) => it.v.treat === tr)?.v
        if (v) byAnim.set(`ref-${tr}`, v)
      }
      for (const [k, v] of byAnim) await capSample(r.browser, v, path.join(dir, `${k}-${v.id}.mp4`)).catch((e) => log(`  Probe ${k}: ${e.message}`))
    }
  }
  if (r.browser) await r.browser.close()
  results[fam] = stats[fam]
}
if (LIMIT === Infinity) writeFileSync(
  poolFile,
  `// Generated by local/tools/text-styles-library.mjs: the variant ids that passed the perceptual (dHash) check, per\n// family, and the distances measured. Empty until the tool has run: then every structurally distinct variant counts.\nexport const POOL = ${JSON.stringify({ A: keep.A, B: keep.B, C: keep.C, stats })}\n`,
)
writeFileSync(path.join(OUT, 'stats.json'), JSON.stringify(stats, null, 1))
rmSync(TMP, { recursive: true, force: true })
log(JSON.stringify(results, null, 1))
