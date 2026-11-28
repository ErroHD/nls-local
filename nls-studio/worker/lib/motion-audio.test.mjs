import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterAll, expect, test } from 'vitest'
import { compositeArgs, renderMotion } from './motion.mjs'
import { TIKTOK_DIR } from './paths.mjs'

test('compositeArgs mixes each sound effect at its time under the voice and masters to -14 LUFS', () => {
  const args = compositeArgs({
    video: 'in.mp4',
    out: 'out.mp4',
    fps: 30,
    segments: [],
    sfx: [{ t: 1.25, file: 'Ding.WAV', gainDb: -14, maxDur: 0.5 }, { t: 3, file: 'Woosh.WAV', gainDb: -18, maxDur: 0.45 }],
    sfxDir: 'C:/sfx',
    master: true,
  })
  const fc = args[args.indexOf('-filter_complex') + 1]
  // compositeArgs resolves the folder: on Linux 'C:/sfx' is a relative name, so compare with the same resolve
  expect(args).toContain(path.resolve('C:/sfx', 'Ding.WAV'))
  expect(fc).toContain('adelay=1250|1250')
  expect(fc).toContain('volume=-20.0dB') // -14 dB plus 6 dB headroom
  expect(fc).toContain('amix=inputs=3')
  expect(fc).toContain('loudnorm=I=-14:TP=-1')
  expect(args).toContain('[aout]')
})

test('without sound effects and mastering the audio is copied untouched', () => {
  const args = compositeArgs({ video: 'in.mp4', out: 'o.mp4', fps: 30, segments: [] })
  expect(args).toContain('copy')
  expect(args.join(' ')).not.toContain('loudnorm')
})

const SFX_DIR = `${TIKTOK_DIR}/sfx-nls`
const dir = mkdtempSync(path.join(tmpdir(), 'motion-audio-'))
afterAll(() => rmSync(dir, { recursive: true, force: true }))

test.skipIf(!existsSync(path.join(SFX_DIR, 'Ding.WAV')))('real mix: the ding lands at its time and the result is about -14 LUFS', async () => {
  const base = path.join(dir, 'base.mp4')
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=0x223344:s=540x960:r=30:d=4', '-f', 'lavfi', '-i', 'sine=f=220:d=4', '-af', 'volume=-20dB', '-shortest', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', base])
  const out = path.join(dir, 'out.mp4')
  const r = await renderMotion({ cards: { scenes: [] }, video: base, out, tmpDir: dir, sfx: [{ t: 2, file: 'Ding.WAV', gainDb: -6, maxDur: 0.5 }], sfxDir: SFX_DIR, master: true })
  expect(r.out).toBe(out)
  const stderr = (args) => spawnSync('ffmpeg', args, { encoding: 'utf8' }).stderr
  const err = stderr(['-hide_banner', '-nostats', '-i', out, '-af', 'ebur128', '-f', 'null', '-'])
  const lufs = Number((err.match(/I:\s+(-?[\d.]+) LUFS/g) || []).pop()?.match(/-?[\d.]+/)[0])
  expect(lufs).toBeGreaterThan(-16)
  expect(lufs).toBeLessThan(-12)
  // the ding raises the level around 2 s compared with 1 s
  const peakAt = (ss) => Number(stderr(['-hide_banner', '-ss', String(ss), '-t', '0.3', '-i', out, '-af', 'astats', '-f', 'null', '-']).match(/Peak level dB:\s*(-?[\d.]+)/)[1])
  expect(peakAt(2.0)).toBeGreaterThan(peakAt(1.0) + 3)
}, 120_000)
