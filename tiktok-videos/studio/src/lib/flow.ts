import { analysisFresh } from '../../shared/project'
import type { LibraryItem, Project, Quality } from '../../shared/types'

export type Action = 'analyze' | Quality

export function nextAction(p: Project): Action {
  if (!analysisFresh(p)) return 'analyze'
  const freshPreview = p.renders.some((r) => r.quality === 'preview' && r.createdAt >= p.updatedAt)
  return freshPreview ? 'final' : 'preview'
}

export function blocker(p: Project, items: Map<string, LibraryItem>): string | null {
  const isLocal = (id: string) => items.get(id)?.local.state === 'local'
  if (p.format === 'justcut') {
    if (!p.justcut.takeIds.length) return 'Mindestens einen Take auswählen.'
    if (!p.justcut.takeIds.every(isLocal)) return 'Alle Takes erst laden.'
    return null
  }
  if (!p.anonym.voiceoverId) return 'Ein Voiceover auswählen.'
  if (!isLocal(p.anonym.voiceoverId)) return 'Voiceover erst laden.'
  if (!p.anonym.poolIds.some(isLocal)) return 'Mindestens einen B-Roll-Clip oder ein Foto auswählen.'
  return null
}
