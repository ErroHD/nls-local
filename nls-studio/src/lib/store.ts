import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js"
import { filesOf } from "../../shared/stills.js"
import { DAILY_LIMIT, DEFAULT_WINDOW, renderOpen, type MyDay } from "./day"
import type { SysJob, WorkerBeat } from "./system"
import { DEFAULT_SCHEDULE, type Customer, type Orientation, type SecretName, type SecretStatus, type JobFormat, type Lead, type Script, type Settings, type TeamMember, type VideoJob, type VideoRequest, type VideoSchedule } from "./types"

/** Everything the app reads or writes. Two implementations: Supabase (production)
 *  and an in-browser mock (dev only, VITE_MOCK=1) for testing without real accounts. */
export interface Store {
  leads(): Promise<Lead[]>
  saveLead(patch: Partial<Lead> & { id?: string }): Promise<Lead>
  deleteLead(id: string): Promise<void>
  scripts(): Promise<Script[]>
  saveScript(patch: Partial<Script> & { id?: string }): Promise<Script>
  insertScripts(rows: Omit<Script, "id">[]): Promise<void>
  slideTextCount(): Promise<number>
  queueBenya(leadId: string, kind?: "benya_neu" | "benya_abgesagt"): Promise<void>
  /** Secrets are write-only: status shows whether one is set and its last 4 characters. */
  secretStatus(): Promise<SecretStatus[]>
  /** Videos the caller may make today (25 for everyone since schema-v13). */
  myQuota(): Promise<{ lim: number; used: number }>
  /** Limit, used today, queue, night render window and team flag (schema-v13 studio_my_day). */
  myDay(): Promise<MyDay>
  setSecret(name: SecretName, value: string): Promise<void>
  saveSlideTexts(rows: { kind: string; slides: string[]; caption: string }[]): Promise<void>
  deleteScript(id: string): Promise<void>
  videos(): Promise<VideoRequest[]>
  saveVideo(patch: Partial<VideoRequest> & { id?: string }): Promise<VideoRequest>
  deleteVideo(id: string): Promise<void>
  team(): Promise<TeamMember[]>
  saveMember(m: TeamMember): Promise<void>
  deleteMember(email: string): Promise<void>
  settings(): Promise<Settings>
  saveSetting<K extends keyof Settings>(key: K, value: Settings[K]): Promise<void>
  customers(): Promise<Customer[]>
  setCustomerStatus(email: string, status: Customer["status"]): Promise<void>
  jobs(): Promise<VideoJob[]>
  /** `topic`: NLS Local only, the title/topic the customer typed (the team stores ignore it). */
  createJob(format: JobFormat, title: string, orientation?: Orientation, topic?: string): Promise<VideoJob>
  deleteJob(job: VideoJob): Promise<void>
  videoUrl(path: string, download: boolean): Promise<string>
  /** Signed view links for many files in one request; a missing file maps to "". */
  videoUrls(paths: string[]): Promise<Record<string, string>>
  schedule(): Promise<VideoSchedule>
  /** Team only (System page): waiting and running jobs plus everything finished in the last 24 h, with the worker
   *  that took them, and the worker heartbeats. `workers` is null before schema-v15 (no studio_workers table). */
  system(): Promise<{ jobs: SysJob[]; workers: WorkerBeat[] | null }>
  saveSchedule(s: Omit<VideoSchedule, "last_run">): Promise<VideoSchedule>
}

// Dev server, or a build made with --mode mock (for `vite preview` measurements). A normal production build never
// loads .env.mock, so VITE_MOCK is unset there.
/** NLS Local (VITE_LOCAL=1, built by `npm run local`): one customer on his own computer, the local server
 *  (local/server.mjs) instead of Supabase. No login, no team, no limits. */
export const LOCAL = import.meta.env.VITE_LOCAL === "1"
export const MOCK = !LOCAL && (import.meta.env.DEV || import.meta.env.MODE === "mock") && import.meta.env.VITE_MOCK === "1"

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
export const supabase: SupabaseClient | null = !MOCK && !LOCAL && url && anon ? createClient(url, anon) : null

function check<T>(r: { data: T | null; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message)
  return r.data as T
}

