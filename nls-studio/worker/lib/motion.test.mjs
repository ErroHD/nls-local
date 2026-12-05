import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterAll, describe, expect, test } from 'vitest'
import { compositeArgs, parseRate, readCards, renderMotion, segmentsOf } from './motion.mjs'

describe('segmentsOf', () => {
  test('pads each card, merges touching windows, ignores progress and junk', () => {
    const s = segmentsOf(
      [
        { type: 'hook', start: 0.1, end: 2.5 },
        { type: 'chip', start: 2.8, end: 4 },
        { type: 'progress', start: 0, end: 30 },
        { type: 'number', start: 10, end: 12 },
        { type: 'cta', start: 28, end: 30 },
        { type: 'hook', start: 5, end: 4 },
      ],
      30,
    )
    expect(s).toEqual([
      { from: 0.08, to: 4.5 },
      { from: 9.98, to: 12.5 },
      { from: 27.98, to: 30 },
    ])
  })
  test('empty when there is nothing visual', () => {
    expect(segmentsOf([{ type: 'progress', start: 0, end: 5 }], 5)).toEqual([])
    expect(segmentsOf(undefined, 5)).toEqual([])
  })
})

test('parseRate', () => {
  expect(parseRate('30/1')).toBe(30)
  expect(parseRate('30000/1001')).toBeCloseTo(29.97, 2)
  expect(parseRate('')).toBe(30)
})

test('compositeArgs shifts every segment to its start and keeps the audio', () => {
  const args = compositeArgs({
    video: 'in.mp4',
    out: 'out.mp4',
    fps: 30,
    segments: [
      { from: 1, to: 3, pattern: 'a/%05d.png' },
      { from: 10, to: 12, pattern: 'b/%05d.png' },
    ],
    progress: { color: 'white@0.85', width: 1080, height: 8, duration: 20 },
  })
  const fc = args[args.indexOf('-filter_complex') + 1]
  expect(args.filter((a) => a === '-i')).toHaveLength(3)
  expect(fc).toContain('setpts=N/30/TB+1.000/TB[o1]')
  expect(fc).toContain('setpts=N/30/TB+10.000/TB[o2]')
  expect(fc).toContain("overlay=x='-w+w*t/20.000'")
  expect(args).toContain('0:a?')
  expect(args.at(-1)).toBe('out.mp4')
})

describe('render (real Chrome + ffmpeg)', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'motion-test-'))
  afterAll(() => rmSync(dir, { recursive: true, force: true }))

  test('cards end up in the picture, frames outside the cards stay untouched', async () => {
    const base = path.join(dir, 'base.mp4')
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=0x336699:s=540x960:r=30:d=3', '-f', 'lavfi', '-i', 'sine=d=3', '-shortest', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', base])
    writeFileSync(base.replace('.mp4', '.cards.json'), JSON.stringify({ seed: 3, events: [{ type: 'hook', start: 0.2, end: 1.2, text: 'Test Hook' }] }))
    const cards = await readCards(base)
    expect(cards.events).toHaveLength(1)

    const out = path.join(dir, 'out.mp4')
    const r = await renderMotion({ cards, video: base, out, tmpDir: dir })
    expect(r.segments).toBe(1)
    expect(existsSync(out)).toBe(true)

    const frameAt = (t) => execFileSync('ffmpeg', ['-v', 'error', '-ss', String(t), '-i', out, '-frames:v', '1', '-vf', 'scale=54:96', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'])
    const plain = execFileSync('ffmpeg', ['-v', 'error', '-ss', '0.9', '-i', base, '-frames:v', '1', '-vf', 'scale=54:96', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'])
    const diff = (a, b) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length
    expect(diff(frameAt(0.9), plain)).toBeGreaterThan(2) // card visible
    expect(diff(frameAt(2.6), plain)).toBeLessThan(1.5) // gone again
    const audio = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=codec_type', '-of', 'csv=p=0', out]).toString().trim()
    expect(audio).toBe('audio')
  }, 120_000)

  test('a Chrome that hangs on a screenshot is replaced and the frames still all arrive', async () => {
    const base = path.join(dir, 'base-hang.mp4')
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=0x336699:s=540x960:r=30:d=2', '-f', 'lavfi', '-i', 'sine=d=2', '-shortest', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', base])
    const cards = { seed: 3, events: [{ type: 'hook', start: 0.2, end: 1.2, text: 'Test Hook' }] }
    const puppeteer = (await import('puppeteer')).default
    let launches = 0
    const launch = async () => {
      const browser = await puppeteer.launch({ headless: true, args: ['--disable-gpu', '--hide-scrollbars'] })
      if (++launches === 2) {
        // launch 1 measures nothing (CLIP off) and captures: hang its 5th screenshot like the 8 GB Mac did
        const newPage = browser.newPage.bind(browser)
        browser.newPage = async () => {
          const page = await newPage()
          const shot = page.screenshot.bind(page)
          let n = 0
          page.screenshot = (o) => (++n === 5 ? Promise.reject(new Error('Page.captureScreenshot timed out.')) : shot(o))
          return page
        }
      }
      return browser
    }
    const logs = []
    const out = path.join(dir, 'out-hang.mp4')
    const r = await renderMotion({ cards, video: base, out, tmpDir: dir, launch: async () => (launches === 0 ? (launches++, launch()) : launch()), log: (m) => logs.push(m) })
    expect(r.segments).toBe(1)
    expect(existsSync(out)).toBe(true)
    expect(logs.some((m) => /neu gestartet/.test(m))).toBe(true)
  }, 120_000)

  test('readCards returns null for a missing or broken file', async () => {
    expect(await readCards(path.join(dir, 'nothing.mp4'))).toBeNull()
    writeFileSync(path.join(dir, 'bad.cards.json'), '{')
    expect(await readCards(path.join(dir, 'x.mp4'), 'bad.cards.json')).toBeNull()
  })
})

