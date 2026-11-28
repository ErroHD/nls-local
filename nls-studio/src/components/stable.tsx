import { Component, useSyncExternalStore, type ErrorInfo, type ReactNode } from "react"
import { AnimatePresence, m } from "motion/react"
import { RotateCcw, WifiOff } from "lucide-react"

/** Swaps its content with a cross-fade (opacity only, in 350 ms, out 250 ms): status words, icons, ring centres.
 *  Both states share one grid cell, so nothing jumps while they overlap. */
export function Fade({ k, children, className = "" }: { k: string | number; children: ReactNode; className?: string }) {
  return (
    <span className={`grid [&>*]:[grid-area:1/1] ${className}`}>
      <AnimatePresence initial={false}>
        <m.span key={k} className="grid place-items-center" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { duration: 0.35 } }} exit={{ opacity: 0, transition: { duration: 0.25 } }}>
          {children}
        </m.span>
      </AnimatePresence>
    </span>
  )
}

const subscribe = (fn: () => void) => {
  window.addEventListener("online", fn)
  window.addEventListener("offline", fn)
  return () => {
    window.removeEventListener("online", fn)
    window.removeEventListener("offline", fn)
  }
}
export const useOnline = () => useSyncExternalStore(subscribe, () => navigator.onLine, () => true)

/** One small pill at the top while the browser is offline. Polls pause on their own and resume when it is back. */
export function OfflinePill() {
  const online = useOnline()
  return (
    <AnimatePresence>
      {!online && (
        <m.p
          role="status"
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0, transition: { duration: 0.35 } }}
          exit={{ opacity: 0, transition: { duration: 0.25 } }}
          className="badge fixed top-[calc(0.5rem+env(safe-area-inset-top))] left-1/2 z-[70] -translate-x-1/2 bg-ground-card py-1 text-warn-text shadow-(--shadow-lg)"
        >
          <WifiOff size={13} aria-hidden /> Offline
        </m.p>
      )}
    </AnimatePresence>
  )
}

/** A lazy page that could not be fetched (deploy in between, connection gone). Only a reload helps then. */
const isChunkError = (e: unknown) => /dynamically imported module|Importing a module script failed|ChunkLoadError|Loading chunk/i.test(String((e as Error)?.message ?? e))

/** Per page: a crash or a failed download shows a compact retry instead of a blank app. */
export class PageBoundary extends Component<{ children: ReactNode; name: string }, { error: unknown }> {
  state = { error: null as unknown }
  static getDerivedStateFromError(error: unknown) {
    return { error }
  }
  componentDidCatch(error: unknown, info: ErrorInfo) {
    // kept for the browser console of whoever debugs it; no user data in here
    console.error(`Seite ${this.props.name}:`, error, info.componentStack)
  }
  componentDidUpdate(prev: { name: string }) {
    if (prev.name !== this.props.name && this.state.error) this.setState({ error: null })
  }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <RetryCard
        text={isChunkError(this.state.error) ? "Seite nicht geladen" : "Hier ist etwas schiefgegangen"}
        onRetry={() => (isChunkError(this.state.error) ? window.location.reload() : this.setState({ error: null }))}
      />
    )
  }
}

/** The one compact failure state: a line and a retry button. */
export function RetryCard({ text, detail, onRetry, className = "" }: { text: string; detail?: string; onRetry: () => void; className?: string }) {
  return (
    <div role="alert" className={`flex items-center gap-3 rounded-(--radius-card) bg-white/[0.035] px-4 py-3 ring-1 ring-alert/40 ring-inset ${className}`}>
      <p className="min-w-0 flex-1 text-sm text-ink-100">
        {text}
        {detail && <span className="block truncate text-micro text-ink-300" title={detail}>{detail}</span>}
      </p>
      <button type="button" className="btn-quiet press shrink-0" onClick={onRetry}>
        <RotateCcw size={15} aria-hidden /> Nochmal
      </button>
    </div>
  )
}
