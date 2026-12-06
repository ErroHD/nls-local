import { afterEach, describe, expect, it } from 'vitest'
import { kindOf } from './mgdesign.mjs'
import { parseStructure } from './structure.mjs'
import { setStyleDna, styleDna } from './styledna.mjs'
import { asDesign, storyGraphics, deadModels } from './storymg.mjs'

afterEach(() => setStyleDna(null))

const TEXT = 'Vor einem Jahr hatte ich 612 Euro auf dem Konto. Kein Abschluss, kein Startkapital, keine Kontakte. Dann habe ich High-Ticket-Sales gelernt. Erst Videos, dann Gespräche, dann Abschlüsse. Heute mache ich 18.000 Euro im Monat. Das ist kein Scam, das ist ein System. Von 500 auf 8.000 Euro in sechs Monaten. Schreib mir SYSTEM in die Kommentare.'
let t = 0.1
const WORDS = TEXT.split(' ').map((w) => { const x = { w, s: Math.round(t * 100) / 100, e: Math.round((t + 0.3) * 100) / 100 }; t += 0.38; return x })
const DUR = Math.ceil(t + 0.8)
const at = (re) => WORDS.find((w) => re.test(w.w)).s
// his inserts as planInserts makes them (lib/erik.mjs)
const INSERTS = [
  { kind: 'BalanceCard', t0: 0, t1: 3.6, v0: 61, v1: 612, t_count: 0.25, t_end: 2.2, label0: 'KONTOSTAND', label1: 'HEUTE', badge: '×10', y: 0.505 },
  { kind: 'Checklist', t0: at(/^Kein$/), t1: at(/Kontakte/) + 1.6, items: [['ABSCHLUSS', at(/Abschluss/), false], ['STARTKAPITAL', at(/Startkapital/), false], ['KONTAKTE', at(/Kontakte/), false]], y: 0.3 },
  { kind: 'BigTitle', t0: at(/High-Ticket/), t1: at(/High-Ticket/) + 2, text: 'HIGH-TICKET-SALES', y: 0.46, size: 90 },
  { kind: 'WordPop', t0: at(/^Videos/), t1: at(/Abschlüsse/) + 0.9, words: [['VIDEOS', at(/^Videos/)], ['GESPRÄCHE', at(/Gespräche/)], ['ABSCHLÜSSE', at(/Abschlüsse/)]], y: 0.3 },
  { kind: 'BigTitle', t0: at(/18\.000/), t1: at(/18\.000/) + 2.4, text: '18.000 €', sub: 'IM MONAT', y: 0.48, col: [34, 197, 94] },
  { kind: 'Stamp', t0: at(/Scam/), t1: at(/Scam/) + 1.2, text: 'SCAM', y: 0.48 },
  { kind: 'BarCompare', t0: at(/^Von$/), t1: at(/Monaten/) + 1, l0: 'VORHER', v0txt: '500 €', l1: 'HEUTE', v1txt: '8.000 €', t_a: at(/^500/), t_b: at(/8\.000/), ratio: 0.06 },
  { kind: 'BigTitle', t0: at(/^SYSTEM$/), t1: Math.min(DUR - 0.15, at(/^SYSTEM$/) + 2.6), text: 'SYSTEM', sub: 'IN DIE KOMMENTARE', y: 0.46, col: [34, 197, 94] },
]
const CUES = INSERTS.map((i) => [i.t0 + 0.1, 'cut_hit_punch', -4])

