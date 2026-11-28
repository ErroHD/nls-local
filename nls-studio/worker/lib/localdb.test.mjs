import { describe, expect, it } from 'vitest'
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createLocalDb, fileTitle, lineDump, readPlan, videoRel, waitForPlan } from './localdb.mjs'
import { venvPython } from './cpu.mjs'

const job = { id: 'e62ccd29-0000-4000-8000-000000000000', format: 'justcut', title: 'Just Cut 28.11.2026', created_at: '2026-11-28T14:06:45.000Z' }

describe('NLS Local worker adapter', () => {
  it('names files <Format>/<date>-<title>-<id6>.<ext>, safe on every OS', () => {
    expect(videoRel(job, 'mp4')).toMatch(/^Just Cut\/2026-11-2[89]-Just Cut-e62ccd\.mp4$/)
    expect(videoRel({ ...job, format: 'slideshow', title: 'a/b:c?' }, 'zip')).toMatch(/^Slideshow\/\d{4}-\d\d-\d\d-a b c-e62ccd\.zip$/)
    expect(fileTitle('', 'ki')).toBe('KI-Story')
  })

  it('copies an upload into Videos and maps storage_path for the server', async () => {
    const home = mkdtempSync(path.join(os.tmpdir(), 'nls-home-'))
    const src = path.join(home, 'render.mp4')
    writeFileSync(src, 'video')
    const calls = []
    const fetchImpl = async (url, init = {}) => {
      calls.push({ url, init })
      const body = url.endsWith('/claim') ? job : url.includes('/jobs/') && init.method === 'PATCH' ? { ok: true } : {}
      return new Response(JSON.stringify(body), { status: 200 })
    }
    const db = createLocalDb({ serverUrl: 'http://x', home, workerName: 'lokal', fetchImpl })
    expect((await db.claim('lokal')).id).toBe(job.id)
    expect(await db.upload(`lokal/${job.id}.mp4`, src)).toBe(5)
    const rel = videoRel(job, 'mp4')
    expect(readFileSync(path.join(home, 'Videos', rel), 'utf8')).toBe('video')
    expect(await db.update(job.id, { status: 'fertig', storage_path: `lokal/${job.id}.mp4` })).toBe(true)
    const patch = JSON.parse(calls.at(-1).init.body)
    expect(patch).toEqual({ worker: 'lokal', patch: { status: 'fertig', storage_path: rel } })
    expect(calls.every((c) => c.init.headers['X-NLS'] === '1')).toBe(true)
    expect(await db.expired(7)).toEqual([])
    expect(await db.getSecret('anthropic_api_key')).toBeNull()
    writeFileSync(path.join(home, 'settings.json'), JSON.stringify({ anthropicKey: ' sk-test ' }))
    expect(await db.getSecret('anthropic_api_key')).toBe('sk-test')
  })

  it('a refused combination reads as a duplicate key (lib/unique.mjs isComboClash)', async () => {
    const db = createLocalDb({ serverUrl: 'http://x', home: os.tmpdir(), fetchImpl: async () => new Response('{"error":"x"}', { status: 409 }) })
    await expect(db.claimCombo({ combo: 'a' })).rejects.toThrow(/duplicate key/)
  })

  it('Claude in the loop: dump, wait, read the plan; rules after the timeout', async () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'nls-plans-'))
    const sentences = [{ words: [{ w: 'Ich', s: 0.5, e: 0.7 }, { w: 'verdiene', s: 1.0, e: 1.2 }, { w: '50.000', s: 1.3, e: 1.9 }] }]
    const windows = [{ start: 1.2, end: 3.0 }]
    expect(lineDump(windows, sentences).windows[0].now).toBe('verdiene 50.000')
    const updates = []
    const db = { update: async (_id, p) => updates.push(p) }
    const plan = path.join(dir, 'e62ccd29.plan.json')
    setTimeout(() => writeFileSync(plan, JSON.stringify({ scenes: [{ i: 0, comp: 'lcounter', value: 50000 }] })), 30)
    const got = await waitForPlan({ dir, job, windows, sentences, db, waitMin: 0.05, pollMs: 10 })
    expect(got).toEqual([{ i: 0, comp: 'lcounter', value: 50000 }])
    expect(existsSync(path.join(dir, 'e62ccd29.dump.json'))).toBe(true)
    expect(updates.map((u) => u.plan.state)).toEqual(['wartet', 'fertig'])
    expect(readPlan(path.join(dir, 'missing.json'))).toBeNull()
    const none = await waitForPlan({ dir, job: { ...job, id: 'ffffffff-1' }, windows, sentences, db, waitMin: 0.001, pollMs: 10 })
    expect(none).toBeNull()
    expect(updates.at(-1).plan.state).toBe('regeln')
  })

  it('NLS_PYTHON wins over the editor venv', () => {
    expect(venvPython('/r', 'linux', { NLS_PYTHON: '/opt/py' })).toBe('/opt/py')
    expect(venvPython('/r', 'linux', {})).toBe(path.join('/r', '.venv', 'bin', 'python'))
  })
})

describe('local file times', async () => {
  const { driveTime } = await import('./select.mjs')
  it('driveTime reads the ISO modification time of a local file (newest material first)', () => {
    expect(driveTime('2026-11-28T14:00:44.897Z')).toBe(Date.parse('2026-11-28T14:00:44.897Z'))
    expect(driveTime('Nov 6, 2026')).toBe(new Date(2026, 10, 6).getTime())
  })
})
