// ALLE-KAMERAFAHRTEN.mp4 v2: the six reference templates (templates.js) with sample sentences and stills of the
// customer's own take as photos, rendered in one HyperFrames pass; plus vergleich-ref.jpg: per template a row with the
// reference segment (left) and ours (right), frames evenly over each.
//   node mograph/library/tplreel.mjs <take.mp4> [--out <folder>] [--refs <folder with v1..v4.mp4>]
import { execFile } from 'node:child_process'
import { mkdirSync, readFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { promisify } from 'node:util'

try { os.setPriority(19) } catch { /* stays normal */ }
const execFileP = promisify(execFile)
const here = path.dirname(fileURLToPath(import.meta.url))
const { renderHf } = await import(pathToFileURL(path.join(here, '..', '..', 'worker', 'lib', 'hfinsert.mjs')).href)
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const take = process.argv[2]
const OUT = path.resolve(arg('--out', path.join(os.homedir(), 'Desktop', 'NLS-Motion-Graphics-Bibliothek')))
const REFS = path.resolve(arg('--refs', path.join(os.homedir(), 'NLS-refanalyse')))
const TMP = path.join(os.tmpdir(), 'nls-mgtpl')
mkdirSync(TMP, { recursive: true })
const W = 720, H = 1280

// stills of the take as the photos (the speaker's own pictures, never stock)
const photos = []
for (const [k, s] of [8, 22, 36, 50, 64].entries()) {
  const f = path.join(TMP, `p${k}.jpg`)
  await execFileP('ffmpeg', ['-v', 'error', '-y', '-ss', String(s), '-i', take, '-frames:v', '1', '-vf', 'scale=480:-2', '-q:v', '5', f])
  photos.push('data:image/jpeg;base64,' + readFileSync(f).toString('base64'))
}
const SEQ = [
  { name: 'frage', dur: 8.2, ref: [1, 14, 8], tpl: { label1: 'Frage 1 · letzte 10 Jahre', text1: 'Sie wollten wissen, wie sehr sich Menschen in den letzten zehn Jahren verändert haben.', v1: 0.55, label2: 'Frage 2 · nächste 10 Jahre', text2: 'Und wie stark sie glauben, sich in den nächsten zehn Jahren noch zu verändern.', v2: 0.7, t2: 2.7, head: 'Das Ergebnis war ziemlich verrückt.', hi: 'verrückt', t3: 5.0, caption: 'Die Menschen sahen, wie sehr sie sich verändert hatten.', t4: 6.5 } },
  { name: 'liste', dur: 8.0, ref: [2, 26.5, 7.5], tpl: { label: 'Checkliste', items: ['Unterkunft', 'Flüge', 'Aktivitäten'], itemsAt: [0.3, 0.9, 1.5], calLabel: 'Kalender', calHead: 'Und irgendwie sogar geschafft, dass sich alle auf einen Termin einigen.', hi: 'Termin', calAt: 2.6, head: 'Das ist fast schon Projektmanagement.', hi2: 'Projektmanagement.', compAt: 6.0 } },
  { name: 'zaehler', dur: 8.4, ref: [3, 2.8, 10], tpl: { head1: 'Ich hatte 50 Testplätze geplant.', hi1: '50', label: 'Testplätze', n1: 50, at1: 0.1, head2: 'Jetzt sind’s über', n2: 320, at2: 2.6, mailLabel: 'Mailanbieter', mailText: '„Digga, Feierabend.“', limitLabel: 'Tageslimit', limitWord: 'erreicht.', at3: 5.0 } },
  { name: 'polaroid', dur: 7.6, ref: [1, 51, 12], tpl: { head: 'Du kennst nur die Version von dir, die bisher existiert hat.', hi: 'Version', headAt: 0.1, items: ['Du · 15', 'Du · heute', 'Du · in 10 Jahren'], itemsAt: [0.4, 2.2, 4.0], endAt: 6.0 } },
  { name: 'stapel', dur: 6.2, ref: [4, 55.5, 5], world: 'light', tpl: { caption: 'Du kannst Geld verdienen', hi: 'Geld', at1: 0.2, caption2: 'und dir damit neue Möglichkeiten schaffen.', at2: 3.2 } },
  { name: 'kommentar', dur: 5.6, ref: [2, 63.5, 4], tpl: { head: 'Wenn du das System willst, kommentiere einfach', hi: 'System', headAt: 0.1, label: 'Kommentar', word: 'SKILL', wordAt: 2.0 } },
]
let at = 0
const ins = SEQ.map((s, k) => { const x = { comp: 'mgtpl', start: at, end: at + s.dur, name: s.name, vars: { dur: s.dur, cam: k % 4, tpl: { name: s.name, world: s.world || (k === 2 ? 'dark' : 'light'), seed: 31 + k, photos, ...s.tpl } } }; at += s.dur; return x })
const t0 = performance.now()
const clip = await renderHf(ins, { width: W, height: H, tmpDir: TMP, tag: 'tpl', log: console.log })
console.log(`gerendert in ${((performance.now() - t0) / 1000).toFixed(0)} s`)
const font = 'C\\:/Windows/Fonts/arial.ttf'
const f = ins.map((x, i) => `[0:v]trim=start=${(x.offset + 0.03).toFixed(3)}:end=${(x.offset + x.end - x.start - 0.03).toFixed(3)},setpts=PTS-STARTPTS,drawtext=fontfile='${font}':text='${i + 1}  Vorlage ${x.name}':x=14:y=14:fontsize=16:fontcolor=white@0.9:box=1:boxcolor=black@0.5:boxborderw=6[v${i}]`)
const reel = path.join(OUT, 'ALLE-KAMERAFAHRTEN.mp4')
await execFileP('ffmpeg', ['-v', 'error', '-y', '-i', clip, '-filter_complex', `${f.join(';')};${ins.map((_, i) => `[v${i}]`).join('')}concat=n=${ins.length}:v=1:a=0,format=yuv420p[v]`, '-map', '[v]', '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-threads', '4', '-movflags', '+faststart', reel], { maxBuffer: 64 * 1024 * 1024 })
// the comparison: per template 8 reference frames (left) and 8 of ours (right), evenly over each segment
const rows = []
for (const [i, s] of SEQ.entries()) {
  const [v, ss, d] = s.ref
  const r = path.join(TMP, `r${i}.png`), o = path.join(TMP, `o${i}.png`), row = path.join(TMP, `row${i}.png`)
  await execFileP('ffmpeg', ['-v', 'error', '-y', '-ss', String(ss), '-t', String(d), '-i', path.join(REFS, `v${v}.mp4`), '-vf', `fps=${(8 / d).toFixed(3)},scale=-2:200,tile=8x1:padding=2:color=0x202020`, '-frames:v', '1', r])
  await execFileP('ffmpeg', ['-v', 'error', '-y', '-ss', (ins[i].offset + 0.05).toFixed(2), '-t', String(s.dur - 0.1), '-i', clip, '-vf', `fps=${(8 / s.dur).toFixed(3)},scale=-2:200,tile=8x1:padding=2:color=0x202020`, '-frames:v', '1', o])
  await execFileP('ffmpeg', ['-v', 'error', '-y', '-i', r, '-i', o, '-filter_complex', '[0:v]pad=iw+24:ih:0:0:color=0x101010[a];[a][1:v]hstack=inputs=2[v]', '-map', '[v]', row])
  rows.push(row)
}
const inputs = rows.flatMap((r) => ['-i', r])
await execFileP('ffmpeg', ['-v', 'error', '-y', ...inputs, '-filter_complex', `${rows.map((_, i) => `[${i}:v]pad=4600:ih+8:0:4:color=0x101010[p${i}]`).join(';')};${rows.map((_, i) => `[p${i}]`).join('')}vstack=inputs=${rows.length}[v]`, '-map', '[v]', '-q:v', '4', path.join(OUT, 'vergleich-ref.jpg')])
console.log(`ALLE-KAMERAFAHRTEN.mp4 (${ins.length} Vorlagen) und vergleich-ref.jpg in ${OUT}`)
