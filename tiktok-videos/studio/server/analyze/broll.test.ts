import { describe, expect, it } from 'vitest'
import type { SentenceRow } from '../../shared/types'
import { matchesKeyword, planShots, type PoolItem } from './broll'

const row = (i: number, start: number, end: number, text: string, extra: Partial<SentenceRow> = {}): SentenceRow => ({
  id: `vo:${i}`, sourceId: 'vo', start, end, text, brollId: null, auto: true, dropped: false, ...extra,
})
const pool: PoolItem[] = [
  { id: 'a', kind: 'video', duration: 10, oldLife: false },
  { id: 'b', kind: 'video', duration: 1, oldLife: false },
  { id: 'c', kind: 'image', duration: 0, oldLife: false },
  { id: 'old', kind: 'video', duration: 8, oldLife: true },
]
const opts = { beat: 2.5, keywords: ['früher', 'altes leben'] }
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)

describe('planShots', () => {
  const rows = [row(0, 0.3, 4, 'Heute läuft es'), row(1, 4.2, 9, 'Früher war ich pleite'), row(2, 9.5, 12, 'Und jetzt')]
  const { shots, firstClip } = planShots(rows, 12.4, pool, opts)

  it('covers the whole voiceover without gaps', () => {
    expect(sum(shots.map((s) => s.duration))).toBeCloseTo(12.4, 6)
  })

  it('uses old-life clips for keyword sentences', () => {
    expect(firstClip[1]).toBe('old')
  })

  it('never repeats the same clip back to back when the pool allows', () => {
    for (let i = 1; i < shots.length; i++) expect(shots[i].sourceId).not.toBe(shots[i - 1].sourceId)
  })

  it('cuts long sentences into beat-sized shots', () => {
    expect(shots.length).toBeGreaterThanOrEqual(5)
  })

  it('advances through a video instead of reusing its start', () => {
    const fromA = shots.filter((s) => s.sourceId === 'a')
    if (fromA.length > 1) expect(fromA[1].start).toBeGreaterThan(fromA[0].start)
  })

  it('honours a manual choice', () => {
    const manual = [row(0, 0, 5, 'Heute', { auto: false, brollId: 'c' })]
    const plan = planShots(manual, 5, pool, opts)
    expect(plan.shots.every((s) => s.sourceId === 'c')).toBe(true)
  })

  it('fills the timeline even without sentences', () => {
    expect(sum(planShots([], 6, pool, opts).shots.map((s) => s.duration))).toBeCloseTo(6, 6)
  })

  it('refuses an empty pool', () => {
    expect(() => planShots(rows, 12, [], opts)).toThrow(/Pool/)
  })

  it('matches keywords case-insensitively', () => {
    expect(matchesKeyword('Mein ALTES Leben war hart', opts.keywords)).toBe(true)
    expect(matchesKeyword('Heute', opts.keywords)).toBe(false)
  })

  describe('with a sentence plan (auto: false + brollId per sentence)', () => {
    const long: PoolItem = { id: 'long', kind: 'video', duration: 30, oldLife: false }
    const short: PoolItem = { id: 'short', kind: 'video', duration: 1.2, oldLife: false }
    const planned = [
      row(0, 0, 3, 'Heute läuft es', { auto: false, brollId: 'long' }),
      row(1, 3.2, 7, 'Früher war ich pleite', { auto: false, brollId: 'short' }),
      row(2, 7.5, 10, 'Und jetzt'),
    ]
    const plan = (seed: number) => planShots(planned, 10.6, pool, { ...opts, seed, extra: [long, short] })

    it('shows a long clip as one shot for its sentence, from a seeded offset inside the clip', () => {
      const { shots, firstClip } = plan(1)
      expect(shots[0]).toMatchObject({ sourceId: 'long', kind: 'video', duration: 3.2 })
      expect(shots[0].start).toBeGreaterThanOrEqual(0)
      expect(shots[0].start + shots[0].duration).toBeLessThanOrEqual(30)
      expect(plan(1).shots[0].start).toBe(shots[0].start)
      const offsets = new Set([1, 2, 3, 4, 5].map((seed) => plan(seed).shots[0].start))
      expect(offsets.size).toBeGreaterThan(2)
      expect(firstClip.slice(0, 2)).toEqual(['long', 'short'])
    })

    it('plays a short clip once from its start, then falls back to the next pool clip', () => {
      const { shots } = plan(1)
      const starts = shots.map((_, k) => sum(shots.slice(0, k).map((s) => s.duration)))
      // sentence 1 owns 3.2–7.5 s
      const mine = shots.filter((_, k) => starts[k] >= 3.2 - 1e-6 && starts[k] < 7.5 - 1e-6)
      expect(mine[0]).toMatchObject({ sourceId: 'short', start: 0, duration: 1.2 })
      expect(mine.length).toBeGreaterThan(1)
      expect(mine.slice(1).every((s) => s.sourceId !== 'short' && s.sourceId !== 'old')).toBe(true)
      expect(sum(mine.map((s) => s.duration))).toBeCloseTo(4.3, 6)
    })

    it('still covers the whole timeline and plans unplanned sentences from the pool', () => {
      const { shots } = plan(2)
      expect(sum(shots.map((s) => s.duration))).toBeCloseTo(10.6, 6)
      expect(shots.at(-1)!.sourceId).not.toBe('long')
      expect(['a', 'b', 'c']).toContain(shots.at(-1)!.sourceId)
    })

    it('ignores a planned clip it cannot resolve', () => {
      const missing = [row(0, 0, 5, 'Heute', { auto: false, brollId: 'gibt-es-nicht' })]
      expect(planShots(missing, 5, pool, opts).shots.every((s) => ['a', 'b', 'c'].includes(s.sourceId))).toBe(true)
    })

    it('leaves the round-robin plan untouched when no sentence is planned', () => {
      const rows = [row(0, 0.3, 4, 'Heute läuft es'), row(1, 4.2, 9, 'Früher war ich pleite'), row(2, 9.5, 12, 'Und jetzt')]
      expect(planShots(rows, 12.4, pool, { ...opts, seed: 99, extra: [long] })).toEqual(planShots(rows, 12.4, pool, opts))
    })
  })
})
