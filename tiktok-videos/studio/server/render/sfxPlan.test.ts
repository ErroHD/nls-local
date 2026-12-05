import { describe, expect, it } from 'vitest'
import { emptySfxLibrary, type SfxLibrary, type SfxRole } from '../media/sfxLibrary'
import { anonymCues, capCues, justCutCues, MONEY, planSfx, projectSfx, rng, SFX_GAP, SFX_PRE, type SfxCue } from './sfxPlan'

const lib = (n: Partial<Record<SfxRole, number>>): SfxLibrary => {
  const out = emptySfxLibrary()
  for (const [role, k] of Object.entries(n) as [SfxRole, number][]) out[role] = Array.from({ length: k }, (_, i) => ({ path: `${role}-${i}.wav`, peakDb: -i, maxSeconds: 0.5, hit: 0 }))
  return out
}
const round = (cues: SfxCue[]) => cues.map((c) => ({ ...c, at: Math.round(c.at * 1000) / 1000 }))

describe('money detection', () => {
  it.each(['Ich verdiene 5.000 € im Monat', '10k im Monat', '2 tausend mehr', '300 Euro', 'Das Geld war weg', 'Mein Umsatz stieg', 'Provision pro Abschluss', 'Er verdient gut'])(
    'matches %s',
    (t) => expect(MONEY.test(t)).toBe(true),
  )
  it.each(['Ich war pleite', 'Europa ist groß', 'Mit 25 Jahren', 'Kein Thema'])('ignores %s', (t) => expect(MONEY.test(t)).toBe(false))
})

describe('sfx cues', () => {
  it('lands the shutter 80 ms before the cut and keeps 250 ms between effects', () => {
    expect(SFX_PRE).toBe(0.08)
    expect(SFX_GAP).toBe(0.25)
  })

  it('just cut: impact on the hook, a shutter only where the cut goes into the old life, a ding for money', () => {
    const cues = justCutCues({
      overlays: [
        { at: 1.6, duration: 2.4, past: false },
        { at: 5, duration: 1, past: true },
        { at: 6, duration: 1, past: true },
        { at: 9, duration: 1, past: true },
      ],
      sentences: [{ start: 0, text: 'Hallo' }, { start: 7.5, text: 'Ich verdiene 3.000 €' }],
    })
    // 5 s: face → old clip; 6 s: old → old (no new switch); 9 s: face → old again
    expect(round(cues)).toEqual([
      { at: 0, role: 'hook' },
      { at: 4.92, role: 'past' },
      { at: 7.5, role: 'money' },
      { at: 8.92, role: 'past' },
    ])
  })

  it('storytelling: impact on the hook, a shutter on the switch into old-life shots, a ding for money', () => {
    const cues = anonymCues([30, 30, 30, 30, 30], [false, true, true, false, true], [{ start: 1.5, text: '500 Euro Provision' }])
    expect(round(cues)).toEqual([
      { at: 0, role: 'hook' },
      { at: 0.92, role: 'past' },
      { at: 1.5, role: 'money' },
      { at: 3.92, role: 'past' },
    ])
  })

  it('no sound on ordinary cuts', () => {
    expect(anonymCues([30, 30, 30], [false, false, false], [])).toEqual([{ at: 0, role: 'hook' }])
    expect(justCutCues({ overlays: [{ at: 1, duration: 1, past: false }], sentences: [] })).toEqual([{ at: 0, role: 'hook' }])
    const run = justCutCues({ overlays: [0, 1, 2, 3].map((k) => ({ at: 2 + k * 0.5, duration: 0.5, past: false, burst: true })), sentences: [] })
    expect(run.filter((c) => c.role === 'burst').length).toBe(4)
    expect(capCues(run).filter((c) => c.role === 'burst').length).toBe(4)
  })

  it('keeps 250 ms between effects (hook before shutter before ding) and one ding per video', () => {
    const cues: SfxCue[] = [
      { at: 0, role: 'hook' },
      { at: 0.1, role: 'money' },
      { at: 2, role: 'past' },
      { at: 2.1, role: 'money' },
      { at: 4, role: 'money' },
      { at: 8, role: 'money' },
    ]
    expect(capCues(cues)).toEqual([
      { at: 0, role: 'hook' },
      { at: 2, role: 'past' },
      { at: 4, role: 'money' },
    ])
  })
})

