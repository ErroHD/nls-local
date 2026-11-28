import { useEffect, useRef } from 'react'
import { ambient, type AmbientSource } from '@/lib/ambient'

/* The footage is reduced to a 12×7 colour field and drawn onto a 48×27 canvas
   that CSS stretches over the viewport. Two bilinear upscales give the soft
   field without a CSS blur, so nothing expensive runs while it crossfades. */
const FIELD_W = 12
const FIELD_H = 7
const W = 48
const H = 27
/* A frame this dark (a fade from black) would switch the light off. */
const TOO_DARK = 20
/* Lifting a near-black frame further only amplifies sensor noise. */
const MAX_GAIN = 4
const SATURATION = 1.35

function capOf(): number {
  const v = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ambient-cap'))
  return Number.isFinite(v) ? v : 128
}

function size(src: AmbientSource): [number, number] {
  return src instanceof HTMLVideoElement ? [src.videoWidth, src.videoHeight] : [src.naturalWidth, src.naturalHeight]
}

const canvas = (w: number, h: number) => Object.assign(document.createElement('canvas'), { width: w, height: h })

function copy(to: HTMLCanvasElement, from: HTMLCanvasElement) {
  const ctx = to.getContext('2d')
  if (!ctx) return
  ctx.globalCompositeOperation = 'copy'
  ctx.drawImage(from, 0, 0)
  ctx.globalCompositeOperation = 'source-over'
}

/** Draws `src` into `out` as an exposure-capped colour field. False when the frame is unusable. */
function paintField(out: HTMLCanvasElement, field: HTMLCanvasElement, src: AmbientSource, cap: number): boolean {
  const [sw, sh] = size(src)
  const fctx = field.getContext('2d')
  const ctx = out.getContext('2d', { willReadFrequently: true })
  if (!sw || !sh || !fctx || !ctx) return false
  const scale = Math.max(W / sw, H / sh)
  const cw = W / scale
  const ch = H / scale
  fctx.imageSmoothingQuality = 'high'
  fctx.drawImage(src, (sw - cw) / 2, (sh - ch) / 2, cw, ch, 0, 0, FIELD_W, FIELD_H)
  ctx.imageSmoothingQuality = 'high'
  ctx.globalCompositeOperation = 'copy'
  ctx.drawImage(field, 0, 0, W, H)
  ctx.globalCompositeOperation = 'source-over'
  let image: ImageData
  try {
    image = ctx.getImageData(0, 0, W, H)
  } catch {
    /* Unreadable pixels: no exposure to measure, so dim as if the frame were white. */
    ctx.fillStyle = `rgb(0 0 0 / ${1 - cap / 255})`
    ctx.fillRect(0, 0, W, H)
    return true
  }
  const px = image.data
  let max = 0
  for (let i = 0; i < px.length; i += 4) {
    /* A touch more colour than the footage, pushed away from its own grey. */
    const y = 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]
    for (let c = 0; c < 3; c++) {
      px[i + c] = Math.max(0, Math.min(255, y + (px[i + c] - y) * SATURATION))
      max = Math.max(max, px[i + c])
    }
  }
  if (max < TOO_DARK) return false
  /* Auto exposure: the brightest channel lands exactly on the cap. Dark rooms
     still glow; bright ones never exceed what smoked-glass.css and the token
     verifier assume. */
  const gain = Math.min(MAX_GAIN, cap / max)
  for (let i = 0; i < px.length; i += 4) for (let c = 0; c < 3; c++) px[i + c] = Math.min(cap, px[i + c] * gain)
  ctx.putImageData(image, 0, 0)
  return true
}

/**
 * A surface the light falls on. A base layer stays opaque and a top layer
 * fades in over it, then hands its picture down. Fading two layers against
 * each other would dip through the ground at the midpoint, and a playing
 * video would pulse.
 *
 * `cap` overrides the room's --ambient-cap. Only pass it where no text can
 * ever sit on the light: the cap is what keeps text over glass legible.
 */
export function LightField({ className, cap: ceiling }: { className: string; cap?: number }) {
  const baseRef = useRef<HTMLCanvasElement>(null)
  const topRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const base = baseRef.current
    const top = topRef.current
    if (!base || !top) return
    const cap = ceiling ?? capOf()
    const field = canvas(FIELD_W, FIELD_H)
    const next = canvas(W, H)
    let lit = false
    let fading = false

    const settle = () => {
      if (!fading) return
      copy(base, top)
      top.style.transition = 'none'
      top.style.opacity = '0'
      fading = false
    }

    const detach = ambient.attach((src) => {
      if (!paintField(next, field, src, cap)) return
      if (!lit) {
        copy(base, next)
        base.style.opacity = '1'
        lit = true
        return
      }
      settle()
      copy(top, next)
      top.style.transition = 'none'
      top.style.opacity = '0'
      void top.offsetWidth // commit opacity 0 before the transition comes back
      top.style.transition = ''
      top.style.opacity = '1'
      fading = true
    })
    top.addEventListener('transitionend', settle)
    return () => {
      detach()
      top.removeEventListener('transitionend', settle)
    }
  }, [ceiling])

  const layer = 'absolute inset-0 size-full opacity-0 transition-opacity duration-1000 ease-standard'
  return (
    <div aria-hidden className={`pointer-events-none overflow-hidden ${className}`}>
      <canvas ref={baseRef} width={W} height={H} className={layer} />
      <canvas ref={topRef} width={W} height={H} className={layer} />
    </div>
  )
}

/** Lights the room from a still until something moving takes over. */
export function useAmbientImage(url: string | null) {
  useEffect(() => {
    if (!url) return
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => ambient.show(img)
    img.src = url
    return () => {
      img.onload = null
    }
  }, [url])
}
