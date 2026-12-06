import { memo, useCallback, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react"
import { useReducedMotion } from "motion/react"
import { Clock3, MoonStar, Play } from "lucide-react"
import { useData } from "@/lib/data"
import { FORMATS, FORMAT_INFO, formatLabel, unitText, type FormatInfo } from "@/lib/formats"
import { berlinClock } from "@/lib/day"
import { useDayStatus } from "@/lib/useDay"
import { clock, etas, planMinutes, renderMinutes, type Timings } from "@/lib/eta"
import { useLocalTimings } from "@/lib/useTimings"
import { createGuard } from "@/lib/guard"
import type { JobFormat, Orientation, VideoJob } from "@/lib/types"
import { DayMeter } from "@/components/DayStatus"
import { BottomSheet } from "@/components/ui"
import { useToast } from "@/components/toast"
import { AutopilotPanel } from "@/features/Autopilot"
import { LOCAL } from "@/lib/store"

// The start page: the day as a ring and a clock, five formats as their own looping previews, one tap opens the
// order, one tap orders. Each fact appears once: what is left today in the ring, when it renders in the clock,
// when it is ready in the order sheet.
const COUNTS = [1, 3, 5, 10]

/** Preview assets in public/previews: 4 s, 270x480, muted H.264 + a poster frame, encoded from examples/. */
const preview = (f: JobFormat) => ({ mp4: `/previews/${f}.mp4`, poster: `/previews/${f}.jpg` })

/** No moving previews on Save-Data or a slow connection: the poster says enough there. */
function lightNetwork(): boolean {
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection
  return Boolean(c?.saveData || (c?.effectiveType && /(^|-)(2g|3g)$/.test(c.effectiveType)))
}

export function Order() {
  const { jobs, day, createJob } = useData()
  const toast = useToast()
  const status = useDayStatus(day)
  const left = status ? status.left : 5
  const rendering = status?.rendering ?? true
  const [picked, setPicked] = useState<FormatInfo | null>(null)
  const guard = useRef(createGuard())

  const running = useMemo(() => jobs.filter((j) => j.status === "wartet" || j.status === "laeuft"), [jobs])
  const done = useMemo(() => jobs.filter((j) => j.status === "fertig"), [jobs])
  const timings = useLocalTimings(done.length)

  // One order at a time: a double tap gets the running order back instead of sending a second one.
  const order = (f: JobFormat, count: number, orientation: Orientation, topic = "") =>
    guard.current.run(async () => {
      const n = Math.min(count, left)
      // NLS Local: the typed title/topic names the job (and its file) and goes to the plan as context
      const title = topic.trim() || `${formatLabel(f)} ${new Date().toLocaleDateString("de-DE")}`
      let made = 0
      for (let i = 0; i < n; i++) {
        // the database refuses past the limit; the first refusal ends the loop (its message is already a toast)
        if (!(await createJob(f, title, FORMAT_INFO[f].portraitOnly ? "portrait" : orientation, topic.trim()))) break
        made++
      }
      if (!made) return
      const what = unitText(f, made)
      toast(rendering ? `${what} gestartet` : `${what} bestellt, fertig ~${status?.readyBy ? berlinClock(status.readyBy) : "06:00"}`)
      setPicked(null)
      window.location.hash = "videos"
    })

  const pick = useCallback((f: FormatInfo) => setPicked(f), [])

  return (
    <div>
      <h1 className="sr-only">Video bestellen</h1>
      {/* NLS Local has no daily limit and no autopilot: the formats are the page */}
      {!LOCAL && <DayMeter day={day} className="rise mb-4 w-full sm:w-fit" />}

      {/* six formats since the Beat-Edits (2026-12-06): 2 / 3 / 6 per row fill evenly; an odd count widens the last tile */}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6" aria-label="Formate">
        {FORMATS.map((f, i) => (
          <li key={f.id} className={`rise rise-blur ${FORMATS.length % 2 && i === FORMATS.length - 1 ? "tile-wide max-sm:col-span-2" : ""}`} style={{ animationDelay: `${(i + 1) * 100}ms` }}>
            <Tile f={f} index={i} disabled={left === 0} onPick={pick} />
          </li>
        ))}
      </ul>

      {!LOCAL && (
        <div className="rise" style={{ animationDelay: "700ms" }}>
          <AutopilotPanel />
        </div>
      )}

      <OrderSheet f={picked} left={left} rendering={rendering} readyBy={status?.readyBy ?? null} running={running} done={done} timings={timings} onClose={() => setPicked(null)} onOrder={order} />
    </div>
  )
}

/** A format as its own looping preview; the label is the only text. */
const Tile = memo(function Tile({ f, index, disabled, onPick }: { f: FormatInfo; index: number; disabled: boolean; onPick: (f: FormatInfo) => void }) {
  return (
    <button type="button" className="order-tile w-full" aria-disabled={disabled || undefined} aria-label={`${f.label} bestellen`} title={f.text} onClick={() => !disabled && onPick(f)}>
      <Preview id={f.id} index={index} />
      <span className="text-base font-semibold tracking-tight text-ink-000">{f.label}</span>
    </button>
  )
})

/** Resolves once the page has loaded and the main thread is idle, plus a per-tile offset: the clips start one by
 *  one after first paint instead of five decoders fighting the page start. */
function afterIdle(offset: number): Promise<void> {
  return new Promise((done) => {
    const go = () => {
      const ric = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback
      const later = () => setTimeout(done, offset)
      if (ric) ric(later, { timeout: 2500 })
      else setTimeout(later, 1200)
    }
    if (document.readyState === "complete") go()
    else window.addEventListener("load", go, { once: true })
  })
}

/** On a phone only one clip decodes at a time: the tiles on screen take turns, each plays its 4 s clip once and
 *  hands over to the next (five decoders at once dropped phones to a few frames per second). Desktop loops all. */
const ONE_AT_A_TIME = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches
const turns = { ready: [] as JobFormat[], current: null as JobFormat | null, subs: new Set<() => void>() }
const rank = (id: JobFormat) => FORMATS.findIndex((f) => f.id === id)
const emitTurn = () => turns.subs.forEach((fn) => fn())
const subscribeTurn = (fn: () => void) => {
  turns.subs.add(fn)
  return () => void turns.subs.delete(fn)
}
/** The next tile after `from` (in page order) gets the turn; the same one again when it is alone. */
function passTurn(from: JobFormat) {
  const r = turns.ready
  turns.current = r.length ? (r.find((x) => rank(x) > rank(from)) ?? r[0]) : null
  emitTurn()
}
function joinTurns(id: JobFormat) {
  if (turns.ready.includes(id)) return
  turns.ready = [...turns.ready, id].sort((a, b) => rank(a) - rank(b))
  if (!turns.current) {
    turns.current = id
    emitTurn()
  }
}
function leaveTurns(id: JobFormat) {
  turns.ready = turns.ready.filter((x) => x !== id)
  if (turns.current === id) passTurn(id)
}

/**
 * The moving preview, as cheap as it can be. The poster frame paints at once (and is all there is for reduced
 * motion, Save-Data or a slow connection). The clip (preload none) is armed only after the page is idle, loads when
 * the tile is half on screen, plays only while it stays there with the tab in front, and fades in over the poster
 * once it is actually playing (opacity, 350 ms).
 */
function Preview({ id, index }: { id: JobFormat; index: number }) {
  const reduce = useReducedMotion()
  const box = useRef<HTMLSpanElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const [armed, setArmed] = useState(false)
  const [inView, setInView] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [broken, setBroken] = useState(false)
  const still = reduce || lightNetwork() || broken
  const p = preview(id)
  const Icon = FORMAT_INFO[id].icon
  const turn = useSyncExternalStore(subscribeTurn, () => turns.current, () => null)
  const myTurn = !ONE_AT_A_TIME || turn === id

  useEffect(() => {
    if (still) return
    let live = true
    void afterIdle(index * 250).then(() => live && setArmed(true))
    return () => {
      live = false
    }
  }, [still, index])

  useEffect(() => {
    const el = box.current
    if (!el || still) return
    const io = new IntersectionObserver(([e]) => setInView(e.intersectionRatio >= 0.5), { threshold: [0, 0.5] })
    io.observe(el)
    return () => io.disconnect()
  }, [still])

  // phone: queue up while armed and on screen
  useEffect(() => {
    if (!ONE_AT_A_TIME || !armed || still || !inView) return
    joinTurns(id)
    return () => leaveTurns(id)
  }, [armed, still, inView, id])

  // the clip is unmounted between turns on a phone (that frees its decoder), so it fades in again on its next one
  const videoRef = useCallback((el: HTMLVideoElement | null) => {
    video.current = el
    if (!el) setPlaying(false)
  }, [])

  useEffect(() => {
    const v = video.current
    if (!v) return
    const sync = () => {
      if (inView && document.visibilityState === "visible") void v.play().catch(() => undefined)
      else v.pause()
    }
    sync()
    document.addEventListener("visibilitychange", sync)
    return () => document.removeEventListener("visibilitychange", sync)
  }, [armed, inView, myTurn])

  const mountVideo = armed && !still && myTurn && (ONE_AT_A_TIME ? inView : inView || playing)
  return (
    <span ref={box} aria-hidden className="media">
      {broken ? (
        // no preview shipped for this format (the public repo has no Just Cut preview: it shows a real person)
        <span className="absolute inset-0 grid place-items-center text-ink-300">
          <Icon size={36} strokeWidth={1.5} />
        </span>
      ) : (
        <img className="absolute inset-0 size-full object-cover" src={p.poster} alt="" width={270} height={480} decoding="async" loading={index < 2 ? "eager" : "lazy"} onError={() => setBroken(true)} />
      )}
      {mountVideo && (
        <video
          ref={videoRef}
          className={`absolute inset-0 size-full object-cover transition-opacity duration-(--duration-transition) ${playing ? "opacity-100" : "opacity-0"}`}
          src={p.mp4}
          muted
          loop={!ONE_AT_A_TIME}
          playsInline
          preload="none"
          tabIndex={-1}
          disablePictureInPicture
          onPlaying={() => setPlaying(true)}
          onEnded={(e) => {
            passTurn(id)
            // alone on screen: it plays again
            if (turns.current === id) void e.currentTarget.play().catch(() => undefined)
          }}
        />
      )}
    </span>
  )
}

function OrderSheet({ f, left, rendering, readyBy, running, done, timings, onClose, onOrder }: { f: FormatInfo | null; left: number; rendering: boolean; readyBy: number | null; running: VideoJob[]; done: VideoJob[]; timings: Timings | null; onClose: () => void; onOrder: (f: JobFormat, n: number, o: Orientation, topic?: string) => Promise<void> }) {
  // one video unless asked for more (the order prompt says "ein Video"; 3 was the old default)
  const [count, setCount] = useState(1)
  const [orientation, setOrientation] = useState<Orientation>("portrait")
  const [topic, setTopic] = useState("")
  const [busy, setBusy] = useState(false)
  const topicId = useId()
  // every opening starts fresh: one video, no topic (state adjusted while rendering, when the sheet opens)
  const fid = f?.id ?? null
  const [openFor, setOpenFor] = useState<string | null>(null)
  if (fid !== openFor) {
    setOpenFor(fid)
    if (fid) {
      setCount(1)
      setTopic("")
    }
  }
  const counts = [...new Set([...COUNTS.filter((n) => n <= left), ...(left > 0 && left < 10 ? [left] : [])])].sort((a, b) => a - b)
  const n = Math.max(1, Math.min(count, left))

  // when it should be done: team/night now from the measured times, else the end of the render night
  let eta = readyBy ? berlinClock(readyBy) : ""
  if (f && rendering) {
    const now = Date.now()
    const shape = { format: f.id, orientation: f.portraitOnly ? "portrait" : orientation } as const
    const per = renderMinutes(done, timings)(shape) + planMinutes(shape, timings)
    const queued = [...etas(running, done, now, timings).values()].reduce((m, e) => Math.max(m, e.left), 0)
    eta = clock(new Date(now + Math.ceil(queued + per * n) * 60_000))
  }

  return (
    <BottomSheet
      open={f != null}
      onClose={onClose}
      title={f?.label ?? ""}
      footer={
        f && (
          <button
            type="button"
            data-autofocus
            className="btn btn-shine press min-h-12 w-full text-base"
            disabled={busy || left === 0}
            aria-busy={busy}
            onClick={async () => {
              if (busy) return
              setBusy(true)
              try {
                await onOrder(f.id, n, orientation, topic)
              } finally {
                setBusy(false)
              }
            }}
          >
            {rendering ? <Play size={16} aria-hidden /> : <MoonStar size={16} aria-hidden />}
            {busy ? "Läuft…" : `${unitText(f.id, n)} ${rendering ? "starten" : "bestellen"}`}
          </button>
        )
      }
    >
      {f && (
        <div className="flex flex-col gap-4">
          {/* a slideshow is a set of images to post, not a video: say what comes out before it is ordered */}
          {f.zip && <p className="text-sm text-pretty text-ink-300">Ergebnis: Bilder (ZIP) zum Hochladen in TikTok, kein Video.</p>}
          {LOCAL && (
            <div className="flex flex-col gap-1.5">
              <label htmlFor={topicId} className="text-sm text-ink-100">
                Titel oder Thema <span className="text-ink-300">(optional)</span>
              </label>
              <input id={topicId} className="field" maxLength={120} placeholder="z. B. Wie ich angefangen habe" autoComplete="off" value={topic} onChange={(e) => setTopic(e.target.value)} />
              <p className="text-micro text-pretty text-ink-300">Name der Datei und Hinweis für die Grafiken. Im Bild steht nur, was gesagt wird.</p>
            </div>
          )}
          {/* the orientation only where the format has both (slideshow, viral and KI-Story exist upright only) */}
          {f.portraitOnly ? (
            <p className="flex items-center gap-1.5 text-sm text-ink-300">
              <span aria-hidden className="inline-block h-4 w-2.5 rounded-[3px] ring-1 ring-current" /> Nur Hochformat 9:16
            </p>
          ) : (
            <div role="group" aria-label="Hoch- oder Querformat" className="flex flex-wrap items-center gap-1">
              {(["portrait", "landscape"] as const).map((o) => (
                <button key={o} type="button" aria-pressed={orientation === o} onClick={() => setOrientation(o)} className="chip press" aria-label={o === "portrait" ? "Hochformat 9:16" : "Querformat 16:9"}>
                  <span aria-hidden className={`inline-block rounded-[3px] ring-1 ring-current ${o === "portrait" ? "h-4 w-2.5" : "h-2.5 w-4"}`} />
                  {o === "portrait" ? "Hoch 9:16" : "Quer 16:9"}
                </button>
              ))}
            </div>
          )}
          <div role="group" aria-label="Anzahl" className="flex flex-wrap gap-1">
            {(counts.length ? counts : [1]).map((c) => (
              <button key={c} type="button" aria-pressed={n === c} onClick={() => setCount(c)} className="chip press min-w-12 justify-center font-mono" data-tabular aria-label={unitText(f.id, c)}>
                {c}×
              </button>
            ))}
          </div>
          {eta && (
            <p className="flex items-center gap-1.5 text-sm text-ink-300" data-tabular aria-label={`Fertig gegen ${eta} Uhr`}>
              <Clock3 size={14} aria-hidden /> fertig <span className="font-mono text-ink-000">~{eta}</span>
            </p>
          )}
        </div>
      )}
    </BottomSheet>
  )
}
