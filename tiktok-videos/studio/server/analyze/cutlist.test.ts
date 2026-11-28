import { describe, expect, it } from 'vitest'
import { dropRetakes, keepRanges, mergeRanges, remapInterval, speechSpan, subtractRanges, totalLength } from './cutlist'

const r = (start: number, end: number) => ({ start, end })

describe('cut lists', () => {
  it('merges overlapping and touching ranges', () => {
    expect(mergeRanges([r(3, 4), r(0, 1), r(1, 2), r(3.5, 5)])).toEqual([r(0, 2), r(3, 5)])
  })

  it('keeps speech between silences, padded and clamped', () => {
    expect(keepRanges([r(2, 3), r(5, 6)], 6)).toEqual([r(0, 2.08), r(2.92, 5.08)])
  })

  it('drops keeps shorter than minKeep', () => {
    expect(keepRanges([r(0.5, 2), r(2.1, 4)], 4, { pad: 0, minKeep: 0.25 })).toEqual([r(0, 0.5)])
  })

  it('returns nothing for an all-silent take', () => {
    expect(keepRanges([r(0, 6)], 6)).toEqual([])
  })

  it('subtracts cut ranges', () => {
    expect(subtractRanges([r(0, 5), r(6, 10)], [r(1, 2), r(4, 7)])).toEqual([r(0, 1), r(2, 4), r(7, 10)])
    expect(totalLength([r(0, 1), r(2, 4)])).toBe(3)
  })

  it('remaps a source interval onto the cut timeline', () => {
    const keeps = [r(0, 2), r(3, 5)]
    expect(remapInterval(3.5, 4.5, keeps)).toEqual(r(2.5, 3.5))
    expect(remapInterval(1.5, 3.5, keeps)).toEqual(r(1.5, 2.5))
    expect(remapInterval(2.2, 2.8, keeps)).toBeNull()
  })

  it('finds where speech starts and ends, leaving a hair of air around it', () => {
    expect(speechSpan([r(0, 0.44), r(4.9, 5.3), r(99.2, 100.86)], 100.86)).toEqual(r(0.39, 99.3))
    expect(speechSpan([r(4.9, 5.3)], 10)).toEqual(r(0, 10))
    expect(speechSpan([r(0, 10)], 10)).toEqual(r(0, 10))
  })

  it('drops the earlier of two takes that start the same', () => {
    const rows = [
      { start: 0, end: 2, text: 'Ich war früher komplett pleite' },
      { start: 2.5, end: 5, text: 'Ich war, früher… komplett pleite und allein' },
      { start: 6, end: 8, text: 'Dann hab ich angefangen' },
      { start: 40, end: 42, text: 'Dann hab ich angefangen zu arbeiten' },
      { start: 43, end: 44, text: 'Ja' },
      { start: 45, end: 46, text: 'Ja' },
    ]
    expect([...dropRetakes(rows)]).toEqual([0])
  })
})
