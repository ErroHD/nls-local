import type { ReactNode } from 'react'

export const INPUT =
  'h-10 w-full rounded-card border border-line-200 bg-ground-sunk px-3 text-sm text-ink-100 placeholder:text-ink-300 transition-colors duration-150 hover:border-line-300'

export function Field({ label, htmlFor, hint, children }: { label: string; htmlFor: string; hint?: string; children: ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={htmlFor} className="text-sm text-ink-300">
        {label}
      </label>
      {children}
      {hint && <p className="text-label text-ink-300">{hint}</p>}
    </div>
  )
}
