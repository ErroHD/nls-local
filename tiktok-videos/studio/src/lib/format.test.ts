import { describe, expect, it } from 'vitest'
import { formatBytes, formatClock, formatEta, formatPercent, formatSeconds } from './format'

describe('format', () => {
  it('formats sizes in German, in the binary units Google Drive shows', () => {
    expect(formatBytes(1_503_238_554)).toBe('1,4 GB')
    expect(formatBytes(52_008_595)).toBe('49,6 MB')
    expect(formatBytes(540_672)).toBe('528 KB')
    expect(formatBytes(0)).toBe('0 KB')
    expect(formatBytes(null)).toBe('–')
  })

  it('formats clocks, ETAs, percents and seconds', () => {
    expect(formatClock(63.4)).toBe('1:03')
    expect(formatEta(125)).toBe('2 min 05 s')
    expect(formatEta(42)).toBe('42 s')
    expect(formatEta(null)).toBe('–')
    expect(formatPercent(12.5)).toBe('12,5 %')
    expect(formatSeconds(0.45)).toBe('0,45 s')
    expect(formatSeconds(2.5)).toBe('2,5 s')
  })
})
