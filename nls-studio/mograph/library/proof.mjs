// Proof render of the library on a real take: the take's heard words -> graphic windows (a graphic by 3 s, ~12 per
// minute, face between) -> the planner's kinds (number, steps, statement, negation, question) from the words said ->
// designs (rankDesigns / applyDesigns) and library graphics (mixLibrary) exactly as the worker mixes them -> ONE
// HyperFrames pass -> laid over the take with the pipeline's overlay -> QA gate -> a contact sheet.
// Not the full Just Cut edit (no captions, cuts or sounds): it shows the graphics in their windows over the speaker.
//
//   node mograph/library/proof.mjs <take.mp4> <words.json [{w,s,e}]> <out.mp4> <family clean|cine|theme> <light|dark> <seed>
import { execFile } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { promisify } from 'node:util'

try { os.setPriority(19) } catch { /* stays normal */ }
const execFileP = promisify(execFile)
const here = path.dirname(fileURLToPath(import.meta.url))
const imp = (f) => import(pathToFileURL(path.join(here, '..', '..', 'worker', 'lib', f)).href)
const { renderHf, overlayHf } = await imp('hfinsert.mjs')
const { mixLibrary, familyVars, loadLibrary } = await imp('mglib.mjs')
const { applyDesigns, pickDesigns, rankDesigns, designName } = await imp('mgdesign.mjs')
const { pickTheme, themeVars } = await imp('mgtheme.mjs')
const { qaGate } = await imp('qagate.mjs')

const [take, wordsFile, out, famName = 'clean', variant = 'light', seedS = '11'] = process.argv.slice(2)
const seed = Number(seedS)
const words = JSON.parse(readFileSync(wordsFile, 'utf8')).map((w) => ({ w: String(w.w).trim(), s: Number(w.s), e: Number(w.e) })).filter((w) => w.w)
  // whisper splits compounds ("Business -Modell"): glued back to the word before
  .reduce((out, w) => { if (/^-\S/.test(w.w) && out.length) { out.at(-1).w += w.w; out.at(-1).e = w.e } else out.push(w); return out }, [])
const { stdout } = await execFileP('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', take])
const DUR = Number(stdout)

