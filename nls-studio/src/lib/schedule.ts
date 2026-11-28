import type { VideoSchedule } from "./types"

/** Value identity of a schedule. Polling returns a new object every time; only a real
 *  change may reset what the user is editing. */
export function scheduleKey(s: VideoSchedule): string {
  return [s.active, s.per_day, [...s.formats].sort().join("+"), s.run_hour, s.last_run ?? ""].join("|")
}

/** The autopilot is optional: if its table is missing or unreadable, the rest of the app still loads. */
export async function withDefault<T>(p: Promise<T>, fallback: T): Promise<T> {
  try {
    return await p
  } catch {
    return fallback
  }
}
