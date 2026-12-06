// NLS Local: the job queue and the record of handed-out combinations, in one JSON file under NLS_HOME. Only the local
// server writes it (the worker talks to the server), so there is exactly one writer. Same semantics as the Supabase
// tables studio_video_jobs / studio_used_combos and the RPCs studio_claim_job / studio_used_material.
import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'

export const FORMATS = ['justcut', 'storytelling', 'slideshow', 'viral', 'ki', 'edits']
/** What the site may read of a job (the columns supabaseStore selects), plus the Claude-in-the-loop state. */
const PUBLIC = ['id', 'owner_email', 'orientation', 'format', 'title', 'topic', 'status', 'progress', 'message', 'storage_path', 'duration', 'size_bytes', 'created_at', 'started_at', 'finished_at', 'plan']
/** Columns the worker may set (studio_video_jobs). */
const WRITABLE = new Set(['status', 'progress', 'message', 'storage_path', 'duration', 'size_bytes', 'started_at', 'finished_at', 'source_ids', 'worker', 'plan'])

export function emptyState() {
  return { version: 1, jobs: [], combos: {}, beat: null, timings: {} }
}

/** The ETA's kind of a job: format and orientation (slideshows exist only upright). */
export const kindOf = (j) => `${j.format}:${j.format === 'slideshow' ? 'portrait' : j.orientation === 'landscape' ? 'landscape' : 'portrait'}`
/** Finished runs kept per kind; the ETA takes their median. */
export const TIMING_RUNS = 9

const median = (xs) => {
  const a = [...xs].sort((p, q) => p - q)
  return a.length ? (a.length % 2 ? a[(a.length - 1) >> 1] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2) : null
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

  /** A finished job's time goes into the record of its kind (seconds; the wait for a plan apart). */
  function recordTiming(j) {
    const t0 = Date.parse(j.started_at ?? '')
    const t1 = Date.parse(j.finished_at ?? '') || Date.parse(now())
    if (!(t1 > t0)) return
    const plan = Math.max(0, Number(j.plan?.waited_s) || 0)
    const work = (t1 - t0) / 1000 - plan
    // a run of a few seconds is a failure or a test, one of hours a sleeping computer: neither says how long a video takes
    if (!(work >= 2 && work <= 3 * 3600)) return
    s.timings ??= {}
    const k = kindOf(j)
    s.timings[k] = [...(s.timings[k] ?? []), { s: Math.round(work), plan: Math.round(plan), at: new Date(t1).toISOString() }].slice(-TIMING_RUNS)
  }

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
    create({ format, title, orientation, topic }, owner) {
      if (!FORMATS.includes(format)) throw new Error('Unbekanntes Format')
      const job = {
        id: randomUUID(),
        owner_email: owner,
        // slideshow, viral and KI-Story exist only upright (the order page shows no choice for them)
        orientation: orientation === 'landscape' && ['justcut', 'storytelling'].includes(format) ? 'landscape' : 'portrait',
        format,
        title: String(title ?? '').slice(0, 120),
        // what the customer typed as title/topic on the order page: context for the plan (worker: job.topic)
        topic: String(topic ?? '').replace(/\s+/g, ' ').trim().slice(0, 120),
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
    /**
     * studio_claim_job: the oldest waiting job becomes this worker's. `hold(job)` keeps a job waiting (a Beat-Edit
     * while its material is still loading); the next one in line goes first.
     */
    claim(worker, { hold = () => false } = {}) {
      const j = s.jobs.filter((x) => x.status === 'wartet' && !hold(x)).sort((a, b) => a.created_at.localeCompare(b.created_at))[0]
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
      if (patch?.status === 'fertig') recordTiming(j)
      save()
      return true
    },
    /**
     * Measured minutes per kind on this computer: the median of the last runs (render time without the wait for a plan
     * from Claude Code, which is counted apart), { [kind]: { minutes, n, planMinutes } }. The site's ETA uses it.
     */
    timings() {
      const out = {}
      for (const [k, runs] of Object.entries(s.timings ?? {})) {
        if (!runs?.length) continue
        const plans = runs.map((r) => r.plan).filter((x) => x > 0)
        out[k] = { minutes: Math.round((median(runs.map((r) => r.s)) / 60) * 100) / 100, n: runs.length, ...(plans.length ? { planMinutes: Math.round((median(plans) / 60) * 100) / 100 } : {}) }
      }
      return out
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
