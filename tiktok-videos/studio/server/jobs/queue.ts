import { randomBytes } from 'node:crypto'
import { PHASES, type JobKind, type JobState, type Phase, type PhaseState } from '../../shared/types'
import { FfmpegError } from '../render/ffmpeg'

export interface JobControl {
  phase(p: Phase): void
  skip(p: Phase): void
  progress(fraction: number): void
  /** A file of the job that is ready before the job ends (Just cut: its finished soundtrack, JobState.audio). */
  audio?(file: string): void
  readonly signal: AbortSignal
}

export type JobRun = (ctl: JobControl) => Promise<string | null>

const EMIT_EVERY_MS = 250

export function createQueue(onUpdate: (job: JobState) => void, now = () => Date.now()) {
  const jobs = new Map<string, JobState>()
  const pending: { job: JobState; run: JobRun }[] = []
  const lastEmit = new Map<string, number>()
  let running = false

  function emit(job: JobState, force = false): void {
    const t = now()
    if (!force && t - (lastEmit.get(job.id) ?? 0) < EMIT_EVERY_MS) return
    lastEmit.set(job.id, t)
    onUpdate(job)
  }

  function enqueue(projectId: string, kind: JobKind, run: JobRun): JobState {
    const phases = Object.fromEntries(PHASES.map((p) => [p, 'pending'])) as Record<Phase, PhaseState>
    const job: JobState = {
      id: `j-${randomBytes(4).toString('hex')}`,
      projectId,
      kind,
      status: 'queued',
      phase: 'laden',
      phases,
      percent: 0,
      etaSeconds: null,
      message: null,
      log: [],
      output: null,
      createdAt: new Date(now()).toISOString(),
    }
    jobs.set(job.id, job)
    pending.push({ job, run })
    emit(job, true)
    void pump()
    return job
  }

  async function pump(): Promise<void> {
    if (running) return
    const next = pending.shift()
    if (!next) return
    running = true
    const { job, run } = next
    const ac = new AbortController()
    let phaseStart = now()
    job.status = 'running'
    const ctl: JobControl = {
      signal: ac.signal,
      phase(p) {
        if (job.phases[job.phase] === 'active') job.phases[job.phase] = 'done'
        for (const q of PHASES) {
          if (q === p) break
          if (job.phases[q] === 'pending') job.phases[q] = 'skip'
        }
        job.phase = p
        job.phases[p] = 'active'
        job.percent = 0
        job.etaSeconds = null
        phaseStart = now()
        emit(job, true)
      },
      skip(p) {
        job.phases[p] = 'skip'
        emit(job, true)
      },
      audio(file) {
        job.audio = file
        emit(job, true)
      },
      progress(f) {
        const c = Math.max(0, Math.min(1, f))
        job.percent = Math.round(c * 1000) / 10
        const elapsed = (now() - phaseStart) / 1000
        job.etaSeconds = c > 0.02 && c < 1 ? Math.round((elapsed * (1 - c)) / c) : null
        emit(job)
      },
    }
    try {
      job.output = await run(ctl)
      for (const p of PHASES) {
        if (job.phases[p] === 'active') job.phases[p] = 'done'
        else if (job.phases[p] === 'pending') job.phases[p] = 'skip'
      }
      job.status = 'done'
      job.percent = 100
      job.etaSeconds = null
    } catch (err) {
      job.status = 'error'
      job.phases[job.phase] = 'error'
      job.message = err instanceof Error ? err.message : String(err)
      job.log = err instanceof FfmpegError ? err.log : []
    } finally {
      running = false
      emit(job, true)
      void pump()
    }
  }

  return {
    enqueue,
    list: () => [...jobs.values()],
    get: (id: string) => jobs.get(id) ?? null,
    busy: (projectId: string) => [...jobs.values()].some((j) => j.projectId === projectId && (j.status === 'queued' || j.status === 'running')),
  }
}

export type Queue = ReturnType<typeof createQueue>
