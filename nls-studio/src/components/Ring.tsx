import { useEffect, useId, useRef, useState, type ReactNode } from "react"

// Progress ring that moves by transform only: the arc is two half-circles, each rotating inside its own half-window
// (SVG clipPath). Filling the ring is rotating them, so it animates on the compositor-friendly property the motion
// rules allow (never stroke-dashoffset, width or the like). First paint: entrance, 1000 ms from empty; after that
// each change glides in 350 ms, the two halves one after the other so the arc never shows a gap.
// Reduced motion: the global catch in tokens.css makes the transitions instant.

export type RingTone = "accent" | "ok" | "warn" | "alert" | "muted"
const STROKE: Record<RingTone, string> = {
  accent: "stroke-accent",
  ok: "stroke-ok",
  warn: "stroke-warn-text",
  alert: "stroke-alert",
  muted: "stroke-line-300",
}

const ENTRANCE = 1000
const STATE = 350

/** The shown fraction: 0 on the first frame, then the real one, so the ring animates to it. */
export function useArrive(target: number): { shown: number; ms: number } {
  const [shown, setShown] = useState(0)
  const [settled, setSettled] = useState(false)
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(target))
    return () => cancelAnimationFrame(id)
  }, [target])
  useEffect(() => {
    const t = setTimeout(() => setSettled(true), ENTRANCE)
    return () => clearTimeout(t)
  }, [])
  return { shown, ms: settled ? STATE : ENTRANCE }
}

export function Ring({ value, max = 100, size = 56, stroke = 5, tone = "accent", live = false, label, children, className = "" }: { value: number; max?: number; size?: number; stroke?: number; tone?: RingTone; live?: boolean; label: string; children?: ReactNode; className?: string }) {
  const id = useId().replace(/:/g, "")
  const target = Math.max(0, Math.min(1, max > 0 ? value / max : 0))
  const { shown, ms } = useArrive(target)
  const c = size / 2
  const r = (size - stroke) / 2
  const a1 = Math.min(shown, 0.5) * 360 // right half: 12 o'clock to 6
  const a2 = Math.max(0, shown - 0.5) * 360 // left half: 6 o'clock back to 12

  // sequence the halves: filling runs right then left, emptying left then right
  const prev = useRef({ a1: 0, a2: 0 })
  const d1 = Math.abs(a1 - prev.current.a1)
  const d2 = Math.abs(a2 - prev.current.a2)
  const sum = d1 + d2 || 1
  const t1 = (ms * d1) / sum
  const t2 = (ms * d2) / sum
  const filling = a1 + a2 >= prev.current.a1 + prev.current.a2
  useEffect(() => {
    prev.current = { a1, a2 }
  })
  const spin = (deg: number, dur: number, delay: number) => ({
    transformOrigin: `${c}px ${c}px`,
    transform: `rotate(${deg}deg)`,
    transition: `transform ${Math.round(dur)}ms cubic-bezier(0.22, 1, 0.36, 1) ${Math.round(delay)}ms`,
  })
  const left = `M ${c} ${c - r} A ${r} ${r} 0 0 0 ${c} ${c + r}`
  const right = `M ${c} ${c + r} A ${r} ${r} 0 0 0 ${c} ${c - r}`

  return (
    <span role="img" aria-label={label} className={`relative inline-grid shrink-0 place-items-center ${className}`} style={{ width: size, height: size }}>
      <svg aria-hidden width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="absolute inset-0">
        <defs>
          <clipPath id={`${id}r`}>
            <rect x={c} y={0} width={c} height={size} />
          </clipPath>
          <clipPath id={`${id}l`}>
            <rect x={0} y={0} width={c} height={size} />
          </clipPath>
        </defs>
        <circle cx={c} cy={c} r={r} fill="none" strokeWidth={stroke} className="stroke-line-100" />
        <g clipPath={`url(#${id}r)`}>
          <g style={spin(a1, filling ? t1 : t1, filling ? 0 : t2)}>
            <path d={left} fill="none" strokeWidth={stroke} className={STROKE[tone]} />
          </g>
        </g>
        <g clipPath={`url(#${id}l)`}>
          <g style={spin(a2, t2, filling ? t1 : 0)}>
            <path d={right} fill="none" strokeWidth={stroke} className={STROKE[tone]} />
          </g>
        </g>
      </svg>
      {live && (
        <span aria-hidden className="ring-sweep absolute inset-0">
          <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="block">
            <circle cx={c} cy={c} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round" pathLength={100} strokeDasharray="5 95" className="stroke-ink-000/60" />
          </svg>
        </span>
      )}
      <span className="relative grid place-items-center leading-none">{children}</span>
    </span>
  )
}
