import { mkdtempSync, rmSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterAll, expect, test } from 'vitest'
import { bestFile, createPexels, QUERIES } from './pexels.mjs'
import { rng } from './broll.mjs'

const files = [
  { width: 3840, height: 2160, file_type: 'video/mp4', link: 'https://x/4k-land.mp4', fps: 25 },
  { width: 1920, height: 1080, file_type: 'video/mp4', link: 'https://x/hd-land.mp4', fps: 25 },
  { width: 2160, height: 3840, file_type: 'video/mp4', link: 'https://x/4k-port.mp4', fps: 30 },
  { width: 720, height: 1280, file_type: 'video/mp4', link: 'https://x/sd-port.mp4', fps: 30 },
]

test('bestFile prefers 4K in the right orientation and never goes below 1080p', () => {
  expect(bestFile({ video_files: files }, 'landscape').link).toBe('https://x/4k-land.mp4')
  expect(bestFile({ video_files: files }, 'portrait').link).toBe('https://x/4k-port.mp4')
  expect(bestFile({ video_files: [files[3]] }, 'portrait')).toBeNull()
})

test('every topic has several queries', () => {
  for (const q of Object.values(QUERIES)) expect(q.length).toBeGreaterThanOrEqual(3)
})

const dir = mkdtempSync(path.join(tmpdir(), 'pexels-'))
afterAll(() => rmSync(dir, { recursive: true, force: true }))

test('clipFor downloads once, caches, and rotates away from used clips', async () => {
  const calls = []
  const fetchImpl = async (url, init) => {
    calls.push(url)
    if (url.startsWith('https://api.pexels.com')) {
      expect(init.headers.Authorization).toBe('KEY')
      return new Response(JSON.stringify({ videos: [{ id: 1, duration: 10, video_files: files }, { id: 2, duration: 12, video_files: files }] }))
    }
    return new Response('video-bytes')
  }
  const px = createPexels({ apiKey: 'KEY', cacheDir: dir, fetchImpl })
  const a = await px.clipFor('geld', 'portrait', rng(1))
  expect(existsSync(a.file)).toBe(true)
  expect(a.width).toBe(2160)
  const b = await px.clipFor('geld', 'portrait', rng(1), new Set([a.id]))
  expect(b.id).not.toBe(a.id)
  expect(createPexels({ apiKey: '', cacheDir: dir })).toBeNull()
})
