// The QA probe of the library as the Just Cut lays it: the rendered preview pass (previews.mjs) over footage, each
// graphic in its own window with footage between (1.4 s, the structure templates' face rhythm), through the pipeline's
// own overlay (overlayHf, hard cuts as in the reference edit). qagate.test.mjs / mglib.test.mjs run the gate on it.
//
//   node mograph/library/qaprobe.mjs <hf.mp4 of the pass> <footage still.png> <count> <out.mp4>
import { execFile } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { promisify } from 'node:util'

const execFileP = promisify(execFile)
const here = path.dirname(fileURLToPath(import.meta.url))
const { overlayHf } = await import(pathToFileURL(path.join(here, '..', '..', 'worker', 'lib', 'hfinsert.mjs')).href)
const [clip, still, countS, out] = process.argv.slice(2)
const D = 2.8, GAP = 1.4, n = Number(countS)
const inserts = Array.from({ length: n }, (_, i) => ({ comp: 'mglib', offset: i * D, start: Math.round((0.6 + i * (D + GAP)) * 100) / 100, end: Math.round((0.6 + i * (D + GAP) + D) * 100) / 100 }))
const total = inserts.at(-1).end + 1
const base = out.replace(/\.mp4$/, '-base.mp4')
await execFileP('ffmpeg', ['-v', 'error', '-y', '-loop', '1', '-framerate', '30', '-i', still, '-t', String(total), '-vf', 'scale=1080:1920,format=yuv420p', '-c:v', 'libx264', '-preset', 'fast', '-crf', '20', base])
await overlayHf({ video: base, clip, inserts, out, width: 1080, height: 1920, hard: true })
writeFileSync(out.replace(/\.mp4$/, '.json'), JSON.stringify(inserts.map((x) => ({ start: x.start, end: x.end }))))
console.log(`QA-Probe: ${n} Grafiken über dem Material, ${total.toFixed(1)} s -> ${out}`)
