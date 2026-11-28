// A member's day: 25 videos per Berlin calendar day, rendered at night (schema-v13.sql). Pure functions, so the
// countdown can be tested without a clock; the Videos and Heute pages render what dayStatus() returns.

/** What the database says about the caller's day (studio_my_day). */
export type MyDay = { lim: number; used: number; queued: number; from: number; to: number; team: boolean }

export const DAILY_LIMIT = 25
export const DEFAULT_WINDOW = { from: 20, to: 6 } as const

const TZ = "Europe/Berlin"
const fmt = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })

/** Berlin wall clock of an instant. */
export function berlin(ms: number): { y: number; mo: number; d: number; h: number; mi: number; s: number } {
  const p = Object.fromEntries(fmt.formatToParts(new Date(ms)).map((x) => [x.type, x.value]))
  return { y: +p.year, mo: +p.month, d: +p.day, h: +p.hour % 24, mi: +p.minute, s: +p.second }
}

/** Minutes Berlin is ahead of UTC at that instant (60 in winter, 120 in summer). */
function offsetMin(ms: number): number {
  const b = berlin(ms)
  return Math.round((Date.UTC(b.y, b.mo - 1, b.d, b.h, b.mi, b.s) - Math.floor(ms / 1000) * 1000) / 60_000)
}

/** The instant of a Berlin wall-clock time (day may overflow, Date.UTC handles it). */
function fromBerlin(y: number, mo: number, d: number, h: number): number {
  const guess = Date.UTC(y, mo - 1, d, h)
  const first = guess - offsetMin(guess) * 60_000
  return guess - offsetMin(first) * 60_000 // second pass settles the DST switch
}

/** The next time the Berlin clock shows `hour`:00, strictly after `now`. */
export function nextBerlinHour(now: number, hour: number): number {
  const b = berlin(now)
  const today = fromBerlin(b.y, b.mo, b.d, hour)
  return today > now ? today : fromBerlin(b.y, b.mo, b.d + 1, hour)
}

/** Same rule as studio_render_open(): from > to wraps over midnight, from == to means no window. */
export function renderOpen(now: number, from: number, to: number): boolean {
  const h = berlin(now).h
  if (from === to) return true
  return from > to ? h >= from || h < to : h >= from && h < to
}

export type DayStatus = {
  lim: number
  used: number
  left: number
  canOrder: boolean
  /** Rendering happens right now (team, or inside the night window). */
  rendering: boolean
  /** When ordering opens again (Berlin midnight) once the limit is reached. */
  opensAt: number | null
  /** When the night rendering starts, if it has not yet. */
  startsAt: number | null
  /** When waiting videos should be ready (end of the window). */
  readyBy: number | null
}

export function dayStatus(day: MyDay, now: number): DayStatus {
  const left = Math.max(0, day.lim - day.used)
  const open = day.team || renderOpen(now, day.from, day.to)
  const windowed = !day.team && day.from !== day.to
  return {
    lim: day.lim,
    used: day.used,
    left,
    canOrder: left > 0,
    rendering: open,
    opensAt: left > 0 ? null : nextBerlinHour(now, 0),
    startsAt: open ? null : nextBerlinHour(now, day.from),
    readyBy: windowed ? readyBy(now, day.to) : null,
  }
}

/** End of the render night an order placed now lands in. Less than an hour before the end (05:15) a new order
 *  is not done by 06:00 any more: then it is the end of the next night. */
function readyBy(now: number, to: number): number {
  const end = nextBerlinHour(now, to)
  return end - now < 3_600_000 ? nextBerlinHour(end + 60_000, to) : end
}

/** "3:04:09" / "0:04:09" for a countdown, always with hours so it never reads like a clock time; never negative. */
export function countdown(ms: number): string {
  const t = Math.max(0, Math.ceil(ms / 1000))
  const h = Math.floor(t / 3600)
  const m = Math.floor((t % 3600) / 60)
  const s = t % 60
  const two = (n: number) => String(n).padStart(2, "0")
  return `${h}:${two(m)}:${two(s)}`
}

/** "06:00" in Berlin time (the members are in Germany; the PC clock may be anything). */
export const berlinClock = (ms: number) => new Date(ms).toLocaleTimeString("de-DE", { timeZone: TZ, hour: "2-digit", minute: "2-digit" })
