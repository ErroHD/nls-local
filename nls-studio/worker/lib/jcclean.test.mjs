import { describe, expect, it } from 'vitest'
import { cleanGraphics } from './structure.mjs'
import { JC_CAP_STYLES, LUX_STYLES, jcCapRotation, jcCapStyle, josephCaptions, luxInk } from './refedit.mjs'

const g = (start, comp, extra = {}) => ({ type: 'hfInsert', comp, start, end: start + 2.6, ...extra })

describe('clean Just Cut (Erik 2026-12-07)', () => {
  it('keeps only a few graphics, far apart, the first and the strongest', () => {
    const ins = [g(1.5, 'jkinetic'), g(9, 'dtmarker'), g(13, 'lcounter'), g(18, 'lstamp'), g(24, 'dtblur'), g(30, 'lgears'), g(36, 'lbars'), g(44, 'dtstack'), g(52, 'jkinetic'), g(60, 'dnodo'), g(70, 'kommentar', { role: 'end' })]
    const out = cleanGraphics(ins, { dur: 78 })
    expect(out.length).toBeLessThanOrEqual(8)
    expect(out.length).toBeGreaterThanOrEqual(3)
    expect(out[0].start).toBe(1.5)
    for (let i = 1; i < out.length; i++) expect(out[i].start - out[i - 1].start).toBeGreaterThanOrEqual(6)
    expect(out.some((x) => x.comp === 'kommentar')).toBe(true)
    expect(out.filter((x) => /^dt|jkinetic/.test(x.comp)).length).toBeLessThanOrEqual(1)
  })
  it('a short video keeps at least two', () => {
    expect(cleanGraphics([g(1, 'lcounter'), g(14, 'lstamp'), g(20, 'dtmarker')], { dur: 25 }).length).toBe(2)
  })
})

describe('luxury captions', () => {
  it('many looks, none with glow, the old looks only when switched back', () => {
    expect(Object.keys(LUX_STYLES).length).toBeGreaterThan(300)
    expect(Object.values(LUX_STYLES).every((s) => !s.glow)).toBe(true)
    expect(jcCapRotation({ JC_CAP_LOOK: 'lux' }).every((k) => k.startsWith('lux-'))).toBe(true)
    expect(jcCapRotation({ JC_CAP_LOOK: 'lux', JC_CAP_LUX: 'off' })).toEqual(Object.keys(JC_CAP_STYLES))
  })
  it('match tones the accent towards ivory, the others are fixed', () => {
    expect(luxInk('gold', '#FF0000')).toBe('#D8B46A')
    const m = luxInk('match', '#FF9A3D')
    expect(m).toMatch(/^#[0-9A-F]{6}$/)
    expect(parseInt(m.slice(5, 7), 16)).toBeGreaterThan(0x3d)
  })
  it('a luxury caption: calm line in its face, key word in the accent face, barely bigger', () => {
    const name = 'lux-imbue5-w-play-champ-s'
    expect(jcCapStyle(name)).toBeTruthy()
    const sents = [{ s: 0, e: 2, text: 'Ich verdiene heute richtig Geld', words: [{ w: 'Ich', s: 0, e: 0.2 }, { w: 'verdiene', s: 0.25, e: 0.6 }, { w: 'heute', s: 0.65, e: 0.9 }] }]
    const caps = josephCaptions(sents, { landscape: false, dur: 5, style: name, accent: '#FF9A3D' })
    const ws = caps[0].words.map((w) => w[2])
    const key = ws.find((o) => o.face === 'play')
    expect(key.glow).toBe(false)
    expect(key.ink).toBe('#E9D9B6')
    expect(ws.filter((o) => o !== key).every((o) => o.face === 'imbue' && !o.glow)).toBe(true)
    expect(key.size / ws.find((o) => o !== key).size).toBeLessThan(1.3)
  })
})

describe('split words', async () => {
  const { joinSplitWords } = await import('./refedit.mjs')
  it('joins numbers and compounds the transcript split', () => {
    const ws = ['über', '30', '.000', 'Euro,', '1', '-stellig,', '30', '-60', 'Minuten,', 'AI', '-Zug', '-', 'fertig'].map((w, i) => ({ w, s: i, e: i + 0.5 }))
    expect(joinSplitWords(ws).map((x) => x.w)).toEqual(['über', '30.000', 'Euro,', '1-stellig,', '30-60', 'Minuten,', 'AI-Zug', '-', 'fertig'])
  })
})
