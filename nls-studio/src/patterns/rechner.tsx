/* ===========================================================================
   Rechner — the configurable hook element
   ---------------------------------------------------------------------------
   One interactive thing per site, and this is the one that fits most trades.
   See HOOK-ELEMENTE.md for which element suits which niche and why.

   The point is NOT the number. It is turning an anonymous visit into an enquiry
   that carries content: instead of "what does a bathroom cost?" the business
   receives a message naming the trade, the area and the condition. That is the
   difference between a call that costs ten minutes of questions and one that
   goes straight to an appointment.

   Give it steps and a formula; it renders the UI, the live total and a
   pre-filled WhatsApp link.

     <Rechner
       steps={[
         { name: "gewerk", legend: "1. Was soll gemacht werden?", options: [
             { id: "fliesen", label: "Fliesen legen", hint: "Bad, Küche", min: 45, max: 85 },
         ]},
         { name: "flaeche", legend: "2. Wie groß?", options: [
             { id: "mittel", label: "10–25 m²", factor: 17 },
         ]},
       ]}
       total={(sel) => ({ min: sel.gewerk.min * sel.flaeche.factor, max: ... })}
       whatsappNumber="491629826294"
       intro="Hallo, ich habe den Rechner benutzt:"
     />

   Four things this gets right that a hand-rolled version usually does not:

   1. Each step is a real radiogroup — fieldset, legend, visually hidden
      radios — not a row of <button>. A screen reader announces "2 of 5" and the
      arrow keys behave the way anyone expects from a choice.
   2. The total carries aria-live, because it changes without the focus moving.
      Without it, nobody who is not looking notices.
   3. tabular-nums on the total, so the line does not jump on every click.
   4. Currency through Intl.NumberFormat. Separators and rounding are a locale
      matter, not something to hand-build.
   =========================================================================== */

import { useMemo, useState } from "react"

export type RechnerOption = {
  id: string
  label: string
  /** Optional second line, e.g. "Bad, Küche, Flur". */
  hint?: string
  /** Anything else the total function needs: rates, factors, multipliers. */
  [key: string]: unknown
}

export type RechnerStep = {
  /** Radio group name. Also the key under which the choice arrives in `total`. */
  name: string
  legend: string
  options: RechnerOption[]
}

export type RechnerRange = { min: number; max: number }

type RechnerProps = {
  steps: RechnerStep[]
  /** Receives the selected option per step, keyed by step name. */
  total: (selection: Record<string, RechnerOption>) => RechnerRange
  /** Digits only, country code first: "491629826294". */
  whatsappNumber: string
  /** First line of the pre-filled message. */
  intro: string
  /** Rounding step for the displayed range. A false precision like
   *  "3.847 € to 6.213 €" claims an accuracy that does not exist before a site
   *  visit — and makes the business look silly when the quote differs. */
  roundTo?: number
  locale?: string
  currency?: string
  /** Shown under the total. Say what is and is not included. */
  disclaimer?: string
  labels?: { resultPrefix?: string; cta?: string }
}

function useCurrency(locale: string, currency: string) {
  return useMemo(
    () => new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: 0 }),
    [locale, currency],
  )
}

/** One step as a genuine radiogroup. */
function Step({
  step,
  value,
  onChange,
}: {
  step: RechnerStep
  value: string
  onChange: (id: string) => void
}) {
  return (
    <fieldset className="border-0 p-0">
      <legend className="mb-3 text-sm font-semibold">{step.legend}</legend>
      <div className="flex flex-wrap gap-2">
        {step.options.map((o) => {
          const active = value === o.id
          return (
            <label
              key={o.id}
              className={
                "cursor-pointer rounded-pill border px-4 py-2.5 text-sm " +
                "transition-[background-color,border-color,color] duration-(--duration-feedback) " +
                "has-[:focus-visible]:outline has-[:focus-visible]:outline-2 " +
                "has-[:focus-visible]:outline-offset-2 " +
                (active
                  ? "border-ink-900 bg-ink-900 font-semibold text-white"
                  : "border-line-200 hover:border-ink-300")
              }
            >
              <input
                type="radio"
                name={step.name}
                value={o.id}
                checked={active}
                onChange={() => onChange(o.id)}
                className="sr-only"
              />
              {o.label}
              {o.hint && (
                <span className={`ml-2 text-xs ${active ? "text-white/80" : "text-ink-500"}`}>
                  {o.hint}
                </span>
              )}
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}

export function Rechner({
  steps,
  total,
  whatsappNumber,
  intro,
  roundTo = 50,
  locale = "de-DE",
  currency = "EUR",
  disclaimer,
  labels,
}: RechnerProps) {
  const money = useCurrency(locale, currency)

  const [selection, setSelection] = useState<Record<string, string>>(() =>
    Object.fromEntries(steps.map((s) => [s.name, s.options[0]?.id ?? ""])),
  )

  const resolved = useMemo(() => {
    const out: Record<string, RechnerOption> = {}
    for (const s of steps) {
      const found = s.options.find((o) => o.id === selection[s.name])
      if (found) out[s.name] = found
    }
    return out
  }, [steps, selection])

  const range = useMemo(() => {
    if (Object.keys(resolved).length !== steps.length) return null
    const raw = total(resolved)
    const round = (n: number) => Math.round(n / roundTo) * roundTo
    return { min: round(raw.min), max: round(raw.max) }
  }, [resolved, steps.length, total, roundTo])

  /* The selection travels into the message. Without this the whole thing is a
     toy: the business would still have to ask everything on the phone. */
  const message = range
    ? [
        intro,
        "",
        ...steps.map((s) => `${s.legend.replace(/^\d+\.\s*/, "")} ${resolved[s.name]?.label ?? ""}`),
        `Angezeigter Richtwert: ${money.format(range.min)} bis ${money.format(range.max)}`,
      ].join("\n")
    : ""

  const waHref = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`

  return (
    <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
      <div className="flex flex-col gap-7 rounded-(--radius-media) border border-line-200 bg-white p-6 shadow-md sm:p-8">
        {steps.map((s) => (
          <Step
            key={s.name}
            step={s}
            value={selection[s.name] ?? ""}
            onChange={(id) => setSelection((prev) => ({ ...prev, [s.name]: id }))}
          />
        ))}
      </div>

      <div className="flex flex-col gap-4">
        <div className="rounded-(--radius-media) bg-ink-900 p-6 text-white sm:p-8">
          {labels?.resultPrefix && <p className="text-sm text-white/70">{labels.resultPrefix}</p>}

          {/* aria-live because the number changes with no focus movement.
              tabular-nums because proportional digits make the line jump. */}
          <p
            aria-live="polite"
            className="mt-2 text-4xl leading-tight tabular-nums sm:text-5xl"
          >
            {range ? `${money.format(range.min)} – ${money.format(range.max)}` : "–"}
          </p>

          {disclaimer && (
            <p className="mt-4 text-sm leading-relaxed text-white/70">{disclaimer}</p>
          )}
        </div>

        <a
          href={waHref}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center rounded-pill bg-ink-900 px-6 py-3.5 text-sm font-semibold text-white transition-[background-color,transform] duration-(--duration-feedback) hover:bg-ink-700 active:scale-[0.96]"
        >
          {labels?.cta ?? "Angebot zu dieser Auswahl anfordern"}
        </a>
      </div>
    </div>
  )
}
