import { describe, it, expect } from 'vitest'
import { planSpeakerCam, end } from './speakercam.mjs'
import { planVideoFx } from './videofx.mjs'

const words = []
let t = 0.3
for (let i = 0; i < 180; i++) {
  words.push({ text: i % 9 ? 'und' : i % 18 ? 'Unternehmen' : '4.800', start: t, end: t + 0.25 })
  t += 0.33
}
describe('speaker camera (references 2026-11-14)', () => {
  const blocked = [[0.3, 3.6], [20, 22.5], [40, 42.5]]
  const mv = planSpeakerCam({ words, duration: 60, blocked, seed: 5 })
  it('settles back in after every full-screen graphic', () => {
    for (const [, b] of blocked) expect(mv.some((m) => m.kind === 'settle' && Math.abs(m.t0 - b) < 0.01)).toBe(true)
  })
  it('never moves under a full-screen graphic, moves never overlap', () => {
    for (const m of mv.filter((x) => x.kind !== 'settle')) for (const [a, b] of blocked) expect(m.t0 < b && end(m) > a).toBe(false)
    const s = [...mv].sort((a, b) => a.t0 - b.t0)
    for (let i = 1; i < s.length; i++) expect(s[i].t0).toBeGreaterThanOrEqual(end(s[i - 1]) - 1e-6)
  })
  it('is never still for more than ~2.5 s outside the graphics', () => {
    const s = [...mv].sort((a, b) => a.t0 - b.t0)
    for (let i = 1; i < s.length; i++) {
      const gap = s[i].t0 - end(s[i - 1])
      if (!blocked.some(([a, b]) => a < s[i].t0 && b > end(s[i - 1]))) expect(gap).toBeLessThanOrEqual(2.6)
    }
  })
  it('punches 1.22-1.32 on stressed words, breathes 1.08-1.20', () => {
    for (const m of mv.filter((x) => x.kind === 'snap')) expect(m.amp).toBeGreaterThanOrEqual(0.22)
    for (const m of mv.filter((x) => x.kind === 'breath')) expect(m.amp).toBeLessThanOrEqual(0.2)
    expect(mv.filter((x) => x.kind === 'snap').length).toBeGreaterThan(2)
  })
  it('turns into a camera expression', () => {
    const fx = planVideoFx({ duration: 60, width: 1080, height: 1920, fps: 30, cuts: [], moves: mv, pushScale: 0 })
    expect(fx.plan.moves.length).toBe(mv.length)
    expect(fx.baseFilter(1)).toMatch(/perspective=/)
  })
})
