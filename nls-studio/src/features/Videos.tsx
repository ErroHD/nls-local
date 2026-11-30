import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useReducedMotion } from "motion/react"
import { AlertTriangle, Clock3, Download, MoonStar, PenLine, Play, PowerOff, RotateCcw, Trash2 } from "lucide-react"
import { useData } from "@/lib/data"
import { FORMAT_INFO, formatLabel } from "@/lib/formats"
import { berlinClock } from "@/lib/day"
import { useDayStatus } from "@/lib/useDay"
import { clock, etas, type Eta, type Timings } from "@/lib/eta"
import { useLocalTimings } from "@/lib/useTimings"
import { LOCAL, store } from "@/lib/store"
import type { VideoJob } from "@/lib/types"
import { Empty, PageHead, fmtDate } from "@/components/ui"
import { Ring } from "@/components/Ring"
import { Fade } from "@/components/stable"
import { useToast } from "@/components/toast"
import { stillOf } from "../../shared/stills.js"

/** A result that is pictures, not a video: a slideshow ZIP or a viral photo story as PNG. */
const isPicture = (j: VideoJob) => j.format === "slideshow" || (j.storage_path ?? "").endsWith(".png")
const extOf = (j: VideoJob) => /.(zip|png|mp4)$/.exec(j.storage_path ?? "")?.[1] ?? (FORMAT_INFO[j.format]?.zip ? "zip" : "mp4")

// The folder: what is in work (a ring per video) and what is ready (download in one tap). Ordering lives on the
// start page and in the nav, so there is no second "new" button here.
const GRID = "grid grid-flow-row-dense grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3 lg:grid-cols-5"
/** Entrance: 100 ms between cards, the ninth and later arrive together (900 ms budget). */
const delay = (i: number) => ({ animationDelay: `${Math.min(i, 8) * 100}ms` })

export function Videos() {
  const { jobs, day } = useData()
  const status = useDayStatus(day)
  const rendering = status?.rendering ?? true
  const { queue, waiting, done, failed } = useMemo(() => {
    const running = jobs.filter((j) => j.status === "wartet" || j.status === "laeuft")
    // oldest first, so the queue reads left to right; the place counts waiting jobs only
    const queue = running.sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at))
    return { queue, waiting: queue.filter((j) => j.status === "wartet"), done: jobs.filter((j) => j.status === "fertig"), failed: jobs.filter((j) => j.status === "fehler").slice(0, 5) }
  }, [jobs])
  const timings = useLocalTimings(done.length)
  const eta = useEta(queue, done, timings)

  return (
    <div>
      <PageHead title="Videos" />

      {(queue.length > 0 || failed.length > 0) && (
        <section aria-labelledby="work-title" className="mb-8">
          <h2 id="work-title" className="mb-3 flex items-center gap-2 text-lg font-semibold text-ink-000">
            In Arbeit <span className="font-mono text-sm font-normal text-ink-300" data-tabular>{queue.length}</span>
            {!rendering && status?.readyBy && (
              <span className="badge ml-auto text-ink-100" aria-label={`Fertig gegen ${berlinClock(status.readyBy)} Uhr`}>
                <MoonStar size={12} aria-hidden className="text-accent" /> ~{berlinClock(status.readyBy)}
              </span>
            )}
          </h2>
          {!LOCAL && <OfflineHint running={queue} />}
          <ul className={GRID}>
            {queue.map((j, i) => (
              <WorkCard key={j.id} job={j} index={i} eta={rendering ? eta.get(j.id) : undefined} night={!rendering && j.status === "wartet"} place={waiting.indexOf(j) + 1} />
            ))}
            {failed.map((j, i) => (
              <WorkCard key={j.id} job={j} index={queue.length + i} />
            ))}
          </ul>
        </section>
      )}

      <Library jobs={done} />
    </div>
  )
}

