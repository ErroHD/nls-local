import { describe, expect, it } from 'vitest'
import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import { makeClip, makeImage, tempRoot } from '../test/media'
import { canDecode, parseProbe, probe } from './probe'

describe('probe', () => {
  it('reads duration, size and audio of a clip', async () => {
    const dir = await tempRoot()
    const info = await probe(await makeClip(dir, 'clip ü.mp4', { w: 640, h: 360, dur: 2, audio: 'tone' }))
    expect(info.duration).toBeGreaterThan(1.9)
    expect(info.duration).toBeLessThan(2.2)
    expect(info).toMatchObject({ width: 640, height: 360, hasAudio: true, hasVideo: true, hdr: false, isImage: false })
  })

  it('flags HLG as HDR', async () => {
    const dir = await tempRoot()
    const info = await probe(await makeClip(dir, 'hlg.mp4', { w: 320, h: 240, dur: 1, hlg: true }))
    expect(info.hdr).toBe(true)
  })

  it('treats pictures as images with zero duration', async () => {
    const dir = await tempRoot()
    const info = await probe(await makeImage(dir, 'foto.png', 400, 300))
    expect(info).toMatchObject({ isImage: true, duration: 0, width: 400, height: 300 })
  })

  it('swaps width and height for rotated phone video', () => {
    const info = parseProbe(
      { streams: [{ codec_type: 'video', width: 1920, height: 1080, side_data_list: [{ rotation: -90 }] }], format: { duration: '3.5' } },
      false,
    )
    expect(info).toMatchObject({ width: 1080, height: 1920, duration: 3.5 })
  })

  it('tells decodable pictures from broken ones', async () => {
    const dir = await tempRoot()
    expect(await canDecode(await makeImage(dir, 'ok.png', 64, 64))).toBe(true)
    const broken = path.join(dir, 'kaputt.heic')
    await writeFile(broken, 'not an image')
    expect(await canDecode(broken)).toBe(false)
  })
})
