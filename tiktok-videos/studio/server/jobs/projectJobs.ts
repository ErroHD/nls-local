import { mkdtemp, rm } from 'node:fs/promises'
import path from 'node:path'
import { analysisFresh, cardsMode } from '../../shared/project'
import type { JobState, Project, Quality, RenderRecord } from '../../shared/types'
import { analyzeProject } from '../analyze/run'
import { musicPath } from '../media/music'
import { loadSfxLibrary } from '../media/sfxLibrary'
import type { AppContext } from '../context'
import { slug, stamp } from '../projects/edits'
import { renderAnonym } from '../render/anonym'
import { renderJustCut } from '../render/justcut'
import { cardsFileName } from '../render/cardsOut'
import { assertDiskSpace } from '../system/disk'
import type { JobControl } from './queue'

const KEEP_RENDERS = 30

async function mustGet(ctx: AppContext, id: string): Promise<Project> {
  const p = await ctx.store.get(id)
  if (!p) throw new Error('Projekt nicht gefunden')
  return p
}

async function analyzeAndStore(ctx: AppContext, p: Project, ctl: JobControl): Promise<Project> {
  const next = await analyzeProject(p, ctx.analyzeDeps, ctl)
  const saved = await ctx.store.update(p.id, (cur) => ({ ...cur, analysis: next.analysis, sentences: next.sentences }), { touch: false })
  ctx.hub.send({ type: 'project', projectId: p.id })
  return saved
}

export function startAnalyze(ctx: AppContext, projectId: string): JobState {
  return ctx.queue.enqueue(projectId, 'analyze', async (ctl) => {
    await analyzeAndStore(ctx, await mustGet(ctx, projectId), ctl)
    return null
  })
}

export function startRender(ctx: AppContext, projectId: string, quality: Quality): JobState {
  return ctx.queue.enqueue(projectId, quality, async (ctl) => {
    let p = await mustGet(ctx, projectId)
    if (analysisFresh(p)) {
      ctl.skip('laden')
      ctl.skip('transkribieren')
    } else {
      p = await analyzeAndStore(ctx, p, ctl)
    }
    await assertDiskSpace(ctx.dirs.root)
    const name = quality === 'preview' ? `${slug(p.name)}-preview.mp4` : `${slug(p.name)}-${stamp()}.mp4`
    const outFile = path.join(ctx.dirs.output, name)
    const work = await mkdtemp(path.join(ctx.dirs.jobs, `${p.id}-`))
    const deps = { ...ctx.media, encoder: ctx.encoder, musicPath: (name: string) => musicPath(ctx.dirs.music, name), sfx: () => loadSfxLibrary(), fontsDir: ctx.dirs.fonts, proxyDir: path.join(ctx.dirs.cache, 'proxy') }
    try {
      const duration =
        p.format === 'justcut'
          ? await renderJustCut(p, quality, deps, ctl, work, outFile)
          : await renderAnonym(p, quality, deps, ctl, work, outFile)
      const url = `/files/output/${encodeURIComponent(name)}`
      const record: RenderRecord = { file: name, url, quality, createdAt: new Date().toISOString(), duration }
      if (cardsMode(p) === 'json') record.cardsFile = cardsFileName(name)
      await ctx.store.update(
        p.id,
        (cur) => ({ ...cur, renders: [record, ...cur.renders.filter((r) => r.file !== name)].slice(0, KEEP_RENDERS) }),
        { touch: false },
      )
      ctx.hub.send({ type: 'project', projectId: p.id })
      return url
    } finally {
      await rm(work, { recursive: true, force: true })
    }
  })
}
