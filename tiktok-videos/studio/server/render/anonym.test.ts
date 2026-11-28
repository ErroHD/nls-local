import { describe, expect, it } from 'vitest'
import { execFile } from 'node:child_process'
import { mkdtemp, readFile } from 'node:fs/promises'
import path from 'node:path'
import { promisify } from 'node:util'
import { defaultProject } from '../../shared/project'
import type { LibraryItem, Project, SentenceRow } from '../../shared/types'
import type { JobControl } from '../jobs/queue'
import { canDecode, probe } from '../media/probe'
import { emptySfxLibrary } from '../media/sfxLibrary'
import { makeClip, makeImage, makeTone, tempRoot } from '../test/media'
import { anonymCards, renderAnonym, shotFrames, storyShots } from './anonym'
import { detectEncoder } from './encoder'

const run = promisify(execFile)
const ctl = (): JobControl => ({ phase: () => {}, skip: () => {}, progress: () => {}, signal: new AbortController().signal })
const row = (id: string, start: number, end: number, text: string): SentenceRow => ({
  id, sourceId: 'vo', start, end, text, brollId: null, auto: true, dropped: false,
})
const item = (id: string, oldLife: boolean): LibraryItem => ({
  id, title: id, kind: 'video', thumb: null, modified: '', folder: 'anonym', size: 1, oldLife, local: { state: 'remote' },
})

async function peak(file: string, start: number, duration: number): Promise<number> {
  const { stderr } = await run('ffmpeg', ['-hide_banner', '-nostats', '-ss', String(start), '-t', String(duration), '-i', file, '-vn', '-af', 'volumedetect', '-f', 'null', '-'], { windowsHide: true })
  return Number(/max_volume:\s*(-?[\d.]+|-inf) dB/.exec(stderr)?.[1] ?? -999)
}

async function setup(withMusic: boolean, withSfx = false) {
  const dir = await tempRoot()
  const files: Record<string, string> = {
    vo: await makeTone(dir, 'vo ü.m4a', { dur: 4 }),
    clip: await makeClip(dir, 'clip.mp4', { w: 640, h: 360, dur: 1.5 }),
    alt: await makeImage(dir, 'alt.png', 800, 600),
    beat: await makeTone(dir, 'beat.m4a', { dur: 1 }),
  }
  const base = defaultProject('p-d-0000', 'T', 'anonym')
  const p: Project = {
    ...base,
    hook: 'Früher vs. heute',
    music: withMusic ? 'beat.m4a' : null,
    anonym: { ...base.anonym, voiceoverId: 'vo', poolIds: ['clip', 'alt'] },
    analysis: { format: 'anonym', signature: '', takes: [], voiceoverDuration: 3.5, voiceoverStart: 0.5, warnings: [] },
    sentences: [row('vo:0', 0, 1.6, 'Ich war früher pleite'), row('vo:1', 1.8, 3.4, 'Heute läuft es')],
  }
  const deps = {
    item: (id: string) => item(id, id === 'alt'),
    pathOf: async (id: string) => files[id],
    probe,
    canDecode,
    still: async (f: string) => f,
    musicPath: async (name: string) => (name === 'beat.m4a' ? files.beat : null),
    encoder: await detectEncoder(),
    sfx: withSfx ? async () => ({ ...emptySfxLibrary(), impact: [{ path: files.beat, peakDb: -18, maxSeconds: 1.5, hit: 0 }] }) : undefined,
  }
  const work = await mkdtemp(path.join(dir, 'job-'))
  return { dir, p, deps, work }
}

describe('shotFrames', () => {
  it('rounds cumulatively so the total never drifts', () => {
    expect(shotFrames([{ duration: 1.01 }, { duration: 1.01 }, { duration: 0.98 }])).toEqual([30, 31, 29])
  })
})

