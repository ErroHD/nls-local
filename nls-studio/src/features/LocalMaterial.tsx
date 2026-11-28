import { useCallback, useEffect, useId, useState, type DragEvent } from "react"
import { FileAudio, FileImage, FileVideo, Trash2, Upload } from "lucide-react"
import { localCall } from "@/lib/store"
import { useToast } from "@/components/toast"
import { Empty, PageHead, Panel, fmtDate } from "@/components/ui"

// NLS Local: the customer's own footage. Just Cut renders his takes; his photos and voiceovers join the asset pack's.
// Files go straight into NLS_HOME/Material/<Bereich> on this computer, nothing is uploaded anywhere else.

type Kind = "justcut" | "fotos" | "audios"
type Item = { file: string; name: string; size: number; modified: string }
type Library = { own: Record<Kind, Item[]>; pack: { clips: number; audios: number; fotos: number; kiAudios: number }; dirs: Record<Kind, string>; assets: string }
type Sending = { id: string; name: string; done: number; total: number }

const AREAS: { kind: Kind; title: string; text: string; accept: string; icon: typeof FileVideo }[] = [
  { kind: "justcut", title: "Just-Cut-Takes", text: "Deine Sprecher-Aufnahmen. Jedes Just-Cut-Video schneidet einen davon.", accept: "video/*,.mov,.mp4,.m4v", icon: FileVideo },
  { kind: "fotos", title: "Fotos", text: "Für Slideshows und virale Foto-Videos, zusätzlich zu den Fotos im Paket.", accept: "image/*,.heic,.heif", icon: FileImage },
  { kind: "audios", title: "Voiceovers", text: "Gesprochene Texte für Storytelling, zusätzlich zu denen im Paket.", accept: "audio/*,.m4a,.mp3,.wav", icon: FileAudio },
]

const mb = (n: number) => `${(n / 1e6).toFixed(n < 1e7 ? 1 : 0)} MB`

/** PUT with upload progress (fetch has none); resolves with the server's answer. */
function send(kind: Kind, file: File, onProgress: (done: number) => void): Promise<Item> {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest()
    x.open("PUT", `/api/local/library/${kind}?name=${encodeURIComponent(file.name)}`)
    x.setRequestHeader("X-NLS", "1")
    x.upload.onprogress = (e) => onProgress(e.loaded)
    x.onload = () => {
      let body: (Item & { error?: string }) | null = null
      try {
        body = JSON.parse(x.responseText)
      } catch {
        body = null
      }
      if (x.status >= 200 && x.status < 300 && body) resolve(body)
      else reject(new Error(body?.error || `Fehler ${x.status}`))
    }
    x.onerror = () => reject(new Error("Verbindung zum lokalen Server unterbrochen"))
    x.send(file)
  })
}

export function LocalMaterial() {
  const toast = useToast()
  const [lib, setLib] = useState<Library | null>(null)
  const [error, setError] = useState("")
  const load = useCallback(() => {
    localCall<Library>("/api/local/library").then(
      (l) => {
        setLib(l)
        setError("")
      },
      (e) => setError(e instanceof Error ? e.message : String(e)),
    )
  }, [])
  useEffect(load, [load])

  return (
    <div>
      <PageHead title="Material" sub="Deine eigenen Aufnahmen, Fotos und Voiceovers. Sie bleiben auf diesem Computer." />
      {error && <p className="mb-4 text-sm text-alert-text" role="alert">{error}</p>}
      <div className="grid gap-4 lg:grid-cols-3">
        {AREAS.map((a, i) => (
          <div key={a.kind} className="rise" style={{ animationDelay: `${(i + 1) * 100}ms` }}>
            <Area area={a} items={lib?.own[a.kind] ?? null} dir={lib?.dirs[a.kind] ?? ""} onChange={load} toast={toast} />
          </div>
        ))}
      </div>
      {lib && (
        <div className="rise mt-4" style={{ animationDelay: "400ms" }}>
          <Panel title="Bibliothek">
            <p className="text-sm text-ink-100" data-tabular>
              {lib.pack.clips} Clips · {lib.pack.audios} Voiceovers · {lib.pack.fotos} Fotos · {lib.pack.kiAudios} KI-Stimmen
            </p>
            <p className="mt-1 text-micro break-all text-ink-300">{lib.assets}</p>
          </Panel>
        </div>
      )}
    </div>
  )
}

