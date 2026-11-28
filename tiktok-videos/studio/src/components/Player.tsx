import { useEffect, useRef, useState } from 'react'
import type { JobState, Project } from '../../shared/types'
import { LightField } from '@/components/Ambient'
import { PhaseBar } from '@/components/PhaseBar'
import { RenderHistory } from '@/components/RenderHistory'
import { ambient } from '@/lib/ambient'

/* The ambient fade is 1000ms; sampling slower than that lets each fade land. */
const SAMPLE_MS = 1500
const HALO_CAP = 200

/** App remounts this per project and per newest render, so the newest video is always selected first. */
export function Player({ project, job }: { project: Project | null; job: JobState | null }) {
  const [selected, setSelected] = useState<string | null>(null)
  const video = useRef<HTMLVideoElement>(null)
  const renders = project?.renders ?? []
  const current = renders.find((r) => r.file === selected) ?? renders[0] ?? null
  const src = current ? `${current.url}?v=${encodeURIComponent(current.createdAt)}` : null

  /* The video lights the room: one still when it loads or is scrubbed, and a
     slow follow while it plays — unless motion is reduced, then stills only. */
  useEffect(() => {
    const v = video.current
    if (!v || !src) return
    const still = window.matchMedia('(prefers-reduced-motion: reduce)')
    let timer = 0
    const frame = () => ambient.show(v)
    const start = () => {
      if (!still.matches && !timer) timer = window.setInterval(frame, SAMPLE_MS)
    }
    const stop = () => {
      window.clearInterval(timer)
      timer = 0
    }
    const events: [string, () => void][] = [
      ['loadeddata', frame],
      ['seeked', frame],
      ['play', start],
      ['pause', stop],
      ['ended', stop],
    ]
    for (const [e, fn] of events) v.addEventListener(e, fn)
    if (v.readyState >= 2) frame()
    return () => {
      stop()
      for (const [e, fn] of events) v.removeEventListener(e, fn)
    }
  }, [src])

  return (
    <div className="p-4 xl:p-6">
      <div className="flex items-baseline justify-between">
        <h2 id="h-player" className="text-xl">
          Player
        </h2>
        {current && <span className="label-index">{current.quality === 'final' ? 'Final 1080×1920' : 'Vorschau 540×960'}</span>}
      </div>
      {/* The halo reaches 1.5rem above and below the frame and no further: the
          heading sits 2rem up, the next block 1.5rem down, so no text is lit,
          which is why it may run brighter than the room. */}
      <div className="relative mx-auto mt-8 w-full max-w-[20rem]">
        <LightField cap={HALO_CAP} className="absolute -inset-x-10 -inset-y-6 [mask-image:radial-gradient(closest-side,#000_72%,transparent)]" />
        <div className="relative aspect-[9/16] overflow-hidden rounded-media bg-ground-sunk shadow-xl ring-1 ring-white/10">
          {current && src ? (
            <video ref={video} key={src} src={src} controls playsInline preload="metadata" className="size-full object-contain" />
          ) : (
            <p className="grid size-full place-items-center p-6 text-center text-sm text-ink-300">Noch kein Video. Erst analysieren, dann Vorschau rendern.</p>
          )}
        </div>
      </div>
      {job && <PhaseBar job={job} />}
      <RenderHistory renders={renders} current={current} onSelect={setSelected} />
    </div>
  )
}
