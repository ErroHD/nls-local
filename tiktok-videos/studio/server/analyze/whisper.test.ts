import { describe, expect, it } from 'vitest'
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { makeDirs } from '../paths'
import type { Fetch } from '../net/fetchToFile'
import { makeTone, tempRoot } from '../test/media'
import { ensureModels, VAD_MODEL, WHISPER_MODEL } from './models'
import { transcribe } from './transcribe'
import { parseWhisperJson } from './whisperParse'

describe('parseWhisperJson', () => {
  it('reads ms timings, trims text, skips empty and zero-length lines', async () => {
    const text = await readFile(new URL('./__fixtures__/whisper.jsonl', import.meta.url), 'utf8')
    expect(parseWhisperJson(text)).toEqual([
      { start: 0, end: 2.34, text: 'Ich war früher komplett pleite.' },
      { start: 2.34, end: 5.1, text: 'Heute verdiene ich mein Geld online.' },
      { start: 5.2, end: 7, text: 'Und so hab ich "angefangen".' },
    ])
  })
})

describe('ensureModels', () => {
  it('downloads missing models once and reports progress', async () => {
    const dir = path.join(await tempRoot(), 'models')
    let calls = 0
    const fake = (async () => {
      calls++
      return new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'application/octet-stream', 'content-length': '3' } })
    }) as Fetch
    const seen: number[] = []
    expect(await ensureModels(dir, (f) => seen.push(f), fake)).toBe(true)
    expect(existsSync(path.join(dir, WHISPER_MODEL.file))).toBe(true)
    expect(existsSync(path.join(dir, VAD_MODEL.file))).toBe(true)
    expect(seen.at(-1)).toBe(1)
    expect(await ensureModels(dir, () => {}, fake)).toBe(false)
    expect(calls).toBe(2)
  })
})

const realModel = path.join(makeDirs().models, WHISPER_MODEL.file)

describe.skipIf(!existsSync(realModel))('transcribe (real model)', () => {
  it('runs whisper through ffmpeg and caches the result', async () => {
    const root = await tempRoot()
    const file = await makeTone(root, 'ton.m4a', { dur: 3 })
    const opts = { cacheDir: root, modelPath: realModel, vadPath: null, duration: 3 }
    const first = await transcribe(file, opts)
    expect(Array.isArray(first)).toBe(true)
    expect(await transcribe(file, opts)).toEqual(first)
  })
})
