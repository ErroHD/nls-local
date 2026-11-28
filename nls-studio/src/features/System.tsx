import { memo, useCallback, useMemo, useRef, useState, useSyncExternalStore } from "react"
import { AlertTriangle, CircleCheck, MoonStar, Radio, RefreshCw, Sun } from "lucide-react"
import { useData } from "@/lib/data"
import { store } from "@/lib/store"
import { berlinClock, countdown, DEFAULT_WINDOW } from "@/lib/day"
import { formatLabel } from "@/lib/formats"
import { minutesText } from "@/lib/eta"
import { useTick } from "@/lib/useDay"
import { usePoll } from "@/lib/poll"
import { keepIfSame } from "@/lib/guard"
import { activeWorkers, ago, capacity, GOAL, hourly, last24h, lastFailures, queueView, timeline, windowHours, workerViews, type QueueView, type SysJob, type WorkerBeat, type WorkerState, type WorkerView, type Window } from "@/lib/system"
import { Empty, PageHead, Panel } from "@/components/ui"
import { Ring } from "@/components/Ring"
import { Fade, RetryCard, useOnline } from "@/components/stable"
import { Bars, Gauge, Meter } from "@/features/system/charts"

// Team page (admins and coaches): every render machine, the queue, the last 24 hours and the night capacity as
// pictures. Each number appears once: running in the machine rings, waiting in the queue, finished and failed in
// the 24 h panel. Polls every 15 s while visible, backs off on errors, resumes on reconnect.
const POLL_MS = 15_000

type Data = { jobs: SysJob[]; workers: WorkerBeat[] | null }

/** When the last good poll landed, as a tiny store: only the badge that shows it re-renders every 15 s. */
function createStamp() {
  let at = 0
  const subs = new Set<() => void>()
  return {
    set(t: number) {
      at = t
      subs.forEach((f) => f())
    },
    get: () => at,
    subscribe(f: () => void) {
      subs.add(f)
      return () => {
        subs.delete(f)
      }
    },
  }
}
type Stamp = ReturnType<typeof createStamp>

function useSystem() {
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const stamp = useRef<Stamp>(null as unknown as Stamp)
  if (!stamp.current) stamp.current = createStamp()
  const load = useCallback(async () => {
    if (!store) return false
    setLoading(true)
    try {
      const r = await store.system()
      // same rows as last time: keep the old object, nothing below re-renders
      setData((prev) => (prev ? keepIfSame(prev, r) : r))
      setError("")
      stamp.current.set(Date.now())
      return true
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
      return false
    } finally {
      setLoading(false)
    }
  }, [])
  const poll = usePoll(load, POLL_MS)
  const retry = useCallback(() => poll.current?.now(), [poll])
  return { data, error, loading, stamp: stamp.current, retry }
}

/** State colour + word; the colour never stands alone. */
const STATE: Record<WorkerState, { dot: string; ring: string; text: string; label: string }> = {
  busy: { dot: "bg-accent", ring: "ring-accent/35", text: "text-accent", label: "Rendert" },
  idle: { dot: "bg-ok", ring: "ring-line-100", text: "text-ok-text", label: "Bereit" },
  offline: { dot: "bg-alert", ring: "ring-alert/40", text: "text-alert-text", label: "Offline" },
  unknown: { dot: "bg-line-300", ring: "ring-line-100", text: "text-ink-300", label: "Kein Signal" },
}

const n0 = (n: number) => n.toLocaleString("de-DE")
const hh = (h: number) => `${String(h).padStart(2, "0")}:00`

function StampBadge({ stamp }: { stamp: Stamp }) {
  const at = useSyncExternalStore(stamp.subscribe, stamp.get)
  if (!at) return null
  return (
    <span className="badge text-ink-300" title="Aktualisiert sich alle 15 Sekunden">
      <Radio size={12} aria-hidden className="text-ok-text" />
      <span className="font-mono text-ink-100" data-tabular>{new Date(at).toLocaleTimeString("de-DE")}</span>
    </span>
  )
}

