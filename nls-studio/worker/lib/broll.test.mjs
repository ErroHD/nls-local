import { describe, expect, test } from 'vitest'
import { planBroll } from './broll.mjs'

const S = (id, text) => ({ id, text, dropped: false })
const sentences = [
  S('t:0', 'Ich zeig dir heute was'),
  S('t:1', 'Früher war ich ganz normaler Azubi'),
  S('t:2', 'Dann habe ich angefangen'),
  S('t:3', 'Diesen Monat habe ich 5000 Euro gemacht'),
  S('t:4', 'Und das alles vom Laptop'),
  S('t:5', 'Schreib mir SKILL'),
]
const clips = [
  { id: 'old1', categories: ['vergangenheit'] },
  { id: 'old2', categories: ['vergangenheit'] },
  { id: 'money1', categories: ['geld'] },
  { id: 'money2', categories: ['geld'] },
  { id: 'lap1', categories: ['arbeit'] },
  { id: 'n1', categories: ['alltag'] },
  { id: 'n2', categories: ['alltag'] },
  { id: 'n3', categories: ['alltag'] },
]

describe('planBroll', () => {
  test('the hook sentence keeps the face', () => {
    expect(planBroll(sentences, clips, { seed: 1 })['t:0']).toBeUndefined()
  })
  test('a past sentence gets an old clip, a money sentence a money clip', () => {
    const p = planBroll(sentences, clips, { seed: 1 })
    expect(p['t:1']).toMatch(/^old/)
    expect(p['t:3']).toMatch(/^money/)
  })
  test('no clip is used twice in one video', () => {
    const ids = Object.values(planBroll(sentences, clips, { seed: 3 }))
    expect(new Set(ids).size).toBe(ids.length)
  })
  test('never two b-roll sentences directly after each other', () => {
    const p = planBroll(sentences, clips, { seed: 5 })
    const idx = sentences.map((s, i) => (p[s.id] ? i : -1)).filter((i) => i >= 0)
    for (let i = 1; i < idx.length; i++) expect(idx[i] - idx[i - 1]).toBeGreaterThan(1)
  })
  test('dense mode (capped b-roll): b-roll may follow b-roll and most sentences get one', () => {
    let total = 0
    for (let seed = 1; seed < 30; seed++) total += Object.keys(planBroll(sentences, clips, { seed, dense: true })).length
    let sparse = 0
    for (let seed = 1; seed < 30; seed++) sparse += Object.keys(planBroll(sentences, clips, { seed })).length
    expect(total).toBeGreaterThan(sparse)
    expect(planBroll(sentences, clips, { seed: 1, dense: true })['t:0']).toBeUndefined() // hook keeps the face
  })
  test('a neutral sentence never gets an old clip', () => {
    const neutral = [S('a', 'Hallo'), S('b', 'Und dann ging es weiter'), S('c', 'Hallo nochmal'), S('d', 'Und so weiter')]
    for (let seed = 1; seed < 20; seed++) {
      for (const id of Object.values(planBroll(neutral, clips, { seed }))) expect(id).not.toMatch(/^old/)
    }
  })
  test('a different seed gives a different selection', () => {
    const many = Array.from({ length: 12 }, (_, i) => S(`x:${i}`, i % 2 ? 'Und dann ging es weiter' : 'Ok'))
    const pool = Array.from({ length: 10 }, (_, i) => ({ id: `n${i}`, categories: ['alltag'] }))
    expect(JSON.stringify(planBroll(many, pool, { seed: 1 }))).not.toBe(JSON.stringify(planBroll(many, pool, { seed: 2 })))
  })
  test('rarely used clips come first', () => {
    const p = planBroll([S('a', 'Hook'), S('b', '5000 Euro gemacht')], clips, { seed: 1, usage: { money1: 9, money2: 0 } })
    expect(p.b).toBe('money2')
  })
  test('dropped sentences are skipped', () => {
    const p = planBroll([S('a', 'Hook'), { ...S('b', '5000 Euro'), dropped: true }], clips, { seed: 1 })
    expect(p.b).toBeUndefined()
  })
})

import { brollEdits, seedOf } from './broll.mjs'

