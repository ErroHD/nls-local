import type { CardsMode, Format, Orientation, Project } from './types'

export const DEFAULT_KEYWORDS = ['früher', 'damals', 'altes leben', 'vorher', 'war ich']

export const randomSeed = () => Math.floor(Math.random() * 1_000_000)

export function defaultProject(id: string, name: string, format: Format, now = new Date().toISOString(), seed = randomSeed()): Project {
  return {
    id,
    name,
    format,
    justcut: { takeIds: [], silenceMin: 0.45, dropRetakes: true },
    anonym: { voiceoverId: null, poolIds: [], keywords: [...DEFAULT_KEYWORDS], beat: 2.5 },
    captions: { enabled: true, position: 'lower' },
    hook: '',
    sfx: true,
    seed,
    analysis: null,
    sentences: [],
    renders: [],
    createdAt: now,
    updatedAt: now,
  }
}

export const sfxEnabled = (p: Partial<Project>): boolean => p.sfx !== false
export const projectSeed = (p: Partial<Project>): number => p.seed ?? 0
export const cardsMode = (p: Partial<Project>): CardsMode => p.cards ?? 'json'
export const projectOrientation = (p: Partial<Project>): Orientation => p.orientation ?? 'portrait'
export const DEFAULT_CTA = 'Kommentiere SKILL'
export const projectCta = (p: Partial<Project>): string => p.cta?.trim() || DEFAULT_CTA

export function analysisSignature(p: Project): string {
  if (p.format === 'justcut') {
    const j = p.justcut
    return `justcut|${j.takeIds.join(',')}|${j.silenceMin}|${j.dropRetakes}`
  }
  const a = p.anonym
  return `anonym|${a.voiceoverId ?? ''}|${[...a.poolIds].sort().join(',')}|${a.keywords.join(',')}|${a.beat}`
}

export function analysisFresh(p: Project): boolean {
  return p.analysis !== null && p.analysis.format === p.format && p.analysis.signature === analysisSignature(p)
}
