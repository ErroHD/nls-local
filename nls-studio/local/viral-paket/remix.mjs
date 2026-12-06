// Remix generator (Erik 2026-12-05: "Ja, wie im Paket"): picks a template from ../vorlagen (text + sound of a viral
// original, FORMAT.md section 0), fills it with fitting clips / photos of the customer and renders it with render.mjs.
// Every video gets other clips / photos than the last ones; old clips only on text about the past; Benya in the picture.
//   node remix.mjs --out <dir> [--seed N] [--vorlage <name>] [--art A|B|C]
// Prints one JSON line: { file, vorlage, art, text, slides? }.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const PAKET = path.resolve(HERE, '..')
const VORLAGEN = path.join(PAKET, 'vorlagen')
const CLIPS = path.join(PAKET, 'tests', 'clips.json')
const FOTOS = path.join(PAKET, 'tests', 'fotos.json')
const FOTO_ROOT = path.join(PAKET, 'tests', 'fotos-jpg')
const VERLAUF = path.join(PAKET, '..', 'verlauf.json')
/** The mix on 10 posts (FORMAT.md 1, with more clips of Benya as he asked): A video background, B with CTA, C without. */
const MIX = { A: 4, C: 4, B: 2 }
const NEW_FROM = '2026-10-01'

function rng(seed) {
  let s = seed >>> 0 || 1
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
}
const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, all) => (x.startsWith('--') ? [...a, [x.slice(2), all[i + 1]]] : a), []))
const seed = Number(args.seed) || Date.now() % 1e9
const r = rng(seed)
const out = path.resolve(args.out ?? path.join(PAKET, 'out'))
mkdirSync(out, { recursive: true })

const verlauf = existsSync(VERLAUF) ? JSON.parse(readFileSync(VERLAUF, 'utf8')) : { vorlagen: [], arts: [], clips: [], fotos: [] }
const vorlagen = readdirSync(VORLAGEN).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(path.join(VORLAGEN, f), 'utf8')))
const clipJson = JSON.parse(readFileSync(CLIPS, 'utf8'))
const clipTags = clipJson.clips
const fotoTags = JSON.parse(readFileSync(FOTOS, 'utf8')).photos

/** The art furthest behind its share of the last 10 posts (ties by seed). */
function pickArt() {
  if (args.art) return args.art
  const last = verlauf.arts.slice(-10)
  const behind = Object.entries(MIX).map(([a, want]) => ({ a, k: want / 10 - last.filter((x) => x === a).length / Math.max(1, last.length) + r() * 0.05 }))
  return behind.sort((x, y) => y.k - x.k)[0].a
}

/** Templates of the art, the ones not used for the longest time first (a seeded order among equals). */
function candidates(art) {
  if (args.vorlage) return vorlagen.filter((v) => v.name === args.vorlage || v.name.startsWith(args.vorlage))
  const last = (n) => verlauf.vorlagen.lastIndexOf(n)
  return vorlagen.filter((v) => v.art === art).map((v) => ({ v, k: last(v.name) + r() * 3 })).sort((a, b) => a.k - b.k).map((x) => x.v)
}

/** n clips for a text: the wanted motifs, Benya / friends in the picture, newer clips, none of the last videos. */
function pickClips(want, n, used, { freunde = false, zeit = 'jetzt' } = {}) {
  const recent = new Set(verlauf.clips.slice(-45))
  const scored = Object.entries(clipTags)
    .filter(([id, c]) => !c.geloescht && (!c.alt || zeit === 'frueher') && !used.has(id) && c.dur >= 1.2 && existsSync(path.join(clipJson.root, c.file)))
    .map(([id, c]) => {
      const hits = want.filter((t) => c.tags.includes(t)).length
      // rule 6: Benya (or his friends) in the picture; an empty room / landscape only when nothing else fits
      const person = c.tags.includes('benya') || c.tags.includes('freunde')
      const k = hits * 3 + (person ? 5 : -4) + (freunde && c.tags.includes('freunde') ? 2 : 0) + ((c.created ?? '') >= NEW_FROM ? 1 : 0) + (zeit === 'frueher' && c.alt ? 4 : 0) - (recent.has(id) ? 6 : 0) + r() * 2.2
      return { id, c, k, hits }
    })
    .sort((a, b) => b.k - a.k)
  const take = scored.slice(0, n)
  // Benya's face first (rule 6: Benya is in the picture from the start)
  const first = take.findIndex((x) => x.c.tags.includes('benya') && (x.c.people ?? 1) > 0)
  if (first > 0) take.unshift(...take.splice(first, 1))
  for (const x of take) used.add(x.id)
  return take.map((x) => ({ id: Number(x.id) }))
}

