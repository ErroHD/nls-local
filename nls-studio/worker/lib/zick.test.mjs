import { describe, expect, it } from 'vitest'
import { capLookOf, capVariants, pickCapVariant, ZICK_SIZE } from './capvariants.mjs'

// Erik 2026-12-06 (storytelling TikTok ZGd4yjsnH): "einfach die / Schnauze / voll." in the middle, key word yellow
describe('zick captions', () => {
  const zick = capVariants().filter((v) => v.layout === 'zick')
  it('has its own pool of yellow key words, never a box', () => {
    expect(zick.length).toBeGreaterThanOrEqual(12)
    for (const v of zick) {
      const { look, system } = capLookOf(v)
      expect(system).toBe('stack')
      expect(look.keyInk).toMatch(/^#F[DF][CD][0-9A-F]{3}$/i)
      expect(look.keySize / look.size).toBeGreaterThan(1.7)
      expect(look.keySize / look.size).toBeLessThan(2)
      expect(look.size).toBe(ZICK_SIZE)
      expect(look.full).toBe(true)
      expect(look.clean).toBe(true)
      expect(look.keyBox).toBeUndefined()
      expect(look.y).toBeGreaterThanOrEqual(0.58)
      expect(look.y).toBeLessThanOrEqual(0.65)
    }
  })
  it('storytelling gets it often, Just cut never', () => {
    let story = 0
    let jc = 0
    for (let s = 1; s <= 300; s++) {
      if (pickCapVariant(s, [], { story: true }).layout === 'zick') story++
      if (pickCapVariant(s, [], { story: false }).layout === 'zick') jc++
    }
    expect(story).toBeGreaterThan(60)
    expect(jc).toBeLessThan(300)
  })
})
