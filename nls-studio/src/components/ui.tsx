import { AnimatePresence, m } from "motion/react"
import { Check, Copy, X } from "lucide-react"
import { Fragment, useEffect, useId, useRef, useState, type ReactNode, type SelectHTMLAttributes, type InputHTMLAttributes, type TextareaHTMLAttributes } from "react"

export function Panel({ title, action, children, className = "" }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`panel p-4 sm:p-6 ${className}`}>
      {(title || action) && (
        <header className="mb-4 flex items-center justify-between gap-3">
          {title ? <h2 className="text-[0.9375rem] font-semibold tracking-[-0.005em] text-ink-000">{title}</h2> : <span />}
          {action}
        </header>
      )}
      {children}
    </section>
  )
}

export function PageHead({ title, sub, action }: { title: string; sub?: string; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4 sm:mb-8">
      <div className="min-w-0">
        <h1 aria-label={title} className="text-[1.75rem] leading-[1.15] font-semibold tracking-[-0.02em] text-balance text-ink-000 sm:text-[2.25rem]">
          {/* each word rises out of its own line mask, 60 ms apart */}
          {title.split(" ").map((w, i, all) => (
            <Fragment key={i}>
              <span aria-hidden className="word-mask">
                <span className="word" style={{ animationDelay: `${i * 60}ms` }}>{w}</span>
              </span>
              {i < all.length - 1 && " "}
            </Fragment>
          ))}
        </h1>
        {sub && <p className="mt-2 max-w-[60ch] text-[0.9375rem] leading-relaxed text-pretty text-ink-300">{sub}</p>}
      </div>
      {action}
    </div>
  )
}

type FieldWrap = { label: string; hint?: string; className?: string }

export function Field({ label, hint, className = "", ...props }: FieldWrap & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId()
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className="field-label">{label}</label>
      <input id={id} className="field" {...props} />
      {hint && <p className="text-micro text-ink-300">{hint}</p>}
    </div>
  )
}

export function Area({ label, hint, className = "", ...props }: FieldWrap & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId()
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className="field-label">{label}</label>
      <textarea id={id} className="field min-h-24 resize-y leading-relaxed" {...props} />
      {hint && <p className="text-micro text-ink-300">{hint}</p>}
    </div>
  )
}

export function Choice({ label, options, className = "", ...props }: FieldWrap & { options: readonly (readonly [string, string])[] } & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId()
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className="field-label">{label}</label>
      <select id={id} className="field" {...props}>
        {options.map(([v, l]) => (
          <option key={v} value={v}>{l}</option>
        ))}
      </select>
    </div>
  )
}

export type Tone = "ok" | "warn" | "alert" | "signal" | "accent" | "muted"
const TONE: Record<Tone, string> = {
  ok: "text-ok-text [--dot:var(--color-ok)]",
  warn: "text-warn-text [--dot:var(--color-warn-text)]",
  alert: "text-alert-text [--dot:var(--color-alert)]",
  signal: "text-ink-300 [--dot:var(--color-ink-300)]",
  accent: "text-accent [--dot:var(--color-accent)]",
  muted: "text-ink-300 [--dot:var(--color-line-300)]",
}

export function Badge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className={`badge ${TONE[tone]}`}>
      <span aria-hidden className="size-1.5 rounded-full bg-(--dot)" />
      {children}
    </span>
  )
}

