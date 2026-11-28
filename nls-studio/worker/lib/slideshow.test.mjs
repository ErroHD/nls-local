import { describe, expect, test } from 'vitest'
import { unzipSync } from 'fflate'
import { pickPhotos, pickSlideText, renderSlides, zipSlides } from './slideshow.mjs'

const counts = (mine = {}, all = {}) => ({ mine: new Map(Object.entries(mine)), all: new Map(Object.entries(all)) })

describe('pickSlideText', () => {
  const texts = [{ id: 'a', kind: 'viral' }, { id: 'b', kind: 'viral' }, { id: 'c', kind: 'viral' }]
  test('a text this customer never had comes first', () => {
    expect(pickSlideText(texts, counts({ a: 1, b: 1 }), 1).id).toBe('c')
  })
  test('empty bank gives null', () => expect(pickSlideText([], counts(), 1)).toBeNull())
  test('deep and normal texts are never picked, even when unused', () => {
    const bank = [{ id: 'v', kind: 'viral' }, { id: 'd', kind: 'deep' }, { id: 'n', kind: 'normal' }, { id: 'q', kind: '?' }]
    for (let seed = 1; seed < 20; seed++) expect(pickSlideText(bank, counts({ v: 9 }), seed).id).toBe('v')
    expect(pickSlideText([{ id: 'd', kind: 'deep' }], counts(), 1)).toBeNull()
  })
})

describe('pickPhotos', () => {
  const lib = Array.from({ length: 30 }, (_, i) => ({ id: `p${i}`, kind: i === 29 ? 'video' : 'image' }))
  test('only images, no repeats, the asked number', () => {
    const ids = pickPhotos(lib, 8, counts(), 4)
    expect(ids).toHaveLength(8)
    expect(new Set(ids).size).toBe(8)
    expect(ids).not.toContain('p29')
  })
  test('another seed gives other photos', () => {
    expect(pickPhotos(lib, 8, counts(), 1).join()).not.toBe(pickPhotos(lib, 8, counts(), 2).join())
  })
  test('rarely used photos come first', () => {
    const used = Object.fromEntries(Array.from({ length: 28 }, (_, i) => [`p${i}`, 5]))
    expect(pickPhotos(lib, 1, counts(used), 1)).toEqual([expect.stringMatching(/^p28$/)])
  })
})

describe('renderSlides + zipSlides', () => {
  test('one 1080x1440 (3:4) PNG per slide, zip contains slides and caption', async () => {
    const pngs = await renderSlides(['Hook der zieht', 'Zweite Zeile', 'Schreib mir eine DM mit Skill'], [])
    expect(pngs).toHaveLength(3)
    for (const p of pngs) {
      expect([...p.subarray(0, 4)]).toEqual([0x89, 0x50, 0x4e, 0x47])
      expect(p.readUInt32BE(16)).toBe(1080)
      expect(p.readUInt32BE(20)).toBe(1440)
    }
    const files = unzipSync(zipSlides(pngs, 'Caption #a #b #c'))
    expect(Object.keys(files).sort()).toEqual(['01.png', '02.png', '03.png', 'caption.txt'])
    expect(new TextDecoder().decode(files['caption.txt'])).toBe('Caption #a #b #c')
  })
})

test('an unreadable photo (e.g. HEIC) is skipped instead of leaving a black slide', async () => {
  const { createCanvas, loadImage } = await import('@napi-rs/canvas')
  const c = createCanvas(40, 40)
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#ff0000'
  ctx.fillRect(0, 0, 40, 40)
  const red = c.toBuffer('image/png')
  const pngs = await renderSlides(['eins', 'zwei'], [Buffer.from('not an image'), red])
  for (const p of pngs) {
    const img = await loadImage(p)
    const k = createCanvas(img.width, img.height)
    const g = k.getContext('2d')
    g.drawImage(img, 0, 0)
    const [r, gr, b] = g.getImageData(20, 20, 1, 1).data
    expect(r).toBeGreaterThan(200) // the red photo as it is (no dim), not the dark #0d0f12 ground
    expect(gr).toBeLessThan(40)
    expect(b).toBeLessThan(40)
  }
})

async function pixels(png) {
  const { createCanvas, loadImage } = await import('@napi-rs/canvas')
  const img = await loadImage(png)
  const k = createCanvas(img.width, img.height)
  const g = k.getContext('2d')
  g.drawImage(img, 0, 0)
  return { w: img.width, h: img.height, data: g.getImageData(0, 0, img.width, img.height).data }
}
/** Rows (share of the height) that hold white text pixels. */
async function textRows(png) {
  const { w, h, data } = await pixels(png)
  const rows = []
  for (let y = 0; y < h; y++) {
    let n = 0
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      if (data[i] > 240 && data[i + 1] > 240 && data[i + 2] > 240) n++
    }
    if (n > 3) rows.push(y / h)
  }
  return rows
}

describe('viral look', () => {
  test('9:16 on request', async () => {
    const [p] = await renderSlides(['Hook'], [], { ratio: '9:16' })
    expect(p.readUInt32BE(20)).toBe(1920)
  })
  test('emoji render in colour (❌ has red pixels, ✅ green)', async () => {
    const [p] = await renderSlides(['❌ ✅'], [])
    const { data } = await pixels(p)
    let red = 0
    let green = 0
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] > 180 && data[i + 1] < 90 && data[i + 2] < 90) red++
      if (data[i + 1] > 150 && data[i] < 140 && data[i + 2] < 140) green++
    }
    expect(red).toBeGreaterThan(200)
    expect(green).toBeGreaterThan(200)
  })
  test('a multi-line Platz slide keeps its lines and stays inside 12-85 % of the height', async () => {
    const [p] = await renderSlides(['Platz 2: Dropshipping\n\n❌ viel Startkapital\n❌ hohe Konkurrenz\n❌ Kontakte und Skill notwendig\n✅ wenig Risiko'], [])
    const rows = await textRows(p)
    expect(rows.length).toBeGreaterThan(100)
    expect(Math.min(...rows)).toBeGreaterThan(0.12)
    expect(Math.max(...rows)).toBeLessThan(0.85)
  })
  test('the text moves off a face in the middle of the photo', async () => {
    const { createCanvas } = await import('@napi-rs/canvas')
    const c = createCanvas(300, 400)
    const g = c.getContext('2d')
    g.fillStyle = '#336699'
    g.fillRect(0, 0, 300, 400)
    const photo = c.toBuffer('image/png')
    const face = { x: 0.35, y: 0.4, w: 0.3, h: 0.2 }
    const [p] = await renderSlides(['Hook der zieht'], [photo], { faces: [[face]] })
    const rows = await textRows(p)
    const top = face.y - face.h * 0.35
    const bottom = face.y + face.h * 1.4
    expect(rows.every((r) => r < top || r > bottom)).toBe(true)
  })
})
