import { useEffect, useState } from "react"
import { dayStatus, type DayStatus, type MyDay } from "./day"

/** The clock, re-read every `ms` (only the component that asks re-renders). */
export function useTick(ms = 1000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(t)
  }, [ms])
  return now
}

/** dayStatus() for the signed-in person, refreshed every 30 s (limit, render window, countdown targets). */
export function useDayStatus(day: MyDay | null): DayStatus | null {
  const now = useTick(30_000)
  return day ? dayStatus(day, now) : null
}
