import { existsSync } from 'node:fs'
import { rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { cardsMode, projectCta, projectOrientation, projectSeed } from '../../shared/project'
import type { Project, Word } from '../../shared/types'
import { CAPTION_LAYOUT, type AssCards, type AssOptions } from '../captions/ass'
import { buildCardEvents, type CardEvent } from '../captions/cards'
import { cardsAss } from '../captions/cardsAss'
import { captionStyle } from '../captions/styles'
import { filterPath } from './filters'
import type { SfxEvent } from './sfxPlan'

/** `clip.mp4` → `clip.cards.json`, next to the render. */
export function cardsFileName(outFile: string): string {
  return `${path.basename(outFile).replace(/\.mp4$/i, '')}.cards.json`
}

export function projectCardEvents(p: Project, sentences: { start: number; end: number; text: string }[], total: number): CardEvent[] {
  return buildCardEvents({ sentences, total, seed: projectSeed(p), hook: p.hook, cta: projectCta(p) })
}

/** The cards to burn into the subtitles: only in 'ass' mode. */
export function assCardsFor(p: Project, events: CardEvent[]): AssCards | undefined {
  return cardsMode(p) === 'ass' ? cardsAss(events, p.captions.position, projectOrientation(p)) : undefined
}

/** Subtitle options for both formats: caption layout and canvas follow the project's orientation. */
export function subtitleOptions(p: Project, events: CardEvent[], fontsDir?: string): AssOptions {
  const orientation = projectOrientation(p)
  const style = captionStyle(p.captions.style, fontsDir ?? null)
  return { position: p.captions.position, hook: p.hook, hookDuration: 3, ...CAPTION_LAYOUT[orientation], orientation, hide: p.captions.hide, style, cards: assCardsFor(p, events) }
}

/** The ass filter for a script in `work`; points libass at the fonts folder when there is one. */
export function assFilter(work: string, fontsDir?: string): string {
  if (!fontsDir || !existsSync(fontsDir)) return 'ass=subs.ass'
  const rel = path.relative(work, fontsDir)
  // Same drive: a relative path needs no drive-colon escape; otherwise escape the absolute one.
  return `ass=subs.ass:fontsdir=${path.isAbsolute(rel) ? filterPath(fontsDir) : rel.split(path.sep).join('/')}`
}

const ms = (n: number) => Math.round(n * 1000) / 1000

export interface CardsMeta {
  duration: number
  width: number
  height: number
  /** Spoken sentences in output time, with the project's sentence ids. */
  sentences: { id: string; start: number; end: number; text: string }[]
  /** The caption words in output time. */
  words: Word[]
  /** The sound effects already mixed into the render. */
  sfx: SfxEvent[]
}

/**
 * 'json' mode: writes the timeline next to the finished render for the HTML overlay:
 * `{ duration, width, height, orientation, seed, events, sentences, words, wordTiming, sfx }`, all
 * times in output seconds. Whisper (ffmpeg filter) only times sentences, so word times are spread
 * by letter count — the same times the burned captions use (`wordTiming: 'estimated'`).
 * Other modes remove a stale file a previous 'json' render left under that name.
 */
export async function exportCards(p: Project, events: CardEvent[], outFile: string, meta: CardsMeta): Promise<void> {
  const file = path.join(path.dirname(outFile), cardsFileName(outFile))
  if (cardsMode(p) !== 'json') return rm(file, { force: true })
  const json = {
    duration: ms(meta.duration),
    width: meta.width,
    height: meta.height,
    orientation: projectOrientation(p),
    seed: projectSeed(p),
    events: events.map((e) => ({ ...e, start: ms(e.start), end: ms(e.end) })),
    sentences: meta.sentences.map((s) => ({ id: s.id, start: ms(s.start), end: ms(s.end), text: s.text })),
    words: meta.words.map((w) => ({ start: ms(w.start), end: ms(w.end), text: w.text })),
    wordTiming: 'estimated',
    sfx: meta.sfx.map((s) => ({ t: ms(s.at), role: s.role, file: path.basename(s.path), dur: ms(s.maxSeconds) })),
  }
  await writeFile(file, `${JSON.stringify(json, null, 2)}\n`)
}
