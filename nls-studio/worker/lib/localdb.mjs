// NLS Local: the worker's queue without Supabase. Same interface as lib/supabase.mjs (createSupabase), backed by the
// local server (nls-studio/local/server.mjs, 127.0.0.1 only) for the job rows and by plain files under NLS_HOME for
// everything else: a finished video is copied into NLS_HOME/Videos/<Format>/, never uploaded anywhere.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { copyFile, rename, rm, stat } from 'node:fs/promises'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { clausesIn } from './lineplanner.mjs'

/** Folder per format under NLS_HOME/Videos (what the customer sees in the explorer). */
export const FORMAT_FOLDER = { justcut: 'Just Cut', storytelling: 'Storytelling', ki: 'KI-Story', viral: 'Viral', slideshow: 'Slideshow', edits: 'Edits' }

const pad = (n) => String(n).padStart(2, '0')
/** YYYY-MM-DD of an ISO time on this computer's clock. */
export function localDate(iso) {
  const d = new Date(iso || Date.now())
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** A title that is safe as a file name on Windows, macOS and Linux; the order page's trailing date is dropped. */
export function fileTitle(title, format) {
  const t = String(title ?? '')
    .replace(/\s*\d{1,2}\.\d{1,2}\.\d{4}\s*$/, '')
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[. ]+$/, '')
    .slice(0, 60)
  return t || FORMAT_FOLDER[format] || 'Video'
}

/** Path of a job's file relative to NLS_HOME/Videos: `<Format>/<date>-<title>-<id6>.<ext>` (the still shares the base). */
export function videoRel(job, ext) {
  const folder = FORMAT_FOLDER[job.format] ?? String(job.format || 'Video')
  return `${folder}/${localDate(job.created_at)}-${fileTitle(job.title, job.format)}-${String(job.id).slice(0, 6)}.${ext}`
}

/** settings.json of the local install (written by the server); {} when missing or unreadable. */
export function readSettings(home) {
  try {
    return JSON.parse(readFileSync(path.join(home, 'settings.json'), 'utf8'))
  } catch {
    return {}
  }
}

/** The worker's environment in local mode, in the shape of lib/env.mjs loadEnv() (no Supabase, no .env file). */
export function localEnv(e = process.env) {
  if (!e.NLS_HOME) throw new Error('NLS_LOCAL=1 braucht NLS_HOME (wird von "npm run local" gesetzt)')
  return {
    missing: [],
    supabaseUrl: '',
    secret: '',
    studioUrl: (e.STUDIO_URL || 'http://127.0.0.1:5192').replace(/\/+$/, ''),
    studioDir: e.STUDIO_DIR || '',
    studioRoot: e.STUDIO_ROOT || null,
    serverUrl: (e.NLS_SERVER_URL || 'http://127.0.0.1:5190').replace(/\/+$/, ''),
    home: e.NLS_HOME,
  }
}

