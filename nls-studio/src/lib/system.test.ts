import { describe, expect, test } from "vitest"
import { activeWorkers, ago, capacity, customerDone, hourly, last24h, lastFailures, OFFLINE_AFTER_MS, queueView, renderMin, timeline, windowHours, workerViews, type SysJob, type WorkerBeat } from "./system"

// 2026-11-23 is winter time: Berlin = UTC+1. 10:00 UTC is 11:00 in Berlin, outside the 20-6 window.
const NOON = Date.parse("2026-11-23T10:00:00Z")
const NIGHT = Date.parse("2026-11-23T21:00:00Z") // 22:00 Berlin, window open
const W = { from: 20, to: 6 }
const iso = (t: number) => new Date(t).toISOString()
const min = 60_000

let n = 0
function job(p: Partial<SysJob>): SysJob {
  n++
  return {
    id: `j${n}`, owner_email: "kunde@x.de", format: "storytelling", orientation: "portrait", title: "", status: "fertig", progress: 100, message: "",
    storage_path: "", duration: null, size_bytes: null, created_at: iso(NOON - 60 * min), started_at: null, finished_at: null, worker: "", ...p,
  }
}
const beat = (name: string, seenAgoMs: number, current: string | null = null): WorkerBeat => ({ name, last_seen: iso(NOON - seenAgoMs), current_job: current, version: "abc123" })

describe("workerViews: online state", () => {
  test("fresh heartbeat with a running job is busy, without one idle, a stale one offline", () => {
    const run = job({ status: "laeuft", progress: 40, worker: "w1", started_at: iso(NOON - 3 * min) })
    const v = workerViews([beat("w1", 10_000, run.id), beat("w2", 20_000), beat("pc", OFFLINE_AFTER_MS + 1000)], [run], NOON)
    expect(v.map((x) => [x.name, x.state])).toEqual([["w1", "busy"], ["w2", "idle"], ["pc", "offline"]])
    expect(v[0].job?.id).toBe(run.id)
    expect(activeWorkers(v)).toBe(2)
  })

  test("exactly at the limit still counts as online", () => {
    expect(workerViews([beat("w1", OFFLINE_AFTER_MS)], [], NOON)[0].state).toBe("idle")
  })

  test("offline while holding a running job is flagged stuck", () => {
    const run = job({ status: "laeuft", worker: "pc", started_at: iso(NOON - 50 * min) })
    const [v] = workerViews([beat("pc", 10 * min)], [run], NOON)
    expect(v.state).toBe("offline")
    expect(v.stuck).toBe(true)
  })

  test("without v15 (no heartbeats): machines come from the jobs, busy only with a running job", () => {
    const jobs = [
      job({ status: "laeuft", worker: "render-pc-w1", started_at: iso(NOON - 2 * min) }),
      job({ status: "fertig", worker: "render-pc-w2", started_at: iso(NOON - 30 * min), finished_at: iso(NOON - 20 * min) }),
    ]
    const v = workerViews(null, jobs, NOON)
    expect(v.map((x) => [x.name, x.state])).toEqual([["render-pc-w1", "busy"], ["render-pc-w2", "unknown"]])
    expect(v[1].lastActive).toBe(NOON - 20 * min)
    expect(v[1].lastSeen).toBeNull()
    expect(activeWorkers(v)).toBe(2)
  })

  test("a machine whose worker sends no heartbeat yet is judged by its jobs, not called offline", () => {
    const v = workerViews([beat("w1", 5000)], [job({ status: "laeuft", worker: "old-pc", started_at: iso(NOON - min) })], NOON)
    expect(v.find((x) => x.name === "old-pc")?.state).toBe("busy")
  })

  test("jobs done today count Berlin calendar days, not the last 24 h", () => {
    const jobs = [
      job({ worker: "w1", started_at: iso(NOON - 70 * min), finished_at: iso(NOON - 60 * min) }),
      // 2026-11-22 23:30 UTC = 2026-11-23 00:30 Berlin: today
      job({ worker: "w1", started_at: iso(Date.parse("2026-11-22T23:20:00Z")), finished_at: "2026-11-22T23:30:00Z" }),
      // 2026-11-22 22:30 UTC = 23:30 Berlin the day before
      job({ worker: "w1", started_at: iso(Date.parse("2026-11-22T22:20:00Z")), finished_at: "2026-11-22T22:30:00Z" }),
      job({ worker: "w1", status: "fehler", finished_at: iso(NOON - 5 * min) }),
    ]
    expect(workerViews(null, jobs, NOON)[0].doneToday).toBe(2)
  })

  test("a machine silent for over a week with no recent job is dropped", () => {
    expect(workerViews([beat("old", 8 * 86_400_000), beat("w1", 1000)], [], NOON).map((v) => v.name)).toEqual(["w1"])
  })
})