describe('brollEdits (what the worker sends to the Studio)', () => {
  const project = {
    sentences: [
      { id: 'take:0', text: 'Hey', dropped: false, brollId: null, auto: true },
      { id: 'take:1', text: 'Diesen Monat 5000 Euro gemacht', dropped: false, brollId: null, auto: true },
      { id: 'take:2', text: 'Versprecher', dropped: true, manualDrop: true, brollId: null, auto: true },
    ],
  }
  const library = [
    { id: 'G1', title: 'IMG_1.mov', kind: 'video' },
    { id: 'A1', title: 'Alter Clip von mir.mov', kind: 'video' },
    { id: 'IMG', title: 'foto.jpg', kind: 'image' },
  ]
  const catalog = { 'img_1.mov': ['geld'] }

  test('sends manual rows (auto:false) and keeps dropped flags', () => {
    const { edits, clipIds } = brollEdits(project, library, catalog, {}, 7)
    expect(clipIds).toEqual(['G1'])
    expect(edits.sentences).toContainEqual({ id: 'take:1', brollId: 'G1', auto: false, dropped: false })
    expect(edits.sentences).toContainEqual({ id: 'take:2', brollId: null, auto: true, dropped: true, manualDrop: true })
  })
  test('only video clips are candidates', () => {
    const { clipIds } = brollEdits(project, library, catalog, {}, 7)
    expect(clipIds).not.toContain('IMG')
  })
})

describe('seedOf', () => {
  test('stable per job, different between jobs', () => {
    expect(seedOf('job-a')).toBe(seedOf('job-a'))
    expect(seedOf('job-a')).not.toBe(seedOf('job-b'))
  })
})

describe('planStory', () => {
  const clips = [
    { id: 'old1', categories: ['vergangenheit'] },
    { id: 'old2', categories: ['vergangenheit'] },
    { id: 'cash', categories: ['geld'] },
    { id: 'car', categories: ['luxus'] },
    { id: 'n1', categories: ['alltag'] },
    { id: 'n2', categories: ['alltag'] },
    { id: 'n3', categories: ['alltag'] },
  ]
  const sentences = [
    { id: 'a', text: 'Heute zeige ich dir alles.' },
    { id: 'b', text: 'Früher war ich in der Ausbildung.' },
    { id: 'c', text: 'Damals hatte ich nichts.' },
    { id: 'd', text: 'Jetzt verdiene ich 5000 Euro.' },
    { id: 'e', text: 'Mit meinem Lambo fahre ich ins Büro.' },
    { id: 'f', text: 'Und das kannst du auch.' },
  ]
  test('every sentence gets a clip; old clips only on the past; topics matched; no repeats', async () => {
    const { planStory } = await import('./broll.mjs')
    const plan = planStory(sentences, clips, { seed: 3 })
    expect(Object.keys(plan)).toHaveLength(6)
    expect(['old1', 'old2']).toContain(plan.b)
    expect(['old1', 'old2']).toContain(plan.c)
    for (const k of ['a', 'd', 'e', 'f']) expect(plan[k]).not.toMatch(/^old/)
    expect(plan.d).toBe('cash')
    expect(plan.e).toBe('car')
    expect(new Set(Object.values(plan)).size).toBe(6)
  })
})

describe('sparse b-roll (Just cut, Benya 2026-11-14: "viel zu viele Clips")', () => {
  test('a clip only on topic sentences, at least four sentences apart', () => {
    const sentences = Array.from({ length: 16 }, (_, i) => ({ id: 's' + i, text: i % 2 ? 'Ich habe Geld verdient mit meinem Auto.' : 'Und dann war das so.' }))
    const clips = Array.from({ length: 20 }, (_, i) => ({ id: 'c' + i, categories: ['geld', 'auto', 'luxus'] }))
    const plan = planBroll(sentences, clips, { seed: 3, sparse: true })
    const idx = Object.keys(plan).map((id) => Number(id.slice(1))).sort((a, b) => a - b)
    expect(idx.length).toBeGreaterThan(0)
    expect(idx.length).toBeLessThanOrEqual(4)
    for (let i = 1; i < idx.length; i++) expect(idx[i] - idx[i - 1]).toBeGreaterThanOrEqual(4)
  })
})

test('a quick run of four clips now and then, never in every video', async () => {
  const { planBroll, BURST } = await import('./broll.mjs')
  const sentences = Array.from({ length: 12 }, (_, i) => ({ id: `s${i}`, text: i % 4 === 1 ? 'Wir reisen um die ganze Welt' : 'und dann', start: i * 2, end: i * 2 + 1.9 }))
  const clips = Array.from({ length: 10 }, (_, i) => ({ id: `c${i}`, categories: ['reisen'] }))
  let runs = 0
  for (let seed = 1; seed <= 200; seed++) {
    const plan = planBroll(sentences, clips, { seed, sparse: true })
    const keys = Object.keys(plan).filter((k) => k.startsWith(BURST))
    expect(keys.length).toBeLessThanOrEqual(1)
    if (keys.length) {
      runs++
      expect(plan[keys[0]].length).toBe(3)
      expect(new Set([plan[keys[0].slice(BURST.length)], ...plan[keys[0]]]).size).toBe(4)
    }
  }
  expect(runs).toBeGreaterThan(40)
  expect(runs).toBeLessThan(130)
})
