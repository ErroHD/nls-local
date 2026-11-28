import { readFile } from 'node:fs/promises'

const TABLE = 'studio_video_jobs'
const BUCKET = 'studio-videos'

/**
 * Thin PostgREST + Storage client. Error messages carry the HTTP status and Supabase's own message, never headers.
 * With `workerName`, job updates only touch a row this worker holds (status laeuft, worker = workerName): a job that
 * was put back, re-queued by hand or taken over after a restart can never be failed or overwritten by a stale worker.
 */
export function createSupabase({ supabaseUrl, secret, workerName = '' }) {
  const auth = { apikey: secret, Authorization: `Bearer ${secret}` }
  const mine = workerName ? `&status=eq.laeuft&worker=eq.${encodeURIComponent(workerName)}` : ''

  async function call(path, init = {}, timeoutMs = 30_000) {
    // network drops (UND_ERR_SOCKET, timeouts) are retried for idempotent requests only: reads,
    // PATCH updates and upserting storage writes. RPC posts (claiming a job) are never repeated.
    const method = (init.method ?? 'GET').toUpperCase()
    const idempotent = method === 'GET' || method === 'PATCH' || method === 'DELETE' || path.startsWith('/storage/')
    let res
    for (let attempt = 1; ; attempt++) {
      try {
        res = await fetch(`${supabaseUrl}${path}`, {
          ...init,
          headers: { ...auth, ...(init.headers ?? {}) },
          signal: AbortSignal.timeout(timeoutMs),
        })
        break
      } catch (err) {
        if (!idempotent || attempt >= 3) throw new Error(`Supabase nicht erreichbar (${err?.cause?.code ?? err?.name ?? 'Netzwerk'})`)
        await new Promise((r) => setTimeout(r, attempt * 3000))
      }
    }
    const text = await res.text()
    if (!res.ok) {
      let detail = ''
      try {
        const j = JSON.parse(text)
        detail = j.message || j.error || j.msg || ''
      } catch {
        detail = text.slice(0, 120)
      }
      throw new Error(`Supabase ${res.status}${detail ? `: ${String(detail).slice(0, 160)}` : ''}`)
    }
    if (!text) return null
    try {
      return JSON.parse(text)
    } catch {
      return text
    }
  }

  return {
    /** Read check for --dry: proves URL, key and table are right. */
    async probe() {
      const rows = await call(`/rest/v1/${TABLE}?select=id,status&limit=1`)
      return Array.isArray(rows) ? rows.length : 0
    },

    /** Atomically claims the oldest waiting job; null when the queue is empty. */
    async claim(workerName) {
      const row = await call('/rest/v1/rpc/studio_claim_job', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ worker_name: workerName }),
      })
      const job = Array.isArray(row) ? row[0] : row
      // A NULL composite comes back either as null or as an object whose fields are all null.
      return job && job.id ? job : null
    },

    /** Returns false when the row was not changed (not this worker's running job any more). */
    async update(id, patch) {
      const rows = await call(`/rest/v1/${TABLE}?id=eq.${encodeURIComponent(id)}${mine}&select=id`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Prefer: 'return=representation' },
        body: JSON.stringify(patch),
      })
      return Array.isArray(rows) && rows.length > 0
    },

    /**
     * After a crash or a kill the previous process of this worker left its job on "laeuft" with nobody rendering it.
     * Only one process runs under a worker name, so at start every such row is put back into the queue, unharmed.
     */
    async requeueOrphans() {
      if (!workerName) return []
      const rows = await call(`/rest/v1/${TABLE}?status=eq.laeuft&worker=eq.${encodeURIComponent(workerName)}&select=id`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Prefer: 'return=representation' },
        body: JSON.stringify({ status: 'wartet', progress: 0, message: 'Worker neu gestartet', worker: '', started_at: null, finished_at: null, source_ids: [] }),
      })
      return Array.isArray(rows) ? rows.map((r) => r.id) : []
    },

    /** source_ids of previous jobs, newest first, for the variety ranking. */
    async usage(limit = 5000) {
      const rows = await call(`/rest/v1/${TABLE}?select=id,owner_email,format,status,source_ids&order=created_at.desc&limit=${limit}`)
      return Array.isArray(rows) ? rows : []
    },

    // ---- permanent record of handed-out combinations (schema-v13 studio_used_combos, lib/unique.mjs) ----

    /** Claims a combination; throws a "duplicate key" error when anyone has it already. */
    async claimCombo(row) {
      await call('/rest/v1/studio_used_combos', { method: 'POST', headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify(row) })
    },
    /** Frees the claims of a job (failed or put back), except `keep` (its current one). */
    async releaseCombos(jobId, keep = '') {
      const not = keep ? `&combo=neq.${encodeURIComponent(keep)}` : ''
      await call(`/rest/v1/studio_used_combos?job_id=eq.${encodeURIComponent(jobId)}${not}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } })
    },
    /** Per main material: how many other people got it, how often `who` did (all time). */
    async usedMaterial(who) {
      const rows = await call('/rest/v1/rpc/studio_used_material', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ who }) })
      return Array.isArray(rows) ? rows : []
    },
    /** Records combinations from before the table existed; ones already there stay as they are. */
    async seedCombos(rows) {
      for (let i = 0; i < rows.length; i += 500) {
        await call('/rest/v1/studio_used_combos?on_conflict=combo', { method: 'POST', headers: { 'Content-Type': 'application/json', Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify(rows.slice(i, i + 500)) })
      }
    },

    async upload(objectPath, file, contentType = 'video/mp4') {
      const body = await readFile(file)
      const encoded = objectPath.split('/').map(encodeURIComponent).join('/')
      await call(
        `/storage/v1/object/${BUCKET}/${encoded}`,
        { method: 'POST', headers: { 'Content-Type': contentType, 'x-upsert': 'true' }, body },
        10 * 60_000,
      )
      return body.length
    },

    /** Heartbeat for the System page (schema-v15 studio_workers): one row per worker name, upserted. */
    async heartbeat(row) {
      await call('/rest/v1/studio_workers?on_conflict=name', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify(row),
      }, 15_000)
    },

    /** Enqueues today's autopilot videos (the database decides who is due). Returns how many. */
    async enqueueScheduled() {
      const n = await call('/rest/v1/rpc/studio_enqueue_scheduled', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
      return Number(n) || 0
    },

    /** Finished videos older than `days`. */
    async expired(days) {
      const rows = await call('/rest/v1/rpc/studio_expired_videos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ days }) })
      return Array.isArray(rows) ? rows : []
    },

    async removeObjects(paths) {
      if (!paths.length) return
      await call(`/storage/v1/object/${BUCKET}`, { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prefixes: paths }) })
    },

    /** Outbox for Benya messages (claimed atomically). */
    async claimOutbox(workerName) {
      const row = await call('/rest/v1/rpc/studio_claim_outbox', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ worker_name: workerName }) })
      const r = Array.isArray(row) ? row[0] : row
      return r && r.id ? r : null
    },
    async updateOutbox(id, patch) {
      await call(`/rest/v1/studio_outbox?id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify(patch) })
    },
    async getLead(id) {
      return (await call(`/rest/v1/studio_leads?select=*&id=eq.${encodeURIComponent(id)}`))?.[0] ?? null
    },
    async updateLead(id, patch) {
      await call(`/rest/v1/studio_leads?id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify(patch) })
    },
    async getSetting(key) {
      const v = (await call(`/rest/v1/studio_settings?select=value&key=eq.${encodeURIComponent(key)}`))?.[0]?.value
      return typeof v === 'string' ? v : ''
    },

    /** Slideshow text bank (Benya's prompt results pasted in by the team). */
    async slideTexts() {
      const rows = await call('/rest/v1/studio_slide_texts?select=id,kind,slides,caption&order=created_at')
      return Array.isArray(rows) ? rows : []
    },

    async deleteJobs(ids) {
      // 100 UUIDs per request keep the URL far below the gateway's ~8 KB limit.
      for (let i = 0; i < ids.length; i += 100) {
        const chunk = ids.slice(i, i + 100)
        await call(`/rest/v1/${TABLE}?id=in.(${chunk.map(encodeURIComponent).join(',')})`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } })
      }
    },
  }
}
