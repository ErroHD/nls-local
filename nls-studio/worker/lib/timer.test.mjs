import { describe, expect, test } from 'vitest'
import { berlinDay, isDue } from './timer.mjs'

describe('isDue', () => {
  test('never ran: due', () => expect(isDue(0, 1_000, 600_000)).toBe(true))
  test('before the interval: not due', () => expect(isDue(1_000, 1_000 + 599_999, 600_000)).toBe(false))
  test('after the interval: due again', () => expect(isDue(1_000, 1_000 + 600_000, 600_000)).toBe(true))
})

describe('berlinDay', () => {
  test('23:30 UTC in winter is already the next Berlin day', () => {
    expect(berlinDay(Date.parse('2026-11-10T23:30:00Z'))).toBe('2026-11-11')
  })
  test('22:30 UTC in summer is already the next Berlin day', () => {
    expect(berlinDay(Date.parse('2026-07-10T22:30:00Z'))).toBe('2026-07-11')
  })
  test('midday stays the same day', () => {
    expect(berlinDay(Date.parse('2026-11-10T12:00:00Z'))).toBe('2026-11-10')
  })
})