/** A video in work: the format's poster dimmed, a progress ring in the middle, the state as a cross-fading icon. */
const WorkCard = memo(function WorkCard({ job, index, eta, night = false, place = 0 }: { job: VideoJob; index: number; eta?: Eta; night?: boolean; place?: number }) {
  const { createJob, deleteJob } = useData()
  const [busy, setBusy] = useState(false)
  const failed = job.status === "fehler"
  const live = job.status === "laeuft"
  // NLS Local: the worker holds the video until Claude Code has written its plan (its own state, no clock: when the plan
  // comes is up to the customer's Claude session)
  const planWait = live && job.plan?.state === "wartet"
  const label = formatLabel(job.format)
  const state = failed ? "fail" : planWait ? "plan" : live ? "live" : night ? "night" : "wait"
  const said = failed ? `fehlgeschlagen: ${job.message || "ohne Grund"}` : planWait ? "wartet auf Plan von Claude" : live ? `${job.progress} Prozent` : night ? "heute Nacht" : `wartet, Platz ${place}`

  return (
    <li className={`rise cv-card flex flex-col gap-2 ${job.orientation === "landscape" ? "col-span-2" : ""}`} style={delay(index)}>
      <div className={`video-tile grid ${job.orientation === "landscape" ? "aspect-video" : "aspect-[9/16]"} place-items-center ${failed ? "ring-1 ring-alert/60" : ""}`}>
        <img src={`/previews/${job.format}.jpg`} alt="" aria-hidden width={270} height={480} loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover" onError={hideBroken} />
        <span aria-hidden className="shade" />
        <Ring className="rounded-full bg-ground/80" value={failed ? 100 : live ? job.progress : 0} size={76} stroke={6} tone={failed ? "alert" : "accent"} live={live} label={`${label}: ${said}`}>
          <Fade k={state}>
            {failed ? (
              <AlertTriangle size={22} aria-hidden className="text-alert-text" />
            ) : planWait ? (
              <PenLine size={22} aria-hidden className="text-accent" />
            ) : live ? (
              <span className="font-mono text-lg text-ink-000" data-tabular>{job.progress}%</span>
            ) : night ? (
              <MoonStar size={22} aria-hidden className="text-accent" />
            ) : (
              <span className="grid justify-items-center gap-0.5">
                <Clock3 size={18} aria-hidden className="text-ink-100" />
                <span className="font-mono text-micro text-ink-100" data-tabular>#{place}</span>
              </span>
            )}
          </Fade>
        </Ring>
        {failed && (
          <span className="absolute inset-x-2 bottom-2 flex justify-center gap-1">
            <button
              type="button"
              className="btn-quiet press size-11 px-0"
              disabled={busy}
              aria-label={`${label} nochmal bestellen`}
              onClick={async () => {
                if (busy) return
                setBusy(true)
                try {
                  if (await createJob(job.format, job.title, job.orientation)) await deleteJob(job)
                } finally {
                  setBusy(false)
                }
              }}
            >
              <RotateCcw size={16} aria-hidden />
            </button>
            <button type="button" className="btn-quiet press size-11 px-0" disabled={busy} aria-label={`${label} entfernen`} onClick={() => void deleteJob(job)}>
              <Trash2 size={16} aria-hidden />
            </button>
          </span>
        )}
      </div>
      <p className="flex items-baseline justify-between gap-2 px-0.5">
        <span className="truncate text-sm font-semibold text-ink-100">{label}</span>
        {eta && !failed && !eta.waitingPlan && <span className="shrink-0 font-mono text-micro text-ink-300" data-tabular aria-label={`fertig gegen ${clock(eta.at)} Uhr`}>~{clock(eta.at)}</span>}
      </p>
      {failed && <p className="-mt-1 line-clamp-2 px-0.5 text-micro text-alert-text" title={job.message}>{job.message || "Fehlgeschlagen"}</p>}
      {/* NLS Local: what the worker is doing, and when it waits for a plan from Claude Code, where */}
      {LOCAL && live && (planWait ? <p className="-mt-1 line-clamp-2 px-0.5 text-micro text-accent" title={job.plan?.dump}>wartet auf Plan von Claude</p> : job.message && <p className="-mt-1 line-clamp-2 px-0.5 text-micro text-ink-300" title={job.message}>{job.message}</p>)}
    </li>
  )
})

function useEta(running: VideoJob[], done: VideoJob[], timings: Timings | null) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(t)
  }, [])
  return useMemo(() => etas(running, done, now, timings), [running, done, now, timings])
}

/** A preview that is not there (the public repo ships no Just Cut preview: it shows a real person) leaves no broken image. */
const hideBroken = (e: { currentTarget: HTMLImageElement }) => {
  e.currentTarget.style.visibility = "hidden"
}

/** If nothing has moved for a while, the render PC is most likely off. Icon and a few words. */
function OfflineHint({ running }: { running: VideoJob[] }) {
  const [now] = useState(() => Date.now())
  const stale = running.length > 0 && !running.some((j) => j.status === "laeuft") && running.every((j) => now - Date.parse(j.created_at) > 10 * 60_000)
  if (!stale) return null
  return (
    <p role="status" className="mb-3 inline-flex items-center gap-2 text-sm text-warn-text" title="Deine Videos starten automatisch, sobald er läuft.">
      <PowerOff size={15} aria-hidden /> Render-PC aus, startet automatisch
    </p>
  )
}

