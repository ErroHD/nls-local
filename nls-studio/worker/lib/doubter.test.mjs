import { describe, expect, test } from 'vitest'
import { unzipSync } from 'fflate'
import { lintViral, SLIDE_LAYOUT } from '../../shared/slideLayout.js'
import {
  BEATS, CTAS, DOUBTER_SIZE, FLEXES, NOT_ICP, QUOTES, badSales, isMoney, loadSlidePhotos, makeDoubter, moneySlide,
  pickDoubterPhotos, pickDoubterSound, soundNote, wantsDoubter,
} from './doubter.mjs'
import { loadSounds } from './viral.mjs'
import { renderSlides, zipSlides } from './slideshow.mjs'

const counts = (mine = {}, others = {}) => ({ owner: 'me@x', mine: new Map(Object.entries(mine)), all: new Map(), others: new Map(Object.entries(others)) })
const SEEDS = Array.from({ length: 60 }, (_, i) => 1000 + i * 7919)
const stories = SEEDS.map((s) => makeDoubter(s))
const allText = (st) => [...st.slides, st.caption].join('\n')

describe('doubter texts', () => {
  test('never pupils, students or trainees: no school, uni, Ausbildung, Azubi or Prüfung anywhere', () => {
    for (const w of ['Schule', 'Lehrer', 'Klausur', 'Uni', 'Studium', 'Student', 'Ausbildung', 'Azubi', 'Prüfung', 'Berufsschule', 'Ausbilder'])
      expect(NOT_ICP.test(`Bro, ${w} morgen`)).toBe(true)
    // the reference's own line is out
    expect(NOT_ICP.test('Bro konzentriere dich lieber auf deine Ausbildung, wir haben bald Prüfung.')).toBe(true)
    for (const t of [...QUOTES, ...FLEXES, ...CTAS].map((x) => x.text)) expect(t).not.toMatch(NOT_ICP)
    for (const st of stories) expect(allText(st)).not.toMatch(NOT_ICP)
  })
  test('the business is always "High-Ticket Sales", never just "Sales"', () => {
    for (const t of [...QUOTES, ...FLEXES, ...CTAS].map((x) => x.text)) expect(badSales(t)).toBe(false)
    expect(badSales('Ich mache Sales')).toBe(true)
    expect(badSales('High Ticket Sales')).toBe(true)
    expect(stories.some((st) => st.slides.join(' ').includes('High-Ticket Sales'))).toBe(true)
  })
  test('the shape: 🗣️ quote, the answer, the proof beat (4 slides) or not (3), START CTA; short lines', () => {
    for (const st of stories) {
      expect([3, 4]).toContain(st.slides.length)
      expect(st.roles).toHaveLength(st.slides.length)
      expect(st.slides[0]).toMatch(/^„[^“]+“$/u) // no emoji: rendered as a blue dot (2026-11-30)
      expect(FLEXES.map((f) => f.text)).toContain(st.slides[1])
      if (st.slides.length === 4) {
        expect(st.roles[2]).toBe('proof')
        expect(BEATS).toContain(st.slides[2])
      }
      expect(st.slides.at(-1)).toMatch(/„START“/)
      expect(lintViral(st.slides)).toEqual([]) // 3-6 slides, at most 14 words each, no DM slide
      for (const s of st.slides) for (const line of s.split('\n')) expect(line.length).toBeLessThanOrEqual(40)
      expect(allText(st)).not.toMatch(/teil 2|part 2|folg/i)
    }
  })
  test('the answer fits who is talking (Bro for colleagues, Sie for the boss)', () => {
    for (const st of stories) {
      const q = QUOTES.find((x) => st.slides[0].includes(x.text))
      const f = FLEXES.find((x) => x.text === st.slides[1])
      expect(f.groups.includes('*') || f.groups.includes(q.group)).toBe(true)
    }
  })
  test('variety across seeds: many lines, answers, all CTAs, both lengths', () => {
    const quotes = new Set(stories.map((st) => st.slides[0]))
    const flexes = new Set(stories.map((st) => st.slides[1]))
    const ctas = new Set(stories.map((st) => st.slides.at(-1)))
    expect(quotes.size).toBeGreaterThanOrEqual(10)
    expect(flexes.size).toBeGreaterThanOrEqual(7)
    expect(ctas.size).toBe(CTAS.length)
    expect(new Set(stories.map((st) => st.slides.length))).toEqual(new Set([3, 4]))
    expect(new Set(stories.map((st) => st.id)).size).toBeGreaterThanOrEqual(50)
    expect(makeDoubter(5).id).toBe(makeDoubter(5).id) // one job always gives the same story
  })
  test('what another person got comes last; skip gives the next story', () => {
    const first = makeDoubter(42)
    expect(makeDoubter(42, counts({}, { [first.id]: 1 })).id).not.toBe(first.id)
    expect(makeDoubter(42, null, 1).id).not.toBe(first.id)
  })
  test('a line this customer already had is not the next one', () => {
    const first = makeDoubter(7)
    expect(makeDoubter(7, counts({ [first.id]: 1 })).slides[0]).not.toBe(first.slides[0])
  })
  test('every second order is a doubter slideshow, every one when the bank is empty', () => {
    const share = SEEDS.filter((s) => wantsDoubter(s, true)).length / SEEDS.length
    expect(share).toBeGreaterThan(0.3)
    expect(share).toBeLessThan(0.7)
    for (const s of SEEDS) expect(wantsDoubter(s, false)).toBe(true)
  })
})

