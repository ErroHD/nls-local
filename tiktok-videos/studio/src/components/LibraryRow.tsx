import { AudioLines, Image as ImageIcon, Pause, Play, RotateCw } from 'lucide-react'
import type { LibraryItem } from '../../shared/types'
import { IconButton } from '@/components/ui/IconButton'
import { StateDot } from '@/components/ui/StateDot'
import { thumbUrl } from '@/lib/api'
import { formatBytes } from '@/lib/format'

const STATE_TEXT = {
  remote: 'text-ink-300',
  downloading: 'text-state-active',
  local: 'text-state-verified-text',
  error: 'text-state-fault-text',
} as const

export function LibraryRow({
  item,
  selected,
  playing,
  onToggle,
  onRetry,
  onPlay,
}: {
  item: LibraryItem
  selected: boolean
  playing: boolean
  onToggle: (id: string) => void
  onRetry: (id: string) => void
  onPlay: (item: LibraryItem) => void
}) {
  const s = item.local
  const fraction = s.state === 'downloading' && s.total ? s.received / s.total : 0
  const status =
    s.state === 'remote' ? 'im Drive' : s.state === 'local' ? 'lokal' : s.state === 'error' ? 'Fehler' : `lädt ${Math.round(fraction * 100)} %`
  const canSelect = s.state === 'remote' || s.state === 'error'
  const inputId = `sel-${item.id}`

  return (
    <li className="relative [contain-intrinsic-size:auto_4.25rem] [content-visibility:auto]">
      <div className="grid grid-cols-[1rem_3rem_minmax(0,1fr)_auto] items-center gap-3 px-4 py-2.5 transition-colors duration-150 hover:bg-ground-panel">
        <input
          id={inputId}
          type="checkbox"
          checked={selected}
          disabled={!canSelect}
          onChange={() => onToggle(item.id)}
          className="size-4 accent-state-active disabled:opacity-40"
        />
        <div className="grid size-12 place-items-center overflow-hidden rounded-media bg-ground-sunk">
          {item.thumb ? (
            <img src={thumbUrl(item.id)} alt="" width={48} height={48} loading="lazy" decoding="async" className="size-full object-cover" />
          ) : item.kind === 'audio' ? (
            <AudioLines aria-hidden className="size-5 text-ink-300" />
          ) : (
            <ImageIcon aria-hidden className="size-5 text-ink-300" />
          )}
        </div>
        <label htmlFor={inputId} className={`min-w-0 ${canSelect ? 'cursor-pointer' : ''}`}>
          <span className="block truncate text-sm" title={item.title}>
            {item.title}
          </span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-2 font-mono text-label text-ink-300" data-tabular>
            <StateDot state={s.state} />
            <span>{formatBytes(item.size)}</span>
            <span className={STATE_TEXT[s.state]}>{status}</span>
            {item.oldLife && <span className="rounded-card border border-line-200 px-1">altes Leben</span>}
          </span>
          {s.state === 'error' && <span className="mt-1 block text-label text-state-fault-text">{s.message}</span>}
        </label>
        <div className="flex items-center">
          {item.kind === 'audio' && s.state === 'local' && (
            <IconButton label={playing ? `${item.title} anhalten` : `${item.title} anhören`} onClick={() => onPlay(item)}>
              {playing ? <Pause aria-hidden /> : <Play aria-hidden />}
            </IconButton>
          )}
          {s.state === 'error' && (
            <IconButton label={`${item.title} nochmal laden`} onClick={() => onRetry(item.id)}>
              <RotateCw aria-hidden />
            </IconButton>
          )}
        </div>
      </div>
      {s.state === 'downloading' && (
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 bg-ground-sunk">
          <div className="h-full origin-left bg-state-active transition-transform duration-350" style={{ transform: `scaleX(${fraction})` }} />
        </div>
      )}
    </li>
  )
}
