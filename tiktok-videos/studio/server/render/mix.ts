import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import { runFfmpeg } from './ffmpeg'

/** Vox pacing: the picture lands first, the voice follows. Cuts sit this far ahead of each line. */
export const LEAD = 0.4
/** Room after the last word so the ending does not feel chopped. */
export const TAIL = 0.6
/** Music bed level (was -18; owner 2026-12-03 evening: "überall ... die Hintergrundmusik" lauter). */
const MUSIC_DB = -14
/** Every effect peaks here, about 7 dB under a voice peaking near full scale (was -12; owner 2026-12-03: "die Sounds
 *  sind viel zu leise, du musst lauter machen", Just Cut and Storytelling). */
export const SFX_DB = -7
/** Effects are cut after this (or their own maxSeconds) and fade out at the end, so long tails never pile up. */
export const SFX_MAX = 1.5
const SFX_FADE = 0.3

/** One sound effect on the output timeline; `peakDb` is the file's own peak from the catalog. */
export interface MixSfx {
  at: number
  path: string
  peakDb: number
  /** Cut after this many seconds; missing = SFX_MAX. */
  maxSeconds?: number
}

export interface MixOptions {
  cwd: string
  voice: string
  voiceStart: number
  voiceDuration: number
  lead: number
  tail: number
  music: string | null
  /** Placed on top of voice and music, never ducked; none or empty = the plain voice/music mix. */
  sfx?: MixSfx[]
  out: string
}

/** ffmpeg inputs and filter graph for `mixAudio`, pure so the graph can be tested without rendering. */
export function mixGraph(o: MixOptions): { inputs: string[]; graph: string } {
  const total = o.lead + o.voiceDuration + o.tail
  const delayMs = Math.round(o.lead * 1000)
  const voice =
    `[0:a]atrim=start=${o.voiceStart.toFixed(3)}:duration=${o.voiceDuration.toFixed(3)},asetpts=PTS-STARTPTS,` +
    `aresample=48000,aformat=channel_layouts=stereo,adelay=${delayMs}:all=1,apad=whole_dur=${total.toFixed(3)}`
  const sfx = (o.sfx ?? []).filter((s) => s.at >= 0 && s.at < total)
  const inputs = ['-i', o.voice, ...(o.music ? ['-stream_loop', '-1', '-i', o.music] : []), ...sfx.flatMap((s) => ['-i', s.path])]
  const first = o.music ? 2 : 1
  const fx = sfx.map((s, k) => {
    const max = s.maxSeconds ?? SFX_MAX
    const fade = Math.min(SFX_FADE, max / 3)
    return (
      `[${first + k}:a]atrim=duration=${max.toFixed(3)},aresample=48000,aformat=channel_layouts=stereo,` +
      `afade=t=out:st=${(max - fade).toFixed(3)}:d=${fade.toFixed(3)},volume=${(SFX_DB - s.peakDb).toFixed(1)}dB,` +
      `adelay=${Math.round(s.at * 1000)}:all=1${sfx.length === 1 ? '[sfx]' : `[x${k}]`}`
    )
  })
  if (sfx.length > 1) fx.push(`${sfx.map((_, k) => `[x${k}]`).join('')}amix=inputs=${sfx.length}:duration=longest:normalize=0[sfx]`)
  const fxIn = sfx.length ? '[sfx]' : ''
  const n = 1 + (o.music ? 1 : 0) + (sfx.length ? 1 : 0)
  const sum = `amix=inputs=${n}:duration=first:normalize=0,alimiter=limit=0.95[a]`
  const graph = o.music
    ? [
        `${voice},asplit=2[v][key]`,
        `[1:a]aresample=48000,aformat=channel_layouts=stereo,atrim=duration=${total.toFixed(3)},volume=${MUSIC_DB}dB[bed]`,
        '[bed][key]sidechaincompress=threshold=0.02:ratio=8:attack=15:release=350[duck]',
        ...fx,
        `[v][duck]${fxIn}${sum}`,
      ].join(';')
    : sfx.length
      ? [`${voice}[v]`, ...fx, `[v]${fxIn}${sum}`].join(';')
      : `${voice}[a]`
  return { inputs, graph }
}

/**
 * Renders the finished soundtrack to `out` (WAV): the voice trimmed to its spoken span, delayed by
 * `lead`, padded by `tail`; an optional music bed loops underneath, ducks while the voice speaks
 * (sidechain); optional sound effects sit on top, never ducked; a limiter keeps the sum from clipping.
 * An effect file ffmpeg cannot read never fails the render: the mix is redone without effects.
 * Returns the total length in seconds.
 */
export async function mixAudio(o: MixOptions): Promise<number> {
  if (!o.sfx?.length) return runMix(o)
  return runMix(o).catch(() => runMix({ ...o, sfx: [] }))
}

async function runMix(o: MixOptions): Promise<number> {
  const total = o.lead + o.voiceDuration + o.tail
  const { inputs, graph } = mixGraph(o)
  const script = `${o.out}.txt`
  await writeFile(path.join(o.cwd, script), graph)
  await runFfmpeg([...inputs, '-/filter_complex', script, '-map', '[a]', '-t', total.toFixed(3), '-c:a', 'pcm_s16le', o.out], { cwd: o.cwd })
  return total
}
