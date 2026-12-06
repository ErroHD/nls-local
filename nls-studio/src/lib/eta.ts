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
  "edits:portrait": 2,
}

/**
 * NLS Local before this computer has finished a video of the kind: minutes on an ordinary customer PC (no render-PC
 * GPU). Measured in the customer test of 2026-11-28: Just Cut 16 min (Studio 10, the rest 5.5, the plan 40 s), a
 * slideshow 5 s. The site said "fertig ~17:13" from the render PC's 5 min; it was done 17:24.
 */
export const LOCAL_BASE: Record<string, number> = {
  "storytelling:portrait": 12,
  "storytelling:landscape": 18,
  "justcut:portrait": 15,
  "justcut:landscape": 20,
  "slideshow:portrait": 0.5,
  "viral:portrait": 3,
  "ki:portrait": 6,
  // Beat-Edit: 47 s on Erik's Mac (M-series, 2026-12-06), a slower PC a few minutes
  "edits:portrait": 3,
}
/** Minutes until Claude Code writes a Just Cut plan, before one is measured (local/skills/plan-video.md). */
export const LOCAL_PLAN_MINUTES = 2

/** Measured on this computer (NLS Local, GET /api/local/timings): median minutes of the last runs per kind. */
export type Timings = { kinds: Record<string, { minutes: number; n: number; planMinutes?: number }>; planMode: "claude" | "regeln" }

export const kind = (j: Pick<VideoJob, "format" | "orientation">) => `${j.format}:${j.format === "slideshow" ? "portrait" : (j.orientation ?? "portrait")}`

/**
 * Render minutes per kind. Team: the average of the last finished jobs (at most 6 each), else the measured base.
 * NLS Local (`timings` given): the median this computer measured, else LOCAL_BASE; the wait for a plan is apart.
 */
export function renderMinutes(done: VideoJob[], timings?: Timings | null): (j: Pick<VideoJob, "format" | "orientation">) => number {
  if (timings) return (j) => timings.kinds[kind(j)]?.minutes ?? LOCAL_BASE[kind(j)] ?? 10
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

/** NLS Local: minutes a job will still wait for its plan from Claude Code (0 when it needs none or has it). */
export function planMinutes(j: Pick<VideoJob, "format" | "orientation" | "plan">, timings?: Timings | null): number {
  if (!timings || timings.planMode !== "claude" || j.format !== "justcut") return 0
  if (j.plan && j.plan.state !== "wartet") return 0
  return timings.kinds[kind(j)]?.planMinutes ?? LOCAL_PLAN_MINUTES
}

/** `waitingPlan`: the video waits for its plan from Claude Code; when that comes is not known, the clock is a guess. */
export type Eta = { left: number; at: Date; waitingPlan?: boolean }

/** Minutes the job has worked so far, without the time it waited for a plan. */
function workedMinutes(j: VideoJob, now: number): number | null {
  const t0 = Date.parse(j.started_at ?? "")
  if (!Number.isFinite(t0)) return null
  let plan = 0
  if (j.plan?.state === "wartet" && j.plan.since) plan = (now - Date.parse(j.plan.since)) / 60_000
  else if (j.plan?.waited_s) plan = j.plan.waited_s / 60
  return Math.max(0, (now - t0) / 60_000 - (Number.isFinite(plan) ? plan : 0))
}

/**
 * The render PC works one video after another: the running one first, then the queue oldest first.
 * Returns minutes left and the clock time each video should be done. NLS Local (`timings`): the running video's rest is
 * the larger of what its progress and what its time so far say (a slow run is never shown as nearly done).
 */
export function etas(active: VideoJob[], done: VideoJob[], now = Date.now(), timings?: Timings | null): Map<string, Eta> {
  const mins = renderMinutes(done, timings)
  const out = new Map<string, Eta>()
  const order = [
    ...active.filter((j) => j.status === "laeuft"),
    ...active.filter((j) => j.status === "wartet").sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at)),
  ]
  let t = 0
  for (const j of order) {
    const m = mins(j)
    const byProgress = m * (1 - Math.min(99, j.progress) / 100)
    if (j.status === "laeuft") {
      const worked = timings ? workedMinutes(j, now) : null
      t += Math.max(1, byProgress, worked == null ? 0 : m - worked) + planMinutes(j, timings)
    } else t += m + planMinutes(j, timings)
    out.set(j.id, { left: Math.ceil(t), at: new Date(now + t * 60_000), ...(j.plan?.state === "wartet" ? { waitingPlan: true } : {}) })
  }
  return out
}

export const clock = (d: Date) => d.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })
export const minutesText = (m: number) => (m < 60 ? `${m} Min.` : `${Math.floor(m / 60)} Std. ${m % 60} Min.`)
