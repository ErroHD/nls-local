import { useRef, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import type { FolderKey, LibraryItem } from '../../shared/types'
import { LibraryRow } from '@/components/LibraryRow'
import { mediaUrl, type LibraryState } from '@/lib/api'
import { formatBytes } from '@/lib/format'

const TABS: { key: FolderKey; label: string }[] = [
  { key: 'justcut', label: 'Just cut' },
  { key: 'anonym', label: 'Anonym' },
  { key: 'audios', label: 'Audios' },
  { key: 'fotos', label: 'Fotos' },
]

export function Library({
  items,
  state,
  error,
  onDownload,
  onRetry,
}: {
  items: LibraryState
  state: 'loading' | 'ready' | 'error'
  error: string | null
  onDownload: (ids: string[]) => void
  onRetry: () => void
}) {
  const [folder, setFolder] = useState<FolderKey>('justcut')
  const [selected, setSelected] = useState<Set<string>>(() => new Set())
  const [playing, setPlaying] = useState<string | null>(null)
  const audio = useRef<HTMLAudioElement>(null)

  const list = items[folder]
  const selectable = list.filter((i) => i.local.state === 'remote' || i.local.state === 'error')
  const chosen = selectable.filter((i) => selected.has(i.id))
  const bytes = chosen.reduce((s, i) => s + (i.size ?? 0), 0)
  const localCount = list.filter((i) => i.local.state === 'local').length

  function toggle(id: string) {
    setSelected((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })
  }

  function load() {
    onDownload(chosen.map((i) => i.id))
    setSelected((s) => {
      const n = new Set(s)
      for (const i of chosen) n.delete(i.id)
      return n
    })
  }

  function play(item: LibraryItem) {
    const el = audio.current
    const url = mediaUrl(item)
    if (!el || !url) return
    if (playing === item.id) {
      el.pause()
      setPlaying(null)
      return
    }
    el.src = url
    void el.play()
    setPlaying(item.id)
  }

  return (
    <div className="flex min-h-full flex-col">
      <div className="border-b border-line-200 p-4">
        <div className="flex items-baseline justify-between gap-2">
          <h2 id="h-bibliothek" className="text-xl">
            Bibliothek
          </h2>
          <span className="label-index">
            {localCount}/{list.length} lokal
          </span>
        </div>
        <div role="group" aria-label="Ordner" className="mt-3 grid grid-cols-4 gap-1 rounded-card bg-ground-sunk p-1">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              aria-pressed={folder === t.key}
              onClick={() => setFolder(t.key)}
              className={`h-8 rounded-card text-micro transition-colors duration-150 ${folder === t.key ? 'bg-ground-panel text-ink-100 shadow-sm' : 'text-ink-300 hover:text-ink-100'}`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {state === 'loading' && (
        <p className="p-4 text-sm text-ink-300" aria-live="polite">
          Lade Drive-Ordner …
        </p>
      )}
      {error && (
        <div role="alert" className="panel m-4 p-3 text-sm">
          <p className="text-state-fault-text">{error}</p>
          <button type="button" onClick={onRetry} className="mt-2 inline-flex items-center gap-1.5 underline-offset-4 hover:underline">
            <RefreshCw aria-hidden className="size-3.5" />
            Nochmal laden
          </button>
        </div>
      )}

      <ul className="flex-1 divide-y divide-line-200">
        {list.map((item) => (
          <LibraryRow
            key={item.id}
            item={item}
            selected={selected.has(item.id)}
            playing={playing === item.id}
            onToggle={toggle}
            onRetry={(id) => onDownload([id])}
            onPlay={play}
          />
        ))}
      </ul>

      <div className="glass-bar sticky bottom-0 grid gap-2 border-t border-line-200 p-4">
        <button
          type="button"
          onClick={() => setSelected((s) => new Set([...s, ...selectable.map((i) => i.id)]))}
          disabled={!selectable.length}
          className="justify-self-start text-micro text-ink-300 underline-offset-4 transition-colors duration-150 hover:text-ink-100 hover:underline disabled:opacity-50"
        >
          Alle im Drive auswählen
        </button>
        <button type="button" onClick={load} disabled={!chosen.length} className="cta-quiet w-full hover:border-line-300 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50">
          Auswahl laden
          <span className="font-mono text-micro text-ink-300" data-tabular>
            {chosen.length} · {formatBytes(bytes)}
          </span>
        </button>
      </div>
      <audio ref={audio} onEnded={() => setPlaying(null)} hidden />
    </div>
  )
}
