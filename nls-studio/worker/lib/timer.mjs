/** True when a periodic task last ran at `lastMs` (0 = never) and `everyMs` has passed. */
export function isDue(lastMs, nowMs, everyMs) {
  return !lastMs || nowMs - lastMs >= everyMs
}

/** Calendar day in Berlin as YYYY-MM-DD (the PC clock may be set to anything). */
export function berlinDay(nowMs) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(nowMs))
}
