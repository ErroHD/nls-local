import { useMemo } from 'react'
import { RefreshCw } from 'lucide-react'
import { analysisFresh } from '../../shared/project'
import type { Format, Project } from '../../shared/types'
import { AnonymForm } from '@/components/AnonymForm'
import { JustCutForm } from '@/components/JustCutForm'
import { SentenceList } from '@/components/SentenceList'
import { Field, INPUT } from '@/components/ui/Field'
import { IconButton } from '@/components/ui/IconButton'
import { Segmented } from '@/components/ui/Segmented'
import type { LibraryState } from '@/lib/api'
import { blocker, nextAction, type Action } from '@/lib/flow'

const LABEL: Record<Action, string> = { analyze: 'Analysieren', preview: 'Vorschau rendern', final: 'Final rendern' }
const QUIET = 'cta-quiet px-4 hover:border-line-300 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50'
const PRIMARY = 'cta-primary hover:bg-state-active/90 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50'

export function Builder({
  project,
  library,
  music,
  busy,
  onChange,
  onRun,
  onRefreshMusic,
}: {
  project: Project
  library: LibraryState
  music: string[]
  busy: boolean
  onChange: (p: Project) => void
  onRun: (a: Action) => void
  onRefreshMusic: () => void
}) {
  const items = useMemo(() => new Map(Object.values(library).flat().map((i) => [i.id, i])), [library])
  const action = nextAction(project)
  const reason = blocker(project, items)
  const fresh = analysisFresh(project)
  const set = (patch: Partial<Project>) => onChange({ ...project, ...patch })

  return (
    <div className="flex min-h-full flex-col">
      <div className="grid flex-1 content-start gap-5 p-4 xl:p-6">
        <h2 id="h-bauen" className="text-xl">
          Bauen
        </h2>
        <Field label="Name" htmlFor="name">
          <input id="name" name="name" autoComplete="off" value={project.name} onChange={(e) => set({ name: e.target.value })} maxLength={80} className={INPUT} />
        </Field>
        <Segmented<Format>
          label="Format"
          value={project.format}
          onChange={(format) => set({ format })}
          options={[
            { value: 'justcut', label: 'Just cut' },
            { value: 'anonym', label: 'Anonym' },
          ]}
        />

        {project.format === 'justcut' ? (
          <JustCutForm project={project} library={library} onChange={onChange} />
        ) : (
          <AnonymForm key={project.id} project={project} library={library} onChange={onChange} />
        )}

        <fieldset className="grid gap-3 border-t border-line-200 pt-4">
          <legend className="label-index">Text im Video</legend>
          <Field label="Hook (erste 3 Sekunden)" htmlFor="hook">
            <input
              id="hook"
              name="hook"
              autoComplete="off"
              value={project.hook}
              onChange={(e) => set({ hook: e.target.value })}
              maxLength={80}
              placeholder="z. B. So bin ich da rausgekommen …"
              className={INPUT}
            />
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={project.captions.enabled}
              onChange={(e) => set({ captions: { ...project.captions, enabled: e.target.checked } })}
              className="size-4 accent-state-active"
            />
            Untertitel einbrennen
          </label>
          <Segmented<'lower' | 'center'>
            label="Position der Untertitel"
            value={project.captions.position}
            disabled={!project.captions.enabled}
            onChange={(position) => set({ captions: { ...project.captions, position } })}
            options={[
              { value: 'lower', label: 'Unten' },
              { value: 'center', label: 'Mitte' },
            ]}
          />
        </fieldset>

        <fieldset className="grid gap-3 border-t border-line-200 pt-4">
          <legend className="label-index">Ton</legend>
          <Field label="Musik unter der Stimme" htmlFor="music" hint="Eigene MP3s in den Ordner „Tiktok Videos/musik“ legen. Die Musik wird leiser, sobald gesprochen wird.">
            <div className="flex gap-2">
              <select
                id="music"
                name="music"
                value={project.music ?? ''}
                onChange={(e) => set({ music: e.target.value || null })}
                className={`${INPUT} min-w-0 flex-1`}
              >
                <option value="">Keine Musik</option>
                {music.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              <IconButton label="Musik-Ordner neu einlesen" onClick={onRefreshMusic}>
                <RefreshCw aria-hidden />
              </IconButton>
            </div>
          </Field>
        </fieldset>

        {(project.analysis?.warnings.length || (!fresh && project.sentences.length > 0)) && (
          <div className="grid gap-1 border-t border-line-200 pt-4">
            {project.analysis?.warnings.map((w) => (
              <p key={w} className="text-sm text-state-fault-text">
                {w}
              </p>
            ))}
            {!fresh && project.sentences.length > 0 && <p className="text-sm text-ink-300">Einstellungen geändert – neu analysieren, um das Transkript zu aktualisieren.</p>}
          </div>
        )}

        {fresh && project.sentences.length > 0 && <SentenceList project={project} items={items} onChange={onChange} />}
      </div>

      <div className="glass-bar sticky bottom-0 grid gap-2 border-t border-line-200 px-4 py-3 xl:px-6">
        <div className="flex flex-wrap gap-2">
          <button type="button" className={PRIMARY} disabled={busy || reason !== null} onClick={() => onRun(action)}>
            {LABEL[action]}
          </button>
          {action !== 'analyze' && (
            <button type="button" className={QUIET} disabled={busy} onClick={() => onRun('analyze')}>
              Neu analysieren
            </button>
          )}
          {action === 'final' && (
            <button type="button" className={QUIET} disabled={busy} onClick={() => onRun('preview')}>
              Vorschau neu
            </button>
          )}
        </div>
        {busy ? (
          <p className="text-sm text-state-active" aria-live="polite">
            Läuft – Fortschritt im Player.
          </p>
        ) : (
          reason && <p className="text-sm text-ink-300">{reason}</p>
        )}
      </div>
    </div>
  )
}
