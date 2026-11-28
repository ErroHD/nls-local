import type { Orientation } from '../../shared/types'
import { assCanvas, assTime, clean, type AssCards, type AssOptions } from './ass'
import type { CardEvent } from './cards'

/**
 * 'ass' mode: burns the hook card, the progress bar and the end card into the subtitles. Amounts
 * and chapter chips are left to the HTML overlay ('json' mode). Everything sits above the caption
 * band: hook in the upper third, end card in the middle (upper middle when captions are centred).
 * Landscape draws on the 1920×1080 canvas: a wider two-line hook card in a smaller size.
 */
const DARK = '&H101010&'
const HOOK_ANIM = String.raw`\fscx85\fscy85\t(0,150,\fscx100\fscy100)\fad(150,200)`
const BOUNCE = String.raw`\fscx0\fscy0\t(0,200,\fscx110\fscy110)\t(200,300,\fscx100\fscy100)`

const STYLES = [
  'Style: CardBox,Arial,20,&H00FFFFFF,&H00FFFFFF,&H00101010,&H00000000,0,0,0,0,100,100,0,0,1,0,0,7,0,0,0,1',
  'Style: CardText,Arial Black,76,&H00FFFFFF,&H00FFFFFF,&H00101010,&H00000000,0,0,0,0,100,100,0,0,1,0,0,5,0,0,0,1',
]

const LAYOUT = {
  portrait: { hookChars: 16, hookLines: 3, hookFs: '', lineH: 92, padH: 72, boxW: 920, ctaFs: 64, ctaBudget: 900, ctaMaxW: 1000, ctaY: { lower: 960, center: 640 } },
  landscape: { hookChars: 28, hookLines: 2, hookFs: String.raw`\fs64`, lineH: 78, padH: 60, boxW: 1440, ctaFs: 56, ctaBudget: 1300, ctaMaxW: 1500, ctaY: { lower: 540, center: 300 } },
}

/** '#RRGGBB' → ASS override colour '&HBBGGRR&'. */
export function assColour(hex: string): string {
  const h = hex.replace('#', '').toUpperCase()
  return `&H${h.slice(4, 6)}${h.slice(2, 4)}${h.slice(0, 2)}&`
}

function roundRect(w: number, h: number, r: number): string {
  return `m ${r} 0 l ${w - r} 0 b ${w} 0 ${w} 0 ${w} ${r} l ${w} ${h - r} b ${w} ${h} ${w} ${h} ${w - r} ${h} l ${r} ${h} b 0 ${h} 0 ${h} 0 ${h - r} l 0 ${r} b 0 0 0 0 ${r} 0`
}

/** Greedy word wrap with our own breaks, so the box height is known; overflow ends in an ellipsis. */
export function wrapText(text: string, maxChars: number, maxLines: number): string[] {
  const lines: string[] = []
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const last = lines.at(-1)
    if (last !== undefined && (last + ' ' + word).length <= maxChars) lines[lines.length - 1] = `${last} ${word}`
    else lines.push(word)
  }
  if (lines.length <= maxLines) return lines
  const kept = lines.slice(0, maxLines)
  kept[maxLines - 1] = `${kept[maxLines - 1]}…`
  return kept
}

const dlg = (layer: number, e: { start: number; end: number }, style: string, text: string) =>
  `Dialogue: ${layer},${assTime(e.start)},${assTime(e.end)},${style},,0,0,0,,${text}`

export function cardsAss(events: CardEvent[], position: AssOptions['position'], orientation: Orientation = 'portrait'): AssCards {
  const { w: W, h: H } = assCanvas(orientation)
  const L = LAYOUT[orientation]
  const out: string[] = []
  for (const e of events) {
    if (e.type === 'hook') {
      const lines = wrapText(clean(e.text), L.hookChars, L.hookLines)
      if (!lines.length) continue
      const y = Math.round(H * (0.25 + e.offset))
      const boxH = lines.length * L.lineH + L.padH
      out.push(dlg(2, e, 'CardBox', `{\\an5\\pos(${W / 2},${y})\\p1\\c${DARK}\\alpha&H40&${HOOK_ANIM}}${roundRect(L.boxW, boxH, 36)}{\\p0}`))
      out.push(dlg(3, e, 'CardText', `{\\an5\\pos(${W / 2},${y})${L.hookFs}${HOOK_ANIM}}${lines.join('\\N')}`))
    } else if (e.type === 'progress') {
      out.push(dlg(5, e, 'CardBox', `{\\an7\\pos(0,0)\\p1\\c${DARK}\\alpha&H66&}m 0 0 l ${W} 0 l ${W} 10 l 0 10{\\p0}`))
      out.push(dlg(6, e, 'CardBox', `{\\an7\\pos(0,0)\\p1\\c${assColour(e.accent)}\\clip(0,0,0,8)\\t(\\clip(0,0,${W},8))}m 0 0 l ${W} 0 l ${W} 8 l 0 8{\\p0}`))
    } else if (e.type === 'cta') {
      const text = clean(e.text)
      if (!text) continue
      const fs = Math.min(L.ctaFs, Math.floor(L.ctaBudget / (text.length * 0.68)))
      const w = Math.min(L.ctaMaxW, Math.round(text.length * fs * 0.68 + 96))
      const h = Math.round(fs * 1.6)
      const y = L.ctaY[position]
      out.push(dlg(7, e, 'CardBox', `{\\an5\\pos(${W / 2},${y})\\p1\\c${assColour(e.accent)}\\bord3\\3c${DARK}${BOUNCE}}${roundRect(w, h, Math.round(h / 2))}{\\p0}`))
      out.push(dlg(8, e, 'CardText', `{\\an5\\pos(${W / 2},${y})\\fs${fs}\\c${DARK}${BOUNCE}}${text}`))
    }
  }
  return { styles: STYLES, events: out }
}
