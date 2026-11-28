import { describe, expect, it } from 'vitest'
import { applyLineScenes, planLineScenes } from './lineplanner.mjs'

const windows = [{ start: 2, end: 5 }, { start: 7, end: 10 }, { start: 12, end: 15 }, { start: 17, end: 20 }]
const sent = (t, t0) => ({ words: t.split(' ').map((w, i) => ({ w, s: t0 + i * 0.3, e: t0 + i * 0.3 + 0.25 })) })
const S = [sent('Mehr Werbung bringt nichts', 2), sent('Ich habe 10000 Euro gemacht', 7), sent('Kunden finden anrufen abschließen', 12), sent('Das ist der Schlüssel', 17)]

describe('line planner (Claude picks the scene and writes the labels)', () => {
  it('turns choices into timed scenes with the footage palette, drops none and over-limit repeats', () => {
    const ch = [
      { i: 0, comp: 'lstamp', title: '', items: ['Mehr Werbung'], center: '', stamp: 'FALSCH', value: 0, suffix: '', winner: 0, phrase: '' },
      { i: 1, comp: 'lcounter', title: 'Umsatz', items: [], center: '', stamp: '', value: 10000, suffix: '€', winner: 0, phrase: '' },
      { i: 2, comp: 'lgears', title: '', items: ['Kunden finden', 'Anrufen', 'Abschluss'], center: '', stamp: '', value: 0, suffix: '', winner: 0, phrase: '' },
      { i: 3, comp: 'none', title: '', items: [], center: '', stamp: '', value: 0, suffix: '', winner: 0, phrase: '' },
    ]
    const out = applyLineScenes(windows, ch, { palette: { bg: '#111111' }, sentences: S })
    expect(out.map((x) => x.comp)).toEqual(['lstamp', 'lcounter', 'lgears'])
    expect(out.every((x) => x.type === 'hfInsert')).toBe(true)
    expect(out[1].vars).toMatchObject({ value: 10000, suffix: '€', bg: '#111111' })
    expect(out[2].vars.items.map((x) => x[0])).toEqual(['Kunden finden', 'Anrufen', 'Abschluss'])
  })
  it('falls back (null) without a key or on an API error', async () => {
    expect(await planLineScenes({ plan: windows, sentences: S })).toBeNull()
    const client = { beta: { messages: { stream: () => ({ finalMessage: async () => { throw Object.assign(new Error('x'), { status: 500 }) } }) } } }
    expect(await planLineScenes({ plan: windows, sentences: S, client })).toBeNull()
  })
  it('reads the structured answer', async () => {
    const scenes = [{ i: 0, comp: 'jkinetic', title: '', items: [], center: '', stamp: '', value: 0, suffix: '', winner: 0, phrase: 'Mehr Werbung bringt nichts' }]
    const client = { beta: { messages: { stream: () => ({ finalMessage: async () => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify({ scenes }) }] }) }) } } }
    expect(await planLineScenes({ plan: windows, sentences: S, client })).toEqual(scenes)
  })
})
