// The team's System view: render machines, queue, the last 24 hours and the night capacity. Pure functions over
// the job rows and the worker heartbeats (schema-v15 studio_workers), so every number can be tested without a clock.
// Before v15 is applied there are no heartbeats (`beats` is null): machines are then known only from the jobs they
// took, and online/offline cannot be told, only "rendert" from a running job.
import { berlin, nextBerlinHour, renderOpen } from "./day"
import { renderMinutes } from "./eta"
import { FORMATS } from "./formats"
import type { JobFormat, VideoJob } from "./types"

/** One row of studio_workers: upserted by every render worker about every 30 s. */
export type WorkerBeat = { name: string; last_seen: string; current_job: string | null; version: string }
/** A job with the worker that claimed it (studio_video_jobs.worker, '' while waiting). */
export type SysJob = VideoJob & { worker?: string }

/** Three missed beats (30 s each) and the machine counts as offline. */
export const OFFLINE_AFTER_MS = 90_000
/** A machine that has not beaten for a week and took no job in the last 24 h is dropped from the list. */
const FORGET_AFTER_MS = 7 * 86_400_000
export const GOAL = { low: 1000, high: 1500 } as const

export type WorkerState = "busy" | "idle" | "offline" | "unknown"

export type WorkerView = {
  name: string
  state: WorkerState
  /** The job it renders right now. */
  job: SysJob | null
  doneToday: number
  /** Last heartbeat (ms), null without v15. */
  lastSeen: number | null
  /** Last job start or finish it is known for (ms). */
  lastActive: number | null
  version: string
  /** Offline but still holding a running job: that job hangs until someone puts it back. */
  stuck: boolean
}

const ms = (iso: string | null | undefined) => (iso ? Date.parse(iso) : NaN)
const sameBerlinDay = (a: number, b: number) => {
  const x = berlin(a)
  const y = berlin(b)
  return x.y === y.y && x.mo === y.mo && x.d === y.d
}

const ORDER: Record<WorkerState, number> = { busy: 0, idle: 1, unknown: 2, offline: 3 }

export function workerViews(beats: WorkerBeat[] | null, jobs: SysJob[], now: number): WorkerView[] {
  const names = new Set<string>()
  for (const j of jobs) if (j.worker) names.add(j.worker)
  for (const b of beats ?? []) if (now - ms(b.last_seen) < FORGET_AFTER_MS || names.has(b.name)) names.add(b.name)

  const views = [...names].map((name): WorkerView => {
    const mine = jobs.filter((j) => j.worker === name)
    const running = mine.filter((j) => j.status === "laeuft").sort((a, b) => ms(b.started_at) - ms(a.started_at))[0] ?? null
    const beat = beats?.find((b) => b.name === name)
    const lastSeen = beat ? ms(beat.last_seen) : null
    const fresh = lastSeen != null && now - lastSeen <= OFFLINE_AFTER_MS
    const beatJob = beat?.current_job ? (jobs.find((j) => j.id === beat.current_job) ?? null) : null
    const job = running ?? beatJob
    let state: WorkerState
    // a machine without any heartbeat row (table missing, or its worker not updated yet) is judged by its jobs only
    if (beat) state = fresh ? (job || beat.current_job ? "busy" : "idle") : "offline"
    else state = running ? "busy" : "unknown"
    const times = mine.flatMap((j) => [ms(j.started_at), ms(j.finished_at)]).filter((t) => Number.isFinite(t))
    return {
      name,
      state,
      job: state === "offline" ? running : job,
      doneToday: mine.filter((j) => j.status === "fertig" && Number.isFinite(ms(j.finished_at)) && sameBerlinDay(ms(j.finished_at), now)).length,
      lastSeen,
      lastActive: times.length ? Math.max(...times) : null,
      version: beat?.version ?? "",
      stuck: state === "offline" && Boolean(running),
    }
  })
  return views.sort((a, b) => ORDER[a.state] - ORDER[b.state] || a.name.localeCompare(b.name))
}

/** Machines that can take work now: heartbeat fresh, or (without v15) every machine seen in the last 24 h. */
export function activeWorkers(views: WorkerView[]): number {
  return views.filter((v) => v.state !== "offline").length
}

export type Window = { from: number; to: number }

