import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react"
import { MOCK, mockRole, store } from "./store"
import type { MyDay } from "./day"
import { withDefault } from "./schedule"
import { useToast } from "@/components/toast"
import { keepIfSame, keepRows } from "./guard"
import { usePoll } from "./poll"
import { DEFAULT_SCHEDULE, type Customer, type JobFormat, type Orientation, type Role, type Settings, type TeamMember, type VideoJob, type VideoSchedule } from "./types"

/** Who is signed in: a team member (admin, coach, setter) or a paying customer. */
export type Me = { email: string; name: string; role: Role | "kunde" }

type Data = {
  ready: boolean
  error: string
  team: TeamMember[]
  customers: Customer[]
  jobs: VideoJob[]
  settings: Settings
  me: Me | null
  isTeam: boolean
  /** Reloads everything; false when the database could not be reached (the poll then backs off). */
  refresh(): Promise<boolean>
  saveMember(m: TeamMember): Promise<void>
  deleteMember(email: string): Promise<void>
  saveSetting<K extends keyof Settings>(key: K, value: Settings[K]): Promise<void>
  setCustomerStatus(email: string, status: Customer["status"]): Promise<void>
  /** False when the database refused it (limit, queue full); the reason is already shown as a toast. */
  createJob(format: JobFormat, title: string, orientation?: Orientation, topic?: string): Promise<boolean>
  deleteJob(job: VideoJob): Promise<void>
  schedule: VideoSchedule
  saveSchedule(s: Omit<VideoSchedule, "last_run">): Promise<void>
  /** Today's limit, queue and render window (null until loaded or when the call fails). */
  day: MyDay | null
  refreshDay(): Promise<void>
}

const Ctx = createContext<Data | null>(null)
const POLL_MS = 20_000
const JOB_POLL_MS = 4_000

