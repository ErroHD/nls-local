import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { axisDistance, pickVariant, TEXT_FONTS } from '../../shared/textvariants.js'
import { POOL } from '../../shared/textvariants-pool.js'
import { A_AXES, slideVariants, slideVariantsAll } from '../../shared/slideVariants.js'
import { SLIDE_SAFE_X } from '../../shared/slideStyles.js'
import { renderSlides } from './slideshow.mjs'
import { buildKitAss, CAP_FONTS, cutColours, FONT_EM, fontMeasurer, insideZone, KI_AXES, KIT_EM, KIT_POP, kiVariants, kiVariantsAll, capFontKey } from './kicaps.mjs'
import { ensureEdelFonts, ensureVariantFont } from './kirender.mjs'
import { pathToFileURL } from 'node:url'
import { applyCapVariant, C_AXES, CE_AXES, CZ_AXES, capLookOf, capVariants, capVariantsAll, pickCapVariant } from './capvariants.mjs'
import { EDEL_AXES } from './kiedel.mjs'
import { applyCapLook } from './caption-fx.mjs'
import { loadEigene } from './eigene.mjs'
import { CAP_MAX_W, fixKiWords, KI_MATERIAL } from './kistory.mjs'

const FAMILIES = [
  ['A', A_AXES, slideVariantsAll, slideVariants, ['accent']],
  ['B', { ...KI_AXES, ...EDEL_AXES }, kiVariantsAll, kiVariants, ['accent']],
  ['C', { ...C_AXES, ...CE_AXES, ...CZ_AXES }, capVariantsAll, capVariants, ['keyInk']],
]
const lum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4))
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
}

describe('text-style variants: distinctness', () => {
  for (const [fam, axes, all, pool, colour] of FAMILIES) {
    it(`${fam}: every pair differs in >= 2 non-colour axes`, () => {
      const vs = all()
      const keys = Object.keys(axes)
      let worst = Infinity
      for (let i = 0; i < vs.length; i++) for (let j = i + 1; j < vs.length; j++) worst = Math.min(worst, axisDistance(vs[i], vs[j], keys, colour))
      expect(worst).toBeGreaterThanOrEqual(2)
    })
    // 1000+ each before the owner's rule "niemals Hintergrund auf Schrift" (2026-11-29) took every box / plate / band
    // style out; B and C are below 1000 since then and are NOT padded with near-duplicates
    it(`${fam}: the pool size after the perceptual check and the no-background rule, ids stable`, () => {
      expect(pool().length).toBeGreaterThanOrEqual({ A: 1000, B: 600, C: 600 }[fam])
      expect(new Set(pool().map((v) => v.id)).size).toBe(pool().length)
      expect(all().every((v) => v.id.startsWith(fam))).toBe(true)
    })
    it(`${fam}: the dHash check ran and kept a minimum distance above its calibrated threshold`, () => {
      const st = POOL.stats?.[fam]
      expect(st, 'local/tools/text-styles-library.mjs has not run').toBeTruthy()
      expect(st.kept).toBe(POOL[fam].length)
      expect(st.nearest.min).toBeGreaterThanOrEqual(st.threshold)
      expect(st.threshold).toBeGreaterThan(st.colourOnlyMax) // a recolour never counts as a new style
    })
  }
})

