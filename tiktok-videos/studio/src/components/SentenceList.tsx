import type { LibraryItem, Project, SentenceRow } from '../../shared/types'
import { INPUT } from '@/components/ui/Field'
import { formatClock } from '@/lib/format'

export function SentenceList({ project, items, onChange }: { project: Project; items: Map<string, LibraryItem>; onChange: (p: Project) => void }) {
  const isCut = project.format === 'justcut'
  const options = isCut
    ? [...items.values()].filter((i) => i.local.state === 'local' && (i.kind === 'video' || i.kind === 'image') && !project.justcut.takeIds.includes(i.id))
    : project.anonym.poolIds.map((id) => items.get(id)).filter((i): i is LibraryItem => i !== undefined)
  const update = (id: string, patch: Partial<SentenceRow>) =>
    onChange({ ...project, sentences: project.sentences.map((r) => (r.id === id ? { ...r, ...patch } : r)) })

  return (
    <section aria-labelledby="h-saetze" className="border-t border-line-200 pt-4">
      <div className="flex items-baseline justify-between">
        <h3 id="h-saetze" className="text-lg">
          Transkript
        </h3>
        <span className="label-index">{project.sentences.length} Sätze</span>
      </div>
      <ol className="mt-3 divide-y divide-line-200">
        {project.sentences.map((r, k) => (
          <li key={r.id} className="grid grid-cols-[3rem_minmax(0,1fr)] gap-x-3 gap-y-2 py-3 sm:grid-cols-[3rem_minmax(0,1fr)_12rem]">
            <span className="pt-0.5 font-mono text-label text-ink-300" data-tabular>
              {formatClock(r.start)}
            </span>
            <p className={`text-sm ${r.dropped ? 'text-ink-300 line-through' : ''}`}>{r.text}</p>
            <div className="col-start-2 grid gap-1.5 sm:col-start-3">
              <select
                aria-label={`B-Roll für Satz ${k + 1}`}
                value={isCut || !r.auto ? (r.brollId ?? '') : ''}
                onChange={(e) => update(r.id, e.target.value ? { brollId: e.target.value, auto: false } : { brollId: null, auto: true })}
                className={`${INPUT} h-9`}
              >
                <option value="">{isCut ? 'Kein B-Roll' : `Automatisch${r.auto && r.brollId ? ` (${items.get(r.brollId)?.title ?? '…'})` : ''}`}</option>
                {options.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.title}
                  </option>
                ))}
              </select>
              {isCut && (
                <label className="flex items-center gap-2 text-label text-ink-300">
                  <input type="checkbox" checked={!r.dropped} onChange={(e) => update(r.id, { dropped: !e.target.checked, manualDrop: true })} className="size-3.5 accent-state-active" />
                  im Video
                </label>
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}
