// The zoom track's segment edges (cloud Just Cut 2026-11-28: single-frame flashes at 2.00, 3.10, 11.70, 13.00, 65.40 s;
// the PC render had them too at 0.70, 63.80, 85.40 s). Every one sat on a frame whose time is exactly a track segment's
// edge: between(t, a, b - 0.00001) was printed with 4 decimals as between(t, a, b), so two touching segments were both
// active there and their zooms added up (about 2.2x): one frame of a huge crop of the picture.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { refZoomExpr, seamlessTrack } from './refedit.mjs'
import { footageZoomAt, lightZooms } from './zoom.mjs'

const seg = (a, b, z0, z1) => ({ a, b, z0, z1, ax0: 0.5, ax1: 0.5, ay0: 0.5, ay1: 0.5, ease: 'sine.inOut' })

/** The zoom factor the ffmpeg expression gives at frame n (its st(1, ...) part evaluated in JS). */
function zoomAtFrame(expr, n, fps = 30) {
  const pre = expr.x0.slice(0, expr.x0.indexOf(';st(2,'))
  const body = pre.slice(pre.indexOf(';st(4,') + 1)
  const mem = []
  const st = (i, v) => (mem[i] = v)
  const ld = (i) => mem[i]
  const between = (x, a, b) => (x >= a && x <= b ? 1 : 0)
  const gte = (x, a) => (x >= a ? 1 : 0)
  const lt = (x, a) => (x < a ? 1 : 0)
  const clip = (v, a, b) => Math.min(b, Math.max(a, v))
  const iff = (c, a, b) => (c ? a : b)
  const PI = Math.PI
  const { pow, cos, sin, sqrt } = Math
  st(0, n / fps)
  // eslint-disable-next-line no-new-func
  new Function('st', 'ld', 'between', 'gte', 'lt', 'clip', 'iff', 'PI', 'pow', 'cos', 'sin', 'sqrt', body.replace(/\bif\(/g, 'iff(') + ';')(st, ld, between, gte, lt, clip, iff, PI, pow, cos, sin, sqrt)
  return ld(1)
}

describe('zoom track: one segment at a time, also on a frame right at a segment edge', () => {
  const track = [seg(0, 0.7, 1, 1.14), seg(0.7, 2, 1.14, 1.14), seg(2, 63.8, 1.14, 1), seg(63.8, 90, 1, 1)]
  const expr = refZoomExpr({ fps: 30, open: 'blur', track })
  it('the frames at 0.70, 2.00 and 63.80 s zoom like their neighbours (no doubled zoom)', () => {
    for (const t of [0.7, 2, 63.8]) {
      const n = Math.round(t * 30)
      const [a, b, c] = [n - 1, n, n + 1].map((k) => zoomAtFrame(expr, k))
      expect(b).toBeLessThan(1.2)
      expect(Math.abs(b - a)).toBeLessThan(0.05)
      expect(Math.abs(c - b)).toBeLessThan(0.05)
    }
  })
  it('every frame of a light-zoom track stays within 1.03 x 1.04 (base crop x budget)', () => {
    const lz = lightZooms({ dur: 80, seed: 7 })
    const e = refZoomExpr({ fps: 30, open: 'blur', track: lz })
    let hi = 0
    let lo = 9
    for (let n = 0; n < 80 * 30; n++) { const z = zoomAtFrame(e, n); hi = Math.max(hi, z); lo = Math.min(lo, z) }
    expect(lo).toBeGreaterThanOrEqual(1.03 - 1e-6)
    expect(hi).toBeLessThanOrEqual(1.03 * 1.04 + 1e-6)
    for (let n = 0; n < 80 * 30; n += 7) expect(zoomAtFrame(e, n) / 1.03).toBeCloseTo(footageZoomAt(n / 30, { open: 'blur', track: lz }), 3)
  })
  it('gaps are held and overlaps cut: the track never sums to 0 or to two zooms', () => {
    const s = seamlessTrack([seg(1, 2, 1, 1.02), seg(3, 5, 1.02, 1), seg(4.5, 6, 1, 1.03)])
    expect(s.map((g) => [g.a, g.b])).toEqual([[0, 1], [1, 2], [2, 3], [3, 4.5], [4.5, 6]])
    expect(s[2].z0).toBe(1.02)
  })
  it('ffmpeg renders the edge frame like its neighbours (a real pass over a test picture)', () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'zt-'))
    const src = path.join(dir, 'src.mp4')
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=s=90x160:d=2.5:r=30', '-pix_fmt', 'yuv420p', src])
    const e = refZoomExpr({ fps: 30, open: 'blur', track: [seg(0, 1, 1, 1), seg(1, 2, 1, 1), seg(2, 3.5, 1, 1)] })
    const vf = path.join(dir, 'vf.txt')
    writeFileSync(vf, `perspective=${Object.entries(e).map(([k, v]) => `${k}='${v}'`).join(':')}:interpolation=cubic:eval=frame,scale=18:32,format=gray`)
    const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', src, '-/vf', vf, '-f', 'rawvideo', '-'], { maxBuffer: 1 << 24 })
    const N = 18 * 32
    const mad = (i, j) => { let s = 0; for (let k = 0; k < N; k++) s += Math.abs(raw[i * N + k] - raw[j * N + k]); return s / N }
    // frames 30 and 60 are exactly on segment edges: they differ from their neighbours no more than any frame does
    for (const n of [30, 60]) expect(mad(n, n - 1) + mad(n, n + 1)).toBeLessThan(3 * (mad(n - 2, n - 1) + mad(n + 1, n + 2)) + 6)
    void readFileSync
  }, 60_000)
})
