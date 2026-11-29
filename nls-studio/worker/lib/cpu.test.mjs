import path from 'node:path'
import { expect, test } from 'vitest'
import { cpuBudget, threadEnv, venvPython } from './cpu.mjs'

test('cpuBudget takes WORKER_CPUS, never more than the machine has, else all cores', () => {
  expect(cpuBudget({}, 16)).toBe(16)
  expect(cpuBudget({ WORKER_CPUS: '4' }, 8)).toBe(4)
  expect(cpuBudget({ WORKER_CPUS: '12' }, 8)).toBe(8)
  expect(cpuBudget({ WORKER_CPUS: 'x' }, 8)).toBe(8)
})

test('threadEnv sets the thread pools only when a budget is given', () => {
  expect(threadEnv({})).toEqual({})
  expect(threadEnv({ WORKER_CPUS: '2' }).OMP_NUM_THREADS).toBe(String(cpuBudget({ WORKER_CPUS: '2' })))
  // more than 4 OpenMP threads made faster-whisper 5x slower on the server
  expect(Number(threadEnv({ WORKER_CPUS: '8' }).OMP_NUM_THREADS)).toBeLessThanOrEqual(4)
})

test('venvPython picks the interpreter of the platform', () => {
  expect(venvPython('/e', 'linux')).toBe(path.join('/e', '.venv', 'bin', 'python'))
  expect(venvPython('C:/e', 'win32')).toBe(path.join('C:/e', '.venv', 'Scripts', 'python.exe'))
})

test('midEncode is veryfast four CRF steps finer unless fast intermediates are switched off', async () => {
  const { midEncode } = await import('./cpu.mjs')
  expect(midEncode('medium', 16, { NLS_FAST_INTERMEDIATES: '0' })).toEqual(['-c:v', 'libx264', '-preset', 'medium', '-crf', '16'])
  expect(midEncode('medium', 16, {})).toEqual(['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '12'])
  expect(midEncode('medium', 16, { NLS_FAST_INTERMEDIATES: '1' })).toEqual(['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '12'])
})