/** Length of the nightly render window in hours (20 to 6 = 10; same hour on both ends = no window, 24). */
export function windowHours({ from, to }: Window): number {
  if (from === to) return 24
  return from > to ? 24 - from + to : to - from
}

/**
 * When `work` minutes of customer videos are done on `workers` machines, starting at `start`: customer jobs only
 * render inside the window, so work that does not fit before the window closes continues the next night.
 */
export function customerDone(start: number, work: number, workers: number, w: Window): number {
  let t = start
  let left = work
  for (let guard = 0; left > 0.01 && guard < 60; guard++) {
    if (!renderOpen(t, w.from, w.to)) t = nextBerlinHour(t, w.from)
    const end = w.from === w.to ? Infinity : nextBerlinHour(t, w.to)
    const cap = ((end - t) / 60_000) * workers
    if (left <= cap) return t + (left / workers) * 60_000
    left -= cap
    t = end
  }
  return t
}

export type QueueView = {
  waiting: number
  running: number
  byFormat: { id: JobFormat; label: string; n: number }[]
  team: number
  customer: number
  open: boolean
  /** Next window start while closed, window end while open (null without a window). */
  opensAt: number | null
  closesAt: number | null
  workers: number
  /** When everything waiting and running should be done; null when the queue is empty or no machine is up. */
  clearAt: number | null
  /** Waiting work but no machine online. */
  stalled: boolean
}

/**
 * The queue and an estimate of when it is empty. Each job costs the measured average of its kind (lib/eta.ts);
 * the machines work in parallel. Team jobs render any time, customer jobs only inside the window. An estimate:
 * the worker claims oldest first, mixing both, which this treats as team work first.
 */
export function queueView(jobs: SysJob[], teamEmails: Set<string>, w: Window, workers: number, now: number): QueueView {
  const waiting = jobs.filter((j) => j.status === "wartet")
  const running = jobs.filter((j) => j.status === "laeuft")
  const minutes = renderMinutes(jobs.filter((j) => j.status === "fertig"))
  const team = waiting.filter((j) => teamEmails.has(j.owner_email))
  const customer = waiting.filter((j) => !teamEmails.has(j.owner_email))
  const open = renderOpen(now, w.from, w.to)
  const windowed = w.from !== w.to

  const runWork = running.reduce((s, j) => s + Math.max(0.5, minutes(j) * (1 - Math.min(99, j.progress) / 100)), 0)
  const teamWork = team.reduce((s, j) => s + minutes(j), 0)
  const custWork = customer.reduce((s, j) => s + minutes(j), 0)
  const busy = waiting.length + running.length > 0

  let clearAt: number | null = null
  if (busy && workers > 0) {
    const teamDone = now + ((runWork + teamWork) / workers) * 60_000
    clearAt = custWork > 0 ? customerDone(teamDone, custWork, workers, w) : teamDone
  }

  return {
    waiting: waiting.length,
    running: running.length,
    byFormat: FORMATS.map((f) => ({ id: f.id, label: f.label, n: waiting.filter((j) => j.format === f.id).length })),
    team: team.length,
    customer: customer.length,
    open,
    opensAt: windowed && !open ? nextBerlinHour(now, w.from) : null,
    closesAt: windowed && open ? nextBerlinHour(now, w.to) : null,
    workers,
    clearAt,
    stalled: waiting.length > 0 && workers === 0,
  }
}

export type FormatStat = { id: JobFormat; label: string; done: number; failed: number; avgMin: number | null }

/** Render minutes of one finished job, or null when the times are missing or implausible. */
export function renderMin(j: Pick<VideoJob, "started_at" | "finished_at">): number | null {
  const m = (ms(j.finished_at) - ms(j.started_at)) / 60_000
  return Number.isFinite(m) && m > 0 && m < 180 ? m : null
}

/** Finished vs failed per format in the 24 h before `now`, and the average render minutes of the finished ones. */
export function last24h(jobs: SysJob[], now: number): FormatStat[] {
  const since = now - 86_400_000
  const inRange = (j: SysJob) => {
    const t = ms(j.finished_at ?? j.created_at)
    return t >= since && t <= now
  }
  return FORMATS.map((f) => {
    const mine = jobs.filter((j) => j.format === f.id && inRange(j))
    const done = mine.filter((j) => j.status === "fertig")
    const mins = done.map(renderMin).filter((m): m is number => m != null)
    return {
      id: f.id,
      label: f.label,
      done: done.length,
      failed: mine.filter((j) => j.status === "fehler").length,
      avgMin: mins.length ? mins.reduce((a, b) => a + b, 0) / mins.length : null,
    }
  })
}

