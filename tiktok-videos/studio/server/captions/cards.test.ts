import { describe, expect, it } from 'vitest'
import { buildCardEvents, cardLook, chipLabel, formatEuro, parseAmount, type CardEvent, type CardSpec } from './cards'

const s = (start: number, end: number, text: string) => ({ start, end, text })
const spec = (over: Partial<CardSpec> = {}): CardSpec => ({
  sentences: [s(0, 2, 'So bin ich rausgekommen'), s(3, 5, 'Früher war ich Azubi'), s(6, 8, 'Heute verdiene ich 5000 Euro'), s(9, 11, 'Mehr nicht')],
  total: 12,
  seed: 1,
  hook: '',
  cta: 'Kommentiere SKILL',
  ...over,
})
const ofType = <T extends CardEvent['type']>(events: CardEvent[], type: T) =>
  events.filter((e): e is Extract<CardEvent, { type: T }> => e.type === type)

describe('amounts', () => {
  it.each([
    ['Ich verdiene 5000 Euro', 5000],
    ['5.000 € im Monat', 5000],
    ['12k', 12000],
    ['10k im Monat', 10000],
    ['2,5k netto', 2500],
    ['1.500,50 €', 1501],
    ['3 tausend mehr', 3000],
    ['1,000 euro', 1000],
    ['300€.', 300],
  ])('%s → %d', (text, value) => expect(parseAmount(text)).toBe(value))

  it.each(['Mit 25 Jahren', 'Das Geld war weg', 'Kein Thema'])('%s has no amount', (text) => expect(parseAmount(text)).toBeNull())

  it('formats German style with a euro sign', () => {
    expect(formatEuro(5000)).toBe('5.000 €')
    expect(formatEuro(12000)).toBe('12.000 €')
    expect(formatEuro(1234567)).toBe('1.234.567 €')
    expect(formatEuro(500)).toBe('500 €')
  })
})

describe('chapter labels', () => {
  it.each([
    ['Früher war ich pleite', 'FRÜHER'],
    ['Damals im Büro', 'FRÜHER'],
    ['In der Ausbildung', 'FRÜHER'],
    ['Mein 9 to 5 Job', 'FRÜHER'],
    ['Heute läuft es', 'HEUTE'],
    ['Mittlerweile verdiene ich mehr', 'HEUTE'],
    ['Früher pleite, heute frei', 'FRÜHER'],
    ['Heute frei, früher pleite', 'HEUTE'],
    ['Nichts davon', null],
  ])('%s → %s', (text, label) => expect(chipLabel(text)).toBe(label))
})

describe('card events', () => {
  it('opens with the first sentence as hook card for 2.5 s, or the project hook when set', () => {
    const [hook] = ofType(buildCardEvents(spec()), 'hook')
    expect(hook).toMatchObject({ start: 0, end: 2.5, text: 'So bin ich rausgekommen' })
    expect(Math.abs(hook.offset!)).toBeLessThanOrEqual(0.05)
    expect(ofType(buildCardEvents(spec({ hook: 'Mein Weg raus' })), 'hook')[0].text).toBe('Mein Weg raus')
  })

  it('shows the amount from its sentence until the sentence ends', () => {
    expect(ofType(buildCardEvents(spec()), 'number')).toEqual([
      { type: 'number', start: 6, end: 8, value: 5000, display: '5.000 €', accent: cardLook(1).accent },
    ])
  })

  it('keeps number cards 4 s apart, clear of the hook and the end card', () => {
    // 100 starts once the hook is gone and holds at least 1 s; 200 is too close; 400 runs into the end card
    const many = spec({ sentences: [s(1, 3, '100 Euro'), s(3.5, 5, '200 Euro'), s(6.5, 8, '300 Euro'), s(10, 12, '400 Euro')], total: 12 })
    expect(ofType(buildCardEvents(many), 'number').map((e) => [e.start, e.end, e.value])).toEqual([
      [2.5, 3.5, 100],
      [6.5, 8, 300],
    ])
  })

  it('marks past and present sentences with one chip at a time', () => {
    const chips = ofType(buildCardEvents(spec({ sentences: [s(3, 4, 'Früher pleite'), s(4.2, 5, 'Damals im Büro'), s(5, 7, 'Heute frei')] })), 'chip')
    expect(chips.map((c) => [c.text, c.start, c.end])).toEqual([
      ['FRÜHER', 3, 5],
      ['HEUTE', 5, 7],
    ])
    expect(chips.every((c) => c.side === cardLook(1).chipSide)).toBe(true)
  })

  it('runs the progress bar over the whole video and ends on the call to action', () => {
    const events = buildCardEvents(spec())
    expect(ofType(events, 'progress')).toEqual([{ type: 'progress', start: 0, end: 12, accent: cardLook(1).accent }])
    expect(ofType(events, 'cta')).toEqual([{ type: 'cta', start: 9, end: 12, text: 'Kommentiere SKILL', accent: cardLook(1).accent }])
    expect(ofType(buildCardEvents(spec({ cta: 'Schreib JA' })), 'cta')[0].text).toBe('Schreib JA')
  })

  it('varies accent, hook offset and chip side by seed, the same way twice', () => {
    expect(cardLook(1).accent).not.toBe(cardLook(2).accent)
    expect(cardLook(7)).toEqual(cardLook(7))
    const looks = Array.from({ length: 20 }, (_, i) => cardLook(i))
    expect(new Set(looks.map((l) => l.chipSide)).size).toBe(2)
    expect(looks.every((l) => /^#[0-9A-F]{6}$/.test(l.accent) && Math.abs(l.hookOffset) <= 0.05)).toBe(true)
  })

  it('handles a video without speech', () => {
    const events = buildCardEvents(spec({ sentences: [], total: 4 }))
    expect(events.map((e) => e.type)).toEqual(['progress', 'cta'])
    expect(ofType(events, 'cta')[0]).toMatchObject({ start: 1, end: 4 })
  })
})
