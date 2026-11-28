import { useState } from 'react'
import { Film } from 'lucide-react'
import type { LibraryItem, Project } from '../../shared/types'
import { Field, INPUT } from '@/components/ui/Field'
import { thumbUrl, type LibraryState } from '@/lib/api'
import { formatSeconds } from '@/lib/format'

const isVisual = (i: LibraryItem) => i.local.state === 'local' && (i.kind === 'video' || i.kind === 'image')

export function AnonymForm({ project, library, onChange }: { project: Project; library: LibraryState; onChange: (p: Project) => void }) {
  const a = project.anonym
  const [keywordText, setKeywordText] = useState(a.keywords.join(', '))
  const set = (patch: Partial<Project['anonym']>) => onChange({ ...project, anonym: { ...a, ...patch } })
  const togglePool = (id: string) => set({ poolIds: a.poolIds.includes(id) ? a.poolIds.filter((x) => x !== id) : [...a.poolIds, id] })
  const voices = library.audios.filter((i) => i.local.state === 'local')
  const groups = [
    { label: 'Anonym-Clips', items: library.anonym.filter(isVisual) },
    { label: 'Fotos', items: library.fotos.filter(isVisual) },
  ]

  return (
    <>
      <fieldset className="grid gap-2 border-t border-line-200 pt-4">
        <legend className="label-index">Voiceover</legend>
        {voices.length === 0 ? (
          <p className="text-sm text-ink-300">Noch kein Voiceover lokal. Links unter „Audios“ laden.</p>
        ) : (
          voices.map((v) => (
            <label key={v.id} className="flex items-center gap-2 text-sm">
              <input type="radio" name="voiceover" checked={a.voiceoverId === v.id} onChange={() => set({ voiceoverId: v.id })} className="size-4 shrink-0 accent-state-active" />
              {v.title}
            </label>
          ))
        )}
      </fieldset>

      <fieldset className="grid gap-3 border-t border-line-200 pt-4">
        <legend className="label-index">B-Roll-Pool · {a.poolIds.length}</legend>
        {groups.map((g) => (
          <div key={g.label}>
            <div className="mb-1.5 flex items-center justify-between">
              <p className="text-sm text-ink-300">{g.label}</p>
              {g.items.length > 0 && (
                <button
                  type="button"
                  onClick={() => set({ poolIds: [...new Set([...a.poolIds, ...g.items.map((i) => i.id)])] })}
                  className="text-micro text-ink-300 underline-offset-4 transition-colors duration-150 hover:text-ink-100 hover:underline"
                >
                  Alle wählen
                </button>
              )}
            </div>
            {g.items.length === 0 ? (
              <p className="text-label text-ink-300">Nichts lokal.</p>
            ) : (
              <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {g.items.map((i) => {
                  const on = a.poolIds.includes(i.id)
                  return (
                    <li key={i.id}>
                      <label
                        className={`relative block aspect-[9/16] cursor-pointer overflow-hidden rounded-media border transition-colors duration-150 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-state-active ${
                          on ? 'border-state-active' : 'border-line-200 hover:border-line-300'
                        }`}
                      >
                        <input type="checkbox" checked={on} onChange={() => togglePool(i.id)} className="sr-only" />
                        {i.thumb ? (
                          <img src={thumbUrl(i.id)} alt="" width={90} height={160} loading="lazy" decoding="async" className="size-full object-cover" />
                        ) : (
                          <span className="grid size-full place-items-center bg-ground-sunk">
                            <Film aria-hidden className="size-5 text-ink-300" />
                          </span>
                        )}
                        <span className="absolute inset-x-0 bottom-0 truncate bg-ground/85 px-1.5 py-1 text-label">
                          {i.oldLife ? 'altes Leben · ' : ''}
                          {i.title}
                        </span>
                      </label>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        ))}
      </fieldset>

      <fieldset className="grid gap-3 border-t border-line-200 pt-4">
        <legend className="label-index">Schnitt</legend>
        <Field label="Schlagwörter für „altes Leben“-Clips" htmlFor="keywords" hint="Komma-getrennt. Sätze mit diesen Wörtern bekommen einen alten Clip.">
          <input
            id="keywords"
            name="keywords"
            autoComplete="off"
            value={keywordText}
            onChange={(e) => setKeywordText(e.target.value)}
            onBlur={() => set({ keywords: keywordText.split(',').map((k) => k.trim()).filter(Boolean) })}
            className={INPUT}
          />
        </Field>
        <Field label="Clip-Länge" htmlFor="beat">
          <div className="flex items-center gap-3">
            <input id="beat" type="range" min={1.5} max={4} step={0.5} value={a.beat} onChange={(e) => set({ beat: Number(e.target.value) })} className="flex-1 accent-state-active" />
            <output htmlFor="beat" className="w-16 text-right font-mono text-sm" data-tabular>
              {formatSeconds(a.beat)}
            </output>
          </div>
        </Field>
      </fieldset>
    </>
  )
}
