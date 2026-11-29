// KI-Story captions side by side: frames of rendered KI-Stories (worker/ki/try.mjs) next to a reference video, as
// local/ki-captions-sheet.jpg. The first two frames sit in the first second (colour from the start), the rest spread
// over the video.
//   node local/tools/ki-captions-sheet.mjs --videos 'a.mp4:Label;b.mp4:Label' [--ref ref.mp4:Label] [--out file.jpg] [--n 8]
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createCanvas, loadImage } from '@napi-rs/canvas'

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
const split = (s) => (s ?? '').split(';').filter(Boolean).map((x) => {
  const i = x.indexOf(':', 2) // after a drive letter; the label may hold ':' (9:16)
  return i > 2 ? { file: x.slice(0, i), label: x.slice(i + 1) } : { file: x, label: path.basename(x) }
})
const rows = [...split(opt('--ref')).map((r) => ({ ...r, ref: true })), ...split(opt('--videos'))]
if (!rows.length) {
  console.log('node local/tools/ki-captions-sheet.mjs --videos "a.mp4:Label;b.mp4:Label" [--ref ref.mp4:Label] [--out file.jpg] [--n 8]')
  process.exit(1)
}
const OUT = path.resolve(opt('--out') ?? path.join(HERE, '..', 'ki-captions-sheet.jpg'))
const N = Number(opt('--n') ?? 8)
const TW = 270
const TH = 480
const GAP = 8
const LABEL = 40

const duration = (f) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString())
const frame = (f, t) => execFileSync('ffmpeg', ['-v', 'error', '-ss', t.toFixed(2), '-i', f, '-frames:v', '1', '-vf', `scale=${TW}:${TH}`, '-f', 'image2pipe', '-vcodec', 'png', '-'], { maxBuffer: 1 << 24 })
const times = (dur) => {
  const out = [0.6, 1.0]
  for (let i = 1; out.length < N; i++) out.push(1.0 + ((dur - 1.6) * i) / (N - 2))
  return out.filter((t) => t < dur - 0.1)
}

const c = createCanvas(GAP + N * (TW + GAP), rows.length * (TH + LABEL + GAP) + GAP)
const g = c.getContext('2d')
g.fillStyle = '#111317'
g.fillRect(0, 0, c.width, c.height)
for (const [r, row] of rows.entries()) {
  const y = GAP + r * (TH + LABEL + GAP)
  g.fillStyle = row.ref ? '#9aa3ad' : '#f2c94c'
  g.font = '600 22px sans-serif'
  g.fillText(row.label, GAP, y + 28)
  const ts = times(duration(row.file))
  for (const [i, t] of ts.entries()) {
    const img = await loadImage(frame(row.file, t))
    const x = GAP + i * (TW + GAP)
    g.drawImage(img, x, y + LABEL, TW, TH)
    g.fillStyle = 'rgba(0,0,0,0.6)'
    g.fillRect(x, y + LABEL, 58, 22)
    g.fillStyle = '#ffffff'
    g.font = '600 14px sans-serif'
    g.fillText(`${t.toFixed(1)} s`, x + 6, y + LABEL + 16)
  }
}
writeFileSync(OUT, c.toBuffer('image/jpeg', 88))
console.log(`${OUT} (${rows.length} Reihen à ${N} Bilder)`)
