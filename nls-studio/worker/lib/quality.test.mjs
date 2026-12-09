import { describe, expect, it } from 'vitest'
import { CAP_BYTES, capBytes, highQuality } from './media.mjs'

// Erik 2026-12-08: "Die Qualität ist sehr oft schlecht ... in wirklich guter Qualität": no 20 MB cap on his own Mac
describe('delivery quality', () => {
  it('NLS Local keeps high quality, the cloud keeps its cap', () => {
    expect(highQuality({ NLS_LOCAL: '1' })).toBe(true)
    expect(highQuality({ NLS_LOCAL: '1', NLS_QUALITY: 'small' })).toBe(false)
    expect(highQuality({})).toBe(false)
    expect(capBytes(60, { NLS_LOCAL: '1' })).toBeGreaterThan(100 * 1024 * 1024)
    expect(capBytes(60, {})).toBe(CAP_BYTES)
  })
})