function Area({ area, items, dir, onChange, toast }: { area: (typeof AREAS)[number]; items: Item[] | null; dir: string; onChange: () => void; toast: ReturnType<typeof useToast> }) {
  const inputId = useId()
  const [sending, setSending] = useState<Sending[]>([])
  const [over, setOver] = useState(false)

  async function add(files: FileList | File[]) {
    const list = [...files]
    if (!list.length) return
    const rows = list.map((f, i) => ({ id: `${Date.now()}-${i}`, name: f.name, done: 0, total: f.size }))
    setSending((s) => [...s, ...rows])
    let ok = 0
    // one at a time: a take is hundreds of MB, two at once only halve each other
    for (const [i, f] of list.entries()) {
      const id = rows[i].id
      try {
        await send(area.kind, f, (done) => setSending((s) => s.map((r) => (r.id === id ? { ...r, done } : r))))
        ok++
      } catch (e) {
        toast(`${f.name}: ${e instanceof Error ? e.message : String(e)}`, "error")
      } finally {
        setSending((s) => s.filter((r) => r.id !== id))
      }
    }
    if (ok) toast(ok === 1 ? "1 Datei hinzugefügt" : `${ok} Dateien hinzugefügt`)
    onChange()
  }

  async function remove(it: Item) {
    if (!confirm(`„${it.name}“ löschen?`)) return
    try {
      await localCall(`/api/local/library/${area.kind}/${encodeURIComponent(it.file)}`, { method: "DELETE" })
      onChange()
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), "error")
    }
  }

  const drop = (e: DragEvent) => {
    e.preventDefault()
    setOver(false)
    void add(e.dataTransfer.files)
  }

  return (
    <Panel title={area.title} action={items && <span className="font-mono text-sm text-ink-300" data-tabular>{items.length}</span>}>
      <p className="mb-3 text-sm text-pretty text-ink-300">{area.text}</p>
      <label
        htmlFor={inputId}
        onDragOver={(e) => {
          e.preventDefault()
          setOver(true)
        }}
        onDragLeave={() => setOver(false)}
        onDrop={drop}
        className={`press flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-(--radius-card) px-4 py-5 text-center text-sm ring-1 ring-inset transition-colors duration-(--duration-feedback) ${over ? "bg-accent-wash text-ink-000 ring-accent" : "bg-white/[0.025] text-ink-100 ring-line-100 hover:ring-line-300"}`}
      >
        <Upload size={18} aria-hidden className="text-accent" />
        <span>Dateien hierher ziehen oder auswählen</span>
        <input id={inputId} type="file" multiple accept={area.accept} className="sr-only" onChange={(e) => {
          if (e.target.files) void add(e.target.files)
          e.target.value = ""
        }} />
      </label>

      {sending.length > 0 && (
        <ul className="mt-3 flex flex-col gap-2" aria-label="Wird hinzugefügt">
          {sending.map((s) => {
            const share = s.total ? s.done / s.total : 0
            return (
              <li key={s.id} className="flex flex-col gap-1">
                <span className="flex justify-between gap-2 text-micro text-ink-100">
                  <span className="truncate">{s.name}</span>
                  <span className="shrink-0 font-mono" data-tabular>{Math.round(share * 100)}%</span>
                </span>
                <span aria-hidden className="h-1 overflow-hidden rounded-full bg-white/[0.06]">
                  <span className="block h-full origin-left rounded-full bg-accent transition-transform duration-(--duration-feedback)" style={{ transform: `scaleX(${share})` }} />
                </span>
              </li>
            )
          })}
        </ul>
      )}

      <div className="mt-3">
        {items === null ? (
          <p className="text-sm text-ink-300">Lädt…</p>
        ) : items.length === 0 ? (
          <Empty>Noch nichts hier.</Empty>
        ) : (
          <ul className="flex flex-col divide-y divide-line-100">
            {items.map((it) => (
              <li key={it.file} className="flex items-center gap-2 py-2">
                <area.icon size={16} aria-hidden className="shrink-0 text-ink-300" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-ink-100" title={it.name}>{it.name}</span>
                  <span className="block font-mono text-label text-ink-300" data-tabular>{mb(it.size)} · {fmtDate(it.modified, false)}</span>
                </span>
                <button type="button" className="btn-quiet press size-11 shrink-0 px-0 text-alert-text" aria-label={`${it.name} löschen`} onClick={() => void remove(it)}>
                  <Trash2 size={16} aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {dir && <p className="mt-3 text-micro break-all text-ink-300">{dir}</p>}
    </Panel>
  )
}
