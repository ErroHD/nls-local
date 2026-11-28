import { describe, expect, it } from 'vitest'
import { analysisSignature, defaultProject } from '../../shared/project'
import type { LibraryItem, Project } from '../../shared/types'
import { blocker, nextAction } from './flow'

const local = (id: string): LibraryItem => ({
  id, title: id, kind: 'video', thumb: null, modified: '', folder: 'justcut', size: 1, oldLife: false, local: { state: 'local', path: `/m/${id}` },
})
const remote = (id: string): LibraryItem => ({ ...local(id), local: { state: 'remote' } })

function analysed(p: Project): Project {
  return { ...p, analysis: { format: p.format, signature: analysisSignature(p), takes: [], voiceoverDuration: null, warnings: [] } }
}

describe('nextAction', () => {
  const base = { ...defaultProject('p-a-0000', 'T', 'justcut', '2026-10-15T20:00:00.000Z') }
  const withTake = { ...base, justcut: { ...base.justcut, takeIds: ['a'] } }

  it('starts with analysis', () => {
    expect(nextAction(withTake)).toBe('analyze')
  })

  it('asks for a preview after analysis and after any edit', () => {
    const p = analysed(withTake)
    expect(nextAction(p)).toBe('preview')
    const withPreview = { ...p, renders: [{ file: 'x', url: '/x', quality: 'preview' as const, createdAt: '2026-10-15T20:05:00.000Z', duration: 3 }] }
    expect(nextAction(withPreview)).toBe('final')
    expect(nextAction({ ...withPreview, updatedAt: '2026-10-15T20:06:00.000Z' })).toBe('preview')
  })
})

describe('blocker', () => {
  it('explains what is missing', () => {
    const jc = defaultProject('p-a-0000', 'T', 'justcut')
    expect(blocker(jc, new Map())).toMatch(/Take/)
    const withTake = { ...jc, justcut: { ...jc.justcut, takeIds: ['a'] } }
    expect(blocker(withTake, new Map([['a', remote('a')]]))).toMatch(/laden/)
    expect(blocker(withTake, new Map([['a', local('a')]]))).toBeNull()

    const an = defaultProject('p-b-0000', 'T', 'anonym')
    expect(blocker(an, new Map())).toMatch(/Voiceover/)
    const withVo = { ...an, anonym: { ...an.anonym, voiceoverId: 'v' } }
    expect(blocker(withVo, new Map([['v', local('v')]]))).toMatch(/B-Roll/)
    const full = { ...withVo, anonym: { ...withVo.anonym, poolIds: ['c'] } }
    expect(blocker(full, new Map([['v', local('v')], ['c', local('c')]]))).toBeNull()
  })
})
