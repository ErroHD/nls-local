import { createContext, useCallback, useContext, useState, type ReactNode } from "react"

type Toast = { id: number; text: string; kind: "ok" | "error" }
type Push = (text: string, kind?: Toast["kind"]) => void

const Ctx = createContext<Push>(() => {})
let next = 1

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([])
  const push = useCallback<Push>((text, kind = "ok") => {
    const id = next++
    setItems((prev) => [...prev.slice(-2), { id, text, kind }])
    setTimeout(() => setItems((prev) => prev.filter((t) => t.id !== id)), kind === "error" ? 6000 : 2400)
  }, [])

  return (
    <Ctx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-[60] lg:bottom-4 flex flex-col items-center gap-2 px-4">
        {items.map((t) => (
          <div
            key={t.id}
            role={t.kind === "error" ? "alert" : "status"}
            className={`toast-in panel px-4 py-2.5 text-sm ${t.kind === "error" ? "text-alert-text" : "text-ink-100"}`}
          >
            {t.text}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  )
}

export const useToast = () => useContext(Ctx)
