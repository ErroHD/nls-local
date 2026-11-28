import { describe, expect, test } from 'vitest'
import { pickStorytelling } from './select.mjs'

const counts = { mine: new Map(), all: new Map() }
const audios = [{ id: 'a1', kind: 'audio' }]
const anonym = [
  ...Array.from({ length: 60 }, (_, i) => ({ id: `c${i}`, kind: 'video', oldLife: false })),
  ...Array.from({ length: 6 }, (_, i) => ({ id: `o${i}`, kind: 'video', oldLife: true })),
]

describe('pickStorytelling', () => {
  test('a long voiceover gets a big pool (16-20 clips) so clips repeat less', () => {
    for (let s = 0; s < 20; s++) {
      const r = pickStorytelling(audios, anonym, counts, () => (s % 10) / 10)
      expect(r.poolIds.length).toBeGreaterThanOrEqual(16)
      expect(r.poolIds.length).toBeLessThanOrEqual(20)
    }
  })
  test('up to three old-life clips join the pool', () => {
    const r = pickStorytelling(audios, anonym, counts, () => 0.5)
    expect(r.poolIds.filter((id) => id.startsWith('o')).length).toBe(3)
  })
  test('few clips: uses what is there', () => {
    const r = pickStorytelling(audios, anonym.slice(0, 5), counts, () => 0.5)
    expect(r.poolIds.length).toBe(5)
  })
})
