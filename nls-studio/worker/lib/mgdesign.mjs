// Motion-graphic DESIGN variants (owner 2026-11-28, after the theme system: "die Motion Graphics sehen ja immer noch
// gleich aus" - the same dial, the same NEIN stamp, the same gears in every video). Every scene kind the planner uses
// has several designed graphics that carry the same content (the planner's numbers, items and words map into each);
// per video ONE design per kind, consistent inside the video, a different set than the customer's last videos.
// Design x theme (lib/mgtheme.mjs) multiply. Rules: local/RULES.md.
//
// The new designs (mograph/compositions/d*.html) share one kit, mograph/dkit/dkit.js, inlined by sceneSource().
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { rng } from './broll.mjs'
import { pickWeighted, rankWeighted } from './styledna.mjs'

const MOGRAPH = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'mograph')
const KIT = path.join(MOGRAPH, 'dkit', 'dkit.js')
// the motion-graphics library runtime (lib/mglib.mjs), inlined after the kit where a scene says /*@mglib*/
const LIB_RUNTIME = path.join(MOGRAPH, 'library', 'runtime.js')
// the camera-sequence templates rebuilt from the owner's references (mograph/library/templates.js)
const TPL_RUNTIME = path.join(MOGRAPH, 'library', 'templates.js')
// the camera rig (owner 2026-12-01: camera moves through a 3D world instead of card variants)
const CAM_RUNTIME = path.join(MOGRAPH, 'library', 'camrig.js')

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
  statement: { base: 'jkinetic', designs: ['jkinetic', 'dtblur', 'dtstack', 'dtmarker'], names: ['Kinetik', 'Leuchtzeile', 'Wortstapel', 'Marker'] },
}
export const KIND_NAMES = Object.keys(KINDS)
const BY_BASE = Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [v.base, k]))
const DESIGN_KIND = Object.fromEntries(Object.entries(KINDS).flatMap(([k, v]) => v.designs.map((d) => [d, k])))

/**
 * Designs the customer's Claude invented (Variation rule, template CLAUDE.md): a scene file
 * `mograph/compositions/eigene-<kind>-<name>.html` with the kind's variables is registered by its name alone; the
 * rotation picks it like the shipped ones. Read once per process (refreshEigene() after adding one).
 */
const EIGENE = new RegExp(`^eigene-(${KIND_NAMES.join('|')})-[a-z0-9][a-z0-9-]*$`)
let eigeneCache = null
let eigeneAt = 0
export function eigeneDesigns() {
  // read again after a minute: a design added while the worker runs reaches the next video
  if (eigeneCache && Date.now() - eigeneAt < 60_000) return eigeneCache
  const dir = path.join(MOGRAPH, 'compositions')
  const names = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5)).filter((n) => EIGENE.test(n)).sort() : []
  eigeneCache = Object.fromEntries(KIND_NAMES.map((k) => [k, names.filter((n) => n.startsWith(`eigene-${k}-`))]))
  eigeneAt = Date.now()
  return eigeneCache
}
export const refreshEigene = () => (eigeneCache = null)
const eigeneKind = (comp) => EIGENE.exec(String(comp))?.[1] ?? null

export const kindOf = (comp) => BY_BASE[comp] ?? DESIGN_KIND[comp] ?? eigeneKind(comp)
export const designName = (comp) => {
  const k = DESIGN_KIND[comp]
  if (k) return KINDS[k].names[KINDS[k].designs.indexOf(comp)]
  const e = eigeneKind(comp)
  return e ? `eigen: ${String(comp).slice(`eigene-${e}-`.length)}` : comp
}

/** A scene's source as the render gets it: the kit inlined where the scene asks for it. */
export function sceneSource(comp) {
  const src = readFileSync(path.join(MOGRAPH, 'compositions', `${comp}.html`), 'utf8')
  const withKit = src.includes('/*@dkit*/') ? src.replace('/*@dkit*/', () => readFileSync(KIT, 'utf8')) : src
  const withLib = withKit.includes('/*@mglib*/') ? withKit.replace('/*@mglib*/', () => readFileSync(LIB_RUNTIME, 'utf8')) : withKit
  const withTpl = withLib.includes('/*@mgtpl*/') ? withLib.replace('/*@mgtpl*/', () => readFileSync(TPL_RUNTIME, 'utf8')) : withLib
  return withTpl.includes('/*@mgcam*/') ? withTpl.replace('/*@mgcam*/', () => readFileSync(CAM_RUNTIME, 'utf8')) : withTpl
}

