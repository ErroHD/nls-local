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
    expect(fixWords(W('durch', 'High-Ticket', 'Zelt.')).map((x) => x.w)).toEqual(['durch', 'High-Ticket', 'Sales.'])
    expect(fixText('High-Ticket Zelt, Kunden')).toBe('High-Ticket Sales, Kunden')
  })
  it('2026-12-02: folg, Kommentier Skill, High-Ticket Zelz, Todsbissenmodell', () => {
    expect(fixWords(W('mal', 'Skill', '-Folk', 'rein')).map((x) => x.w)).toEqual(['mal', 'Skill', 'Folg', 'rein'])
    expect(fixWords(W('Folk', 'mir,')).map((x) => x.w)).toEqual(['Folg', 'mir,'])
    expect(fixWords(W('mir', 'Kommentierskill.')).map((x) => x.w)).toEqual(['mir', 'Kommentier Skill.'])
    expect(fixWords(W('High', '-Ticket', 'Zelz', 'ist')).map((x) => x.w)).toEqual(['High', '-Ticket', 'Sales', 'ist'])
    expect(fixText('erklärt, High-Ticket Zelz ist')).toBe('erklärt, High-Ticket Sales ist')
    expect(fixWords(W('ein', 'Todsbissenmodell', 'wie')).map((x) => x.w)).toEqual(['ein', 'totes Business-Modell', 'wie'])
    expect(fixWords(W('anderen', 'Bissenmodelle,')).map((x) => x.w)).toEqual(['anderen', 'Business-Modelle,'])
  })
  it('leaves other words alone', () => {
    expect(fixWords(W('bis', 'morgen'))).toEqual(W('bis', 'morgen'))
  })
})

describe('1.7.3: small amounts said in words', () => {
  it('"paar Hundert Euro" is small money, "hunderttausend Euro" is not', async () => {
    const { smallMoney } = await import('./wordfix.mjs')
    expect(smallMoney('ersten paar Hundert Euro schon verdient gehabt')).toBe(true)
    expect(smallMoney('zweihundert Euro')).toBe(true)
    expect(smallMoney('hunderttausend Euro')).toBe(false)
  })
})
