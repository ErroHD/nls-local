import { useEffect, useState, type FormEvent } from "react"
import { Trash2 } from "lucide-react"
import { useData } from "@/lib/data"
import { DAILY_LIMIT } from "@/lib/day"
import { useToast } from "@/components/toast"
import { api, type EventType } from "@/lib/api"
import { MOCK, store } from "@/lib/store"
import { loginEmail, loginLabel } from "../../shared/teamLogin.js"
import type { DirectorChoice, Role, SecretStatus } from "@/lib/types"
import { Badge, Choice, Empty, Field, PageHead, Panel, fmtDate } from "@/components/ui"

const ROLE_LABEL: Record<Role, string> = { admin: "Admin", coach: "Coach", setter: "Setter" }

export function SettingsPage() {
  const { me } = useData()
  const admin = me?.role === "admin"
  return (
    <>
      <PageHead title="Einstellungen" sub={admin ? undefined : "Nur Admins ändern hier etwas."} />
      <div className="grid gap-4 lg:grid-cols-2">
        <General admin={admin} />
        <Connections />
        <Team admin={admin} />
        <Customers admin={admin} />
      </div>
    </>
  )
}

function General({ admin }: { admin: boolean }) {
  const { settings, saveSetting } = useData()
  const [wa, setWa] = useState(settings.benya_whatsapp ?? "")
  const [url, setUrl] = useState(settings.calendly_url ?? "")
  const [types, setTypes] = useState<EventType[]>([])

  useEffect(() => {
    api.calendlyStatus().then((s) => (s.configured ? api.eventTypes().then(setTypes) : undefined)).catch(() => undefined)
  }, [])

  return (
    <Panel title="Ablauf">
      <div className="flex flex-col gap-4">
        <Field
          label="Benyas WhatsApp-Nummer"
          type="tel"
          inputMode="tel"
          disabled={!admin}
          value={wa}
          onChange={(e) => setWa(e.target.value)}
          onBlur={() => wa.trim() !== (settings.benya_whatsapp ?? "") && void saveSetting("benya_whatsapp", wa.trim())}
          hint="Mit Ländervorwahl, z. B. +49 170 1234567. Dorthin gehen die fertigen Leads."
        />
        {/* fixed in the database since schema-v13 (owner 2026-11-21), no longer a setting */}
        <div className="flex flex-col gap-1.5">
          <span className="field-label">Videos pro Person und Tag</span>
          <p className="text-sm text-ink-100" data-tabular>{DAILY_LIMIT} Videos, alle Formate zusammen. Kunden-Videos entstehen nachts (20:00 bis 06:00 Uhr), Team-Videos sofort.</p>
        </div>
        <Choice
          label="Benya bekommt neue Termine"
          disabled={!admin}
          value={settings.benya_channel ?? "teilen"}
          onChange={(e) => void saveSetting("benya_channel", e.target.value as "pc" | "teilen")}
          options={[["pc", "Automatisch über den PC (verbundenes WhatsApp)"] as const, ["teilen", "Per Knopf (Teilen / WhatsApp öffnen)"] as const]}
        />
        {types.length > 0 ? (
          <Choice
            label="Standard-Termin in Calendly"
            disabled={!admin}
            value={settings.calendly_event_type ?? ""}
            onChange={(e) => void saveSetting("calendly_event_type", e.target.value)}
            options={[["", "Erster aus der Liste"] as const, ...types.map((t) => [t.uri, `${t.name} (${t.duration} Min.)`] as const)]}
          />
        ) : (
          <Field
            label="Calendly-Link (ohne Verbindung)"
            type="url"
            disabled={!admin}
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onBlur={() => url.trim() !== (settings.calendly_url ?? "") && void saveSetting("calendly_url", url.trim())}
            hint="z. B. https://calendly.com/benya/erstgespraech. Wird mit Name und E-Mail des Leads geöffnet."
          />
        )}
      </div>
    </Panel>
  )
}

