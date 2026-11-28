import { PHASES, type JobKind, type JobState, type Phase, type PhaseState } from '../../shared/types'
import { formatEta, formatPercent, PHASE_LABEL } from '@/lib/format'

const FILL: Record<PhaseState, string> = {
  pending: 'bg-state-pending',
  skip: 'bg-state-pending',
  active: 'bg-state-active',
  done: 'bg-state-verified',
  error: 'bg-state-fault',
}
const KIND: Record<JobKind, string> = { analyze: 'Analyse', preview: 'Vorschau', final: 'Final' }

export function PhaseBar({ job }: { job: JobState }) {
  const counted = PHASES.filter((p) => job.phases[p] !== 'skip')
  const done = counted.filter((p) => job.phases[p] === 'done').length
  const active = job.phases[job.phase] === 'active' ? job.percent / 100 : 0
  const overall = job.status === 'done' ? 100 : counted.length ? ((done + active) / counted.length) * 100 : 0
  const fill = (p: Phase) => {
    const s = job.phases[p]
    return s === 'done' || s === 'error' ? 1 : s === 'active' ? job.percent / 100 : 0
  }
  const status = job.status === 'queued' ? 'wartet' : job.status === 'running' ? `${PHASE_LABEL[job.phase]} läuft` : job.status === 'done' ? 'fertig' : 'Fehler'
  const tone = job.status === 'error' ? 'text-state-fault-text' : job.status === 'done' ? 'text-state-verified-text' : 'text-state-active'

  return (
    <div className="panel mt-6 p-4">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-sm" aria-live="polite">
          {KIND[job.kind]} · <span className={tone}>{status}</span>
        </p>
        <p className="font-mono text-sm" data-tabular>
          {formatPercent(overall)}
        </p>
      </div>
      <div
        role="progressbar"
        aria-label={`${KIND[job.kind]}: Fortschritt`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(overall)}
        aria-valuetext={`${status}, ${formatPercent(overall)}`}
        className="mt-3 grid grid-cols-4 gap-1"
      >
        {PHASES.map((p) => (
          <div key={p} className="h-2 overflow-hidden rounded-card bg-ground-sunk ring-1 ring-line-300 ring-inset">
            <div className={`h-full origin-left transition-transform duration-350 ${FILL[job.phases[p]]}`} style={{ transform: `scaleX(${fill(p)})` }} />
          </div>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-4 gap-1">
        {PHASES.map((p) => (
          <span
            key={p}
            className={`truncate font-mono text-label tracking-label-wide uppercase ${
              p === job.phase && job.status === 'running' ? 'text-state-active' : job.phases[p] === 'skip' ? 'text-ink-300 line-through' : 'text-ink-300'
            }`}
          >
            {PHASE_LABEL[p]}
          </span>
        ))}
      </div>
      {job.status === 'running' && (
        <p className="mt-3 font-mono text-micro text-ink-300" data-tabular>
          {PHASE_LABEL[job.phase]} {formatPercent(job.percent)} · noch {formatEta(job.etaSeconds)}
        </p>
      )}
      {job.status === 'error' && (
        <div className="mt-3">
          <p className="text-sm text-state-fault-text">{job.message}</p>
          {job.log.length > 0 && (
            <details className="mt-2">
              <summary className="cursor-pointer text-micro text-ink-300">ffmpeg-Ausgabe</summary>
              <pre className="mt-2 max-h-48 overflow-auto rounded-card bg-ground-sunk p-2 font-mono text-label whitespace-pre-wrap text-ink-300">{job.log.join('\n')}</pre>
            </details>
          )}
        </div>
      )}
    </div>
  )
}
