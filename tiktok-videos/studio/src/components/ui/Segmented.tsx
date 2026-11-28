import { useId } from 'react'

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  disabled,
}: {
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
  disabled?: boolean
}) {
  const name = useId()
  return (
    <fieldset disabled={disabled} className="disabled:opacity-50">
      <legend className="mb-1.5 text-sm text-ink-300">{label}</legend>
      <div className="grid auto-cols-fr grid-flow-col gap-1 rounded-card bg-ground-sunk p-1">
        {options.map((o) => (
          <label
            key={o.value}
            className={`grid h-8 cursor-pointer place-items-center rounded-card text-sm transition-colors duration-150 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-state-active ${
              value === o.value ? 'bg-ground-panel text-ink-100 shadow-sm' : 'text-ink-300 hover:text-ink-100'
            }`}
          >
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} className="sr-only" />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