/** Which finished video plays: none, a muted hover preview (mouse only), or a tapped one with sound and controls.
 *  Only ever one: every mounted <video> is a full 1080p decoder, and a phone has only a few. */
type Playing = { id: string; how: "hover" | "tap" } | null
const RESIGN_MS = 50 * 60_000 // signed links live 60 min

function Library({ jobs }: { jobs: VideoJob[] }) {
  const toast = useToast()
  // job id -> signed links: the still (first slide / video frame, "" when the video has none) and the file itself
  const [urls, setUrls] = useState<Record<string, { still: string; file: string }>>({})
  const [playing, setPlaying] = useState<Playing>(null)
  const [busyAll, setBusyAll] = useState(false)
  const [epoch, setEpoch] = useState(0)
  const key = useMemo(() => jobs.map((j) => j.id).join(","), [jobs])
  const signed = useRef(urls)
  signed.current = urls
  const signedEpoch = useRef(0)

  useEffect(() => {
    const t = setInterval(() => setEpoch((e) => e + 1), RESIGN_MS)
    return () => clearInterval(t)
  }, [])

  // One request signs every missing still and file (it was one request per video before); every 50 min all again.
  useEffect(() => {
    let live = true
    const again = signedEpoch.current !== epoch
    const missing = jobs.filter((j) => j.storage_path && (again || !signed.current[j.id]))
    if (!missing.length || !store) return
    const paths = missing.flatMap((j) => [stillOf(j.storage_path), isPicture(j) ? "" : j.storage_path].filter(Boolean))
    store
      .videoUrls(paths)
      .then((m) => {
        if (!live) return
        signedEpoch.current = epoch
        setUrls((u) => ({ ...u, ...Object.fromEntries(missing.map((j) => [j.id, { still: m[stillOf(j.storage_path)] ?? "", file: isPicture(j) ? "" : (m[j.storage_path] ?? "") }])) }))
      })
      .catch(() => undefined)
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, epoch])

  const play = useCallback((id: string, how: "hover" | "tap" | null) => setPlaying((p) => (how ? { id, how } : p?.id === id ? null : p)), [])

  const download = useRef(async (j: VideoJob) => {
    try {
      const url = await store!.videoUrl(j.storage_path, true)
      const a = document.createElement("a")
      a.href = url
      a.download = `nls-${j.format}-${j.id.slice(0, 8)}.${extOf(j)}`
      a.click()
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), "error")
    }
  }).current

  return (
    <section aria-labelledby="lib-title">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 id="lib-title" className="flex items-baseline gap-2 text-lg font-semibold text-ink-000">
          Fertig
          {jobs.length > 0 && <span className="font-mono text-sm font-normal text-ink-300" data-tabular>{jobs.length}</span>}
          {!LOCAL && <span className="text-micro font-normal text-ink-300">· 7 Tage</span>}
        </h2>
        {jobs.length > 1 && (
          <button
            type="button"
            className="btn-quiet press"
            disabled={busyAll}
            aria-label={`Alle ${jobs.length} Videos herunterladen`}
            onClick={async () => {
              setBusyAll(true)
              for (const j of jobs) {
                await download(j)
                await new Promise((r) => setTimeout(r, 700))
              }
              setBusyAll(false)
            }}
          >
            <Download size={16} aria-hidden /> Alle
          </button>
        )}
      </div>
      {jobs.length === 0 ? (
        <Empty>Noch leer.</Empty>
      ) : (
        <ul className={GRID}>
          {jobs.map((j, i) => (
            <VideoCard key={j.id} job={j} still={urls[j.id]?.still} file={urls[j.id]?.file} playing={playing?.id === j.id ? playing.how : null} index={i} onPlay={play} onDownload={download} />
          ))}
        </ul>
      )}
    </section>
  )
}

/** A finished video: its still (a real frame, or the format's poster for videos made before stills existed) and a
 *  play button. The <video> mounts only for the one that plays. */
