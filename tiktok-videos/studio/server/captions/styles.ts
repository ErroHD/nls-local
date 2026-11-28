import { existsSync } from 'node:fs'
import path from 'node:path'
import type { CaptionStyle } from '../../shared/types'

/**
 * NLS house caption presets (erik-EFFEKTE.md S1–S6): small type (34–50 px on the 1080 px width),
 * at most 520 px wide, at 68 % of the frame height, 1–4 words, one coloured keyword. The worker
 * rotates them per video. 'classic' is the old big three-word TikTok look and needs no preset.
 */
export type CaptionAnim = 'slide' | 'karaoke' | 'bounce' | 'bar' | 'marker'

export interface CaptionPreset {
  /** Family name inside the font file. */
  font: string
  /** File looked for in the fonts folder (Google Fonts static TTF). */
  fontFile: string
  /** Installed on Windows; used when the file is missing. */
  fallback: string
  size: number
  bold: boolean
  upper: boolean
  /** Keyword colour, '#RRGGBB'. */
  keyword: string
  anim: CaptionAnim
  /** Characters per caption so two short rows fit in 520 px at this size. */
  maxChars: number
}

export const PRESETS: Record<Exclude<CaptionStyle, 'classic'>, CaptionPreset> = {
  'anton-yellow-slide': { font: 'Anton', fontFile: 'Anton-Regular.ttf', fallback: 'Impact', size: 50, bold: false, upper: true, keyword: '#FFD60A', anim: 'slide', maxChars: 24 },
  'poppins-green-karaoke': { font: 'Poppins', fontFile: 'Poppins-Bold.ttf', fallback: 'Segoe UI', size: 38, bold: true, upper: true, keyword: '#22C55E', anim: 'karaoke', maxChars: 22 },
  'montserrat-orange-bounce': { font: 'Montserrat Black', fontFile: 'Montserrat-Black.ttf', fallback: 'Arial Black', size: 40, bold: false, upper: false, keyword: '#FF8A1F', anim: 'bounce', maxChars: 22 },
  'barlow-red-bar': { font: 'Barlow Condensed', fontFile: 'BarlowCondensed-Bold.ttf', fallback: 'Bahnschrift', size: 46, bold: true, upper: false, keyword: '#EF4444', anim: 'bar', maxChars: 26 },
  'poppins-yellow-marker': { font: 'Poppins', fontFile: 'Poppins-Bold.ttf', fallback: 'Segoe UI', size: 40, bold: true, upper: false, keyword: '#FFD60A', anim: 'marker', maxChars: 24 },
}

/** A preset with its font resolved and its ASS keyword tag ready. */
export interface ResolvedCaptionStyle extends CaptionPreset {
  name: CaptionStyle
  /** Override block that starts the keyword; unique per preset so tests can count it. */
  keywordTag: string
  /** Override block that ends it again (no \r, which would also undo an entry animation). */
  keywordEnd: string
}

const bgr = (hex: string) => {
  const h = hex.replace('#', '').toUpperCase()
  return `&H${h.slice(4, 6)}${h.slice(2, 4)}${h.slice(0, 2)}&`
}
const DARK = '&H101010&'

function keywordEnd(p: CaptionPreset): string {
  if (p.anim === 'marker') return String.raw`{\1c&HFFFFFF&\3c&H000000&\bord3}`
  if (p.anim === 'karaoke') return String.raw`{\3c&H000000&\bord3}`
  return String.raw`{\1c&HFFFFFF&}`
}

function keywordTag(p: CaptionPreset): string {
  // marker / karaoke: dark or white text on a thick keyword-coloured outline reads as a box
  if (p.anim === 'marker') return `{\\1c${DARK}\\3c${bgr(p.keyword)}\\bord10}`
  if (p.anim === 'karaoke') return `{\\3c${bgr(p.keyword)}\\bord9}`
  return `{\\1c${bgr(p.keyword)}}`
}

/** The preset for a project, its real face only when the file is in `fontsDir`; undefined = classic. */
export function captionStyle(name: CaptionStyle | undefined, fontsDir: string | null): ResolvedCaptionStyle | undefined {
  if (!name || name === 'classic') return undefined
  const p = PRESETS[name]
  const real = fontsDir !== null && existsSync(path.join(fontsDir, p.fontFile))
  return { ...p, name, font: real ? p.font : p.fallback, keywordTag: keywordTag(p), keywordEnd: keywordEnd(p) }
}

const STOP = new Set(
  'aber alle also auch bei bin bis dann das dass dein deine dem den der des die dies diese dieser doch eine einem einen einer eines habe haben hatte ich ihr ihre immer jetzt kann mein meine mich mir mit nach nicht noch oder schon sein sich sind und uns von war waren was weil wenn wie wir wird wurde zum zur'.split(' '),
)
const letters = (t: string) => t.replace(/[^\p{L}\p{N}€]/gu, '')

/** The word to colour: an amount first, else the longest content word of 4+ letters; -1 = none. */
export function keywordIndex(words: string[]): number {
  const money = words.findIndex((t) => /\d|€|euro/i.test(t))
  if (money >= 0) return money
  let best = -1
  words.forEach((t, i) => {
    const l = letters(t)
    if (l.length >= 4 && !STOP.has(l.toLocaleLowerCase('de-DE')) && (best < 0 || l.length > letters(words[best]).length)) best = i
  })
  return best
}

/** Override tags that place and animate one caption at (x, y). */
export function entryTags(p: ResolvedCaptionStyle, x: number, y: number): string {
  if (p.anim === 'slide') return `{\\an5\\move(${x},${y + 28},${x},${y},0,160)\\fad(80,0)}`
  if (p.anim === 'bounce') return `{\\an5\\pos(${x},${y})\\fscx70\\fscy70\\t(0,110,\\fscx112\\fscy112)\\t(110,200,\\fscx100\\fscy100)}`
  if (p.anim === 'karaoke') return `{\\an5\\pos(${x},${y})}`
  return `{\\an5\\pos(${x},${y})\\fad(80,0)}`
}

/** The Cap style line: bar = an opaque dark box (BorderStyle 3), the rest a thin dark outline. */
export function capStyleLine(p: ResolvedCaptionStyle, marginLR: number): string {
  const box = p.anim === 'bar'
  // opaque: libass draws one box per text run, and see-through boxes would overlap darker at the keyword
  const outline = box ? '&H00181818' : '&H00000000'
  return `Style: Cap,${p.font},${p.size},&H00FFFFFF,&H00FFFFFF,${outline},&H00000000,${p.bold ? -1 : 0},0,0,0,100,100,0,0,${box ? 3 : 1},${box ? 12 : 3},0,5,${marginLR},${marginLR},0,1`
}
