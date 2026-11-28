import { useEffect, useRef } from "react"

// Polling that backs off on errors and comes back on its own. A failed run doubles the wait (base, 2x, 4x, ... up
// to `cap`); the first good run returns to the base interval. While the tab is hidden nothing runs; when it becomes
// visible again, or the browser reports it is back online, the poll runs at once with the back-off reset.

/** Wait before the next run after `failures` failed runs in a row. */
export function backoff(base: number, failures: number, cap = 300_000): number {
  if (failures <= 0) return base
  return Math.min(cap, base * 2 ** Math.min(failures, 20))
}

export type PollEnv = {
  setTimeout(fn: () => void, ms: number): unknown
  clearTimeout(id: unknown): void
  visible(): boolean
  /** Subscribes to "came back" signals (online, tab visible); returns the unsubscribe. */
  onResume(fn: () => void): () => void
}

const browserEnv: PollEnv = {
  setTimeout: (fn, ms) => window.setTimeout(fn, ms),
  clearTimeout: (id) => window.clearTimeout(id as number),
  visible: () => document.visibilityState === "visible",
  onResume(fn) {
    const onVis = () => document.visibilityState === "visible" && fn()
    window.addEventListener("online", fn)
    document.addEventListener("visibilitychange", onVis)
    return () => {
      window.removeEventListener("online", fn)
      document.removeEventListener("visibilitychange", onVis)
    }
  },
}

export type Poller = { stop(): void; /** run now (e.g. a retry button); resets the back-off */ now(): void; failures(): number }

/**
 * Runs `fn` now and then again and again. `fn` resolves true on success, false (or throws) on failure.
 * Never runs two at once: a resume signal during a run is folded into the next schedule.
 */
export function startPoll(fn: () => Promise<boolean>, base: number, opts: { cap?: number; env?: PollEnv; immediate?: boolean } = {}): Poller {
  const env = opts.env ?? browserEnv
  let fails = 0
  let timer: unknown = null
  let running = false
  let stopped = false

  const schedule = (ms: number) => {
    if (stopped) return
    if (timer != null) env.clearTimeout(timer)
    timer = env.setTimeout(tick, ms)
  }
  async function tick() {
    timer = null
    if (stopped || running) return
    if (!env.visible()) return schedule(base) // hidden: check again later, without counting a failure
    running = true
    let ok = false
    try {
      ok = await fn()
    } catch {
      ok = false
    }
    running = false
    fails = ok ? 0 : fails + 1
    schedule(backoff(base, fails, opts.cap))
  }
  const now = () => {
    fails = 0
    if (!running) schedule(0)
  }
  const off = env.onResume(now)
  if (opts.immediate !== false) schedule(0)
  else schedule(base)
  return {
    stop() {
      stopped = true
      off()
      if (timer != null) env.clearTimeout(timer)
    },
    now,
    failures: () => fails,
  }
}

/** React wrapper: the latest `fn` is always called, the poll itself only restarts when `base` or `enabled` change. */
export function usePoll(fn: () => Promise<boolean>, base: number, enabled = true, immediate = true): React.RefObject<Poller | null> {
  const latest = useRef(fn)
  latest.current = fn
  const handle = useRef<Poller | null>(null)
  useEffect(() => {
    if (!enabled) return
    const p = startPoll(() => latest.current(), base, { immediate })
    handle.current = p
    return () => {
      p.stop()
      handle.current = null
    }
  }, [base, enabled, immediate])
  return handle
}