export function CopyButton({ text, label = "Kopieren", onCopied, primary = false }: { text: string; label?: string; onCopied?: () => void; primary?: boolean }) {
  const [done, setDone] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      const ta = document.createElement("textarea")
      ta.value = text
      document.body.appendChild(ta)
      ta.select()
      document.execCommand("copy")
      ta.remove()
    }
    setDone(true)
    onCopied?.()
    setTimeout(() => setDone(false), 1600)
  }
  return (
    <button type="button" onClick={copy} className={`${primary ? "btn" : "btn-quiet"} press`}>
      {done ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
      {done ? "Kopiert" : label}
    </button>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-(--radius-card) bg-white/[0.025] px-4 py-5 text-sm text-pretty text-ink-300 ring-1 ring-line-100 ring-inset">{children}</p>
}

const EASE_IN = [0.22, 1, 0.36, 1] as const
const EASE_OUT = [0.55, 0, 1, 0.45] as const

/** Right-edge sheet: traps focus, closes on Escape, restores focus, freezes the page. */
export function Sheet({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const restore = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (open) restore.current = document.activeElement as HTMLElement | null
    else restore.current?.focus()
  }, [open])

  // The parent passes a fresh onClose on every render; keep it in a ref so a re-render
  // (e.g. after an autosave) never re-runs the open effect and steals focus.
  const close = useRef(onClose)
  close.current = onClose

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return close.current()
      if (e.key !== "Tab") return
      const f = ref.current?.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])')
      if (!f?.length) return
      const first = f[0]
      const last = f[f.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener("keydown", onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = "hidden"
    requestAnimationFrame(() => ref.current?.querySelector<HTMLElement>("[data-autofocus], button")?.focus())
    return () => {
      document.removeEventListener("keydown", onKey)
      document.body.style.overflow = prev
    }
  }, [open])

  return (
    <AnimatePresence>
      {open && (
        <>
          <m.div
            key="scrim"
            aria-hidden
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.35 } }}
            transition={{ duration: 0.45 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-line-100/70"
          />
          <m.div
            key="sheet"
            ref={ref}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%", transition: { duration: 0.35, ease: EASE_OUT } }}
            transition={{ duration: 0.45, ease: EASE_IN }}
            className="sheet fixed inset-y-0 right-0 z-50 flex h-dvh w-full max-w-xl flex-col bg-glass"
          >
            <header className="flex items-center justify-between gap-3 border-b border-line-200 px-5 py-4">
              <h2 className="truncate text-base">{title}</h2>
              <button type="button" onClick={onClose} className="btn-quiet press size-11 px-0" aria-label="Schließen">
                <X size={18} aria-hidden />
              </button>
            </header>
            <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-5">{children}</div>
            {footer && <footer className="border-t border-line-200 px-5 py-3">{footer}</footer>}
          </m.div>
        </>
      )}
    </AnimatePresence>
  )
}

/** Bottom sheet on a phone, a centred card from sm up. Same contract as Sheet: traps focus, closes on Escape,
 *  restores focus to its trigger, freezes the page behind. In 450 ms, out 350 ms. */
export function BottomSheet({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const restore = useRef<HTMLElement | null>(null)
  const close = useRef(onClose)
  close.current = onClose

  useEffect(() => {
    if (open) restore.current = document.activeElement as HTMLElement | null
    else restore.current?.focus()
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return close.current()
      if (e.key !== "Tab") return
      const f = ref.current?.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])')
      if (!f?.length) return
      const first = f[0]
      const last = f[f.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener("keydown", onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = "hidden"
    requestAnimationFrame(() => ref.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus())
    return () => {
      document.removeEventListener("keydown", onKey)
      document.body.style.overflow = prev
    }
  }, [open])

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
          <m.div
            key="scrim"
            aria-hidden
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.35 } }}
            transition={{ duration: 0.45 }}
            onClick={onClose}
            className="absolute inset-0 bg-ground-deep/60"
          />
          <m.div
            ref={ref}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            // 12 px of travel (was 40): with the fast-out curve the controls are within 1 px of their place after
            // ~200 ms, so a tap right after opening hits the quantity it aimed at (customer test 2026-11-28)
            initial={{ y: 12, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 24, opacity: 0, transition: { duration: 0.35, ease: EASE_OUT } }}
            transition={{ duration: 0.45, ease: EASE_IN }}
            className="sheet relative flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-(--radius-section) pb-[env(safe-area-inset-bottom)] sm:rounded-(--radius-section) sm:pb-0"
          >
            <header className="flex items-center justify-between gap-3 px-5 pt-4 pb-2">
              <h2 className="truncate text-lg">{title}</h2>
              <button type="button" onClick={onClose} className="btn-quiet press size-11 px-0" aria-label="Schließen">
                <X size={18} aria-hidden />
              </button>
            </header>
            <div className="flex-1 overflow-y-auto overscroll-contain px-5 pb-4">{children}</div>
            {footer && <footer className="border-t border-line-200 px-5 py-4">{footer}</footer>}
          </m.div>
        </div>
      )}
    </AnimatePresence>
  )
}

export function fmtDate(iso: string | null, withTime = true): string {
  if (!iso) return "-"
  const d = new Date(iso)
  return d.toLocaleString("de-DE", withTime ? { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" } : { day: "2-digit", month: "2-digit", year: "numeric" })
}

export function daysSince(iso: string | null): number {
  if (!iso) return Infinity
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000)
}