function Connections() {
  const { me } = useData()
  const toast = useToast()
  const [hook, setHook] = useState<{ active: boolean; ready: boolean } | null>(null)
  const [cal, setCal] = useState<boolean | null>(null)
  const [ai, setAi] = useState<boolean | null>(null)
  useEffect(() => {
    api.calendlyStatus().then((s) => setCal(s.configured), () => setCal(false))
    api.aiStatus().then((s) => setAi(s.configured), () => setAi(false))
    api.webhookStatus().then(setHook, () => setHook({ active: false, ready: false }))
  }, [])
  async function enableHook() {
    try {
      setHook({ ...(await api.registerWebhook()), ready: true })
      toast("Autopilot ist an")
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), "error")
    }
  }
  const tone = (v: boolean | null) => (v === null ? "muted" : v ? "ok" : "warn")
  const word = (v: boolean | null) => (v === null ? "prüfe…" : v ? "verbunden" : "nicht verbunden")
  return (
    <Panel title="Verbindungen">
      <ul className="flex flex-col gap-5 text-sm [&>li+li]:border-t [&>li+li]:border-line-100 [&>li+li]:pt-5">
        <li>
          <div className="flex items-center justify-between gap-3">
            <span className="text-ink-100">Autopilot Termine</span>
            <Badge tone={hook === null ? "muted" : hook.active ? "ok" : "warn"}>{hook === null ? "prüfe…" : hook.active ? "an" : "aus"}</Badge>
          </div>
          <p className="mt-1 text-micro text-ink-300">Calendly-Buchung → Lead angelegt → Benya per WhatsApp. Absagen auch.</p>
          {hook && !hook.active && (hook.ready ? (
            me?.role === "admin" && <button type="button" className="btn press mt-3" onClick={() => void enableHook()}>Einschalten</button>
          ) : (
            <p className="mt-1 text-micro text-warn-text">Fehlt in Vercel: CALENDLY_WEBHOOK_KEY (frei gewähltes Geheimnis) und die WhatsApp-Werte WA_TOKEN, WA_PHONE_ID, WA_TEMPLATE_NEW, WA_TEMPLATE_CANCEL.</p>
          ))}
        </li>
        <li>
          <div className="flex items-center justify-between gap-3">
            <span className="text-ink-100">Calendly (direkt buchen)</span>
            <Badge tone={tone(cal)}>{word(cal)}</Badge>
          </div>
          {cal === false && (
            <p className="mt-1 text-micro text-ink-300">
              In Calendly unter Integrationen → API & Webhooks einen persönlichen Token erstellen und in Vercel als <code>CALENDLY_TOKEN</code> eintragen. Direktes Buchen braucht einen bezahlten Calendly-Tarif; ohne geht der Link.
            </p>
          )}
        </li>
        <li>
          <div className="flex items-center justify-between gap-3">
            <span className="text-ink-100">KI (Slideshows, Antwort-Vorschläge, später Videos)</span>
            <Badge tone={tone(ai)}>{word(ai)}</Badge>
          </div>
          <AiKey admin={me?.role === "admin"} onChange={() => api.aiStatus().then((s) => setAi(s.configured), () => setAi(false))} />
        </li>
        <li className="text-micro text-ink-300">
          TikTok-Nachrichten schickt ihr selbst ab (Schnittstelle in DE gesperrt, Bots führen zu Sperren).
        </li>
      </ul>
    </Panel>
  )
}

/** Admins paste the Anthropic key here; it is stored write-only and never shown again. */
function AiKey({ admin, onChange }: { admin: boolean; onChange: () => void }) {
  const toast = useToast()
  const { settings, saveSetting } = useData()
  const [status, setStatus] = useState<SecretStatus | null | undefined>(undefined)
  const [value, setValue] = useState("")
  const [busy, setBusy] = useState(false)
  const load = () =>
    store?.secretStatus().then((r) => setStatus(r.find((s) => s.name === "anthropic_api_key") ?? null), () => setStatus(null))
  useEffect(() => {
    void load()
  }, [])
  async function save(next: string) {
    if (!store) return
    setBusy(true)
    try {
      await store.setSecret("anthropic_api_key", next)
      setValue("")
      await load()
      onChange()
      toast(next ? "Schlüssel gespeichert" : "Schlüssel entfernt")
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), "error")
    } finally {
      setBusy(false)
    }
  }
  function submit(e: FormEvent) {
    e.preventDefault()
    if (value.trim()) void save(value.trim())
  }
  return (
    <div className="mt-2 flex flex-col gap-2">
      <p className="text-micro text-ink-300">
        {status === undefined
          ? "Prüfe Schlüssel…"
          : status
            ? `Anthropic-Schlüssel hinterlegt (${status.hint}), zuletzt geändert ${fmtDate(status.updated_at)}. Claude plant damit jedes Storytelling-Video: Untertitel korrigieren, Effekte setzen, Stock-Clips suchen.`
            : "Kein Schlüssel: Storytelling nach festen Regeln. Mit Schlüssel plant Claude jedes Video."}
      </p>
      {admin && (
        <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
          <Field
            label={status ? "Neuen Schlüssel eintragen" : "Anthropic-API-Schlüssel"}
            className="min-w-0 flex-1"
            type="password"
            autoComplete="off"
            spellCheck={false}
            placeholder="sk-ant-…"
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
          <button type="submit" className="btn press" disabled={busy || !value.trim()}>Speichern</button>
          {status && (
            <button type="button" className="btn-quiet press" disabled={busy} onClick={() => void save("")}>Entfernen</button>
          )}
        </form>
      )}
      <Choice
        label="Claude-Planung für Storytelling"
        disabled={!admin}
        value={settings.director_model ?? "opus-low-batch"}
        onChange={(e) => void saveSetting("director_model", e.target.value as DirectorChoice)}
        options={[
          ["opus-low-batch", "Opus 5.5 · kurz nachdenken · Sammelauftrag · ca. 0,04 € (empfohlen)"] as const,
          ["opus-low", "Opus 5.5 · kurz nachdenken · sofort · ca. 0,075 €"] as const,
          ["opus", "Opus 5.5 · normal · sofort · ca. 0,18 €"] as const,
          ["sonnet-batch", "Sonnet 5.5 · Sammelauftrag · ca. 0,045 €"] as const,
          ["sonnet", "Sonnet 5.5 · sofort · ca. 0,09 €"] as const,
          ["haiku", "Haiku 5.5 · sofort · ca. 0,006 € (einfachere Planung)"] as const,
        ]}
      />
      <p className="text-micro text-ink-300">
        Sammelauftrag: halber Preis, Plan nach max. 25 Min. (sonst sofort zum vollen Preis).
      </p>
    </div>
  )
}

