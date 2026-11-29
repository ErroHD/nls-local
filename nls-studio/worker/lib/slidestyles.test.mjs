import { describe, expect, test } from 'vitest'
import { GlobalFonts, createCanvas } from '@napi-rs/canvas'
import { registerSlideFonts, renderSlides } from './slideshow.mjs'
import { SLIDE_LAYOUT } from '../../shared/slideLayout.js'
import { contrast, pickSlideStyle, SLIDE_SAFE_X, SLIDE_STYLE_IDS, SLIDE_STYLES, treatmentFor } from '../../shared/slideStyles.js'

const solid = (hex) => {
  const c = createCanvas(300, 400)
  const g = c.getContext('2d')
  g.fillStyle = hex
  g.fillRect(0, 0, 300, 400)
  return c.toBuffer('image/png')
}

describe('slide styles: registration', () => {
  test('3-5 styles, each with a label, a bundled OFL family and a known treatment', () => {
    registerSlideFonts()
    expect(SLIDE_STYLE_IDS.length).toBeGreaterThanOrEqual(3)
    expect(SLIDE_STYLE_IDS.length).toBeLessThanOrEqual(5)
    for (const id of SLIDE_STYLE_IDS) {
      const s = SLIDE_STYLES[id]
      expect(s.label).toBeTruthy()
      expect(GlobalFonts.has(s.family), `${id}: ${s.family}`).toBe(true)
      expect(['outline', 'shadow', 'box']).toContain(s.treat)
      expect(s.size).toBeGreaterThanOrEqual(SLIDE_LAYOUT.size) // the slideshow rule: big text, never smaller than before
    }
  })
  test('every style renders and reports the style it drew', async () => {
    for (const id of SLIDE_STYLE_IDS) {
      const info = []
      const [p] = await renderSlides(['Bro komm, die Pause ist vorbei'], [solid('#556677')], { style: id, info })
      expect(p.readUInt32BE(16)).toBe(1080)
      expect(info[0].style).toBe(id)
    }
  })
  test('an unknown style falls back to classic', async () => {
    const info = []
    await renderSlides(['Hook'], [], { style: 'nope', info })
    expect(info[0].style).toBe('classic')
  })
})

describe('slide styles: safe area', () => {
  const texts = [
    'Bro komm, die Pause ist vorbei…',
    'Nein Bro, ich verdiene in der Woche, was die im Jahr verdienen',
    'Was du brauchst:\n- Handy\n- WLAN\n- 1-2h pro Tag\n- High-Ticket-Sales-Skills',
    'Platz 1: High-Ticket-Sales\n\n❌ kein Startkapital\n✅ von zuhause\n✅ jeden Monat mehr',
    'Selbstständigkeitsberatungsunternehmen',
  ]
  for (const ratio of ['3:4', '9:16']) {
    for (const size of [undefined, 0.056]) {
      test(`${ratio}${size ? ', doubter size' : ''}: text, outline and box stay inside 10-90 % of the width and the height band`, async () => {
        for (const id of SLIDE_STYLE_IDS) {
          const info = []
          await renderSlides(texts, [solid('#808080')], { style: id, ratio, size, info })
          const H = ratio === '3:4' ? 1440 : 1920
          for (const [i, x] of info.entries()) {
            const [x0, y0, x1, y1] = x.box
            expect(x0, `${id} slide ${i + 1} left`).toBeGreaterThanOrEqual(SLIDE_SAFE_X.left * 1080 - 0.5)
            expect(x1, `${id} slide ${i + 1} right`).toBeLessThanOrEqual(SLIDE_SAFE_X.right * 1080 + 0.5)
            expect(y0 / H, `${id} slide ${i + 1} top`).toBeGreaterThanOrEqual(SLIDE_LAYOUT.top - 0.015)
            expect(y1 / H, `${id} slide ${i + 1} bottom`).toBeLessThanOrEqual(SLIDE_LAYOUT.bottom + 0.015)
          }
        }
      })
    }
  }
})

describe('slide styles: contrast against the photo', () => {
  const greys = Array.from({ length: 21 }, (_, i) => i / 20)
  test('every style on every grey: at least 4.5:1 (outline, soft shadow or box)', () => {
    for (const id of SLIDE_STYLE_IDS) {
      for (const p10 of greys) {
        for (const spread of [0, 0.2, 0.5]) {
          const stats = { p10, p50: Math.min(1, p10 + spread / 2), p90: Math.min(1, p10 + spread) }
          const t = treatmentFor(SLIDE_STYLES[id], stats)
          expect(t.contrast, `${id} ${JSON.stringify(stats)}`).toBeGreaterThanOrEqual(4.5)
          if (t.kind === 'outline') expect(contrast(1, 0)).toBeGreaterThanOrEqual(4.5) // white fill vs black outline
        }
      }
    }
  })
  test('the soft shadow only on a dark photo; a bright one gets the outline instead', () => {
    expect(treatmentFor(SLIDE_STYLES.glow, { p10: 0.01, p50: 0.03, p90: 0.08 }).kind).toBe('shadow')
    const bright = treatmentFor(SLIDE_STYLES.glow, { p10: 0.2, p50: 0.5, p90: 0.8 })
    expect(bright.kind).toBe('outline')
    expect(bright.fellBack).toBe(true)
  })
  test('a bright photo thickens the outline', () => {
    const dark = treatmentFor(SLIDE_STYLES.classic, { p10: 0, p50: 0.05, p90: 0.1 })
    const bright = treatmentFor(SLIDE_STYLES.classic, { p10: 0.5, p50: 0.8, p90: 0.95 })
    expect(bright.outline).toBeGreaterThan(dark.outline)
  })
  test('rendered: shadow style on a black photo keeps the shadow, on a white photo falls back to the outline', async () => {
    const a = []
    await renderSlides(['Hook der zieht'], [solid('#050505')], { style: 'glow', info: a })
    expect(a[0].treatment.kind).toBe('shadow')
    const b = []
    await renderSlides(['Hook der zieht'], [solid('#f4f4f4')], { style: 'glow', info: b })
    expect(b[0].treatment.kind).toBe('outline')
  })
})

describe('slide styles: rotation between slideshows', () => {
  test('never one of the last two, all styles come round, the seed decides', () => {
    for (const start of [1, 77, 4242]) {
      const hist = []
      for (let i = 0; i < 40; i++) {
        const s = pickSlideStyle(hist, start + i * 7919)
        expect(hist.slice(-2), `run ${start} #${i}`).not.toContain(s)
        hist.push(s)
      }
      expect(new Set(hist).size).toBe(SLIDE_STYLE_IDS.length)
    }
    expect(pickSlideStyle(['classic'], 5)).toBe(pickSlideStyle(['classic'], 5))
  })
})
