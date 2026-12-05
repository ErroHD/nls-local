import { expect, test } from 'vitest'
import { enhanceCaptions, flyInSfx } from './caption-fx.mjs'
import { LOUDER } from './sfx-levels.mjs'

// a caption every 0.8 s, key word "Startkapital" at index 1
const caps = Array.from({ length: 40 }, (_, i) => ({
  type: 'wordCluster',
  caption: true,
  start: i * 0.8,
  end: i * 0.8 + 0.78,
  key: i % 3 === 0 ? undefined : 1,
  words: [
    ['ohne', i * 0.8 + 0.05],
    ['Startkapital', i * 0.8 + 0.3],
  ],
}))

test('more flicker: strobes on strong key words, spaced by the interval', () => {
  const out = enhanceCaptions(caps, { every: 4.5 })
  const st = out.filter((c) => c.strobe)
  expect(st.length).toBeGreaterThanOrEqual(Math.floor((40 * 0.8) / 4.5) - 1)
  for (let i = 1; i < st.length; i++) expect(st[i].start - st[i - 1].start).toBeGreaterThanOrEqual(4.5)
  for (const c of st) expect(Number.isInteger(c.key)).toBe(true)
})

test('fly-in sounds: on key words, apart, never on top of another sound, quiet', () => {
  const out = enhanceCaptions(caps)
  const taken = [5.0, 12.3]
  const sfx = flyInSfx(out, taken, { gap: 1.1 })
  expect(sfx.length).toBeGreaterThan(5)
  for (let i = 1; i < sfx.length; i++) expect(sfx[i].t - sfx[i - 1].t).toBeGreaterThanOrEqual(1.1)
  for (const f of sfx) {
    for (const t of taken) expect(Math.abs(f.t - t)).toBeGreaterThanOrEqual(0.3)
    expect(f.gainDb).toBeLessThanOrEqual(2 + LOUDER) // measured level: 9 LU under the voice (14 before LOUDER)
    expect(f.file).toMatch(/\.(wav|mp3)$/i)
  }
  // strobed words are skipped (they get their swish from captionSfx)
  const strobeTimes = out.filter((c) => c.strobe).map((c) => c.words[c.key][1] - 0.13)
  for (const f of sfx) for (const t of strobeTimes) expect(Math.abs(f.t - t)).toBeGreaterThan(0.001)
})
