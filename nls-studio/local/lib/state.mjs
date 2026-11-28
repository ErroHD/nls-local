// NLS Local: the job queue and the record of handed-out combinations, in one JSON file under NLS_HOME. Only the local
// server writes it (the worker talks to the server), so there is exactly one writer. Same semantics as the Supabase
// tables studio_video_jobs / studio_used_combos and the RPCs studio_claim_job / studio_used_material.
import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'

export const FORMATS = ['justcut', 'storytelling', 'slideshow', 'viral', 'ki']
/** What the site may read of a job (the columns supabaseStore selects), plus the Claude-in-the-loop state. */
const PUBLIC = ['id', 'owner_email', 'orientation', 'format', 'title', 'status', 'progress', 'message', 'storage_path', 'duration', 'size_bytes', 'created_at', 'started_at', 'finished_at', 'plan']
/** Columns the worker may set (studio_video_jobs). */
const WRITABLE = new Set(['status', 'progress', 'message', 'storage_path', 'duration', 'size_bytes', 'started_at', 'finished_at', 'source_ids', 'worker', 'plan'])

export function emptyState() {
  return { version: 1, jobs: [], combos: {}, beat: null }
}

export function createState(file, { now = () => new Date().toISOString(), saveDelayMs = 50 } = {}) {
  let s = emptyState()
  if (file && existsSync(file)) {
    try {
      s = { ...emptyState(), ...JSON.parse(readFileSync(file, 'utf8')) }
    } catch {
      // a broken file is kept aside, the queue starts empty (videos on disk are untouched)
      renameSync(file, `${file}.kaputt-${Date.now()}`)
    }
  }
  let timer = null
  const flush = () => {
    timer = null
    if (!file) return
    writeFileSync(`${file}.tmp`, JSON.stringify(s))
    renameSync(`${file}.tmp`, file)
  }
  const save = () => {
    if (!timer) timer = setTimeout(flush, saveDelayMs)
  }
  const find = (id) => s.jobs.find((j) => j.id === id) ?? null
  const pub = (j) => Object.fromEntries(PUBLIC.filter((k) => j[k] !== undefined).map((k) => [k, j[k]]))

  return {
    flush() {
      if (timer) clearTimeout(timer)
      flush()
    },
    raw: () => s,
    /** Newest first, like the site's query. */
    jobs: () => [...s.jobs].sort((a, b) => b.created_at.localeCompare(a.created_at)).map(pub),
    job: (id) => {
      const j = find(id)
      return j ? pub(j) : null
    },
    fullJob: find,
    create({ format, title, orientation }, owner) {
      if (!FORMATS.includes(format)) throw new Error('Unbekanntes Format')
      const job = {
        id: randomUUID(),
        owner_email: owner,
        orientation: orientation === 'landscape' ? 'landscape' : 'portrait',
        format,
        title: String(title ?? '').slice(0, 120),
        status: 'wartet',
        progress: 0,
        message: 'Wartet auf den Worker',
        storage_path: '',
        duration: null,
        size_bytes: null,
        created_at: now(),
        started_at: null,
        finished_at: null,
        source_ids: [],
        worker: '',
      }
      s.jobs.push(job)
      save()
      return pub(job)
    },
    remove(id) {
      const j = find(id)
      if (!j) return null
      s.jobs = s.jobs.filter((x) => x !== j)
      // a job that never delivered frees its combination (studio_used_combos keeps only delivered ones forever)
      if (j.status !== 'fertig') for (const [k, r] of Object.entries(s.combos)) if (r.job_id === id) delete s.combos[k]
      save()
      return j
    },
    /** studio_claim_job: the oldest waiting job becomes this worker's. */
    claim(worker) {
      const j = s.jobs.filter((x) => x.status === 'wartet').sort((a, b) => a.created_at.localeCompare(b.created_at))[0]
      if (!j) return null
      Object.assign(j, { status: 'laeuft', worker, started_at: now(), progress: 0, message: 'Übernommen' })
      save()
      return { ...j }
    },
    /** Only the worker that holds a running job may change it (lib/supabase.mjs `mine`). */
    update(id, worker, patch) {
      const j = find(id)
      if (!j || j.status !== 'laeuft' || (worker && j.worker !== worker)) return false
      for (const [k, v] of Object.entries(patch ?? {})) if (WRITABLE.has(k)) j[k] = v
      save()
      return true
    },
    /** Every job left running (crash, restart) goes back into the queue, unharmed. */
    requeue(worker = null) {
      const ids = []
      for (const j of s.jobs) {
        if (j.status !== 'laeuft' || (worker && j.worker !== worker)) continue
        Object.assign(j, { status: 'wartet', progress: 0, message: 'Neu gestartet', worker: '', started_at: null, finished_at: null, source_ids: [] })
        delete j.plan
        ids.push(j.id)
      }
      // like the worker's releaseJob after requeueOrphans: a put-back job never delivered, its combination is free
      for (const [k, r] of Object.entries(s.combos)) if (ids.includes(r.job_id)) delete s.combos[k]
      if (ids.length) save()
      return ids
    },
    usage: () => [...s.jobs].sort((a, b) => b.created_at.localeCompare(a.created_at)).map((j) => ({ id: j.id, owner_email: j.owner_email, format: j.format, status: j.status, source_ids: j.source_ids ?? [] })),
    /** studio_used_combos insert: false when the combination exists (primary key). */
    claimCombo(row) {
      if (!row?.combo) return false
      if (s.combos[row.combo]) return false
      s.combos[row.combo] = { ...row, created_at: now() }
      save()
      return true
    },
    releaseCombos(jobId, keep = '') {
      for (const [k, r] of Object.entries(s.combos)) if (r.job_id === jobId && k !== keep) delete s.combos[k]
      save()
    },
    seedCombos(rows) {
      for (const r of rows ?? []) if (r?.combo && !s.combos[r.combo]) s.combos[r.combo] = { ...r, created_at: now() }
      save()
    },
    /** studio_used_material(who): per main material, how many other people got it and how often `who` did. */
    usedMaterial(who) {
      const by = new Map()
      for (const r of Object.values(s.combos)) {
        const m = by.get(r.main) ?? { others: new Set(), mine: 0 }
        if (r.owner_email === who) m.mine++
        else m.others.add(r.owner_email)
        by.set(r.main, m)
      }
      return [...by].map(([material, m]) => ({ material, others: m.others.size, mine: m.mine }))
    },
    beat(row) {
      s.beat = { ...row, at: now() }
    },
    lastBeat: () => s.beat,
  }
}
