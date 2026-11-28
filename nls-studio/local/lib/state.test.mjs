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