function supabaseStore(sb: SupabaseClient): Store {
  return {
    async leads() {
      return check(await sb.from("studio_leads").select("*").order("updated_at", { ascending: false }).limit(2000))
    },
    async saveLead({ id, created_at: _c, updated_at: _u, ...rest }) {
      const q = id ? sb.from("studio_leads").update(rest).eq("id", id) : sb.from("studio_leads").insert(rest)
      return check(await q.select().single())
    },
    async deleteLead(id) {
      check(await sb.from("studio_leads").delete().eq("id", id))
    },
    async scripts() {
      return check(await sb.from("studio_scripts").select("id,category,title,body,sort").order("sort"))
    },
    async saveScript({ id, ...rest }) {
      const q = id ? sb.from("studio_scripts").update(rest).eq("id", id) : sb.from("studio_scripts").insert(rest)
      return check(await q.select("id,category,title,body,sort").single())
    },
    async insertScripts(rows) {
      check(await sb.from("studio_scripts").insert(rows))
    },
    async deleteScript(id) {
      check(await sb.from("studio_scripts").delete().eq("id", id))
    },
    async videos() {
      return check(await sb.from("studio_video_requests").select("*").order("created_at", { ascending: false }).limit(500))
    },
    async saveVideo({ id, created_at: _c, updated_at: _u, ...rest }) {
      const q = id ? sb.from("studio_video_requests").update(rest).eq("id", id) : sb.from("studio_video_requests").insert(rest)
      return check(await q.select().single())
    },
    async deleteVideo(id) {
      check(await sb.from("studio_video_requests").delete().eq("id", id))
    },
    async team() {
      return check(await sb.from("studio_team").select("email,name,role").order("created_at"))
    },
    async saveMember(m) {
      check(await sb.from("studio_team").upsert({ ...m, email: m.email.trim().toLowerCase() }))
    },
    async deleteMember(email) {
      check(await sb.from("studio_team").delete().eq("email", email))
    },
    async settings() {
      const rows = check(await sb.from("studio_settings").select("key,value")) as { key: string; value: unknown }[]
      return Object.fromEntries(rows.map((r) => [r.key, r.value])) as Settings
    },
    async saveSetting(key, value) {
      check(await sb.from("studio_settings").upsert({ key, value: value ?? "" }))
    },
    async customers() {
      return check(await sb.from("studio_customers").select("email,name,status,activated_at,created_at,order_id").order("created_at", { ascending: false }))
    },
    async setCustomerStatus(email, status) {
      check(await sb.from("studio_customers").update({ status }).eq("email", email))
    },
    async jobs() {
      return check(await sb.from("studio_video_jobs").select("id,owner_email,orientation,format,title,status,progress,message,storage_path,duration,size_bytes,created_at,started_at,finished_at").order("created_at", { ascending: false }).limit(300))
    },
    async createJob(format, title, orientation = "portrait") {
      return check(await sb.from("studio_video_jobs").insert({ format, title, orientation }).select("id,owner_email,orientation,format,title,status,progress,message,storage_path,duration,size_bytes,created_at,started_at,finished_at").single())
    },
    async queueBenya(leadId, kind = "benya_neu") {
      check(await sb.rpc("studio_queue_benya", { lead: leadId, kind }))
    },
    async myQuota() {
      const r = (check(await sb.rpc("studio_my_quota")) as { lim: number; used: number }[] | null)?.[0]
      return r ?? { lim: 0, used: 0 }
    },
    async myDay() {
      const r = await sb.rpc("studio_my_day")
      if (!r.error) {
        const d = (r.data as { lim: number; used: number; queued: number; from_hour: number; to_hour: number; team: boolean }[] | null)?.[0]
        if (d) return { lim: d.lim, used: d.used, queued: d.queued, from: d.from_hour, to: d.to_hour, team: d.team }
      }
      // before schema-v13: the old quota call, the default window
      const q = await this.myQuota()
      return { lim: q.lim, used: q.used, queued: 0, ...DEFAULT_WINDOW, team: false }
    },
    async secretStatus() {
      return (check(await sb.rpc("studio_secret_status")) as SecretStatus[] | null) ?? []
    },
    async setSecret(name, value) {
      check(await sb.rpc("studio_set_secret", { secret_name: name, secret_value: value }))
    },
    async slideTextCount() {
      const r = await sb.from("studio_slide_texts").select("id", { count: "exact", head: true })
      if (r.error) throw new Error(r.error.message)
      return r.count ?? 0
    },
    async saveSlideTexts(rows) {
      check(await sb.from("studio_slide_texts").insert(rows))
    },
    async deleteJob(job) {
      if (job.storage_path) await sb.storage.from("studio-videos").remove(filesOf(job.storage_path))
      check(await sb.from("studio_video_jobs").delete().eq("id", job.id))
    },
    async schedule() {
      const r = await sb.from("studio_video_schedules").select("active,per_day,formats,run_hour,orientation,last_run").maybeSingle()
      if (r.error) throw new Error(r.error.message)
      return r.data ?? DEFAULT_SCHEDULE
    },
    async saveSchedule(s) {
      return check(await sb.from("studio_video_schedules").upsert(s).select("active,per_day,formats,run_hour,orientation,last_run").single())
    },
    async system() {
      const since = new Date(Date.now() - 86_400_000).toISOString()
      const cols = "id,owner_email,orientation,format,title,status,progress,message,storage_path,duration,size_bytes,created_at,started_at,finished_at,worker"
      const [j, w] = await Promise.all([
        sb.from("studio_video_jobs").select(cols).or(`status.in.(wartet,laeuft),finished_at.gte.${since}`).order("created_at", { ascending: false }).limit(3000),
        sb.from("studio_workers").select("name,last_seen,current_job,version"),
      ])
      // before schema-v15 the heartbeat table is missing: the page falls back to the workers seen in the jobs
      return { jobs: check(j) as SysJob[], workers: w.error ? null : (w.data as WorkerBeat[]) }
    },
    async videoUrls(paths) {
      if (!paths.length) return {}
      const r = await sb.storage.from("studio-videos").createSignedUrls(paths, 3600)
      if (r.error) throw new Error(r.error.message)
      return Object.fromEntries(r.data.map((x) => [x.path ?? "", (!x.error && x.signedUrl) || ""]))
    },
    async videoUrl(path, download) {
      const r = await sb.storage.from("studio-videos").createSignedUrl(path, 3600, download ? { download: true } : undefined)
      if (r.error) throw new Error(r.error.message)
      return r.data.signedUrl
    },
  }
}