describe('text-style variants: one style per video', () => {
  it('slides: every slide of a slideshow in the one variant', async () => {
    const v = slideVariants()[17]
    const info = []
    await renderSlides(['Bro komm', 'Nein Bro, High-Ticket Sales', 'Schreib START'], [], { style: v.id, info })
    expect(new Set(info.map((x) => x.style))).toEqual(new Set([v.id]))
  })
  it('KI: one caption style (one font, one size) in the whole file', () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'tv-'))
    try {
      for (const k of ['poppins', 'barlow', 'anton']) writeFileSync(path.join(dir, CAP_FONTS[k].file), readFileSync(path.join(KI_MATERIAL, 'fonts', CAP_FONTS[k].file)))
      const v = kiVariants().find((x) => x.font === 'dmserif')
      ensureVariantFont(v.font, dir)
      const words = fixKiWords('Er ist 18 Jahre alt. Heute verdient er 80.000 Euro im Monat.'.split(' ').map((w, i) => ({ w, s: 0.1 + i * 0.35, e: 0.35 + i * 0.35 })))
      const a = buildKitAss({ words, dur: 5, look: { ...v, palette: 'sunny' }, layout: 'full', colours: () => cutColours(null, 'sunny'), fontsDir: dir })
      expect(a.text.match(/^Style: S,/gm)).toHaveLength(1)
      expect(a.text).toMatch(/^Style: S,DM Serif Display/m)
      for (const l of a.text.split('\n').filter((x) => x.startsWith('Dialogue:'))) expect(l).toMatch(/,(S|B|Y),,/)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
  it('general captions: every caption scene gets the same face, ink, animation and system', () => {
    const caps = Array.from({ length: 6 }, (_, i) => ({ type: 'wordCluster', caption: true, start: i, end: i + 0.9, words: [['Du', i], ['verdienst', i + 0.2], ['mehr', i + 0.4]], key: 1 }))
    for (const v of capVariants().slice(0, 60)) {
      const out = applyCapVariant(caps, v, applyCapLook)
      for (const k of ['font', 'keyInk', 'anim', 'upper', 'scrim', 'clean', 'keyBox', 'keySerif']) expect(new Set(out.map((c) => String(c[k]))).size, `${v.id} ${k}`).toBe(1)
    }
  })
})

describe('text-style variants: readable on a phone', () => {
  it('slides: 200 variants keep text inside 10-90 % of the width with >= 4.5:1', async () => {
    const vs = slideVariants().filter((_, i) => i % Math.ceil(slideVariants().length / 200) === 0)
    for (const v of vs) {
      const info = []
      await renderSlides(['Nein Bro, ich verdiene in der Woche mit High-Ticket Sales, was du im Jahr verdienst'], [], { style: v.id, info })
      const [x0, , x1] = info[0].box
      expect(x0, v.id).toBeGreaterThanOrEqual(SLIDE_SAFE_X.left * 1080 - 1)
      expect(x1, v.id).toBeLessThanOrEqual(SLIDE_SAFE_X.right * 1080 + 1)
      expect(info[0].treatment.contrast, v.id).toBeGreaterThanOrEqual(4.5)
      expect(info[0].size / 1080, v.id).toBeGreaterThanOrEqual(0.05) // big text, never under the hand-made styles
    }
  }, 120_000)
  it('KI: 150 variants inside the caption zone, never under the kit size (phone minimum)', () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'tv-'))
    try {
      for (const k of ['poppins', 'barlow', 'anton']) writeFileSync(path.join(dir, CAP_FONTS[k].file), readFileSync(path.join(KI_MATERIAL, 'fonts', CAP_FONTS[k].file)))
      for (const id of Object.keys(TEXT_FONTS)) ensureVariantFont(id, dir)
      const words = fixKiWords('Er hat mit 16 angefangen, sich High-Ticket -Sales beizubringen. Heute verdient er 80 .000 Euro im Monat.'.split(' ').map((w, i) => ({ w, s: 0.1 + i * 0.3, e: 0.3 + i * 0.3 })))
      const vs = kiVariants().filter((_, i) => i % Math.ceil(kiVariants().length / 150) === 0)
      for (const v of vs) {
        const a = buildKitAss({ words, dur: 6, look: { ...v, palette: 'lime' }, layout: 'full', colours: () => cutColours({ hue: 200, band: { p50: 0.1, p90: 0.3 } }, 'lime'), fontsDir: dir })
        const full = KIT_EM[v.kit] * (FONT_EM[capFontKey(v.font)] ?? 1)
        for (const e of a.events) {
          expect(insideZone(e), `${v.id} ${e.text}`).toBe(true)
          // a long phrase in a wide face may shrink a little (never under 0.9 x the kit size, still 1.12 x the first version)
          if (e.em >= full * 0.9) continue
          // only a word that alone is wider than the zone at full size may shrink
          const m = fontMeasurer(dir)
          const key = capFontKey(v.font)
          const px = m.assSize(key, full)
          const alone = (m.width(key, e.text, px) + v.track * e.text.length + 2 * 0.16 * px) * KIT_POP[v.kit] * (v.treat === 'hook' ? 1.25 : 1)
          expect(alone, `${v.id} ${e.text} shrank to ${e.em.toFixed(1)}`).toBeGreaterThan(CAP_MAX_W)
        }
      }
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
  it('general captions: key colours >= 4.5:1 against the black edge, sizes never below the scene defaults', () => {
    for (const ink of [...C_AXES.keyInk, ...CE_AXES.keyInk]) expect((lum(ink) + 0.05) / 0.05).toBeGreaterThanOrEqual(4.5)
    for (const v of capVariants()) {
      if (v.layout === 'edel' || v.layout === 'zick') continue // their own size tests (edel below, zick.test.mjs)
      const { look } = capLookOf(v)
      if (look.size != null) expect(look.size).toBeGreaterThanOrEqual(0.11)
      if (look.flatSize != null) expect(look.flatSize).toBeGreaterThanOrEqual(0.033)
      // under the mouth, but out of TikTok's red zone at the bottom (owner 2026-12-03): centre 0.58-0.70
      expect(look.y).toBeGreaterThanOrEqual(0.58)
      expect(look.y).toBeLessThanOrEqual(0.7)
    }
  })
})

