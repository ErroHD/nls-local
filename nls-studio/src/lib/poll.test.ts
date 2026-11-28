import { describe, expect, test, vi } from "vitest"
import { backoff, startPoll, type PollEnv } from "./poll"
import { createGuard, keepIfSame } from "./guard"

describe("backoff", () => {
  test("doubles per failure, capped, base again after success", () => {
    expect([0, 1, 2, 3, 4].map((f) => backoff(15_000, f))).toEqual([15_000, 30_000, 60_000, 120_000, 240_000])
    expect(backoff(15_000, 5)).toBe(300_000)
    expect(backoff(15_000, 50)).toBe(300_000)
    expect(backoff(4_000, 3, 20_000)).toBe(20_000)
  })
})

/** A fake clock and a fake page: visible or hidden, and a button that fires "back online". */
function fakeEnv() {
  let t = 0
  let seq = 0
  const timers = new Map<number, { at: number; fn: () => void }>()
  const resume: (() => void)[] = []
  const env: PollEnv & { hidden: boolean } = {
    hidden: false,
    setTimeout(fn, ms) {
      timers.set(++seq, { at: t + ms, fn })
      return seq
    },
    clearTimeout(id) {
      timers.delete(id as number)
    },
    visible: () => !env.hidden,
    onResume(fn) {
      resume.push(fn)
      return () => resume.splice(resume.indexOf(fn), 1)
    },
  }
  /** Advances the clock, firing due timers in order and letting their promises settle. */
  async function advance(ms: number) {
    const end = t + ms
    for (;;) {
      const next = [...timers.entries()].sort((a, b) => a[1].at - b[1].at)[0]
      if (!next || next[1].at > end) break
      t = next[1].at
      timers.delete(next[0])
      next[1].fn()
      for (let i = 0; i < 5; i++) await Promise.resolve()
    }
    t = end
  }
  const nextIn = () => Math.min(...[...timers.values()].map((x) => x.at - t))
  return { env, advance, nextIn, comeBack: () => resume.forEach((f) => f()) }
}

describe("startPoll", () => {
  test("runs at once, then every base interval while it succeeds", async () => {
    const f = fakeEnv()
    const fn = vi.fn(async () => true)
    const p = startPoll(fn, 15_000, { env: f.env })
    await f.advance(0)
    expect(fn).toHaveBeenCalledTimes(1)
    await f.advance(45_000)
    expect(fn).toHaveBeenCalledTimes(4)
    p.stop()
  })

  test("backs off on errors (thrown or false) and returns to base after one success", async () => {
    const f = fakeEnv()
    const results = [false, false, false, true]
    const fn = vi.fn(async () => {
      const r = results.shift() ?? true
      if (r === false && results.length === 2) throw new Error("Netzwerk")
      return r
    })
    const p = startPoll(fn, 10_000, { env: f.env })
    await f.advance(0) // fail 1
    expect(f.nextIn()).toBe(20_000)
    await f.advance(20_000) // fail 2 (thrown)
    expect(f.nextIn()).toBe(40_000)
    await f.advance(40_000) // fail 3
    expect(f.nextIn()).toBe(80_000)
    expect(p.failures()).toBe(3)
    await f.advance(80_000) // ok
    expect(p.failures()).toBe(0)
    expect(f.nextIn()).toBe(10_000)
    p.stop()
  })

  test("coming back online runs at once and resets the back-off", async () => {
    const f = fakeEnv()
    let ok = false
    const fn = vi.fn(async () => ok)
    const p = startPoll(fn, 10_000, { env: f.env })
    await f.advance(0)
    await f.advance(20_000)
    expect(f.nextIn()).toBe(40_000)
    ok = true
    f.comeBack()
    await f.advance(0)
    expect(fn).toHaveBeenCalledTimes(3)
    expect(p.failures()).toBe(0)
    expect(f.nextIn()).toBe(10_000)
    p.stop()
  })

  test("a hidden tab does not run and does not count as a failure", async () => {
    const f = fakeEnv()
    const fn = vi.fn(async () => true)
    f.env.hidden = true
    const p = startPoll(fn, 10_000, { env: f.env })
    await f.advance(30_000)
    expect(fn).not.toHaveBeenCalled()
    expect(p.failures()).toBe(0)
    f.env.hidden = false
    await f.advance(10_000)
    expect(fn).toHaveBeenCalledTimes(1)
    p.stop()
  })

  test("stop cancels everything", async () => {
    const f = fakeEnv()
    const fn = vi.fn(async () => true)
    const p = startPoll(fn, 10_000, { env: f.env })
    p.stop()
    f.comeBack()
    await f.advance(60_000)
    expect(fn).not.toHaveBeenCalled()
  })
})

describe("order guard (no double submit)", () => {
  test("a second press while the first runs gets the same promise, the action runs once", async () => {
    const g = createGuard()
    let release!: () => void
    const action = vi.fn(() => new Promise<number>((r) => (release = () => r(3))))
    const a = g.run(action)
    const b = g.run(action)
    expect(g.busy()).toBe(true)
    expect(b).toBe(a)
    release()
    expect(await a).toBe(3)
    expect(action).toHaveBeenCalledTimes(1)
    expect(g.busy()).toBe(false)
  })

  test("after it settles (also on failure) the next press runs again", async () => {
    const g = createGuard()
    await expect(g.run(async () => Promise.reject(new Error("Tageslimit")))).rejects.toThrow("Tageslimit")
    expect(g.busy()).toBe(false)
    const action = vi.fn(async () => 1)
    await g.run(action)
    expect(action).toHaveBeenCalledTimes(1)
  })
})

test("keepIfSame keeps the old reference when the content is equal", () => {
  const prev = [{ id: "a", progress: 10 }]
  expect(keepIfSame(prev, [{ id: "a", progress: 10 }])).toBe(prev)
  const next = [{ id: "a", progress: 11 }]
  expect(keepIfSame(prev, next)).toBe(next)
})
