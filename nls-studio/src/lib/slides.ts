import "@fontsource/tiktok-sans/600.css"
import "@fontsource/tiktok-sans/700.css"
import "@fontsource/tiktok-sans/800.css"
import "@fontsource/libre-baskerville/700.css"
import "@fontsource/noto-color-emoji/400.css"
import { drawViralSlide, SLIDE_SIZES, type FaceBox, type SlidePosition, type SlideRatio } from "../../shared/slideLayout.js"

export { lintViral, slideLines, SLIDE_SIZES, type SlidePosition, type SlideRatio } from "../../shared/slideLayout.js"
export { SLIDE_STYLE_IDS, SLIDE_STYLES, type SlideStyleId } from "../../shared/slideStyles.js"

export type SlideKind = "viral" | "deep" | "normal" | "?"
/** One slideshow. A slide may hold several lines ("Platz 4: Trading\n\n❌ hohes Startkapital…"). */
export type Slideshow = { n: number; kind: SlideKind; slides: string[]; caption: string }

/** Parses the format the slideshow prompts ask for:
 *    Video 1 (viral)
 *    1. Platz 4: Trading
 *    .
 *    ❌ hohes Startkapital
 *    2. Zweite Slide
 *    Caption: Kurzer Satz #a #b #c
 *  Unnumbered lines after a slide are more lines of that slide; a line with only "." is an empty line.
 *  Tolerant of markdown bold, blank lines and "Slide 1:" style numbering. */
export function parseSlideshows(raw: string): Slideshow[] {
  const out: Slideshow[] = []
  let cur: Slideshow | null = null
  for (const rawLine of raw.replace(/\r/g, "").split("\n")) {
    const line = rawLine.replace(/^\s*(?:#{1,6}\s+|>\s*)+/, "").replace(/\*\*/g, "").replace(/^\*\s+/, "").trim()
    if (!line) continue
    const head = line.match(/^video\s*(\d+)\s*[([–-]?\s*(viral|deep|normal)?/i)
    if (head && /^video\s*\d+/i.test(line)) {
      cur = { n: Number(head[1]), kind: (head[2] || "?").toLowerCase() as SlideKind, slides: [], caption: "" }
      out.push(cur)
      continue
    }
    if (!cur) continue
    const cap = line.match(/^caption\s*:\s*(.*)$/i)
    if (cap) {
      cur.caption = cap[1].trim()
      continue
    }
    const slide = line.match(/^(?:slide\s*)?\d{1,2}\s*[.):]\s+(.+)$/i)
    if (slide && !cur.caption) cur.slides.push(slide[1].trim())
    else if (cur.caption) {
      if (line.startsWith("#")) cur.caption += " " + line
    } else if (cur.slides.length) cur.slides[cur.slides.length - 1] += "\n" + (line === "." ? "" : line)
  }
  for (const s of out) s.slides = s.slides.map((t) => t.replace(/\n+$/, ""))
  return out.filter((s) => s.slides.length > 0)
}

export const W = 1080
/** Default height: 3:4 (1080x1440), what an iPhone shoots and the reference posts. */
export const H = SLIDE_SIZES["3:4"].h

export async function ensureSlideFont(): Promise<void> {
  try {
    await Promise.all([
      ...[600, 700, 800].map((w) => document.fonts.load(`${w} 50px "TikTok Sans"`, "Platz äöüß")),
      document.fonts.load(`700 50px "Libre Baskerville"`, "Platz äöüß"),
      document.fonts.load(`50px "Noto Color Emoji"`, "🚨❌✅🏆"),
    ])
  } catch {
    /* system fallback is fine */
  }
}

/** Draws one viral slide (shared/slideLayout.js, the same code the render PC uses): the photo as it is,
 *  white TikTok Sans with a thin black outline (or opts.style, shared/slideStyles.js), centred, off the face. */
export function drawSlide(
  canvas: HTMLCanvasElement,
  text: string,
  img: HTMLImageElement | null,
  opts: { dim: number; ratio?: SlideRatio; position?: SlidePosition; faces?: FaceBox[]; scale?: number; style?: string },
) {
  const size = SLIDE_SIZES[opts.ratio ?? "3:4"]
  const scale = opts.scale ?? 1
  canvas.width = Math.round(size.w * scale)
  canvas.height = Math.round(size.h * scale)
  const ctx = canvas.getContext("2d")!
  ctx.setTransform(scale, 0, 0, scale, 0, 0)
  drawViralSlide(ctx, text, img && img.naturalWidth ? img : null, { W: size.w, H: size.h, dim: opts.dim, position: opts.position ?? "auto", faces: opts.faces, style: opts.style })
}

export function canvasToPng(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  return new Promise((resolve, reject) =>
    canvas.toBlob(async (b) => (b ? resolve(new Uint8Array(await b.arrayBuffer())) : reject(new Error("Bild konnte nicht erzeugt werden"))), "image/png"),
  )
}

export function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error("Bild nicht lesbar"))
    img.src = url
  })
}
