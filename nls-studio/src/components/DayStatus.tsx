import { Clock3, MoonStar, Zap } from "lucide-react"
import { berlinClock, countdown, type MyDay } from "@/lib/day"
import { useDayStatus, useTick } from "@/lib/useDay"
import { Ring } from "@/components/Ring"
import { Fade } from "@/components/stable"

/** A live countdown. role=timer is not announced every second; the label names the clock time once. */
function Countdown({ to, label }: { to: number; label: string }) {
  const now = useTick()
  return (
    <span role="timer" aria-label={`${label} ${berlinClock(to)} Uhr`} className="font-mono" data-tabular>
      {countdown(to - now)}
    </span>
  )
}

const hh = (h: number) => `${String(h).padStart(2, "0")}:00`

/**
 * The day as two pictures: a ring for the 25 videos (the number left in the middle, a countdown to midnight once it
 * is empty) and when rendering happens (team: now; members: countdown to the window, or the window running).
 * When a video will be ready is shown where it is ordered (the order sheet), not here.
 */
export function DayMeter({ day, className = "" }: { day: MyDay | null; className?: string }) {
  const s = useDayStatus(day)
  if (!day || !s) return null
  const mode = day.team ? "team" : s.rendering || !s.startsAt ? "open" : "wait"

  return (
    <section aria-label="Dein Tag" className={`panel flex items-center gap-3 p-3 sm:gap-5 sm:p-4 ${className}`}>
      <div className="flex min-w-0 items-center gap-3">
        <Ring value={s.left} max={s.lim} size={64} stroke={6} tone={s.canOrder ? "accent" : "alert"} label={`Heute noch ${s.left} von ${s.lim} Videos`}>
          <span className="font-mono text-xl font-medium text-ink-000" data-tabular>{s.left}</span>
        </Ring>
        <p className="text-micro whitespace-nowrap text-ink-300" data-tabular>
          {s.canOrder || !s.opensAt ? `von ${s.lim}` : <span className="text-sm text-ink-100"><Countdown to={s.opensAt} label="Neue Videos ab" /></span>}
        </p>
      </div>

      <span aria-hidden className="h-10 w-px shrink-0 bg-line-100" />

      <div className="flex min-w-0 items-center gap-3">
        <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-accent-wash text-accent sm:size-11">
          <Fade k={mode}>{mode === "team" ? <Zap size={18} /> : mode === "open" ? <Clock3 size={18} /> : <MoonStar size={18} />}</Fade>
        </span>
        <Fade k={mode} className="min-w-0 [&>span]:place-items-start">
          {mode === "team" ? (
            <span>
              <span className="block text-lg leading-tight font-semibold text-ink-000">Sofort</span>
              <span className="block text-micro text-ink-300">Team</span>
            </span>
          ) : mode === "open" ? (
            <span>
              <span className="block text-lg leading-tight font-semibold text-ink-000">Läuft</span>
              <span className="block text-micro whitespace-nowrap text-ink-300" data-tabular>bis {hh(day.to)}</span>
            </span>
          ) : (
            <span>
              <span className="block text-lg leading-tight text-ink-000">
                <Countdown to={s.startsAt!} label="Render-Start um" />
              </span>
              <span className="block text-micro whitespace-nowrap text-ink-300" data-tabular>Start {hh(day.from)}</span>
            </span>
          )}
        </Fade>
      </div>
    </section>
  )
}
