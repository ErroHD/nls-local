import { useCallback, useEffect, useState, type FormEvent } from "react"
import { RefreshCw } from "lucide-react"
import { localCall } from "@/lib/store"
import type { DirectorChoice } from "@/lib/types"
import { useToast } from "@/components/toast"
import { Badge, Choice, CopyButton, Field, PageHead, Panel } from "@/components/ui"

// NLS Local settings: the customer's own API keys (optional, stored only in NLS_HOME/settings.json), how the Just Cut
// graphics are planned without a key, the folders, and the check of everything a render needs.

type Settings = {
  name: string
  anthropic: { set: boolean; hint: string }
  pexels: { set: boolean; hint: string }
  planMode: "claude" | "regeln"
  planWaitMin: number
  director_model?: DirectorChoice
  home: string
  nextHome: string
  assets: string
  videos: string
  plans: string
  python: string
}
type Check = { ok: boolean; items: { key: string; ok: boolean; level: "fehler" | "warnung" | "info"; text: string; hint?: string }[] }
type Status = { worker: { running: boolean; lastSeen: string | null }; studio: { running: boolean }; waiting: number; running?: number; clips?: { done: number; total: number; warming: boolean }; material?: { enabled: boolean; running: boolean; newClips: number; pending: number; untagged?: number; tagQueue?: number }; plans: { id: string; dump: string; plan: string; until?: string }[]; fresh?: boolean }

export function LocalSettings() {
  const toast = useToast()
  const [s, setS] = useState<Settings | null>(null)
  const load = useCallback(() => {
    localCall<Settings>("/api/local/settings").then(setS, (e) => toast(e instanceof Error ? e.message : String(e), "error"))
  }, [toast])
  useEffect(load, [load])

  async function save(patch: Record<string, unknown>, ok = "Gespeichert") {
    try {
      setS(await localCall<Settings>("/api/local/settings", { method: "PUT", body: JSON.stringify(patch) }))
      toast(ok)
    } catch (e) {
      toast(`Nicht gespeichert: ${e instanceof Error ? e.message : String(e)}`, "error")
    }
  }

  return (
    <>
      <PageHead title="Einstellungen" sub="Alles bleibt auf diesem Computer. Schlüssel sind freiwillig." />
      <div className="grid gap-4 lg:grid-cols-2">
        <StatusPanel />
        {s && <Planning s={s} save={save} />}
        {s && <Keys s={s} save={save} />}
        {s && <Folders s={s} save={save} />}
        <CheckPanel />
      </div>
    </>
  )
}

type Save = (patch: Record<string, unknown>, ok?: string) => Promise<void>

function SecretField({ label, set, hint, placeholder, onSave }: { label: string; set: boolean; hint: string; placeholder: string; onSave: (v: string) => Promise<void> }) {
  const [value, setValue] = useState("")
  const [busy, setBusy] = useState(false)
  async function run(v: string) {
    setBusy(true)
    try {
      await onSave(v)
      setValue("")
    } finally {
      setBusy(false)
    }
  }
  function submit(e: FormEvent) {
    e.preventDefault()
    if (value.trim()) void run(value.trim())
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      <div className="flex flex-wrap items-end gap-2">
        <Field label={set ? `${label} (${hint})` : label} className="min-w-0 flex-1" type="password" autoComplete="off" spellCheck={false} placeholder={placeholder} value={value} onChange={(e) => setValue(e.target.value)} />
        <button type="submit" className="btn press" disabled={busy || !value.trim()}>Speichern</button>
        {set && hint !== "aus der Umgebung" && (
          <button type="button" className="btn-quiet press" disabled={busy} onClick={() => void run("")}>Entfernen</button>
        )}
      </div>
    </form>
  )
}

