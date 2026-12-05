import { describe, expect, test } from 'vitest'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { appleEmojiFile, renderSlides } from './slideshow.mjs'
import { slideDurations, slideshowMp4Args } from './slidevideo.mjs'

async function pixels(png) {
  const { createCanvas, loadImage } = await import('@napi-rs/canvas')
  const img = await loadImage(png)
  const g = createCanvas(img.width, img.height).getContext('2d')
  g.drawImage(img, 0, 0)
  return { w: img.width, h: img.height, data: g.getImageData(0, 0, img.width, img.height).data }
}

describe('Apple emoji (owner 2026-12-05)', () => {
  test('every emoji of the slideshow texts has Apple artwork, with or without FE0F', () => {
    for (const e of ['🗣️', '🗣', '🤫', '😂', '👇', '❤️', '✅', '❌', '🏆', '🚨', '😮‍💨']) expect(appleEmojiFile(e)).toMatch(/apple[\\/]64[\\/].+\.png$/)
    expect(appleEmojiFile('A')).toBeNull()
  })
  test('the 🗣️ is drawn in colour (Apple), not as a blue dot', async () => {
    const [png] = await renderSlides(['🗣️'], [], { ratio: '9:16', style: 'classic' })
    const { data } = await pixels(png)
    // Apple's speaking head is a grey-blue head with dark lines: many distinct non-background colours, not one flat dot
    const colours = new Set()
    for (let i = 0; i < data.length; i += 4) if (data[i] + data[i + 1] + data[i + 2] > 120) colours.add(`${data[i] >> 4},${data[i + 1] >> 4},${data[i + 2] >> 4}`)
    expect(colours.size).toBeGreaterThan(25)
  }, 30_000)
})

describe('slide position', () => {
  test('a headline slide sits on top, a normal slide in the middle', async () => {
    const centre = async (png) => {
      const { w, h, data } = await pixels(png)
      const rows = []
      for (let y = 0; y < h; y++) {
        let n = 0
        for (let x = 0; x < w; x += 2) if (data[(y * w + x) * 4] > 240) n++
        if (n > 3) rows.push(y / h)
      }
      return (Math.min(...rows) + Math.max(...rows)) / 2
    }
    const [top, mid] = await renderSlides(['Top 3 Horrorfilme:', 'Deshalb mache ich\nmein eigenes Ding.'], [], { ratio: '9:16', style: 'classic', positions: ['top', null] })
    expect(await centre(top)).toBeLessThan(0.35)
    expect(Math.abs((await centre(mid)) - 0.5)).toBeLessThan(0.03)
  }, 30_000)
})

describe('slideshow mp4', () => {
  test('3 s per slide, the last 4 s; hard cuts (concat, no xfade); the sound only when there is one', () => {
    expect(slideDurations(4)).toEqual([3, 3, 3, 4])
    const a = slideshowMp4Args(['1.png', '2.png', '3.png'], 'pot.mp3', 'out.mp4')
    const graph = a[a.indexOf('-filter_complex') + 1]
    expect(graph).toMatch(/concat=n=3:v=1:a=0/)
    expect(graph).not.toMatch(/xfade/)
    expect(graph).toMatch(/atrim=0:10/)
    expect(a.at(-1)).toBe('out.mp4')
    expect(slideshowMp4Args(['1.png'], null, 'o.mp4')).not.toContain('-c:a')
    expect(() => slideshowMp4Args([], null, 'o.mp4')).toThrow()
  })
  test('ffmpeg renders a real 1080x1920 mp4 of the right length', async () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'slidemp4-'))
    try {
      const pngs = await renderSlides(['A', 'B'], [], { ratio: '9:16', style: 'classic' })
      const files = pngs.map((p, i) => {
        const f = path.join(dir, `${i}.png`)
        writeFileSync(f, p)
        return f
      })
      const out = path.join(dir, 'x.mp4')
      execFileSync('ffmpeg', slideshowMp4Args(files, null, out))
      expect(statSync(out).size).toBeGreaterThan(1000)
      const probe = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height:format=duration', '-of', 'json', out]).toString())
      expect(probe.streams[0]).toMatchObject({ width: 1080, height: 1920 })
      expect(Number(probe.format.duration)).toBeCloseTo(7, 0)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  }, 60_000)
})