describe('storytelling designed graphics', () => {
  it('his inserts map to designs of the same content, nothing made up', () => {
    expect(asDesign(INSERTS[0], WORDS)).toMatchObject({ comp: 'lcounter', vars: { value: 612, suffix: '€', label: '' } })
    expect(asDesign(INSERTS[1], WORDS).comp).toBe('lstamp')
    expect(asDesign(INSERTS[3], WORDS).vars.items.map((x) => x[0])).toEqual(['VIDEOS', 'GESPRÄCHE', 'ABSCHLÜSSE'])
    expect(asDesign(INSERTS[6], WORDS).vars.items.map((x) => x[1])).toEqual([500, 8000])
    expect(asDesign(INSERTS[7], WORDS)).toMatchObject({ comp: 'kommentar', vars: { word: 'SYSTEM' } })
    expect(asDesign({ kind: 'SpinClock', t0: 1, t1: 2 }, WORDS)).toBe(null)
  })

  it('a share of his moments becomes designed graphics, every one another design, his converted inserts and sounds go', () => {
    for (let seed = 1; seed < 25; seed++) {
      const g = storyGraphics({ inserts: INSERTS, cues: CUES, hideCaps: [], words: WORDS, dur: DUR, seed, history: {} })
      expect(g.hf.length).toBeGreaterThanOrEqual(2)
      const comps = g.hf.map((x) => x.comp)
      expect(new Set(comps).size).toBe(comps.length)
      for (const h of g.hf) {
        expect(kindOf(h.comp) ?? h.comp).toBeTruthy()
        expect(h.end - h.start).toBeGreaterThanOrEqual(1.4)
        expect(h.vars.mgTheme).toBe(g.names.theme)
        // nothing of his stands under ours, none of his sounds plays in our windows
        expect(g.inserts.some((x) => x.t0 < h.end && x.t1 > h.start)).toBe(false)
        expect(g.cues.some((c) => c[0] >= h.start - 0.1 && c[0] <= h.end)).toBe(false)
      }
      const s = parseStructure(g.names.structure)
      if (s.hook !== 'erik') expect(g.hf[0].start).toBeLessThanOrEqual(3)
      for (let i = 1; i < g.hf.length; i++) expect(g.hf[i].start).toBeGreaterThanOrEqual(g.hf[i - 1].end + 0.29)
    }
  })

  it('consecutive videos never repeat the build, the theme or the design set', () => {
    for (const dna of [null, styleDna('9f'.repeat(16))]) {
      setStyleDna(dna)
      const h = {}
      let prev = null
      for (let v = 0; v < 12; v++) {
        const g = storyGraphics({ inserts: INSERTS, cues: CUES, hideCaps: [], words: WORDS, dur: DUR, seed: 4242 + v * 7919, history: h })
        if (prev) {
          expect(g.names.structure).not.toBe(prev.structure)
          expect(g.names.theme).not.toBe(prev.theme)
          expect(g.names.design).not.toBe(prev.design)
          expect(g.hf.map((x) => x.comp).join()).not.toBe(prev.comps)
        }
        prev = { ...g.names, comps: g.hf.map((x) => x.comp).join() }
        const push = (k, x) => (h[k] = [...(h[k] ?? []), x].slice(-5))
        push('structures', g.names.structure)
        push('storyThemes', g.names.theme)
        push('storyDesigns', g.names.design)
      }
    }
  })
})

describe('joinHighTicket', () => {
  it('keeps High-Ticket Sales together', async () => {
    const { joinHighTicket } = await import('./storymg.mjs')
    const w = (x, s) => ({ w: x, s, e: s + 0.2 })
    expect(joinHighTicket([w('auf', 0), w('High-Ticket', 0.3), w('Sales,', 0.6), w('es', 0.9)]).map((x) => x.w)).toEqual(['auf', 'High-Ticket Sales,', 'es'])
    expect(joinHighTicket([w('High', 0), w('-Ticket', 0.2), w('Sales', 0.4)]).map((x) => x.w)).toEqual(['High-Ticket Sales'])
    expect(joinHighTicket([w('Sales', 0)]).map((x) => x.w)).toEqual(['Sales'])
  })
})

describe('deadModels (owner 2026-12-05: Dropshipping, Crypto ... struck through)', () => {
  const W = (txt, t0) => txt.split(' ').map((w, i) => ({ w, s: t0 + i * 0.3, e: t0 + i * 0.3 + 0.25 }))
  const words = [...W('Es ist kein Dropshipping, kein Crypto, kein Scam, sondern High-Ticket Sales.', 62.6), ...W('Ich weiß, diese ganzen Züge mit Crypto, Dropshipping etc. hast du verpasst.', 85.2)]
  it('finds both moments with the names in order', () => {
    const d = deadModels(words, 99.8)
    expect(d).toHaveLength(2)
    expect(d[0].items.map((x) => x[0])).toEqual(['Dropshipping', 'Crypto'])
    expect(d[0].missed).toBe(false)
    expect(d[1].items.map((x) => x[0])).toEqual(['Crypto', 'Dropshipping'])
    expect(d[1].missed).toBe(true)
    for (const x of d) expect(x.end - x.start).toBeLessThanOrEqual(3.2)
  })
  it('storyGraphics shows them as a striking negation design that stays out of the camera mix', () => {
    const g = storyGraphics({ inserts: [], words, dur: 99.8, seed: 7 })
    const dead = g.hf.filter((h) => h.dead)
    expect(dead).toHaveLength(2)
    for (const h of dead) {
      expect(['lstamp', 'dxkinetic', 'dxtoggle']).toContain(h.comp)
      expect(h.fixedComp).toBe(true)
    }
    expect(dead[1].vars.stamp).toBe('VERPASST')
  })
})
