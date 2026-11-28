import { useId, type ReactNode } from "react"
import { useArrive } from "@/components/Ring"

// Charts of the System page (loaded with that page only). One hue (the accent) for magnitude, the state colours
// only for state and always with a label. Every chart carries its numbers in an aria-label. Motion is transform
// only: the gauge arc rotates into its window, bars and meters grow from their baseline once on entrance.

/**
 * Half-circle gauge with a goal band. The value arc is a half-circle rotating into the top half (clipPath), so it
 * animates to its value by transform.
 */
export function Gauge({ value, low, high, label, children }: { value: number; low: number; high: number; label: string; children?: ReactNode }) {
  const id = useId().replace(/:/g, "")
  const max = Math.max(high * 1.2, value * 1.1)
  const W = 240
  const R = 100
  const cx = W / 2
  const cy = 112
  const { shown, ms } = useArrive(Math.min(1, value / max))
  const at = (v: number) => {
    const a = Math.PI * (1 - Math.min(1, Math.max(0, v / max)))
    return [cx + R * Math.cos(a), cy - R * Math.sin(a)] as const
  }
  const arc = (a: number, b: number) => {
    const [x1, y1] = at(a)
    const [x2, y2] = at(b)
    return `M ${x1} ${y1} A ${R} ${R} 0 0 1 ${x2} ${y2}`
  }
  const tick = (v: number) => {
    const a = Math.PI * (1 - v / max)
    const c = Math.cos(a)
    return { x: cx + (R + 20) * c, y: cy - (R + 20) * Math.sin(a), anchor: (c > 0.25 ? "start" : c < -0.25 ? "end" : "middle") as "start" | "end" | "middle" }
  }
  return (
    <figure role="img" aria-label={label} className="relative mx-auto w-full max-w-[20rem] px-8">
      <svg aria-hidden viewBox={`0 0 ${W} 132`} className="w-full overflow-visible">
        <defs>
          <clipPath id={`${id}t`}>
            <rect x={0} y={0} width={W} height={cy + 0.5} />
          </clipPath>
        </defs>
        <path d={arc(0, max)} fill="none" strokeWidth={14} strokeLinecap="round" className="stroke-line-100" />
        <path d={arc(low, high)} fill="none" strokeWidth={14} className="stroke-ok/35" />
        <g clipPath={`url(#${id}t)`}>
          <g style={{ transformOrigin: `${cx}px ${cy}px`, transform: `rotate(${shown * 180}deg)`, transition: `transform ${ms}ms cubic-bezier(0.22, 1, 0.36, 1)` }}>
            <path d={`M ${cx - R} ${cy} A ${R} ${R} 0 0 0 ${cx + R} ${cy}`} fill="none" strokeWidth={6} className="stroke-accent" />
          </g>
        </g>
        {[low, high].map((v) => {
          const t = tick(v)
          return (
            <text key={v} x={t.x} y={t.y} textAnchor={t.anchor} dominantBaseline="middle" className="fill-ink-300 font-mono text-[10px]">
              {v.toLocaleString("de-DE")}
            </text>
          )
        })}
      </svg>
      <figcaption className="absolute inset-x-0 bottom-0 grid justify-items-center">{children}</figcaption>
    </figure>
  )
}

/** One bar per bucket, anchored to the baseline, gaps between, rounded tops; each bar's own numbers on hover. */
export function Bars({ values, titles, label, height = 56 }: { values: number[]; titles: string[]; label: string; height?: number }) {
  const max = Math.max(1, ...values)
  const n = values.length
  const W = n * 10
  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${W} ${height}`} preserveAspectRatio="none" className="block w-full" style={{ height }}>
      <line x1={0} x2={W} y1={height - 0.5} y2={height - 0.5} className="stroke-line-200" strokeWidth={1} vectorEffect="non-scaling-stroke" />
      <g className="grow-y">
        {values.map((v, i) => {
          const h = v ? Math.max(3, (v / max) * (height - 4)) : 0
          return (
            <g key={i}>
              <title>{titles[i]}</title>
              <rect x={i * 10} y={0} width={10} height={height} fill="transparent" />
              {h > 0 && <rect x={i * 10 + 2} y={height - h} width={6} height={h} rx={1.5} className="fill-accent" />}
            </g>
          )
        })}
      </g>
    </svg>
  )
}

/** Horizontal meter: value of max, then an optional failed segment after a 2px gap. Grows from the left once. */
export function Meter({ value, max, fail = 0, label }: { value: number; max: number; fail?: number; label: string }) {
  const m = Math.max(1, max)
  return (
    <span role="img" aria-label={label} className="block h-2 w-full overflow-hidden rounded-full bg-line-100">
      <span className="grow-x flex h-full gap-0.5">
        {value > 0 && <span className="rounded-full bg-accent" style={{ width: `${(value / m) * 100}%` }} />}
        {fail > 0 && <span className="rounded-full bg-alert" style={{ width: `${(fail / m) * 100}%` }} />}
      </span>
    </span>
  )
}
