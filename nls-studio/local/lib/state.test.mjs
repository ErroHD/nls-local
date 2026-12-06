import { describe, expect, it } from 'vitest'
import { mkdtempSync, readFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createState } from './state.mjs'

let t = 0
const clock = () => new Date(Date.UTC(2026, 10, 28, 12, 0, t++)).toISOString()

describe('NLS Local queue', () => {
  it('claims the oldest waiting job, only its worker may change it, a restart puts it back', () => {
    const s = createState(null, { now: clock })
    const a = s.create({ format: 'justcut', title: 'A', orientation: 'portrait' }, 'lokal')
    const b = s.create({ format: 'viral', title: 'B' }, 'lokal')
    expect(() => s.create({ format: 'nope' }, 'lokal')).toThrow()
    const j = s.claim('lokal')
    expect(j.id).toBe(a.id)
    expect(s.update(a.id, 'other', { progress: 50 })).toBe(false)
    expect(s.update(a.id, 'lokal', { progress: 50, owner_email: 'x', message: 'Rendern' })).toBe(true)
    expect(s.job(a.id)).toMatchObject({ progress: 50, message: 'Rendern', owner_email: 'lokal' })
    expect(s.update(b.id, 'lokal', { progress: 1 })).toBe(false) // not running
    s.claimCombo({ combo: 'justcut:x', owner_email: 'lokal', main: 't', job_id: a.id })
    expect(s.requeue('lokal')).toEqual([a.id])
    expect(s.usedMaterial('lokal')).toEqual([]) // its combination is free again
    expect(s.job(a.id).status).toBe('wartet')
    expect(s.jobs().map((x) => x.id)).toEqual([b.id, a.id])
  })

  it('a held job (Beat-Edit without its material) stays waiting and the next one goes first', () => {
    const s = createState(null, { now: clock })
    const e = s.create({ format: 'edits', title: 'E' }, 'lokal')
    const v = s.create({ format: 'viral', title: 'V' }, 'lokal')
    const hold = (j) => j.format === 'edits'
    expect(s.claim('lokal', { hold }).id).toBe(v.id)
    expect(s.claim('lokal', { hold })).toBe(null)
    expect(s.job(e.id).status).toBe('wartet')
    expect(s.claim('lokal').id).toBe(e.id) // material there: handed out
  })

  it('never hands out a combination twice and reports used material like studio_used_material', () => {
    const s = createState(null, { now: clock })
    const row = { combo: 'justcut:abc', owner_email: 'lokal', format: 'justcut', main: 'take1', source_ids: ['take1'], job_id: 'j1' }
    expect(s.claimCombo(row)).toBe(true)
    expect(s.claimCombo({ ...row, job_id: 'j2' })).toBe(false)
    s.claimCombo({ ...row, combo: 'justcut:def', job_id: 'j3' })
    expect(s.usedMaterial('lokal')).toEqual([{ material: 'take1', others: 0, mine: 2 }])
    s.releaseCombos('j3')
    expect(s.usedMaterial('lokal')[0].mine).toBe(1)
  })

  it('persists to its file', () => {
    const file = path.join(mkdtempSync(path.join(os.tmpdir(), 'nls-state-')), 'state.json')
    const s = createState(file, { now: clock })
    const j = s.create({ format: 'ki', title: 'K' }, 'lokal')
    s.flush()
    expect(JSON.parse(readFileSync(file, 'utf8')).jobs[0].id).toBe(j.id)
    expect(createState(file).job(j.id).title).toBe('K')
  })
})

describe('NLS Local timings (the ETA)', () => {
  it('keeps the render time per format and orientation, the wait for a plan apart, median of the last runs', () => {
    let at = Date.UTC(2026, 10, 28, 16, 0, 0)
    const s = createState(null, { now: () => new Date(at).toISOString() })
    const run = (format, orientation, minutes, planS = 0) => {
      const j = s.create({ format, title: 'x', orientation }, 'lokal')
      s.claim('lokal')
      if (planS) s.update(j.id, 'lokal', { plan: { state: 'fertig', dump: 'd', plan: 'p', waited_s: planS } })
      at += minutes * 60_000
      s.update(j.id, 'lokal', { status: 'fertig', progress: 100, finished_at: new Date(at).toISOString() })
    }
    run('justcut', 'portrait', 16, 40)
    run('justcut', 'portrait', 12)
    run('justcut', 'portrait', 30)
    run('slideshow', 'landscape', 0.1)
    const t = s.timings()
    // 16 min minus 40 s of plan, 12, 30 -> median 15.33
    expect(t['justcut:portrait']).toEqual({ minutes: 15.33, n: 3, planMinutes: 0.67 })
    expect(t['slideshow:portrait']).toMatchObject({ minutes: 0.1, n: 1 })
    for (let i = 0; i < 12; i++) run('viral', 'portrait', 2)
    expect(s.timings()['viral:portrait'].n).toBe(9)
  })

  it('stores the topic of the order and keeps upright-only formats upright', () => {
    const s = createState(null, { now: clock })
    const j = s.create({ format: 'justcut', title: 'Hook', orientation: 'landscape', topic: '  Wie ich  angefangen habe ' }, 'lokal')
    expect(j).toMatchObject({ topic: 'Wie ich angefangen habe', orientation: 'landscape' })
    expect(s.create({ format: 'slideshow', title: 'x', orientation: 'landscape' }, 'lokal').orientation).toBe('portrait')
  })
})