/* ---------------------------------------------------------------- mock --- */

const mockUrl = (p: string) => (p.endsWith(".png") ? "/media/frame-24.jpg" : p.endsWith(".jpg") ? "/media/frame-36.jpg" : p.endsWith(".zip") ? "/media/hero.jpg" : "/media/hero.mp4")

type MockDb = { leads: Lead[]; scripts: Script[]; videos: VideoRequest[]; team: TeamMember[]; settings: Settings; customers?: Customer[]; jobs?: VideoJob[]; schedule?: VideoSchedule; slideTexts?: { kind: string; slides: string[]; caption: string }[]; secrets?: { name: SecretName; value: string; updated_at: string }[] }
const MOCK_KEY = "nls-studio-mock"
export const MOCK_EMAIL = "test@nls.local"

/** Dev only: localStorage "nls-mock-role" = "kunde" shows the app as a paying customer sees it. */
export function mockRole(): "kunde" | "team" {
  try {
    return localStorage.getItem("nls-mock-role") === "kunde" ? "kunde" : "team"
  } catch {
    return "team"
  }
}
const berlinDate = (ms: number) => new Date(ms).toLocaleDateString("en-CA", { timeZone: "Europe/Berlin" })
const sameBerlinDay = (iso: string) => berlinDate(Date.parse(iso)) === berlinDate(Date.now())

