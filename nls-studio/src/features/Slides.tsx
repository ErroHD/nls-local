import { useEffect, useMemo, useRef, useState } from "react"
import { zipSync } from "fflate"
import { Download, ExternalLink, ImagePlus, Music, Sparkles, X } from "lucide-react"
import { api } from "@/lib/api"
import { canvasToPng, drawSlide, ensureSlideFont, lintViral, loadImage, parseSlideshows, type SlidePosition, type SlideRatio, type Slideshow } from "@/lib/slides"
import { SLIDE_PROMPT, SLIDE_PROMPT_LEGACY } from "@/data/slidePrompt"
import { SLIDE_SOUNDS, type SlideSound } from "@/data/slideSounds"
import { Area, Badge, CopyButton, Empty, PageHead, Panel } from "@/components/ui"
import { useToast } from "@/components/toast"
import { useData } from "@/lib/data"
import { store as dataStore } from "@/lib/store"

// v2: the viral-only prompt replaced Benya's mixed one (2026-11-18); an edited old prompt must not hide the new default
const PROMPT_KEY = "nls-slide-prompt-v2"
const RESULT_KEY = "nls-slide-result"
const SOUND_KEY = "nls-slide-sound"

function stored(key: string, fallback: string): string {
  try {
    return localStorage.getItem(key) ?? fallback
  } catch {
    return fallback
  }
}
function store(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* private mode */
  }
}

type Pic = { url: string; name: string; img: HTMLImageElement }
type Opts = { dim: number; ratio: SlideRatio; positions: Record<string, SlidePosition> }

