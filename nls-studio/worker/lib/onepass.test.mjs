import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, describe, expect, test } from 'vitest'
import { hfOverlayFilter, relabel, uiOverlayFilter } from './hfinsert.mjs'
import { compositeArgs } from './motion.mjs'
import { finishGraph, onePass, zoomBase } from './onepass.mjs'
import { refPostFilter, refZoomFilter } from './refedit.mjs'

const TMP = mkdtempSync(path.join(os.tmpdir(), 'onepass-test-'))
afterAll(() => rmSync(TMP, { recursive: true, force: true }))

function ffmpeg(args) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-v', 'error', '-y', ...args], { encoding: 'utf8', maxBuffer: 64 << 20 })
  if (r.status !== 0) throw new Error(r.stderr)
  return r.stdout
}
const hasFfmpeg = spawnSync('ffmpeg', ['-version']).status === 0
const W = 360
const H = 640
// lossless, so two graphs that draw the same frames give the same decoded frames
const LOSSLESS = ['-c:v', 'libx264', '-preset', 'ultrafast', '-qp', '0', '-pix_fmt', 'yuv420p']

describe('graph labels', () => {
  test('relabel prefixes inner labels, keeps inputs and the named video, renames the output', () => {
    expect(relabel('[0:v]split=2[base][sv0];[1:v]scale=2:2[h0];[base][h0]overlay[vout]', 'hf', 'op1', [])).toBe('[0:v]split=2[hfbase][hfsv0];[1:v]scale=2:2[hfh0];[hfbase][hfh0]overlay[op1]')
    expect(relabel('[op0][g0]overlay[vout]', 'hf', 'op1', ['op0'])).toBe('[op0][hfg0]overlay[op1]')
    expect(relabel('[0:v]null[vout]')).toBe('[0:v]null[vout]')
  })

  test('the overlay graphs keep their stand-alone form by default', () => {
    const ins = [{ comp: 'lcounter', start: 1, end: 2, offset: 0 }]
    expect(hfOverlayFilter(ins, { width: W, height: H })).toMatch(/^\[1:v\]scale=360:640,setsar=1,split=1\[h0\];\[h0\]trim/)
    expect(hfOverlayFilter(ins, { width: W, height: H })).toMatch(/\[0:v\]\[g0\]overlay=.*\[vout\]$/)
    expect(uiOverlayFilter(ins, { width: W, height: H })).toMatch(/^\[0:v\]split=2\[base\]\[b0\];\[1:v\]scale=360:640,split=1\[u0\];\[2:v\]split=1\[gm0\]/)
  })

  test('NLS_ONE_PASS=0 switches the one pass off', () => {
    expect(onePass({})).toBe(true)
    expect(onePass({ NLS_ONE_PASS: '0' })).toBe(false)
  })
})

