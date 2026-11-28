import { lazy, Suspense, useEffect, useState, type ComponentType } from "react"
import { LazyMotion, MotionConfig, m, useReducedMotion } from "motion/react"
import { Activity, CirclePlus, Clapperboard, FolderUp, Images, LayoutGrid, LogOut, Settings2 } from "lucide-react"
import { AuthProvider, useAuth } from "@/lib/auth"
import { DataProvider, useData } from "@/lib/data"
import { LOCAL, MOCK, store } from "@/lib/store"
import { loginLabel } from "../shared/teamLogin.js"
import type { Role } from "@/lib/types"
import { ToastProvider } from "@/components/toast"
import { OfflinePill, PageBoundary, RetryCard, useOnline } from "@/components/stable"
import { Order } from "@/features/Order"

// The animation engine arrives after first paint (see lib/motion-features.ts).
const motionFeatures = () => import("@/lib/motion-features").then((r) => r.default)
const Login = lazy(() => import("@/features/Login").then((r) => ({ default: r.Login })))
const Videos = lazy(() => import("@/features/Videos").then((r) => ({ default: r.Videos })))

// Pages people open less often load on first visit, so the app shell starts faster.
const Slides = lazy(() => import("@/features/Slides").then((m) => ({ default: m.Slides })))
const SettingsPage = lazy(() => import("@/features/Settings").then((m) => ({ default: m.SettingsPage })))
const CockpitPage = lazy(() => import("@/features/cockpit/CockpitPage").then((m) => ({ default: m.CockpitPage })))
const SystemPage = lazy(() => import("@/features/System").then((m) => ({ default: m.SystemPage })))
// NLS Local only: the customer's own footage and the local settings (keys, folders, plan mode, check)
const LocalMaterial = lazy(() => import("@/features/LocalMaterial").then((m) => ({ default: m.LocalMaterial })))
const LocalSettings = lazy(() => import("@/features/LocalSettings").then((m) => ({ default: m.LocalSettings })))

// Leads and Skripte were removed (owner 2026-11-21): the site is the video studio.
type Route = "heute" | "slideshows" | "videos" | "cockpit" | "system" | "einstellungen" | "material" | "lokal"
// team: only coaches/admins/setters see it. Members (paying customers) get the video studio only: Heute and Videos.
// Their slideshows are ordered on Videos and land in their folder there; the Slideshows page is the team's
// text workshop (AI prompt, text bank), Gruppen and Einstellungen hold team data and keys (owner 2026-11-21).
// System (render machines, queue, capacity) is for admins and coaches only (owner 2026-11-23).
const ALL_NAV: { id: Route; label: string; icon: ComponentType<{ size?: number; "aria-hidden"?: boolean }>; team?: true; roles?: readonly Role[]; local?: true }[] = [
  // "heute" stays the id so old links keep working; it is the order page now (owner 2026-11-23: log in, order, done)
  { id: "heute", label: "Bestellen", icon: CirclePlus },
  { id: "videos", label: "Videos", icon: Clapperboard },
  { id: "slideshows", label: "Slideshows", icon: Images, team: true },
  { id: "cockpit", label: "Gruppen", icon: LayoutGrid, team: true },
  { id: "system", label: "System", icon: Activity, team: true, roles: ["admin", "coach"] },
  { id: "einstellungen", label: "Einstellungen", icon: Settings2, team: true },
  { id: "material", label: "Material", icon: FolderUp, local: true },
  { id: "lokal", label: "Einstellungen", icon: Settings2, local: true },
]

/** Labels in the phone tab bar, where five items share 351px. */
const SHORT: Partial<Record<Route, string>> = { slideshows: "Slides", einstellungen: "Mehr", lokal: "Mehr" }

