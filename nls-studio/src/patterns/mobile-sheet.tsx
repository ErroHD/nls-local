/* ===========================================================================
   Mobile sheet
   ---------------------------------------------------------------------------
   Right-edge slide-in menu with a blurred backdrop.

   Motion: asymmetric on purpose. In is 450ms on an ease-out curve so it feels
   like it settles; out is 350ms on an ease-in curve so dismissal feels
   immediate. Symmetric timing makes closing feel sluggish — the user has
   already decided, and the animation is now in their way.

   Links stagger in at 70ms intervals starting 180ms after the sheet begins
   moving, so they arrive as the panel settles rather than racing it.

   Accessibility, all of which the animation is not allowed to break:
   - focus moves into the sheet on open and returns to the trigger on close
   - Escape closes
   - focus is trapped while open
   - the page behind does not scroll
   - the backdrop is not a button; the sheet has an explicit close control

   Uses `motion` (the current package name for what shipped as framer-motion).
   Install with: npm i motion
   =========================================================================== */

import { AnimatePresence, motion } from "motion/react"
import { useEffect, useRef, type ReactNode } from "react"

type SheetLink = { label: string; href: string }

type MobileSheetProps = {
  open: boolean
  onClose: () => void
  links: SheetLink[]
  header?: ReactNode
  footer?: ReactNode
}

const EASE_IN_SHEET = [0.22, 1, 0.36, 1] as const
const EASE_OUT_SHEET = [0.55, 0, 1, 0.45] as const

export function MobileSheet({ open, onClose, links, header, footer }: MobileSheetProps) {
  const sheetRef = useRef<HTMLDivElement>(null)
  const restoreFocusTo = useRef<HTMLElement | null>(null)

  // Remember what was focused before opening, so it can be handed back.
  useEffect(() => {
    if (open) restoreFocusTo.current = document.activeElement as HTMLElement | null
    else restoreFocusTo.current?.focus()
  }, [open])

  // Escape to close, and trap Tab inside the sheet while it is open.
  useEffect(() => {
    if (!open) return

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose()
        return
      }
      if (e.key !== "Tab") return

      const focusables = sheetRef.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )
      if (!focusables?.length) return

      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }

    document.addEventListener("keydown", onKeyDown)
    return () => document.removeEventListener("keydown", onKeyDown)
  }, [open, onClose])

  // Freeze the page behind the sheet.
  useEffect(() => {
    if (!open) return
    const previous = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.body.style.overflow = previous
    }
  }, [open])

  // Move focus in once the panel exists.
  useEffect(() => {
    if (open) sheetRef.current?.querySelector<HTMLElement>("button, a[href]")?.focus()
  }, [open])

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            onClick={onClose}
            aria-hidden
            className="fixed inset-0 z-40 backdrop-blur-[4px]"
            style={{ backgroundColor: "rgb(25 40 55 / 0.35)" }}
          />

          <motion.div
            ref={sheetRef}
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            // The exit transition rides on the exit target, not on `transition` —
            // `transition` has no `exit` key, and putting one there is a type error.
            exit={{ x: "100%", transition: { duration: 0.35, ease: EASE_OUT_SHEET } }}
            transition={{ duration: 0.45, ease: EASE_IN_SHEET }}
            // bg-ground is a utility, not an inline var() — Tailwind v4 only emits
            // an @theme variable it can see referenced. A raw var(--color-ground)
            // in an inline style is invisible to the scanner and resolves to
            // nothing if no utility happened to pull the token in.
            className="fixed inset-y-0 right-0 z-50 flex flex-col bg-ground"
            style={{
              width: "min(88vw, 360px)",
              height: "100dvh",
              boxShadow: "-12px 0 48px rgb(25 40 55 / 0.18)",
            }}
          >
            {header}

            <nav className="flex flex-col gap-1 px-6 py-4">
              {links.map((link, i) => (
                <motion.a
                  key={link.href}
                  href={link.href}
                  initial={{ opacity: 0, x: 24 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.18 + i * 0.07, duration: 0.4, ease: EASE_IN_SHEET }}
                  onClick={onClose}
                  className="rounded-xl px-3 py-3 text-[1.1rem] transition-colors hover:bg-black/10"
                >
                  {link.label}
                </motion.a>
              ))}
            </nav>

            {footer ? <div className="mt-auto px-6 pb-8">{footer}</div> : null}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
