import type { JobState } from '../../shared/types'

export type JobMap = Record<string, JobState>

/**
 * Live events are the truth. The POST response is a snapshot taken at enqueue time and may
 * arrive after the job already moved on (or failed) — it only fills a gap, never overwrites.
 */
export function withJob(prev: JobMap, job: JobState, from: 'event' | 'response'): JobMap {
  if (from === 'response' && prev[job.id]) return prev
  return { ...prev, [job.id]: job }
}

/** After the event stream reconnects (server restart) only the server's list counts. */
export function jobsFromServer(list: JobState[]): JobMap {
  return Object.fromEntries(list.map((j) => [j.id, j]))
}
