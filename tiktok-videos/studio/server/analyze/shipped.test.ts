import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { SHIPPED_DIR, shippedTranscript, transcribe } from './transcribe'

const TMP = mkdtempSync(path.join(os.tmpdir(), 'shipped-test-'))
afterAll(() => rmSync(TMP, { recursive: true, force: true }))

describe('shipped transcripts', () => {
  const take = path.join(TMP, 'take.mov')
  writeFileSync(take, 'not really a video, but bytes all the same')
  const size = statSync(take).size
  const sha = createHash('sha1').update(readFileSync(take)).digest('hex')
  const dir = path.join(TMP, 'shipped')
  mkdirSync(dir)
  const segs = [{ start: 0.5, end: 2.1, text: 'Hallo zusammen.' }]
  writeFileSync(path.join(dir, `${size}-${sha}.json`), JSON.stringify(segs))

  it('finds a take by its bytes, whatever its path', async () => {
    expect(JSON.parse((await shippedTranscript(take, size, dir))!)).toEqual(segs)
    const copy = path.join(TMP, 'elsewhere', 'Take 1.mov')
    mkdirSync(path.dirname(copy))
    writeFileSync(copy, readFileSync(take))
    expect(JSON.parse((await shippedTranscript(copy, size, dir))!)).toEqual(segs)
  })

  it('another file of that size or a missing folder is no hit', async () => {
    const other = path.join(TMP, 'other.mov')
    writeFileSync(other, 'X'.repeat(size))
    expect(await shippedTranscript(other, size, dir)).toBe(null)
    expect(await shippedTranscript(take, size, path.join(TMP, 'nope'))).toBe(null)
  })

  it('transcribe() answers from the shipped folder without whisper and fills its cache', async () => {
    const cacheDir = path.join(TMP, 'cache')
    // a model that does not exist: whisper would fail, only the shipped transcript can answer
    const got = await transcribe(take, { cacheDir, modelPath: path.join(TMP, 'no-model.bin'), vadPath: null, duration: 3, parts: 1, shippedDir: dir })
    expect(got).toEqual(segs)
    expect(readdirSync(cacheDir).filter((n) => n.endsWith('.json'))).toHaveLength(1)
  })

  it('every transcript that ships is named <bytes>-<sha1>.json and holds segments', () => {
    const names = existsSync(SHIPPED_DIR) ? readdirSync(SHIPPED_DIR) : []
    for (const n of names) {
      expect(n).toMatch(/^\d+-[0-9a-f]{40}\.json$/)
      const s = JSON.parse(readFileSync(path.join(SHIPPED_DIR, n), 'utf8')) as { start: number; end: number; text: string }[]
      expect(s.length).toBeGreaterThan(0)
      expect(s.every((x) => x.end > x.start && typeof x.text === 'string')).toBe(true)
    }
  })
})