function useRoute(): Route {
  const read = (): Route => {
    const h = window.location.hash.replace(/^#\/?/, "").split("?")[0] as Route
    return ALL_NAV.some((n) => n.id === h) ? h : "heute"
  }
  const [route, setRoute] = useState<Route>(read)
  useEffect(() => {
    const on = () => {
      setRoute(read())
      window.scrollTo(0, 0)
    }
    window.addEventListener("hashchange", on)
    return () => window.removeEventListener("hashchange", on)
  }, [])
  return route
}

function Shell({ email }: { email: string }) {
  const asked = useRoute()
  const { me, ready, error, isTeam, refresh } = useData()
  const { signOut } = useAuth()
  const reduce = useReducedMotion()
  const online = useOnline()
  // the sliding nav pill only animates after the first paint, so it does not slide in on page load
  const [slide, setSlide] = useState(false)
  useEffect(() => {
    const id = requestAnimationFrame(() => setSlide(true))
    return () => cancelAnimationFrame(id)
  }, [])

  if (ready && !error && !me)
    return (
      <Centered>
        <p className="max-w-md text-ink-100">Für {loginLabel(email)} ist kein Zugang aktiv. Wenn du gekauft hast, nimm „Code einlösen“ mit der Kauf-E-Mail.</p>
        <button type="button" className="btn-quiet press" onClick={() => void signOut()}>Abmelden</button>
      </Centered>
    )

  // NLS Local: order, videos, material, settings; no team pages
  const NAV = LOCAL ? ALL_NAV.filter((n) => !n.team) : ALL_NAV.filter((n) => !n.local && (isTeam || !n.team) && (!n.roles || (me && me.role !== "kunde" && n.roles.includes(me.role))))
  const route: Route = NAV.some((n) => n.id === asked) ? asked : "heute"
  const Page = { heute: Order, slideshows: Slides, videos: Videos, cockpit: CockpitPage, system: SystemPage, einstellungen: SettingsPage, material: LocalMaterial, lokal: LocalSettings }[route]

  const active = Math.max(0, NAV.findIndex((n) => n.id === route))

  return (
    <div className="min-h-svh lg:grid lg:grid-cols-[16.5rem_1fr]">
      <OfflinePill />
      <aside className="panel sticky top-3 m-3 mr-0 hidden h-[calc(100svh-1.5rem)] flex-col px-3 py-5 lg:flex">
        <a href="#heute" className="mb-7 flex items-center gap-3 rounded-xl px-2.5 py-1">
          <Mark />
          <span className="font-display text-[1.0625rem] font-semibold tracking-tight text-ink-000">NLS Studio</span>
        </a>
        <nav aria-label="Hauptnavigation" className="relative flex flex-col gap-1">
          <span aria-hidden className={`nav-pill ${slide ? "nav-slider" : ""}`} style={{ height: "2.75rem", bottom: "auto", transform: `translateY(calc(${active} * 3rem))` }} />
          {NAV.map((n) => (
            <a key={n.id} href={`#${n.id}`} aria-current={route === n.id ? "page" : undefined} className="navlink">
              <n.icon size={18} aria-hidden />
              <span className="relative">{n.label}</span>
            </a>
          ))}
        </nav>
        <div className="mt-auto flex items-center gap-3 rounded-2xl bg-white/[0.035] p-2.5 ring-1 ring-line-100 ring-inset">
          <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-wash font-semibold text-accent">
            {(me?.name || loginLabel(email)).slice(0, 1).toUpperCase()}
          </span>
          <p className="min-w-0 flex-1 truncate text-sm text-ink-100" title={loginLabel(email)}>{me?.name || loginLabel(email)}</p>
          {!LOCAL && (
            <button type="button" onClick={() => void signOut()} className="btn-quiet press size-9 min-h-9 shrink-0 px-0" aria-label="Abmelden">
              <LogOut size={16} aria-hidden />
            </button>
          )}
        </div>
      </aside>

      <div className="min-w-0 pb-28 lg:pb-10">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line-100 bg-ground/92 px-4 py-2.5 lg:hidden">
          <a href="#heute" className="flex items-center gap-2.5">
            <Mark />
            <span className="font-display font-semibold tracking-tight text-ink-000">NLS Studio</span>
          </a>
          {!LOCAL && (
            <button type="button" onClick={() => void signOut()} className="btn-quiet press size-11 px-0" aria-label="Abmelden">
              <LogOut size={18} aria-hidden />
            </button>
          )}
        </header>
        <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
          {MOCK && <p className="mb-4 rounded-(--radius-card) border border-warn-text/50 px-3 py-2 text-sm text-warn-text">Testmodus: Daten liegen nur in diesem Browser.</p>}
          {/* offline says the Offline pill already; the polls retry by themselves when the connection is back */}
          {error && online && <RetryCard className="mb-4" text="Keine Verbindung" detail={error} onRetry={() => void refresh()} />}
          {ready ? (
            // No exit animation: the new page is there on the tap, it only fades in.
            <m.div
              key={route}
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: reduce ? 0.2 : 0.35, ease: [0.22, 1, 0.36, 1] }}
            >
              <PageBoundary name={route}>
                <Suspense fallback={<PageSkeleton />}>
                  <Page />
                </Suspense>
              </PageBoundary>
            </m.div>
          ) : (
            <PageSkeleton />
          )}
        </main>
      </div>

      <nav aria-label="Hauptnavigation" style={{ gridTemplateColumns: `repeat(${NAV.length}, minmax(0, 1fr))` }} className="dock fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-30 grid gap-0.5 rounded-(--radius-pill) p-1 lg:hidden">
        <span aria-hidden className={`nav-pill rounded-(--radius-pill) ${slide ? "nav-slider" : ""}`} style={{ inset: "0.25rem auto 0.25rem 0.25rem", width: `calc((100% - 0.5rem - ${NAV.length - 1} * 0.125rem) / ${NAV.length})`, transform: `translateX(calc(${active} * (100% + 0.125rem)))` }} />
        {NAV.map((n) => (
          <a key={n.id} href={`#${n.id}`} aria-current={route === n.id ? "page" : undefined} className="tablink">
            <n.icon size={20} aria-hidden />
            <span className="relative max-w-full truncate text-[0.6875rem]">{SHORT[n.id] ?? n.label}</span>
          </a>
        ))}
      </nav>
    </div>
  )
}

