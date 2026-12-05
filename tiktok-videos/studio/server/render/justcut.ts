import { copyFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { projectOrientation } from '../../shared/project'
import type { Project, Quality, Range, Word } from '../../shared/types'
import type { MediaDeps } from '../analyze/run'
import { remapInterval, subtractRanges, totalLength } from '../analyze/cutlist'
import { buildAss } from '../captions/ass'
import { splitWords } from '../captions/words'
import type { JobControl } from '../jobs/queue'
import { audioArgs, COMMON_VIDEO, frameSize, videoArgs, type Encoder } from './encoder'
import { concatCopy, runFfmpeg } from './ffmpeg'
import { ensureProxy } from './proxy'
import { betweenExpr, fitChain, HALF_FRAME, snapToFrames } from './filters'
import { loudnormFilter, measureLoudness } from './loudness'
import { LEAD, mixAudio } from './mix'
import { justCutCues, pastClip, projectSfx } from './sfxPlan'
import { assFilter, exportCards, projectCardEvents, subtitleOptions } from './cardsOut'
import type { CardEvent } from '../captions/cards'
import type { SfxLibrary } from '../media/sfxLibrary'

export type RenderDeps = MediaDeps & {
  encoder: Encoder
  /** Absolute path of a file in the music folder, or null when it does not exist. */
  musicPath(name: string): Promise<string | null>
  /** The SFX files on disk; left out = render without sound effects. */
  sfx?: () => Promise<SfxLibrary>
  /** Folder with caption font files, handed to libass; left out = installed fonts only. */
  fontsDir?: string
  /** Cache folder of the Just Cut proxies (1080p / 30 fps of a take); left out = cut from the original. */
  proxyDir?: string
}

export interface TakePlan {
  id: string
  keeps: Range[]
  hdr: boolean
  offset: number
  length: number
}

const MIN_PIECE = 0.25

/** The finished soundtrack of a final render, written next to it before its picture: `<video>.sound.mp4`. */
export function soundFileFor(outFile: string): string {
  return outFile.replace(/\.mp4$/i, '') + '.sound.mp4'
}

export function cutPlan(p: Project): { takes: TakePlan[]; total: number } {
  const a = p.analysis
  if (!a || a.format !== 'justcut') throw new Error('Erst analysieren')
  const takes: TakePlan[] = []
  let offset = 0
  for (const t of a.takes) {
    const drops = p.sentences.filter((r) => r.sourceId === t.id && r.dropped).map((r) => ({ start: r.start, end: r.end }))
    const keeps = snapToFrames(subtractRanges(t.keeps, drops)).filter((r) => r.end - r.start >= MIN_PIECE)
    const length = totalLength(keeps)
    if (length > 0) {
      takes.push({ id: t.id, keeps, hdr: t.hdr, offset, length })
      offset += length
    }
  }
  if (offset <= 0) throw new Error('Nichts zu schneiden: In den Takes wurde keine Sprache über der Schwelle gefunden')
  return { takes, total: offset }
}

function toOutput(plan: { takes: TakePlan[] }, sourceId: string, start: number, end: number): Range | null {
  const t = plan.takes.find((x) => x.id === sourceId)
  if (!t) return null
  const r = remapInterval(start, end, t.keeps)
  return r ? { start: r.start + t.offset, end: r.end + t.offset } : null
}

export function captionWords(p: Project, plan: { takes: TakePlan[] }): Word[] {
  const words: Word[] = []
  for (const row of p.sentences) {
    if (row.dropped) continue
    for (const w of splitWords(row)) {
      const r = toOutput(plan, row.sourceId, w.start, w.end)
      if (r && r.end - r.start > 0.02) words.push({ text: w.text, start: r.start, end: r.end })
    }
  }
  return words.sort((a, b) => a.start - b.start)
}

/** Where each kept sentence plays on the output timeline, for money cues and cards. */
export function sentenceSpans(p: Project, plan: { takes: TakePlan[] }): { id: string; start: number; end: number; text: string }[] {
  return p.sentences.flatMap((row) => {
    if (row.dropped) return []
    const o = toOutput(plan, row.sourceId, row.start, row.end)
    return o ? [{ id: row.id, start: o.start, end: o.end, text: row.text }] : []
  })
}

export function justCutCards(p: Project, plan: { takes: TakePlan[]; total: number }): CardEvent[] {
  return projectCardEvents(p, sentenceSpans(p, plan), plan.total)
}

/** B-roll cuts in LEAD seconds before its sentence (Vox pacing), never inside the previous one. */
export const BURST_SHOT = 0.5
export function brollOverlays(p: Project, plan: { takes: TakePlan[] }): { sourceId: string; at: number; duration: number; burst?: boolean }[] {
  const out: { sourceId: string; at: number; duration: number; burst?: boolean }[] = []
  let prevEnd = 0
  for (const row of p.sentences) {
    if (row.dropped || !row.brollId) continue
    const o = toOutput(plan, row.sourceId, row.start, row.end)
    if (!o || o.end - o.start <= 0.2) continue
    const at = Math.max(0, o.start - LEAD, prevEnd)
    if (o.end - at <= 0.2) continue
    if (row.brollBurst?.length) {
      // the quick run: as many ~0.5 s shots as the sentence holds (at least 0.35 s each), every one a cut on a click
      const ids = [row.brollId, ...row.brollBurst]
      const n = Math.min(ids.length, Math.floor((o.end - at) / 0.35))
      if (n >= 3) {
        const shot = Math.min(BURST_SHOT, (o.end - at) / n)
        ids.slice(0, n).forEach((id, k) => out.push({ sourceId: id, at: at + k * shot, duration: shot, burst: true }))
        prevEnd = at + n * shot
        continue
      }
    }
    // optional cap: the b-roll covers only the first brollMax seconds, then the speaker is back
    const duration = p.justcut.brollMax ? Math.min(o.end - at, p.justcut.brollMax) : o.end - at
    out.push({ sourceId: row.brollId, at, duration })
    prevEnd = at + duration
  }
  return out
}

export async function renderJustCut(
  p: Project,
  quality: Quality,
  deps: RenderDeps,
  ctl: JobControl,
  work: string,
  outFile: string,
): Promise<number> {
  const plan = cutPlan(p)
  const { w, h } = frameSize(quality, projectOrientation(p))

  ctl.phase('schneiden')
  // The sound first (seconds: no picture to decode), then the picture: the finished soundtrack is out before the
  // picture is cut, so the worker can listen to it while the Studio renders (ctl.audio). Same filters and encoder
  // settings as when sound and picture came out of one pass, so the sound is the same.
  // Audio: aselect drops nothing in ffmpeg 8.0.1, so trim each span and concat — audio frames are small, the asplit
  // buffering is harmless.
  const audioParts: string[] = []
  for (const [i, t] of plan.takes.entries()) {
    const src = await deps.pathOf(t.id)
    const n = t.keeps.length
    const graph = [
      `[0:a]asplit=${n}${t.keeps.map((_, k) => `[s${k}]`).join('')}`,
      // a 10 ms fade at both ends of every piece: hard joins clicked and clipped word endings (user 2026-11-15)
      ...t.keeps.map((r, k) => `[s${k}]atrim=start=${r.start.toFixed(4)}:end=${r.end.toFixed(4)},asetpts=PTS-STARTPTS,afade=t=in:d=0.01,afade=t=out:st=${Math.max(0, r.end - r.start - 0.01).toFixed(4)}:d=0.01[c${k}]`),
      `${t.keeps.map((_, k) => `[c${k}]`).join('')}concat=n=${n}:v=0:a=1,aresample=48000[a]`,
    ].join(';')
    await writeFile(path.join(work, `take-${i}-a.txt`), graph)
    await runFfmpeg(['-vn', '-i', src, '-/filter_complex', `take-${i}-a.txt`, '-map', '[a]', ...audioArgs('final'), `take-${i}-a.mp4`], { cwd: work, signal: ctl.signal })
    audioParts.push(`take-${i}-a.mp4`)
  }
  await concatCopy(work, audioParts, 'cut-a.mp4')

  const spoken = captionWords(p, plan)
  const words = p.captions.enabled ? spoken : []
  const spans = sentenceSpans(p, plan)
  const cards = justCutCards(p, plan)
  const music = p.music ? await deps.musicPath(p.music) : null
  const overlays = brollOverlays(p, plan)
  const isPast = pastClip(p, deps.item)
  const sfx = await projectSfx(p, deps.sfx, justCutCues({ overlays: overlays.map((o) => ({ ...o, past: isPast(o.sourceId) })), sentences: spans }))
  await mixAudio({ cwd: work, voice: 'cut-a.mp4', voiceStart: 0, voiceDuration: plan.total, lead: 0, tail: 0, music, sfx, out: 'mix.wav' })
  const loud = quality === 'final' ? `${loudnormFilter(await measureLoudness('mix.wav', work))},` : ''
  await runFfmpeg(['-i', 'mix.wav', '-af', `${loud}aresample=48000`, ...audioArgs(quality), 'sound.mp4'], { cwd: work, signal: ctl.signal })
  // next to the video, so it outlives this job's work folder; whoever takes the video removes it
  if (quality === 'final' && ctl.audio) {
    const early = soundFileFor(outFile)
    await copyFile(path.join(work, 'sound.mp4'), early)
    ctl.audio(early)
  }

  const videoParts: string[] = []
  for (const [i, t] of plan.takes.entries()) {
    const src = await deps.pathOf(t.id)
    // Video: select() works and streams.
    const sel = betweenExpr(t.keeps.map((r) => ({ start: r.start - HALF_FRAME, end: r.end - HALF_FRAME })))
    // No punch-in on alternate segments any more (it was 108 % on every second jump cut): rule 29, Benya 2026-11-25
    // "er zoomt zu krass", no punch-ins anywhere. B-roll overlays stay as they are.
    // the proxy already is this take at w x h / 30 fps (fps + fit chain, tone-mapped): only the cut is left to do
    const proxy = deps.proxyDir ? await ensureProxy(src, { dir: deps.proxyDir, w, h, hdr: t.hdr, signal: ctl.signal }) : null
    await writeFile(path.join(work, `take-${i}.txt`), proxy ? `[0:v]fps=30,select='${sel}',setpts=N/30/TB,setsar=1,format=yuv420p[v]` : `[0:v]fps=30,select='${sel}',setpts=N/30/TB,${fitChain(w, h, t.hdr)}[v]`)
    const picture = `take-${i}-v.mp4`
    await runFfmpeg(
      ['-an', '-i', proxy ?? src, '-/filter_complex', `take-${i}.txt`, '-map', '[v]', ...videoArgs(deps.encoder, 'intermediate'), ...COMMON_VIDEO, picture],
      { cwd: work, duration: t.length, signal: ctl.signal, onProgress: (f) => ctl.progress((i + f) / plan.takes.length) },
    )
    // picture and sound in one file again, as the one pass wrote it: the join below then sets the picture behind the
    // sound's encoder delay exactly as before (the first frame held one frame), so the cut is frame for frame the same
    const out = `take-${i}.mp4`
    await runFfmpeg(['-i', picture, '-i', `take-${i}-a.mp4`, '-map', '0:v', '-map', '1:a', '-c', 'copy', out], { cwd: work, signal: ctl.signal })
    videoParts.push(out)
  }
  await concatCopy(work, videoParts, 'cut.mp4')

  ctl.phase('rendern')
  await writeFile(path.join(work, 'subs.ass'), buildAss(words, subtitleOptions(p, cards, deps.fontsDir)))
  const inputs = ['-i', 'cut.mp4']
  const chains: string[] = []
  let base = '0:v'
  for (const [j, o] of overlays.entries()) {
    const src = await deps.pathOf(o.sourceId)
    const info = await deps.probe(src)
    const d = o.duration.toFixed(3)
    const at = o.at.toFixed(3)
    if (info.isImage) inputs.push('-loop', '1', '-framerate', '30', '-t', d, '-i', await deps.still(src))
    else inputs.push('-ss', Math.max(0, (info.duration - o.duration) / 2).toFixed(3), '-t', d, '-i', src)
    chains.push(`[${j + 1}:v]fps=30,${fitChain(w, h, info.hdr)},tpad=stop_mode=clone:stop_duration=${d},trim=duration=${d},setpts=PTS-STARTPTS+${at}/TB[o${j}]`)
    chains.push(`[${base}][o${j}]overlay=eof_action=pass:enable='between(t\\,${at}\\,${(o.at + o.duration).toFixed(3)})'[b${j}]`)
    base = `b${j}`
  }
  chains.push(`[${base}]${assFilter(work, deps.fontsDir)}[v]`)
  // the soundtrack encoded above goes in as it is
  const soundIndex = inputs.filter((x) => x === '-i').length
  inputs.push('-i', 'sound.mp4')
  await writeFile(path.join(work, 'compose.txt'), chains.join(';'))
  await runFfmpeg(
    [...inputs, '-/filter_complex', 'compose.txt', '-map', '[v]', '-map', `${soundIndex}:a`, ...videoArgs(deps.encoder, quality), ...COMMON_VIDEO, '-c:a', 'copy', '-movflags', '+faststart', outFile],
    { cwd: work, duration: plan.total, signal: ctl.signal, onProgress: (f) => ctl.progress(f) },
  )
  await exportCards(p, cards, outFile, { duration: plan.total, width: w, height: h, sentences: spans, words: spoken, sfx })
  return plan.total
}
