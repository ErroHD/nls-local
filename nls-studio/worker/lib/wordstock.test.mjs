import { expect, test } from 'vitest'
import { planWordStock, stockOverlayArgs, stockWord } from './wordstock.mjs'

const say = (text, t0 = 0.2, step = 0.35) => text.split(' ').map((w, i) => ({ text: w, start: t0 + i * step, end: t0 + i * step + 0.3 }))

test('a stock clip only for a word with a known picture, in its spoken forms', () => {
  expect(stockWord('Handys,')).toBe('handy')
  expect(stockWord('Hotels')).toBe('hotel')
  // abstract words get no stand-in picture (Kunden gave a commuter train, Zeit a cloud timelapse)
  expect(stockWord('Kunden,')).toBe(null)
  expect(stockWord('Zeit')).toBe(null)
  expect(stockWord('Unternehmens')).toBe(null)
  expect(stockWord('Grundsätzlich')).toBe(null)
  expect(stockWord('Erfahrung')).toBe(null)
})

test('stock starts on the word, not in the hook, not over a card, with air between', () => {
  const words = say('Vielleicht bin ich reich aber ich zeige dir mein Laptop und wie ich Kunden für Unternehmen finde und mit Geld umgehe jeden Tag wieder neu und so weiter')
  const kunden = words.find((w) => w.text === 'Kunden')
  const laptop = words.find((w) => w.text === 'Laptop')
  const shots = planWordStock({ words, duration: 30 })
  expect(shots[0].word).toBe('laptop')
  expect(shots[0].t0).toBeCloseTo(laptop.start - 0.03, 2)
  for (const s of shots) {
    expect(s.t0).toBeGreaterThanOrEqual(2)
    expect(s.t1 - s.t0).toBeGreaterThanOrEqual(0.9)
    expect(s.t1 - s.t0).toBeLessThanOrEqual(1.801)
  }
  for (let i = 1; i < shots.length; i++) expect(shots[i].t0 - shots[i - 1].t1).toBeGreaterThanOrEqual(2.6)
  // a card on "Kunden": no stock there
  const blocked = planWordStock({ words, duration: 30, busy: [[laptop.start - 0.2, laptop.start + 1]] })
  expect(blocked.some((s) => s.word === 'laptop')).toBe(false)
  void kunden
})

test('the clips are laid over the picture only, the sound stays', () => {
  const a = stockOverlayArgs({ base: 'b.mp4', shots: [{ file: 'c.mp4', t0: 3, t1: 4.5 }], out: 'o.mp4', width: 1920, height: 1080 })
  const f = a[a.indexOf('-filter_complex') + 1]
  expect(f).toContain("enable='between(t,3,4.5)'")
  expect(f).toContain('crop=1920:1080')
  expect(a.join(' ')).toContain('-map 0:a? ')
  expect(a.join(' ')).toContain('-c:a copy')
})