const VideoCard = memo(function VideoCard({ job, still, file, playing, index, onPlay, onDownload }: { job: VideoJob; still?: string; file?: string; playing: "hover" | "tap" | null; index: number; onPlay: (id: string, how: "hover" | "tap" | null) => void; onDownload: (j: VideoJob) => void }) {
  const { deleteJob } = useData()
  const reduce = useReducedMotion()
  const label = formatLabel(job.format)
  const date = fmtDate(job.finished_at ?? job.created_at, false)
  const slideshow = isPicture(job)
  const img = still || `/previews/${job.format}.jpg`
  return (
    <li className={`rise cv-card group flex flex-col gap-2 ${job.orientation === "landscape" ? "col-span-2" : ""}`} style={delay(index)}>
      <div
        className={`video-tile ${job.orientation === "landscape" ? "aspect-video" : "aspect-[9/16]"}`}
        onPointerEnter={(e) => e.pointerType === "mouse" && !reduce && !slideshow && file && !playing && onPlay(job.id, "hover")}
        onPointerLeave={() => playing === "hover" && onPlay(job.id, null)}
      >
        {playing && file ? (
          <video
            src={file}
            poster={img}
            autoPlay
            muted={playing === "hover"}
            loop={playing === "hover"}
            controls={playing === "tap"}
            playsInline
            preload="auto"
            className="size-full bg-ground-deep object-contain"
            aria-label={`${label} vom ${date}`}
            onEnded={() => playing === "tap" && onPlay(job.id, null)}
            onClick={() => playing === "hover" && onPlay(job.id, "tap")}
          />
        ) : (
          <>
            <img src={img} alt={slideshow ? `${label} vom ${date}, erste Slide` : ""} aria-hidden={slideshow ? undefined : true} width={270} height={480} loading="lazy" decoding="async" className={`size-full object-cover ${still ? "" : "opacity-40"}`} onError={hideBroken} />
            {!slideshow && (
              <button type="button" className="play-hit" disabled={!file} aria-label={`${label} vom ${date} abspielen`} onClick={() => onPlay(job.id, "tap")}>
                <span className="play-badge">
                  <Play size={18} aria-hidden />
                </span>
              </button>
            )}
          </>
        )}
        {job.duration != null && <span className="pointer-events-none absolute top-2 right-2 rounded-(--radius-pill) bg-ground/85 px-1.5 py-0.5 font-mono text-label text-ink-100" data-tabular>{Math.round(job.duration)}s</span>}
      </div>
      <div className="flex items-center gap-1">
        <span className="min-w-0 flex-1 px-0.5">
          <span className="block truncate text-sm font-semibold text-ink-100">{label}</span>
          <span className="block truncate font-mono text-label text-ink-300" data-tabular>{date}</span>
          {/* without a sound from the pot a viral video comes silent; a viral picture is posted like a photo */}
          {LOCAL && job.format === "viral" && !slideshow && <span className="block text-label text-pretty text-ink-300">Sound in TikTok beim Posten hinzufügen</span>}
          {slideshow && <span className="block text-label text-pretty text-ink-300">{job.format === "slideshow" ? "Bilder zum Hochladen in TikTok" : "Bild zum Posten in TikTok"}</span>}
        </span>
        <button type="button" className="btn press size-11 px-0" aria-label={job.format === "slideshow" ? `${label} vom ${date}: Bilder als ZIP herunterladen` : slideshow ? `${label} vom ${date}: Bild herunterladen` : `${label} vom ${date} herunterladen${FORMAT_INFO[job.format]?.zip ? " (ZIP)" : ""}`} onClick={() => onDownload(job)}>
          <Download size={17} aria-hidden />
        </button>
        <button type="button" className="btn-quiet press size-11 px-0 text-alert-text" aria-label={`${label} vom ${date} löschen`} onClick={() => confirm(job.format === "slideshow" ? "Slideshow löschen?" : slideshow ? "Bild löschen?" : "Video löschen?") && void deleteJob(job)}>
          <Trash2 size={16} aria-hidden />
        </button>
      </div>
      {job.format === "slideshow" && (
        <details className="-mt-1 px-0.5 text-label text-pretty text-ink-300">
          <summary className="cursor-pointer text-ink-100">So postest du sie</summary>
          <ol className="mt-1 list-decimal space-y-0.5 pl-4">
            <li>ZIP herunterladen und entpacken (01.png, 02.png …).</li>
            <li>In TikTok auf + tippen, „Foto“ wählen und die Bilder der Reihe nach auswählen.</li>
            <li>Den Text aus caption.txt als Beschreibung einfügen.</li>
            <li>Sound in TikTok beim Posten hinzufügen.</li>
          </ol>
        </details>
      )}
    </li>
  )
})
