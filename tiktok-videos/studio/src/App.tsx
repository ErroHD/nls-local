import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { FolderKey, Project, ServerEvent } from '../shared/types'
import { LightField, useAmbientImage } from '@/components/Ambient'
import { Builder } from '@/components/Builder'
import { Library } from '@/components/Library'
import { Player } from '@/components/Player'
import { TopBar } from '@/components/TopBar'
import { api, thumbUrl, type LibraryState } from '@/lib/api'
import type { Action } from '@/lib/flow'
import { jobsFromServer, withJob, type JobMap } from '@/lib/jobs'
import { once } from '@/lib/once'
import { useServerEvents } from '@/lib/useServerEvents'

const FOLDERS: FolderKey[] = ['justcut', 'anonym', 'audios', 'fotos']
// kiaudios is read by the render worker only (KI-Story), not shown here
const EMPTY: LibraryState = { justcut: [], anonym: [], audios: [], fotos: [], kiaudios: [] }
const SAVE_DELAY_MS = 400
const JUMPS = [
  ['#bibliothek', 'Bibliothek'],
  ['#bauen', 'Bauen'],
  ['#player', 'Player'],
] as const

/* overflow-clip, not hidden: it rounds the corners without becoming a scroll
   container, so sticky bars inside still stick to the viewport below xl. */
const PANEL = 'glass glass-edge min-w-0 scroll-mt-32 overflow-clip xl:min-h-0'
const SCROLL = 'glass-scroll xl:h-full xl:overflow-y-auto xl:scroll-pb-28'

const errorText = (err: unknown) => (err instanceof Error ? err.message : String(err))

/** Module-level so StrictMode's double effect cannot create two starter projects. */
const bootProjects = once(async () => {
  const list = await api.projects()
  return list.length ? list : [await api.createProject('Mein erstes Video', 'justcut')]
})

