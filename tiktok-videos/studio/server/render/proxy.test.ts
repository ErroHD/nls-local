import { execFileSync } from 'node:child_process'
import { mkdtempSync, utimesSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { contentKey, ensureProxy } from './proxy'

const frames = (f: string) => Number(execFileSync('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v', '-show_entries', 'stream=nb_read_frames', '-of', 'csv=p=0', f]).toString().trim())

describe('Just Cut proxy', () => {
  it('is the fit/30 fps picture of the take, cached by content, one frame per frame', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'px-'))
    const src = path.join(dir, 'take.mp4')
    // 120 fps landscape source, 2 s: the proxy must be 360x640 at 30 fps = 60 frames
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=s=1280x720:d=2:r=120', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', src])
    const cache = path.join(dir, 'proxy')
    const a = await ensureProxy(src, { dir: cache, w: 360, h: 640, hdr: false })
    expect(a).toBeTruthy()
    expect(frames(a as string)).toBe(60)
    // same bytes under another name and mtime: the same proxy (content key), no second encode
    utimesSync(src, new Date(0), new Date(0))
    expect(await ensureProxy(src, { dir: cache, w: 360, h: 640, hdr: false })).toBe(a)
    // another frame size is another proxy
    expect(await ensureProxy(src, { dir: cache, w: 180, h: 320, hdr: false })).not.toBe(a)
  }, 60_000)
  it('gives null (cut from the original) for a file that cannot be read', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'px-'))
    expect(await ensureProxy(path.join(dir, 'missing.mov'), { dir, w: 360, h: 640, hdr: false })).toBeNull()
    await expect(contentKey(path.join(dir, 'missing.mov'))).rejects.toThrow()
  })
})
