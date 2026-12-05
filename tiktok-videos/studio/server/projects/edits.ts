import { CAPTION_STYLES, CARDS_MODES, ORIENTATIONS, type Project, type SentenceRow } from '../../shared/types'
import { isMusicName } from '../media/music'
import { isStockId, stockFileName } from '../media/stock'

const isStr = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length < 200
/** A Drive id, or a stock id naming a plain mp4 file in the stock folder. */
const isClip = (v: unknown): v is string => typeof v === 'string' && (isStockId(v) ? stockFileName(v) !== null : isStr(v))
const clamp = (v: unknown, min: number, max: number, fallback: number) => {
  const n = Number(v)
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback
}
const isSeed = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0
const obj = (v: unknown): Record<string, unknown> | null => (v && typeof v === 'object' ? (v as Record<string, unknown>) : null)

const MAX_HIDE = 50

/** [start, end] pairs with 0 <= start < end; anything else is dropped. */
function hideRanges(v: unknown): [number, number][] {
  if (!Array.isArray(v)) return []
  return v
    .filter((r): r is [number, number] => Array.isArray(r) && r.length === 2 && r.every((n) => typeof n === 'number' && Number.isFinite(n)) && r[0] >= 0 && r[0] < r[1])
    .slice(0, MAX_HIDE)
    .map(([s, e]) => [s, e])
}

/** enabled/position as before; `hide` and `style` replace when sent, null clears, missing keeps. */
function captionEdits(cur: Project['captions'], c: Record<string, unknown>): Project['captions'] {
  const next: Project['captions'] = { enabled: Boolean(c.enabled), position: c.position === 'center' ? 'center' : 'lower' }
  const hide = c.hide === undefined ? cur.hide : hideRanges(c.hide)
  if (hide?.length) next.hide = hide
  const style = c.style === null ? undefined : (CAPTION_STYLES.find((s) => s === c.style) ?? cur.style)
  if (style) next.style = style
  return next
}

/** Copies only the fields the dashboard may change. Analysis, renders and ids stay server-owned. */
export function applyEdits(cur: Project, body: unknown): Project {
  const b = obj(body) ?? {}
  const j = obj(b.justcut)
  const a = obj(b.anonym)
  const c = obj(b.captions)
  const rows = new Map(
    (Array.isArray(b.sentences) ? b.sentences : [])
      .map((r) => obj(r))
      .filter((r): r is Record<string, unknown> => r !== null)
      .map((r) => [String(r.id), r]),
  )
  return {
    ...cur,
    name: typeof b.name === 'string' && b.name.trim() ? b.name.trim().slice(0, 80) : cur.name,
    format: b.format === 'justcut' || b.format === 'anonym' ? b.format : cur.format,
    justcut: j
      ? {
          takeIds: Array.isArray(j.takeIds) ? j.takeIds.filter(isClip) : cur.justcut.takeIds,
          silenceMin: clamp(j.silenceMin, 0.3, 1, cur.justcut.silenceMin),
          dropRetakes: Boolean(j.dropRetakes),
          ...(j.brollMax === undefined ? (cur.justcut.brollMax ? { brollMax: cur.justcut.brollMax } : {}) : j.brollMax === null ? {} : { brollMax: clamp(j.brollMax, 0.8, 30, 2) }),
        }
      : cur.justcut,
    anonym: a
      ? {
          voiceoverId: isStr(a.voiceoverId) ? a.voiceoverId : null,
          poolIds: Array.isArray(a.poolIds) ? a.poolIds.filter(isClip) : cur.anonym.poolIds,
          keywords: Array.isArray(a.keywords)
            ? a.keywords
                .filter(isStr)
                .map((k) => k.trim())
                .filter(Boolean)
                .slice(0, 20)
            : cur.anonym.keywords,
          beat: clamp(a.beat, 1.5, 4, cur.anonym.beat),
        }
      : cur.anonym,
    captions: c ? captionEdits(cur.captions, c) : cur.captions,
    hook: typeof b.hook === 'string' ? b.hook.slice(0, 80) : cur.hook,
    music: b.music === null ? null : isMusicName(b.music) ? b.music : (cur.music ?? null),
    sfx: typeof b.sfx === 'boolean' ? b.sfx : cur.sfx,
    seed: isSeed(b.seed) ? b.seed : cur.seed,
    cards: CARDS_MODES.find((m) => m === b.cards) ?? cur.cards,
    orientation: ORIENTATIONS.find((o) => o === b.orientation) ?? cur.orientation,
    cta: b.cta === null ? undefined : typeof b.cta === 'string' ? b.cta.trim().slice(0, 40) || undefined : cur.cta,
    sentences: cur.sentences.map((r) => {
      const e = rows.get(r.id)
      if (!e) return r
      const { brollMark: _old, brollBurst: _burst, ...rest } = r
      const next: SentenceRow = { ...rest, brollId: isClip(e.brollId) ? e.brollId : null, auto: Boolean(e.auto), dropped: Boolean(e.dropped) }
      if (e.manualDrop === true) next.manualDrop = true
      if (e.brollMark === 'past' && next.brollId) next.brollMark = 'past'
      const burst = Array.isArray(e.brollBurst) ? e.brollBurst.filter(isClip).slice(0, 5) : []
      if (burst.length && next.brollId) next.brollBurst = burst
      return next
    }),
  }
}

export function slug(name: string): string {
  const s = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return s || 'video'
}

export function stamp(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`
}
