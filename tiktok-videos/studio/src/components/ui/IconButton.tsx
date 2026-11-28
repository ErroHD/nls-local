import type { ReactNode } from 'react'

export function IconButton({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="grid size-10 shrink-0 place-items-center pointer-coarse:size-11 rounded-card text-ink-300 transition-[color,background-color,transform] duration-150 hover:bg-ground-sunk hover:text-ink-100 active:scale-95 disabled:pointer-events-none disabled:opacity-40 [&>svg]:size-4"
    >
      {children}
    </button>
  )
}
