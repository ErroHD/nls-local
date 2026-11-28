import { describe, expect, it } from 'vitest'
import { applyLineScenes } from './lineplanner.mjs'
import { mixScenes } from './scenemix.mjs'
import { themeScene, themeVars } from './mgtheme.mjs'

const E = { title: '', items: [], center: '', stamp: '', value: 0, suffix: '', winner: 0, phrase: '' }
const choices = [
  { ...E, i: 0, comp: 'lcounter', value: 50000, suffix: '€', title: 'Letzte 30 Tage' },
  { ...E, i: 1, comp: 'lstamp', items: ['Crypto Boys', 'Dropshipping'], stamp: 'NEIN' },
  { ...E, i: 2, comp: 'lcounter', value: 30000, suffix: '€', title: 'Im Monat' },
  { ...E, i: 3, comp: 'lgears', items: ['Kunden gewinnen', 'Abschließen', 'Geld'], title: 'High-Ticket Sales' },
]
const windows = choices.map((_, i) => ({ start: 2 + i * 5, end: 5 + i * 5 }))

describe('many graphic types per video', () => {
  it('every graphic another type, the content kept, the theme colours on the designed scenes', () => {
    const palette = themeVars({ palette: 'coral', stage: 'navy', font: 'oswald', stroke: 'bold', glow: true })
    const ins = applyLineScenes(windows, choices, { palette })
    expect(ins.map((x) => x.comp)).toEqual(['lcounter', 'lstamp', 'lcounter', 'lgears'])
    const seen = new Set()
    for (let seed = 1; seed < 30; seed++) {
      const { inserts, comps } = mixScenes(ins, { seed, palette })
      expect(new Set(comps).size).toBe(comps.length)
      comps.forEach((c) => seen.add(c))
      for (const x of inserts) {
        expect(x.start).toBe(windows[inserts.indexOf(x)].start)
        if (x.comp.startsWith('n')) expect(x.vars).toMatchObject({ accent: palette.accent, bg: palette.bg })
      }
    }
    expect([...seen].filter((c) => c.startsWith('n')).length).toBeGreaterThanOrEqual(4)
  })
  it('types of the last video come last', () => {
    const ins = applyLineScenes(windows, choices, {})
    const a = mixScenes(ins, { seed: 5 }).comps
    const b = mixScenes(ins, { seed: 5, recent: a }).comps
    expect(b.filter((c, i) => c === a[i]).length).toBeLessThan(a.length)
  })
  it('the theme never renames a @font-face', () => {
    const v = themeVars({ palette: 'gold', stage: 'black', font: 'oswald', stroke: 'medium', glow: true })
    const out = themeScene('<template><style>@font-face { font-family: "NK Mont"; src: url(a.woff2) } #x{font: 900 1px "NK Mont", "Montserrat"}</style></template>', 'x', v)
    expect(out).toContain('@font-face { font-family: "NK Mont"')
    expect(out).toContain('"Oswald", "Oswald"')
  })
})
