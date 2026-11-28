import type { VideoJob } from "@/lib/types"

// Minutes one video takes on the render PC, measured on the real jobs (Nov 2026). Used until there are
// finished jobs of the same kind to average over.
const BASE: Record<string, number> = {
  "storytelling:portrait": 10,
  "storytelling:landscape": 16,
  "justcut:portrait": 5,
  "justcut:landscape": 10,
  "slideshow:portrait": 1,
  "viral:portrait": 2,
  // KI-Story: ~30 cuts from 4K clips + transcript; measured on the test renders of 2026-11-21
  "ki:portrait": 4,
}

const kind = (j: Pick<VideoJob, "format" | "orientation">) => `${j.format}:${j.format === "slideshow" ? "portrait" : (j.orientation ?? "portrait")}`

/** Average render minutes per kind from the last finished jobs (at most 6 each), else the measured base. */
export function renderMinutes(done: VideoJob[]): (j: VideoJob) => number {
  const avg = new Map<string, number>()
  const by = new Map<string, number[]>()
  for (const j of done) {
    if (!j.started_at || !j.finished_at) continue
    const m = (Date.parse(j.finished_at) - Date.parse(j.started_at)) / 60_000
    if (!(m > 0.3 && m < 90)) continue
    const k = kind(j)
    const list = by.get(k) ?? []
    if (list.length < 6) list.push(m)
    by.set(k, list)
  }
  for (const [k, list] of by) avg.set(k, list.reduce((a, b) => a + b, 0) / list.length)
  return (j) => avg.get(kind(j)) ?? BASE[kind(j)] ?? 10
}

export type Eta = { left: number; at: Date }

/**
 * The render PC works one video after another: the running one first, then the queue oldest first.
 * Returns minutes left and the clock time each video should be done.
 */
export function etas(active: VideoJob[], done: VideoJob[], now = Date.now()): Map<string, Eta> {
  const mins = renderMinutes(done)
  const out = new Map<string, Eta>()
  const order = [
    ...active.filter((j) => j.status === "laeuft"),
    ...active.filter((j) => j.status === "wartet").sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at)),
  ]
  let t = 0
  for (const j of order) {
    const m = mins(j)
    t += j.status === "laeuft" ? Math.max(1, m * (1 - Math.min(99, j.progress) / 100)) : m
    out.set(j.id, { left: Math.ceil(t), at: new Date(now + t * 60_000) })
  }
  return out
}

export const clock = (d: Date) => d.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })
export const minutesText = (m: number) => (m < 60 ? `${m} Min.` : `${Math.floor(m / 60)} Std. ${m % 60} Min.`)
