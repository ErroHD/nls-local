import type { Orientation, Word } from '../../shared/types'
import { capStyleLine, entryTags, keywordIndex, type ResolvedCaptionStyle } from './styles'

export interface AssOptions {
  position: 'center' | 'lower'
  hook: string
  hookDuration: number
  maxWords: number
  /** Longest caption line in characters, spaces included; missing = no limit. */
  maxChars?: number
  /** Missing = portrait (1080×1920 canvas). */
  orientation?: Orientation
  /** Output-time ranges without captions; a word whose middle falls inside one is left out. */
  hide?: [number, number][]
  /** A house preset (small, 68 % height, one keyword); missing = classic. */
  style?: ResolvedCaptionStyle
  /** Burned-in motion-graphics cards ('ass' mode); they replace the plain hook. */
  cards?: AssCards
}

/** Extra styles and Dialogue lines merged into the same file. */
export interface AssCards {
  styles: string[]
  events: string[]
}

const WHITE = '&H00FFFFFF&'
const YELLOW = '&H004DE1FF&'
/** #2EE86B — money words light up green instead of yellow. */
const GREEN = '&H006BE82E&'
/** Scale pop: the word lands at 120 % and settles to 100 % over 120 ms from its own start. */
const POP = '\\fscx120\\fscy120\\t(0,120,\\fscx100\\fscy100)'
const UNPOP = '\\fscx100\\fscy100'
const isMoneyWord = (t: string) => /\d|€|euro/i.test(t)
const pad2 = (n: number) => String(n).padStart(2, '0')

export function assTime(s: number): string {
  const cs = Math.max(0, Math.round(s * 100))
  const h = Math.floor(cs / 360000)
  const m = Math.floor(cs / 6000) % 60
  const sec = Math.floor(cs / 100) % 60
  return `${h}:${pad2(m)}:${pad2(sec)}.${pad2(cs % 100)}`
}

export function clean(t: string): string {
  return t.replace(/[{}]/g, '').replace(/\\/g, '/').replace(/\r?\n/g, ' ').trim()
}

/**
 * Words per caption group. Portrait: three big words, TikTok style. Landscape: a wider line that
 * the smart wrap folds into at most two rows of the lower third (about 25 characters per row at 72 px).
 */
export const CAPTION_LAYOUT: Record<Orientation, { maxWords: number; maxChars: number }> = {
  portrait: { maxWords: 3, maxChars: Infinity },
  landscape: { maxWords: 7, maxChars: 42 },
}

export function groupLines(words: Word[], maxWords: number, maxGap = 0.6, maxChars = Infinity): Word[][] {
  const lines: Word[][] = []
  let cur: Word[] = []
  let chars = 0
  for (const word of words) {
    const prev = cur.at(-1)
    const breakHere =
      prev &&
      (cur.length >= maxWords || chars + 1 + word.text.length > maxChars || /[.!?,;:]$/.test(prev.text) || word.start - prev.end > maxGap)
    if (breakHere) {
      lines.push(cur)
      cur = []
      chars = 0
    }
    chars += (cur.length ? 1 : 0) + word.text.length
    cur.push(word)
  }
  if (cur.length) lines.push(cur)
  return lines
}

/** The ASS canvas; libass scales it to the video, so the preview at half size looks the same. */
export function assCanvas(orientation: Orientation = 'portrait'): { w: number; h: number } {
  return orientation === 'landscape' ? { w: 1920, h: 1080 } : { w: 1080, h: 1920 }
}

function header(position: AssOptions['position'], orientation: Orientation, extraStyles: string[] = [], capLine?: string): string {
  const { w, h } = assCanvas(orientation)
  const wide = orientation === 'landscape'
  // Alignment 5 = middle centre, 2 = bottom centre (above TikTok's own UI with MarginV 420).
  // 16:9 has no app UI over it: captions sit low in the lower third, 72 px on a 1080 px canvas.
  const place = position === 'center' ? (wide ? '5,120,120,0' : '5,80,80,0') : wide ? '2,120,120,70' : '2,80,80,420'
  const cap = `${wide ? 72 : 96},&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,${wide ? 5 : 6},0,${place}`
  const hook = wide
    ? '60,&H00FFFFFF,&H00FFFFFF,&H00000000,&HCC000000,0,0,0,0,100,100,0,0,3,16,0,8,160,160,80'
    : '72,&H00FFFFFF,&H00FFFFFF,&H00000000,&HCC000000,0,0,0,0,100,100,0,0,3,18,0,8,90,90,260'
  return [
    '[Script Info]',
    'ScriptType: v4.00+',
    `PlayResX: ${w}`,
    `PlayResY: ${h}`,
    // 0 = smart wrap: long hooks and wide words break inside the 80 px margins instead of clipping.
    'WrapStyle: 0',
    'ScaledBorderAndShadow: yes',
    '',
    '[V4+ Styles]',
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
    capLine ?? `Style: Cap,Arial Black,${cap},1`,
    `Style: Hook,Arial Black,${hook},1`,
    ...extraStyles,
    '',
    '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
  ].join('\n')
}

