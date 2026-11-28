import { HardDrive, LoaderCircle, Plus } from 'lucide-react'
import type { JobState, Project } from '../../shared/types'
import { formatBytes, formatPercent, PHASE_LABEL } from '@/lib/format'

const LOW = 2 * 1024 ** 3

export function TopBar({
  projects,
  project,
  free,
  runningJob,
  onSelect,
  onNew,
}: {
  projects: Project[]
  project: Project | null
  free: number | null
  runningJob: JobState | null
  onSelect: (id: string) => void
  onNew: () => void
}) {
  const low = free !== null && free < LOW
  return (
    <header className="relative flex h-12 items-center gap-3 px-4">
      <a
        href="#bauen"
        className="sr-only rounded-card bg-ground-panel px-3 py-2 text-sm focus-visible:not-sr-only focus-visible:absolute focus-visible:top-2 focus-visible:left-2 focus-visible:z-30"
      >
        Zum Bauen springen
      </a>
      <h1 className="sr-only font-display text-lg tracking-display sm:not-sr-only" translate="no">
        TikTok Studio
      </h1>
      <label htmlFor="projekt" className="sr-only">
        Projekt
      </label>
      <select
        id="projekt"
        value={project?.id ?? ''}
        onChange={(e) => onSelect(e.target.value)}
        className="h-9 min-w-0 max-w-[14rem] pointer-coarse:h-11 rounded-card border border-line-200 bg-ground-sunk px-2 text-sm text-ink-100 transition-colors duration-150 hover:border-line-300"
      >
        {projects.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
      <button
        type="button"
        onClick={onNew}
        className="inline-flex h-9 shrink-0 pointer-coarse:h-11 items-center gap-1.5 rounded-card border border-line-200 px-3 text-sm text-ink-100 transition-[border-color,transform] duration-150 hover:border-line-300 active:scale-95"
      >
        <Plus aria-hidden className="size-4" />
        <span className="hidden sm:inline">Neues Video</span>
        <span className="sr-only sm:hidden">Neues Video</span>
      </button>
      <div className="ml-auto flex items-center gap-4 font-mono text-micro" data-tabular>
        {runningJob && (
          <span className="hidden items-center gap-1.5 text-state-active md:inline-flex">
            <LoaderCircle aria-hidden className="size-3.5 animate-spin motion-reduce:animate-none" />
            {PHASE_LABEL[runningJob.phase]} {formatPercent(runningJob.percent)}
          </span>
        )}
        <span className={`inline-flex items-center gap-1.5 ${low ? 'text-state-fault-text' : 'text-ink-300'}`}>
          <HardDrive aria-hidden className="size-3.5" />
          {formatBytes(free)} frei
        </span>
      </div>
    </header>
  )
}
