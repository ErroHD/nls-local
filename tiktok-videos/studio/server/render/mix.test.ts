import { describe, expect, it } from 'vitest'
import { execFile } from 'node:child_process'
import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import { promisify } from 'node:util'
import { probe } from '../media/probe'
import { makeTone, tempRoot } from '../test/media'
import { mixAudio, mixGraph, SFX_DB } from './mix'

const run = promisify(execFile)

/** Peak level in dB of a window of an audio file. */
async function peak(file: string, start: number, duration: number): Promise<number> {
  const { stderr } = await run('ffmpeg', ['-hide_banner', '-nostats', '-ss', String(start), '-t', String(duration), '-i', file, '-af', 'volumedetect', '-f', 'null', '-'], { windowsHide: true })
  return Number(/max_volume:\s*(-?[\d.]+|-inf) dB/.exec(stderr)?.[1] ?? -999)
}

describe('mixAudio', () => {
  it('starts the voice after a 0.4 s lead and ends with a tail', async () => {
    const dir = await tempRoot()
    const voice = await makeTone(dir, 'stimme.m4a', { dur: 3 })
    const total = await mixAudio({ cwd: dir, voice, voiceStart: 0.5, voiceDuration: 2, lead: 0.4, tail: 0.6, music: null, out: 'mix.wav' })
    expect(total).toBeCloseTo(3, 6)
    const info = await probe(path.join(dir, 'mix.wav'))
    expect(Math.abs(info.duration - 3)).toBeLessThan(0.05)
    expect(await peak(path.join(dir, 'mix.wav'), 0, 0.35)).toBeLessThan(-60)
    // lavfi's sine sits at about -18 dBFS; anything well above the -60 dB lead-in means the voice is there
    expect(await peak(path.join(dir, 'mix.wav'), 0.6, 1.5)).toBeGreaterThan(-30)
  })

  it('loops a music bed under everything, audible in the lead-in', async () => {
    const dir = await tempRoot()
    const voice = await makeTone(dir, 'stimme.m4a', { dur: 3 })
    const music = await makeTone(dir, 'musik.m4a', { dur: 1.5 })
    const total = await mixAudio({ cwd: dir, voice, voiceStart: 0, voiceDuration: 3, lead: 0.4, tail: 0.6, music, out: 'mix.wav' })
    expect(total).toBeCloseTo(4, 6)
    const info = await probe(path.join(dir, 'mix.wav'))
    expect(Math.abs(info.duration - 4)).toBeLessThan(0.05)
    const bed = await peak(path.join(dir, 'mix.wav'), 0, 0.35)
    expect(bed).toBeGreaterThan(-40)
    expect(bed).toBeLessThan(-10)
    expect(await peak(path.join(dir, 'mix.wav'), 3.6, 0.35)).toBeGreaterThan(-40)
  })
})

