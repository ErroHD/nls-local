import { describe, expect, it } from 'vitest'
import type { JobState, ServerEvent } from '../../shared/types'
import { FfmpegError } from '../render/ffmpeg'
import { createHub } from './hub'
import { createQueue } from './queue'

const tick = () => new Promise((r) => setTimeout(r, 0))

describe('queue', () => {
  it('runs one job at a time and tracks phases', async () => {
    const updates: JobState[] = []
    let clock = 0
    // Each call advances a second, so the 250 ms emit throttle never hides an update here.
    const q = createQueue((j) => updates.push(structuredClone(j)), () => (clock += 1000))
    let release!: () => void
    const gate = new Promise<void>((r) => (release = r))
    const a = q.enqueue('p1', 'preview', async (ctl) => {
      ctl.phase('schneiden')
      ctl.progress(0.5)
      await gate
      ctl.phase('rendern')
      return '/files/output/a.mp4'
    })
    const b = q.enqueue('p2', 'analyze', async () => null)
    await tick()
    expect(q.get(a.id)?.status).toBe('running')
    expect(q.get(b.id)?.status).toBe('queued')
    expect(q.busy('p1')).toBe(true)
    release()
    await tick(); await tick(); await tick()
    const done = q.get(a.id)!
    expect(done.status).toBe('done')
    expect(done.output).toBe('/files/output/a.mp4')
    expect(done.phases).toEqual({ laden: 'skip', transkribieren: 'skip', schneiden: 'done', rendern: 'done' })
    expect(q.get(b.id)?.status).toBe('done')
    expect(updates.some((u) => u.id === a.id && u.percent === 50)).toBe(true)
  })

  it('records errors with the ffmpeg log', async () => {
    const q = createQueue(() => {})
    const j = q.enqueue('p', 'final', async (ctl) => {
      ctl.phase('rendern')
      throw new FfmpegError('ffmpeg ist mit Code 1 abgebrochen', ['zeile 1', 'zeile 2'])
    })
    await tick(); await tick()
    const s = q.get(j.id)!
    expect(s.status).toBe('error')
    expect(s.phases.rendern).toBe('error')
    expect(s.message).toMatch(/Code 1/)
    expect(s.log).toEqual(['zeile 1', 'zeile 2'])
  })
})

describe('hub', () => {
  it('writes server-sent events to every client', () => {
    const hub = createHub()
    const written: string[] = []
    let onClose: () => void = () => {}
    const res = {
      writeHead: () => res,
      write: (s: string) => { written.push(s); return true },
      on: (_e: string, cb: () => void) => { onClose = cb; return res },
    }
    hub.add(res as never)
    const ev: ServerEvent = { type: 'disk', free: 5 }
    hub.send(ev)
    expect(written.at(-1)).toBe(`data: ${JSON.stringify(ev)}\n\n`)
    expect(hub.size()).toBe(1)
    onClose()
    expect(hub.size()).toBe(0)
  })
})