describe('planSfx', () => {
  const many: SfxCue[] = Array.from({ length: 12 }, (_, i) => ({ at: i, role: i === 0 ? 'hook' : 'past' }))

  it('renders the same way twice for one seed and differently for another', () => {
    const l = lib({ shutter: 4, impact: 1, ding: 3 })
    const a = planSfx(many, l, 7)
    expect(planSfx(many, l, 7)).toEqual(a)
    expect(planSfx(many, l, 8).map((e) => e.path)).not.toEqual(a.map((e) => e.path))
  })

  it('shutter for the old life, impact on the hook, ding for money; no file twice in a row', () => {
    const events = planSfx([...many, { at: 20, role: 'money' }], lib({ whoosh: 2, shutter: 2, impact: 1, ding: 2 }), 3)
    expect(events[0]).toMatchObject({ at: 0, role: 'impact', path: 'impact-0.wav', maxSeconds: 0.5 })
    expect(events.slice(1, -1).every((e) => e.role === 'shutter')).toBe(true)
    expect(events.at(-1)).toMatchObject({ at: 20, role: 'ding' })
    const shutters = events.filter((e) => e.role === 'shutter').map((e) => e.path)
    expect(shutters.every((p, i, a) => i === 0 || p !== a[i - 1])).toBe(true)
  })

  it('skips cues without files before capping, so a missing role frees its slot', () => {
    const cues: SfxCue[] = [{ at: 0, role: 'hook' }, { at: 0.2, role: 'past' }]
    expect(planSfx(cues, lib({ shutter: 1 }), 1)).toEqual([{ at: 0.2, role: 'shutter', path: 'shutter-0.wav', peakDb: -0, maxSeconds: 0.5, hit: 0 }])
    expect(planSfx(cues, lib({ impact: 1, shutter: 1 }), 1).map((e) => e.role)).toEqual(['impact'])
    expect(planSfx(cues, lib({}), 1)).toEqual([])
  })

  it('starts a sound early by its hit, so the swell lands on the cue', () => {
    const l = { ...lib({}), shutter: [{ path: 's.wav', peakDb: 0, maxSeconds: 1, hit: 0.3 }] }
    expect(planSfx([{ at: 2, role: 'past' }, { at: 0.1, role: 'past' }], l, 1).map((e) => e.at)).toEqual([0, 1.7])
  })

  it('draws a stable stream from a seed', () => {
    const a = rng(5)
    const b = rng(5)
    const xs = Array.from({ length: 5 }, () => a())
    expect(xs).toEqual(Array.from({ length: 5 }, () => b()))
    expect(xs.every((x) => x >= 0 && x < 1)).toBe(true)
  })
})

describe('projectSfx', () => {
  const cues: SfxCue[] = [{ at: 0, role: 'hook' }]
  const load = async () => lib({ impact: 1 })

  it('places effects when on, also for older projects without the field', async () => {
    expect(await projectSfx({ sfx: true, seed: 1 }, load, cues)).toHaveLength(1)
    expect(await projectSfx({}, load, cues)).toHaveLength(1)
  })

  it('places nothing when off, unwired or when the library cannot be read', async () => {
    expect(await projectSfx({ sfx: false }, load, cues)).toEqual([])
    expect(await projectSfx({}, undefined, cues)).toEqual([])
    expect(await projectSfx({}, () => Promise.reject(new Error('weg')), cues)).toEqual([])
  })
})
