import { expect, test } from 'vitest'
import { ensureStudio, npmCommand } from './studio.mjs'

test('npm goes through cmd.exe only on Windows', () => {
  expect(npmCommand('run build', 'win32')).toEqual(['cmd.exe', ['/d', '/s', '/c', 'npm run build']])
  expect(npmCommand('run build', 'linux')).toEqual(['npm', ['run', 'build']])
})

test('an external Studio is only waited for, never started', async () => {
  let calls = 0
  const studio = { healthy: async () => ++calls >= 2 }
  const how = await ensureStudio(studio, { studioDir: '/nirgends', tmpDir: '/tmp', log: () => {}, external: true, startTimeoutMs: 10_000 })
  expect(how).toBe('ist wieder da')
})

test('with an ident only our own Studio is healthy; a foreign one is never used', async () => {
  const http = await import('node:http')
  let body = { ok: true, app: 'tiktok-studio', ident: 'fremd', root: 'C:/andere/NLS/work/studio' }
  const srv = http.createServer((_q, res) => res.end(JSON.stringify(body)))
  await new Promise((r) => srv.listen(0, '127.0.0.1', r))
  const { createStudio } = await import('./studio.mjs')
  const url = `http://127.0.0.1:${srv.address().port}`
  try {
    const ours = createStudio(url, { ident: 'meins' })
    expect(await ours.healthy()).toBe(false)
    expect((await ours.probe()).up).toBe(true)
    const lines = []
    await expect(ensureStudio(ours, { studioDir: '/nirgends', tmpDir: '/tmp', log: (m) => lines.push(m), external: true, startTimeoutMs: 300, pollMs: 50 })).rejects.toThrow(/fremdes Studio/)
    expect(lines.join('\n')).toMatch(/fremdes Studio \(C:\/andere\/NLS\/work\/studio\)/)
    // without an ident (render server, team PC) any healthy Studio counts, as before
    expect(await createStudio(url).healthy()).toBe(true)
    body = { ...body, ident: 'meins' }
    expect(await ours.healthy()).toBe(true)
  } finally {
    srv.close()
  }
})
