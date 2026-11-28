import { describe, expect, it } from 'vitest'
import { analysisFresh, analysisSignature, cardsMode, DEFAULT_CTA, defaultProject, projectCta, projectOrientation, projectSeed, sfxEnabled } from './project'

describe('project helpers', () => {
  it('creates a sane default', () => {
    const p = defaultProject('p-1', 'Test', 'justcut', '2026-10-15T20:00:00.000Z')
    expect(p.justcut).toEqual({ takeIds: [], silenceMin: 0.45, dropRetakes: true })
    expect(p.anonym.beat).toBe(2.5)
    expect(p.anonym.keywords).toContain('früher')
    expect(p.captions).toEqual({ enabled: true, position: 'lower' })
    expect(p.analysis).toBeNull()
    expect(p.sfx).toBe(true)
    expect(Number.isSafeInteger(p.seed) && p.seed! >= 0).toBe(true)
  })

  it('reads sfx as on when an older project lacks the field, seed as 0', () => {
    const { sfx: _s, seed: _d, ...old } = defaultProject('p-1', 'Alt', 'justcut')
    expect(sfxEnabled(old)).toBe(true)
    expect(sfxEnabled({ ...old, sfx: false })).toBe(false)
    expect(projectSeed(old)).toBe(0)
    expect(projectSeed({ ...old, seed: 9 })).toBe(9)
  })

  it('reads the cards mode as json when missing and falls back to the default call to action', () => {
    expect(cardsMode({})).toBe('json')
    expect(cardsMode({ cards: 'ass' })).toBe('ass')
    expect(cardsMode({ cards: 'off' })).toBe('off')
    expect(DEFAULT_CTA).toBe('Kommentiere SKILL')
    expect(projectCta({})).toBe(DEFAULT_CTA)
    expect(projectCta({ cta: '  ' })).toBe(DEFAULT_CTA)
    expect(projectCta({ cta: 'Folg mir' })).toBe('Folg mir')
  })

  it('reads a missing orientation as portrait', () => {
    expect(projectOrientation({})).toBe('portrait')
    expect(projectOrientation({ orientation: 'landscape' })).toBe('landscape')
    expect(defaultProject('p-1', 'T', 'anonym').orientation).toBeUndefined()
  })

  it('has no background music by default', () => {
    expect(defaultProject('p-1', 'T', 'anonym').music ?? null).toBeNull()
    expect(defaultProject('p-1', 'T', 'justcut').music ?? null).toBeNull()
  })

  it('signature changes with inputs and decides freshness', () => {
    const p = defaultProject('p-1', 'Test', 'justcut')
    const a = analysisSignature(p)
    const q = { ...p, justcut: { ...p.justcut, takeIds: ['x'] } }
    expect(analysisSignature(q)).not.toBe(a)
    expect(analysisFresh(p)).toBe(false)
    const analysed = { ...q, analysis: { format: 'justcut' as const, signature: analysisSignature(q), takes: [], voiceoverDuration: null, warnings: [] } }
    expect(analysisFresh(analysed)).toBe(true)
    expect(analysisFresh({ ...analysed, justcut: { ...analysed.justcut, silenceMin: 0.6 } })).toBe(false)
  })
})