/** Only designs whose scene file exists (a design still being built never reaches a video), plus the customer's own. */
const builtCache = { at: 0, map: null }
const built = (kind) => {
  // the shipped scene files, looked up once a minute (the pickers ask for every video and every kind)
  if (!builtCache.map || Date.now() - builtCache.at > 60_000) {
    builtCache.map = Object.fromEntries(KIND_NAMES.map((k) => [k, KINDS[k].designs.filter((d) => existsSync(path.join(MOGRAPH, 'compositions', `${d}.html`)))]))
    builtCache.at = Date.now()
  }
  return builtCache.map[kind]
}
export const available = (kind) => [...built(kind), ...(eigeneDesigns()[kind] ?? [])]

/** `number:dnodo,negation:lstamp,...`, stored in the history like the theme. */
export const designKey = (d) => KIND_NAMES.map((k) => `${k}:${d[k]}`).join(',')
export function parseDesign(key) {
  const out = {}
  for (const part of String(key ?? '').split(',')) {
    const [k, v] = part.split(':')
    if (KINDS[k] && (KINDS[k].designs.includes(v) || eigeneKind(v) === k)) out[k] = v
  }
  return KIND_NAMES.every((k) => out[k]) ? out : null
}

/** Per kind: the designs the customer's last videos showed (as many back as the kind has to spare, at most 3). */
function recentlyUsed(last, k, all) {
  const back = Math.min(3, all.length - 1)
  return new Set(last.slice(Math.max(0, last.length - back)).map((d) => d[k]))
}

/**
 * The designs of a video, seeded by the job: per kind one design that the customer's last videos did not show (as
 * many back as the kind has designs to spare, at most 3), and never the very same set as one of the last 5. The
 * install's style DNA leans the choice (lib/styledna.mjs). `recent` = earlier design keys, oldest first.
 */
export function pickDesigns(seed, recent = []) {
  const last = recent.map(parseDesign).filter(Boolean)
  const r = rng((seed >>> 0) ^ 0x5d1e9)
  for (let attempt = 0; attempt < 12; attempt++) {
    const out = {}
    for (const k of KIND_NAMES) {
      const all = available(k)
      const used = recentlyUsed(last, k, all)
      const pool = all.filter((d) => !used.has(d))
      const from = pool.length ? pool : all
      out[k] = pickWeighted(from, r, `design:${k}`)
    }
    if (!last.slice(-5).some((d) => designKey(d) === designKey(out))) return out
  }
  return Object.fromEntries(KIND_NAMES.map((k) => [k, available(k)[0]]))
}

/**
 * Every design of each kind in the order a video uses them (owner 2026-11-29: "jedes Video wirklich verschiedene Motion
 * Graphics", every graphic of a video another design): the video's own design first, then the ones the customer's last
 * videos did not show, then the rest, each part ordered by the DNA with a seeded jitter.
 */
export function rankDesigns(seed, designs, recent = []) {
  const last = recent.map(parseDesign).filter(Boolean)
  const r = rng((seed >>> 0) ^ 0x7a11)
  const out = {}
  for (const k of KIND_NAMES) {
    const all = available(k)
    const used = recentlyUsed(last, k, all)
    const first = designs?.[k] && all.includes(designs[k]) ? [designs[k]] : []
    const rest = all.filter((d) => !first.includes(d))
    out[k] = [...first, ...rankWeighted(rest.filter((d) => !used.has(d)), r, `design:${k}`), ...rankWeighted(rest.filter((d) => used.has(d)), r, `design:${k}`)]
  }
  return out
}

/**
 * The inserts with every base scene swapped for a design of its kind (same variables). `palette` = the theme's scene
 * variables: a base scene planned without them (kommentar in a hand-written plan) gets them too, so the design wears the
 * video's theme. With `ranked` (rankDesigns) the n-th graphic of a kind takes the n-th design, so no design repeats in a
 * video while the kind has designs left; a design the plan names (`x.design`, the customer's Claude) wins when it is one of
 * that kind. Returns new insert objects.
 */
export function applyDesigns(inserts, designs, palette = null, ranked = null) {
  if (!designs) return inserts
  const turn = {}
  const taken = new Set()
  return inserts.map((x) => {
    const k = BY_BASE[x.comp]
    if (!k || !designs[k]) return x
    const own = x.design && kindOf(x.design) === k && available(k).includes(x.design) ? x.design : null
    let d = own
    if (!d && ranked?.[k]?.length) {
      // the next design of the kind not shown in this video yet (a kind with fewer designs than graphics starts over)
      const list = ranked[k]
      d = list.find((c) => !taken.has(c)) ?? list[(turn[k] = (turn[k] ?? -1) + 1) % list.length]
    }
    d ??= designs[k]
    taken.add(d)
    if (d === x.comp) return x
    return { ...x, base: x.comp, comp: d, vars: palette && !x.vars?.mgTheme ? { ...palette, ...(x.vars ?? {}) } : x.vars }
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