export function Slides() {
  const toast = useToast()
  const [prompt, setPrompt] = useState(() => stored(PROMPT_KEY, SLIDE_PROMPT))
  const [raw, setRaw] = useState(() => stored(RESULT_KEY, ""))
  const [ai, setAi] = useState(false)
  const [busy, setBusy] = useState(false)
  const [pics, setPics] = useState<Pic[]>([])
  const [dim, setDim] = useState(0)
  const [ratio, setRatio] = useState<SlideRatio>("3:4")
  const [positions, setPositions] = useState<Record<string, SlidePosition>>({})
  const [soundId, setSoundId] = useState(() => stored(SOUND_KEY, ""))
  const shows = useMemo(() => parseSlideshows(raw), [raw])
  const sound = SLIDE_SOUNDS.find((s) => s.id === soundId) ?? null

  useEffect(() => {
    api.aiStatus().then((s) => setAi(s.configured), () => setAi(false))
    void ensureSlideFont()
  }, [])
  useEffect(() => () => pics.forEach((p) => URL.revokeObjectURL(p.url)), [pics])

  async function generate() {
    setBusy(true)
    try {
      const text = await api.slides(prompt)
      setRaw(text)
      store(RESULT_KEY, text)
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), "error")
    } finally {
      setBusy(false)
    }
  }

  async function addPics(files: FileList | null) {
    if (!files) return
    const next: Pic[] = []
    for (const f of Array.from(files).slice(0, 30)) {
      const url = URL.createObjectURL(f)
      try {
        next.push({ url, name: f.name, img: await loadImage(url) })
      } catch {
        URL.revokeObjectURL(url)
      }
    }
    setPics((p) => [...p, ...next])
  }

  const setPrompt2 = (v: string) => {
    setPrompt(v)
    store(PROMPT_KEY, v)
  }
  const opts: Opts = { dim, ratio, positions }
  const setPosition = (key: string, p: SlidePosition) => setPositions((all) => ({ ...all, [key]: p }))

  return (
    <>
      <PageHead
        title="Slideshows"
        sub="Texte, Fotos, fertige 3:4-Bilder. Sound in TikTok dazu."
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="1 · Texte holen">
          <details className="mb-3">
            <summary className="flex min-h-11 cursor-pointer list-none items-center text-sm text-accent">Prompt ansehen oder ändern</summary>
            <Area label="Prompt" rows={10} value={prompt} onChange={(e) => setPrompt2(e.target.value)} />
            <div className="mt-2 flex flex-wrap gap-x-4">
              {prompt !== SLIDE_PROMPT && (
                <button type="button" className="textlink text-sm" onClick={() => setPrompt2(SLIDE_PROMPT)}>
                  Viral-Prompt wiederherstellen
                </button>
              )}
              {prompt !== SLIDE_PROMPT_LEGACY && (
                <button type="button" className="textlink text-sm" onClick={() => setPrompt2(SLIDE_PROMPT_LEGACY)}>
                  Benyas alten Prompt laden (viral, deep, normal)
                </button>
              )}
            </div>
          </details>
          <div className="flex flex-wrap gap-2">
            {ai && (
              <button type="button" className="btn press" disabled={busy} onClick={() => void generate()}>
                <Sparkles size={16} aria-hidden /> {busy ? "Schreibt Slideshows…" : "Mit KI erzeugen"}
              </button>
            )}
            <CopyButton text={prompt} label="Prompt kopieren" primary={!ai} />
          </div>
          {!ai && <p className="mt-2 text-micro text-ink-300">Prompt kopieren, in Claude oder ChatGPT einfügen, Antwort unten einfügen.</p>}
          <Area
            className="mt-4"
            label="Antwort der KI"
            rows={6}
            value={raw}
            onChange={(e) => {
              setRaw(e.target.value)
              store(RESULT_KEY, e.target.value)
            }}
            placeholder={"Video 1 (viral)\n1. 🚨 Die Top 4 … für 2027: 🚨\n2. Platz 4: …\n.\n❌ …\nCaption: …"}
            hint={raw && !shows.length ? "Format nicht erkannt. Es muss mit „Video 1 (viral)“ und nummerierten Zeilen anfangen." : shows.length ? `${shows.length} Slideshows erkannt.` : undefined}
          />
        </Panel>

        <Panel title="2 · Bilder">
          <p className="mb-3 text-sm text-ink-300">iPhone-Fotos (3:4). Das erste kommt auf den Hook. Ohne Fotos: dunkel.</p>
          <label className="btn-quiet press cursor-pointer has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent">
            <ImagePlus size={16} aria-hidden /> Bilder wählen
            <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => void addPics(e.target.files)} />
          </label>
          {pics.length > 0 && (
            <ul className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-6">
              {pics.map((p, i) => (
                <li key={p.url} className="relative aspect-[3/4] overflow-hidden rounded-(--radius-media) ring-1 ring-line-200">
                  <img src={p.url} alt={p.name} className="size-full object-cover" />
                  {i === 0 && <span className="absolute inset-x-0 bottom-0 bg-ground/80 py-0.5 text-center text-label text-ink-100">Hook</span>}
                  <button
                    type="button"
                    aria-label={`${p.name} entfernen`}
                    className="absolute top-0 right-0 grid size-11 place-items-center text-ink-100 before:absolute before:top-1.5 before:right-1.5 before:size-7 before:rounded-full before:bg-ground/85 [&>svg]:relative"
                    onClick={() => setPics((all) => all.filter((x) => x !== p))}
                  >
                    <X size={14} aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1 text-sm text-ink-100">
              <span className="field-label" id="ratio-label">Format</span>
              <div className="flex gap-2" role="group" aria-labelledby="ratio-label">
                {(["3:4", "9:16"] as SlideRatio[]).map((r) => (
                  <button key={r} type="button" className="chip" aria-pressed={ratio === r} onClick={() => setRatio(r)}>
                    {r === "3:4" ? "3:4 (Standard)" : "9:16"}
                  </button>
                ))}
              </div>
            </div>
            <label className="flex flex-col gap-1 text-sm text-ink-100">
              <span className="field-label">Bild abdunkeln (Standard: aus)</span>
              <input type="range" min={0} max={0.7} step={0.05} value={dim} onChange={(e) => setDim(Number(e.target.value))} className="accent-(--color-accent-fill)" />
            </label>
          </div>
        </Panel>
      </div>

      <SoundPicker selected={soundId} onSelect={(id) => { setSoundId(id); store(SOUND_KEY, id) }} />

      <h2 className="field-label mt-8 mb-3">4 · Fertige Slideshows</h2>
      {shows.length === 0 ? (
        <Empty>Sobald oben eine Antwort steht, erscheinen hier die Bilder.</Empty>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            <DownloadAll shows={shows} pics={pics} opts={opts} sound={sound} />
            <SaveToBank shows={shows} />
          </div>
          <div className="mt-4 flex flex-col gap-4">
            {shows.map((s) => <ShowCard key={s.n} show={s} pics={pics} opts={opts} sound={sound} setPosition={setPosition} />)}
          </div>
        </>
      )}
    </>
  )
}

const posKey = (show: Slideshow, i: number) => `${show.n}-${i}`
function picFor(pics: Pic[], i: number): HTMLImageElement | null {
  return pics.length ? pics[i % pics.length].img : null
}

function soundNote(sound: SlideSound | null): string {
  if (!sound) return ""
  return [`Sound: ${sound.title} (${sound.author})`, `In TikTok hinzufügen: ${sound.link}`, sound.file ? `Datei: ${location.origin}${sound.file}` : ""].filter(Boolean).join("\n") + "\n"
}

async function renderShow(show: Slideshow, pics: Pic[], opts: Opts, sound: SlideSound | null): Promise<Record<string, Uint8Array>> {
  await ensureSlideFont()
  const c = document.createElement("canvas")
  const files: Record<string, Uint8Array> = {}
  for (let i = 0; i < show.slides.length; i++) {
    drawSlide(c, show.slides[i], picFor(pics, i), { dim: opts.dim, ratio: opts.ratio, position: opts.positions[posKey(show, i)] ?? "auto" })
    files[`${String(i + 1).padStart(2, "0")}.png`] = await canvasToPng(c)
  }
  files["caption.txt"] = new TextEncoder().encode(show.caption)
  if (sound) files["sound.txt"] = new TextEncoder().encode(soundNote(sound))
  return files
}

function save(name: string, data: Uint8Array) {
  const url = URL.createObjectURL(new Blob([data as BlobPart], { type: "application/zip" }))
  const a = document.createElement("a")
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

function DownloadAll({ shows, pics, opts, sound }: { shows: Slideshow[]; pics: Pic[]; opts: Opts; sound: SlideSound | null }) {
  const [busy, setBusy] = useState(false)
  return (
    <button
      type="button"
      className="btn press"
      disabled={busy}
      onClick={async () => {
        setBusy(true)
        const all: Record<string, Uint8Array> = {}
        for (const s of shows) for (const [k, v] of Object.entries(await renderShow(s, pics, opts, sound))) all[`video-${s.n}-${s.kind}/${k}`] = v
        save("slideshows.zip", zipSync(all, { level: 0 }))
        setBusy(false)
      }}
    >
      <Download size={16} aria-hidden /> {busy ? "Erzeuge Bilder…" : `Alle ${shows.length} als ZIP`}
    </button>
  )
}

const KIND_TONE = { viral: "accent", deep: "signal", normal: "ok", "?": "muted" } as const

function ShowCard({ show, pics, opts, sound, setPosition }: { show: Slideshow; pics: Pic[]; opts: Opts; sound: SlideSound | null; setPosition: (key: string, p: SlidePosition) => void }) {
  const [busy, setBusy] = useState(false)
  const hints = show.kind === "viral" ? lintViral(show.slides) : ["Kein virales Format: mit dem Viral-Prompt neu erzeugen"]
  return (
    <Panel title={`Video ${show.n}`} action={<Badge tone={KIND_TONE[show.kind]}>{show.kind === "?" ? "ohne Typ" : show.kind}</Badge>}>
      <div className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-2">
        {show.slides.map((text, i) => (
          <Thumb
            key={i}
            text={text}
            img={picFor(pics, i)}
            dim={opts.dim}
            ratio={opts.ratio}
            position={opts.positions[posKey(show, i)] ?? "auto"}
            onPosition={(p) => setPosition(posKey(show, i), p)}
            index={i + 1}
          />
        ))}
      </div>
      {hints.length > 0 && (
        <ul className="mt-2 flex flex-col gap-0.5 text-sm text-warn-text" aria-label="Hinweise zum Format">
          {hints.map((h) => <li key={h}>{h}</li>)}
        </ul>
      )}
      {show.caption && <p className="mt-2 text-sm text-ink-100"><span className="field-label mr-2">Caption</span>{show.caption}</p>}
      {sound && <p className="mt-1 text-sm text-ink-300"><span className="field-label mr-2">Sound</span>{sound.title} · {sound.author}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          className="btn-quiet press"
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            save(`video-${show.n}-${show.kind}.zip`, zipSync(await renderShow(show, pics, opts, sound), { level: 0 }))
            setBusy(false)
          }}
        >
          <Download size={16} aria-hidden /> {busy ? "Erzeuge…" : "Bilder als ZIP"}
        </button>
        {show.caption && <CopyButton text={show.caption} label="Caption kopieren" />}
      </div>
    </Panel>
  )
}

const POSITION_LABEL: Record<SlidePosition, string> = { auto: "Mitte", top: "Oben", middle: "Mitte", bottom: "Unten" }
const NEXT_POSITION: Record<SlidePosition, SlidePosition> = { auto: "top", top: "bottom", bottom: "middle", middle: "top" }

function Thumb({ text, img, dim, ratio, position, onPosition, index }: { text: string; img: HTMLImageElement | null; dim: number; ratio: SlideRatio; position: SlidePosition; onPosition: (p: SlidePosition) => void; index: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let live = true
    ensureSlideFont().then(() => live && ref.current && drawSlide(ref.current, text, img, { dim, ratio, position, scale: 0.25 }))
    return () => {
      live = false
    }
  }, [text, img, dim, ratio, position])
  return (
    <figure className="w-32 shrink-0 snap-start sm:w-36">
      <canvas
        ref={ref}
        className={`w-full rounded-(--radius-media) ring-1 ring-line-200 ${ratio === "3:4" ? "aspect-[3/4]" : "aspect-[9/16]"}`}
        role="img"
        aria-label={`Slide ${index}: ${text.replace(/\n+/g, " · ")}`}
      />
      <figcaption className="mt-1 flex items-center justify-between gap-1">
        <span className="font-mono text-label text-ink-300" data-tabular>{String(index).padStart(2, "0")}</span>
        <button
          type="button"
          className="textlink min-h-11 text-micro"
          aria-label={`Text auf Slide ${index}: ${POSITION_LABEL[position]}. Klicken zum Verschieben`}
          onClick={() => onPosition(NEXT_POSITION[position])}
        >
          Text {POSITION_LABEL[position].toLowerCase()}
        </button>
      </figcaption>
    </figure>
  )
}

type SoundGroup = "all" | SlideSound["group"]
const GROUP_LABEL: Record<SoundGroup, string> = { all: "Alle", own: "Eigene", original: "Originalton", licensed: "Lizenzierte Songs" }
const GROUP_NOTE: Record<SlideSound["group"], string> = {
  own: "Eigener Sound: Datei herunterladen oder in TikTok verwenden.",
  original: "Originalton eines anderen Users: nur in TikTok verwenden (Link öffnen, „Sound verwenden“).",
  licensed: "Lizenzierter Song: nur in TikTok hinzufügen.",
}

/** The sound library from our own accounts' slideshows (scripts/slideshow-library.mjs). Own sounds come as files;
 *  everything else as name + TikTok link, because those are licensed only inside TikTok. */
function SoundPicker({ selected, onSelect }: { selected: string; onSelect: (id: string) => void }) {
  const [group, setGroup] = useState<SoundGroup>("all")
  const [more, setMore] = useState(false)
  const list = SLIDE_SOUNDS.filter((s) => group === "all" || s.group === group)
  const shown = more ? list : list.slice(0, 8)
  const count = (g: SoundGroup) => (g === "all" ? SLIDE_SOUNDS.length : SLIDE_SOUNDS.filter((s) => s.group === g).length)
  return (
    <Panel className="mt-4" title="3 · Sound" action={<span className="text-micro text-ink-300" data-tabular>{SLIDE_SOUNDS.length} Sounds aus euren Slideshows</span>}>
      <p className="mb-3 max-w-prose text-sm text-ink-300">
        Sortiert nach den besten Aufrufen, mit denen der Sound bei euch lief. Der gewählte Sound landet als <span className="font-mono">sound.txt</span> im ZIP. In TikTok: Fotos hochladen, dann über „Sound hinzufügen“ den Link öffnen.
      </p>
      <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Sounds filtern">
        {(["all", "own", "original", "licensed"] as SoundGroup[]).map((g) => (
          <button key={g} type="button" className="chip" aria-pressed={group === g} onClick={() => setGroup(g)}>
            {GROUP_LABEL[g]} <span data-tabular>{count(g)}</span>
          </button>
        ))}
      </div>
      {list.length === 0 ? (
        <Empty>{group === "own" ? "Noch keine eigenen Sounds: alle Slideshows nutzen Sounds anderer User. Eigenen Sound posten, dann erscheint er hier." : "Keine Sounds in dieser Gruppe."}</Empty>
      ) : (
        <fieldset>
          <legend className="sr-only">Sound wählen</legend>
          <ul className="flex flex-col divide-y divide-line-200">
            {shown.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                <label className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3">
                  <input type="radio" name="slide-sound" className="size-4 shrink-0 accent-(--color-accent-fill)" checked={selected === s.id} onChange={() => onSelect(s.id)} />
                  <Music size={16} aria-hidden className="shrink-0 text-ink-300" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-ink-100">{s.title} · {s.author}</span>
                    <span className="block truncate text-micro text-ink-300">
                      <span data-tabular>{s.bestViews.toLocaleString("de-DE")}</span> Aufrufe · {s.uses}× genutzt{s.duration ? ` · ${s.duration} s` : ""} · {GROUP_NOTE[s.group]}
                    </span>
                  </span>
                </label>
                {s.file && (
                  <a className="textlink text-sm" href={s.file} download>
                    Datei
                  </a>
                )}
                <a className="textlink inline-flex min-h-11 items-center gap-1 text-sm" href={s.link} target="_blank" rel="noreferrer">
                  In TikTok <ExternalLink size={14} aria-hidden />
                </a>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex flex-wrap gap-x-4">
            {list.length > 8 && (
              <button type="button" className="textlink min-h-11 text-sm" onClick={() => setMore((m) => !m)}>
                {more ? "Weniger zeigen" : `Alle ${list.length} zeigen`}
              </button>
            )}
            {selected && (
              <button type="button" className="textlink min-h-11 text-sm" onClick={() => onSelect("")}>
                Keinen Sound mitgeben
              </button>
            )}
          </div>
        </fieldset>
      )}
    </Panel>
  )
}

/** Team only: store the recognised slideshows so the render PC can build slideshows on its own (it uses viral ones only). */
function SaveToBank({ shows }: { shows: Slideshow[] }) {
  const { isTeam } = useData()
  const toast = useToast()
  const [count, setCount] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    dataStore?.slideTextCount().then(setCount, () => setCount(null))
  }, [])
  if (!isTeam || !dataStore) return null
  const ok = shows.filter((sh) => sh.slides.length >= 3)
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        className="btn-quiet press"
        disabled={busy || ok.length === 0}
        onClick={async () => {
          setBusy(true)
          try {
            await dataStore!.saveSlideTexts(ok.map((sh) => ({ kind: sh.kind, slides: sh.slides.slice(0, 12), caption: sh.caption })))
            setCount(await dataStore!.slideTextCount())
            toast(`${ok.length} Slideshows in der Textbank gespeichert`)
          } catch (e) {
            toast(e instanceof Error ? e.message : String(e), "error")
          } finally {
            setBusy(false)
          }
        }}
      >
        In Textbank speichern
      </button>
      {count !== null && <span className="text-micro text-ink-300" data-tabular>{count} Texte in der Bank</span>}
    </span>
  )
}