function Planning({ s, save }: { s: Settings; save: Save }) {
  const [wait, setWait] = useState(String(s.planWaitMin))
  return (
    <Panel title="Grafik-Planung">
      <div className="flex flex-col gap-4">
        <p className="text-sm text-pretty text-ink-300">
          {s.anthropic.set
            ? "Mit deinem Anthropic-Schlüssel plant Claude jedes Video selbst."
            : "Ohne Schlüssel: Claude Code in deiner Sitzung schreibt den Plan (Anleitung: local/skills/plan-video.md). Kommt keiner, plant der Worker nach festen Regeln."}
        </p>
        <SecretField label="Anthropic-API-Schlüssel" set={s.anthropic.set} hint={s.anthropic.hint} placeholder="sk-ant-…" onSave={(v) => save({ anthropicKey: v }, v ? "Schlüssel gespeichert" : "Schlüssel entfernt")} />
        {s.anthropic.set && (
          <Choice
            label="Modell für Storytelling"
            value={s.director_model ?? "opus-low-batch"}
            onChange={(e) => void save({ director_model: e.target.value })}
            options={[
              ["opus-low-batch", "Opus 5.5 · Sammelauftrag · günstig (empfohlen)"] as const,
              ["opus-low", "Opus 5.5 · sofort"] as const,
              ["sonnet", "Sonnet 5.5 · sofort"] as const,
              ["haiku", "Haiku 5.5 · sofort · am günstigsten"] as const,
            ]}
          />
        )}
        {!s.anthropic.set && (
          <>
            <Choice
              label="Ohne Schlüssel"
              value={s.planMode}
              onChange={(e) => void save({ planMode: e.target.value })}
              options={[
                ["claude", "Auf den Plan von Claude Code warten"] as const,
                ["regeln", "Sofort nach festen Regeln planen"] as const,
              ]}
            />
            {s.planMode === "claude" && (
              <Field
                label="Höchstens warten (Minuten)"
                type="number"
                inputMode="numeric"
                min={1}
                max={240}
                value={wait}
                onChange={(e) => setWait(e.target.value)}
                onBlur={() => Number(wait) > 0 && Number(wait) !== s.planWaitMin && void save({ planWaitMin: Number(wait) })}
                hint={`Pläne liegen in ${s.plans}`}
              />
            )}
          </>
        )}
      </div>
    </Panel>
  )
}

function Keys({ s, save }: { s: Settings; save: Save }) {
  const [name, setName] = useState(s.name)
  return (
    <Panel title="Profil und Stock-Clips">
      <div className="flex flex-col gap-4">
        <Field label="Dein Name" value={name} onChange={(e) => setName(e.target.value)} onBlur={() => name.trim() !== s.name && void save({ name })} />
        <SecretField label="Pexels-API-Schlüssel (Stock-Clips im Querformat)" set={s.pexels.set} hint={s.pexels.hint} placeholder="Schlüssel von pexels.com/api" onSave={(v) => save({ pexelsKey: v }, v ? "Schlüssel gespeichert" : "Schlüssel entfernt")} />
      </div>
    </Panel>
  )
}

function Folders({ s, save }: { s: Settings; save: Save }) {
  const [home, setHome] = useState(s.nextHome || s.home)
  const [assets, setAssets] = useState(s.assets)
  return (
    <Panel title="Ordner">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <span className="field-label">Fertige Videos</span>
          <div className="flex items-center gap-2">
            <code className="min-w-0 flex-1 text-sm break-all text-ink-100">{s.videos}</code>
            <CopyButton text={s.videos} label="Pfad" />
          </div>
        </div>
        <Field label="NLS-Ordner" value={home} onChange={(e) => setHome(e.target.value)} onBlur={() => home.trim() && home.trim() !== (s.nextHome || s.home) && void save({ home }, "Gilt nach dem nächsten Start")} hint={s.nextHome && s.nextHome !== s.home ? "Gilt nach dem nächsten Start von NLS Local." : "Videos, Material, Pläne und Einstellungen."} />
        <Field label="Asset-Paket" value={assets} onChange={(e) => setAssets(e.target.value)} onBlur={() => assets.trim() && assets.trim() !== s.assets && void save({ assets }, "Gilt nach dem nächsten Start")} hint="Clips, Voiceovers, Fotos, Sounds, Schriften, Modelle." />
        <p className="text-micro break-all text-ink-300">Python: {s.python || "nicht gefunden"}</p>
      </div>
    </Panel>
  )
}

