import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, describe, expect, test } from 'vitest'
import { audioHash, heardWords, sameOutline, SHIPPED_HEARD, shippedHeard, soundDuration, soundOutline } from './heard.mjs'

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

  test('the words that ship with the program (worker/data/heard) answer an empty cache', async () => {
    const v = path.join(TMP, 'd.mp4')
    ff(['-f', 'lavfi', '-i', 'testsrc2=s=64x64:d=1', '-f', 'lavfi', '-i', 'sine=f=900:d=1', '-c:v', 'libx264', '-c:a', 'aac', '-shortest', v])
    const root = path.join(TMP, 'erik')
    const shipped = path.join(SHIPPED_HEARD, `${await audioHash(v)}-medium.json`)
    mkdirSync(SHIPPED_HEARD, { recursive: true })
    writeFileSync(shipped, JSON.stringify([{ w: 'Moin', s: 0.2, e: 0.6 }]))
    const prev = process.env.NLS_PYTHON
    delete process.env.NLS_PYTHON
    try {
      expect(await heardWords(v, { erikRoot: root, tmpDir: TMP, cacheDir: path.join(TMP, 'empty-cache') })).toEqual([{ text: 'Moin', start: 0.2, end: 0.6 }])
    } finally {
      rmSync(shipped, { force: true })
      if (prev !== undefined) process.env.NLS_PYTHON = prev
    }
  })

  test('another machine finds the shipped words by the outline of the sound, another sound does not', async () => {
    const v = path.join(TMP, 'e.mp4')
    ff(['-f', 'lavfi', '-i', 'sine=f=400:d=3,volume=enable=gt(t\\,1):volume=0.2', '-c:a', 'aac', v])
    const w = path.join(TMP, 'w.mp4')
    ff(['-f', 'lavfi', '-i', 'sine=f=400:d=3', '-c:a', 'aac', w])
    // the outline of the same file decoded down other SIMD paths (as on another CPU) is the same outline
    const mine = await soundOutline(v)
    expect(sameOutline(mine, await soundOutline(v, ['-cpuflags', '0']))).toBe(true)
    expect(sameOutline(mine, await soundOutline(w))).toBe(false)
    const dir = path.join(TMP, 'shipped')
    mkdirSync(dir, { recursive: true })
    const name = `${'f'.repeat(32)}-medium.json` // the MD5 the render PC saw
    writeFileSync(path.join(dir, name), JSON.stringify([{ w: 'Servus', s: 0.1, e: 0.4 }]))
    writeFileSync(path.join(dir, 'outlines.json'), JSON.stringify({ [name]: { ...mine, d: await soundDuration(v) } }))
    expect(await shippedHeard(v, await audioHash(v), 'medium', dir)).toBe(path.join(dir, name))
    expect(await shippedHeard(w, await audioHash(w), 'medium', dir)).toBe(null)
    expect(await shippedHeard(v, await audioHash(v), 'small', dir)).toBe(null)
  })

  test('every shipped transcript is <md5>-<model>.json with words and an outline', () => {
    const names = existsSync(SHIPPED_HEARD) ? readdirSync(SHIPPED_HEARD).filter((n) => n !== 'outlines.json') : []
    const outlines = names.length ? JSON.parse(readFileSync(path.join(SHIPPED_HEARD, 'outlines.json'), 'utf8')) : {}
    for (const n of names) {
      expect(n).toMatch(/^[0-9a-f]{32}-medium\.json$/)
      const words = JSON.parse(readFileSync(path.join(SHIPPED_HEARD, n), 'utf8'))
      expect(words.length).toBeGreaterThan(0)
      expect(words.every((w) => typeof w.w === 'string' && w.e >= w.s)).toBe(true)
      expect(outlines[n].n).toBeGreaterThan(0)
      expect(outlines[n].d).toBeGreaterThan(0)
    }
  })
})
