import { rng } from '../../shared/rng'
import type { SentenceRow, Shot } from '../../shared/types'

export interface PoolItem {
  id: string
  kind: 'video' | 'image'
  duration: number
  oldLife: boolean
}

export interface PlanOptions {
  beat: number
  keywords: string[]
  /** Picks the offset into a planned clip; missing = 0. */
  seed?: number
  /** Planned clips outside the round-robin pool (a sentence plan may name any clip). */
  extra?: PoolItem[]
}

/** A planned clip shorter than its sentence hands over to the pool only if this much is left. */
const MIN_FILL = 0.4

export function matchesKeyword(text: string, keywords: string[]): boolean {
  const t = text.toLocaleLowerCase('de-DE')
  return keywords.some((k) => k.trim() !== '' && t.includes(k.trim().toLocaleLowerCase('de-DE')))
}

export function planShots(
  rows: SentenceRow[],
  total: number,
  pool: PoolItem[],
  opts: PlanOptions,
): { shots: Shot[]; firstClip: (string | null)[] } {
  if (!pool.length) throw new Error('B-Roll-Pool ist leer – Clips oder Fotos auswählen und laden')
  const byId = new Map([...(opts.extra ?? []), ...pool].map((p) => [p.id, p]))
  const offset = rng((opts.seed ?? 0) ^ 0x0ff5e7)
  const normal = pool.filter((p) => !p.oldLife)
  const old = pool.filter((p) => p.oldLife)
  const rotation = { normal: 0, old: 0 }
  const cursor = new Map<string, number>()
  let prev: string | null = null

  const pick = (list: PoolItem[], key: 'normal' | 'old'): PoolItem => {
    for (let i = 0; i < list.length; i++) {
      const c = list[(rotation[key] + i) % list.length]
      if (c.id !== prev || list.length === 1) {
        rotation[key] = (rotation[key] + i + 1) % list.length
        return c
      }
    }
    return list[0]
  }

  const take = (item: PoolItem, duration: number): Shot => {
    if (item.kind === 'image') return { sourceId: item.id, kind: 'image', start: 0, duration }
    const usable = Math.max(0, item.duration - duration)
    let start = cursor.get(item.id) ?? usable * 0.15
    if (start > usable) start = 0
    cursor.set(item.id, start + duration)
    return { sourceId: item.id, kind: 'video', start, duration }
  }

  const shots: Shot[] = []

  /**
   * Sentence plan: the chosen clip carries the whole sentence in one shot, from a seeded offset
   * when it is longer; a shorter clip plays once from its start and the pool fills the rest.
   */
  const planned = (item: PoolItem, span: number) => {
    const fits = item.kind === 'image' || item.duration >= span - MIN_FILL
    if (fits) {
      const usable = Math.max(0, item.duration - span)
      const start = item.kind === 'image' ? 0 : Math.round(usable * offset() * 1000) / 1000
      shots.push({ sourceId: item.id, kind: item.kind, start, duration: span })
      prev = item.id
      return
    }
    shots.push({ sourceId: item.id, kind: 'video', start: 0, duration: item.duration })
    prev = item.id
    const rest = span - item.duration
    const n = Math.max(1, Math.round(rest / opts.beat))
    for (let s = 0; s < n; s++) {
      const next = pick(normal.length ? normal : pool, 'normal')
      shots.push(take(next, rest / n))
      prev = next.id
    }
  }
  const firstClip: (string | null)[] = rows.map(() => null)
  const visible = rows.map((r, i) => ({ r, i })).filter(({ r }) => !r.dropped)

  if (!visible.length) {
    const n = Math.max(1, Math.round(total / opts.beat))
    for (let k = 0; k < n; k++) {
      const item = pick(normal.length ? normal : pool, 'normal')
      shots.push(take(item, total / n))
      prev = item.id
    }
    return { shots, firstClip }
  }

  const bounds = visible.map(({ r }, k) => (k === 0 ? 0 : r.start))
  bounds.push(total)
  visible.forEach(({ r, i }, k) => {
    const span = bounds[k + 1] - bounds[k]
    if (span <= 0.05) return
    const fixed = !r.auto && r.brollId ? (byId.get(r.brollId) ?? null) : null
    if (fixed) {
      planned(fixed, span)
      firstClip[i] = fixed.id
      return
    }
    const n = Math.max(1, Math.round(span / opts.beat))
    const wantsOld = old.length > 0 && matchesKeyword(r.text, opts.keywords)
    for (let s = 0; s < n; s++) {
      // A single old-life clip must not run twice in a row; fall back to the normal pool for that shot.
      const useOld = wantsOld && old.some((o) => o.id !== prev)
      const item = useOld ? pick(old, 'old') : pick(normal.length ? normal : pool, 'normal')
      shots.push(take(item, span / n))
      prev = item.id
      firstClip[i] ??= item.id
    }
  })
  return { shots, firstClip }
}
