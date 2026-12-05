import { projectSeed, sfxEnabled } from '../../shared/project'
import { rng } from '../../shared/rng'
export { rng }
import type { Project } from '../../shared/types'
import type { SfxLibrary, SfxRole } from '../media/sfxLibrary'

/** A sentence that names an amount or talks about earning gets a ding. */
export const MONEY = /\d[\d.,]*\s*(€|euro|k\b|tausend)|\b(euro|geld|verdien\w*|umsatz|provision)\b/i
/** Never two effects starting closer than this. */
export const SFX_GAP = 0.25
/** The shutter starts this far ahead of the cut, so its click lands on the new picture. */
export const SFX_PRE = 0.08

/**
 * NLS house rule: sound effects only at big moments, never on every cut (that sounds cheap). The
 * renderer places three: an impact on the hook, a camera shutter where the picture switches into
 * the old life, and one ding on the first money line. The worker adds graphic-synced effects.
 */
export type CueRole = 'hook' | 'past' | 'money' | 'burst'
export interface SfxCue {
  at: number
  role: CueRole
}
export interface SfxEvent {
  at: number
  role: SfxRole
  path: string
  peakDb: number
  maxSeconds: number
  hit: number
}

const byTime = (a: SfxCue, b: SfxCue) => a.at - b.at

/** Old-life clips: marked `brollMark: 'past'` on a sentence (the worker), or tagged old life in the library. */
export function pastClip(p: Pick<Project, 'sentences'>, item: (id: string) => { oldLife: boolean } | null): (id: string) => boolean {
  const marked = new Set(p.sentences.flatMap((r) => (r.brollMark === 'past' && r.brollId ? [r.brollId] : [])))
  return (id) => marked.has(id) || item(id)?.oldLife === true
}
const shutterAt = (t: number): SfxCue => ({ at: Math.max(0, t - SFX_PRE), role: 'past' })

function moneyCues(sentences: { start: number; text: string }[]): SfxCue[] {
  return sentences.filter((s) => MONEY.test(s.text)).map((s) => ({ at: s.start, role: 'money' }))
}

export interface JustCutCueInput {
  /** B-roll overlays in output time; `past` = an old-life clip. */
  overlays: { at: number; duration: number; past: boolean; burst?: boolean }[]
  sentences: { start: number; text: string }[]
}

/** Just Cut: hook impact, a shutter where the picture goes from face or new life into an old clip, money. */
export function justCutCues({ overlays, sentences }: JustCutCueInput): SfxCue[] {
  const cues: SfxCue[] = [{ at: 0, role: 'hook' }]
  overlays.forEach((o, i) => {
    // the quick run of shots: a click on every cut ("tak, tak, tak, tak")
    if (o.burst) {
      cues.push({ at: Math.max(0, o.at - SFX_PRE), role: 'burst' })
      return
    }
    const before = overlays[i - 1]
    const fromPast = before !== undefined && before.past && Math.abs(before.at + before.duration - o.at) < 0.05
    if (o.past && !fromPast) cues.push(shutterAt(o.at))
  })
  return [...cues, ...moneyCues(sentences)].sort(byTime)
}

/** Storytelling: hook impact, a shutter on the cut into a run of old-life shots, money. */
export function anonymCues(frames: number[], past: boolean[], sentences: { start: number; text: string }[], fps = 30): SfxCue[] {
  const cues: SfxCue[] = [{ at: 0, role: 'hook' }]
  let acc = 0
  frames.slice(0, -1).forEach((n, i) => {
    acc += n
    if (past[i + 1] && !past[i]) cues.push(shutterAt(acc / fps))
  })
  return [...cues, ...moneyCues(sentences)].sort(byTime)
}

const PRIORITY: Record<CueRole, number> = { hook: 3, past: 2, burst: 2, money: 1 }

/**
 * At most one effect per `gap` seconds and one ding per video; on a clash the hook wins over the
 * shutter over the ding, then the earlier cue.
 */
export function capCues(cues: SfxCue[], gap = SFX_GAP): SfxCue[] {
  const kept: SfxCue[] = []
  for (const c of [...cues].sort((a, b) => PRIORITY[b.role] - PRIORITY[a.role] || a.at - b.at)) {
    if (c.role === 'money' && kept.some((k) => k.role === 'money')) continue
    if (kept.every((k) => Math.abs(k.at - c.at) >= gap - 1e-9)) kept.push(c)
  }
  return kept.sort(byTime)
}

const ROLES: Record<CueRole, SfxRole[]> = { hook: ['impact'], past: ['shutter'], money: ['ding'], burst: ['shutter'] }

/**
 * Turns cues into concrete files: drops cues whose roles have no files, caps the rest, then lets
 * the seed pick the file — never the same file twice in a row within a role.
 */
export function planSfx(cues: SfxCue[], lib: SfxLibrary, seed: number): SfxEvent[] {
  const next = rng(seed)
  const last = new Map<SfxRole, string>()
  const has = (r: SfxRole) => (lib[r]?.length ?? 0) > 0
  const playable = cues.filter((c) => ROLES[c.role].some(has))
  return capCues(playable).map((c) => {
    const roles = ROLES[c.role].filter(has)
    const role = roles[Math.floor(next() * roles.length)]
    const files = lib[role].length > 1 ? lib[role].filter((f) => f.path !== last.get(role)) : lib[role]
    const file = files[Math.floor(next() * files.length)]
    last.set(role, file.path)
    return { at: Math.max(0, c.at - file.hit), role, path: file.path, peakDb: file.peakDb, maxSeconds: file.maxSeconds, hit: file.hit }
  })
}

/** Effects for one render: none when the project turned them off, nothing is wired or the library fails. */
export async function projectSfx(
  p: Pick<Project, 'sfx' | 'seed'>,
  load: (() => Promise<SfxLibrary>) | undefined,
  cues: SfxCue[],
): Promise<SfxEvent[]> {
  if (!sfxEnabled(p) || !load) return []
  const lib = await load().catch(() => null)
  return lib ? planSfx(cues, lib, projectSeed(p)) : []
}
