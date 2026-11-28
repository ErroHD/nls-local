import { accessToken, MOCK } from "./store"

export type EventType = { uri: string; name: string; duration: number; scheduling_url: string; location_kind: string }
export type Slot = { start_time: string; scheduling_url: string }
export type Extracted = { name: string; email: string; phone: string; under18: "ja" | "nein" | "unbekannt"; summary: string; reply: string }
export type Booked ={ ok: boolean; uri: string; cancel_url: string; title: string; host: string; start: string; end: string }

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const token = await accessToken()
  const r = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...(init?.headers ?? {}) },
  })
  const body = (await r.json().catch(() => ({}))) as T & { error?: string }
  if (!r.ok) throw new Error(body.error || `Fehler ${r.status}`)
  return body
}

/* Dev mock: lets the booking and AI screens be clicked through without real keys. */
const mockTypes: EventType[] = [{ uri: "https://api.calendly.com/event_types/MOCK000001", name: "Erstgespräch mit Benya", duration: 20, scheduling_url: "https://calendly.com/example/erstgespraech", location_kind: "outbound_call" }]
function mockSlots(): Slot[] {
  const out: Slot[] = []
  const d = new Date()
  d.setMinutes(0, 0, 0)
  for (let day = 1; day <= 4; day++)
    for (const h of [10, 14, 17, 19]) {
      const t = new Date(d)
      t.setDate(d.getDate() + day)
      t.setHours(h)
      out.push({ start_time: t.toISOString(), scheduling_url: mockTypes[0].scheduling_url })
    }
  return out
}

let mockWebhook = false

export const api = {
  /** Admin: team login with name + password (creates it, or sets a new password). Mock only stores the team row. */
  teamUser: (p: { name: string; role: string; password: string }): Promise<{ result: "created" | "password" }> =>
    MOCK ? Promise.resolve({ result: "created" }) : call("/api/team-user", { method: "POST", body: JSON.stringify(p) }),
  calendlyStatus: (): Promise<{ configured: boolean }> => (MOCK ? Promise.resolve({ configured: true }) : call("/api/calendly?action=status")),
  eventTypes: async (): Promise<EventType[]> => (MOCK ? mockTypes : (await call<{ items: EventType[] }>("/api/calendly?action=event-types")).items),
  slots: async (eventType: string): Promise<Slot[]> =>
    MOCK ? mockSlots() : (await call<{ items: Slot[] }>(`/api/calendly?action=slots&event_type=${encodeURIComponent(eventType)}`)).items,
  book: (p: { event_type: string; start_time: string; name: string; email: string; phone: string }): Promise<Booked> =>
    MOCK
      ? Promise.resolve({ ok: true, uri: "mock://booking", cancel_url: "", title: "Beratungscall", host: "Erik-Nls", start: p.start_time, end: new Date(Date.parse(p.start_time) + 30 * 60_000).toISOString() })
      : call("/api/calendly", { method: "POST", body: JSON.stringify({ action: "book", timezone: Intl.DateTimeFormat().resolvedOptions().timeZone, ...p }) }),
  webhookStatus: (): Promise<{ active: boolean; ready: boolean }> => (MOCK ? Promise.resolve({ active: mockWebhook, ready: true }) : call("/api/calendly?action=webhook-status")),
  registerWebhook: (): Promise<{ active: boolean }> => {
    if (MOCK) return Promise.resolve({ active: (mockWebhook = true) })
    return call("/api/calendly", { method: "POST", body: JSON.stringify({ action: "webhook-register" }) })
  },
  aiStatus: (): Promise<{ configured: boolean }> => (MOCK ? Promise.resolve({ configured: false }) : call("/api/ai")),
  slides: async (prompt: string): Promise<string> => (await call<{ text: string }>("/api/ai", { method: "POST", body: JSON.stringify({ action: "slides", prompt }) })).text,
  extract: async (file: File, scripts: { title: string; body: string }[]): Promise<Extracted> => {
    // Vercel caps a request at 4.5 MB: scale phone screenshots down to 1600 px, JPEG.
    const bmp = await createImageBitmap(file)
    const s = Math.min(1, 1600 / Math.max(bmp.width, bmp.height))
    const c = document.createElement("canvas")
    c.width = Math.round(bmp.width * s)
    c.height = Math.round(bmp.height * s)
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height)
    const image = c.toDataURL("image/jpeg", 0.85).split(",")[1] ?? ""
    return (await call<{ result: Extracted }>("/api/ai", { method: "POST", body: JSON.stringify({ action: "extract", media_type: "image/jpeg", image, scripts }) })).result
  },
  reply: async (p: { lead: object; chat: string; scripts: { title: string; body: string }[] }): Promise<string> =>
    (await call<{ text: string }>("/api/ai", { method: "POST", body: JSON.stringify({ action: "reply", ...p }) })).text,
}
