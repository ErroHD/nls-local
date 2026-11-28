// Checks a rendered KI-Story against its own sound: Whisper hears the OUTPUT audio, the captions of its sub.ass are
// lined up with what it heard. Prints the share of caption words heard and how far each caption start lies from
// the heard word (median / worst). Also the render check (size, fps, length, holes in the voice).
//   node worker/ki/verify.mjs <video.mp4> <sub.ass> [voice.mp3]
// Python (faster-whisper): NLS_PY or the storytelling editor's venv.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { TIKTOK_DIR } from '../lib/paths.mjs'
import { alignScript } from '../lib/kistory.mjs'
import { checkKi } from '../lib/kirender.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const win = process.platform === 'win32'
const PY = process.env.NLS_PY || path.join(TIKTOK_DIR, 'erik-editor', '.venv', win ? 'Scripts' : 'bin', win ? 'python.exe' : 'python')
const [video, assFile, voice] = process.argv.slice(2)
const sec = (t) => {
  const [h, m, s] = t.split(':').map(Number)
  return h * 3600 + m * 60 + s
}
// caption words of the S / K styles, override tags removed, in time order
const caps = readFileSync(assFile, 'utf8')
  .split(/\r?\n/)
  .filter((l) => /^Dialogue: 0,/.test(l))
  .map((l) => {
    const p = l.split(',')
    return { s: sec(p[1]), w: p.slice(9).join(',').replace(/\{[^}]*\}/g, '').trim() }
  })
  .sort((a, b) => a.s - b.s)
const dir = mkdtempSync(path.join(tmpdir(), 'ki-verify-'))
const wav = path.join(dir, 'out.wav')
const json = path.join(dir, 'heard.json')
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', video, '-vn', '-ac', '1', '-ar', '16000', wav])
execFileSync(PY, [path.join(HERE, '..', 'tools', 'transcribe_nls.py'), wav, json, 'medium'], { stdio: 'ignore' })
const heard = JSON.parse(readFileSync(json, 'utf8'))
const { words, matched } = alignScript(heard, caps.map((c) => c.w).join(' '))
const off = matched >= 0.6 ? words.map((w, i) => Math.abs(w.s - caps[i].s)).sort((a, b) => a - b) : []
console.log(`Whisper auf dem Video: ${heard.map((w) => w.w).join(' ')}`)
console.log(`Untertitel-Wörter gehört: ${Math.round(matched * 100)} % von ${caps.length}`)
if (off.length) console.log(`Abstand Untertitel-Start zum gehörten Wort: Median ${off[off.length >> 1].toFixed(2)} s, 90 % ${off[Math.floor(off.length * 0.9)].toFixed(2)} s, max ${off.at(-1).toFixed(2)} s`)
const dur = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', voice ?? video], { encoding: 'utf8' }))
const check = await checkKi(video, dur, { voice: voice ?? null })
console.log(`Prüfung: ${check.ok ? 'OK' : 'FEHLER ' + check.bad.join(', ')} (${check.w}x${check.h}, ${check.fps} fps, ${check.dur.toFixed(3)} s)`)
