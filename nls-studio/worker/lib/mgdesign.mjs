// Motion-graphic DESIGN variants (owner 2026-11-28, after the theme system: "die Motion Graphics sehen ja immer noch
// gleich aus" - the same dial, the same NEIN stamp, the same gears in every video). Every scene kind the planner uses
// has several designed graphics that carry the same content (the planner's numbers, items and words map into each);
// per video ONE design per kind, consistent inside the video, a different set than the customer's last videos.
// Design x theme (lib/mgtheme.mjs) multiply. Rules: local/RULES.md.
//
// The new designs (mograph/compositions/d*.html) share one kit, mograph/dkit/dkit.js, inlined by sceneSource().
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { rng } from './broll.mjs'

const MOGRAPH = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'mograph')
const KIT = path.join(MOGRAPH, 'dkit', 'dkit.js')

/**
 * The kinds: `base` is the scene the planner names (its variables are the contract every design reads), `designs`
 * the interchangeable graphics, the base first. `name` is what a person calls each design (sheet, logs).
 */
export const KINDS = {
  number: { base: 'lcounter', designs: ['lcounter', 'dnodo', 'dnslab', 'dnbars', 'dnreceipt', 'dngold'], names: ['Tacho', 'Zählwerk', 'Zahl mit Balken', 'Säulen', 'Ticket', 'Goldzahl'] },
  negation: { base: 'lstamp', designs: ['lstamp', 'dxslash', 'dxcrumble', 'dxkinetic', 'dxtoggle'], names: ['Stempel', 'Großes X', 'Zerbröseln', 'NEIN-Stapel', 'Schalter aus'] },
  steps: { base: 'lgears', designs: ['lgears', 'dstimeline', 'dscards', 'dsbiglist'], names: ['Zahnräder', 'Zeitleiste', 'Karten', 'Große Liste'] },
  growth: { base: 'lcurve', designs: ['lcurve', 'dgstairs', 'dgrocket', 'dgrace'], names: ['Kurve', 'Treppe', 'Pfeil', 'Balkenrennen'] },
  comparison: { base: 'lbars', designs: ['lbars', 'dcsplit', 'dcscale', 'dccards'], names: ['Balken', 'Geteilt', 'Waage', 'Versus-Karten'] },
  call: { base: 'kommentar', designs: ['kommentar', 'dkdm', 'dkpoint', 'dkkeys'], names: ['Kommentar', 'DM', 'Großes Wort', 'Tastatur'] },
  statement: { base: 'jkinetic', designs: ['jkinetic', 'dtblur', 'dtstack', 'dtmarker'], names: ['Kinetik', 'Geisterwort', 'Wortstapel', 'Marker'] },
}
export const KIND_NAMES = Object.keys(KINDS)
const BY_BASE = Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [v.base, k]))
const DESIGN_KIND = Object.fromEntries(Object.entries(KINDS).flatMap(([k, v]) => v.designs.map((d) => [d, k])))
export const kindOf = (comp) => BY_BASE[comp] ?? DESIGN_KIND[comp] ?? null
export const designName = (comp) => { const k = DESIGN_KIND[comp]; return k ? KINDS[k].names[KINDS[k].designs.indexOf(comp)] : comp }

/** A scene's source as the render gets it: the kit inlined where the scene asks for it. */
export function sceneSource(comp) {
  const src = readFileSync(path.join(MOGRAPH, 'compositions', `${comp}.html`), 'utf8')
  return src.includes('/*@dkit*/') ? src.replace('/*@dkit*/', () => readFileSync(KIT, 'utf8')) : src
}

/** Only designs whose scene file exists (a design still being built never reaches a video). */
export const available = (kind) => KINDS[kind].designs.filter((d) => existsSync(path.join(MOGRAPH, 'compositions', `${d}.html`)))

/** `number:dnodo,negation:lstamp,...`, stored in the history like the theme. */
export const designKey = (d) => KIND_NAMES.map((k) => `${k}:${d[k]}`).join(',')
export function parseDesign(key) {
  const out = {}
  for (const part of String(key ?? '').split(',')) {
    const [k, v] = part.split(':')
    if (KINDS[k]?.designs.includes(v)) out[k] = v
  }
  return KIND_NAMES.every((k) => out[k]) ? out : null
}

/**
 * The designs of a video, seeded by the job: per kind one design that the customer's last videos did not show (as
 * many back as the kind has designs to spare, at most 3), and never the very same set as one of the last 5.
 * `recent` = earlier design keys, oldest first.
 */
export function pickDesigns(seed, recent = []) {
  const last = recent.map(parseDesign).filter(Boolean)
  const r = rng((seed >>> 0) ^ 0x5d1e9)
  for (let attempt = 0; attempt < 12; attempt++) {
    const out = {}
    for (const k of KIND_NAMES) {
      const all = available(k)
      const back = Math.min(3, all.length - 1)
      const used = new Set(last.slice(Math.max(0, last.length - back)).map((d) => d[k]))
      const pool = all.filter((d) => !used.has(d))
      const from = pool.length ? pool : all
      out[k] = from[Math.floor(r() * from.length)]
    }
    if (!last.slice(-5).some((d) => designKey(d) === designKey(out))) return out
  }
  return Object.fromEntries(KIND_NAMES.map((k) => [k, available(k)[0]]))
}

/**
 * The inserts with every base scene swapped for the video's design of its kind (same variables). `palette` = the
 * theme's scene variables: a base scene planned without them (kommentar in a hand-written plan) gets them too, so the
 * design wears the video's theme. Returns new insert objects.
 */
export function applyDesigns(inserts, designs, palette = null) {
  if (!designs) return inserts
  return inserts.map((x) => {
    const k = BY_BASE[x.comp]
    if (!k || !designs[k] || designs[k] === x.comp) return x
    return { ...x, base: x.comp, comp: designs[k], vars: palette && !x.vars?.mgTheme ? { ...palette, ...(x.vars ?? {}) } : x.vars }
  })
}

/** How many distinct design sets exist (product over kinds of the designs that are built). */
export const designSets = () => KIND_NAMES.reduce((a, k) => a * available(k).length, 1)

/** What the planner hands each kind (from the approved video's plan): the sheet, the tests and the reel use it. */
export const EXAMPLES = {
  number: { dur: 2.8, value: 50000, suffix: '€', label: 'Letzte 30 Tage', word: '', landAt: 1.2 },
  negation: { dur: 2.8, items: [['Crypto Boys', 0.25], ['Dropshipping', 0.6]], stamp: 'NEIN', stampAt: 1.5, title: '', word: '', note: '' },
  steps: { dur: 3.2, items: [['Videos posten', 0.2], ['Gespräche führen', 0.9], ['Abschließen', 1.6]], title: 'High-Ticket Sales', label: 'Dein System' },
  growth: { dur: 3.2, points: [['Mit 18', 0.4], ['Monat 6', 1.2], ['1 Jahr', 2.0]], value: 50000, suffix: '€', word: 'in einem Monat', label: '' },
  comparison: { dur: 3, items: [['Minijob', 520], ['High-Ticket Sales', 5000]], suffix: '€', winner: 1, title: 'Pro Monat', word: '' },
  call: { dur: 3, word: 'SKILL', title: 'Kommentiere' },
  statement: { dur: 2.8, phrases: [['eine Minute für deine Zukunft', 0.02]], words: [['eine', 0.24, 0], ['Minute', 0.5, 0], ['für', 1.04, 0], ['deine', 1.22, 0], ['Zukunft', 1.38, 0]], hi: ['Zukunft'] },
}
