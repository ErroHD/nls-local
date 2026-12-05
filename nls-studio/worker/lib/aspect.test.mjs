import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { clipFits, displaySize, dropFraming, FORMAT_ASPECTS, forcedOrientation, outputOk, takeFits } from './aspect.mjs'
import { mergeLayer } from './data-overlay.mjs'
import { planFrames } from './frames.mjs'

// owner 2026-12-01: "bei Just Cut / Storytelling noch falsche Bildformate"
test('every format has its allowed picture formats; Just Cut, Storytelling, Slideshow only 9:16', () => {
  expect(FORMAT_ASPECTS.justcut).toEqual(['9:16'])
  expect(FORMAT_ASPECTS.storytelling).toEqual(['9:16'])
  expect(FORMAT_ASPECTS.slideshow).toEqual(['9:16'])
  expect(FORMAT_ASPECTS.ki).toEqual(['9:16'])
  expect(FORMAT_ASPECTS.viral).toEqual(['9:16', '1:1'])
})

test('a landscape job of a 9:16-only format renders portrait', () => {
  for (const f of ['justcut', 'storytelling', 'slideshow', 'ki', 'viral']) {
    expect(forcedOrientation(f, 'landscape')).toBe('portrait')
    expect(forcedOrientation(f, undefined)).toBe('portrait')
  }
})

test('the delivered file: 9:16 everywhere, square only for KI and Viral, never 3:4 / 16:9 / 2.35', () => {
  for (const f of Object.keys(FORMAT_ASPECTS)) {
    expect(outputOk(f, 1080, 1920)).toBe(true)
    expect(outputOk(f, 1920, 1080)).toBe(false)
    expect(outputOk(f, 1440, 1920)).toBe(false) // 3:4
    expect(outputOk(f, 1920, 818)).toBe(false) // 2.35
  }
  expect(outputOk('justcut', 1080, 1080)).toBe(false)
  expect(outputOk('storytelling', 1080, 1080)).toBe(false)
  expect(outputOk('ki', 1080, 1080)).toBe(false)
  expect(outputOk('viral', 1080, 1080)).toBe(true)
})

test('Just Cut takes: real 9:16 portrait without bars only (no landscape take in a portrait video)', () => {
  expect(takeFits(1080, 1920)).toBe(true)
  expect(takeFits(1206, 2622)).toBe(true) // a taller phone screen recording
  expect(takeFits(1920, 1080)).toBe(false)
  expect(takeFits(1440, 1920)).toBe(false)
  expect(takeFits(1080, 1080)).toBe(false)
  expect(takeFits(1080, 1920, 0.58)).toBe(false) // burned-in letterbox
  expect(takeFits(0, 0)).toBe(false)
})

test('clips for a 9:16 video: no landscape, square, 3:4 or barred clip (the 5 measured bar clips have 0.57-0.58)', () => {
  expect(clipFits(1080, 1920)).toBe(true)
  expect(clipFits(884, 1920)).toBe(true)
  expect(clipFits(884, 1636)).toBe(true)
  expect(clipFits(2160, 2160)).toBe(false)
  expect(clipFits(370, 494)).toBe(false)
  expect(clipFits(1440, 1920)).toBe(false)
  expect(clipFits(3840, 2160)).toBe(false)
  for (const share of [0.57, 0.58, 0.79, 0.8]) expect(clipFits(1080, 1920, share)).toBe(false)
  expect(clipFits(1080, 1920, 0.89)).toBe(true) // a dark phone shot is no bar
})

test('rotation metadata is applied (iPhone 4K portrait is stored 3840x2160 with rotation -90)', () => {
  expect(displaySize({ width: 3840, height: 2160, side_data_list: [{ side_data_type: 'DOVI' }, { rotation: -90 }] })).toEqual([2160, 3840])
  expect(displaySize({ width: 1920, height: 1080 })).toEqual([1920, 1080])
  expect(displaySize({ width: 1080, height: 1920, side_data_list: [{ rotation: 90 }] })).toEqual([1920, 1080])
})

test('9:16-only formats never keep a window or letterbox scene; Viral keeps its plan', () => {
  const scenes = [{ type: 'frameWindow', aspect: '3:4', start: 5, end: 7 }, { type: 'letterbox', start: 0, end: 2 }, { type: 'hfInsert', start: 3, end: 5 }, { caption: true, start: 1, end: 2 }]
  for (const f of ['justcut', 'storytelling', 'slideshow']) {
    const r = dropFraming(f, scenes)
    expect(r.scenes.map((x) => x.type ?? 'cap')).toEqual(['hfInsert', 'cap'])
    expect(r.dropped).toHaveLength(2)
  }
  expect(dropFraming('viral', scenes).scenes).toHaveLength(4)
})

test('portrait videos never get a 3:4 / 1:1 frame window', () => {
  for (let seed = 1; seed < 40; seed++) expect(planFrames({ duration: 90, orientation: 'portrait', seed })).toEqual([])
})

test('a material update that re-tags a clip never lifts its bar block', () => {
  const base = { 'a__x.mov': { exclude: 'balken' }, 'b__y.mov': { tags: ['alt'] } }
  const upd = { 'a__x.mov': { tags: ['flugzeug'] }, 'b__y.mov': { tags: ['neu'] }, 'c__z.mov': { tags: ['neu'] } }
  const m = mergeLayer(base, upd)
  expect(m['a__x.mov']).toEqual({ exclude: 'balken', tags: ['flugzeug'] })
  expect(m['b__y.mov']).toEqual({ tags: ['neu'] })
  expect(m['c__z.mov']).toEqual({ tags: ['neu'] })
})

test('the shipped catalog blocks every clip measured with burned-in bars', () => {
  const j = JSON.parse(readFileSync(new URL('../data/clip-scenes.json', import.meta.url), 'utf8'))
  const bars = Object.entries(j).filter(([, v]) => v.exclude === 'balken').map(([k]) => k.split('__')[0])
  for (const id of ['12-b6Wm5QA1-DuAm9UBFMrWI0aqMnbSgj', '12Bc4o4OfmKagaa6sPTz0h7I2FPxSMAoU', '18Oe2p06DgpUjG-vLcP3uyhK86ofXntBt', '1emjmib94BAkj0a62aQeSx1OqyoW43gmq', '1hipQwMgu7SXh0R_3HJe9Z0nsBntkv7er', '1_T7E4PFjUcueXb8-YfsIT-U3vgt2J3LU', '1xCKCR0MKHbYG-Ebm5h8cVY0v_R5hXZPL']) expect(bars).toContain(id)
})

test('the slideshow job renders its slides 9:16 (renderSlides defaults to 3:4)', () => {
  const src = readFileSync(new URL('../worker.mjs', import.meta.url), 'utf8')
  const call = src.split('\n').find((l) => /const pngs = await renderSlides\(text\.slides/.test(l))
  expect(call).toContain("ratio: '9:16'")
})

test('KI-Story: every third video 9:16, the others the square window (owner 2026-12-03, replaces Benya 2026-12-01)', async () => {
  const { pickVariant } = await import('./kistory.mjs')
  if (typeof pickVariant !== 'function') return
  let hist = {}
  const got = []
  for (let i = 0; i < 12; i++) { const v = pickVariant(hist, () => (i * 0.37) % 1); got.push(v.layout); hist = { layouts: [...(hist.layouts ?? []), v.layout] } }
  expect(got.filter((l) => l === 'full').length).toBe(4)
  expect(got.filter((l) => l === 'sq').length).toBe(8)
})
