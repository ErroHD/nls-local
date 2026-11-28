// Contrast captions and newest-first material (user 2026-11-09).
import { describe, expect, it } from 'vitest'
import { bandMean, LIGHT_AT, markLight } from './contrast.mjs'
import { CAP_LOOKS, CONTRAST_LOOKS, applyCapLook, pickCapLook, pickStoryLook, STORY_LOOKS, STORY_VARIANTS } from './caption-fx.mjs'
import { driveTime, rank } from './select.mjs'

const W = 54
const H = 96
const frame = (topLuma, bottomLuma) => Uint8Array.from({ length: W * H }, (_, i) => (Math.floor(i / W) < H / 2 ? topLuma : bottomLuma))

describe('bright background under captions', () => {
  it('band mean reads the rows asked for', () => {
    expect(bandMean(frame(10, 240), 0.6, 0.7)).toBe(240)
    expect(bandMean(frame(10, 240), 0.1, 0.2)).toBe(10)
  })
  it('a caption over a bright band turns black, one over a dark band stays white', async () => {
    const frames = Array.from({ length: 40 }, () => frame(20, 230)) // dark top half, bright bottom half
    const scenes = [
      { caption: true, start: 1, end: 2, y: 0.66, full: true, flat: true },
      { caption: true, start: 3, end: 4, y: 0.2, full: true, flat: true },
      { type: 'balanceCard', start: 1, end: 3 },
    ]
    expect(await markLight('', scenes, { frames })).toBe(1)
    expect(scenes[0].light).toBe(true)
    expect(scenes[0].ink).toBe('#111111')
    expect(scenes[1].light).toBeUndefined()
    expect(LIGHT_AT).toBeGreaterThan(128)
  })
})

describe('caption looks', () => {
  it('four caption systems, the 08.11 look first, at least six key colours and four faces', () => {
    expect(CAP_LOOKS[0]).toMatchObject({ name: 'gelb', system: 'slide', keyInk: '#FFD43B', motion: 'slide', y: 0.5 })
    expect(new Set(CAP_LOOKS.map((l) => l.system))).toEqual(new Set(['slide', 'snap', 'karaoke', 'line']))
    expect(new Set(CAP_LOOKS.map((l) => l.keyInk)).size).toBeGreaterThanOrEqual(6)
    expect(new Set(CAP_LOOKS.map((l) => l.font ?? 'inter')).size).toBeGreaterThanOrEqual(4)
    for (const l of CONTRAST_LOOKS) expect(l.contrast).toBe(true)
  })
  it('five videos in a row: every one differs from the one before in system, colour and face', () => {
    const recent = []
    for (let i = 0; i < 5; i++) recent.push(pickCapLook(98_765 + i * 104_729, recent).name)
    const looks = recent.map((n) => CAP_LOOKS.find((l) => l.name === n))
    expect(new Set(recent).size).toBe(5)
    for (let i = 1; i < 5; i++) {
      expect(looks[i].system).not.toBe(looks[i - 1].system)
      expect(looks[i].keyInk).not.toBe(looks[i - 1].keyInk)
      expect(looks[i].font ?? 'inter').not.toBe(looks[i - 1].font ?? 'inter')
    }
  })
  it('never one of the last three looks, never the system of the video before', () => {
    const recent = ['gelb', 'snap-gelb', 'kontrast-lime']
    for (let seed = 0; seed < 30; seed++) {
      const l = pickCapLook(seed, recent)
      expect(recent).not.toContain(l.name)
      expect(l.system).not.toBe('line')
    }
  })
  it('one look for every caption of a video; nothing strobes', () => {
    const caps = Array.from({ length: 6 }, (_, i) => ({ caption: true, start: i, end: i + 1 }))
    const out = applyCapLook(caps, CAP_LOOKS.find((l) => l.system === 'snap'))
    expect(new Set(out.map((c) => c.motion))).toEqual(new Set(['cut']))
    expect(out.some((c) => c.strobe)).toBe(false)
    const k = applyCapLook(caps, CAP_LOOKS.find((l) => l.system === 'karaoke'))
    expect(k.every((c) => c.karaoke && c.dim === 0.55)).toBe(true)
  })
  it('the look reaches the caption scene (face, layout, frame, spacing)', () => {
    const [c] = applyCapLook([{ caption: true }], CONTRAST_LOOKS[0])
    expect(c).toMatchObject({ contrast: true, flat: true, full: true, font: 'montI', track: 0, keyInk: '#BEF843' })
  })
})

