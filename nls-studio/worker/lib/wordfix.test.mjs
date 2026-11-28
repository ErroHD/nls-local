import { describe, it, expect } from 'vitest'
import { fixText, fixWords } from './wordfix.mjs'

const W = (...ws) => ws.map((w, i) => ({ w, s: i, e: i + 0.5 }))
describe('fixWords', () => {
  it('hears Business, not BIS', () => {
    expect(fixWords(W('dieses', 'BIS-Modell,')).map((x) => x.w)).toEqual(['dieses', 'Business-Modell,'])
  })
  it('turns VU into FYP', () => {
    expect(fixWords(W('auf', 'der', 'VU', 'jetzt')).map((x) => x.w)).toEqual(['auf', 'der', 'FYP', 'jetzt'])
  })
  it('keeps "A bis Z" as one unit with its timing', () => {
    const r = fixWords(W('von', 'A', 'bis', 'Z.', 'Du'))
    expect(r.map((x) => x.w)).toEqual(['von', 'A bis Z.', 'Du'])
    expect(r[1]).toMatchObject({ s: 1, e: 3.5 })
  })
  it('fixes the Studio transcript too: totes Business-Modell, das Wort Skill', () => {
    expect(fixWords(W('kein', 'Todesbissmodell', 'wie')).map((x) => x.w)).toEqual(['kein', 'totes Business-Modell', 'wie'])
    expect(fixWords(W('das', 'Wort', 'gilt', 'like')).map((x) => x.w)).toEqual(['das', 'Wort', 'Skill', 'like'])
    expect(fixWords(W('das', 'gilt', 'für', 'alle')).map((x) => x.w)).toEqual(['das', 'gilt', 'für', 'alle'])
    expect(fixText('kommentiert das Wort gilt like das Video')).toBe('kommentiert das Wort Skill like das Video')
  })
  it('leaves other words alone', () => {
    expect(fixWords(W('bis', 'morgen'))).toEqual(W('bis', 'morgen'))
  })
})