// ---------------------------------------------------------------- overlay scene library
// Every scene type of docs/video-style/SCENES-API.md plus the house effects (REFERENZEN §0b) is
// posed in real Chrome in both orientations: no page errors, visible only between start and end,
// text inside the safe zones and never under 34 px.
describe('overlay scenes (real Chrome)', async () => {
  const { pathToFileURL } = await import('node:url')
  const { fixture } = await import('./overlay-fixtures.mjs')
  const puppeteer = (await import('puppeteer')).default
  const OVERLAY = pathToFileURL(path.resolve(import.meta.dirname, '../motion/overlay.html')).href
  const CONTRACT = ['wordTicker', 'twoLine', 'slam', 'strike', 'count', 'pill', 'message', 'list', 'typing', 'iris', 'whip', 'titleLine', 'lowerThird', 'progress', 'endCard', 'note']
  const HOUSE = ['balanceCard', 'slotNumber', 'bigTitle', 'checklist', 'chips', 'stamp', 'commentCard', 'wordPop', 'barCompare', 'splitLabels', 'stackTitle', 'strikeTitle']
  const TEMPLATES = ['logoSting', 'posterQuote', 'stairChart']
  let browser
  afterAll(() => browser?.close())

  async function open(name, orientation) {
    browser ??= await puppeteer.launch({ headless: true, args: ['--disable-gpu', '--hide-scrollbars'] })
    const page = await browser.newPage()
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    const [W, H] = orientation === 'portrait' ? [1080, 1920] : [1920, 1080]
    await page.setViewport({ width: W, height: H, deviceScaleFactor: 0.25 })
    await page.goto(OVERLAY)
    const fx = fixture(name, orientation)
    await page.evaluate((d) => window.setup(d), { ...fx, orientation, stageW: W, stageH: H })
    return { page, errors, fx, W, H }
  }

  // state of one scene at time t: shown?, and every visible text box with its font size
  const probe = (page, i, t) =>
    page.evaluate(
      (i, t) => {
        window.seek(t)
        const root = document.querySelector(`.scene[data-i="${i}"]`)
        if (!root || root.style.display === 'none') return { shown: false, boxes: [] }
        const visible = (el) => {
          let o = 1
          for (let n = el; n && n !== document.body; n = n.parentElement) {
            const cs = getComputedStyle(n)
            if (cs.display === 'none' || cs.visibility === 'hidden') return false
            o *= Number(cs.opacity)
          }
          return o > 0.05
        }
        const boxes = [...root.querySelectorAll('[data-txt]')]
          .filter((el) => el.textContent.trim() && visible(el))
          .map((el) => {
            const r = el.getBoundingClientRect()
            return { text: el.textContent.trim().slice(0, 24), left: r.left, right: r.right, top: r.top, bottom: r.bottom, w: r.width, px: parseFloat(getComputedStyle(el).fontSize) }
          })
          .filter((b) => b.w > 0)
        return { shown: true, boxes }
      },
      i,
      t,
    )

  test('full-card frames stay RGBA so the PNG sequence never switches pixel format', async () => {
    const { page, fx } = await open('all', 'portrait')
    const s = fx.scenes.find((x) => x.over === 'fullbleed' && x.type === 'slam')
    await page.evaluate((t) => window.seek(t), (s.start + s.end) / 2)
    const png = await page.screenshot({ type: 'png', omitBackground: true })
    expect(png[25]).toBe(6) // IHDR colour type 6 = RGBA (2 would be RGB and re-init ffmpeg's graph)
    await page.close()
  }, 60_000)

  for (const orientation of ['portrait', 'landscape']) {
    test(`all contract, house and template types render in ${orientation}`, async () => {
      const seen = new Set()
      for (const name of ['all', 'house', 'templates', 'planned']) {
        const { page, errors, fx } = await open(name, orientation)
        const types = await page.evaluate(() => Object.keys(window.SC.types))
        for (const t of [...CONTRACT, ...HOUSE, ...TEMPLATES]) expect(types).toContain(t)
        fx.scenes.forEach((s) => seen.add(s.type))
        for (const t of [0.5, 3, 7.7, 12.1]) await page.evaluate((t) => window.seek(t), t)
        expect(errors).toEqual([])
        await page.close()
      }
      for (const t of [...CONTRACT, ...HOUSE, ...TEMPLATES]) expect(seen.has(t), t).toBe(true)
    }, 120_000)

    test(`scenes show only between start and end, text stays in the ${orientation} safe zone`, async () => {
      const bad = []
      for (const name of ['all', 'house', 'templates', 'planned']) {
        const { page, errors, fx, W, H } = await open(name, orientation)
        const safe = (b) => {
          if (H >= W) {
            if (b.left < 92 || b.right > 987 || b.top < 279 || b.bottom > 1531) return false
            if (b.bottom > 803 && b.right > 898) return false
            if (b.bottom > 1149 && b.right > 868) return false
            return true
          }
          return b.left >= 192 && b.right <= W - 192 && b.top >= 108 && b.bottom <= H - 108
        }
        for (const [i, s] of fx.scenes.entries()) {
          const before = await probe(page, i, s.start - 0.03)
          const after = await probe(page, i, s.end + 0.03)
          const mid = await probe(page, i, (s.start + s.end) / 2)
          if (before.shown || after.shown || !mid.shown) bad.push(`${name}#${i} ${s.type} visibility ${before.shown}/${mid.shown}/${after.shown}`)
          // hold frame: after the entrance, before the exit (house effects: their final state)
          const hold = s.end - s.start > 2 ? s.end - 0.2 : s.start + (s.end - s.start) * 0.7
          const { boxes } = await probe(page, i, hold)
          if (!['iris', 'whip'].includes(s.type) && !boxes.length) bad.push(`${name}#${i} ${s.type} shows no text at ${hold.toFixed(2)} s`)
          if (s.type === 'posterQuote') continue // full-bleed type cropped on purpose by the camera
          for (const b of boxes) {
            if (!safe(b)) bad.push(`${name}#${i} ${s.type} "${b.text}" outside safe zone ${JSON.stringify([b.left, b.top, b.right, b.bottom].map(Math.round))}`)
            if (b.px < 34) bad.push(`${name}#${i} ${s.type} "${b.text}" ${b.px}px < 34`)
          }
        }
        expect(errors).toEqual([])
        await page.close()
      }
      expect(bad).toEqual([])
    }, 180_000)
  }

  // the stacked keyword collage (lib/keystack.mjs): its text boxes carry padding for the script's loops, so the words
  // are measured on their text (Range boxes), which must stay inside the portrait safe zone
  test('keyStack collages build word by word, show only in their window and stay in the safe zone', async () => {
    const { page, errors, fx } = await open('keystack', 'portrait')
    const bad = []
    const words = (i, t) =>
      page.evaluate(
        (i, t) => {
          window.seek(t)
          const root = document.querySelector(`.scene[data-i="${i}"]`)
          if (!root || root.style.display === 'none') return null
          return [...root.querySelectorAll('[data-txt]')]
            .filter((el) => Number(getComputedStyle(el).opacity) > 0.05)
            .map((el) => {
              const r = document.createRange()
              r.selectNodeContents(el.firstChild)
              const b = r.getBoundingClientRect()
              return { text: el.firstChild.textContent, left: b.left, right: b.right, top: b.top, bottom: b.bottom, px: parseFloat(getComputedStyle(el).fontSize) }
            })
        },
        i,
        t,
      )
    for (const [i, s] of fx.scenes.entries()) {
      expect(s.type).toBe('keyStack')
      if ((await words(i, s.start - 0.03)) !== null || (await words(i, s.end + 0.03)) !== null) bad.push(`#${i} visible outside its window`)
      // before the second word is said only the first one stands; at the end every word
      const early = await words(i, (s.items[0].t + s.items[1].t) / 2)
      const hold = await words(i, s.end - 0.2)
      if (early.length !== 1) bad.push(`#${i} ${early.length} words before the second one is said`)
      if (hold.length !== s.items.length) bad.push(`#${i} ${hold.length} of ${s.items.length} words at the end`)
      for (const b of hold) {
        const ok = b.left >= 92 && b.right <= 987 && b.top >= 279 && b.bottom <= 1531 && !(b.bottom > 803 && b.right > 898) && !(b.bottom > 1149 && b.right > 868)
        if (!ok) bad.push(`#${i} "${b.text}" outside safe zone ${JSON.stringify([b.left, b.top, b.right, b.bottom].map(Math.round))}`)
        if (b.px < 34) bad.push(`#${i} "${b.text}" ${b.px}px < 34`)
      }
    }
    expect(errors).toEqual([])
    expect(bad).toEqual([])
    await page.close()
  }, 60_000)
})