describe('renderAnonym', () => {
  it('shows the picture 0.4 s before the trimmed voice and holds 0.6 s after it', async () => {
    const { dir, p, deps, work } = await setup(false)
    const out = path.join(dir, 'anonym.mp4')
    expect(await renderAnonym(p, 'preview', deps, ctl(), work, out)).toBeCloseTo(4.5, 6)
    const info = await probe(out)
    expect(info).toMatchObject({ width: 540, height: 960, hasAudio: true })
    expect(Math.abs(info.duration - 4.5)).toBeLessThan(0.15)
    expect(await peak(out, 0, 0.35)).toBeLessThan(-60)
    expect(await peak(out, 0.6, 1)).toBeGreaterThan(-30)
  })

  it('lays the chosen music bed under the whole video', async () => {
    const { dir, p, deps, work } = await setup(true)
    const out = path.join(dir, 'mit-musik.mp4')
    await renderAnonym(p, 'preview', deps, ctl(), work, out)
    // Voice runs 0.4–3.9 s; lead-in and tail carry only the bed.
    expect(await peak(out, 0, 0.35)).toBeGreaterThan(-45)
    expect(await peak(out, 4.05, 0.35)).toBeGreaterThan(-45)
  })

  it('hits an impact on the hook in the otherwise silent lead-in, unless sfx is off', async () => {
    const { dir, p, deps, work } = await setup(false, true)
    const out = path.join(dir, 'pop.mp4')
    await renderAnonym(p, 'preview', deps, ctl(), work, out)
    expect(await peak(out, 0, 0.35)).toBeGreaterThan(-20)
    const off = await setup(false, true)
    const quiet = path.join(off.dir, 'still.mp4')
    await renderAnonym({ ...off.p, sfx: false }, 'preview', off.deps, ctl(), off.work, quiet)
    expect(await peak(quiet, 0, 0.35)).toBeLessThan(-60)
  })

  it('times the cards on the voiceover delayed by the lead-in', async () => {
    const { p } = await setup(false)
    const events = anonymCards({ ...p, seed: 3 }).map((e) => ({ ...e, start: Math.round(e.start * 1000) / 1000, end: Math.round(e.end * 1000) / 1000 }))
    // lines 0–1.6 and 1.8–3.4 s of the trimmed voice play at 0.4–2.0 and 2.2–3.8 s; video runs 4.5 s
    expect(events.map((e) => [e.type, e.start, e.end, 'text' in e ? e.text : ''])).toEqual([
      ['hook', 0, 2.5, 'Früher vs. heute'],
      ['chip', 2.5, 3.8, 'HEUTE'],
      ['progress', 0, 4.5, ''],
      ['cta', 2.5, 4.5, 'Kommentiere SKILL'],
    ])
  })

  it('writes the card timeline next to the render by default and burns it in ass mode', async () => {
    const { dir, p, deps, work } = await setup(false)
    await renderAnonym(p, 'preview', deps, ctl(), work, path.join(dir, 'story.mp4'))
    const json = JSON.parse(await readFile(path.join(dir, 'story.cards.json'), 'utf8'))
    expect(json).toMatchObject({ duration: 4.5, width: 540, height: 960, orientation: 'portrait', sfx: [], wordTiming: 'estimated' })
    // voiceover lines in output time: 0.4 s lead-in
    expect(json.sentences).toEqual([
      { id: 'vo:0', start: 0.4, end: 2, text: 'Ich war früher pleite' },
      { id: 'vo:1', start: 2.2, end: 3.8, text: 'Heute läuft es' },
    ])
    expect(json.words).toHaveLength(7)
    expect(json.words[0]).toEqual({ start: 0.4, end: expect.any(Number), text: 'Ich' })
    expect(json.words.at(-1).end).toBeCloseTo(3.8, 3)
    expect(json.events.find((e: { type: string }) => e.type === 'hook').text).toBe('Früher vs. heute')
    expect(await readFile(path.join(work, 'subs.ass'), 'utf8')).not.toContain('CardBox')
    const again = await setup(false)
    await renderAnonym({ ...again.p, cards: 'ass' }, 'preview', again.deps, ctl(), again.work, path.join(again.dir, 'story.mp4'))
    expect(await readFile(path.join(again.work, 'subs.ass'), 'utf8')).toContain('Früher vs. heute')
  })

  it('renders 16:9 with Ken Burns stills and clips when the project is landscape', async () => {
    const { dir, p, deps, work } = await setup(false)
    const out = path.join(dir, 'quer.mp4')
    await renderAnonym({ ...p, orientation: 'landscape' }, 'preview', deps, ctl(), work, out)
    expect(await probe(out)).toMatchObject({ width: 960, height: 540, hasAudio: true })
    for (const shot of ['shot-000.mp4', 'shot-001.mp4']) expect(await probe(path.join(work, shot))).toMatchObject({ width: 960, height: 540 })
    expect(await readFile(path.join(work, 'subs.ass'), 'utf8')).toContain('PlayResX: 1920\nPlayResY: 1080\n')
    const json = JSON.parse(await readFile(path.join(dir, 'quer.cards.json'), 'utf8'))
    expect(json).toMatchObject({ width: 960, height: 540, orientation: 'landscape' })
  })

  it('follows a sentence plan: each planned line shows its clip, also one outside the pool', async () => {
    const { dir, p, deps } = await setup(false)
    const files: Record<string, string> = { extra: await makeClip(dir, 'extra.mp4', { w: 640, h: 360, dur: 6 }) }
    const d = { ...deps, pathOf: async (id: string) => files[id] ?? (await deps.pathOf(id)) }
    const plannedP: Project = { ...p, sentences: p.sentences.map((r, i) => (i === 1 ? { ...r, brollId: 'extra', auto: false } : r)) }
    const { shots } = await storyShots(plannedP, d)
    const starts = shots.map((_, k) => shots.slice(0, k).reduce((a, s) => a + s.duration, 0))
    const k = shots.findIndex((s) => s.sourceId === 'extra')
    // line 1 starts 1.8 s into the trimmed voice; the video runs 4.5 s
    expect(starts[k]).toBeCloseTo(1.8, 6)
    expect(shots[k].duration).toBeCloseTo(4.5 - 1.8, 6)
    expect(shots.filter((s) => s.sourceId === 'extra')).toHaveLength(1)
    // without the plan the clip outside the pool never shows
    expect((await storyShots(p, d)).shots.some((s) => s.sourceId === 'extra')).toBe(false)
  })

  it('renders local 4K stock clips (HEVC 60 fps, HLG, H.264 25 fps) into the frame', async () => {
    const { dir, p, deps, work } = await setup(false)
    const stock: Record<string, string> = {
      'stock:uhd60.mp4': await makeClip(dir, 'uhd60.mp4', { w: 3840, h: 2160, dur: 1, fps: 60, hevc: true }),
      'stock:hlg.mp4': await makeClip(dir, 'hlg.mp4', { w: 3840, h: 2160, dur: 1, fps: 30, hevc: true, hlg: true }),
      'stock:p25.mp4': await makeClip(dir, 'p25.mp4', { w: 1080, h: 1920, dur: 1, fps: 25 }),
    }
    expect(await probe(stock['stock:hlg.mp4'])).toMatchObject({ width: 3840, height: 2160, hdr: true })
    const d = { ...deps, item: () => null, pathOf: async (id: string) => stock[id] ?? (await deps.pathOf(id)) }
    const q: Project = { ...p, anonym: { ...p.anonym, poolIds: Object.keys(stock), beat: 1.5 } }
    const out = path.join(dir, 'stock.mp4')
    const started = Date.now()
    await renderAnonym(q, 'preview', d, ctl(), work, out)
    expect(await probe(out)).toMatchObject({ width: 540, height: 960 })
    expect(Math.abs((await probe(out)).duration - 4.5)).toBeLessThan(0.15)
    const { stdout } = await run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=r_frame_rate', '-of', 'csv=p=0', out], { windowsHide: true })
    expect(stdout.trim()).toBe('30/1')
    expect(Date.now() - started).toBeLessThan(60_000)
  })
})
