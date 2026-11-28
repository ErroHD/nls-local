import { expect, test } from 'vitest'
import { speechSpans } from './voicecut.mjs'

const W = (list) => list.map(([w, s, e]) => ({ w, s, e }))

test('pauses longer than 0.3 s shrink to a short breath, words move with the audio', () => {
  const words = W([['Ich', 1.0, 1.2], ['habe', 1.25, 1.5], ['Geld', 3.0, 3.4], ['verdient.', 3.45, 4.0]])
  const r = speechSpans(words, { duration: 5 })
  expect(r.spans.length).toBe(2)
  // leading silence gone: first word starts after the 60 ms pad
  expect(r.words[0].s).toBeCloseTo(0.1, 3)
  // the 1.5 s pause is now padOut + padIn = 0.25 s
  expect(r.words[2].s - r.words[1].e).toBeCloseTo(0.25, 2)
  // word lengths unchanged
  for (let i = 0; i < words.length; i++) expect(r.words[i].e - r.words[i].s).toBeCloseTo(words[i].e - words[i].s, 3)
  expect(r.removed).toBeGreaterThan(2)
})

test('short gaps stay untouched and overlapping pads merge', () => {
  const r = speechSpans(W([['a', 0.5, 0.7], ['b', 0.9, 1.1], ['c', 1.38, 1.6]]), { duration: 2 })
  expect(r.spans.length).toBe(1)
  expect(r.words[1].s - r.words[0].e).toBeCloseTo(0.2, 3)
})

test('a word with a runaway end does not keep a long silence', () => {
  const r = speechSpans(W([['lang', 0, 4.5], ['dann', 4.6, 4.9]]), { duration: 6 })
  expect(r.duration).toBeLessThan(2.5)
})
