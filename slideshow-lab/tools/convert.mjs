// Converts drive-fotos/* (HEIC, JPG, PNG) into drive-fotos/jpg/<id>.jpg, long side <= 2400 px, EXIF orientation applied.
import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { promisify } from 'node:util'
import { fileURLToPath } from 'node:url'
import { heicToJpg, isHeif } from '../../nls-studio/worker/lib/heic.mjs'
const run = promisify(execFile)
const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'drive-fotos')
const OUT = path.join(DIR, 'jpg')
mkdirSync(OUT, { recursive: true })
const listing = existsSync(path.join(DIR, '_listing.json')) ? JSON.parse(readFileSync(path.join(DIR, '_listing.json'), 'utf8')) : []
const byFile = new Map(listing.map((e) => [e.file, e.id]))
let ok = 0, bad = []
for (const f of readdirSync(DIR).filter((f) => f.includes('__'))) {
  const id = byFile.get(f) ?? f.split('__')[0] // Drive ids may end in "_": take them from the listing
  const src = path.join(DIR, f)
  const dst = path.join(OUT, `${id}.jpg`)
  if (existsSync(dst)) { ok++; continue }
  try {
    const head = readFileSync(src).subarray(0, 12)
    const heif = isHeif(src) || head.subarray(4, 12).toString('latin1').includes('ftyphei') || head.subarray(4, 12).toString('latin1').includes('ftypmif')
    if (heif) await heicToJpg(src, dst)
    else await run('ffmpeg', ['-v', 'error', '-y', '-i', src, '-vf', "scale='if(gt(iw,ih),min(2400,iw),-2)':'if(gt(iw,ih),-2,min(2400,ih))'", '-q:v', '3', dst])
    ok++
  } catch (e) { bad.push(f + ': ' + String(e.message).slice(0, 80)) }
}
console.log('ok', ok, 'failed', bad.length, bad.join('\n'))
