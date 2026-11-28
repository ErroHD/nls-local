import { describe, expect, test } from 'vitest'
import { createHeartbeat, isMissingWorkersTable, MISSING_RETRY_MS } from './heartbeat.mjs'
import { createSupabase } from './supabase.mjs'

const JOB = '0b4f8f2e-2f6e-4b7a-9d55-0a4f5c1d2e3f'

function setup({ fail } = {}) {
  const sent = []
  const logs = []
  let t = Date.parse('2026-11-23T20:00:00Z')
  let job = null
  const hb = createHeartbeat({
    send: async (row) => {
      if (fail) throw fail()
      sent.push(row)
    },
    name: 'render-pc-w1',
    version: 'abc1234',
    current: () => job,
    log: (m) => logs.push(m),
    now: () => t,
  })
  return { hb, sent, logs, setJob: (j) => (job = j), advance: (ms) => (t += ms) }
}

describe('heartbeat', () => {
  test('sends name, time, current job and version', async () => {
    const s = setup()
    await s.hb.beat()
    s.setJob({ id: JOB })
    await s.hb.beat()
    expect(s.sent).toEqual([
      { name: 'render-pc-w1', last_seen: '2026-11-23T20:00:00.000Z', current_job: null, version: 'abc1234' },
      { name: 'render-pc-w1', last_seen: '2026-11-23T20:00:00.000Z', current_job: JOB, version: 'abc1234' },
    ])
  })

  test('a local run (id not a uuid) reports no job rather than failing the upsert', async () => {
    const s = setup()
    s.setJob({ id: 'lokal' })
    await s.hb.beat()
    expect(s.sent[0].current_job).toBeNull()
  })

  test('missing table (before schema-v15): logs once, never throws, retries after 10 minutes', async () => {
    let calls = 0
    const s = setup({ fail: () => (calls++, new Error("Supabase 404: Could not find the table 'public.studio_workers' in the schema cache")) })
    expect(await s.hb.beat()).toBe(false)
    expect(await s.hb.beat()).toBe(false)
    expect(calls).toBe(1)
    s.advance(MISSING_RETRY_MS)
    await s.hb.beat()
    expect(calls).toBe(2)
    expect(s.logs.filter((l) => l.includes('schema-v15'))).toHaveLength(1)
  })

  test('other errors are logged once per distinct message', async () => {
    const s = setup({ fail: () => new Error('Supabase nicht erreichbar (ETIMEDOUT)') })
    await s.hb.beat()
    await s.hb.beat()
    expect(s.logs).toHaveLength(1)
  })

  test('recognises the missing-table answers', () => {
    expect(isMissingWorkersTable(new Error('Supabase 404: relation "public.studio_workers" does not exist'))).toBe(true)
    expect(isMissingWorkersTable(new Error('Supabase 401: Invalid API key'))).toBe(false)
  })
})

describe('supabase.heartbeat', () => {
  test('upserts on the name with merge-duplicates', async () => {
    const calls = []
    const orig = globalThis.fetch
    globalThis.fetch = async (url, init) => {
      calls.push({ url: String(url), init })
      return new Response(null, { status: 201 })
    }
    try {
      const db = createSupabase({ supabaseUrl: 'https://x.supabase.co', secret: 'k' })
      await db.heartbeat({ name: 'w1', last_seen: 't', current_job: null, version: '' })
    } finally {
      globalThis.fetch = orig
    }
    expect(calls[0].url).toBe('https://x.supabase.co/rest/v1/studio_workers?on_conflict=name')
    expect(calls[0].init.method).toBe('POST')
    expect(calls[0].init.headers.Prefer).toContain('resolution=merge-duplicates')
  })
})
