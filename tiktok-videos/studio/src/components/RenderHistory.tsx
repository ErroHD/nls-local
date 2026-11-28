import { Download } from 'lucide-react'
import type { RenderRecord } from '../../shared/types'
import { formatClock, formatTime } from '@/lib/format'

export function RenderHistory({ renders, current, onSelect }: { renders: RenderRecord[]; current: RenderRecord | null; onSelect: (file: string) => void }) {
  if (!renders.length) return null
  return (
    <section aria-labelledby="h-verlauf" className="mt-6">
      <h3 id="h-verlauf" className="label-index">
        Verlauf
      </h3>
      <ul className="mt-2 divide-y divide-line-200 border-y border-line-200">
        {renders.map((r) => {
          const on = current?.file === r.file
          return (
            <li key={`${r.file}-${r.createdAt}`} className="flex items-center gap-2 py-1.5">
              <button
                type="button"
                aria-pressed={on}
                onClick={() => onSelect(r.file)}
                className={`min-w-0 flex-1 rounded-card px-2 py-1.5 text-left transition-colors duration-150 hover:bg-ground-panel ${on ? 'bg-ground-panel' : ''}`}
              >
                <span className="block truncate text-sm">{r.file}</span>
                <span className="font-mono text-label text-ink-300" data-tabular>
                  {r.quality === 'final' ? 'Final' : 'Vorschau'} · {formatClock(r.duration)} · {formatTime(r.createdAt)}
                </span>
              </button>
              <a
                href={r.url}
                download={r.file}
                aria-label={`${r.file} herunterladen`}
                title="Herunterladen"
                className="grid size-10 shrink-0 place-items-center rounded-card pointer-coarse:size-11 text-ink-300 transition-colors duration-150 hover:bg-ground-panel hover:text-ink-100"
              >
                <Download aria-hidden className="size-4" />
              </a>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
