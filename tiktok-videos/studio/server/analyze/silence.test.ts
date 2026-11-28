import { describe, expect, it } from 'vitest'
import { makeTone, tempRoot } from '../test/media'
import { detectSilence, parseSilence } from './silence'

describe('silence', () => {
  it('parses silencedetect output including a trailing open silence', () => {
    const log = [
      '[silencedetect @ 0x1] silence_start: 1.98',
      '[silencedetect @ 0x1] silence_end: 3.01 | silence_duration: 1.03',
      '[silencedetect @ 0x1] silence_start: 5.5',
    ].join('\n')
    expect(parseSilence(log, 6)).toEqual([{ start: 1.98, end: 3.01 }, { start: 5.5, end: 6 }])
  })

  it('finds the gaps in a 2-on/1-off tone', async () => {
    const dir = await tempRoot()
    const file = await makeTone(dir, 'speechy.m4a', { dur: 6, speechy: true })
    const s = await detectSilence(file, 6, { noiseDb: -35, minSilence: 0.45 })
    expect(s.length).toBe(2)
    expect(s[0].start).toBeCloseTo(2, 1)
    expect(s[0].end).toBeCloseTo(3, 1)
  })
})
