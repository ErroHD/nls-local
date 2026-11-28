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