describe('mixGraph', () => {
  const base = { cwd: '.', voice: 'stimme.m4a', voiceStart: 0.5, voiceDuration: 2, lead: 0.4, tail: 0.6, out: 'mix.wav' }
  const VOICE =
    '[0:a]atrim=start=0.500:duration=2.000,asetpts=PTS-STARTPTS,aresample=48000,aformat=channel_layouts=stereo,adelay=400:all=1,apad=whole_dur=3.000'
  const BED =
    '[1:a]aresample=48000,aformat=channel_layouts=stereo,atrim=duration=3.000,volume=-18dB[bed];' +
    '[bed][key]sidechaincompress=threshold=0.02:ratio=8:attack=15:release=350[duck]'

  it('without sfx builds exactly the graph it built before', () => {
    for (const sfx of [undefined, []]) {
      expect(mixGraph({ ...base, music: null, sfx })).toEqual({ inputs: ['-i', 'stimme.m4a'], graph: `${VOICE}[a]` })
      expect(mixGraph({ ...base, music: 'm.mp3', sfx })).toEqual({
        inputs: ['-i', 'stimme.m4a', '-stream_loop', '-1', '-i', 'm.mp3'],
        graph: `${VOICE},asplit=2[v][key];${BED};[v][duck]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95[a]`,
      })
    }
  })

  it('adds one delayed, level-matched input per effect, outside the ducking', () => {
    const sfx = [
      { at: 0, path: 'D:/sfx/pop.mp3', peakDb: -2 },
      { at: 1.25, path: 'D:/sfx/whoosh.wav', peakDb: 0 },
      { at: 3.5, path: 'D:/sfx/zu spaet.wav', peakDb: 0 },
    ]
    const { inputs, graph } = mixGraph({ ...base, music: 'm.mp3', sfx })
    expect(inputs).toEqual(['-i', 'stimme.m4a', '-stream_loop', '-1', '-i', 'm.mp3', '-i', 'D:/sfx/pop.mp3', '-i', 'D:/sfx/whoosh.wav'])
    expect(SFX_DB).toBe(-12)
    expect(graph).toContain(`[2:a]atrim=duration=1.500,aresample=48000,aformat=channel_layouts=stereo,afade=t=out:st=1.200:d=0.300,volume=-10.0dB,adelay=0:all=1[x0]`)
    expect(graph).toContain(`[3:a]atrim=duration=1.500,aresample=48000,aformat=channel_layouts=stereo,afade=t=out:st=1.200:d=0.300,volume=-12.0dB,adelay=1250:all=1[x1]`)
    expect(graph).toContain('[x0][x1]amix=inputs=2:duration=longest:normalize=0[sfx]')
    expect(graph).toContain(BED)
    expect(graph).toMatch(/\[v\]\[duck\]\[sfx\]amix=inputs=3:duration=first:normalize=0,alimiter=limit=0\.95\[a\]$/)
    expect(graph).not.toContain('[sfx]sidechain')
  })

  it('mixes a single effect without music straight onto the voice', () => {
    const { inputs, graph } = mixGraph({ ...base, music: null, sfx: [{ at: 0.1, path: 'p.wav', peakDb: -6 }] })
    expect(inputs).toEqual(['-i', 'stimme.m4a', '-i', 'p.wav'])
    expect(graph).toBe(
      `${VOICE}[v];[1:a]atrim=duration=1.500,aresample=48000,aformat=channel_layouts=stereo,afade=t=out:st=1.200:d=0.300,volume=-6.0dB,adelay=100:all=1[sfx];` +
        '[v][sfx]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95[a]',
    )
  })
})

describe('mixGraph per-effect length', () => {
  const base = { cwd: '.', voice: 'stimme.m4a', voiceStart: 0, voiceDuration: 2, lead: 0.4, tail: 0.6, music: null, out: 'mix.wav' }

  it('cuts each effect after its own maxSeconds and fades over at most a third of it', () => {
    const { graph } = mixGraph({ ...base, sfx: [{ at: 0, path: 'klick.wav', peakDb: 0, maxSeconds: 0.3 }, { at: 1, path: 'impact.wav', peakDb: 0, maxSeconds: 2 }] })
    expect(graph).toContain('[1:a]atrim=duration=0.300,aresample=48000,aformat=channel_layouts=stereo,afade=t=out:st=0.200:d=0.100,')
    expect(graph).toContain('[2:a]atrim=duration=2.000,aresample=48000,aformat=channel_layouts=stereo,afade=t=out:st=1.700:d=0.300,')
  })
})

describe('mixAudio with sfx', () => {
  it('plays each effect at its time, about 12 dB under full scale, cut after 1.5 s', async () => {
    const dir = await tempRoot()
    const voice = await makeTone(dir, 'stimme.m4a', { dur: 2 })
    // lavfi's sine peaks near -18 dBFS; the catalog peak tells the mix how much to lift it
    const fx = await makeTone(dir, 'fx.m4a', { dur: 3 })
    const sfx = [{ at: 0, path: fx, peakDb: -18 }, { at: 2.6, path: fx, peakDb: -18 }]
    await mixAudio({ cwd: dir, voice, voiceStart: 0, voiceDuration: 2, lead: 0.4, tail: 2.5, music: null, sfx, out: 'mix.wav' })
    const mix = path.join(dir, 'mix.wav')
    const lead = await peak(mix, 0, 0.3)
    expect(lead).toBeGreaterThan(-15)
    expect(lead).toBeLessThan(-9)
    expect(await peak(mix, 2.7, 0.5)).toBeGreaterThan(-15)
    expect(await peak(mix, 4.3, 0.5)).toBeLessThan(-60)
  })

  it('falls back to the plain mix when an effect file cannot be decoded', async () => {
    const dir = await tempRoot()
    const voice = await makeTone(dir, 'stimme.m4a', { dur: 1 })
    await writeFile(path.join(dir, 'kaputt.wav'), 'kein audio')
    const total = await mixAudio({ cwd: dir, voice, voiceStart: 0, voiceDuration: 1, lead: 0.4, tail: 0.6, music: null, sfx: [{ at: 0, path: path.join(dir, 'kaputt.wav'), peakDb: 0 }], out: 'mix.wav' })
    const info = await probe(path.join(dir, 'mix.wav'))
    expect(Math.abs(info.duration - total)).toBeLessThan(0.05)
  })
})
