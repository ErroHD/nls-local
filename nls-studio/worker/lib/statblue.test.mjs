import { describe, expect, it } from 'vitest'
import { planHooks } from './hookfx.mjs'

// Erik 2026-12-06 (TikTok ZGd4yRpva): "ZEIT / 10 Stunden" on a light card, a punchline typed on a blue screen
const mk = (txt, s0) => {
  const w = txt.split(' ')
  return { s: s0, e: s0 + w.length * 0.3, text: txt, words: w.map((x, i) => ({ w: x, s: s0 + i * 0.3, e: s0 + i * 0.3 + 0.28 })) }
}
describe('statCard and blueType', () => {
  it('a number with a unit gets the light card, an amount of money does not', () => {
    const r = planHooks({ sentences: [mk('Ich habe damals 10 Stunden am Tag gearbeitet.', 1), mk('Ich habe 5000 Euro verdient.', 8)], dur: 14, seed: 5 })
    const st = r.scenes.filter((x) => x.type === 'statCard')
    expect(st).toHaveLength(1)
    expect(st[0]).toMatchObject({ n: 10, unit: 'Stunden', kicker: 'Zeit' })
    expect(st[0].start).toBeGreaterThanOrEqual(1.6) // never before the number is said
  })
  it('number words and dative units read right', () => {
    const r = planHooks({ sentences: [mk('Das hat mich drei Monaten gekostet, ehrlich.', 1)], dur: 8, seed: 2 })
    expect(r.scenes.find((x) => x.type === 'statCard')).toMatchObject({ n: 3, unit: 'Monate' })
  })
  it('a punchline types in on blue, at most once per video, its words timed from the scene', () => {
    const r = planHooks({ sentences: [mk('Ihr werdet nicht von heute auf morgen reich.', 1), mk('Und niemand wird dir das schenken, Bruder.', 8), mk('Die Wahrheit ist das geht nicht von heute auf morgen Freunde.', 15)], dur: 24, seed: 3 })
    const bt = r.scenes.filter((x) => x.type === 'blueType')
    expect(bt).toHaveLength(1)
    expect(bt[0].words.at(-1)[0]).toBe('reich.')
    expect(bt[0].words[0][1]).toBeGreaterThanOrEqual(0)
  })
})
