import { describe, expect, it } from 'vitest'
import { dominantHues, paletteFromHues } from './palette.mjs'

const px = (pairs) => Buffer.from(pairs.flatMap(([rgb, n]) => Array.from({ length: n }, () => rgb).flat()))

describe('footage palette', () => {
  it('finds the red and the blue of a red-blue picture', () => {
    const [a, b] = dominantHues(px([[[190, 40, 45], 600], [[40, 70, 190], 400], [[128, 128, 128], 900]]))
    const hues = [a, b].sort((x, y) => x - y)
    expect(hues[0] < 20 || hues[1] > 340 || hues[0] < 20).toBe(true)
    expect(hues.some((h) => h > 200 && h < 245)).toBe(true)
  })
  it('makes a deep stage and light lines, muted accents', () => {
    const p = paletteFromHues([0, 225])
    const lum = (hex) => parseInt(hex.slice(1, 3), 16) + parseInt(hex.slice(3, 5), 16) + parseInt(hex.slice(5, 7), 16)
    expect(lum(p.bg)).toBeLessThan(80)
    expect(lum(p.ink)).toBeGreaterThan(600)
    expect(p.accent).not.toBe(p.accent2)
  })
  it('falls back to muted blue/amber without colour', () => {
    expect(dominantHues(px([[[120, 120, 120], 500]]))).toEqual([215, 25])
  })
})
