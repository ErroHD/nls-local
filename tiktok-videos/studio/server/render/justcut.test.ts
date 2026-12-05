import { describe, expect, it } from 'vitest'
import { mkdir, mkdtemp, readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import { defaultProject } from '../../shared/project'
import type { Project, SentenceRow } from '../../shared/types'
import type { JobControl } from '../jobs/queue'
import { canDecode, probe } from '../media/probe'
import { emptySfxLibrary } from '../media/sfxLibrary'
import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { promisify } from 'node:util'
import { makeClip, makeImage, makeTone, tempRoot } from '../test/media'
import { detectEncoder } from './encoder'
import { brollOverlays, captionWords, cutPlan, justCutCards, renderJustCut, sentenceSpans } from './justcut'

const run = promisify(execFile)

async function peak(file: string, start: number, duration: number): Promise<number> {
  const { stderr } = await run('ffmpeg', ['-hide_banner', '-nostats', '-ss', String(start), '-t', String(duration), '-i', file, '-vn', '-af', 'volumedetect', '-f', 'null', '-'], { windowsHide: true })
  return Number(/max_volume:\s*(-?[\d.]+|-inf) dB/.exec(stderr)?.[1] ?? -999)
}

const r = (start: number, end: number) => ({ start, end })
const row = (id: string, sourceId: string, start: number, end: number, text: string, extra: Partial<SentenceRow> = {}): SentenceRow => ({
  id, sourceId, start, end, text, brollId: null, auto: true, dropped: false, ...extra,
})
const ctl = (): JobControl => ({ phase: () => {}, skip: () => {}, progress: () => {}, signal: new AbortController().signal })

function project(): Project {
  const p = defaultProject('p-c-0000', 'T', 'justcut')
  return {
    ...p,
    justcut: { ...p.justcut, takeIds: ['t1', 't2'] },
    analysis: {
      format: 'justcut', signature: '', voiceoverDuration: null, warnings: [],
      takes: [
        { id: 't1', duration: 6, keeps: [r(0, 2), r(3, 5)], hdr: false },
        { id: 't2', duration: 4, keeps: [r(0, 4)], hdr: false },
      ],
    },
    sentences: [
      row('t1:0', 't1', 0, 2, 'Eins zwei drei'),
      row('t1:1', 't1', 3, 5, 'Vier fünf', { brollId: 'img', auto: false }),
      row('t2:0', 't2', 0, 1, 'Weg damit', { dropped: true }),
      row('t2:1', 't2', 1, 4, 'Sechs sieben'),
    ],
  }
}

describe('just cut planning', () => {
  it('lays takes end to end and removes dropped sentences', () => {
    const plan = cutPlan(project())
    expect(plan.takes.map((t) => [t.id, t.offset, t.length])).toEqual([['t1', 0, 4], ['t2', 4, 3]])
    expect(plan.total).toBe(7)
  })

  it('moves caption words onto the output timeline', () => {
    const p = project()
    const words = captionWords(p, cutPlan(p))
    expect(words.map((w) => w.text)).toEqual(['Eins', 'zwei', 'drei', 'Vier', 'fünf', 'Sechs', 'sieben'])
    expect(words[0].start).toBe(0)
    expect(words[3].start).toBeCloseTo(2, 6)
    expect(words.at(-1)!.end).toBeCloseTo(7, 6)
  })

  it('cuts to B-roll 0.4 s before its sentence and keeps it until the sentence ends', () => {
    const p = project()
    const [o] = brollOverlays(p, cutPlan(p))
    expect(o.sourceId).toBe('img')
    expect(o.at).toBeCloseTo(1.6, 6)
    expect(o.at + o.duration).toBeCloseTo(4, 6)
  })

  it('caps a B-roll at justcut.brollMax so the speaker comes back (reference pacing)', () => {
    const p = project()
    const one = { ...p, justcut: { ...p.justcut, brollMax: 1.5 }, sentences: p.sentences.map((r) => (r.id === 't1:1' ? { ...r, brollId: 'img', auto: false } : r)) }
    const [o] = brollOverlays(one, cutPlan(one))
    expect(o.duration).toBeCloseTo(1.5, 6)
    const full = brollOverlays({ ...one, justcut: { ...one.justcut, brollMax: undefined } }, cutPlan(one))[0]
    expect(full.duration).toBeGreaterThan(1.5)
  })

  it('plays a quick run of clips as ~0.5 s shots, the cap does not cut it short', () => {
    const p = project()
    const run = { ...p, justcut: { ...p.justcut, brollMax: 1 }, sentences: p.sentences.map((r) => (r.brollId === 'img' ? { ...r, brollBurst: ['b2', 'b3', 'b4'] } : r)) }
    const shots = brollOverlays(run, cutPlan(run))
    expect(shots.map((o) => o.sourceId)).toEqual(['img', 'b2', 'b3', 'b4'])
    expect(shots.every((o) => o.burst && o.duration <= 0.5 + 1e-9)).toBe(true)
    expect(shots[1].at - shots[0].at).toBeCloseTo(shots[0].duration, 6)
  })

  it('never lets one B-roll start inside the previous one', () => {
    const p = project()
    const both = { ...p, sentences: p.sentences.map((r) => (r.id === 't2:1' ? { ...r, brollId: 'img2', auto: false } : r)) }
    const [a, b] = brollOverlays(both, cutPlan(both))
    expect(b.at).toBeGreaterThanOrEqual(a.at + a.duration - 1e-9)
  })

  it('puts kept sentence starts on the output timeline for money cues', () => {
    const p = project()
    const spans = sentenceSpans(p, cutPlan(p))
    expect(spans.map((s) => s.id)).toEqual(['t1:0', 't1:1', 't2:1'])
    expect(spans.map((s) => s.text)).toEqual(['Eins zwei drei', 'Vier fünf', 'Sechs sieben'])
    expect(spans.map((s) => s.start)).toEqual([0, expect.closeTo(2, 6), expect.closeTo(4, 6)])
    expect(spans.map((s) => s.end)).toEqual([2, expect.closeTo(4, 6), expect.closeTo(7, 6)])
  })

  it('times the cards on the cut timeline, after silence and dropped sentences are gone', () => {
    const base = project()
    const text: Record<string, string> = { 't1:1': 'Früher 5000 Euro', 't2:1': 'Heute frei' }
    const p = { ...base, seed: 1, sentences: base.sentences.map((r) => ({ ...r, text: text[r.id] ?? r.text })) }
    const events = justCutCards(p, cutPlan(p)).map((e) => ({ ...e, start: Math.round(e.start * 1000) / 1000, end: Math.round(e.end * 1000) / 1000 }))
    // source 3–5 s of take 1 plays at 2–4 s; take 2 minus its dropped first second plays at 4–7 s
    expect(events.map((e) => [e.type, e.start, e.end, 'text' in e ? e.text : 'display' in e ? e.display : ''])).toEqual([
      ['hook', 0, 2.5, 'Eins zwei drei'],
      ['number', 2.5, 4, '5.000 €'],
      ['chip', 2.5, 4, 'FRÜHER'],
      ['chip', 4, 7, 'HEUTE'],
      ['progress', 0, 7, ''],
      ['cta', 4, 7, 'Kommentiere SKILL'],
    ])
  })

  it('refuses a cut without speech', () => {
    const p = project()
    const silent = { ...p, analysis: { ...p.analysis!, takes: p.analysis!.takes.map((t) => ({ ...t, keeps: [] })) } }
    expect(() => cutPlan(silent)).toThrow(/Nichts zu schneiden/)
  })
})

describe('renderJustCut', () => {
  it('renders a 9:16 preview with B-roll, captions and hook', async () => {
    const dir = await tempRoot()
    const files: Record<string, string> = {
      t1: await makeClip(dir, 'take ü (1).mp4', { w: 1280, h: 720, dur: 6, audio: 'speechy' }),
      img: await makeImage(dir, 'foto.png', 800, 600),
    }
    const base = project()
    const p: Project = {
      ...base,
      hook: 'So geht das',
      seed: 1,
      justcut: { ...base.justcut, takeIds: ['t1'] },
      analysis: { ...base.analysis!, takes: [{ id: 't1', duration: 6, keeps: [r(0, 2.08), r(2.92, 5.08)], hdr: false }] },
      sentences: base.sentences.filter((s) => s.sourceId === 't1'),
    }
    const work = await mkdtemp(path.join(dir, 'job-'))
    const out = path.join(dir, 'ausgabe.mp4')
    const deps = { item: () => null, pathOf: async (id: string) => files[id], probe, canDecode, still: async (f: string) => f, musicPath: async () => null, encoder: await detectEncoder() }
    const total = await renderJustCut(p, 'preview', deps, ctl(), work, out)
    // keeps snap to whole frames: [0, 62/30] + [88/30, 152/30] = 4.2 s
    expect(total).toBeCloseTo(4.2, 3)
    const info = await probe(out)
    expect(info).toMatchObject({ width: 540, height: 960, hasAudio: true })
    expect(Math.abs(info.duration - total)).toBeLessThan(0.2)
    // no punch-in on any kept segment (rule 29: no punch-ins; it was 108 % on every second one)
    expect(await readFile(path.join(work, 'take-0.txt'), 'utf8')).not.toContain('zoompan')
  })

  it('a final render hands out its soundtrack before the picture, and the video carries exactly that sound', async () => {
    const dir = await tempRoot()
    const files: Record<string, string> = { t1: await makeClip(dir, 'take.mp4', { w: 640, h: 360, dur: 4, audio: 'speechy' }) }
    const base = project()
    const p: Project = {
      ...base,
      justcut: { ...base.justcut, takeIds: ['t1'] },
      analysis: { ...base.analysis!, takes: [{ id: 't1', duration: 4, keeps: [r(0, 1.5), r(2, 4)], hdr: false }] },
      sentences: [row('t1:0', 't1', 0, 1.5, 'Eins zwei'), row('t1:1', 't1', 2, 4, 'Drei vier')],
    }
    const out = path.join(dir, 'final.mp4')
    const seen: { file: string; videoThere: boolean }[] = []
    const c: JobControl = { ...ctl(), audio: (file) => seen.push({ file, videoThere: existsSync(out) }) }
    const deps = { item: () => null, pathOf: async (id: string) => files[id], probe, canDecode, still: async (f: string) => f, musicPath: async () => null, encoder: await detectEncoder() }
    await renderJustCut(p, 'final', deps, c, await mkdtemp(path.join(dir, 'job-')), out)
    expect(seen).toEqual([{ file: path.join(dir, 'final.sound.mp4'), videoThere: false }])
    const md5 = async (f: string) => (await run('ffmpeg', ['-v', 'error', '-i', f, '-map', '0:a', '-f', 'md5', '-'], { windowsHide: true })).stdout.trim()
    expect(await md5(out)).toBe(await md5(seen[0].file))
  })

  it('mixes the chosen music under the take, audible where the take is quiet', async () => {
    const dir = await tempRoot()
    const files: Record<string, string> = {
      t1: await makeClip(dir, 'take.mp4', { w: 640, h: 360, dur: 3, audio: 'speechy' }),
      beat: await makeTone(dir, 'beat.m4a', { dur: 1 }),
    }
    const base = project()
    // keep [0, 2.6]: tone until 2.0, then 0.6 s of the take's own silence
    const p = (music: string | null): Project => ({
      ...base,
      music,
      justcut: { ...base.justcut, takeIds: ['t1'] },
      analysis: { ...base.analysis!, takes: [{ id: 't1', duration: 3, keeps: [r(0, 2.6)], hdr: false }] },
      sentences: [row('t1:0', 't1', 0, 2, 'Eins zwei drei')],
    })
    const deps = { item: () => null, pathOf: async (id: string) => files[id], probe, canDecode, still: async (f: string) => f, musicPath: async (n: string) => (n === 'beat.m4a' ? files.beat : null), encoder: await detectEncoder() }
    await renderJustCut(p(null), 'preview', deps, ctl(), await mkdtemp(path.join(dir, 'job-')), path.join(dir, 'ohne.mp4'))
    await renderJustCut(p('beat.m4a'), 'preview', deps, ctl(), await mkdtemp(path.join(dir, 'job-')), path.join(dir, 'mit.mp4'))
    expect(await peak(path.join(dir, 'ohne.mp4'), 2.15, 0.35)).toBeLessThan(-60)
    expect(await peak(path.join(dir, 'mit.mp4'), 2.15, 0.35)).toBeGreaterThan(-45)
  })

  it('hits the hook, clicks a shutter only into an old-life B-roll, and leaves both out when sfx is off', async () => {
    const dir = await tempRoot()
    const files: Record<string, string> = {
      t1: await makeClip(dir, 'take.mp4', { w: 640, h: 360, dur: 6, audio: 'speechy' }),
      img: await makeImage(dir, 'foto.png', 800, 600),
    }
    const fx = { pop: await makeTone(dir, 'pop.m4a', { dur: 0.3 }), shutter: await makeTone(dir, 'shutter.m4a', { dur: 0.5 }) }
    const base = project()
    const p = (sfx: boolean, past = true): Project => ({
      ...base,
      sfx,
      justcut: { ...base.justcut, takeIds: ['t1'] },
      analysis: { ...base.analysis!, takes: [{ id: 't1', duration: 6, keeps: [r(0, 2.08), r(2.92, 5.08)], hdr: false }] },
      sentences: base.sentences.filter((s) => s.sourceId === 't1').map((s) => (s.brollId && past ? { ...s, brollMark: 'past' as const } : s)),
    })
    const deps = {
      item: () => null, pathOf: async (id: string) => files[id], probe, canDecode, still: async (f: string) => f, musicPath: async () => null,
      encoder: await detectEncoder(),
      sfx: async () => ({ ...emptySfxLibrary(), impact: [{ path: fx.pop, peakDb: -18, maxSeconds: 1.5, hit: 0 }], shutter: [{ path: fx.shutter, peakDb: -18, maxSeconds: 0.5, hit: 0 }] }),
    }
    const on = await mkdtemp(path.join(dir, 'job-'))
    await renderJustCut(p(true), 'preview', deps, ctl(), on, path.join(dir, 'mit.mp4'))
    const graph = await readFile(path.join(on, 'mix.wav.txt'), 'utf8')
    expect(graph).toContain('adelay=0:all=1[x0]')
    // the shutter starts 80 ms before the old-life B-roll cuts in, 0.4 s before its sentence
    const [o] = brollOverlays(p(true), cutPlan(p(true)))
    expect(graph).toContain(`adelay=${Math.round((o.at - 0.08) * 1000)}:all=1[x1]`)
    expect(graph).toContain('[v][sfx]amix=inputs=2')
    expect((await probe(path.join(dir, 'mit.mp4'))).hasAudio).toBe(true)
    // the worker reads what is already mixed from the card timeline
    const cards = JSON.parse(await readFile(path.join(dir, 'mit.cards.json'), 'utf8'))
    expect(cards.sfx).toEqual([
      { t: 0, role: 'impact', file: 'pop.m4a', dur: 1.5 },
      { t: expect.closeTo(o.at - 0.08, 3), role: 'shutter', file: 'shutter.m4a', dur: 0.5 },
    ])
    // an ordinary B-roll cut stays silent
    const plain = await mkdtemp(path.join(dir, 'job-'))
    await renderJustCut(p(true, false), 'preview', deps, ctl(), plain, path.join(dir, 'plain.mp4'))
    expect(JSON.parse(await readFile(path.join(dir, 'plain.cards.json'), 'utf8')).sfx.map((e: { role: string }) => e.role)).toEqual(['impact'])
    const off = await mkdtemp(path.join(dir, 'job-'))
    await renderJustCut(p(false), 'preview', deps, ctl(), off, path.join(dir, 'ohne.mp4'))
    expect(await readFile(path.join(off, 'mix.wav.txt'), 'utf8')).not.toContain('sfx')
  })

  it('exports cards as json and burns nothing, burns them in ass mode, does neither when off', async () => {
    const dir = await tempRoot()
    const files: Record<string, string> = { t1: await makeClip(dir, 'take.mp4', { w: 640, h: 360, dur: 3, audio: 'speechy' }) }
    const base = project()
    const p = (cards: 'ass' | 'json' | 'off'): Project => ({
      ...base,
      cards,
      seed: 2,
      justcut: { ...base.justcut, takeIds: ['t1'] },
      analysis: { ...base.analysis!, takes: [{ id: 't1', duration: 3, keeps: [r(0, 2.6)], hdr: false }] },
      sentences: [row('t1:0', 't1', 0, 2, 'Ich verdiene 5000 Euro')],
    })
    const deps = { item: () => null, pathOf: async (id: string) => files[id], probe, canDecode, still: async (f: string) => f, musicPath: async () => null, encoder: await detectEncoder() }
    const subs: Record<string, string> = {}
    const exists = (f: string) => stat(f).then(() => true, () => false)
    for (const mode of ['json', 'ass', 'off'] as const) {
      const work = await mkdtemp(path.join(dir, 'job-'))
      await renderJustCut(p(mode), 'preview', deps, ctl(), work, path.join(dir, `${mode}.mp4`))
      subs[mode] = await readFile(path.join(work, 'subs.ass'), 'utf8')
    }
    const json = JSON.parse(await readFile(path.join(dir, 'json.cards.json'), 'utf8'))
    expect(json).toMatchObject({ duration: expect.closeTo(2.6, 3), width: 540, height: 960, orientation: 'portrait', seed: 2, sfx: [] })
    expect(json.sentences).toEqual([{ id: 't1:0', start: 0, end: 2, text: 'Ich verdiene 5000 Euro' }])
    expect(json.wordTiming).toBe('estimated')
    expect(json.words.map((x: { text: string }) => x.text)).toEqual(['Ich', 'verdiene', '5000', 'Euro'])
    expect(json.words[0].start).toBe(0)
    expect(json.words.at(-1).end).toBeCloseTo(2, 3)
    // 2.6 s leave no room after the 2.5 s hook for an amount or a 1 s end card
    expect(json.events.map((e: { type: string }) => e.type)).toEqual(['hook', 'progress'])
    expect(json.events[0]).toMatchObject({ type: 'hook', start: 0, end: 2.5, text: 'Ich verdiene 5000 Euro', accent: '#22D3EE' })
    expect(subs.json).toBe(subs.off)
    expect(subs.json).not.toContain('CardBox')
    expect(subs.ass).toContain('Style: CardBox,')
    expect(await exists(path.join(dir, 'ass.cards.json'))).toBe(false)
    expect(await exists(path.join(dir, 'off.cards.json'))).toBe(false)
  })

  it('renders 16:9 when the project is landscape: B-roll, captions and cards in 960×540', async () => {
    const dir = await tempRoot()
    const files: Record<string, string> = {
      t1: await makeClip(dir, 'take.mp4', { w: 1280, h: 720, dur: 6, audio: 'speechy' }),
      img: await makeImage(dir, 'foto.png', 600, 800),
    }
    const base = project()
    const p: Project = {
      ...base,
      orientation: 'landscape',
      seed: 1,
      justcut: { ...base.justcut, takeIds: ['t1'] },
      analysis: { ...base.analysis!, takes: [{ id: 't1', duration: 6, keeps: [r(0, 2.08), r(2.92, 5.08)], hdr: false }] },
      sentences: base.sentences.filter((s) => s.sourceId === 't1'),
    }
    const work = await mkdtemp(path.join(dir, 'job-'))
    const out = path.join(dir, 'quer.mp4')
    const deps = { item: () => null, pathOf: async (id: string) => files[id], probe, canDecode, still: async (f: string) => f, musicPath: async () => null, encoder: await detectEncoder() }
    await renderJustCut(p, 'preview', deps, ctl(), work, out)
    expect(await probe(out)).toMatchObject({ width: 960, height: 540, hasAudio: true })
    expect(await readFile(path.join(work, 'take-0.txt'), 'utf8')).toContain('crop=960:540')
    expect(await readFile(path.join(work, 'compose.txt'), 'utf8')).toContain('crop=960:540')
    const subs = await readFile(path.join(work, 'subs.ass'), 'utf8')
    expect(subs).toContain('PlayResX: 1920\nPlayResY: 1080\n')
    const json = JSON.parse(await readFile(path.join(dir, 'quer.cards.json'), 'utf8'))
    expect(json).toMatchObject({ width: 960, height: 540, orientation: 'landscape' })
  })

  it('burns landscape cards on the 16:9 canvas in ass mode', async () => {
    const dir = await tempRoot()
    const files: Record<string, string> = { t1: await makeClip(dir, 'take.mp4', { w: 640, h: 360, dur: 3, audio: 'speechy' }) }
    const base = project()
    const p: Project = {
      ...base,
      orientation: 'landscape',
      cards: 'ass',
      justcut: { ...base.justcut, takeIds: ['t1'] },
      analysis: { ...base.analysis!, takes: [{ id: 't1', duration: 3, keeps: [r(0, 2.6)], hdr: false }] },
      sentences: [row('t1:0', 't1', 0, 2, 'Ich zeig dir wie')],
    }
    const work = await mkdtemp(path.join(dir, 'job-'))
    const deps = { item: () => null, pathOf: async (id: string) => files[id], probe, canDecode, still: async (f: string) => f, musicPath: async () => null, encoder: await detectEncoder() }
    await renderJustCut(p, 'preview', deps, ctl(), work, path.join(dir, 'ass.mp4'))
    const subs = await readFile(path.join(work, 'subs.ass'), 'utf8')
    expect(subs).toContain('PlayResX: 1920')
    expect(subs).toContain(String.raw`\t(\clip(0,0,1920,8))`)
  })

  it('renders a house caption preset and hands libass the fonts folder', async () => {
    const dir = await tempRoot()
    const fonts = path.join(dir, 'schriften')
    await mkdir(fonts)
    const files: Record<string, string> = { t1: await makeClip(dir, 'take.mp4', { w: 640, h: 360, dur: 3, audio: 'speechy' }) }
    const base = project()
    const p: Project = {
      ...base,
      captions: { enabled: true, position: 'lower', style: 'montserrat-orange-bounce', hide: [[0, 0.5]] },
      justcut: { ...base.justcut, takeIds: ['t1'] },
      analysis: { ...base.analysis!, takes: [{ id: 't1', duration: 3, keeps: [r(0, 2.6)], hdr: false }] },
      sentences: [row('t1:0', 't1', 0, 2, 'Ich verdiene heute 5000 Euro')],
    }
    const work = await mkdtemp(path.join(dir, 'job-'))
    const deps = { item: () => null, pathOf: async (id: string) => files[id], probe, canDecode, still: async (f: string) => f, musicPath: async () => null, encoder: await detectEncoder(), fontsDir: fonts }
    await renderJustCut(p, 'preview', deps, ctl(), work, path.join(dir, 'stil.mp4'))
    const subs = await readFile(path.join(work, 'subs.ass'), 'utf8')
    // no Montserrat-Black.ttf in the folder: the Windows fallback carries the look
    expect(subs).toMatch(/^Style: Cap,Arial Black,40,/m)
    // the first word sits in the hide range
    expect(subs.match(/^Dialogue: 0,.*$/gm)!.join('\n')).not.toContain('Ich')
    expect(subs).toContain('verdiene')
    expect(await readFile(path.join(work, 'compose.txt'), 'utf8')).toMatch(/ass=subs\.ass:fontsdir=.*schriften/)
    expect(await probe(path.join(dir, 'stil.mp4'))).toMatchObject({ width: 540, height: 960 })
  })
})

