import { describe, expect, it } from "vitest"
import { etas, LOCAL_BASE, LOCAL_PLAN_MINUTES, planMinutes, renderMinutes, type Timings } from "./eta"
import type { VideoJob } from "./types"

const job = (p: Partial<VideoJob>): VideoJob => ({ id: "j", owner_email: "lokal", format: "justcut", orientation: "portrait", title: "", status: "wartet", progress: 0, message: "", storage_path: "", duration: null, size_bytes: null, created_at: "2026-11-28T16:08:28.000Z", finished_at: null, ...p })
const NOW = Date.parse("2026-11-28T16:08:35.000Z") // the customer test: Just Cut taken at 17:08:35 local
const LOCAL: Timings = { kinds: {}, planMode: "claude" }

describe("ETA (NLS Local calibrated on this computer)", () => {
  it("starts from customer-PC defaults, not the render PC's 5 minutes", () => {
    const j = job({ status: "laeuft", started_at: "2026-11-28T16:08:35.000Z" })
    const e = etas([j], [], NOW, LOCAL).get("j")!
    // 15 min render + 2 min for the plan: ~17:25 local, it was done 17:24 (the site said 17:13)
    expect(e.left).toBe(LOCAL_BASE["justcut:portrait"] + LOCAL_PLAN_MINUTES)
    // the team app keeps its render-PC average
    expect(etas([j], [], NOW).get("j")!.left).toBe(5)
  })

  it("uses the median this computer measured, the plan wait apart", () => {
    const t: Timings = { kinds: { "justcut:portrait": { minutes: 15.3, n: 3, planMinutes: 0.7 } }, planMode: "claude" }
    expect(renderMinutes([], t)({ format: "justcut", orientation: "portrait" })).toBe(15.3)
    expect(planMinutes({ format: "justcut", orientation: "portrait" }, t)).toBe(0.7)
    // no plan wait with the rule planner, for other formats, or once the plan is there
    expect(planMinutes({ format: "justcut", orientation: "portrait" }, { ...t, planMode: "regeln" })).toBe(0)
    expect(planMinutes({ format: "storytelling", orientation: "portrait" }, t)).toBe(0)
    expect(planMinutes({ format: "justcut", orientation: "portrait", plan: { state: "fertig", dump: "", plan: "" } }, t)).toBe(0)
  })

  it("a slow run is never shown as nearly done: the larger of progress and elapsed time", () => {
    const t: Timings = { kinds: { "justcut:portrait": { minutes: 10, n: 4 } }, planMode: "regeln" }
    // 9 minutes in, 90 %: progress says 1 min, time says 1 min
    const a = job({ status: "laeuft", progress: 90, started_at: new Date(NOW - 9 * 60_000).toISOString() })
    expect(etas([a], [], NOW, t).get("j")!.left).toBe(1)
    // 2 minutes in but already 90 % (progress runs ahead early): the time says 8 min
    const b = job({ status: "laeuft", progress: 90, started_at: new Date(NOW - 2 * 60_000).toISOString() })
    expect(etas([b], [], NOW, t).get("j")!.left).toBe(8)
  })

  it("marks a video waiting for its plan from Claude, and counts the wait out of its work time", () => {
    const t: Timings = { kinds: { "justcut:portrait": { minutes: 10, n: 4, planMinutes: 1 } }, planMode: "claude" }
    const since = new Date(NOW - 5 * 60_000).toISOString()
    const j = job({ status: "laeuft", progress: 68, started_at: new Date(NOW - 11 * 60_000).toISOString(), plan: { state: "wartet", dump: "d", plan: "p", since } })
    const e = etas([j, job({ id: "k", created_at: "2026-11-28T16:09:00.000Z" })], [], NOW, t)
    expect(e.get("j")!.waitingPlan).toBe(true)
    // 6 min worked of 10 -> 4 left (progress says 3.2), plus the plan's 1 min
    expect(e.get("j")!.left).toBe(5)
    // the next one waits behind it: 5 + 10 + 1
    expect(e.get("k")!.left).toBe(16)
  })
})
