import { expect, test } from 'vitest'
import { CAP_ANIMS, CUT_FX, cutFxOptions, designInserts, ERIK_DESIGNS, pickFresh, toolTheme } from './variety.mjs'

test('no video effects: every cut is a hard cut (owner 2026-11-30)', () => expect(CUT_FX).toEqual(['hart']))
test('ten videos in a row: never the entrance, design or effect of the last two', () => {
  for (const [names, keep] of [[Object.keys(CAP_ANIMS), 2], [Object.keys(ERIK_DESIGNS), 2]]) {
    const seen = []
    for (let i = 0; i < 10; i++) seen.push(pickFresh(names, seen, 17 + i * 7919, keep))
    for (let i = 1; i < seen.length; i++) expect(seen.slice(Math.max(0, i - 2), i)).not.toContain(seen[i])
    expect(new Set(seen).size).toBeGreaterThan(3)
  }
  expect(Object.keys(CAP_ANIMS).length).toBe(8)
})

test("Erik's green and red become the design's colours; the tool gets no planner fields", () => {
  const d = ERIK_DESIGNS.gold
  const out = designInserts([{ kind: 'BigTitle', col: [34, 197, 94] }, { kind: 'Stamp', col: [239, 68, 68] }, { kind: 'BigTitle' }], d)
  expect(out[0].col).toEqual(d.accent)
  expect(out[1].col).toEqual(d.alert)
  expect(out[2].col).toEqual(d.accent)
  expect(toolTheme(d)).not.toHaveProperty('title')
  expect(toolTheme(d).faces).toEqual({ mont: 'anton' })
})

test('each cut effect sets different engine options', () => {
  const cuts = [0, 2, 4, 6, 8, 10, 12]
  expect(cutFxOptions('hart', cuts)).toMatchObject({ pushScale: 0, whipStyle: 'none' })
  expect(cutFxOptions('whip', cuts).whipStyle).toBe('whip')
  expect(cutFxOptions('zoom', cuts).whipStyle).toBe('zoom')
  expect(cutFxOptions('punch', cuts).events.length).toBe(3)
  expect(cutFxOptions('shake', cuts).events.every((e) => e.shake)).toBe(true)
})
