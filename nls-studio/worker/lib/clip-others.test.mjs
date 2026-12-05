import { describe, it, expect } from 'vitest'
import { aboutOthers, topicOf } from './topics.mjs'
import { clashes, fitScore, wantedTags } from './clip-match.mjs'
import { planBroll } from './broll.mjs'

// owner 2026-12-02: a clip of him under talk about trading/dropshipping gurus made him look like the scammer
describe('talk about other people\'s schemes', () => {
  const guru = 'die ganzen Kryptotypen, Trading-Gurus, Dropshipping-Jungs mit gemieteten Lambos'
  it('is recognised', () => {
    expect(aboutOthers(guru)).toBe(true)
    expect(aboutOthers('ich erzähle dir jetzt nichts über Dropshipping, nicht über Trading')).toBe(true)
    expect(aboutOthers('irgendwelche Leute, die dir einen Kurs verkaufen wollen')).toBe(true)
    expect(aboutOthers('ich habe 50.000 € im Monat verdient')).toBe(false)
  })
  it('gets no topic clip in Just Cut (no car under "gemietete Lambos")', () => {
    expect(topicOf(guru)).toBe(null)
    const sentences = ['Hook', 'a', 'b', 'c', 'd', guru].map((text, i) => ({ id: String(i), text }))
    const clips = [{ id: 'car', categories: ['luxus'] }, { id: 'cash', categories: ['geld'] }]
    expect(planBroll(sentences, clips, { seed: 1, sparse: true })).toEqual({})
  })
  it('storytelling: never a lifestyle or money clip, a neutral one fits best', () => {
    expect(clashes(['auto', 'nacht'], guru)).toBe(true)
    expect(clashes(['dashboard'], guru)).toBe(true)
    expect(clashes(['handy', 'nacht'], guru)).toBe(false)
    expect(clashes(['auto'], 'ich fahre mein Auto')).toBe(false)
    const want = wantedTags(guru)
    expect(fitScore(['handy', 'scrollen'], want)).toBeGreaterThan(fitScore(['auto', 'fahren', 'luxus'], want))
  })
})
