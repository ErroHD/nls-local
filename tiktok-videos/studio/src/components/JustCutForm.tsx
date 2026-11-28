import { ArrowDown, ArrowUp } from 'lucide-react'
import type { Project } from '../../shared/types'
import { Field } from '@/components/ui/Field'
import { IconButton } from '@/components/ui/IconButton'
import type { LibraryState } from '@/lib/api'
import { formatSeconds } from '@/lib/format'

export function JustCutForm({ project, library, onChange }: { project: Project; library: LibraryState; onChange: (p: Project) => void }) {
  const j = project.justcut
  const takes = library.justcut.filter((i) => i.kind === 'video')
  const local = takes.filter((i) => i.local.state === 'local')
  const titleOf = new Map(takes.map((i) => [i.id, i.title]))
  const set = (patch: Partial<Project['justcut']>) => onChange({ ...project, justcut: { ...j, ...patch } })
  const toggle = (id: string) => set({ takeIds: j.takeIds.includes(id) ? j.takeIds.filter((x) => x !== id) : [...j.takeIds, id] })
  const move = (index: number, delta: number) => {
    const ids = [...j.takeIds]
    const [x] = ids.splice(index, 1)
    ids.splice(index + delta, 0, x)
    set({ takeIds: ids })
  }

  return (
    <fieldset className="grid min-w-0 gap-4 border-t border-line-200 pt-4">
      <legend className="label-index">Takes</legend>
      {local.length === 0 ? (
        <p className="text-sm text-ink-300">Noch kein Take lokal. Links unter „Just cut“ auswählen und laden.</p>
      ) : (
        <ul className="grid min-w-0 gap-1.5">
          {local.map((i) => (
            <li key={i.id} className="min-w-0">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={j.takeIds.includes(i.id)} onChange={() => toggle(i.id)} className="size-4 shrink-0 accent-state-active" />
                <span className="min-w-0 truncate" title={i.title}>
                  {i.title}
                </span>
              </label>
            </li>
          ))}
        </ul>
      )}

      {j.takeIds.length > 1 && (
        <div>
          <p className="mb-1.5 text-sm text-ink-300">Reihenfolge</p>
          <ol className="grid gap-1">
            {j.takeIds.map((id, k) => (
              <li key={id} className="flex items-center gap-2 rounded-card bg-ground-sunk py-0.5 pl-2 text-sm">
                <span className="w-5 font-mono text-label text-ink-300" data-tabular>
                  {String(k + 1).padStart(2, '0')}
                </span>
                <span className="min-w-0 flex-1 truncate">{titleOf.get(id) ?? id}</span>
                <IconButton label="Nach oben" disabled={k === 0} onClick={() => move(k, -1)}>
                  <ArrowUp aria-hidden />
                </IconButton>
                <IconButton label="Nach unten" disabled={k === j.takeIds.length - 1} onClick={() => move(k, 1)}>
                  <ArrowDown aria-hidden />
                </IconButton>
              </li>
            ))}
          </ol>
        </div>
      )}

      <Field label="Pause schneiden ab" htmlFor="silence">
        <div className="flex items-center gap-3">
          <input
            id="silence"
            type="range"
            min={0.3}
            max={1}
            step={0.05}
            value={j.silenceMin}
            onChange={(e) => set({ silenceMin: Number(e.target.value) })}
            className="flex-1 accent-state-active"
          />
          <output htmlFor="silence" className="w-16 text-right font-mono text-sm" data-tabular>
            {formatSeconds(j.silenceMin)}
          </output>
        </div>
      </Field>

      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" checked={j.dropRetakes} onChange={(e) => set({ dropRetakes: e.target.checked })} className="mt-0.5 size-4 shrink-0 accent-state-active" />
        <span>
          Wiederholte Sätze → nur letzte Version
          <span className="block text-label text-ink-300">Setzt du einen Satz neu an, fliegt der Versprecher raus.</span>
        </span>
      </label>
    </fieldset>
  )
}