/** The photo tag file for this video: a seeded order, the photos of the last posts at the end. */
function fotoFile(name) {
  const recent = new Set(verlauf.fotos.slice(-30))
  const order = Object.entries(fotoTags).map(([id, p]) => ({ id, p, k: r() + (recent.has(id) ? 5 : 0) })).sort((a, b) => a.k - b.k)
  const f = path.join(out, `${name}-fotos.json`)
  writeFileSync(f, JSON.stringify({ root: FOTO_ROOT, photos: Object.fromEntries(order.map((x) => [x.id, x.p])) }))
  return f
}

/** Erik 2026-12-05 "extrem viel Variation": a text variant (vorlagen/varianten.py) not used for the longest time. */
function pickVariant(v) {
  if (!v.varianten?.length) return { v, key: null }
  verlauf.texte ??= []
  const last = (k) => verlauf.texte.lastIndexOf(k)
  const i = v.varianten.map((_, i) => ({ i, k: last(`${v.name}#${i}`) + r() * 2 })).sort((a, b) => a.k - b.k)[0].i
  const x = v.varianten[i]
  const set = (s, t) => {
    if (typeof t === 'string') return { ...s, text: t }
    const out = { ...s, text: t.text }
    if (t.sub) out.sub = { ...(typeof s.sub === 'object' ? s.sub : {}), text: t.sub }
    return out
  }
  const nv = { ...v }
  if (typeof x === 'string') nv.text = x
  else if (v.slides) nv.slides = v.slides.map((s, j) => set(s, x[j]))
  else if (v.captions) nv.captions = v.captions.map((s, j) => set(s, x[j]))
  return { v: nv, key: `${v.name}#${i}` }
}

/** True when a face (photo-normalised box, padded like render.mjs drawCover) leaves no spot in the band where text may
 *  go (render.mjs LOOK band 0.36-0.66, a block about 0.1 high): the text would land on the face. Faces far at the side
 *  do not count (the text block is up to 84 % wide). */
export const blocksText = (f) => {
  const top = f.y - f.h * 0.25
  const bottom = f.y + f.h * 1.25
  const side = f.x + f.w < 0.12 || f.x > 0.88
  return !side && top < 0.41 && bottom > 0.61
}

/** Every photo slide gets its photo here: the first "need" tag must fit (the rest only counts as a plus), photos of
 *  the last posts count against, so the same template shows other pictures every time. */
function pickPhotos(slides) {
  const recent = new Set(verlauf.fotos.slice(-30))
  const used = new Set()
  return slides.map((s) => {
    if (!s || s.photo) return s
    const need = s.need ?? []
    const past = need.includes('altes-bild') || s.zeit === 'frueher'
    const core = need.includes('altes-bild') ? ['altes-bild'] : need.includes('rolex') ? ['rolex'] : need.slice(0, 1)
    const plus = [...need, ...(s.want ?? [])].filter((t) => !core.includes(t))
    const ok = ([id, p]) => !used.has(id) && (past || !p.tags.includes('altes-bild'))
    // a close-up whose face fills the whole text band leaves no free spot: the text would sit on the face (seed 4242)
    const free = ([, p]) => !s.text || !(p.faces ?? []).some(blocksText)
    const pool = (f) => { const all = Object.entries(fotoTags).filter((e) => ok(e) && f(e)); const open = all.filter(free); return open.length ? open : all }
    let fits = pool((e) => core.every((t) => e[1].tags.includes(t)))
    if (fits.length < 2) fits = pool((e) => need.some((t) => e[1].tags.includes(t)))
    if (!fits.length) return s
    const best = fits.map(([id, p]) => ({ id, k: plus.filter((t) => p.tags.includes(t)).length * 0.8 - (recent.has(id) ? 3 : 0) + r() * 2.5 })).sort((a, b) => b.k - a.k)[0]
    used.add(best.id)
    // text mostly in the middle, sometimes higher (rule 13); never the CTA
    return { ...s, photo: best.id, ...(s.pos || s.isCta ? {} : r() < 0.25 ? { pos: 'top' } : {}) }
  })
}