/** House presets: captions at most this wide (portrait, 1080 canvas) and at 68 % of the height. */
const STYLED_WIDTH = 520
const STYLED_WIDTH_WIDE = 900
const STYLED_Y = 0.68
const STYLED_Y_WIDE = 0.8

function styledEvents(words: Word[], style: ResolvedCaptionStyle, position: AssOptions['position'], orientation: Orientation): string[] {
  const { w, h } = assCanvas(orientation)
  const x = w / 2
  const y = position === 'center' ? h / 2 : Math.round(h * (orientation === 'landscape' ? STYLED_Y_WIDE : STYLED_Y))
  const tags = entryTags(style, x, y)
  const out: string[] = []
  const groups = groupLines(words, 4, 0.6, style.maxChars)
  groups.forEach((g, gi) => {
    const last = g[g.length - 1]
    const next = groups[gi + 1]?.[0]
    const end = next && next.start - last.end < 0.6 ? next.start : last.end
    const texts = g.map((x) => (style.upper ? clean(x.text).toLocaleUpperCase('de-DE') : clean(x.text)))
    const mark = (k: number) => texts.map((t, i) => (i === k ? `${style.keywordTag}${t}${style.keywordEnd}` : t)).join(' ')
    if (style.anim === 'karaoke') {
      g.forEach((word, k) => out.push(`Dialogue: 0,${assTime(word.start)},${assTime(k < g.length - 1 ? g[k + 1].start : end)},Cap,,0,0,0,,${tags}${mark(k)}`))
    } else {
      out.push(`Dialogue: 0,${assTime(g[0].start)},${assTime(end)},Cap,,0,0,0,,${tags}${mark(keywordIndex(g.map((x) => x.text)))}`)
    }
  })
  return out
}

export function buildAss(words: Word[], opts: AssOptions): string {
  const events: string[] = []
  const hook = clean(opts.hook)
  if (hook && !opts.cards) events.push(`Dialogue: 1,${assTime(0)},${assTime(opts.hookDuration)},Hook,,0,0,0,,${hook}`)
  const hidden = (x: Word) => (opts.hide ?? []).some(([s, e]) => (x.start + x.end) / 2 >= s && (x.start + x.end) / 2 < e)
  const shown = words.filter((x) => !hidden(x))
  const orientation = opts.orientation ?? 'portrait'
  if (opts.style) {
    events.push(...styledEvents(shown, opts.style, opts.position, orientation))
    if (opts.cards) events.push(...opts.cards.events)
    const { w } = assCanvas(orientation)
    const margin = (w - (orientation === 'landscape' ? STYLED_WIDTH_WIDE : STYLED_WIDTH)) / 2
    return `${header(opts.position, orientation, opts.cards?.styles, capStyleLine(opts.style, margin))}\n${events.join('\n')}\n`
  }
  for (const line of groupLines(shown, opts.maxWords, 0.6, opts.maxChars)) {
    const texts = line.map((x) => clean(x.text).toLocaleUpperCase('de-DE'))
    line.forEach((word, k) => {
      const end = k < line.length - 1 ? line[k + 1].start : word.end
      const text = texts.map((t, i) => (i !== k ? t : isMoneyWord(word.text) ? `{\\c${GREEN}${POP}}${t}{\\c${WHITE}${UNPOP}}` : `{\\c${YELLOW}}${t}{\\c${WHITE}}`)).join(' ')
      events.push(`Dialogue: 0,${assTime(word.start)},${assTime(end)},Cap,,0,0,0,,${text}`)
    })
  }
  if (opts.cards) events.push(...opts.cards.events)
  return `${header(opts.position, opts.orientation ?? 'portrait', opts.cards?.styles)}\n${events.join('\n')}\n`
}