export function createLocalDb({ serverUrl, home, workerName = '', log = () => {}, fetchImpl = globalThis.fetch }) {
  const videosDir = path.join(home, 'Videos')
  const jobs = new Map() // claimed jobs (format, title, created_at name their files)
  const files = new Map() // `${id}.${ext}` -> path relative to Videos

  async function call(p, init = {}) {
    let res
    for (let attempt = 1; ; attempt++) {
      try {
        res = await fetchImpl(`${serverUrl}${p}`, { ...init, headers: { 'Content-Type': 'application/json', 'X-NLS': '1', ...(init.headers ?? {}) }, signal: AbortSignal.timeout(30_000) })
        break
      } catch (err) {
        // the server restarts with the worker; reads and updates are safe to repeat, a claim is not
        if (init.method === 'POST' && p.endsWith('/claim')) throw new Error(`Lokaler Server nicht erreichbar (${err?.cause?.code ?? err?.name ?? 'Netzwerk'})`)
        if (attempt >= 5) throw new Error(`Lokaler Server nicht erreichbar (${err?.cause?.code ?? err?.name ?? 'Netzwerk'})`)
        await sleep(attempt * 1000)
      }
    }
    const text = await res.text()
    let body = null
    try {
      body = text ? JSON.parse(text) : null
    } catch {
      body = null
    }
    if (!res.ok) throw new Error(res.status === 409 ? `duplicate key (${body?.error ?? 'combo'})` : `Lokaler Server ${res.status}: ${body?.error ?? text.slice(0, 120)}`)
    return body
  }
  const post = (p, body) => call(p, { method: 'POST', body: JSON.stringify(body ?? {}) })

  async function jobOf(id) {
    if (jobs.has(id)) return jobs.get(id)
    const j = await call(`/api/worker/jobs/${encodeURIComponent(id)}`)
    if (j?.id) jobs.set(id, j)
    return j
  }

  return {
    async probe() {
      await call('/api/worker/ping')
      return 1
    },
    async claim(name) {
      const job = await post('/api/worker/claim', { worker: name || workerName })
      if (job?.id) jobs.set(job.id, job)
      return job?.id ? job : null
    },
    async update(id, patch) {
      const p = { ...patch }
      // the worker names its file `<owner>/<id>.<ext>` (storage layout); here it is the copy in the Videos folder
      if (typeof p.storage_path === 'string' && p.storage_path) {
        const ext = path.extname(p.storage_path).slice(1)
        p.storage_path = files.get(`${id}.${ext}`) ?? videoRel(await jobOf(id), ext)
      }
      const r = await call(`/api/worker/jobs/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ worker: workerName, patch: p }) })
      return Boolean(r?.ok)
    },
    async requeueOrphans() {
      return (await post('/api/worker/requeue', { worker: workerName }))?.ids ?? []
    },
    async usage() {
      return (await call('/api/worker/usage')) ?? []
    },
    async claimCombo(row) {
      await post('/api/worker/combos', row)
    },
    async releaseCombos(jobId, keep = '') {
      await post('/api/worker/combos/release', { job_id: jobId, keep })
    },
    async usedMaterial(who) {
      return (await post('/api/worker/used-material', { who })) ?? []
    },
    async seedCombos(rows) {
      if (rows.length) await post('/api/worker/combos/seed', { rows })
    },
    /** Copies the finished file into NLS_HOME/Videos (atomically: a half-copied video never shows in the list). */
    async upload(objectPath, file) {
      const m = /([^/]+)\.(\w+)$/.exec(objectPath)
      if (!m) throw new Error('Unbekannter Dateiname')
      const [, id, ext] = m
      const rel = videoRel(await jobOf(id), ext)
      const dest = path.join(videosDir, rel)
      mkdirSync(path.dirname(dest), { recursive: true })
      const part = `${dest}.part`
      await copyFile(file, part)
      await rm(dest, { force: true })
      await rename(part, dest)
      files.set(`${id}.${ext}`, rel)
      return (await stat(dest)).size
    },
    async heartbeat(row) {
      await post('/api/worker/heartbeat', row)
    },
    // no autopilot, no 7-day cleanup (the customer's videos are his files), no Benya outbox, no team settings
    enqueueScheduled: async () => 0,
    expired: async () => [],
    removeObjects: async () => undefined,
    deleteJobs: async () => undefined,
    claimOutbox: async () => null,
    updateOutbox: async () => undefined,
    getLead: async () => null,
    updateLead: async () => undefined,
    async getSetting(key) {
      const v = readSettings(home)[key]
      return typeof v === 'string' ? v : ''
    },
    /** The customer's own API key from the local settings (lib/secrets.mjs asks for it). */
    async getSecret(name) {
      const v = name === 'anthropic_api_key' ? readSettings(home).anthropicKey : null
      return typeof v === 'string' && v.trim() ? v.trim() : null
    },
    /** Slideshow text bank: NLS_HOME/slide-texts.json, else the asset pack's; rows { id, kind, slides, caption }. */
    async slideTexts() {
      for (const f of [path.join(home, 'slide-texts.json'), process.env.NLS_ASSETS ? path.join(process.env.NLS_ASSETS, 'slide-texts.json') : '']) {
        if (!f || !existsSync(f)) continue
        try {
          const rows = JSON.parse(readFileSync(f, 'utf8'))
          if (Array.isArray(rows)) return rows.filter((r) => r && r.id && Array.isArray(r.slides))
        } catch (e) {
          log(`Textbank ${path.basename(f)} nicht lesbar (${e.message})`)
        }
      }
      return []
    },
  }
}

// ---------- Claude in the loop (no API key): the plan comes from Claude Code in the customer's session ----------

const r2 = (x) => Math.round(x * 100) / 100

/**
 * The transcript dump of the graphic windows (also what LINE_DUMP writes; docs/FORMATE.md, Just Cut). Per window: what is
 * said before and in it, its words with seconds from the window start, `max_end` (where the next window starts, 0.3 s gap),
 * and `clauses`: the whole clauses that begin at the window (start/end in video seconds, `fits` = said before max_end).
 * A kinetic phrase comes from these (local/skills/plan-video.md). `first_window_start` says when the first graphic can come.
 */
export function lineDump(windows, sentences, { dur = null, variety = null } = {}) {
  const ws = sentences.flatMap((x) => x.words)
  const said = (a, b) => ws.filter((w) => w.s >= a && w.s <= b).map((w) => w.w).join(' ')
  const maxEnd = (i) => (windows[i + 1] ? r2(windows[i + 1].start - 0.3) : dur ? r2(dur - 0.6) : r2(windows[i].end + 1.5))
  return {
    text: ws.map((w) => w.w).join(' '),
    first_window_start: windows[0]?.start ?? null,
    duration: dur,
    // this video's build and what the customer's last videos showed (local/skills/plan-video.md "Abwechslung")
    ...(variety ? { variety } : {}),
    windows: windows.map((w, i) => ({
      i,
      start: w.start,
      end: w.end,
      max_end: maxEnd(i),
      // the structure template's idea for the window (number / negation / steps / call / statement) and its role
      // (open = the graphic of the first 3 s, end, fill = added for the density, plan = the rule planner's)
      ...(w.hint ? { hint: w.hint } : {}),
      ...(w.role ? { role: w.role } : {}),
      before: said(w.start - 4, w.start - 0.01),
      now: said(w.start - 0.3, w.end + 0.5),
      words: ws.filter((v) => v.s >= w.start - 0.3 && v.s <= w.end + 0.5).map((v) => [v.w, r2(v.s - w.start)]),
      clauses: clausesIn(ws, w.start - 0.3, w.start + 1.5).map((c) => ({ ...c, fits: c.end + 0.45 <= maxEnd(i) })),
    })),
    all: ws.map((v) => [v.w, r2(v.s)]),
  }
}

/** The scenes of a plan file, or null while it is missing, half written or not a plan. */
export function readPlan(file) {
  try {
    const j = JSON.parse(readFileSync(file, 'utf8'))
    const scenes = Array.isArray(j) ? j : j?.scenes
    return Array.isArray(scenes) ? scenes : null
  } catch {
    return null
  }
}

/** The caption fixes of a plan file ([[heard, right], ...]), [] when there are none. */
export function readPlanFixes(file) {
  try {
    const j = JSON.parse(readFileSync(file, 'utf8'))
    return Array.isArray(j?.fixes) ? j.fixes.filter((f) => Array.isArray(f) && f.length === 2) : []
  } catch {
    return []
  }
}

/**
 * Writes `<dir>/<job8>.dump.json`, marks the job "Wartet auf Plan" and waits for `<dir>/<job8>.plan.json`
 * (local/skills/plan-video.md tells Claude Code how to write it). Returns its scenes, or null after
 * NLS_PLAN_WAIT_MIN minutes (default 20): the worker then plans by its rules.
 */
export async function waitForPlan({ dir, job, windows, sentences, db, report, log = () => {}, isStopping = () => false, waitMin = Number(process.env.NLS_PLAN_WAIT_MIN) || 20, pollMs = 500, dur = null, progressAt = 68, variety = null }) {
  const short = String(job.id).slice(0, 8)
  mkdirSync(dir, { recursive: true })
  const dumpFile = path.join(dir, `${short}.dump.json`)
  const planFile = path.join(dir, `${short}.plan.json`)
  const ready = readPlan(planFile)
  if (ready) {
    log(`  Plan ${path.basename(planFile)} liegt schon vor (${ready.length} Szenen)`)
    return ready
  }
  // the topic the customer typed on the order page (empty when none): context for the plan, never text by itself
  writeFileSync(dumpFile, JSON.stringify({ job: job.id, format: job.format, title: job.title, topic: String(job.topic ?? ''), plan_file: planFile, anleitung: 'nls-studio/local/skills/plan-video.md', ...lineDump(windows, sentences, { dur, variety }) }, null, 1))
  const t0 = Date.now()
  const until = t0 + waitMin * 60_000
  // how long the plan took goes with the job (the ETA leaves it out of the render time: lib/state.mjs timings)
  const waited = () => Math.round((Date.now() - t0) / 1000)
  log(`  Wartet auf Plan: ${dumpFile} -> ${path.basename(planFile)} (höchstens ${waitMin} min, danach Regel-Planung)`)
  await db.update(job.id, { plan: { state: 'wartet', dump: dumpFile, plan: planFile, since: new Date(t0).toISOString(), until: new Date(until).toISOString() } }).catch(() => undefined)
  report?.set(progressAt, 'Wartet auf Plan von Claude', true)
  while (Date.now() < until && !isStopping()) {
    await sleep(pollMs)
    const scenes = readPlan(planFile)
    if (scenes) {
      log(`  Plan von Claude Code: ${scenes.length} Szenen (nach ${waited()} s)`)
      await db.update(job.id, { plan: { state: 'fertig', dump: dumpFile, plan: planFile, waited_s: waited() } }).catch(() => undefined)
      report?.set(progressAt + 2, 'Motion Graphics', true)
      return scenes
    }
  }
  log('  Kein Plan gekommen: Regel-Planung')
  await db.update(job.id, { plan: { state: 'regeln', dump: dumpFile, plan: planFile, waited_s: waited() } }).catch(() => undefined)
  report?.set(progressAt + 2, 'Motion Graphics', true)
  return null
}
