import { expect, test } from 'vitest'
import { CAP_SYSTEMS } from './caption-fx.mjs'
import { JUSTCUT_STYLES, pickEditStyle, STORY_STYLES, thinToGap } from './editstyle.mjs'
import { GRAMMAR_NAMES, mixCamera } from './mgcam.mjs'

// owner 2026-12-01: "Just Cut und Storytelling sind fast immer gleich, auch vom Editing-Style"
test('several fundamentally different styles per format (rhythm, density, camera grammars)', () => {
  expect(Object.keys(JUSTCUT_STYLES).length).toBeGreaterThanOrEqual(5)
  expect(Object.keys(STORY_STYLES).length).toBeGreaterThanOrEqual(4)
  const jc = Object.values(JUSTCUT_STYLES)
  expect(new Set(jc.map((s) => s.brollMax)).size).toBeGreaterThanOrEqual(4)
  expect(new Set(jc.map((s) => s.gap)).size).toBeGreaterThanOrEqual(4)
  expect(new Set(jc.map((s) => s.grammars[0])).size).toBeGreaterThanOrEqual(4)
  const st = Object.values(STORY_STYLES)
  expect(new Set(st.map((s) => s.cut.join('-'))).size).toBe(st.length)
  for (const s of [...jc, ...st]) for (const g of s.grammars) expect(GRAMMAR_NAMES).toContain(g)
  for (const s of jc) expect(CAP_SYSTEMS).toContain(s.caps)
})

test('never the style of one of the last two videos; all styles come round', () => {
  for (const f of ['justcut', 'storytelling']) {
    const seen = []
    for (let i = 0; i < 20; i++) {
      const s = pickEditStyle(f, 11 + i * 7919, seen)
      expect(seen.slice(-2)).not.toContain(s.name)
      seen.push(s.name)
    }
    expect(new Set(seen).size).toBe(Object.keys(f === 'justcut' ? JUSTCUT_STYLES : STORY_STYLES).length)
  }
  expect(pickEditStyle('ki', 1)).toBeNull()
})

test('graphics thinned to the style gap, the end card always stays', () => {
  const ins = [0, 2, 4, 9, 11, 20].map((s) => ({ comp: 'mglib', start: s, end: s + 2.5 }))
  ins.push({ comp: 'kommentar', start: 21, end: 24 })
  const t = thinToGap(ins, 4)
  expect(t.map((x) => x.start)).toEqual([0, 9, 20, 21])
})

test("the style's grammars lead the video", () => {
  const ins = Array.from({ length: 6 }, (_, i) => ({ type: 'hfInsert', comp: 'mglib', start: i * 6, end: i * 6 + 3.4, vars: { slots: { items: ['Kunden', 'Termin', 'Geld'] } }, base: 'dsbiglist' }))
  const r = mixCamera(ins, { seed: 5, share: 1, prefer: JUSTCUT_STYLES.erklaer.grammars })
  expect(r.grammars.filter((g) => JUSTCUT_STYLES.erklaer.grammars.includes(g)).length).toBeGreaterThanOrEqual(5)
})

test('no caption system puts a box behind a word (owner 2026-11-29)', () => expect(CAP_SYSTEMS).not.toContain('box'))
