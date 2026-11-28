import { describe, it, expect } from 'vitest'
import { applySoundKit, KIT_NAMES, pickKit, SOUND_KITS } from './soundkit.mjs'
import { ERIK_SOUNDS } from './sfx-levels.mjs'
import { existsSync } from 'node:fs'

const plan = [
  { t: 0.5, file: `${ERIK_SOUNDS}/pro_typing_run_soft.wav`, gainDb: -6.6, maxDur: 1.4 },
  { t: 2.3, file: `${ERIK_SOUNDS}/cut_hit_punch.wav`, gainDb: -3.5, maxDur: 0.35 },
  { t: 4, file: `${ERIK_SOUNDS}/pro_pop_in_round.wav`, gainDb: 4.7, maxDur: 0.3 },
  { t: 5, file: `${ERIK_SOUNDS}/pro_pop_in_round.wav`, gainDb: 4.7, maxDur: 0.3 },
  { t: 6, file: 'x/unknown.wav', gainDb: -14, maxDur: 0.3 },
]
describe('sound kits', () => {
  it('four kits, each with every role', () => {
    expect(KIT_NAMES.length).toBe(4)
    for (const k of KIT_NAMES) expect(Object.keys(SOUND_KITS[k]).sort()).toEqual(['chime', 'click', 'hit', 'pop', 'riser', 'shutter', 'typing', 'whoosh'])
  })
  it('keeps moments and ring times, swaps files by role', () => {
    const out = applySoundKit(plan, 'cinema')
    expect(out.map((f) => f.t)).toEqual(plan.map((f) => f.t))
    expect(out.map((f) => f.maxDur)).toEqual(plan.map((f) => f.maxDur))
    expect(out[0].file).toMatch(/Mac Typing/)
    expect(out[1].file).toMatch(/Cinematic Impact/)
    expect(out[4]).toBe(plan[4])
  })
  it('alternates within a role', () => {
    const out = applySoundKit(plan, 'clean')
    expect(out[2].file).not.toBe(out[3].file)
  })
  it('three videos in a row get three different kits', () => {
    const seen = []
    for (let i = 0; i < 3; i++) seen.push(pickKit(100 + i * 7, seen))
    expect(new Set(seen).size).toBe(3)
  })
  it('every kit file exists on this machine', () => {
    const files = KIT_NAMES.flatMap((k) => Object.values(SOUND_KITS[k]).flat())
    const missing = files.filter((f) => !existsSync(f))
    if (existsSync(ERIK_SOUNDS)) expect(missing).toEqual([])
  })
})
