import { describe, expect, it } from 'vitest'
import { ACCENTS, accentFor, adaptScenes, contrast, oklchHex, rgbToOklch } from './adaptcolor.mjs'

describe('adaptcolor (voice memo R3)', () => {
  it('converts colours both ways', () => {
    const [L, C, h] = rgbToOklch([46, 120, 200])
    expect(oklchHex(L, C, h)).toBe('#2e78c8')
    expect(contrast('#ffffff', '#000000')).toBeCloseTo(21, 0)
  })
  it('picks one of three tested accents from the footage, all readable (user 2026-11-15)', () => {
    const blue = Array.from({ length: 5 }, (_, i) => ({ mean: [30 + i, 80, 170] }))
    expect(accentFor(blue)).toBe(ACCENTS.ice)
    expect(accentFor([{ mean: [200, 140, 110] }, { mean: [210, 150, 120] }])).toBe(ACCENTS.gold) // warm skin / beige: no pink
    expect(accentFor([{ mean: [60, 140, 120] }, { mean: [70, 150, 125] }])).toBe(ACCENTS.sage)
    expect(accentFor([{ mean: [120, 120, 120] }, { mean: [60, 60, 61] }])).toBe(ACCENTS.gold) // grey footage: gold
    for (const a of Object.values(ACCENTS)) {
      expect(contrast(a, '#101014')).toBeGreaterThanOrEqual(4.5)
      void rgbToOklch
    }
  })
  it('darkens what sits on bright footage; captions keep their colour, red graphics stay red', () => {
    const scenes = [
      { type: 'keyPill', start: 1, end: 3, surface: 'glass', accent: '#4ADE80' },
      { type: 'titleSlam', start: 5, end: 7, accent: '#4ADE80' },
      { type: 'titleSlam', start: 9, end: 11, accent: '#E06C5E' },
      { type: 'wordCluster', caption: true, start: 1, end: 3, color: '#F2C94C' },
      { type: 'wordCluster', caption: true, start: 9, end: 10, color: '#F2C94C' },
    ]
    const sample = (t) => ({ mean: [220, 180, 120], luma: t < 8 ? 0.8 : 0.2, p90: t < 8 ? 0.9 : 0.3 })
    const r = adaptScenes(scenes, sample)
    expect(r.bright).toBe(2)
    expect(scenes[0].surface).toBe('dark')
    expect(scenes[1].scrim).toBe(true)
    expect(scenes[2].scrim).toBeUndefined()
    expect(scenes[0].accent).toBe(r.accent)
    expect(scenes[2].accent).toBe('#E06C5E')
    expect(scenes[3]).toMatchObject({ scrim: true, color: '#F2C94C' })
    expect(scenes[4].scrim).toBeUndefined()
    expect(r.caps).toBe(1)
  })
})