export default function App() {
  const [library, setLibrary] = useState<LibraryState>(EMPTY)
  const [libraryState, setLibraryState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [libraryError, setLibraryError] = useState<string | null>(null)
  const [projects, setProjects] = useState<Project[]>([])
  const [project, setProject] = useState<Project | null>(null)
  const [jobs, setJobs] = useState<JobMap>({})
  const [free, setFree] = useState<number | null>(null)
  const [music, setMusic] = useState<string[]>([])
  const [actionError, setActionError] = useState<string | null>(null)
  const saveTimer = useRef<number | null>(null)
  const pending = useRef<Project | null>(null)

  const loadLibrary = useCallback(async () => {
    setLibraryState('loading')
    setLibraryError(null)
    const results = await Promise.allSettled(FOLDERS.map((f) => api.library(f)))
    const next: LibraryState = { ...EMPTY }
    const errors: string[] = []
    results.forEach((r, i) => {
      if (r.status === 'fulfilled') next[FOLDERS[i]] = r.value
      else errors.push(errorText(r.reason))
    })
    setLibrary(next)
    setLibraryError(errors[0] ?? null)
    setLibraryState(errors.length === FOLDERS.length ? 'error' : 'ready')
  }, [])

  useEffect(() => {
    void loadLibrary()
    void api.jobs().then((list) => setJobs(jobsFromServer(list)))
    void api.disk().then((d) => setFree(d.free))
    void api.music().then(setMusic)
    void bootProjects().then((list) => {
      setProjects(list)
      setProject((cur) => cur ?? list[0])
    })
  }, [loadLibrary])

  const flush = useCallback(async () => {
    if (saveTimer.current !== null) {
      window.clearTimeout(saveTimer.current)
      saveTimer.current = null
    }
    const p = pending.current
    pending.current = null
    if (!p) return
    const saved = await api.saveProject(p)
    setProjects((list) => list.map((x) => (x.id === saved.id ? saved : x)))
    setProject((cur) => (cur && cur.id === saved.id && pending.current === null ? { ...cur, updatedAt: saved.updatedAt } : cur))
  }, [])

  const change = useCallback(
    (next: Project) => {
      setProject(next)
      pending.current = next
      if (saveTimer.current !== null) window.clearTimeout(saveTimer.current)
      saveTimer.current = window.setTimeout(() => void flush().catch((e: unknown) => setActionError(errorText(e))), SAVE_DELAY_MS)
    },
    [flush],
  )

  const refreshProject = useCallback(
    async (id: string) => {
      await flush()
      const fresh = await api.project(id)
      setProject((cur) => (cur?.id === id ? fresh : cur))
      setProjects((list) => list.map((x) => (x.id === id ? fresh : x)))
    },
    [flush],
  )

  const resync = () => {
    void api.jobs().then((list) => setJobs(jobsFromServer(list)))
    void api.disk().then((d) => setFree(d.free))
    void api.music().then(setMusic)
    void loadLibrary()
    if (project) void refreshProject(project.id)
  }

  useServerEvents((ev: ServerEvent) => {
    switch (ev.type) {
      case 'job':
        setJobs((j) => withJob(j, ev.job, 'event'))
        break
      case 'download':
        setLibrary((lib) => ({ ...lib, [ev.folder]: lib[ev.folder].map((i) => (i.id === ev.id ? { ...i, local: ev.local } : i)) }))
        if (ev.local.state === 'local') void api.disk().then((d) => setFree(d.free))
        break
      case 'disk':
        setFree(ev.free)
        break
      case 'project':
        if (project?.id === ev.projectId) void refreshProject(ev.projectId)
        break
    }
  }, resync)

  const run = useCallback(
    async (action: Action) => {
      if (!project) return
      setActionError(null)
      try {
        await flush()
        const job = action === 'analyze' ? await api.analyze(project.id) : await api.render(project.id, action)
        setJobs((j) => withJob(j, job, 'response'))
      } catch (err) {
        setActionError(errorText(err))
      }
    },
    [project, flush],
  )

  const download = useCallback(async (ids: string[]) => {
    setActionError(null)
    try {
      await api.download(ids)
    } catch (err) {
      setActionError(errorText(err))
    }
  }, [])

  const newProject = useCallback(async () => {
    await flush()
    const p = await api.createProject(`Video ${projects.length + 1}`, project?.format ?? 'justcut')
    setProjects((list) => [p, ...list])
    setProject(p)
  }, [flush, projects.length, project?.format])

  const selectProject = useCallback(
    async (id: string) => {
      await flush()
      setProject(await api.project(id))
    },
    [flush],
  )

  const projectJobs = useMemo(
    () => Object.values(jobs).filter((j) => j.projectId === project?.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [jobs, project?.id],
  )
  /* The room is lit by the footage this video is made of, until its render plays. */
  const footageIds = project ? (project.format === 'justcut' ? project.justcut.takeIds : project.anonym.poolIds) : null
  const ambientUrl = useMemo(() => {
    if (!footageIds) return null
    const all = new Map(Object.values(library).flat().map((i) => [i.id, i]))
    const first = footageIds.map((id) => all.get(id)).find((i) => i?.thumb)
    return first ? thumbUrl(first.id) : null
  }, [footageIds, library])
  useAmbientImage(ambientUrl)
  const busy = projectJobs.some((j) => j.status === 'queued' || j.status === 'running')
  const runningJob = Object.values(jobs).find((j) => j.status === 'running') ?? null
  const newest = project?.renders[0]?.createdAt ?? ''

  return (
    <div className="relative min-h-svh text-ink-100">
      <LightField className="fixed inset-0 -z-10" />
      <div className="sticky top-0 z-20 xl:p-4">
        <div className="glass-bar glass-edge relative border-b border-line-200 xl:glass xl:border-b-0">
          <TopBar projects={projects} project={project} free={free} runningJob={runningJob} onSelect={(id) => void selectProject(id)} onNew={() => void newProject()} />
          <nav aria-label="Bereiche" className="flex gap-1 border-t border-line-200 px-3 py-1.5 xl:hidden">
            {JUMPS.map(([href, label]) => (
              <a key={href} href={href} className="rounded-card px-3 py-1.5 text-sm text-ink-300 transition-colors duration-150 hover:bg-ground-panel hover:text-ink-100">
                {label}
              </a>
            ))}
          </nav>
        </div>
      </div>
      {actionError && (
        <p role="alert" className="glass mx-3 mt-3 px-4 py-3 text-sm text-state-fault-text xl:mt-0 xl:mb-3">
          {actionError}
        </p>
      )}
      <main className="grid gap-3 p-3 md:grid-cols-2 xl:h-[calc(100svh-5rem)] xl:grid-cols-[22rem_minmax(0,1fr)_26rem] xl:gap-4 xl:p-4 xl:pt-0">
        <section id="bibliothek" aria-labelledby="h-bibliothek" className={`${PANEL} md:row-span-2 xl:row-span-1`}>
          <div className={SCROLL}>
            <Library items={library} state={libraryState} error={libraryError} onDownload={(ids) => void download(ids)} onRetry={() => void loadLibrary()} />
          </div>
        </section>
        <section id="bauen" aria-labelledby="h-bauen" className={PANEL}>
          <div className={SCROLL}>
            {project ? (
              <Builder
                project={project}
                library={library}
                music={music}
                busy={busy}
                onChange={change}
                onRun={(a) => void run(a)}
                onRefreshMusic={() => void api.music().then(setMusic)}
              />
            ) : (
              <p id="h-bauen" className="p-6 text-sm text-ink-300">
                Lade Projekt …
              </p>
            )}
          </div>
        </section>
        <section id="player" aria-labelledby="h-player" className={PANEL}>
          <div className={SCROLL}>
            <Player key={`${project?.id ?? ''}-${newest}`} project={project} job={projectJobs[0] ?? null} />
          </div>
        </section>
      </main>
    </div>
  )
}
