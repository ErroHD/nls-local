import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, describe, expect, test } from 'vitest'
import { audioHash, heardWords } from './heard.mjs'

const TMP = mkdtempSync(path.join(os.tmpdir(), 'heard-cache-test-'))
afterAll(() => rmSync(TMP, { recursive: true, force: true }))
const hasFfmpeg = spawnSync('ffmpeg', ['-version']).status === 0
const ff = (args) => {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-v', 'error', '-y', ...args], { encoding: 'utf8' })
  if (r.status !== 0) throw new Error(r.stderr)
}

describe.runIf(hasFfmpeg)('heard words are cached per sound', () => {
  test('the same sound under another picture has the same hash, another sound another', async () => {
    const a = path.join(TMP, 'a.m4a')
    ff(['-f', 'lavfi', '-i', 'sine=f=300:d=1', '-c:a', 'aac', a])
    const v1 = path.join(TMP, 'v1.mp4')
    const v2 = path.join(TMP, 'v2.mp4')
    ff(['-f', 'lavfi', '-i', 'testsrc2=s=64x64:d=1', '-i', a, '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-c:a', 'copy', '-shortest', v1])
    ff(['-f', 'lavfi', '-i', 'testsrc=s=64x64:d=1', '-i', a, '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-c:a', 'copy', '-shortest', v2])
    const h1 = await audioHash(v1)
    expect(h1).toMatch(/^[0-9a-f]{32}$/)
    expect(await audioHash(v2)).toBe(h1)
    const b = path.join(TMP, 'b.mp4')
    ff(['-f', 'lavfi', '-i', 'testsrc2=s=64x64:d=1', '-f', 'lavfi', '-i', 'sine=f=500:d=1', '-c:v', 'libx264', '-c:a', 'aac', '-shortest', b])
    expect(await audioHash(b)).not.toBe(h1)
    expect(await audioHash(path.join(TMP, 'missing.mp4'))).toBe(null)
  })

  test('a cached transcript is used without running the transcriber', async () => {
    const v = path.join(TMP, 'c.mp4')
    ff(['-f', 'lavfi', '-i', 'testsrc2=s=64x64:d=1', '-f', 'lavfi', '-i', 'sine=f=700:d=1', '-c:v', 'libx264', '-c:a', 'aac', '-shortest', v])
    // an editor folder whose "python" cannot run: only the cache can answer
    const root = path.join(TMP, 'erik')
    mkdirSync(path.join(root, 'tools'), { recursive: true })
    mkdirSync(path.join(root, '.venv', 'Scripts'), { recursive: true })
    mkdirSync(path.join(root, '.venv', 'bin'), { recursive: true })
    for (const f of [path.join(root, '.venv', 'Scripts', 'python.exe'), path.join(root, '.venv', 'bin', 'python'), path.join(root, 'tools', 'transcribe_whisper.py')]) writeFileSync(f, '')
    const cacheDir = path.join(TMP, 'cache')
    mkdirSync(cacheDir, { recursive: true })
    writeFileSync(path.join(cacheDir, `${await audioHash(v)}-medium.json`), JSON.stringify([{ w: 'Hallo', s: 0.1, e: 0.5 }, { w: ',', s: 0.5, e: 0.6 }]))
    const prev = process.env.NLS_PYTHON
    delete process.env.NLS_PYTHON
    try {
      expect(await heardWords(v, { erikRoot: root, tmpDir: TMP, cacheDir })).toEqual([{ text: 'Hallo', start: 0.1, end: 0.5 }])
    } finally {
      if (prev !== undefined) process.env.NLS_PYTHON = prev
    }
  })
})
