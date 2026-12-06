// Music bed under the voice (owner 2026-12-01): Storytelling, Just Cut and KI-Story get a real song from the sound pot
// (NLS_HOME/Material/Sounds/<Format>), from its first beat, quiet under the voice: the song ducks while he speaks
// (sidechain on the voice), comes up a little in pauses, fades out with the video. Never cut off mid-video: a song
// shorter than the video fades out early and the rest stays voice only. No pot -> the video stays as it is.
import { execFile } from 'node:child_process'
import path from 'node:path'
import { promisify } from 'node:util'
import { listPool, pickSound } from './soundpool.mjs'

const execFileP = promisify(execFile)
const r2 = (x) => Math.round(x * 100) / 100

/** ffmpeg filter for voice [0:a] + song [1:a]: song level `bed` (linear), ducked by the voice, faded in/out. */
export function bedFilter({ dur, songDur, bed = 0.16, fadeIn = 0.4, fadeOut = 2, xf = 2 }) {
  // owner 2026-12-05: the music never stops before the video does; a song shorter than the video runs again,
  // blended over 2 s (Storytelling is up to 110 s, the longest beds 90 s)
  let reps = 1
  while (songDur > xf + 1 && reps < 4 && reps * songDur - (reps - 1) * xf < dur) reps++
  const full = reps * songDur - (reps - 1) * xf
  const end = Math.min(dur, full)
  const outAt = r2(Math.max(0, end - fadeOut))
  const loop = reps === 1 ? '[1:a]aresample=48000[src]'
    : `[1:a]aresample=48000,asplit=${reps}${Array.from({ length: reps }, (_, i) => `[l${i}]`).join('')};` +
      Array.from({ length: reps - 1 }, (_, i) => `${i ? `[x${i - 1}]` : '[l0]'}[l${i + 1}]acrossfade=d=${xf}${i === reps - 2 ? '[src]' : `[x${i}]`}`).join(';')
  return [
    loop,
    `[src]atrim=0:${r2(end)},volume=${bed},afade=t=in:d=${fadeIn},afade=t=out:st=${outAt}:d=${r2(Math.min(fadeOut, end))}[song]`,
    '[0:a]aresample=48000,asplit=2[voice][key]',
    '[song][key]sidechaincompress=threshold=0.03:ratio=3:attack=20:release=350[duck]',
    '[voice][duck]amix=inputs=2:duration=first:dropout_transition=0:normalize=0,alimiter=limit=0.95[aout]',
  ].join(';')
}

/** ffmpeg arguments: picture copied, audio = voice + ducked song. */
export function bedArgs({ video, song, out, dur, songDur, bed }) {
  return ['-v', 'error', '-y', '-i', video, '-i', song, '-filter_complex', bedFilter({ dur, songDur, bed }),
    '-map', '0:v', '-map', '[aout]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', out]
}

/** Song level under the voice (linear), per format. */
export const BED = { ki: 0.63, default: 0.5 }

const FORMAT_POT = { storytelling: 'storytelling', justcut: 'justcut', ki: 'ki' }
/** Lays a pot song under the finished video; returns the new file, or the old one when there is no song. */
export async function addMusicBed(video, { format, seed = 1, recent = [], tmp, probe, log = () => {} }) {
  // only the format's own folder: the shared files (Sounds/, Sounds/Alle) are fast edit songs, never a bed
  const want = { storytelling: ['storytelling'], justcut: ['justcut'], ki: ['kistory', 'ki'] }[format] ?? []
  const own = (FORMAT_POT[format] ? listPool(FORMAT_POT[format]) : []).filter((f) => want.includes(path.basename(path.dirname(f)).toLowerCase().replace(/[\s_-]/g, '')))
  // a song that lasts the whole video first (2026-12-04: the short edit sounds in the KI pot ended mid-video)
  const dur = await probe(video)
  const lens = new Map(await Promise.all(own.map(async (f) => [f, await probe(f).catch(() => 0)])))
  let long = own.filter((f) => lens.get(f) >= dur - 0.5)
  // owner 2026-12-05 ("die Sounds sind immer zu kurz ... nimm nur Sounds, die immer genug lang sind"): the KI pot is
  // mostly 30 s songs; the 90 s Storytelling and Just Cut beds (same calm, dark mood) come in for KI-Story, never a
  // song that ends before the video does
  if (format === 'ki' && long.length < 6) {
    const more = ['storytelling', 'justcut'].flatMap((k) => listPool(k).filter((f) => path.basename(path.dirname(f)).toLowerCase().replace(/[\s_-]/g, '') === k))
    const ml = await Promise.all(more.map(async (f) => [f, await probe(f).catch(() => 0)]))
    for (const [f, l] of ml) lens.set(f, l)
    long = [...long, ...more.filter((f) => lens.get(f) >= dur - 0.5)]
  }
  const pool = long.length ? long : [...lens.keys()].sort((a, b) => lens.get(b) - lens.get(a)).slice(0, 1)
  const song = pickSound(pool, seed, recent)
  if (!song) return { file: video, song: null }
  const songDur = lens.get(song)
  const out = path.join(tmp, `${path.basename(video, path.extname(video))}-bed.mp4`)
  // a touch louder (owner 2026-12-02: "minimal, wirklich nur minimal, den Hintergrundsound lauter"): +1 dB; KI-Story
  // more (same day: "bei der KI ist die Musik zu leise, das muss generell ein bisschen lauter sein"): +3 dB.
  // 2026-12-03 again "überall ein Ticken die Musik lauter", KI-Story above the others "aber das Reden im Fokus":
  // now 0.34 (+1.7 dB) and KI 0.42 (+2.6 dB); the song still ducks under every word.
  // 2026-12-03 evening: "überall halt die Sounds lauter ... die Hintergrundmusik": +3.5 dB more on every format
  await execFileP('ffmpeg', bedArgs({ video, song, out, dur, songDur, bed: BED[format] ?? BED.default }), { maxBuffer: 16 * 1024 * 1024 })
  log(`  Musik unter der Stimme: ${path.basename(song)} (${Math.round(Math.min(dur, songDur))} s, geduckt)`)
  return { file: out, song }
}

/**
 * KI-Audio 10's own song (lib/kistory.mjs A10): the song from `songFrom` on under the finished video's voice, `under`
 * dB until `pauseAt`, silent until `drop`, `after` dB from the drop, faded out over the last half second.
 */
export function dropMixArgs({ video, song, out, dur, songFrom, pauseAt, drop, under, after }) {
  const g = (db) => Math.pow(10, db / 20).toFixed(3)
  const vol = `volume='if(lt(t,${pauseAt}),${g(under)},if(lt(t,${drop}),0,${g(after)}))':eval=frame`
  return ['-v', 'error', '-y', '-i', video, '-ss', String(songFrom), '-i', song, '-filter_complex',
    `[1:a]aresample=48000,aformat=channel_layouts=stereo,atrim=0:${r2(dur)},asetpts=N/SR/TB,${vol},afade=t=out:st=${r2(Math.max(0, dur - 0.5))}:d=0.5[song];` +
    '[0:a]aresample=48000[voice];[voice][song]amix=inputs=2:duration=first:dropout_transition=0:normalize=0,alimiter=limit=0.95[aout]',
    '-map', '0:v', '-map', '[aout]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', out]
}