describe('doubter photos', () => {
  const meta = {
    m1: { tags: ['geld', 'dashboard', 'app'], money: true, catchy: -3 },
    m2: { tags: ['verkauf', 'app'], money: true, catchy: 0 },
    dubai: { tags: ['dubai', 'pool', 'lifestyle'], catchy: 18 },
    sea: { tags: ['sea', 'sunset'], catchy: 14 },
    selfie: { tags: ['selfie', 'discipline'], catchy: -1 },
    city: { tags: ['lifestyle', 'city'], catchy: 4 },
    desk: { tags: ['desk', 'start', 'everyday'], catchy: -12 },
    dark: { tags: ['dubai'], catchy: 10, skip: 'zu dunkel' },
  }
  const lib = Object.keys(meta).map((id) => ({ id, kind: 'image' })).concat([{ id: 'clip', kind: 'video' }])
  const four = makeDoubter(SEEDS.find((s) => makeDoubter(s).slides.length === 4))
  const three = makeDoubter(SEEDS.find((s) => makeDoubter(s).slides.length === 3))

  test('the proof slide (or the answer in the short form) always gets a money photo, no other slide does', () => {
    for (const st of [four, three]) {
      for (let seed = 1; seed < 40; seed++) {
        const ids = pickDoubterPhotos(lib, counts(), seed, st, meta)
        expect(ids).toHaveLength(st.slides.length)
        expect(new Set(ids).size).toBe(ids.length)
        ids.forEach((id, i) => expect(isMoney(meta[id])).toBe(i === moneySlide(st)))
        expect(ids).not.toContain('dark')
        expect(ids).not.toContain('clip')
      }
    }
    expect(moneySlide(four)).toBe(2)
    expect(moneySlide(three)).toBe(1)
  })
  test('the first photo is a catchy one, never the dull desk shot', () => {
    for (let seed = 1; seed < 40; seed++) {
      const [hook] = pickDoubterPhotos(lib, counts(), seed, four, meta)
      expect(hook).not.toBe('desk')
      expect(meta[hook].catchy).toBeGreaterThanOrEqual(-1)
    }
    // the catchiest two win as long as this customer has not had them
    const hooks = new Set(Array.from({ length: 30 }, (_, s) => pickDoubterPhotos(lib, counts(), s, four, meta)[0]))
    expect(hooks.has('dubai') || hooks.has('sea')).toBe(true)
    expect([...hooks].every((h) => ['dubai', 'sea', 'city', 'selfie'].includes(h))).toBe(true)
    const [fresh] = pickDoubterPhotos(lib, counts({ dubai: 3, sea: 3 }), 1, four, meta)
    expect(['dubai', 'sea']).not.toContain(fresh)
  })
  test('a money screenshot (its own text) never sits under the answer, only under the wordless proof slide', () => {
    const shots = { ...meta, m2: { ...meta.m2, tags: [...meta.m2.tags, 'screenshot'] } }
    for (let seed = 1; seed < 40; seed++) expect(pickDoubterPhotos(lib, counts(), seed, three, shots)[1]).toBe('m1')
    const proofs = new Set(Array.from({ length: 40 }, (_, s) => pickDoubterPhotos(lib, counts(), s, four, shots)[2]))
    expect(proofs).toEqual(new Set(['m1', 'm2']))
  })
  test('no money photo in the folder: no doubter slideshow (null)', () => {
    expect(pickDoubterPhotos(lib.filter((it) => !it.id.startsWith('m')), counts(), 1, four, meta)).toBeNull()
  })
  test('the real photo list has readable money photos and catchy first-slide photos', () => {
    const real = loadSlidePhotos()
    const money = Object.values(real).filter((e) => e.money)
    expect(money.length).toBeGreaterThanOrEqual(3)
    for (const e of money) expect(e.tags.some((t) => ['geld', 'dashboard', 'fuenfstellig', 'verkauf', 'app'].includes(t))).toBe(true)
    const libReal = Object.keys(real).map((id) => ({ id, kind: 'image' }))
    const ids = pickDoubterPhotos(libReal, counts(), 3, four, real)
    expect(real[ids[2]].money).toBe(true)
    expect(real[ids[0]].catchy).toBeGreaterThan(8)
  })
})

