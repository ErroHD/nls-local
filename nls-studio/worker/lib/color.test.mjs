// No colour shift (owner 2026-12-05, "Farbfilter"): HDR clips converted without a tone curve, every output BT.709.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { BT709_FLAGS, hdrToSdr, HLG_TO_SDR, isHdr, parseTransfer, RGB_TO_709 } from './color.mjs'
import { ensureMezz, MEZZ_TM, mezzArgs, mezzPath, mezzReady } from './mezz.mjs'
import { slideshowMp4Args } from './slidevideo.mjs'
import { finalEncodeArgs } from './media.mjs'

const tags = (file) => {
  const s = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=color_space,color_transfer,color_primaries,color_range', '-of', 'json', file], { encoding: 'utf8' })).streams[0]
  return [s.color_space, s.color_transfer, s.color_primaries, s.color_range].join('/')
}
// the centre pixel as RGB, decoded with the matrix the file declares
const rgbAt = (file) => [...execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-vf', 'crop=8:8:(iw-8)/2:(ih-8)/2,scale=1:1,format=rgb24', '-frames:v', '1', '-f', 'rawvideo', '-'])]
// an iPhone-like HLG clip: bt2020 / arib-std-b67, made from a known SDR colour
const hlgClip = (file, color = '0xC83C28') =>
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', `color=c=${color}:s=360x640:r=30:d=1`, '-vf',
    'format=gbrpf32le,zscale=tin=bt709:t=arib-std-b67:pin=bt709:p=bt2020:m=bt2020nc:r=tv:npl=203,format=yuv420p10le',
    '-c:v', 'libx265', '-x265-params', 'log-level=error', '-colorspace', 'bt2020nc', '-color_primaries', 'bt2020', '-color_trc', 'arib-std-b67', file])

describe('colour (no filter, no shift)', () => {
  it('reads the transfer the way iPhone clips print it', () => {
    expect(parseTransfer('arib-std-b67,\r\n')).toBe('arib-std-b67')
    expect(parseTransfer('bt709\n')).toBe('bt709')
    expect(parseTransfer('')).toBe('')
    expect(isHdr(parseTransfer('arib-std-b67,'))).toBe(true)
    expect(isHdr('bt709')).toBe(false)
  })
  it('converts HDR without a tone curve (mobius / hable tint the picture)', () => {
    for (const f of [HLG_TO_SDR, hdrToSdr('smpte2084')]) {
      expect(f).toContain('tonemap=clip')
      expect(f).toContain('npl=203')
      expect(f).not.toMatch(/mobius|hable|reinhard|eq=|curves|lut|colorbalance|hue=/)
    }
    expect(RGB_TO_709).toContain('out_color_matrix=bt709')
    expect(BT709_FLAGS).toEqual(['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv'])
  })
  it('final encodes and slideshow mp4s say BT.709', () => {
    expect(finalEncodeArgs(60)).toEqual(expect.arrayContaining(BT709_FLAGS))
    expect(slideshowMp4Args(['1.png'], null, 'o.mp4')).toEqual(expect.arrayContaining(BT709_FLAGS))
  })
  it('a prepared HLG clip comes out SDR BT.709 with the colour the phone shows', () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'col-'))
    const src = path.join(dir, 'hlg.mov')
    hlgClip(src)
    const out = path.join(dir, 'm.mp4')
    execFileSync('ffmpeg', mezzArgs(src, out, 'arib-std-b67'))
    expect(tags(out)).toBe('bt709/bt709/bt709/tv')
    const [r, g, b] = rgbAt(out)
    // 200 60 40 went in. No conversion at all (the 2026-12-05 bug) gives 150 79 47, mobius 194 59 38, clip 200 60 40
    expect(Math.abs(r - 200)).toBeLessThan(4)
    expect(Math.abs(g - 60)).toBeLessThan(4)
    expect(Math.abs(b - 40)).toBeLessThan(4)
  }, 60_000)
  it('an outdated prepared HDR clip (no stamp: old tone curve or none) is made again', async () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'col-'))
    const clips = path.join(dir, 'clips')
    const mezz = path.join(dir, 'mezz')
    mkdirSync(clips)
    mkdirSync(mezz)
    hlgClip(path.join(clips, 'a.mov'))
    // the old warm-up's result: HLG pixels, HLG tags, no stamp
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', path.join(clips, 'a.mov'), '-c:v', 'libx264', '-crf', '30', mezzPath(mezz, 'a.mov')])
    const info = { 'a.mov': { transfer: 'arib-std-b67' } }
    expect(mezzReady(mezzPath(mezz, 'a.mov'), 'arib-std-b67')).toBe(false)
    const r = await ensureMezz(['a.mov'], { clipsDir: clips, mezzDir: mezz, info, par: 1 })
    expect(r.made).toBe(1)
    expect(readFileSync(`${mezzPath(mezz, 'a.mov')}.tm`, 'utf8')).toBe(MEZZ_TM)
    expect(tags(mezzPath(mezz, 'a.mov'))).toBe('bt709/bt709/bt709/tv')
    expect((await ensureMezz(['a.mov'], { clipsDir: clips, mezzDir: mezz, info, par: 1 })).made).toBe(0)
    expect(existsSync(mezzPath(mezz, 'a.mov'))).toBe(true)
  }, 60_000)
  it('a PNG slideshow keeps the PNG colour (BT.709 matrix, not BT.601)', () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'col-'))
    const png = path.join(dir, 's.png')
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=0xC83C28:s=1080x1920,format=rgb24', '-frames:v', '1', png])
    const out = path.join(dir, 's.mp4')
    execFileSync('ffmpeg', slideshowMp4Args([png], null, out))
    expect(tags(out)).toBe('bt709/bt709/bt709/tv')
    const [r, g, b] = rgbAt(out)
    expect(Math.abs(r - 200)).toBeLessThan(4)
    expect(Math.abs(g - 60)).toBeLessThan(4)
    expect(Math.abs(b - 40)).toBeLessThan(4)
  }, 60_000)
})