function mockStore(): Store {
  const load = (): MockDb => {
    try {
      const raw = localStorage.getItem(MOCK_KEY)
      if (raw) return JSON.parse(raw) as MockDb
    } catch {
      /* fall through to a fresh db */
    }
    return { leads: [], scripts: [], videos: [], team: [{ email: MOCK_EMAIL, name: "Test", role: "admin" }], settings: {} }
  }
  let db = load()
  const save = () => {
    try {
      localStorage.setItem(MOCK_KEY, JSON.stringify(db))
    } catch {
      /* private mode: keep it in memory */
    }
  }
  const now = () => new Date().toISOString()
  const uid = () => crypto.randomUUID()
  // Offline (or localStorage "nls-mock-down" = "1"): reads fail like a dropped connection, to try the retry states.
  const down = () => {
    try {
      return !navigator.onLine || localStorage.getItem("nls-mock-down") === "1"
    } catch {
      return !navigator.onLine
    }
  }
  const wait = <T,>(v: T) => new Promise<T>((r, fail) => setTimeout(() => (down() ? fail(new Error("Failed to fetch")) : r(structuredClone(v))), 80))

  return {
    leads: () => wait([...db.leads].sort((a, b) => b.updated_at.localeCompare(a.updated_at))),
    async saveLead({ id, ...rest }) {
      let row = db.leads.find((l) => l.id === id)
      if (row) Object.assign(row, rest, { updated_at: now() })
      else {
        row = {
          id: uid(), owner_email: MOCK_EMAIL, name: "", handle: "", source: "kommentar", account: "", stage: "neu", age: "unbekannt",
          email: "", phone: "", digistore_id: "", notes: "", followups: 0, last_contact: null, call_at: null, call_end: null, call_host: "", call_title: "", booking_ref: "", benya_sent_at: null, benya_error: "",
          created_at: now(), updated_at: now(), ...rest,
        }
        db.leads.push(row)
      }
      save()
      return wait(row)
    },
    async deleteLead(id) {
      db.leads = db.leads.filter((l) => l.id !== id)
      save()
    },
    scripts: () => wait([...db.scripts].sort((a, b) => a.sort - b.sort)),
    async saveScript({ id, ...rest }) {
      let row = db.scripts.find((s) => s.id === id)
      if (row) Object.assign(row, rest)
      else db.scripts.push((row = { id: uid(), category: "opener", title: "", body: "", sort: 0, ...rest }))
      save()
      return wait(row)
    },
    async insertScripts(rows) {
      db.scripts.push(...rows.map((r) => ({ ...r, id: uid() })))
      save()
    },
    async deleteScript(id) {
      db.scripts = db.scripts.filter((s) => s.id !== id)
      save()
    },
    videos: () => wait([...db.videos].sort((a, b) => b.created_at.localeCompare(a.created_at))),
    async saveVideo({ id, ...rest }) {
      let row = db.videos.find((v) => v.id === id)
      if (row) Object.assign(row, rest, { updated_at: now() })
      else {
        row = { id: uid(), requester_email: MOCK_EMAIL, format: "storytelling", topic: "", material: "", account: "", status: "offen", result_url: "", notes: "", created_at: now(), updated_at: now(), ...rest }
        db.videos.push(row)
      }
      save()
      return wait(row)
    },
    async deleteVideo(id) {
      db.videos = db.videos.filter((v) => v.id !== id)
      save()
    },
    team: () => wait(db.team),
    async saveMember(m) {
      const email = m.email.trim().toLowerCase()
      db.team = [...db.team.filter((t) => t.email !== email), { ...m, email }]
      save()
    },
    async deleteMember(email) {
      db.team = db.team.filter((t) => t.email !== email)
      save()
    },
    settings: () => wait(db.settings),
    async saveSetting(key, value) {
      db = { ...db, settings: { ...db.settings, [key]: value } }
      save()
    },
    customers: () => wait(db.customers ?? []),
    async setCustomerStatus(email, status) {
      db.customers = (db.customers ?? []).map((c) => (c.email === email ? { ...c, status } : c))
      save()
    },
    // re-read: another tab (or a test) may have changed the stored jobs
    jobs: () => {
      db = load()
      return wait([...(db.jobs ?? [])].sort((a, b) => b.created_at.localeCompare(a.created_at)))
    },
    async createJob(format, title, orientation = "portrait") {
      const mine = (db.jobs ?? []).filter((j) => j.owner_email === MOCK_EMAIL)
      if (mine.filter((j) => sameBerlinDay(j.created_at) && j.status !== "fehler").length >= DAILY_LIMIT) throw new Error(`Tageslimit erreicht: ${DAILY_LIMIT} Videos pro Tag. Ab 00:00 Uhr kannst du neue bestellen.`)
      if (mine.filter((j) => j.status === "wartet" || j.status === "laeuft").length >= DAILY_LIMIT) throw new Error(`Du hast schon ${DAILY_LIMIT} Videos in der Warteschlange.`)
      const job: VideoJob = { id: uid(), owner_email: MOCK_EMAIL, orientation, format, title, status: "wartet", progress: 0, message: "Wartet auf den Render-PC", storage_path: "", duration: null, size_bytes: null, created_at: now(), finished_at: null }
      db.jobs = [...(db.jobs ?? []), job]
      save()
      // A customer's job waits for the night like on the real render PC.
      if (mockRole() === "kunde" && !renderOpen(Date.now(), DEFAULT_WINDOW.from, DEFAULT_WINDOW.to)) {
        job.message = "Wartet auf die Nacht"
        save()
        return wait(job)
      }
      // Pretend to be the render worker so the screen can be tried out.
      const steps: [number, Partial<VideoJob>][] = [
        [1500, { status: "laeuft", progress: 12, message: "Material wird geladen" }],
        [3500, { progress: 45, message: "Untertitel" }],
        [6000, { progress: 80, message: "Rendern" }],
        [8000, { status: "fertig", progress: 100, message: "", storage_path: `${MOCK_EMAIL}/${job.id}.${format === "slideshow" ? "zip" : "mp4"}`, duration: format === "slideshow" ? null : 41, size_bytes: 38_200_000, finished_at: now() }],
      ]
      for (const [ms, patch] of steps)
        setTimeout(() => {
          const j = db.jobs?.find((x) => x.id === job.id)
          if (j) Object.assign(j, patch)
          save()
        }, ms)
      return wait(job)
    },
    async deleteJob(job) {
      db.jobs = (db.jobs ?? []).filter((j) => j.id !== job.id)
      save()
    },
    async system() {
      db = load()
      // A demo fleet over the jobs in this browser: two server workers and the PC, the PC offline.
      // localStorage "nls-mock-no-workers" = "1" shows the page as it is before schema-v15 (no heartbeats).
      const t = Date.now()
      const names = ["render-pc-w1", "render-pc-w2", "RENDER-PC"]
      const jobs: SysJob[] = (db.jobs ?? []).map((j, i) => ({ ...j, worker: j.status === "wartet" ? "" : j.status === "laeuft" ? names[0] : j.status === "fehler" ? names[2] : names[i % 2] }))
      let off = false
      try {
        off = localStorage.getItem("nls-mock-no-workers") === "1"
      } catch {
        /* private mode */
      }
      const running = jobs.find((j) => j.status === "laeuft")
      const workers = off
        ? null
        : [
            { name: names[0], last_seen: new Date(t - 8_000).toISOString(), current_job: running?.id ?? null, version: "9804381" },
            { name: names[1], last_seen: new Date(t - 21_000).toISOString(), current_job: null, version: "9804381" },
            { name: names[2], last_seen: new Date(t - 3 * 3_600_000).toISOString(), current_job: null, version: "a1cc6e2" },
          ]
      return wait({ jobs, workers })
    },
    videoUrl: async (p) => mockUrl(p),
    // one round trip like the real batch; video stills exist for every other mock job (older videos have none)
    videoUrls: (paths) => wait(Object.fromEntries(paths.map((p) => [p, p.endsWith(".jpg") && p.charCodeAt(p.length - 5) % 2 ? "" : mockUrl(p)]))),
    slideTextCount: async () => (db.slideTexts ?? []).length,
    myQuota: async () => ({ lim: DAILY_LIMIT, used: (db.jobs ?? []).filter((j) => sameBerlinDay(j.created_at) && j.status !== "fehler").length }),
    myDay: async () => {
      const jobs = db.jobs ?? []
      return { lim: DAILY_LIMIT, used: jobs.filter((j) => sameBerlinDay(j.created_at) && j.status !== "fehler").length, queued: jobs.filter((j) => j.status === "wartet" || j.status === "laeuft").length, ...DEFAULT_WINDOW, team: mockRole() !== "kunde" }
    },
    secretStatus: async () => (db.secrets ?? []).map(({ name, value, updated_at }) => ({ name, hint: `…${value.slice(-4)}`, updated_at, updated_by: "mock@nls.local" })),
    async setSecret(name, value) {
      db.secrets = (db.secrets ?? []).filter((s) => s.name !== name)
      if (value.trim()) db.secrets.push({ name, value: value.trim(), updated_at: now() })
      save()
    },
    async queueBenya(leadId) {
      // Mock: pretend the PC sent it two seconds later.
      setTimeout(() => {
        const l = db.leads.find((x) => x.id === leadId)
        if (l) Object.assign(l, { benya_sent_at: now(), benya_error: "" })
        save()
      }, 2000)
    },
    async saveSlideTexts(rows) {
      db.slideTexts = [...(db.slideTexts ?? []), ...rows]
      save()
    },
    schedule: () => wait(db.schedule ?? DEFAULT_SCHEDULE),
    async saveSchedule(s) {
      db.schedule = { ...(db.schedule ?? DEFAULT_SCHEDULE), ...s }
      save()
      return wait(db.schedule)
    },
  }
}