describe('doubter sound and render', () => {
  test('a viral music sound (no speech), long enough, with its TikTok link in sound.txt', () => {
    const sounds = [
      { id: '1', name: 'talk', speech: true, dur: 30, views: 1e6 },
      { id: '2', name: 'short', speech: false, dur: 6, views: 1e6 },
      { id: '3', name: 'We Do What We Want', artist: 'Alan', speech: false, dur: 23, views: 10 },
    ]
    for (let s = 0; s < 10; s++) expect(pickDoubterSound(s, sounds, 4).id).toBe('3')
    expect(pickDoubterSound(1, [], 4)).toBeNull()
    const real = loadSounds()
    if (real.length) expect(pickDoubterSound(9, real, 4).speech).toBe(false)
    const note = soundNote(sounds[2])
    expect(note).toMatch(/We Do What We Want/)
    expect(note).toMatch(/^https:\/\/www\.tiktok\.com\/music\/.+-3$/m)
    const files = unzipSync(zipSlides([], 'c', { 'sound.txt': note, 'empty.txt': '' }))
    expect(Object.keys(files).sort()).toEqual(['caption.txt', 'sound.txt'])
  })

  /** Rows (share of the height) with white text pixels. */
  async function textRows(png) {
    const { createCanvas, loadImage } = await import('@napi-rs/canvas')
    const img = await loadImage(png)
    const g = createCanvas(img.width, img.height).getContext('2d')
    g.drawImage(img, 0, 0)
    const { data } = g.getImageData(0, 0, img.width, img.height)
    const rows = []
    for (let y = 0; y < img.height; y++) {
      let n = 0
      for (let x = 0; x < img.width; x += 2) {
        const i = (y * img.width + x) * 4
        if (data[i] > 240 && data[i + 1] > 240 && data[i + 2] > 240) n++
      }
      if (n > 3) rows.push(y / img.height)
    }
    return rows
  }
  test('every slide centred (no headline on top) and bigger than the bank slideshows', async () => {
    expect(DOUBTER_SIZE).toBeGreaterThan(SLIDE_LAYOUT.size)
    const st = makeDoubter(SEEDS.find((s) => makeDoubter(s).slides[2] === '•••'))
    const pngs = await renderSlides(st.slides, [], { size: st.size })
    for (const p of pngs) {
      const rows = await textRows(p)
      expect(rows.length).toBeGreaterThan(10)
      expect(Math.abs((Math.min(...rows) + Math.max(...rows)) / 2 - 0.5)).toBeLessThan(0.03)
    }
    const [small] = await renderSlides([st.slides[1]], [])
    const [big] = await renderSlides([st.slides[1]], [], { size: st.size })
    expect((await textRows(big)).length).toBeGreaterThan((await textRows(small)).length * 1.1)
  }, 30_000)
})