// clauses: punctuation or a pause of 0.45 s ends one
const clauses = []
let cur = []
for (const [i, w] of words.entries()) {
  cur.push(w)
  const next = words[i + 1]
  if (/[.,!?;:]$/.test(w.w) || !next || next.s - w.e > 0.45 || cur.length >= 9) { clauses.push(cur); cur = [] }
}
const clean = (t) => t.replace(/[.,!?;:„“"]+$/g, '').replace(/^[„“"]+/, '')
const UNITS = { tag: 'Tage', tage: 'Tage', tagen: 'Tage', monat: 'Monate', monate: 'Monate', monaten: 'Monate', jahr: 'Jahre', jahre: 'Jahre', jahren: 'Jahre', stunden: 'Stunden', minuten: 'Minuten', prozent: '%', euro: '€', kunden: 'Kunden', leute: 'Leute', videos: 'Videos' }
function contentOf(cl) {
  const ws = cl.map((w) => clean(w.w)).filter(Boolean)
  const text = ws.join(' ')
  // a number said as digits (50.000 / 50 000 / 3), its unit the next word
  for (let k = 0; k < ws.length; k++) {
    const raw = ws[k].replace(/\./g, '')
    if (!/^\d+([.,]\d+)?$/.test(raw)) continue
    let v = Number(raw.replace(',', '.'))
    let j = k + 1
    if (ws[j] && /^0{3}$/.test(ws[j].replace(/\./g, ''))) { v *= 1000; j++ }
    const unit = UNITS[(ws[j] ?? '').toLowerCase()] ?? ''
    if (!unit || v <= 0) continue
    if (unit === '€' && v < 1000) return null // small amounts read as the speaker's income: no graphic
    const label = ws.filter((_, q) => q < k || q > j).slice(0, 4).join(' ')
    return { comp: 'lcounter', vars: { value: v, suffix: unit, label: label.length <= 28 ? label : '', word: '' } }
  }
  const parts = text.split(/,\s*|\s+und\s+/).map((x) => x.trim()).filter((x) => x.split(' ').length <= 4 && x.length > 2)
  if (parts.length >= 3) return { comp: 'lgears', vars: { items: parts.slice(0, 4).map((p, q) => [p, 0.2 + q * 0.6]), title: '', label: '' } }
  const short = ws.slice(0, 6)
  if (short.length < 2) return null
  const phrase = short.join(' ') + (/\?$/.test(cl.at(-1).w) && short.length === ws.length ? '?' : '')
  const hi = [...short].sort((a, b) => b.length - a.length)[0]
  return { comp: 'jkinetic', vars: { phrases: [[phrase, 0.02]], words: short.map((w, q) => [w, 0.2 + q * 0.22, 0]), hi: [hi] } }
}
// windows: first by 2.75 s, then every ~5 s at a clause start, 2.4-3.2 s long, >= 1.4 s of face between
const ins = []
let lastEnd = -10
for (const cl of clauses) {
  const s = Math.max(0.25, cl[0].s - 0.1)
  if (ins.length && (s < lastEnd + 1.4 || s < ins.at(-1).start + 4.6)) continue
  if (s + 2.6 > DUR - 0.5) break
  const c = contentOf(cl.length < 3 ? [...cl, ...(clauses[clauses.indexOf(cl) + 1] ?? [])] : cl)
  if (!c) continue
  const d = ins.length % 2 ? 3.2 : 2.6
  ins.push({ ...c, start: Math.round(s * 100) / 100, end: Math.round(Math.min(DUR - 0.4, s + d) * 100) / 100 })
  lastEnd = ins.at(-1).end
}
// the theme of the video: the family's own, or a seeded theme
const family = { family: famName, light: variant !== 'dark' }
const fv = familyVars(family)
const tv = fv ? fv.vars : themeVars(pickTheme(seed))
const designs = pickDesigns(seed, [])
let plan = applyDesigns(ins.map((x) => ({ ...x, vars: { ...tv, ...x.vars, cam: x.start % 4 | 0 } })), designs, tv, rankDesigns(seed, designs, []))
const lib = loadLibrary()
const res = mixLibrary(plan, { seed, used: [], family, palette: tv, words: words.map((w) => ({ w: w.w, s: w.s })), share: famName === 'theme' ? 0.75 : 0.9 })
plan = res.inserts
// the reference templates (worker/lib/mgtpl.mjs), as the worker does under MG_SEQ=on: stills of the take as photos
const { buildTemplates } = await imp('mgtpl.mjs')
const photos = []
for (const [k, ts] of [0.15, 0.35, 0.55, 0.75].entries()) {
  const f = path.join(os.tmpdir(), `proof-still${k}.jpg`)
  await execFileP('ffmpeg', ['-v', 'error', '-y', '-ss', String(Math.round(DUR * ts * 100) / 100), '-i', take, '-frames:v', '1', '-vf', 'scale=480:-2', '-q:v', '5', f])
  photos.push('data:image/jpeg;base64,' + readFileSync(f).toString('base64'))
}
const sq = buildTemplates(plan, { seed, photos, world: variant === 'dark' ? 'dark' : 'light' })
sq.paths = sq.used
plan = sq.inserts
console.log(`Kamerafahrten: ${sq.paths.length} (${sq.paths.join(' · ')})`)
console.log(`Familie ${famName}:${variant} · Bibliothek ${lib.length} · ${plan.length} Grafiken in ${DUR.toFixed(1)} s (${((plan.length / DUR) * 60).toFixed(1)}/min), Bibliothek: ${res.picked.length}, Bewegungen ${res.motions.join(', ')}`)
for (const x of plan) console.log(`  ${x.start}-${x.end} ${x.comp === 'mglib' ? x.lib : x.comp === 'mgtpl' ? 'VORLAGE ' + x.tplName : designName(x.comp)} ${String(JSON.stringify(x.vars.slots ?? x.vars.phrases ?? x.vars.items ?? x.vars.value ?? "")).slice(0, 90)}`)
const tmp = path.join(os.tmpdir(), 'nls-mglib-proof')
const t0 = performance.now()
const clip = await renderHf(plan, { width: 1080, height: 1920, tmpDir: tmp, tag: `proof-${famName}-${seed}`, log: console.log })
console.log(`Grafiken gerendert in ${((performance.now() - t0) / 1000).toFixed(1)} s`)
await overlayHf({ video: take, clip, inserts: plan, out, width: 1080, height: 1920 })
const qa = await qaGate(out, { scenes: plan.map((x) => ({ start: x.start, end: x.end })), log: console.log })
// contact sheet: the middle of every graphic plus the face in between, 6 per row
const times = plan.flatMap((x, i) => [x.start + (x.end - x.start) * 0.62, ...(plan[i + 1] ? [(x.end + plan[i + 1].start) / 2] : [])]).slice(0, 24)
const sel = times.map((t) => `lt(prev_pts*TB\\,${t.toFixed(2)})*gte(pts*TB\\,${t.toFixed(2)})`).join('+')
await execFileP('ffmpeg', ['-v', 'error', '-y', '-i', out, '-vf', `select='${sel}',scale=270:480,tile=6x${Math.ceil(times.length / 6)}:padding=6:color=0x101012`, '-frames:v', '1', '-q:v', '3', out.replace(/\.mp4$/, '-blatt.jpg')])
writeFileSync(out.replace(/\.mp4$/, '.json'), JSON.stringify({ family: `${famName}:${variant}`, seed, graphics: plan.map((x) => ({ start: x.start, end: x.end, graphic: x.comp === 'mglib' ? x.lib : x.comp === 'mgtpl' ? 'vorlage:' + x.tplName : x.comp, slots: x.vars.slots ?? null })), qa: { ok: qa.ok, reasons: qa.reasons } }, null, 1))
console.log(`fertig: ${out} · QA ${qa.ok ? 'bestanden' : qa.reasons.join(' | ')}`)