/* --------------------------------------------------------------- local --- */

/** The single local user; the worker writes this owner into every job (local/lib/config.mjs OWNER). */
export const LOCAL_EMAIL = "lokal"

/** JSON call to the local server. The header is the server's CSRF guard (a foreign page cannot set it). */
export async function localCall<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(path, { ...init, headers: { "Content-Type": "application/json", "X-NLS": "1", ...(init?.headers ?? {}) } })
  const body = (await r.json().catch(() => null)) as (T & { error?: string }) | null
  if (!r.ok) throw new Error(body?.error || `Fehler ${r.status}`)
  return body as T
}

/** A finished file in NLS_HOME/Videos, served by the local server. */
export const localFileUrl = (p: string, download = false) => `/files/${p.split("/").map(encodeURIComponent).join("/")}${download ? "?download=1" : ""}`

function localStore(): Store {
  const none = async () => {
    throw new Error("In NLS Local nicht verfügbar")
  }
  return {
    leads: async () => [],
    saveLead: none,
    deleteLead: none,
    scripts: async () => [],
    saveScript: none,
    insertScripts: none,
    deleteScript: none,
    slideTextCount: async () => 0,
    queueBenya: async () => undefined,
    secretStatus: async () => [],
    setSecret: none,
    saveSlideTexts: none,
    videos: async () => [],
    saveVideo: none,
    deleteVideo: none,
    team: async () => [],
    saveMember: none,
    deleteMember: none,
    settings: async () => ({}),
    saveSetting: async () => undefined,
    async customers() {
      const s = await localCall<{ name: string }>("/api/local/settings").catch(() => ({ name: "" }))
      return [{ email: LOCAL_EMAIL, name: s.name || "Ich", status: "aktiv", activated_at: null, created_at: "", order_id: "" }]
    },
    setCustomerStatus: none,
    jobs: () => localCall<VideoJob[]>("/api/local/jobs"),
    createJob: (format, title, orientation = "portrait", topic = "") => localCall<VideoJob>("/api/local/jobs", { method: "POST", body: JSON.stringify({ format, title, orientation, topic }) }),
    async deleteJob(job) {
      await localCall(`/api/local/jobs/${encodeURIComponent(job.id)}`, { method: "DELETE" })
    },
    videoUrl: async (p, download) => localFileUrl(p, download),
    // one round trip; a still that was not made maps to "" (the page then shows the format's poster)
    videoUrls: (paths) => (paths.length ? localCall<Record<string, string>>("/api/local/urls", { method: "POST", body: JSON.stringify({ paths }) }) : Promise.resolve({})),
    schedule: async () => DEFAULT_SCHEDULE,
    saveSchedule: async (s) => ({ ...DEFAULT_SCHEDULE, ...s }),
    system: async () => ({ jobs: [], workers: null }),
    myQuota: async () => ({ lim: 999, used: 0 }),
    // no daily limit and no night window: everything renders now
    myDay: async () => ({ lim: 999, used: 0, queued: 0, from: 0, to: 0, team: true }),
  }
}

export const store: Store | null = LOCAL ? localStore() : MOCK ? mockStore() : supabase ? supabaseStore(supabase) : null

/** Access token for our own /api functions. */
export async function accessToken(): Promise<string> {
  if (LOCAL) return "lokal"
  if (MOCK || !supabase) return "mock"
  const { data } = await supabase.auth.getSession()
  return data.session?.access_token ?? ""
}

export type { Session }
