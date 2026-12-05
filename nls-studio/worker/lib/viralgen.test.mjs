import { describe, expect, it } from 'vitest'
import { FAMILIES, FAMILY_NAMES, genStory, NEW_FAMILIES, OWN_FAMILIES, REFERENCE_FAMILIES, variety } from './viralgen.mjs'
import { pickStory, STORIES } from './viral.mjs'

describe('generated viral stories (owner 2026-12-03: before/after on the drop, many variations)', () => {
  it('every family gives a drop story with old clips before and a text that fits the safe zone', () => {
    for (const f of FAMILY_NAMES) {
      const s = genStory(7, {}, { family: f })
      // the 2026-12-04 one-liners run the whole video (cut stories): one short line, upper third, never a call to action
      if (s.mode === 'cuts') {
        expect(f.startsWith('neu-')).toBe(true)
        expect(s.texts[0].length).toBeLessThan(80)
        expect(s.y[0]).toBeGreaterThanOrEqual(0.15)
        expect(s.texts[0]).not.toMatch(/link|bio|kommentier|folg/i)
        continue
      }
      expect(s.mode).toBe('drop')
      expect(s.family).toBe(f)
      expect(s.id.startsWith(`gen:${f}:`)).toBe(true)
      expect(s.texts.before.length).toBeGreaterThan(0)
      expect(s.clips[0]).toBeGreaterThanOrEqual(2)
      for (const y of s.y) expect(y).toBeGreaterThanOrEqual(0.15)
      expect(`${s.texts.before.join(' ')} ${s.texts.after}`).not.toMatch(/link|bio|kommentier|folg/i) // never a call to action
    }
    expect([...REFERENCE_FAMILIES, ...OWN_FAMILIES, ...NEW_FAMILIES].sort()).toEqual([...FAMILY_NAMES].sort())
  })
  it('hundreds of different texts in all', () => {
    expect(FAMILY_NAMES.reduce((n, f) => n + variety(f, 2000), 0)).toBeGreaterThan(1000)
  })
  it('the family changes from one video to the next', () => {
    let h = { stories: [] }
    for (let i = 0; i < 30; i++) {
      const s = genStory(1000 + i * 31, h)
      const last = h.stories.slice(-2).map((x) => x.split(':')[1])
      expect(last).not.toContain(s.family)
      h = { stories: [...h.stories, s.id] }
    }
  })
  it('pickStory gives mostly generated drop stories, the bank still shows up', () => {
    let gen = 0
    for (let i = 1; i <= 200; i++) if (pickStory(i * 7919, {}).id.startsWith('gen:')) gen++
    expect(gen).toBeGreaterThan(110)
    expect(gen).toBeLessThan(180)
    expect(STORIES.length).toBeGreaterThan(10)
    expect(Object.keys(FAMILIES).length).toBe(13)
  })
})

it('short old clips may open a drop story, never the part after the drop (owner 2026-12-03)', async () => {
  const { pickClips, enough } = await import('./viral.mjs')
  const scenes = {}
  const items = []
  for (let i = 0; i < 3; i++) { items.push({ id: `old${i}`, kind: 'video' }); scenes[`old${i}`] = { tags: ['vergangenheit', 'jung'] } }
  for (let i = 0; i < 8; i++) { items.push({ id: `new${i}`, kind: 'video' }); scenes[`new${i}`] = { tags: ['dubai', 'auto'] } }
  items.push({ id: 'newShort', kind: 'video' }); scenes.newShort = { tags: ['dubai'] }
  const short = { old0: true, old1: true, old2: true, newShort: true }
  const story = { id: 'gen:frueher:x', mode: 'drop', clips: [4, 6] }
  const c = pickClips(items, story, 3, { exclude: short, excludeOld: {}, scenes, fresh: new Set() })
  expect(c.before.map((x) => x.id).sort()).toEqual(['old0', 'old1', 'old2'])
  expect(c.after.some((x) => x.id === 'newShort' || x.id.startsWith('old'))).toBe(false)
  expect(enough(story, c, null)).toBe(true)
  // without the shorter limit the old snippets stay out
  expect(pickClips(items, story, 3, { exclude: short, scenes, fresh: new Set() }).before.length).toBe(0)
})

describe('owner 2026-12-05: text fits the picture, placed in the middle or upper third, smaller', () => {
  it('one-liners carry their own clip theme and vary their height', async () => {
    const { genStory } = await import('./viralgen.mjs')
    const ys = new Set()
    for (let i = 0; i < 200; i++) {
      const s = genStory(i * 7919 + 3, {}, { family: 'neu-spruch' })
      expect(s.size[0]).toBeLessThanOrEqual(36)
      expect(s.tags.length).toBeGreaterThan(3)
      if (/Urlaub|Pool-Office|WLAN/.test(s.texts[0])) expect(s.tags.some((t) => ['meer', 'pool', 'terrasse', 'strand'].includes(t))).toBe(true)
      if (/Zahlung|Konto|Provision|Fünf Stellen/.test(s.texts[0])) expect(s.tags[0]).toBe('fuenfstellig')
      ys.add(s.y[0] >= 0.45 ? 'mid' : 'top')
    }
    expect([...ys].sort()).toEqual(['mid', 'top'])
  })
})
