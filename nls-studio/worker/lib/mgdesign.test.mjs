// Motion-graphic DESIGN variants (owner 2026-11-28: "die Motion Graphics sehen ja immer noch gleich aus").
// Picker and swap as plain unit tests; then the quality gate (lib/mgcheck.mjs) in headless Chrome (lib/dpage.mjs, the
// engine HyperFrames renders with, real fonts) over every built design x every font pair of the themes, plus the scenes
// of the customer test video of 2026-11-28 with their real variables: no script error, content within 0.3 s and on every
// sampled frame after (no window of only stage colour), every text inside 10-90 % of the width and inside the frame, no
// two texts on top of each other, fully shown text >= 4.5:1, camera <= 1.04. Skipped when no headless Chrome starts.
import { describe, expect, it, beforeAll, afterAll } from 'vitest'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { EXAMPLES, KINDS, KIND_NAMES, applyDesigns, available, designKey, designSets, kindOf, parseDesign, pickDesigns, sceneSource } from './mgdesign.mjs'
import { FONT_PAIRS, themeVars } from './mgtheme.mjs'
import { checkScene } from './mgcheck.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const COMPS = path.join(HERE, '..', '..', 'mograph', 'compositions')
const DESIGNS = KIND_NAMES.flatMap((k) => available(k).filter((d) => d !== KINDS[k].base))

describe('design picker', () => {
  it('every listed design is built, uses the kit, and its kind is known', () => {
    for (const k of KIND_NAMES) {
      expect(KINDS[k].designs.length).toBeGreaterThanOrEqual(3)
      expect(KINDS[k].names.length).toBe(KINDS[k].designs.length)
      for (const d of KINDS[k].designs) {
        expect(existsSync(path.join(COMPS, `${d}.html`)), d).toBe(true)
        expect(kindOf(d)).toBe(k)
        if (d.startsWith('d')) expect(sceneSource(d)).toContain('function DK(')
      }
    }
  })

  it('one design per kind, seeded, a set unlike the last ones', () => {
    expect(pickDesigns(42)).toEqual(pickDesigns(42))
    let recent = []
    const sets = new Set()
    for (let n = 0; n < 40; n++) {
      const d = pickDesigns(1000 + n * 7919, recent)
      expect(Object.keys(d).sort()).toEqual([...KIND_NAMES].sort())
      for (const k of KIND_NAMES) {
        expect(KINDS[k].designs).toContain(d[k])
        // the kind's design differs from the last video's (and further back while the kind has designs to spare)
        const back = Math.min(3, available(k).length - 1)
        for (const r of recent.slice(-back).map(parseDesign)) expect(d[k]).not.toBe(r[k])
      }
      expect(recent.slice(-5)).not.toContain(designKey(d))
      expect(parseDesign(designKey(d))).toEqual(d)
      sets.add(designKey(d))
      recent = [...recent, designKey(d)].slice(-5)
    }
    expect(sets.size).toBeGreaterThanOrEqual(30) // repeats only further back than 5 videos
  })

  it('swaps only base scenes, keeps their variables, dresses unthemed ones in the theme', () => {
    const theme = themeVars({ palette: 'mint', stage: 'navy', font: 'oswald', stroke: 'bold', glow: true })
    const designs = Object.fromEntries(KIND_NAMES.map((k) => [k, KINDS[k].designs.at(-1)]))
    const ins = [
      { start: 1, end: 4, comp: 'lcounter', vars: { ...EXAMPLES.number, ...theme } },
      { start: 5, end: 8, comp: 'nmuenzen', vars: { value: 5 } },
      { start: 9, end: 12, comp: 'kommentar', vars: { word: 'SKILL', title: 'Kommentiere' } },
    ]
    const out = applyDesigns(ins, designs, theme)
    expect(out.map((x) => x.comp)).toEqual([designs.number, 'nmuenzen', designs.call])
    expect(out[0].vars).toEqual(ins[0].vars)
    expect(out[0].base).toBe('lcounter')
    expect(out[2].vars).toMatchObject({ word: 'SKILL', accent: theme.accent, mgTheme: theme.mgTheme })
    expect(ins[0].comp).toBe('lcounter') // inputs untouched
    expect(applyDesigns(ins, null)).toBe(ins)
  })

  it('counts the design sets honestly (product of the built designs per kind)', () => {
    expect(designSets()).toBe(KIND_NAMES.reduce((a, k) => a * available(k).length, 1))
  })
})

