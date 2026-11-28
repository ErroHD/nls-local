// One action at a time: a second press while the first is still running gets the same promise back instead of
// starting the action again (an order must never go out twice from a double tap). Once it settles, the next
// press runs again.
export type Guard = { run<T>(fn: () => Promise<T>): Promise<T>; busy(): boolean }

export function createGuard(): Guard {
  let pending: Promise<unknown> | null = null
  return {
    run<T>(fn: () => Promise<T>): Promise<T> {
      if (pending) return pending as Promise<T>
      const p = (async () => {
        try {
          return await fn()
        } finally {
          pending = null
        }
      })()
      pending = p
      return p
    },
    busy: () => pending != null,
  }
}

/** Same content, same reference: lets a poll keep the old array/object so nothing re-renders when nothing changed. */
export function keepIfSame<T>(prev: T, next: T): T {
  if (prev === next) return prev
  try {
    return JSON.stringify(prev) === JSON.stringify(next) ? prev : next
  } catch {
    return next
  }
}

/** keepIfSame for lists of rows with an id: every unchanged row keeps its old object, so memoised rows skip their
 *  re-render when only one row changed (the 4 s progress poll used to re-render every card on the page). */
export function keepRows<T extends { id: string }>(prev: T[], next: T[]): T[] {
  if (prev === next) return prev
  const old = new Map(prev.map((r) => [r.id, r]))
  let same = prev.length === next.length
  const out = next.map((r, i) => {
    const o = old.get(r.id)
    const kept = o !== undefined && JSON.stringify(o) === JSON.stringify(r) ? o : r
    if (kept !== prev[i]) same = false
    return kept
  })
  return same ? prev : out
}