export function SystemPage() {
  const { team, day, error: appError } = useData()
  const { data, error, loading, stamp, retry } = useSystem()
  const online = useOnline()
  const w: Window = day ? { from: day.from, to: day.to } : DEFAULT_WINDOW
  // "now" moves once a minute (window edges, today) and with each changed data set; the seconds tick lives in <Ago>
  const minute = useTick(60_000)
  const teamKey = team.map((t) => t.email).join()

  const v = useMemo(() => {
    if (!data) return null
    const now = Math.max(Date.now(), minute)
    const workers = workerViews(data.workers, data.jobs, now)
    const up = activeWorkers(workers)
    const stats = last24h(data.jobs, now)
    return {
      now,
      workers,
      up,
      queue: queueView(data.jobs, new Set(teamKey.split(",")), w, up, now),
      stats,
      hours: hourly(data.jobs, now),
      failures: lastFailures(data.jobs, now),
      cap: capacity(stats, up || workers.length, w),
    }
  }, [data, teamKey, w.from, w.to, minute]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div>
      <PageHead
        title="System"
        action={
          <div className="flex items-center gap-2">
            <StampBadge stamp={stamp} />
            <button type="button" className="btn-quiet press size-11 px-0" disabled={loading} onClick={retry} aria-label="Jetzt aktualisieren">
              <RefreshCw size={16} aria-hidden className={loading ? "animate-spin motion-reduce:animate-none" : ""} />
            </button>
          </div>
        }
      />

      {/* one failure notice per screen: none while offline (the pill says it) or while the app-wide one shows */}
      {error && online && !appError && <RetryCard className="mb-4" text={data ? "Stand veraltet, keine Verbindung" : "Nicht geladen"} detail={error} onRetry={retry} />}

      {!v ? (
        !(error && online && !appError) && <SystemSkeleton />
      ) : (
        <>
          {data?.workers === null && (
            <p className="mb-4 inline-flex items-center gap-2 text-sm text-warn-text" title="schema-v15.sql ist noch nicht eingespielt: Maschinen kommen nur aus den Jobs der letzten 24 Stunden.">
              <AlertTriangle size={15} aria-hidden /> Kein Herzschlag (v15 fehlt): online/offline unbekannt
            </p>
          )}

          <Panel title="Maschinen" className="rise" action={<span className="font-mono text-sm text-ink-300" data-tabular aria-label={data?.workers === null ? `${v.workers.length} Maschinen gesehen` : `${v.up} von ${v.workers.length} online`}>{data?.workers === null ? v.workers.length : `${v.up}/${v.workers.length}`}</span>}>
            {v.workers.length ? (
              <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {v.workers.map((m, i) => (
                  <Machine key={m.name} m={m} index={i} />
                ))}
              </ul>
            ) : (
              <Empty>Noch keine Maschine.</Empty>
            )}
          </Panel>

          <div className="rise mt-4" style={{ animationDelay: "100ms" }}>
            <Panel title="Warteschlange">
              <Queue q={v.queue} w={w} now={v.now} />
            </Panel>
          </div>

          <div className="rise mt-4 grid items-start gap-4 lg:grid-cols-2" style={{ animationDelay: "200ms" }}>
            <Panel title="24 Stunden">
              <Last24 v={v} />
            </Panel>
            <Panel title="Kapazität pro Nacht">
              <CapacityView cap={v.cap} w={w} />
            </Panel>
          </div>

          {v.failures.length > 0 && (
            <div className="rise mt-4" style={{ animationDelay: "300ms" }}>
              <Panel title="Letzte Fehler">
                <ul className="flex flex-col">
                  {v.failures.map((j) => (
                    <li key={j.id} className="flex items-start gap-3 border-b border-line-100 py-2.5 first:pt-0 last:border-0 last:pb-0">
                      <AlertTriangle size={16} aria-hidden className="mt-0.5 shrink-0 text-alert-text" />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                          <span className="text-sm font-semibold text-ink-100">{formatLabel(j.format)}</span>
                          <span translate="no" className="font-mono text-micro text-ink-300" data-tabular>
                            {j.finished_at ? berlinClock(Date.parse(j.finished_at)) : ""}
                            {j.worker ? ` · ${j.worker}` : ""}
                          </span>
                        </span>
                        <span className="block text-sm text-pretty text-alert-text">{j.message || "ohne Grund"}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </Panel>
            </div>
          )}
        </>
      )}
    </div>
  )
}

type View = { workers: WorkerView[]; up: number; queue: QueueView; stats: ReturnType<typeof last24h>; hours: ReturnType<typeof hourly> }

function Ago({ at }: { at: number }) {
  const now = useTick(1000)
  return <span data-tabular>{ago(at, Math.max(now, at))}</span>
}

/** A machine: status dot + word (cross-fading), a ring with the job's progress, three small facts with icons. */
const Machine = memo(
  function Machine({ m, index }: { m: WorkerView; index: number }) {
    const s = STATE[m.state]
    const busy = m.state === "busy" && m.job
    return (
      <li className={`rise flex items-center gap-4 rounded-(--radius-card) bg-white/[0.035] p-4 ring-1 ring-inset ${s.ring}`} style={{ animationDelay: `${Math.min(index, 8) * 100}ms` }}>
        <Ring value={busy ? m.job!.progress : 0} size={72} stroke={6} tone={m.state === "offline" ? "alert" : "accent"} live={Boolean(busy)} label={busy ? `${formatLabel(m.job!.format)}: ${m.job!.progress} Prozent` : s.label}>
          <Fade k={busy ? "busy" : m.state}>
            {busy ? (
              <span className="font-mono text-base text-ink-000" data-tabular>{m.job!.progress}%</span>
            ) : m.state === "offline" ? (
              <AlertTriangle size={20} aria-hidden className="text-alert-text" />
            ) : (
              <span aria-hidden className={`size-2.5 rounded-full ${s.dot}`} />
            )}
          </Fade>
        </Ring>
        <div className="min-w-0 flex-1">
          <Fade k={m.state} className="[&>span]:place-items-start">
            <span className="flex items-center gap-2 text-micro">
              <span aria-hidden className={`size-2 shrink-0 rounded-full ${s.dot}`} />
              <span className={s.text}>{s.label}</span>
              {busy && <span className="truncate text-ink-100">· {formatLabel(m.job!.format)}</span>}
            </span>
          </Fade>
          <p translate="no" className="mt-0.5 truncate font-mono text-sm text-ink-000" title={m.name}>{m.name}</p>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-micro text-ink-300">
            <span className="inline-flex items-center gap-1" title="Heute fertig">
              <CircleCheck size={12} aria-hidden className="text-ok-text" />
              <span className="sr-only">Heute fertig:</span>
              <span className="font-mono text-ink-100" data-tabular>{m.doneToday}</span>
            </span>
            {(m.lastSeen ?? m.lastActive) != null && (
              <span className="inline-flex items-center gap-1" title={m.lastSeen != null ? "Zuletzt gemeldet" : "Letzter Job"}>
                <Radio size={12} aria-hidden />
                <span className="sr-only">{m.lastSeen != null ? "Zuletzt gemeldet" : "Letzter Job"}</span>
                <Ago at={(m.lastSeen ?? m.lastActive)!} />
              </span>
            )}
            {m.version && <span translate="no" className="font-mono" title="Version">{m.version}</span>}
          </p>
          {m.stuck && <p className="mt-1 text-micro text-alert-text">Job hängt</p>}
        </div>
      </li>
    )
  },
  (a, b) => a.index === b.index && JSON.stringify(a.m) === JSON.stringify(b.m),
)

function Queue({ q, w, now }: { q: QueueView; w: Window; now: number }) {
  const max = Math.max(1, ...q.byFormat.map((f) => f.n))
  const left = q.clearAt ? Math.max(1, Math.round((q.clearAt - now) / 60_000)) : 0
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
      <div className="min-w-0">
        <p className="flex items-baseline gap-2">
          <span className="font-mono text-[2.5rem] leading-none font-medium tracking-tight text-ink-000" data-tabular>{q.waiting}</span>
          <span className="text-micro text-ink-300">warten</span>
          <span className="ml-auto text-micro text-ink-300" data-tabular>
            Kunden <span className="font-mono text-ink-100">{q.customer}</span> · Team <span className="font-mono text-ink-100">{q.team}</span>
          </span>
        </p>
        <ul className="mt-4 flex flex-col gap-2.5">
          {q.byFormat.map((f) => (
            <li key={f.id} className="grid grid-cols-[6.5rem_minmax(0,1fr)_2rem] items-center gap-3 text-sm">
              <span className={f.n ? "text-ink-100" : "text-ink-300"}>{f.label}</span>
              <Meter value={f.n} max={max} label={`${f.label}: ${f.n} wartend`} />
              <span className={`text-right font-mono ${f.n ? "text-ink-000" : "text-ink-300"}`} data-tabular>{f.n}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="min-w-0">
        <p className="text-micro text-ink-300">leer gegen</p>
        <p className="mt-1 text-ink-000" data-tabular title={`Schätzung aus der gemessenen Renderzeit je Format, ${q.workers} ${q.workers === 1 ? "Maschine" : "Maschinen"} parallel`}>
          {q.stalled ? (
            <span className="text-2xl font-semibold text-alert-text">keine Maschine online</span>
          ) : q.clearAt ? (
            <>
              <span className="font-mono text-[2.5rem] leading-none font-medium tracking-tight">{berlinClock(q.clearAt)}</span>
              <span className="ml-2 font-mono text-sm text-ink-300">{q.clearAt - now > 20 * 3_600_000 ? "morgen · " : ""}{minutesText(left)}</span>
            </>
          ) : (
            <span className="text-2xl font-semibold">leer</span>
          )}
        </p>
        <NightStrip q={q} w={w} now={now} />
      </div>
    </div>
  )
}

/** The next 24 hours as one strip: the customer window lit, "jetzt" on the left, the empty-queue marker. */
function NightStrip({ q, w, now }: { q: QueueView; w: Window; now: number }) {
  const t = timeline(now, w)
  const clear = q.clearAt && q.clearAt - now < 86_400_000 ? (q.clearAt - now) / 86_400_000 : null
  return (
    <figure className="mt-4" aria-label={`Render-Fenster für Kunden ${hh(w.from)} bis ${hh(w.to)} Uhr`}>
      <div aria-hidden className="relative h-10 overflow-hidden rounded-(--radius-card) bg-black/25 ring-1 ring-line-100 ring-inset">
        {t.open.map(([a, b]) => (
          <span key={a} className="absolute inset-y-0 bg-accent-wash/80" style={{ left: `${a * 100}%`, width: `${(b - a) * 100}%` }}>
            <span className="absolute inset-x-0 top-0 h-0.5 bg-accent-glow" />
          </span>
        ))}
        {t.ticks.map((x) => (
          <span key={x.t} className="absolute inset-y-0 w-px bg-line-200" style={{ left: `${x.at * 100}%` }} />
        ))}
        <span className="absolute inset-y-0 left-0 w-0.5 bg-ink-000" />
        {clear != null && <span className="absolute inset-y-1.5 w-1 -translate-x-1/2 rounded-full bg-ok" style={{ left: `${Math.max(0.005, clear) * 100}%` }} />}
      </div>
      <div aria-hidden className="relative mt-1.5 h-4 font-mono text-label text-ink-300" data-tabular>
        <span className="absolute left-0">jetzt</span>
        {t.ticks.filter((x) => x.at > 0.07 && x.at < 0.95).map((x) => (
          <span key={x.t} className="absolute -translate-x-1/2" style={{ left: `${x.at * 100}%` }}>{berlinClock(x.t)}</span>
        ))}
      </div>
      <figcaption className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-micro text-ink-300">
        <WindowState q={q} w={w} />
        {clear != null && <span className="inline-flex items-center gap-1.5"><span aria-hidden className="h-2.5 w-1 rounded-full bg-ok" /> leer</span>}
      </figcaption>
    </figure>
  )
}

function WindowState({ q, w }: { q: QueueView; w: Window }) {
  const now = useTick(1000)
  if (q.open)
    return (
      <span className="inline-flex items-center gap-1.5 text-ink-100" data-tabular>
        <MoonStar size={13} aria-hidden className="text-accent" /> Fenster offen{q.closesAt ? ` bis ${berlinClock(q.closesAt)}` : ""}
      </span>
    )
  if (!q.opensAt) return null
  return (
    <span className="inline-flex items-center gap-1.5 text-ink-100" data-tabular title={`Kunden-Videos rendern ${hh(w.from)} bis ${hh(w.to)} Uhr, Team-Videos sofort`}>
      <Sun size={13} aria-hidden className="text-ink-300" /> Fenster {berlinClock(q.opensAt)} · <span role="timer" className="font-mono">{countdown(q.opensAt - now)}</span>
    </span>
  )
}

/** Finished videos per hour (one bar per hour), then per format: finished and failed as a meter, the average
 *  render time as a number. */
function Last24({ v }: { v: View }) {
  const done = v.hours.reduce((s, h) => s + h.done, 0)
  const max = Math.max(1, ...v.stats.map((s) => s.done + s.failed))
  const fmt = (t: number) => new Date(t).toLocaleTimeString("de-DE", { timeZone: "Europe/Berlin", hour: "2-digit", minute: "2-digit" })
  const failed = v.stats.reduce((t, x) => t + x.failed, 0)
  return (
    <div>
      <p className="mb-4 flex items-baseline gap-5" data-tabular>
        <span className="flex items-baseline gap-2">
          <span className="font-mono text-[2.5rem] leading-none font-medium tracking-tight text-ink-000">{done}</span>
          <span className="text-micro text-ink-300">fertig</span>
        </span>
        <span className="flex items-baseline gap-2">
          <span className={`font-mono text-[2.5rem] leading-none font-medium tracking-tight ${failed ? "text-warn-text" : "text-ink-300"}`}>{failed}</span>
          <span className="text-micro text-ink-300">Fehler</span>
        </span>
      </p>
      <Bars
        values={v.hours.map((h) => h.done)}
        titles={v.hours.map((h) => `${fmt(h.start)}: ${h.done} fertig${h.failed ? `, ${h.failed} Fehler` : ""}`)}
        label={`Fertige Videos pro Stunde, letzte 24 Stunden, zusammen ${done}`}
        height={64}
      />
      <div aria-hidden className="mt-1 flex justify-between font-mono text-label text-ink-300" data-tabular>
        <span>{fmt(v.hours[0].start)}</span>
        <span>jetzt</span>
      </div>

      <ul className="mt-5 flex flex-col gap-3">
        {v.stats.map((s) => (
          <li key={s.id} className="grid grid-cols-[6.5rem_minmax(0,1fr)_auto] items-center gap-3">
            <span className={`text-sm ${s.done + s.failed ? "text-ink-100" : "text-ink-300"}`}>{s.label}</span>
            <Meter value={s.done} fail={s.failed} max={max} label={`${s.label}: ${s.done} fertig, ${s.failed} Fehler`} />
            <span className="flex items-baseline gap-2 font-mono text-sm" data-tabular>
              <span className="w-6 text-right text-ink-000">{s.done}</span>
              {s.failed > 0 ? <span className="w-6 text-warn-text" aria-label={`${s.failed} Fehler`}>+{s.failed}</span> : <span className="w-6" />}
              <span className="w-14 text-right text-ink-300" aria-label={s.avgMin != null ? `Durchschnitt ${s.avgMin.toFixed(1)} Minuten` : "keine Renderzeit"}>
                {s.avgMin != null ? <>{s.avgMin.toLocaleString("de-DE", { maximumFractionDigits: 1 })}<span className="font-body text-label"> min</span></> : "-"}
              </span>
            </span>
          </li>
        ))}
      </ul>
      <p aria-hidden className="mt-3 flex items-center gap-4 text-micro text-ink-300">
        <span className="inline-flex items-center gap-1.5"><span className="h-2 w-3 rounded-full bg-accent" /> fertig</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2 w-3 rounded-full bg-alert" /> Fehler</span>
        <span>min = Ø Renderzeit</span>
      </p>
    </div>
  )
}

function CapacityView({ cap, w }: { cap: ReturnType<typeof capacity>; w: Window }) {
  if (!cap) return <Empty>Noch keine Messung.</Empty>
  const reached = cap.perNight >= GOAL.low
  return (
    <div>
      <Gauge value={cap.perNight} low={GOAL.low} high={GOAL.high} label={`${n0(cap.perNight)} Videos pro Nacht, Ziel ${n0(GOAL.low)} bis ${n0(GOAL.high)}`}>
        <span className={`font-mono text-[2.5rem] leading-none font-medium tracking-tight ${reached ? "text-ok-text" : "text-ink-000"}`} data-tabular>{n0(cap.perNight)}</span>
        <span className="mt-1 text-micro text-ink-300">pro Nacht · Ziel {n0(GOAL.low)}–{n0(GOAL.high)}</span>
      </Gauge>
      <p className="mt-4 text-center font-mono text-micro text-ink-300" data-tabular title="Maschinen × Fenster ÷ durchschnittliche Renderzeit, gewichtet nach dem Format-Mix der letzten 24 Stunden">
        {cap.workers} × {windowHours(w)} h ÷ Ø {cap.avgMin.toLocaleString("de-DE", { maximumFractionDigits: 1 })} min
      </p>
    </div>
  )
}

function SystemSkeleton() {
  return (
    <div aria-hidden className="flex animate-pulse flex-col gap-4 motion-reduce:animate-none">
      <span className="h-24 rounded-(--radius-section) bg-glass" />
      <span className="h-56 rounded-(--radius-section) bg-glass" />
      <span className="h-64 rounded-(--radius-section) bg-glass" />
    </div>
  )
}
