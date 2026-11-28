import type { Phase } from '../../shared/types'

const one = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const upTo2 = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 })
const clock = new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

export const PHASE_LABEL: Record<Phase, string> = {
  laden: 'Laden',
  transkribieren: 'Transkript',
  schneiden: 'Schnitt',
  rendern: 'Render',
}

const KB = 1024
const MB = KB ** 2
const GB = KB ** 3

/** Binary units, labelled the way Google Drive labels them, so sizes match what the user sees there. */
export function formatBytes(n: number | null): string {
  if (n === null) return '–'
  if (n >= GB) return `${one.format(n / GB)} GB`
  if (n >= MB) return `${one.format(n / MB)} MB`
  if (n <= 0) return '0 KB'
  return `${Math.max(1, Math.round(n / KB))} KB`
}

export function formatClock(s: number): string {
  const t = Math.max(0, Math.round(s))
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`
}

export function formatEta(s: number | null): string {
  if (s === null) return '–'
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s`
}

export function formatPercent(p: number): string {
  return `${one.format(p)} %`
}

export function formatSeconds(s: number): string {
  return `${upTo2.format(s)} s`
}

export function formatTime(iso: string): string {
  return clock.format(new Date(iso))
}