describe('never a background behind text (owner 2026-11-29)', () => {
  it('A: no box, pill, key box, black box or band in the pool; the hand-made box style is not picked', async () => {
    const { hasBackgroundA } = await import('../../shared/slideVariants.js')
    expect(slideVariants().filter(hasBackgroundA)).toEqual([])
  })
  it('B: no drawing (box, plate, band, title card) in any pooled caption file', () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'tv-'))
    try {
      for (const k of ['poppins', 'barlow', 'anton']) writeFileSync(path.join(dir, CAP_FONTS[k].file), readFileSync(path.join(KI_MATERIAL, 'fonts', CAP_FONTS[k].file)))
      for (const id of Object.keys(TEXT_FONTS)) ensureVariantFont(id, dir)
      ensureEdelFonts(dir)
      const words = fixKiWords('Er ist 18 Jahre alt. Heute verdient er 80 .000 Euro im Monat.'.split(' ').map((w, i) => ({ w, s: 0.1 + i * 0.3, e: 0.3 + i * 0.3 })))
      const vs = kiVariants().filter((_, i) => i % 3 === 0)
      for (const v of vs) {
        // the brightest cut: the backstop must not bring a plate either
        const a = buildKitAss({ words, dur: 5, look: { ...v, palette: 'sunny' }, layout: 'full', colours: () => cutColours({ hue: 40, band: { p50: 0.95, p90: 1 } }, 'sunny'), fontsDir: dir })
        expect(a.text, v.id).not.toMatch(/\p1/)
      }
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  }, 120_000)
  it('C: no key-word box in any pooled look or caption', () => {
    const caps = [{ type: 'wordCluster', caption: true, start: 0, end: 2, words: [['Du', 0], ['verdienst', 0.2], ['mehr', 0.4], ['Geld', 0.6]], key: 1 }]
    for (const v of capVariants()) for (const c of applyCapVariant(caps, v, applyCapLook)) expect(c.keyBox, v.id).toBeFalsy()
  })
})

