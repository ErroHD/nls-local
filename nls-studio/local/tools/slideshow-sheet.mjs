// Two sample slideshows in the viral text styles (shared/slideStyles.js) next to the reference posts, as
// local/slideshow-vs-refs.jpg. The slideshows are made the way the worker makes a doubter slideshow (lib/doubter.mjs:
// story, photos, faces, the style rotation), from the photos on this PC.
//   node local/tools/slideshow-sheet.mjs --fotos <folder> --refs <folder>,<folder> [--out file.jpg] [--seed n]
// The reference folders hold the slides of a TikTok photo post as *.jpg (sorted by name). Runs at low priority.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { makeDoubter, pickDoubterPhotos } from '../../worker/lib/doubter.mjs'
import { heicToJpg, isHeif } from '../../worker/lib/heic.mjs'
import { renderSlides } from '../../worker/lib/slideshow.mjs'
import { pickSlideStyle, SLIDE_STYLES } from '../../shared/slideStyles.js'

try {
  os.setPriority(os.constants.priority.PRIORITY_LOW)
} catch {
  /* normal priority */
}
const HERE = path.dirname(fileURLToPath(import.meta.url))
const args = process.argv.slice(2)
const opt = (k) => {
  const i = args.indexOf(k)
  return i >= 0 ? args[i + 1] : null
}
const FOTOS = opt('--fotos')
const REFS = (opt('--refs') ?? '').split(',').filter(Boolean)
const OUT = path.resolve(opt('--out') ?? path.join(HERE, '..', 'slideshow-vs-refs.jpg'))
const SEED = Number(opt('--seed') ?? 1129)
if (!FOTOS) {
  console.log('node local/tools/slideshow-sheet.mjs --fotos <folder> --refs <folder>,<folder> [--out file.jpg] [--seed n]')
  process.exit(1)
}
const PY = process.env.NLS_FACE_PYTHON || process.env.NLS_PYTHON || 'python'
const tmp = mkdtempSync(path.join(os.tmpdir(), 'slidesheet-'))
const library = readdirSync(FOTOS)
  .filter((f) => /\.(jpe?g|png|heic|heif)$/i.test(f))
  .map((f) => ({ id: f.split('__')[0], kind: 'image', file: path.join(FOTOS, f) }))
const counts = { mine: new Map(), all: new Map(), owners: new Map() }

async function sample(seed, history) {
  for (let k = 0; k < 12; k++) {
    const story = makeDoubter(seed + k * 31)
    const ids = pickDoubterPhotos(library, counts, seed + 1 + k * 7919, story)
    if (!ids) continue
    const files = []
    for (const id of ids) {
      let file = library.find((x) => x.id === id).file
      if (isHeif(file)) file = await heicToJpg(file, path.join(tmp, `${id}.jpg`)).catch(() => null)
      if (file) files.push(file)
    }
    if (files.length !== ids.length) continue
    let faces = []
    try {
      faces = JSON.parse(execFileSync(PY, ['-I', path.join(HERE, '..', '..', 'worker', 'tools', 'face_boxes.py'), ...files], { maxBuffer: 1 << 22 }).toString())
    } catch (e) {
      console.log(`  Gesichter nicht erkannt (${String(e.message).slice(0, 80)})`)
    }
    const style = pickSlideStyle(history, seed)
    const info = []
    const pngs = await renderSlides(story.slides, files.map((f) => readFileSync(f)), { faces, size: story.size, style, info })
    console.log(`Slideshow ${story.id}: ${SLIDE_STYLES[style].label}; ${info.map((x, i) => `${i + 1} ${x.treatment.kind} ${x.treatment.contrast.toFixed(1)}:1`).join(', ')}`)
    return { story, style, pngs, info }
  }
  throw new Error('keine Slideshow aus diesen Fotos möglich')
}

const history = []
const ours = []
for (let i = 0; i < 2; i++) {
  const s = await sample(SEED + i * 1013, history)
  history.push(s.style)
  ours.push(s)
}

const refRows = REFS.map((dir) => ({
  label: `Referenz ${path.basename(dir)}`,
  files: readdirSync(dir).filter((f) => /\.jpe?g$/i.test(f)).sort().map((f) => path.join(dir, f)),
}))
const TW = 300
const TH = 400
const GAP = 10
const LABEL = 44
const cols = Math.max(...refRows.map((r) => r.files.length), ...ours.map((o) => o.pngs.length))
const rows = [...refRows.map((r) => ({ label: r.label, imgs: r.files })), ...ours.map((o, i) => ({ label: `Unsere Slideshow ${i + 1}: ${SLIDE_STYLES[o.style].label} (${o.style})`, imgs: o.pngs }))]
const c = createCanvas(GAP + cols * (TW + GAP), rows.length * (TH + LABEL + GAP) + GAP)
const g = c.getContext('2d')
g.fillStyle = '#111317'
g.fillRect(0, 0, c.width, c.height)
for (const [r, row] of rows.entries()) {
  const y = GAP + r * (TH + LABEL + GAP)
  g.fillStyle = r < refRows.length ? '#9aa3ad' : '#f2c94c'
  g.font = '600 24px sans-serif'
  g.fillText(row.label, GAP, y + 30)
  for (const [i, src] of row.imgs.entries()) {
    const img = await loadImage(Buffer.isBuffer(src) ? src : readFileSync(src))
    // cover into a 3:4 tile (the references come as 3:4 and a few taller ones)
    const s = Math.max(TW / img.width, TH / img.height)
    const x = GAP + i * (TW + GAP)
    g.save()
    g.beginPath()
    g.rect(x, y + LABEL, TW, TH)
    g.clip()
    g.drawImage(img, x + (TW - img.width * s) / 2, y + LABEL + (TH - img.height * s) / 2, img.width * s, img.height * s)
    g.restore()
  }
}
writeFileSync(OUT, c.toBuffer('image/jpeg', 88))
for (const [i, o] of ours.entries()) o.pngs.forEach((p, k) => writeFileSync(path.join(tmp, `s${i + 1}-${k + 1}.png`), p))
console.log(`${OUT} (${rows.length} Reihen); Slides auch in ${tmp}`)
if (!args.includes('--keep')) rmSync(tmp, { recursive: true, force: true })
