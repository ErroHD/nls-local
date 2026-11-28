import { analysisSignature } from '../../shared/project'
import type { LibraryItem, MediaInfo, Project, Range, Segment, SentenceRow, TakeAnalysis } from '../../shared/types'
import type { JobControl } from '../jobs/queue'
import { planShots, type PoolItem } from './broll'
import { dropRetakes, keepRanges, speechSpan } from './cutlist'

/** Pauses this long at the head or tail of a voiceover count as dead air. */
const VO_SILENCE = 0.3

export interface MediaDeps {
  item(id: string): LibraryItem | null
  pathOf(id: string): Promise<string>
  probe(file: string): Promise<MediaInfo>
  canDecode(file: string): Promise<boolean>
  /** A single-picture file for stills: phone HEICs are stitched and turned upright first. */
  still(file: string): Promise<string>
}

export interface AnalyzeDeps extends MediaDeps {
  transcribe(file: string, duration: number, onProgress: (f: number) => void): Promise<Segment[]>
  detectSilence(file: string, duration: number, minSilence: number): Promise<Range[]>
  ensureModels(onProgress: (f: number) => void): Promise<boolean>
}

const message = (err: unknown) => (err instanceof Error ? err.message : String(err))
const titleOf = (deps: MediaDeps, id: string) => deps.item(id)?.title ?? id

/** Probes every pool entry; anything unreadable becomes a warning instead of a failed render. */
export async function buildPool(ids: string[], deps: MediaDeps): Promise<{ pool: PoolItem[]; warnings: string[] }> {
  const pool: PoolItem[] = []
  const warnings: string[] = []
  for (const id of ids) {
    try {
      const file = await deps.pathOf(id)
      const info = await deps.probe(file)
      if (!info.hasVideo) throw new Error('kein Bild')
      if (info.isImage && !(await deps.canDecode(await deps.still(file)))) throw new Error('Format nicht lesbar')
      pool.push({ id, kind: info.isImage ? 'image' : 'video', duration: info.duration, oldLife: deps.item(id)?.oldLife ?? false })
    } catch (err) {
      warnings.push(`${titleOf(deps, id)}: übersprungen (${message(err)})`)
    }
  }
  return { pool, warnings }
}

export async function analyzeProject(project: Project, deps: AnalyzeDeps, ctl: JobControl): Promise<Project> {
  ctl.phase('laden')
  await deps.ensureModels((f) => ctl.progress(f))
  ctl.phase('transkribieren')

  const signature = analysisSignature(project)
  const previous = new Map(project.sentences.map((r) => [r.id, r]))
  const row = (sourceId: string, k: number, s: Segment): SentenceRow => {
    const fresh: SentenceRow = { id: `${sourceId}:${k}`, sourceId, start: s.start, end: s.end, text: s.text, brollId: null, auto: true, dropped: false }
    const old = previous.get(fresh.id)
    if (!old || old.text !== fresh.text || old.auto) return fresh
    return old.brollMark ? { ...fresh, brollId: old.brollId, auto: false, brollMark: old.brollMark } : { ...fresh, brollId: old.brollId, auto: false }
  }

  if (project.format === 'justcut') {
    const ids = project.justcut.takeIds
    if (!ids.length) throw new Error('Keine Takes ausgewählt')
    const takes: TakeAnalysis[] = []
    const rows: SentenceRow[] = []
    for (const [i, id] of ids.entries()) {
      const file = await deps.pathOf(id)
      const info = await deps.probe(file)
      if (!info.hasAudio) throw new Error(`„${titleOf(deps, id)}“ hat keine Tonspur`)
      const segs = await deps.transcribe(file, info.duration, (f) => ctl.progress((i + f * 0.9) / ids.length))
      const silences = await deps.detectSilence(file, info.duration, project.justcut.silenceMin)
      const keeps = keepRanges(silences, info.duration, { pad: 0.12, minKeep: 0.25 })
      // the take ends half a second after the last word, not on it (user 2026-11-15: the end was cut off)
      const lastKeep = keeps.at(-1)
      if (lastKeep) lastKeep.end = Math.round(Math.min(info.duration, lastKeep.end + 0.6) * 1000) / 1000
      takes.push({ id, duration: info.duration, keeps, hdr: info.hdr })
      const takeRows = segs.map((s, k) => row(id, k, s))
      const drop = project.justcut.dropRetakes ? dropRetakes(takeRows) : new Set<number>()
      takeRows.forEach((r, k) => {
        const old = previous.get(r.id)
        const manual = old?.manualDrop === true && old.text === r.text
        r.dropped = manual ? old.dropped : drop.has(k)
        if (manual) r.manualDrop = true
      })
      rows.push(...takeRows)
      ctl.progress((i + 1) / ids.length)
    }
    return { ...project, analysis: { format: 'justcut', signature, takes, voiceoverDuration: null, warnings: [] }, sentences: rows }
  }

  const voId = project.anonym.voiceoverId
  if (!voId) throw new Error('Kein Voiceover ausgewählt')
  const file = await deps.pathOf(voId)
  const info = await deps.probe(file)
  if (!info.hasAudio) throw new Error(`„${titleOf(deps, voId)}“ hat keine Tonspur`)
  const raw = await deps.transcribe(file, info.duration, (f) => ctl.progress(f * 0.9))
  // Dead air at the head buries the hook; cut it and move every sentence with it.
  const span = speechSpan(await deps.detectSilence(file, info.duration, VO_SILENCE), info.duration)
  const shift = (t: number) => Math.round(Math.max(0, t - span.start) * 1000) / 1000
  const segs = raw.map((s) => ({ ...s, start: shift(s.start), end: shift(s.end) })).filter((s) => s.end > s.start)
  const spoken = span.end - span.start
  const { pool, warnings } = await buildPool(project.anonym.poolIds, deps)
  if (!pool.length) throw new Error('B-Roll-Pool ist leer – Clips oder Fotos auswählen und laden')
  const rows = segs.map((s, k) => row(voId, k, s))
  const { firstClip } = planShots(rows, spoken, pool, { beat: project.anonym.beat, keywords: project.anonym.keywords })
  ctl.progress(1)
  return {
    ...project,
    analysis: { format: 'anonym', signature, takes: [], voiceoverDuration: spoken, voiceoverStart: span.start, warnings },
    sentences: rows.map((r, i) => (r.auto ? { ...r, brollId: firstClip[i] } : r)),
  }
}
