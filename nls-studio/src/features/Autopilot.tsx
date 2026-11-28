import { useEffect, useRef, useState } from "react"
import { Repeat } from "lucide-react"
import { useData } from "@/lib/data"
import { FORMATS, formatLabel } from "@/lib/formats"
import { scheduleKey } from "@/lib/schedule"
import type { JobFormat } from "@/lib/types"
import { fmtDate } from "@/components/ui"

/** Daily autopilot: the render worker enqueues this many videos each evening by itself. Labels only. */
export function AutopilotPanel() {
  const { schedule, saveSchedule } = useData()
  const [draft, setDraft] = useState(schedule)
  const latest = useRef(draft)
  latest.current = draft
  // Reset the draft only when the saved schedule really changed, not on every 20-s poll.
  const key = scheduleKey(schedule)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setDraft(schedule), [key])
  const dirty = draft.active !== schedule.active || draft.per_day !== schedule.per_day || draft.run_hour !== schedule.run_hour || draft.formats.join() !== schedule.formats.join() || (draft.orientation ?? "portrait") !== (schedule.orientation ?? "portrait")
  const toggleFormat = (f: JobFormat) =>
    setDraft((d) => {
      const has = d.formats.includes(f)
      if (has && d.formats.length === 1) return d // at least one format
      return { ...d, formats: has ? d.formats.filter((x) => x !== f) : [...d.formats, f] }
    })
  const save = (next = draft) => void saveSchedule({ active: next.active, per_day: next.per_day, formats: next.formats, run_hour: next.run_hour, orientation: next.orientation ?? "portrait" })

  return (
    <section aria-labelledby="ap-title" className="panel mt-6 p-4 sm:p-5">
      <header className="flex items-center justify-between gap-3">
        <h2 id="ap-title" className="flex items-center gap-2.5 text-[0.9375rem] font-semibold text-ink-000">
          <span aria-hidden className="tile size-9 [--tile-ink:var(--color-accent)]">
            <Repeat size={16} />
          </span>
          <span>
            Autopilot
            <span className="block text-micro font-normal text-ink-300">jeden Abend automatisch</span>
          </span>
        </h2>
        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm text-ink-100">
          <input
            type="checkbox"
            role="switch"
            className="size-5 accent-accent"
            checked={draft.active}
            onChange={(e) => {
              // The switch saves at once, together with whatever is in the draft.
              const active = e.target.checked
              setDraft((d) => ({ ...d, active }))
              const d = latest.current
              void saveSchedule({ active, per_day: d.per_day, formats: d.formats, run_hour: d.run_hour, orientation: d.orientation ?? "portrait" })
            }}
          />
          {draft.active ? "An" : "Aus"}
        </label>
      </header>

      {draft.active && (
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-[auto_auto_1fr_auto] lg:items-end">
          <div className="flex flex-col gap-1.5">
            <span className="field-label" id="ap-count">pro Tag</span>
            <div role="group" aria-labelledby="ap-count" className="flex gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" aria-pressed={draft.per_day === n} onClick={() => setDraft((d) => ({ ...d, per_day: n }))} className="chip min-w-11 justify-center font-mono" data-tabular>
                  {n}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="field-label" id="ap-orient">Video</span>
            <div role="group" aria-labelledby="ap-orient" className="flex gap-1">
              {(["portrait", "landscape"] as const).map((o) => (
                <button key={o} type="button" aria-pressed={(draft.orientation ?? "portrait") === o} onClick={() => setDraft((d) => ({ ...d, orientation: o }))} className="chip" aria-label={o === "portrait" ? "Hochformat 9:16" : "Querformat 16:9"}>
                  {o === "portrait" ? "9:16" : "16:9"}
                </button>
              ))}
            </div>
          </div>
          <fieldset className="flex flex-col gap-1.5">
            <legend className="field-label mb-1.5">Formate</legend>
            <div className="flex flex-wrap gap-1">
              {FORMATS.map(({ id: f }) => (
                <button key={f} type="button" aria-pressed={draft.formats.includes(f)} onClick={() => toggleFormat(f)} className="chip">
                  {formatLabel(f)}
                </button>
              ))}
            </div>
          </fieldset>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="ap-hour" className="field-label">ab</label>
            <select
              id="ap-hour"
              className="field"
              value={draft.run_hour}
              onChange={(e) => {
                const h = Number(e.target.value)
                setDraft((d) => ({ ...d, run_hour: h }))
              }}
            >
              {[16, 17, 18, 19, 20, 21, 22, 23].map((h) => (
                <option key={h} value={h}>{h}:00</option>
              ))}
            </select>
          </div>
        </div>
      )}
      {dirty && (
        <button type="button" className="btn press mt-4" onClick={() => save()}>
          Speichern
        </button>
      )}
      {schedule.active && schedule.last_run && <p className="mt-3 text-micro text-ink-300" data-tabular>zuletzt {fmtDate(schedule.last_run, false)}</p>}
    </section>
  )
}