export function DataProvider({ email, children }: { email: string; children: ReactNode }) {
  const toast = useToast()
  const [ready, setReady] = useState(false)
  const [error, setError] = useState("")
  const [team, setTeam] = useState<TeamMember[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [jobs, setJobs] = useState<VideoJob[]>([])
  const [settings, setSettings] = useState<Settings>({})
  const [schedule, setSchedule] = useState<VideoSchedule>(DEFAULT_SCHEDULE)
  const [day, setDay] = useState<MyDay | null>(null)
  const busy = useRef(0)

  const keepDay = (d: MyDay | null) => d && setDay((prev) => (prev ? keepIfSame(prev, d) : d))
  const refreshDay = useCallback(async () => {
    if (!store) return
    // the page still works without it; it just shows no limit
    keepDay(await store.myDay().catch(() => null))
  }, [])

  // Every setter keeps the old value when the poll brought the same content, so a 20-s poll with no change
  // re-renders nothing.
  const refresh = useCallback(async (): Promise<boolean> => {
    if (!store || busy.current > 0) return true
    try {
      // One round of parallel requests (it was team first, then the rest, then the day: three round trips to
      // Stockholm). Row-level security already limits what a customer gets back: their jobs, schedule and own
      // access row; team and settings come back empty for them. Leads and scripts are no longer on the site.
      const customerMock = MOCK && mockAsCustomer()
      const [t, c, j, st, sc, d] = await Promise.all([
        customerMock ? Promise.resolve([] as TeamMember[]) : store.team(),
        store.customers(),
        store.jobs(),
        customerMock ? Promise.resolve({} as Settings) : store.settings(),
        withDefault(store.schedule(), DEFAULT_SCHEDULE),
        store.myDay().catch(() => null),
      ])
      const member = t.some((x) => x.email === email)
      keepDay(d)
      if (busy.current > 0) return true // a write started meanwhile; its result wins
      setTeam((p) => keepIfSame(p, t))
      const cs = MOCK && mockAsCustomer() ? [{ email, name: "Test-Kunde", status: "aktiv" as const, activated_at: null, created_at: "", order_id: "" }] : member ? c : c.filter((x) => x.email === email)
      setCustomers((p) => keepIfSame(p, cs))
      const js = MOCK || member ? j : j.filter((x) => x.owner_email === email)
      setJobs((p) => keepRows(p, js))
      setSettings((p) => keepIfSame(p, member ? st : {}))
      setSchedule((p) => keepIfSame(p, sc))
      setError("")
      return true
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
      return false
    } finally {
      setReady(true)
    }
  }, [email])

  const refreshJobs = useCallback(async (): Promise<boolean> => {
    if (!store || busy.current > 0) return true
    try {
      const j = await store.jobs()
      setJobs((p) => keepRows(p, j))
      return true
    } catch {
      return false // the full refresh reports it; this poll backs off meanwhile
    }
  }, [])

  // Back-off on errors, paused while the tab is hidden, at once on reconnect or when the tab comes back.
  usePoll(refresh, POLL_MS)

  // While a video is waiting or rendering, follow its progress closely.
  const active = jobs.some((j) => j.status === "wartet" || j.status === "laeuft")
  usePoll(refreshJobs, JOB_POLL_MS, active, false)

  /** Runs a write, reports failures in German, and never leaves the UI half-updated. */
  async function write<T>(fn: () => Promise<T>, okText?: string): Promise<T | null> {
    if (!store) return null
    busy.current++
    try {
      const r = await fn()
      if (okText) toast(okText)
      return r
    } catch (e) {
      toast(`Nicht gespeichert: ${e instanceof Error ? e.message : String(e)}`, "error")
      void refresh()
      return null
    } finally {
      busy.current--
    }
  }

  const member = team.find((t) => t.email === email)
  const customer = customers.find((c) => c.email === email && c.status === "aktiv")
  const me: Me | null = member ? { email, name: member.name, role: member.role } : customer ? { email, name: customer.name, role: "kunde" } : null

  const s = store!
  const api: Data = {
    ready,
    error,
    team,
    customers,
    jobs,
    settings,
    me,
    isTeam: Boolean(member),
    refresh,
    async saveMember(m) {
      await write(() => s.saveMember(m), "Team gespeichert")
      await refresh()
    },
    async deleteMember(mail) {
      await write(() => s.deleteMember(mail), "Entfernt")
      await refresh()
    },
    async saveSetting(key, value) {
      setSettings((prev) => ({ ...prev, [key]: value }))
      await write(() => s.saveSetting(key, value), "Gespeichert")
    },
    async setCustomerStatus(mail, status) {
      setCustomers((prev) => prev.map((c) => (c.email === mail ? { ...c, status } : c)))
      await write(() => s.setCustomerStatus(mail, status), status === "aktiv" ? "Zugang aktiv" : "Zugang gesperrt")
    },
    async createJob(format, title, orientation, topic) {
      const job = await write(() => s.createJob(format, title, orientation, topic))
      if (job) setJobs((prev) => [job, ...prev])
      void refreshDay()
      return Boolean(job)
    },
    day,
    refreshDay,
    schedule,
    async saveSchedule(next) {
      setSchedule((prev) => ({ ...prev, ...next }))
      const row = await write(() => s.saveSchedule(next), next.active ? "Autopilot gespeichert" : "Autopilot aus")
      if (row) setSchedule(row)
    },
    async deleteJob(job) {
      setJobs((prev) => prev.filter((j) => j.id !== job.id))
      await write(() => s.deleteJob(job), "Video gelöscht")
      void refreshDay()
    },
  }

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}

/** Dev only: open the mock with #...&kunde or set localStorage "nls-mock-role" = "kunde". */
function mockAsCustomer(): boolean {
  return mockRole() === "kunde"
}

export function useData(): Data {
  const v = useContext(Ctx)
  if (!v) throw new Error("useData outside DataProvider")
  return v
}
