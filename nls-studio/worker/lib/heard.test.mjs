import { expect, test } from 'vitest'
import { leadSilence, retime, shiftCards } from './heard.mjs'

const heard = 'Vielleicht bin ich Bruce Wayne. Ich zeig dir das ganze mal kurz.'.split(' ').map((w, i) => ({ text: w, start: 4.5 + i * 0.3, end: 4.7 + i * 0.3 }))
const cards = {
  duration: 12,
  wordTiming: 'estimated',
  words: heard.map((w, i) => ({ text: w.text, start: i * 0.4, end: i * 0.4 + 0.3 })),
  sentences: [
    { id: 'a:0', start: 0, end: 2, text: 'Vielleicht bin ich Bruce Wayne.' },
    { id: 'a:1', start: 2, end: 5, text: 'Ich zeig dir das ganze mal kurz.' },
  ],
  events: [{ type: 'hook', start: 0, end: 2.5 }],
  sfx: [{ t: 0, file: 'x.wav' }, { t: 6, file: 'y.wav' }],
}

test('captions and sentences follow what is heard, not the estimate', () => {
  const r = retime(cards, heard)
  expect(r.wordTiming).toBe('heard')
  expect(r.words[0].start).toBe(4.5)
  expect(r.sentences[0].start).toBe(4.5)
  expect(r.sentences[1].start).toBeCloseTo(4.5 + 5 * 0.3, 5)
  expect(r.sentences[1].end).toBeCloseTo(heard.at(-1).end, 5)
  expect(r.sentences.map((s) => s.id)).toEqual(['a:0', 'a:1'])
})

test('a silent start is cut to 0.3 s before the first word and everything moves with it', () => {
  expect(leadSilence(heard)).toBe(4)
  expect(leadSilence([{ text: 'a', start: 0.4, end: 0.6 }])).toBe(0)
  const s = shiftCards(retime(cards, heard), 4.2)
  expect(s.words[0].start).toBeCloseTo(0.3, 3)
  expect(s.duration).toBeCloseTo(7.8, 3)
  expect(s.sfx.map((f) => f.file)).toEqual(['y.wav'])
  expect(s.sfx[0].t).toBeCloseTo(1.8, 3)
  expect(s.events).toEqual([])
})

test('a stretch where Studio and heard text differ does not push later words (2026-11-14: 20 s drift)', () => {
  const said = ('eins zwei drei vier fünf ' + 'heute erzähle ich euch etwas ganz anderes als geplant war hier '.repeat(3) + 'ich freue mich').split(' ')
  const h = said.map((w, i) => ({ text: w, start: i * 0.5, end: i * 0.5 + 0.4 }))
  // the Studio wrote a different middle (garbled), same start and end
  const studioText = ('eins zwei drei vier fünf ' + 'kommentiere das und das wäre das halt so in den Dreck gezogen '.repeat(3) + 'ich freue mich').split(' ')
  const c = { duration: 30, words: studioText.map((w, i) => ({ text: w, start: i * 0.3, end: i * 0.3 + 0.2 })), sentences: [{ id: 'x', start: 0, end: 30, text: studioText.join(' ') }] }
  const r = retime(c, h)
  expect(r.words.at(-1).text).toBe('mich')
  expect(r.words.at(-1).start).toBeCloseTo(h.at(-1).start, 5)
  expect(r.words.at(-3).start).toBeCloseTo(h.at(-3).start, 5)
  for (let i = 1; i < r.words.length; i++) expect(r.words[i].start).toBeGreaterThanOrEqual(r.words[i - 1].start)
})