describe("queue ETA", () => {
  const team = new Set(["team@nls.de"])

  test("empty queue has no clear time", () => {
    const q = queueView([], team, W, 2, NIGHT)
    expect(q.clearAt).toBeNull()
    expect(q.waiting).toBe(0)
    expect(q.open).toBe(true)
    expect(q.closesAt).toBe(Date.parse("2026-11-24T05:00:00Z"))
  })

  test("inside the window: work is shared by the machines", () => {
    // 4 waiting storytelling (base 10 min each, no measured jobs) on 2 machines = 20 min
    const jobs = [1, 2, 3, 4].map(() => job({ status: "wartet", progress: 0 }))
    const q = queueView(jobs, team, W, 2, NIGHT)
    expect(q.clearAt).toBe(NIGHT + 20 * min)
    expect(q.byFormat.find((f) => f.id === "storytelling")?.n).toBe(4)
  })

  test("uses measured averages and the progress of the running job", () => {
    const done = [job({ format: "justcut", started_at: iso(NIGHT - 30 * min), finished_at: iso(NIGHT - 22 * min) })] // 8 min
    const run = job({ format: "justcut", status: "laeuft", progress: 50, started_at: iso(NIGHT - 4 * min), worker: "w1" })
    const wait = job({ format: "justcut", status: "wartet", progress: 0 })
    const q = queueView([...done, run, wait], team, W, 1, NIGHT)
    expect(q.clearAt).toBe(NIGHT + (4 + 8) * min)
  })

  test("outside the window: team jobs now, customer jobs from 20:00", () => {
    const jobs = [job({ status: "wartet", owner_email: "team@nls.de" }), job({ status: "wartet" })]
    const q = queueView(jobs, team, W, 1, NOON)
    expect(q.team).toBe(1)
    expect(q.customer).toBe(1)
    expect(q.open).toBe(false)
    expect(q.opensAt).toBe(Date.parse("2026-11-23T19:00:00Z"))
    expect(q.clearAt).toBe(Date.parse("2026-11-23T19:10:00Z"))
  })

  test("customer work that does not fit in one night continues the next", () => {
    // 1 machine, 10 h window = 600 min; 61 storytelling at 10 min = 610 min -> 10 min into the next night
    const jobs = Array.from({ length: 61 }, () => job({ status: "wartet" }))
    const q = queueView(jobs, team, W, 1, NOON)
    expect(q.clearAt).toBe(Date.parse("2026-11-24T19:10:00Z"))
  })

  test("no machine online: stalled, no estimate", () => {
    const q = queueView([job({ status: "wartet" })], team, W, 0, NIGHT)
    expect(q.stalled).toBe(true)
    expect(q.clearAt).toBeNull()
  })

  test("customerDone without a window renders straight through", () => {
    expect(customerDone(NOON, 90, 3, { from: 0, to: 0 })).toBe(NOON + 30 * min)
  })
})

describe("per-format stats", () => {
  test("finished vs failed and average render minutes of the last 24 h", () => {
    const jobs = [
      job({ format: "viral", started_at: iso(NOON - 10 * min), finished_at: iso(NOON - 8 * min) }), // 2
      job({ format: "viral", started_at: iso(NOON - 20 * min), finished_at: iso(NOON - 16 * min) }), // 4
      job({ format: "viral", status: "fehler", message: "Kein Sound", finished_at: iso(NOON - 5 * min) }),
      job({ format: "viral", started_at: iso(NOON - 30 * 60 * min), finished_at: iso(NOON - 29 * 60 * min) }), // older than 24 h
      job({ format: "ki", finished_at: iso(NOON - 60 * min) }), // no start time: counted, not averaged
    ]
    const s = last24h(jobs, NOON)
    const viral = s.find((x) => x.id === "viral")!
    expect(viral).toMatchObject({ done: 2, failed: 1, avgMin: 3 })
    expect(s.find((x) => x.id === "ki")).toMatchObject({ done: 1, failed: 0, avgMin: null })
    expect(s.find((x) => x.id === "slideshow")).toMatchObject({ done: 0, failed: 0, avgMin: null })
  })

  test("renderMin rejects missing and implausible times", () => {
    expect(renderMin({ started_at: null, finished_at: iso(NOON) })).toBeNull()
    expect(renderMin({ started_at: iso(NOON), finished_at: iso(NOON - min) })).toBeNull()
    expect(renderMin({ started_at: iso(NOON - 5 * min), finished_at: iso(NOON) })).toBe(5)
  })

  test("lastFailures: newest first, only the last 24 h", () => {
    const a = job({ status: "fehler", finished_at: iso(NOON - 5 * min) })
    const b = job({ status: "fehler", finished_at: iso(NOON - 1 * min) })
    const old = job({ status: "fehler", finished_at: iso(NOON - 25 * 60 * min) })
    expect(lastFailures([a, old, b], NOON).map((j) => j.id)).toEqual([b.id, a.id])
  })
})

