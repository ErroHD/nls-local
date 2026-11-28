import { describe, it, expect } from 'vitest'
import { spreadStyles } from './erikvary.mjs'

describe('spreadStyles', () => {
  it('gives a repeated verdict style a fresh one and turns a second calendar into a toast', () => {
    const s = [
      { type: 'verdict', style: 'tape', start: 5, end: 7 },
      { type: 'chatToast', kind: 'calendar', start: 10, end: 12 },
      { type: 'verdict', style: 'tape', start: 40, end: 42 },
      { type: 'chatToast', kind: 'calendar', start: 50, end: 52 },
      { caption: true, start: 0, end: 60 },
    ]
    spreadStyles(s, 3)
    expect(s[0].style).toBe('tape')
    expect(s[2].style).not.toBe('tape')
    expect(s[1].kind).toBe('calendar')
    expect(s[3].kind).toBe('toast')
  })
  it('keeps one style across the lines of a stacked title', () => {
    const s = [
      { type: 'titleSlam', style: 'box', start: 3, end: 5 },
      { type: 'titleSlam', style: 'box', start: 10, end: 12 },
      { type: 'titleSlam', style: 'mask', start: 10.4, end: 12 },
    ]
    spreadStyles(s, 1)
    expect(s[1].style).not.toBe('box')
    expect(s[2].style).toBe(s[1].style)
  })
})