function Customers({ admin }: { admin: boolean }) {
  const { customers, setCustomerStatus } = useData()
  return (
    <Panel title={`Kunden (${customers.length})`} className="lg:col-span-2">
      <p className="mb-3 text-sm text-ink-300">
        Automatisch über Digistore24. Erstattung sperrt den Zugang.
      </p>
      {customers.length === 0 ? (
        <Empty>Noch keine Käufe.</Empty>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {customers.map((c) => (
            <li key={c.email} className="flex flex-wrap items-center gap-3 rounded-(--radius-card) bg-glass/50 px-3 py-2 ring-1 ring-line-200">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-ink-100">{c.name || c.email}</span>
                <span className="block truncate text-micro text-ink-300">
                  {c.email} · gekauft {fmtDate(c.created_at, false)}{c.activated_at ? "" : " · noch nicht eingelöst"}
                </span>
              </span>
              <Badge tone={c.status === "aktiv" ? "ok" : "alert"}>{c.status === "aktiv" ? "Aktiv" : "Gesperrt"}</Badge>
              {admin && (
                <button type="button" className="btn-quiet press" onClick={() => (c.status !== "aktiv" || confirm(`${c.email} sperren? Der Zugang endet sofort.`)) && void setCustomerStatus(c.email, c.status === "aktiv" ? "gesperrt" : "aktiv")}>
                  {c.status === "aktiv" ? "Sperren" : "Freigeben"}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

function Team({ admin }: { admin: boolean }) {
  const { team, saveMember, deleteMember, me, refresh } = useData()
  const toast = useToast()
  const [name, setName] = useState("")
  const [role, setRole] = useState<Role>("admin")
  const [password, setPassword] = useState("")
  const [busy, setBusy] = useState(false)

  async function add(e: FormEvent) {
    e.preventDefault()
    if (!loginEmail(name) || name.includes("@")) return toast("Bitte einen Namen eintragen, keine E-Mail.", "error")
    if (password.length < 8) return toast("Das Passwort braucht mindestens 8 Zeichen.", "error")
    setBusy(true)
    try {
      const r = await api.teamUser({ name: name.trim(), role, password })
      if (MOCK) await saveMember({ email: loginEmail(name), name: name.trim(), role })
      else await refresh()
      toast(r.result === "created" ? `${name.trim()} kann sich jetzt mit Name und Passwort anmelden` : `Neues Passwort für ${name.trim()} gesetzt`)
      setName("")
      setPassword("")
    } catch (err) {
      toast(err instanceof Error ? err.message : String(err), "error")
    } finally {
      setBusy(false)
    }
  }

  return (
    <Panel title="Team" className="lg:col-span-2">
      <p className="mb-3 text-sm text-ink-300">Login mit Name und Passwort. Gleicher Name = neues Passwort.</p>
      <ul className="mb-4 flex flex-col gap-1.5">
        {team.map((t) => (
          <li key={t.email} className="row">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-ink-100">{t.name || loginLabel(t.email)}</span>
              <span className="block truncate text-micro text-ink-300">Anmeldung: {loginLabel(t.email)}</span>
            </span>
            <Badge tone={t.role === "admin" ? "accent" : t.role === "coach" ? "signal" : "muted"}>{ROLE_LABEL[t.role]}</Badge>
            {admin && t.email !== me?.email && (
              <button type="button" className="btn-quiet press size-11 px-0 text-alert-text" aria-label={`${t.name || loginLabel(t.email)} entfernen`} onClick={() => confirm(`${t.name || loginLabel(t.email)} aus dem Team entfernen?`) && void deleteMember(t.email)}>
                <Trash2 size={16} aria-hidden />
              </button>
            )}
          </li>
        ))}
      </ul>
      {admin && (
        <form onSubmit={add} className="grid gap-3 sm:grid-cols-[1.2fr_10rem_1.2fr_auto] sm:items-end">
          <Field label="Name" autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />
          <Choice label="Rolle" value={role} onChange={(e) => setRole(e.target.value as Role)} options={(["admin", "coach", "setter"] as Role[]).map((r) => [r, ROLE_LABEL[r]] as const)} />
          <Field label="Passwort" type="password" autoComplete="new-password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
          <button type="submit" className="btn press" disabled={busy || !name.trim()}>{busy ? "Moment…" : "Speichern"}</button>
        </form>
      )}
    </Panel>
  )
}