describe("capacity", () => {
  test("window minutes times machines over the weighted average", () => {
    const stats = [
      { id: "storytelling" as const, label: "", done: 1, failed: 0, avgMin: 10 },
      { id: "viral" as const, label: "", done: 3, failed: 0, avgMin: 2 },
    ]
    // weighted avg = (10 + 6) / 4 = 4 min; 600 min * 4 machines / 4 = 600
    expect(capacity(stats, 4, W)).toMatchObject({ perNight: 600, avgMin: 4, hours: 10, workers: 4 })
  })

  test("no finished jobs or no machine: no number", () => {
    expect(capacity([{ id: "ki", label: "", done: 0, failed: 2, avgMin: null }], 2, W)).toBeNull()
    expect(capacity([{ id: "ki", label: "", done: 2, failed: 0, avgMin: 4 }], 0, W)).toBeNull()
  })

  test("window hours", () => {
    expect(windowHours({ from: 20, to: 6 })).toBe(10)
    expect(windowHours({ from: 1, to: 5 })).toBe(4)
    expect(windowHours({ from: 3, to: 3 })).toBe(24)
  })
})

describe("timeline", () => {
  test("from 11:00: the window 20-6 sits at 9/24 to 19/24, ticks at 12, 18, 0, 6", () => {
    const t = timeline(NOON, W)
    expect(t.open).toEqual([[9 / 24, 19 / 24]])
    expect(t.ticks.map((x) => x.at)).toEqual([1 / 24, 7 / 24, 13 / 24, 19 / 24])
  })

  test("from 22:00 (open): open now until 06:00, again from 20:00", () => {
    const t = timeline(NIGHT, W)
    expect(t.open).toEqual([[0, 8 / 24], [22 / 24, 1]])
  })

  test("no window: open all along", () => {
    expect(timeline(NOON, { from: 5, to: 5 }).open).toEqual([[0, 1]])
  })
})

describe("hourly", () => {
  test("24 buckets, oldest first, the running hour last; older than 24 h and waiting jobs ignored", () => {
    const jobs = [
      job({ finished_at: iso(NOON - 1 * min) }), // 09:59 UTC: hour before NOON's hour
      job({ finished_at: iso(NOON + 0) }), // 10:00: running hour
      job({ status: "fehler", finished_at: iso(NOON) }),
      job({ finished_at: iso(NOON - 23 * 60 * min) }), // first bucket
      job({ finished_at: iso(NOON - 25 * 60 * min) }), // too old
      job({ status: "wartet", finished_at: null }),
    ]
    const h = hourly(jobs, NOON)
    expect(h).toHaveLength(24)
    expect(h[23]).toMatchObject({ start: NOON, done: 1, failed: 1 })
    expect(h[22].done).toBe(1)
    expect(h[0]).toMatchObject({ start: NOON - 23 * 60 * min, done: 1 })
    expect(h.reduce((s, x) => s + x.done + x.failed, 0)).toBe(4)
  })
})

test("ago", () => {
  expect(ago(NOON - 12_000, NOON)).toBe("vor 12 s")
  expect(ago(NOON - 4 * min, NOON)).toBe("vor 4 Min.")
  expect(ago(NOON - 3 * 60 * min, NOON)).toBe("vor 3 Std.")
  expect(ago(NOON - 72 * 60 * min, NOON)).toBe("vor 3 Tagen")
})
