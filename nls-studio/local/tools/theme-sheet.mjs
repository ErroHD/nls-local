// The motion-graphic themes side by side: the same 3 scenes (lcounter, lstamp, lgears) in 8 themes, one still each,
// as local/mg-themes-sheet.jpg (columns = themes, rows = scenes). Needs HyperFrames (npx) and ffmpeg.
//   node local/tools/theme-sheet.mjs [out.jpg]
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { applyLineScenes } from '../../worker/lib/lineplanner.mjs'
import { renderHf } from '../../worker/lib/hfinsert.mjs'
import { pickTheme, themeKey, themeVars } from '../../worker/lib/mgtheme.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const OUT = path.resolve(process.argv[2] || path.join(HERE, '..', 'mg-themes-sheet.jpg'))
const TMP = path.join(os.tmpdir(), 'nls-theme-sheet')
mkdirSync(TMP, { recursive: true })
const W = 540
const H = 960
const D = 2.8

const choices = [
  { i: 0, comp: 'lcounter', title: 'Im Monat', items: [], value: 50000, suffix: '€', winner: 0, phrase: '', center: '', stamp: '' },
  { i: 1, comp: 'lstamp', title: '', items: ['Crypto Boys', 'Dropshipping'], stamp: 'NEIN', value: 0, suffix: '', winner: 0, phrase: '', center: '' },
  { i: 2, comp: 'lgears', title: 'High-Ticket Sales', items: ['Kunden gewinnen', 'Abschließen', 'Geld'], value: 0, suffix: '', winner: 0, phrase: '', center: '', stamp: '' },
]
const themes = []
for (let k = 0; themes.length < 8; k++) themes.push(pickTheme(1000 + k * 7919, themes.map(themeKey)))

const inserts = []
themes.forEach((t, ti) => {
  const vars = themeVars(t)
  const planned = applyLineScenes(choices.map((_, i) => ({ start: i * D, end: (i + 1) * D })), choices, { palette: { ...vars } })
  for (const x of planned) {
    x.vars = { ...x.vars, ...vars, dur: D }
    x.theme = ti
    inserts.push(x)
  }
})
const clip = await renderHf(inserts, { width: W, height: H, tmpDir: TMP, tag: 'sheet', log: console.log })
if (!clip) throw new Error('HyperFrames hat nichts gerendert')

// one still per scene once it has landed, then a grid: a column per theme, a row per scene
const frames = []
for (const [n, x] of inserts.entries()) {
  const f = path.join(TMP, `f${String(n).padStart(2, '0')}.png`)
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(x.offset + D * 0.8), '-i', clip, '-frames:v', '1', '-vf', 'scale=270:-2', f])
  frames.push({ f, row: n % 3, col: x.theme })
}
const ordered = [0, 1, 2].flatMap((row) => frames.filter((x) => x.row === row).sort((a, b) => a.col - b.col))
const inputs = ordered.flatMap((x) => ['-i', x.f])
const layout = ordered.map((_, i) => `${(i % 8) * 270}_${Math.floor(i / 8) * 480}`).join('|')
execFileSync('ffmpeg', ['-v', 'error', '-y', ...inputs, '-filter_complex', `xstack=inputs=${ordered.length}:layout=${layout}`, '-frames:v', '1', '-q:v', '3', OUT])
console.log(`Sheet: ${OUT}`)
themes.forEach((t, i) => console.log(`  Spalte ${i + 1}: ${themeKey(t)}`))
