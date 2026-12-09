import { describe, expect, it } from 'vitest'
import { outroCut, parseBlack } from './outro.mjs'

// Erik 2026-12-08: the CapCut logo at the end of the video must go
describe('app outro at the end', () => {
  it('cuts a black tail that runs to the end', () => {
    const b = parseBlack('[blackdetect] black_start:3.199674 black_end:3.866341 black_duration:0.666667')
    expect(outroCut(b, { dur: 54.167 })).toBeCloseTo(53.347, 2)
  })
  it('keeps a dark stretch before the end and our own dark graphic', () => {
    expect(outroCut([{ start: 0, end: 2.33 }], { dur: 93.5 })).toBe(null)
    expect(outroCut([{ start: 3.2, end: 3.87 }], { dur: 54.167, scenes: [{ start: 52, end: 54.1 }] })).toBe(null)
  })
})