describe('C edel: big enough on a phone (lead 2026-11-29)', () => {
  it('rendered capital height >= 4 % of the frame width, at most 2 lines, inside 72 % of the width', async () => {
    const puppeteer = (await import('puppeteer')).default
    const browser = await puppeteer.launch({ headless: true, args: ['--disable-gpu'] })
    try {
      const page = await browser.newPage()
      await page.setViewport({ width: 540, height: 960 })
      await page.goto(pathToFileURL(path.join(import.meta.dirname, '..', 'motion', 'overlay.html')).href)
      await page.evaluate(() => document.fonts.ready)
      const v = capVariants().find((x) => x.layout === 'edel' && x.align === 'center')
      const words = 'MEHR NEUE WERTE HEUTE'.split(' ').map((w, i) => [w, i * 0.05])
      const scenes = applyCapVariant([{ type: 'wordCluster', caption: true, start: 0, end: 3, words, key: -1 }], v, applyCapLook)
      expect(scenes.every((c) => c.lines.length <= 2)).toBe(true)
      await page.evaluate((d) => window.setup(d), { seed: 1, look: { palette: 'navy-mint', fonts: 'A', transition: 'none' }, scenes, stageW: 540, stageH: 960, orientation: 'portrait' })
      await page.evaluate(() => (document.body.style.background = '#000'))
      await page.evaluate(() => window.seek(2))
      const { createCanvas, loadImage } = await import('@napi-rs/canvas')
      const img = await loadImage(Buffer.from(await page.screenshot({ type: 'png' })))
      const c = createCanvas(540, 960)
      const g = c.getContext('2d')
      g.drawImage(img, 0, 0)
      const d = g.getImageData(0, 0, 540, 960).data
      const rows = []
      let x0 = 540
      let x1 = 0
      for (let y = 0; y < 960; y++) {
        let any = false
        for (let x = 0; x < 540; x++) if (d[(y * 540 + x) * 4] > 128) ((any = true), (x0 = Math.min(x0, x)), (x1 = Math.max(x1, x)))
        if (any) rows.push(y)
      }
      // the first line's ink (capitals only: no ascenders, no descenders) = the capital height
      let end = 0
      while (end + 1 < rows.length && rows[end + 1] - rows[end] <= 1) end++
      const cap = rows[end] - rows[0] + 1
      expect(cap / 540).toBeGreaterThanOrEqual(0.04)
      expect((x1 - x0) / 540).toBeLessThanOrEqual(0.72 + 0.02)
      expect(rows[0] / 960).toBeGreaterThan(0.5)
    } finally {
      await browser.close()
    }
  }, 60_000)
})

describe('text-style variants: picking', () => {
  it('no repeat until 85 % of the pool is used; storytelling only K1 layouts', () => {
    const pool = capVariants()
    const hist = []
    for (let i = 0; i < Math.floor(pool.length * 0.85); i++) {
      const v = pickVariant(pool, hist, 1000 + i)
      expect(hist).not.toContain(v.id)
      hist.push(v.id)
    }
    for (let i = 0; i < 30; i++) expect(['slide', 'box', 'serif', 'edel', 'zick']).toContain(pickCapVariant(i, [], { story: true }).layout)
  })
  it('customer styles from eigene/ join their family; a wrong value is skipped', () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'eigen-'))
    try {
      mkdirSync(path.join(dir, 'B'))
      writeFileSync(path.join(dir, 'B', 'mein-stil.json'), JSON.stringify({ font: 'bebas', case: 'upper', kit: 'pop', group: 'short', band: 'low', emph: 'dense', treat: 'heavy', track: 3 }))
      writeFileSync(path.join(dir, 'B', 'kaputt.json'), JSON.stringify({ font: 'comic-sans' }))
      const got = loadEigene('B', KI_AXES, { dir })
      expect(got.map((v) => v.id)).toEqual(['B-eigen-mein-stil'])
      expect(got[0].font).toBe('bebas')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