describe('newest Drive material first', () => {
  const now = new Date(2026, 10, 9)
  it('reads the folder listing dates', () => {
    expect(new Date(driveTime('Nov 6', now)).getDate()).toBe(6)
    expect(new Date(driveTime('11/13/25', now)).getFullYear()).toBe(2025)
    expect(driveTime('10:42 AM', now)).toBe(now.getTime())
    expect(new Date(driveTime('Dec 20', now)).getFullYear()).toBe(2025) // would lie ahead this year
    expect(driveTime('?', now)).toBe(0)
  })
  it('among equally used items the newest upload wins', () => {
    const counts = { mine: new Map(), all: new Map() }
    const items = [{ id: 'a', modified: 'Sep 20' }, { id: 'b', modified: 'Nov 7' }, { id: 'c', modified: 'Oct 1' }]
    expect(rank(items, counts, () => 0.5)[0].id).toBe('b')
    counts.mine.set('b', 2)
    expect(rank(items, counts, () => 0.5)[0].id).toBe('c')
  })
})

describe('opening number (user 2026-11-10)', () => {
  it('slot roll: ticks, clacks and a jingle, never clipping', async () => {
    const { slotRoll } = await import('./slotsfx.mjs')
    const { samples, duration } = slotRoll({ locks: [1, 1.08, 1.16, 1.24] })
    expect(duration).toBeCloseTo(1.24 + 0.03 + 0.9, 1)
    let peak = 0
    for (const v of samples) peak = Math.max(peak, Math.abs(v))
    expect(peak).toBeGreaterThan(0.1)
    expect(peak).toBeLessThanOrEqual(0.9001)
  })
  it('a first word stamped seconds late: the voice and the word start at the first sound', async () => {
    const { speechSpans } = await import('./voicecut.mjs')
    const words = [{ w: '2.595€.', s: 3.02, e: 3.9 }, { w: 'Das', s: 4.16, e: 4.44 }]
    const energy = { firstSound: () => 0.25, loudShare: (a, b) => (a < 2.5 && b > 0.3 ? 0.8 : 0), quietBefore: (t) => t, quietAfter: (t) => t }
    const r = speechSpans(words, { energy })
    expect(r.spans[0].a).toBeLessThan(0.2)
    expect(r.words[0].s).toBeLessThan(0.2)
  })
})

describe('sentences without full stops (user 2026-11-10)', () => {
  it('a long comma-only "sentence" is split, at commas, into pieces his graphics can use', async () => {
    const { sentencesOf } = await import('./erik.mjs')
    const words = Array.from({ length: 60 }, (_, i) => ({ w: i % 10 === 9 ? `wort${i},` : `wort${i}`, s: i * 0.3, e: i * 0.3 + 0.25 }))
    const ss = sentencesOf(words)
    expect(ss.length).toBeGreaterThanOrEqual(3)
    expect(ss.every((x) => x.words.length >= 6 && x.words.length <= 22)).toBe(true)
    expect(ss.flatMap((x) => x.words).length).toBe(60)
    expect(ss.slice(0, -1).every((x) => /,$/.test(x.words.at(-1).w))).toBe(true)
  })
  it('normal sentences stay as they are', async () => {
    const { sentencesOf } = await import('./erik.mjs')
    const ss = sentencesOf([{ w: 'Hallo', s: 0, e: 0.3 }, { w: 'Leute.', s: 0.3, e: 0.6 }, { w: 'Los.', s: 0.8, e: 1 }])
    expect(ss.map((x) => x.text)).toEqual(['Hallo Leute.', 'Los.'])
  })
})

describe('denied amounts (user 2026-11-10: a balance counted to 10.000 € under "keine 10k")', () => {
  it('kein / nicht / nie before an amount blocks its graphic', async () => {
    const { negatedAmount } = await import('./erik.mjs')
    expect(negatedAmount('ich verspreche dir jetzt keine 10k im ersten Monat')).toBe(true)
    expect(negatedAmount('nicht mal 500 Euro verdient')).toBe(true)
    expect(negatedAmount('Ich habe 18.732 Euro gemacht')).toBe(false)
    expect(negatedAmount('612 Euro an einem Dienstag')).toBe(false)
  })
})

describe('storytelling captions', () => {
  it('K1 variants; the next video has another face, a colour not of the last two, never a repeat', () => {
    expect(STORY_VARIANTS.length).toBe(60)
    for (const l of STORY_VARIANTS) {
      expect(l.system).toBe('slide')
    }
    const names = []
    for (let i = 0; i < 10; i++) names.push(pickStoryLook(7 + i * 7919, names).name)
    expect(new Set(names).size).toBe(10)
    const v = names.map((n) => STORY_VARIANTS.find((l) => l.name === n))
    for (let i = 1; i < v.length; i++) {
      expect(v[i].face).not.toBe(v[i - 1].face)
      expect(v[i].shade).not.toBe(v[i - 1].shade)
      if (i > 1) expect(v[i].shade).not.toBe(v[i - 2].shade)
    }
    void STORY_LOOKS
    void CAP_LOOKS
  })
})
