import { rng } from '../../shared/rng'

/**
 * Motion-graphics timeline in output-video seconds. Pure: the HTML overlay renders it from the
 * exported JSON ('json' mode), `cardsAss` burns a subset in ('ass' mode).
 */
export type CardEvent =
  | { type: 'hook'; start: number; end: number; text: string; offset: number; accent: string }
  | { type: 'number'; start: number; end: number; value: number; display: string; accent: string }
  | { type: 'chip'; start: number; end: number; text: 'FRÜHER' | 'HEUTE'; side: 'left' | 'right'; accent: string }
  | { type: 'cta'; start: number; end: number; text: string; accent: string }
  | { type: 'progress'; start: number; end: number; accent: string }

export interface CardSpec {
  /** Spoken sentences on the output timeline. */
  sentences: { start: number; end: number; text: string }[]
  total: number
  seed: number
  /** The project's hook line; empty = the first sentence. */
  hook: string
  cta: string
}

/** Green, yellow, cyan, orange: bright enough for a dark outline to carry them on any footage. */
export const PALETTE = ['#2EE86B', '#FFE14D', '#22D3EE', '#FF8A1F']
export const HOOK_END = 2.5
export const END_CARD = 3
const NUMBER_GAP = 4
const NUMBER_MIN = 1
const CHIP_MIN = 0.5
const CHIP_MERGE = 0.5

export interface CardLook {
  accent: string
  /** Hook card shift as a fraction of the frame height, within ±5 %. */
  hookOffset: number
  chipSide: 'left' | 'right'
}

/** Accent cycles with the seed so neighbouring seeds always differ; the rest comes from its stream. */
export function cardLook(seed: number): CardLook {
  const next = rng(seed ^ 0x5eed)
  const hookOffset = Math.round((next() * 2 - 1) * 0.05 * 1000) / 1000
  return { accent: PALETTE[((seed % PALETTE.length) + PALETTE.length) % PALETTE.length], hookOffset, chipSide: next() < 0.5 ? 'left' : 'right' }
}

const AMOUNT = /(\d[\d.,]*)\s*(k\b|tausend|€|euro)/i

/** German or English digit grouping, decimal comma or point, k/tausend = ×1000. Null without a unit. */
export function parseAmount(text: string): number | null {
  const m = AMOUNT.exec(text)
  if (!m) return null
  let n = m[1].replace(/[.,]+$/, '')
  if (n.includes('.') && n.includes(',')) n = n.lastIndexOf(',') > n.lastIndexOf('.') ? n.replace(/\./g, '').replace(',', '.') : n.replace(/,/g, '')
  else if (/^\d{1,3}([.,]\d{3})+$/.test(n)) n = n.replace(/[.,]/g, '')
  else n = n.replace(',', '.')
  const value = Number(n) * (/^(k|tausend)$/i.test(m[2]) ? 1000 : 1)
  return Number.isFinite(value) && value > 0 ? Math.round(value) : null
}

export function formatEuro(n: number): string {
  return `${String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')} €`
}

const PAST = /\b(früher|damals|vorher|war ich|altes leben|ausbildung|azubi)\b|\b9\s*(to|bis)\s*5\b/i
const NOW = /\b(heute|jetzt|inzwischen|mittlerweile)\b/i

/** FRÜHER or HEUTE, whichever the sentence names first. */
export function chipLabel(text: string): 'FRÜHER' | 'HEUTE' | null {
  const past = PAST.exec(text)?.index ?? Infinity
  const now = NOW.exec(text)?.index ?? Infinity
  if (past === Infinity && now === Infinity) return null
  return past <= now ? 'FRÜHER' : 'HEUTE'
}

export function buildCardEvents(spec: CardSpec): CardEvent[] {
  const { accent, hookOffset, chipSide } = cardLook(spec.seed)
  const total = spec.total
  const events: CardEvent[] = []
  const hookText = spec.hook.trim() || spec.sentences[0]?.text.trim() || ''
  const hookEnd = hookText ? Math.min(HOOK_END, total) : 0
  if (hookText) events.push({ type: 'hook', start: 0, end: hookEnd, text: hookText, offset: hookOffset, accent })
  const ctaStart = Math.max(total - END_CARD, hookEnd)

  // Nothing but the hook in its first seconds; amounts stay clear of the end card in the middle.
  let lastNumber = -Infinity
  for (const s of spec.sentences) {
    const value = parseAmount(s.text)
    if (value === null) continue
    const start = Math.max(s.start, hookEnd)
    const end = Math.min(Math.max(s.end, start + NUMBER_MIN), ctaStart)
    if (end - start < NUMBER_MIN - 1e-9 || start - lastNumber < NUMBER_GAP - 1e-9) continue
    lastNumber = start
    events.push({ type: 'number', start, end, value, display: formatEuro(value), accent })
  }

  const chips: { text: 'FRÜHER' | 'HEUTE'; start: number; end: number }[] = []
  for (const s of spec.sentences) {
    const text = chipLabel(s.text)
    const start = Math.max(s.start, hookEnd)
    if (!text || s.end - start < CHIP_MIN) continue
    const prev = chips.at(-1)
    if (prev && prev.text === text && start - prev.end < CHIP_MERGE) prev.end = Math.max(prev.end, s.end)
    else chips.push({ text, start, end: s.end })
  }
  chips.forEach((c, i) => {
    const end = Math.min(c.end, chips[i + 1]?.start ?? Infinity, total)
    if (end - c.start >= CHIP_MIN) events.push({ type: 'chip', start: c.start, end, text: c.text, side: chipSide, accent })
  })

  events.push({ type: 'progress', start: 0, end: total, accent })
  if (total - ctaStart >= 1) events.push({ type: 'cta', start: ctaStart, end: total, text: spec.cta, accent })
  return events
}