describe.runIf(hasFfmpeg)('one pass draws what the separate passes drew', () => {
  test('zoom, 3D scene, UI card and transitions in one graph give the same frames as five passes', () => {
    const src = path.join(TMP, 'src.mp4')
    ffmpeg(['-f', 'lavfi', '-i', `testsrc2=s=${W}x${H}:r=30:d=2`, '-f', 'lavfi', '-i', 'sine=f=440:r=48000:d=2', '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-crf', '18', '-c:a', 'aac', '-shortest', src])
    // a full-screen scene (opaque) and a UI card with alpha, as HyperFrames writes them
    const hf = path.join(TMP, 'hf.mp4')
    ffmpeg(['-f', 'lavfi', '-i', `mandelbrot=s=${W}x${H}:r=30,trim=duration=1`, '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-crf', '18', hf])
    const ui = path.join(TMP, 'ui.mov')
    ffmpeg(['-f', 'lavfi', '-i', `color=c=red@0.6:s=${W}x${H}:r=30:d=1,format=rgba,drawbox=x=40:y=300:w=280:h=120:color=white@0.9:t=fill`, '-c:v', 'png', ui])
    const grad = path.join(TMP, 'grad.png')
    const h0 = Math.round(H * 0.6) & ~1
    ffmpeg(['-f', 'lavfi', '-i', `color=c=white:s=${W}x${h0}:d=0.04`, '-vf', `format=gray,geq=lum='clip(Y/(H*0.4),0,1)*255'`, '-frames:v', '1', grad])
    const fullIns = [{ comp: 'lcounter', start: 0.3, end: 1.0, offset: 0 }]
    const uiIns = [{ comp: 'uicard', start: 1.1, end: 1.7, offset: 0, vars: {} }]
    const zoom = { fps: 30, landings: [], closeAt: null, open: 'blurin', punches: [], frames: [], track: [{ a: 0, b: 2, z0: 1, z1: 1.12, ax0: 0.5, ax1: 0.55, ay0: 0.5, ay1: 0.45, ease: 'sine.inOut' }] }
    const post = { fps: 30, burns: [], trans: [], closeAt: null, blurs: [{ t: 0.9 }], blurIn: true }

    // the five passes as the worker ran them (lossless here)
    const p1 = path.join(TMP, 'p1.mp4')
    ffmpeg(['-i', src, '-vf', refZoomFilter(zoom), ...LOSSLESS, '-c:a', 'copy', p1])
    const p2 = path.join(TMP, 'p2.mp4')
    ffmpeg(compositeArgs({ video: p1, segments: [], fps: 30, out: p2, finalFilter: () => '[fin_in]null[fin_out]', encode: LOSSLESS }).slice(2))
    const p3 = path.join(TMP, 'p3.mp4')
    ffmpeg(['-i', p2, '-i', hf, '-filter_complex', hfOverlayFilter(fullIns, { width: W, height: H, hard: true }), '-map', '[vout]', '-map', '0:a?', ...LOSSLESS, '-c:a', 'copy', p3])
    const p4 = path.join(TMP, 'p4.mp4')
    ffmpeg(['-i', p3, '-i', ui, '-loop', '1', '-i', grad, '-filter_complex', uiOverlayFilter(uiIns, { width: W, height: H }), '-map', '[vout]', '-map', '0:a?', ...LOSSLESS, '-c:a', 'copy', p4])
    const p5 = path.join(TMP, 'p5.mp4')
    ffmpeg(['-i', p4, '-vf', refPostFilter(post), ...LOSSLESS, '-c:a', 'aac', p5])

    // the one pass
    const one = path.join(TMP, 'one.mp4')
    const g = finishGraph({ layers: { full: { clip: hf, mask: null, inserts: fullIns }, ui: { clip: ui, grad, inserts: uiIns } }, width: W, height: H, hard: true, post })
    ffmpeg(compositeArgs({ video: src, segments: [], fps: 30, out: one, baseFilter: zoomBase(zoom), encode: LOSSLESS, ...g }).slice(2))

    const frames = (f) => ffmpeg(['-i', f, '-map', '0:v', '-f', 'framemd5', '-']).split('\n').filter((l) => /^0,/.test(l)).map((l) => l.split(',').pop().trim())
    const a = frames(p5)
    const b = frames(one)
    expect(a.length).toBe(60) // 2 s, no black frames at the end any more
    expect(b).toEqual(a)
    const dur = (f, s) => Number(execFileSync('ffprobe', ['-v', 'error', '-select_streams', s, '-show_entries', 'stream=duration', '-of', 'csv=p=0', f], { encoding: 'utf8' }).trim())
    // no black end: the sound is not padded either
    expect(dur(one, 'a:0')).toBeLessThan(2.1)
  })
})

describe('a graphics layer that fails is tried once more and then named (cloud Just Cut 2026-11-28)', () => {
  test('second try wins: no issue; two failures: null and the reason in issues', async () => {
    const { twice } = await import('./onepass.mjs')
    let n = 0
    const issues = []
    expect(await twice('X', async () => { if (++n < 2) throw new Error('crash'); return 'ok' }, { issues, pauseMs: 1 })).toBe('ok')
    expect(issues).toEqual([])
    expect(await twice('Motion Graphics (HyperFrames)', async () => { throw new Error('sub_timeline_script_failure') }, { issues, pauseMs: 1 })).toBeNull()
    expect(issues).toEqual(['Motion Graphics (HyperFrames): sub_timeline_script_failure'])
  })
})