function StatusPanel() {
  const [st, setSt] = useState<Status | null>(null)
  useEffect(() => {
    let live = true
    // the heartbeat is fresh when the worker beat within 90 s (it beats every 30 s)
    const get = () => localCall<Status>("/api/local/status").then((x) => live && setSt({ ...x, fresh: x.worker.lastSeen ? Date.now() - Date.parse(x.worker.lastSeen) < 90_000 : false }), () => undefined)
    void get()
    const t = setInterval(get, 4000)
    return () => {
      live = false
      clearInterval(t)
    }
  }, [])
  const fresh = Boolean(st?.fresh)
  return (
    <Panel title="Status">
      {!st ? (
        <p className="text-sm text-ink-300">Lädt…</p>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            <Badge tone={st.worker.running && fresh ? "ok" : st.worker.running ? "warn" : "alert"}>Worker {st.worker.running ? (fresh ? "bereit" : "startet") : "aus"}</Badge>
            <Badge tone={st.studio.running ? "ok" : "alert"}>Studio {st.studio.running ? "läuft" : "aus"}</Badge>
            {/* the queue is what renders now plus what waits (it said "0" while a video rendered) */}
            {st.clips && st.clips.total > 0 && <Badge tone="muted">Clips vorbereitet: {st.clips.done}/{st.clips.total}{st.clips.warming ? " …" : ""}</Badge>}
            {st.material?.enabled && (st.material.untagged ?? 0) > 0 && (
              <Badge tone="muted">{st.material.untagged} neue Dateien ohne Tags{(st.material.tagQueue ?? 0) > 0 ? " – Claude bitten, eigene/tags/OFFEN/OFFEN.md zu bearbeiten" : " (werden getaggt)"}</Badge>
            )}
            {st.material?.enabled && (st.material.newClips > 0 || st.material.pending > 0) && <Badge tone="muted">Neues Material: {st.material.newClips} Clips{st.material.pending > 0 ? ` (${st.material.pending} laden …)` : ""}</Badge>}
            <Badge tone="muted">{(st.running ?? 0) > 0 ? `${st.running} in Arbeit, ${st.waiting} wartend` : `${st.waiting} in der Warteschlange`}</Badge>
          </div>
          {st.plans.map((p) => (
            <div key={p.id} className="flex flex-col gap-1.5 rounded-(--radius-card) bg-white/[0.025] p-3 ring-1 ring-line-100 ring-inset">
              <p className="text-sm text-ink-000">Wartet auf Plan von Claude</p>
              <p className="text-micro text-pretty text-ink-300">
                Sag Claude Code: „Schreib den Plan nach local/skills/plan-video.md für <span className="break-all text-ink-100">{p.dump}</span>“.
              </p>
              <div>
                <CopyButton text={`Schreib den Videoplan nach nls-studio/local/skills/plan-video.md für ${p.dump}`} label="Auftrag kopieren" />
              </div>
            </div>
          ))}
        </div>
      )}
    </Panel>
  )
}

function CheckPanel() {
  const [r, setR] = useState<Check | null>(null)
  const [busy, setBusy] = useState(true)
  const run = useCallback((fresh: boolean) => {
    localCall<Check>(`/api/local/check${fresh ? "?fresh=1" : ""}`)
      .then(setR, () => undefined)
      .finally(() => setBusy(false))
  }, [])
  useEffect(() => run(false), [run])
  return (
    <Panel
      title="Prüfung"
      className="lg:col-span-2"
      action={
        <button type="button" className="btn-quiet press" disabled={busy} aria-busy={busy} onClick={() => {
            setBusy(true)
            run(true)
          }}>
          <RefreshCw size={16} aria-hidden /> Neu prüfen
        </button>
      }
    >
      {!r ? (
        <p className="text-sm text-ink-300">Prüft…</p>
      ) : (
        <ul className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
          {r.items.map((i) => (
            <li key={i.key} className="flex flex-col gap-0.5">
              <span className="flex items-center gap-2 text-sm text-ink-100">
                <Badge tone={i.ok ? "ok" : i.level === "fehler" ? "alert" : "warn"}>{i.ok ? "OK" : i.level === "fehler" ? "Fehlt" : "Hinweis"}</Badge>
                <span className="min-w-0 break-words">{i.text}</span>
              </span>
              {!i.ok && i.hint && <span className="pl-1 text-micro text-pretty break-words text-ink-300">{i.hint}</span>}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}
