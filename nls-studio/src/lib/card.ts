import { callLine } from "./flow"

/** The booking card Benya gets with every new lead, drawn like Calendly's confirmation:
 *  event name, host, time line, time zone. Returns a PNG file ready to share. */
export async function bookingCard(p: { title: string; host: string; start: string; end: string | null }): Promise<File> {
  const W = 1000
  const H = 440
  const c = document.createElement("canvas")
  c.width = W
  c.height = H
  const ctx = c.getContext("2d")!
  try {
    await document.fonts.load('700 40px "Exo 2"')
  } catch {
    /* fallback font is fine */
  }

  ctx.fillStyle = "#f2f4f7"
  ctx.fillRect(0, 0, W, H)
  const x = 28
  const y = 28
  const w = W - 56
  const h = H - 56
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, 22)
  ctx.fillStyle = "#ffffff"
  ctx.fill()
  ctx.lineWidth = 2
  ctx.strokeStyle = "#d9dee6"
  ctx.stroke()

  const ink = "#3b4a63"
  const font = (wgt: number, px: number) => `${wgt} ${px}px "Exo 2", system-ui, sans-serif`
  ctx.fillStyle = ink
  ctx.font = font(700, 46)
  ctx.fillText(p.title || "Beratungscall", x + 44, y + 86)

  const rows: [string, string][] = [
    ["person", p.host || "NLS Coach"],
    ["calendar", callLine(p.start, p.end)],
    ["globe", "Mitteleuropäische Zeit"],
  ]
  let ry = y + 160
  for (const [icon, text] of rows) {
    drawIcon(ctx, icon, x + 60, ry - 12, ink)
    ctx.fillStyle = ink
    ctx.font = font(600, 30)
    const words = text.split(", ")
    if (icon === "calendar" && words.length > 1) {
      ctx.fillText(words[0] + ",", x + 104, ry)
      ctx.fillText(words.slice(1).join(", "), x + 104, ry + 40)
      ry += 40
    } else ctx.fillText(text, x + 104, ry)
    ry += 78
  }

  const blob = await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("Bild fehlgeschlagen"))), "image/png"))
  return new File([blob], "termin.png", { type: "image/png" })
}

function drawIcon(ctx: CanvasRenderingContext2D, kind: string, cx: number, cy: number, color: string) {
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = 3.2
  ctx.lineCap = "round"
  ctx.beginPath()
  if (kind === "person") {
    ctx.arc(cx, cy - 6, 8, 0, Math.PI * 2)
    ctx.moveTo(cx - 14, cy + 16)
    ctx.quadraticCurveTo(cx, cy - 2, cx + 14, cy + 16)
  } else if (kind === "calendar") {
    ctx.roundRect(cx - 14, cy - 12, 28, 28, 4)
    ctx.moveTo(cx - 14, cy - 2)
    ctx.lineTo(cx + 14, cy - 2)
    ctx.moveTo(cx - 7, cy - 17)
    ctx.lineTo(cx - 7, cy - 8)
    ctx.moveTo(cx + 7, cy - 17)
    ctx.lineTo(cx + 7, cy - 8)
  } else {
    ctx.arc(cx, cy + 1, 15, 0, Math.PI * 2)
    ctx.moveTo(cx - 15, cy + 1)
    ctx.lineTo(cx + 15, cy + 1)
    ctx.ellipse(cx, cy + 1, 7, 15, 0, 0, Math.PI * 2)
  }
  ctx.stroke()
  ctx.restore()
}

/** Phone: native share sheet with image + text (WhatsApp shows up there).
 *  Desktop: copy the image to the clipboard and open WhatsApp with the text filled in. */
export async function shareToBenya(file: File, text: string, waLink: string): Promise<"shared" | "copied" | "opened"> {
  const data = { files: [file], text }
  if (navigator.canShare?.(data)) {
    await navigator.share(data)
    return "shared"
  }
  let copied = false
  try {
    await navigator.clipboard.write([new ClipboardItem({ "image/png": file })])
    copied = true
  } catch {
    /* some browsers refuse images in the clipboard */
  }
  window.open(waLink, "_blank", "noopener")
  return copied ? "copied" : "opened"
}
