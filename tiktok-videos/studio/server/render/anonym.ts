import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import { projectOrientation, projectSeed } from '../../shared/project'
import type { Project, Quality, Shot } from '../../shared/types'
import { planShots } from '../analyze/broll'
import { buildPool } from '../analyze/run'
import { buildAss } from '../captions/ass'
import { splitWords } from '../captions/words'
import type { JobControl } from '../jobs/queue'
import { audioArgs, COMMON_VIDEO, frameSize, videoArgs } from './encoder'
import { concatCopy, runFfmpeg } from './ffmpeg'
import { fitChain, kenBurns } from './filters'
import { loudnormFilter, measureLoudness } from './loudness'
import { LEAD, mixAudio, TAIL } from './mix'
import type { RenderDeps } from './justcut'
import { anonymCues, pastClip, projectSfx } from './sfxPlan'
import { assFilter, exportCards, projectCardEvents, subtitleOptions } from './cardsOut'
import type { CardEvent } from '../captions/cards'

/** Cards on the output timeline: sentence times are relative to the trimmed voice, which starts after LEAD. */
export function anonymCards(p: Project): CardEvent[] {
  const spoken = p.analysis?.voiceoverDuration
  if (!spoken) throw new Error('Erst analysieren')
  return projectCardEvents(p, p.sentences.map((r) => ({ start: r.start + LEAD, end: r.end + LEAD, text: r.text })), LEAD + spoken + TAIL)
}

/** Frame counts per shot, rounded on the running total so 40 shots do not drift off the voiceover. */
export function shotFrames(shots: { duration: number }[], fps = 30): number[] {
  let acc = 0
  let done = 0
  return shots.map((s) => {
    acc += s.duration
    const n = Math.max(1, Math.round(acc * fps) - done)
    done += n
    return n
  })
}

/**
 * The shot list over the whole video. Sentences with `auto: false` and a `brollId` (a sentence plan
 * the worker or the user set) show that clip, even one outside the pool; the rest round-robin.
 */
export async function storyShots(p: Project, deps: RenderDeps): Promise<{ shots: Shot[]; total: number }> {
  const spoken = p.analysis?.voiceoverDuration
  if (!spoken) throw new Error('Erst analysieren')
  // Sentence times are relative to the trimmed voice, so cuts planned at sentence starts land
  // exactly LEAD seconds before each line once the voice is delayed by LEAD.
  const total = LEAD + spoken + TAIL
  const { pool } = await buildPool(p.anonym.poolIds, deps)
  const outside = [...new Set(p.sentences.flatMap((r) => (!r.auto && r.brollId && !p.anonym.poolIds.includes(r.brollId) ? [r.brollId] : [])))]
  const { pool: extra } = await buildPool(outside, deps)
  const { shots } = planShots(p.sentences, total, pool, { beat: p.anonym.beat, keywords: p.anonym.keywords, seed: projectSeed(p), extra })
  return { shots, total }
}

export async function renderAnonym(
  p: Project,
  quality: Quality,
  deps: RenderDeps,
  ctl: JobControl,
  work: string,
  outFile: string,
): Promise<number> {
  const a = p.analysis
  if (!a || a.format !== 'anonym' || !a.voiceoverDuration) throw new Error('Erst analysieren')
  const voiceoverId = p.anonym.voiceoverId
  if (!voiceoverId) throw new Error('Kein Voiceover ausgewählt')
  const spoken = a.voiceoverDuration
  const { shots, total } = await storyShots(p, deps)
  const frames = shotFrames(shots)
  const { w, h } = frameSize(quality, projectOrientation(p))

  ctl.phase('schneiden')
  const parts: string[] = []
  for (const [k, s] of shots.entries()) {
    const src = await deps.pathOf(s.sourceId)
    const n = frames[k]
    const out = `shot-${String(k).padStart(3, '0')}.mp4`
    const head =
      s.kind === 'image'
        ? ['-i', await deps.still(src), '-vf', kenBurns(w, h, n)]
        : ['-ss', s.start.toFixed(3), '-i', src, '-vf', `fps=30,${fitChain(w, h, (await deps.probe(src)).hdr)},tpad=stop_mode=clone:stop_duration=${(n / 30).toFixed(3)}`]
    await runFfmpeg([...head, '-an', '-frames:v', String(n), ...videoArgs(deps.encoder, 'intermediate'), ...COMMON_VIDEO, out], { cwd: work, signal: ctl.signal })
    parts.push(out)
    ctl.progress((k + 1) / shots.length)
  }
  await concatCopy(work, parts, 'broll.mp4')

  ctl.phase('rendern')
  const voiceWords = p.sentences.flatMap((r) => splitWords(r)).map((w) => ({ ...w, start: w.start + LEAD, end: w.end + LEAD }))
  const words = p.captions.enabled ? voiceWords : []
  const cards = anonymCards(p)
  await writeFile(path.join(work, 'subs.ass'), buildAss(words, subtitleOptions(p, cards, deps.fontsDir)))
  const music = p.music ? await deps.musicPath(p.music) : null
  const isPast = pastClip(p, deps.item)
  const cues = anonymCues(frames, shots.map((s) => isPast(s.sourceId)), p.sentences.map((r) => ({ start: r.start + LEAD, text: r.text })))
  const sfx = await projectSfx(p, deps.sfx, cues)
  await mixAudio({
    cwd: work,
    voice: await deps.pathOf(voiceoverId),
    voiceStart: a.voiceoverStart ?? 0,
    voiceDuration: spoken,
    lead: LEAD,
    tail: TAIL,
    music,
    sfx,
    out: 'mix.wav',
  })
  const loud = quality === 'final' ? `${loudnormFilter(await measureLoudness('mix.wav', work))},` : ''
  await writeFile(path.join(work, 'compose.txt'), `[0:v]${assFilter(work, deps.fontsDir)}[v];[1:a]${loud}aresample=48000[a]`)
  await runFfmpeg(
    ['-i', 'broll.mp4', '-i', 'mix.wav', '-/filter_complex', 'compose.txt', '-map', '[v]', '-map', '[a]', ...videoArgs(deps.encoder, quality), ...COMMON_VIDEO, ...audioArgs(quality), '-t', total.toFixed(3), '-movflags', '+faststart', outFile],
    { cwd: work, duration: total, signal: ctl.signal, onProgress: (f) => ctl.progress(f) },
  )
  const sentences = p.sentences.map((r) => ({ id: r.id, start: r.start + LEAD, end: r.end + LEAD, text: r.text }))
  await exportCards(p, cards, outFile, { duration: total, width: w, height: h, sentences, words: voiceWords, sfx })
  return total
}
