import { describe, expect, it } from 'vitest'
import { defaultProject } from '../../shared/project'
import type { LibraryItem, Phase, Project, Segment } from '../../shared/types'
import type { JobControl } from '../jobs/queue'
import { analyzeProject, type AnalyzeDeps } from './run'

function ctl(): JobControl & { seen: Phase[] } {
  const seen: Phase[] = []
  return { seen, phase: (p) => { seen.push(p) }, skip: () => {}, progress: () => {}, signal: new AbortController().signal }
}

const TRANSCRIPTS: Record<string, Segment[]> = {
  '/m/take1': [
    { start: 0, end: 2, text: 'Ich war früher pleite' },
    { start: 3, end: 5, text: 'Ich war früher komplett pleite' },
  ],
  '/m/take2': [{ start: 0, end: 2, text: 'Heute läuft es' }],
  '/m/vo': [
    { start: 0.2, end: 3, text: 'Heute läuft es' },
    { start: 3.2, end: 6, text: 'Früher war alles anders' },
  ],
}

function deps(over: Partial<AnalyzeDeps> = {}): AnalyzeDeps {
  const item = (id: string): LibraryItem => ({
    id, title: `Titel ${id}`, kind: 'video', thumb: null, modified: '', folder: 'anonym', size: 1,
    oldLife: id.startsWith('old'), local: { state: 'local', path: `/m/${id}` },
  })
  return {
    item,
    pathOf: async (id) => `/m/${id}`,
    probe: async (file) => ({
      duration: file.includes('take') ? 6 : 10, width: 1080, height: 1920,
      hasAudio: !file.includes('mute'), hasVideo: file !== '/m/vo', hdr: false, isImage: /\.(png|heic)$/.test(file),
    }),
    canDecode: async (file) => !file.endsWith('.heic'),
    still: async (file) => file,
    transcribe: async (file) => TRANSCRIPTS[file] ?? [],
    detectSilence: async () => [{ start: 2, end: 3 }],
    ensureModels: async (on) => { on(1); return false },
    ...over,
  }
}

const justcut = (takeIds: string[]): Project => {
  const p = defaultProject('p-a-0000', 'T', 'justcut')
  return { ...p, justcut: { ...p.justcut, takeIds } }
}
const anonym = (poolIds: string[]): Project => {
  const p = defaultProject('p-b-0000', 'T', 'anonym')
  return { ...p, anonym: { ...p.anonym, voiceoverId: 'vo', poolIds } }
}

describe('analyzeProject – just cut', () => {
  it('transcribes, finds keeps and drops the restarted sentence', async () => {
    const c = ctl()
    const p = await analyzeProject(justcut(['take1', 'take2']), deps(), c)
    expect(c.seen).toEqual(['laden', 'transkribieren'])
    const keeps = [{ start: 0, end: 2.12 }, { start: 2.88, end: 6 }] // 0.12 s around speech (word endings were clipped at 0.08)
    expect(p.analysis?.takes.map((t) => t.keeps)).toEqual([keeps, keeps])
    expect(p.sentences.map((r) => [r.id, r.dropped])).toEqual([['take1:0', true], ['take1:1', false], ['take2:0', false]])
    expect(p.analysis?.signature).toBe('justcut|take1,take2|0.45|true')
  })

  it('keeps a manual B-roll choice when the sentence is unchanged', async () => {
    const first = await analyzeProject(justcut(['take2']), deps(), ctl())
    const edited = { ...first, sentences: first.sentences.map((r) => ({ ...r, brollId: 'clipA', auto: false, brollMark: 'past' as const })) }
    const again = await analyzeProject(edited, deps(), ctl())
    expect(again.sentences[0]).toMatchObject({ brollId: 'clipA', auto: false, brollMark: 'past' })
  })

  it('keeps the user’s in/out choice for a sentence across re-analysis', async () => {
    const first = await analyzeProject(justcut(['take1']), deps(), ctl())
    expect(first.sentences.map((r) => r.dropped)).toEqual([true, false])
    const edited = {
      ...first,
      justcut: { ...first.justcut, silenceMin: 0.6 },
      sentences: first.sentences.map((r) => ({ ...r, dropped: !r.dropped, manualDrop: true })),
    }
    const again = await analyzeProject(edited, deps(), ctl())
    expect(again.sentences.map((r) => [r.dropped, r.manualDrop])).toEqual([[false, true], [true, true]])
  })

  it('refuses empty selections and silent files', async () => {
    await expect(analyzeProject(justcut([]), deps(), ctl())).rejects.toThrow(/Keine Takes/)
    await expect(analyzeProject(justcut(['take-mute']), deps(), ctl())).rejects.toThrow(/keine Tonspur/)
  })
})

describe('analyzeProject – anonym', () => {
  it('fills B-roll, prefers old-life clips for keywords, skips unreadable pictures', async () => {
    const p = await analyzeProject(anonym(['clipA', 'old1', 'kaputt.heic', 'foto.png']), deps(), ctl())
    expect(p.analysis?.voiceoverDuration).toBe(10)
    expect(p.analysis?.warnings).toEqual(['Titel kaputt.heic: übersprungen (Format nicht lesbar)'])
    expect(p.sentences[1].brollId).toBe('old1')
    expect(['clipA', 'foto.png']).toContain(p.sentences[0].brollId)
  })

  it('trims dead air off the voiceover and shifts the sentences with it', async () => {
    const silent = deps({ detectSilence: async (file) => (file === '/m/vo' ? [{ start: 0, end: 0.44 }, { start: 9.2, end: 10 }] : []) })
    const p = await analyzeProject(anonym(['clipA']), silent, ctl())
    expect(p.analysis?.voiceoverStart).toBe(0.39)
    expect(p.analysis?.voiceoverDuration).toBeCloseTo(8.91, 6)
    expect(p.sentences.map((r) => [r.start, r.end])).toEqual([[0, 2.61], [2.81, 5.61]])
  })

  it('checks phone photos through their converted still', async () => {
    const p = await analyzeProject(anonym(['clipA', 'iphone.heic']), deps({ still: async (f) => f.replace(/\.heic$/, '.jpg') }), ctl())
    expect(p.analysis?.warnings).toEqual([])
  })

  it('refuses an empty pool', async () => {
    await expect(analyzeProject(anonym(['kaputt.heic']), deps(), ctl())).rejects.toThrow(/Pool ist leer/)
  })
})