export type HourBucket = { start: number; done: number; failed: number }

/** Finished and failed jobs per hour over the 24 h before `now`, oldest hour first (24 buckets, the last one
 *  is the running hour). For the bar sparkline on the System page. */
export function hourly(jobs: SysJob[], now: number): HourBucket[] {
  const H = 3_600_000
  const top = Math.floor(now / H) * H // start of the running hour
  const out: HourBucket[] = Array.from({ length: 24 }, (_, i) => ({ start: top - (23 - i) * H, done: 0, failed: 0 }))
  for (const j of jobs) {
    if (j.status !== "fertig" && j.status !== "fehler") continue
    const t = ms(j.finished_at ?? j.created_at)
    if (!(t <= now)) continue
    const i = 23 - Math.floor((top - Math.floor(t / H) * H) / H)
    if (i < 0 || i > 23) continue
    if (j.status === "fertig") out[i].done++
    else out[i].failed++
  }
  return out
}

/** The newest failures (24 h), with the reason the worker wrote. */
export function lastFailures(jobs: SysJob[], now: number, n = 5): SysJob[] {
  const since = now - 86_400_000
  return jobs
    .filter((j) => j.status === "fehler" && ms(j.finished_at ?? j.created_at) >= since)
    .sort((a, b) => ms(b.finished_at ?? b.created_at) - ms(a.finished_at ?? a.created_at))
    .slice(0, n)
}

export type Capacity = { perNight: number; avgMin: number; workers: number; hours: number; share: number }

/**
 * Videos per night at the current speed: window minutes times machines, divided by the average render time of the
 * last 24 h weighted by what was actually made. null while nothing finished (no speed to go on) or no machine is known.
 */
export function capacity(stats: FormatStat[], workers: number, w: Window): Capacity | null {
  let n = 0
  let sum = 0
  for (const s of stats)
    if (s.avgMin != null && s.done > 0) {
      n += s.done
      sum += s.avgMin * s.done
    }
  if (!n || workers <= 0) return null
  const avgMin = sum / n
  const hours = windowHours(w)
  const perNight = Math.floor((hours * 60 * workers) / avgMin)
  return { perNight, avgMin, workers, hours, share: perNight / GOAL.low }
}

/**
 * The next `span` ms as a strip: where the customer render window is open (as 0..1 fractions of the strip) and
 * a tick at every Berlin hour divisible by 6, for the night timeline on the System page.
 */
export function timeline(now: number, w: Window, span = 86_400_000): { open: [number, number][]; ticks: { at: number; t: number }[] } {
  const end = now + span
  const frac = (t: number) => Math.min(1, Math.max(0, (t - now) / span))
  const open: [number, number][] = []
  if (w.from === w.to) open.push([0, 1])
  else {
    let start = renderOpen(now, w.from, w.to) ? now : nextBerlinHour(now, w.from)
    for (let guard = 0; start < end && guard < 4; guard++) {
      const stop = nextBerlinHour(start, w.to)
      open.push([frac(start), frac(stop)])
      start = nextBerlinHour(stop, w.from)
    }
  }
  const ticks: { at: number; t: number }[] = []
  for (let t = nextBerlinHour(now, (berlin(now).h + 1) % 24); t < end; t = nextBerlinHour(t, (berlin(t).h + 1) % 24))
    if (berlin(t).h % 6 === 0) ticks.push({ at: frac(t), t })
  return { open, ticks }
}

/** "vor 12 s", "vor 4 Min.", "vor 3 Std.", "vor 2 Tagen". */
export function ago(then: number, now: number): string {
  const s = Math.max(0, Math.round((now - then) / 1000))
  if (s < 60) return `vor ${s} s`
  const m = Math.floor(s / 60)
  if (m < 60) return `vor ${m} Min.`
  const h = Math.floor(m / 60)
  if (h < 48) return `vor ${h} Std.`
  return `vor ${Math.floor(h / 24)} Tagen`
}
