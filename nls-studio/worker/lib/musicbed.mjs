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
export function bedFilter({ dur, songDur, bed = 0.16, fadeIn = 0.4, fadeOut = 2 }) {
  const end = Math.min(dur, songDur)
  const outAt = r2(Math.max(0, end - fadeOut))
  return [
    `[1:a]aresample=48000,atrim=0:${r2(end)},volume=${bed},afade=t=in:d=${fadeIn},afade=t=out:st=${outAt}:d=${r2(Math.min(fadeOut, end))}[song]`,
    '[0:a]aresample=48000,asplit=2[voice][key]',
    '[song][key]sidechaincompress=threshold=0.03:ratio=4:attack=20:release=350[duck]',
    '[voice][duck]amix=inputs=2:duration=first:dropout_transition=0:normalize=0,alimiter=limit=0.95[aout]',
  ].join(';')
}

/** ffmpeg arguments: picture copied, audio = voice + ducked song. */
export function bedArgs({ video, song, out, dur, songDur, bed }) {
  return ['-v', 'error', '-y', '-i', video, '-i', song, '-filter_complex', bedFilter({ dur, songDur, bed }),
    '-map', '0:v', '-map', '[aout]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', out]
}

const FORMAT_POT = { storytelling: 'storytelling', justcut: 'justcut', ki: 'ki' }
/** Lays a pot song under the finished video; returns the new file, or the old one when there is no song. */
export async function addMusicBed(video, { format, seed = 1, recent = [], tmp, probe, log = () => {} }) {
  // only the format's own folder: the shared files (Sounds/, Sounds/Alle) are fast edit songs, never a bed
  const want = { storytelling: ['storytelling'], justcut: ['justcut'], ki: ['kistory', 'ki'] }[format] ?? []
  const own = (FORMAT_POT[format] ? listPool(FORMAT_POT[format]) : []).filter((f) => want.includes(path.basename(path.dirname(f)).toLowerCase().replace(/[\s_-]/g, '')))
  const song = pickSound(own, seed, recent)
  if (!song) return { file: video, song: null }
  const [dur, songDur] = await Promise.all([probe(video), probe(song)])
  const out = path.join(tmp, `${path.basename(video, path.extname(video))}-bed.mp4`)
  await execFileP('ffmpeg', bedArgs({ video, song, out, dur, songDur, bed: format === 'ki' ? 0.22 : 0.25 }), { maxBuffer: 16 * 1024 * 1024 })
  log(`  Musik unter der Stimme: ${path.basename(song)} (${Math.round(Math.min(dur, songDur))} s, geduckt)`)
  return { file: out, song }
}