function planOf(v0, name) {
  const { v, key } = pickVariant(v0)
  planOf.key = key
  const plan = { ...v, name, sound: path.join(PAKET, v.sound) }
  for (const k of ['art', 'notiz', 'want', 'n', 'freunde', 'varianten']) delete plan[k]
  if (plan.slides) {
    const all = pickPhotos([...plan.slides, ...(plan.cta ? [{ ...plan.cta, isCta: true }] : [])])
    plan.slides = all.slice(0, plan.slides.length)
    if (plan.cta) { const { isCta, ...c } = all.at(-1); plan.cta = c }
  }
  if (v.variant === 'video_bg' && r() < 0.25 && !plan.pos) plan.pos = 'top'
  if (v.variant === 'video_bg') {
    plan.clipTags = CLIPS
    const used = new Set()
    if (v.captions?.length) plan.captions = v.captions.map((c) => ({ ...Object.fromEntries(Object.entries(c).filter(([k]) => !['want', 'n'].includes(k))), clips: pickClips(c.want ?? [], c.n ?? 3, used, { zeit: c.zeit ?? v.zeit }) }))
    else plan.clips = pickClips(v.want ?? [], v.n ?? 9, used, { freunde: v.freunde, zeit: v.zeit })
  } else plan.photos = fotoFile(name)
  return plan
}

const art = pickArt()
let lastErr
for (const v of candidates(art).slice(0, 6)) {
  const name = `viral-${v.name}-${String(seed).slice(-6)}`
  const plan = planOf(v, name)
  const pf = path.join(out, `${name}.json`)
  writeFileSync(pf, JSON.stringify(plan, null, 1))
  let log
  try {
    log = execFileSync(process.execPath, [path.join(HERE, 'render.mjs'), pf, '--out', out], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 })
  } catch (e) {
    lastErr = String(e.stdout || '') + String(e.stderr || e.message)
    process.stderr.write(`${v.name}: ${lastErr.split('\n').filter(Boolean).slice(-2).join(' ')}\n`)
    continue
  }
  const file = path.join(out, `${name}.mp4`)
  if (!existsSync(file)) { lastErr = log; continue }
  const fotos = [...log.matchAll(/"photo":"([^"]+)"/g)].map((m) => m[1])
  const clips = plan.clips?.map((c) => String(c.id)) ?? plan.captions?.flatMap((c) => c.clips.map((x) => String(x.id))) ?? []
  verlauf.vorlagen = [...verlauf.vorlagen, v.name].slice(-60)
  verlauf.arts = [...verlauf.arts, v.art].slice(-30)
  verlauf.clips = [...verlauf.clips, ...clips].slice(-120)
  verlauf.fotos = [...verlauf.fotos, ...fotos].slice(-80)
  if (planOf.key) verlauf.texte = [...(verlauf.texte ?? []), planOf.key].slice(-120)
  writeFileSync(VERLAUF, JSON.stringify(verlauf))
  const text = plan.text ?? (plan.captions ?? plan.slides ?? []).map((s) => s.text).join(' / ')
  // Erik 2026-12-05: photo posts are slid in TikTok, so they go out as their single pictures (render.mjs writes <name>-01.png ...)
  const bilder = plan.slides ? readdirSync(out).filter((f) => f.startsWith(`${name}-`) && /-\d{2}\.png$/.test(f)).sort().map((f) => path.join(out, f)) : []
  console.log(JSON.stringify({ file, vorlage: v.vorlage, name: v.name, art: v.art, text, cta: plan.cta?.text ?? null, fotos, clips, bilder, sound: plan.sound }))
  process.exit(0)
}
console.error(`Kein Viral-Video möglich: ${String(lastErr ?? 'keine Vorlage').slice(-400)}`)
process.exit(1)
