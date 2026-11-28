// Heartbeat for the team's System view (schema-v15 studio_workers): every ~30 s the worker upserts its name, the
// time, the job it renders and its code version. Runs on its own timer, so a long render keeps beating. Never
// throws and never stops the worker: before v15 is applied it logs once and retries every 10 minutes.

export const BEAT_MS = 30_000
export const MISSING_RETRY_MS = 10 * 60_000

/** PostgREST's answer when the table does not exist yet (404 / PGRST205 / 42P01). */
export function isMissingWorkersTable(err) {
  const m = String(err?.message ?? err)
  return (/studio_workers/i.test(m) && /does not exist|could not find|schema cache/i.test(m)) || /^Supabase 404\b/.test(m)
}

/**
 * @param {{ send: (row: object) => Promise<void>, name: string, version: string, current: () => ({ id?: string } | null), log: (m: string) => void, now?: () => number, everyMs?: number }} o
 * @returns {{ beat: () => Promise<boolean>, start: () => void, stop: () => void }}
 */
export function createHeartbeat({ send, name, version, current, log, now = Date.now, everyMs = BEAT_MS }) {
  let timer = null
  let missingSince = 0
  let lastError = ''

  async function beat() {
    if (missingSince && now() - missingSince < MISSING_RETRY_MS) return false
    const job = current()
    const row = { name, last_seen: new Date(now()).toISOString(), current_job: job?.id && /^[0-9a-f-]{36}$/i.test(job.id) ? job.id : null, version }
    try {
      await send(row)
      if (missingSince || lastError) log('Heartbeat: läuft wieder')
      missingSince = 0
      lastError = ''
      return true
    } catch (err) {
      if (isMissingWorkersTable(err)) {
        if (!missingSince) log('Heartbeat: Tabelle studio_workers fehlt (schema-v15.sql), der Worker rendert ohne weiter')
        missingSince = now()
      } else if (err?.message !== lastError) {
        lastError = err?.message ?? String(err)
        log(`Heartbeat fehlgeschlagen (${lastError}), nächster Versuch in ${everyMs / 1000} s`)
      }
      return false
    }
  }

  return {
    beat,
    start() {
      if (timer) return
      void beat()
      timer = setInterval(() => void beat(), everyMs)
      timer.unref?.()
    },
    stop() {
      clearInterval(timer)
      timer = null
    },
  }
}