// ---------------------------------------------------------------- in the browser
const THEMES = Object.keys(FONT_PAIRS).map((font, i) => ({
  palette: ['gold', 'coral', 'mint', 'electric', 'rose', 'red', 'violet', 'orange'][i], // allowed pairs only (mgtheme CONSTRAINTS)
  stage: ['black', 'paper', 'navy', 'offwhite', 'warm', 'black', 'paper', 'green'][i],
  font,
  stroke: ['medium', 'bold', 'hairline'][i % 3],
  glow: i % 2 === 0,
}))
// the customer test video (job 754a1587, 2026-11-28): its scenes with the variables the worker gave them
const CUSTOMER_THEME = { palette: 'copper', stage: 'navy', font: 'montserrat', stroke: 'medium', glow: false }
const CUSTOMER = [
  ['nmuenzen', { value: 45000, suffix: '€', label: 'Letzte 30 Tage', landAt: 1.5, cam: 0, dur: 3.2 }],
  ['lcurve', { points: [['Letzte 30 Tage', 0.2], ['Insgesamt', 0.8]], value: 50000, suffix: '€', word: 'Ein Account', cam: 1, dur: 3.2 }],
  ['ntrichter', { items: [['Kunden generieren', null, 0.2], ['Weiterleiten', null, 0.54], ['Fertig', null, 0.89]], label: 'High-Ticket Sales', word: '', cam: 2, dur: 2.43 }],
  ['jkinetic', { phrases: [['das einzige was ich gemacht', 0.02]], words: [['das', 2.38, 0], ['einzige', 2.88, 0], ['was', 3.2, 0], ['ich', 3.36, 0], ['gemacht', 3.6, 0]], cam: 3, dur: 3.2 }],
  ['lstamp', { items: [['Crypto Boys', 0.2], ['Trading Boys', 0.8]], stamp: 'NEIN', stampAt: 2.2, title: 'Kurs für 1.000 €', word: '', cam: 0, dur: 3.2 }],
  ['jkinetic', { phrases: [['weil ich so viel Angst hatte', 0.02]], words: [['weil', 0.62, 0], ['ich', 0.66, 0], ['so', 0.76, 0], ['viel', 0.9, 0], ['Angst', 1, 0], ['hatte', 1.26, 0]], cam: 1, dur: 3.2 }],
  ['lcounter', { value: 500, suffix: '€', label: 'Erster Sale', word: '', landAt: 1.5, cam: 2, dur: 3.4 }],
  ['jkinetic', { phrases: [['das Ganze ist möglich', 0.02]], words: [['das', 2.82, 0], ['Ganze', 2.9, 0], ['ist', 3.1, 0], ['möglich', 3.44, 0]], cam: 3, dur: 3.4 }],
]
// the same late words in the statement designs, and the customer's plan content in every design of its kind
const LATE = { phrases: [['das Ganze ist möglich', 0.02]], words: [['das', 2.82, 0], ['Ganze', 2.9, 0], ['ist', 3.1, 0], ['möglich', 3.44, 0]], dur: 3.4 }
const CONTENT = {
  number: CUSTOMER[0][1],
  growth: CUSTOMER[1][1],
  steps: { items: [['Kunden generieren', 0.2], ['Weiterleiten', 0.54], ['Fertig', 0.89]], title: 'High-Ticket Sales', dur: 2.43 },
  negation: CUSTOMER[4][1],
  statement: LATE,
}

let L = null
describe('scenes in the browser', () => {
  beforeAll(async () => {
    try {
      L = await (await import('./dpage.mjs')).launch()
    } catch {
      L = null
    }
  }, 60_000)
  afterAll(async () => {
    await L?.close()
  })

  it('customer test 2026-11-28: no scene window of only stage colour, labels whole and inside', async (ctx) => {
    if (!L) return ctx.skip()
    const bad = []
    for (const [comp, vars] of CUSTOMER) bad.push(...(await checkScene(L, comp, vars, CUSTOMER_THEME, { dur: vars.dur, layoutAt: comp.startsWith('d') ? 'all' : 'last' })))
    for (const [kind, vars] of Object.entries(CONTENT)) for (const comp of available(kind).filter((d) => d !== KINDS[kind].base)) bad.push(...(await checkScene(L, comp, vars, CUSTOMER_THEME, { dur: vars.dur })))
    expect(bad).toEqual([])
  }, 600_000)

  for (const comp of DESIGNS) {
    it(`${comp}: every font pair (portrait) and landscape`, async (ctx) => {
      if (!L) return ctx.skip()
      const dur = EXAMPLES[kindOf(comp)].dur
      const times = [0.3, dur * 0.6, dur - 0.25]
      const jobs = [...THEMES.map((th) => [th, {}]), [THEMES[0], { W: 1920, H: 1080 }], [THEMES[1], { W: 1920, H: 1080 }]]
      const bad = []
      // one page at a time: a page in the background is not painted and its screenshot never comes
      for (const [th, o] of jobs) bad.push(...(await checkScene(L, comp, EXAMPLES[kindOf(comp)], th, { ...o, dur, times })))
      expect(bad).toEqual([])
    }, 600_000)
  }
})