/** The brand mark: a lit tile in the one accent, dark ink on it (white on this blue fails contrast). */
function Mark() {
  return (
    <span aria-hidden className="brand-mark">
      N
    </span>
  )
}

/** Loading state shaped like the page it replaces, so nothing jumps when data arrives. */
function PageSkeleton() {
  return (
    <div aria-hidden className="flex animate-pulse flex-col gap-4 motion-reduce:animate-none">
      <span className="h-8 w-48 rounded-(--radius-media) bg-glass" />
      <span className="h-4 w-80 max-w-full rounded-(--radius-media) bg-glass/70" />
      <div className="mt-2 grid gap-4 lg:grid-cols-2">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="h-40 rounded-(--radius-section) bg-glass" />
        ))}
      </div>
    </div>
  )
}

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-svh flex-col items-center justify-center gap-4 px-6 text-center">{children}</div>
}

function Gate() {
  const auth = useAuth()
  if (!store)
    return (
      <Centered>
        <p className="max-w-md text-ink-100">Die App ist nicht mit der Datenbank verbunden (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY fehlen beim Build).</p>
      </Centered>
    )
  if (auth.status === "loading") return <Centered><p className="text-ink-300">Lädt…</p></Centered>
  if (auth.status === "out")
    return (
      <Suspense fallback={null}>
        <Login />
      </Suspense>
    )
  return (
    <DataProvider email={auth.email}>
      <Shell email={auth.email} />
    </DataProvider>
  )
}

/** Desktop only: a soft light follows the pointer across the panel under it. One listener for the whole app;
 *  it writes two custom properties on that one panel, nothing re-renders. */
function useSpotlight() {
  useEffect(() => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return
    let raf = 0
    let ev: PointerEvent | null = null
    const paint = () => {
      raf = 0
      const el = (ev?.target as Element | null)?.closest?.<HTMLElement>(".panel")
      if (!el || !ev) return
      const r = el.getBoundingClientRect()
      el.style.setProperty("--mx", `${ev.clientX - r.left}px`)
      el.style.setProperty("--my", `${ev.clientY - r.top}px`)
    }
    const on = (e: PointerEvent) => {
      ev = e
      if (!raf) raf = requestAnimationFrame(paint)
    }
    document.addEventListener("pointermove", on, { passive: true })
    return () => {
      document.removeEventListener("pointermove", on)
      cancelAnimationFrame(raf)
    }
  }, [])
}

/** Ambient light behind everything: three soft fields in the accent drifting slowly, plus a fixed grain.
 *  Gradients only, no filter; transform-only drift, still for reduced motion. */
function Backdrop() {
  return (
    <div aria-hidden className="aurora">
      <span />
      <span />
      <span />
    </div>
  )
}

export default function App() {
  useSpotlight()
  return (
    <LazyMotion features={motionFeatures} strict>
    <MotionConfig reducedMotion="user">
      <Backdrop />
      <ToastProvider>
        <AuthProvider>
          <Gate />
        </AuthProvider>
      </ToastProvider>
    </MotionConfig>
    </LazyMotion>
  )
}
