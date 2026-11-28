import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, describe, expect, test } from 'vitest'
import { compositeArgs } from './motion.mjs'
import { FX, cameraExpr, detectCuts, flashExpr, planFx, planVideoFx, rgbSplitGeq, scenePeaks, shotsOf, snapCuts, verifyCuts, whipFrames } from './videofx.mjs'

const TMP = mkdtempSync(path.join(os.tmpdir(), 'videofx-test-'))
afterAll(() => rmSync(TMP, { recursive: true, force: true }))

const CUTS = [3.2, 4.3, 5.3, 6.5, 10.1, 11, 12.3, 15.1, 16.1, 17.2, 20.6]
const EVENTS = [
  { t: 1.5, kind: 'hit' },
  { t: 7.2, kind: 'hit' },
  { t: 8.4, kind: 'giant' },
  { t: 10.1, kind: 'section' },
  { t: 13.4, kind: 'hit' },
  { t: 15.1, kind: 'cut' },
  { t: 18.4, kind: 'giant' },
  { t: 21.8, kind: 'hit' },
]
// detectedCuts: CUTS are the real shot boundaries of the Pexels base (built with this cut list)
const base = { duration: 23, events: EVENTS, cuts: CUTS, detectedCuts: CUTS, seed: 7, width: 1080, height: 1920, fps: 30 }

/** 2 min of dense storytelling: a hit every 2.1 s, a giant every 9 s, a section every 25 s, cuts every 1.3 s. */
function dense(fps = 60) {
  const events = []
  for (let t = 0.7; t < 119; t += 2.1) events.push({ t: Number(t.toFixed(2)), kind: 'hit' })
  for (let t = 4.4; t < 119; t += 9) events.push({ t: Number(t.toFixed(2)), kind: 'giant' })
  for (let t = 25; t < 119; t += 25) events.push({ t, kind: 'section' })
  for (let t = 13; t < 119; t += 11) events.push({ t: Number(t.toFixed(2)), kind: 'cut' })
  const cuts = []
  for (let t = 1.3; t < 119.5; t += 1.3) cuts.push(Number(t.toFixed(2)))
  return { duration: 120, events, cuts, detectedCuts: cuts, seed: 3, width: 1080, height: 1920, fps }
}

/** Evaluates a perspective corner expression in JS (only the functions videofx emits). */
function cornerFn(expr) {
  const js = expr.replace(/\bin\b/g, 'IN').replace(/\bif\(/g, 'If(').replace(/;/g, ',')
  const f = new Function('env', 'IN', 'W', 'H', `with (env) { return (${js}) }`)
  return (n, W, H) => {
    const reg = []
    const b = (c) => (c ? 1 : 0)
    const env = {
      st: (i, v) => (reg[i] = v), ld: (i) => reg[i] ?? 0, If: (c, x, y) => (c ? x : y),
      between: (x, a, c) => b(x >= a && x <= c), gte: (x, y) => b(x >= y), lt: (x, y) => b(x < y), eq: (x, y) => b(x === y),
      pow: Math.pow, cos: Math.cos, max: Math.max, clip: (x, a, c) => Math.min(c, Math.max(a, x)), PI: Math.PI,
    }
    return f(env, n + 1, W, H)
  }
}
/** Zoom per frame read back from the x0 expression (no shake or whip in the plan: dx = 0). */
function zoomPerFrame(plan) {
  const x0 = cornerFn(cameraExpr(plan).corners.x0)
  const W = plan.width, H = plan.height
  return Array.from({ length: Math.round(plan.duration * plan.fps) }, (_, n) => W / 2 / (W / 2 - x0(n, W, H)))
}

describe('planFx', () => {
  test('deterministic for a seed', () => {
    expect(planFx(base)).toEqual(planFx(base))
    expect(JSON.stringify(planFx({ ...base, seed: 8 }))).not.toBe(JSON.stringify(planFx(base)))
  })

  test('punch-ins on hits and giant words: 1.06-1.10, rise 100-140 ms, settle 350-500 ms', () => {
    const p = planFx(base)
    expect(p.punches.map((x) => x.t)).toEqual([1.5, 7.2, 8.4, 13.4, 18.4, 21.8])
    for (const x of p.punches) {
      expect(x.amp).toBeGreaterThanOrEqual(0.06)
      expect(x.amp).toBeLessThanOrEqual(0.1)
      expect(x.rise).toBeGreaterThanOrEqual(0.1)
      expect(x.rise).toBeLessThanOrEqual(0.14)
      expect(x.settle).toBeGreaterThanOrEqual(0.35)
      expect(x.settle).toBeLessThanOrEqual(0.5)
    }
    const g = p.punches.filter((x) => x.kind === 'giant'), h = p.punches.filter((x) => x.kind === 'hit')
    expect(Math.min(...g.map((x) => x.amp))).toBeGreaterThan(Math.max(...h.map((x) => x.amp)))
  })

  test('punches keep a minimum gap, giant words win', () => {
    const p = planFx({ ...base, events: [{ t: 2, kind: 'hit' }, { t: 2.4, kind: 'giant' }, { t: 2.9, kind: 'hit' }, { t: 3.5, kind: 'hit' }] })
    expect(p.punches.map((x) => [x.t, x.kind])).toEqual([[2.4, 'giant'], [3.5, 'hit']])
  })

  test('nothing on the base under a full-frame card with a known end', () => {
    const p = planFx({ ...base, events: [{ t: 2, kind: 'card', end: 3 }, { t: 2.5, kind: 'giant' }, { t: 3.4, kind: 'hit' }], cuts: [] })
    expect(p.punches.map((x) => x.t)).toEqual([3.4])
    expect(p.shakes).toEqual([])
  })

  test('shake only on impacts: 3 frames at 30 fps, 5 at 60, a few px, decaying', () => {
    for (const fps of [30, 60]) {
      const p = planFx({ ...base, fps })
      expect(p.shakes.map((s) => s.t)).toEqual([8.4, 18.4])
      for (const s of p.shakes) {
        expect(s.frames).toHaveLength(fps === 30 ? 3 : 5)
        expect(s.frames[0].n).toBe(Math.round(s.t * fps))
        const mag = s.frames.map((f) => Math.hypot(f.dx, f.dy))
        expect(mag[0]).toBeLessThanOrEqual(0.0061 * 1080 + 0.01)
        expect(mag[0]).toBeGreaterThan(4)
        for (let i = 1; i < mag.length; i++) expect(mag[i]).toBeLessThan(mag[i - 1])
      }
    }
    expect(planFx({ ...base, events: [{ t: 5, kind: 'hit', shake: true }] }).shakes).toHaveLength(1)
    expect(planFx({ ...base, events: [{ t: 5, kind: 'giant', shake: false }] }).shakes).toHaveLength(0)
  })

  test('white flash only at section changes (section, chapter), at least 6 s apart', () => {
    const p = planFx({ ...base, events: [{ t: 5, kind: 'section' }, { t: 8, kind: 'chapter' }, { t: 12, kind: 'chapter' }, { t: 14, kind: 'hit' }] })
    expect(p.flashes.map((f) => f.t)).toEqual([5, 12])
  })

  test('glitch at most 3 per minute and 20 s apart, never on a flash', () => {
    const p = planFx(dense())
    expect(p.glitches.length).toBeGreaterThan(0)
    expect(p.glitches.length).toBeLessThanOrEqual(6)
    for (let i = 1; i < p.glitches.length; i++) expect(p.glitches[i].t - p.glitches[i - 1].t).toBeGreaterThanOrEqual(20)
    for (const g of p.glitches) for (const f of p.flashes) expect(Math.abs(g.t - f.t)).toBeGreaterThanOrEqual(1)
    // picked transitions are honoured
    expect(planFx(base).glitches.map((g) => g.t)).toEqual([15.1])
    // without picks, about one auto glitch per 25 s on a cut
    const auto = planFx({ ...base, events: base.events.filter((e) => e.kind !== 'cut') })
    expect(auto.glitches.every((g) => CUTS.includes(g.t))).toBe(true)
  })

  test('whip / zoom-through only on fast cuts, one style per video', () => {
    const p = planFx(base)
    const shots = shotsOf(CUTS, 23)
    for (const w of p.whips) {
      const i = shots.findIndex((s) => s.a === w.t)
      expect(shots[i].b - shots[i].a).toBeLessThanOrEqual(FX.whip.maxShot)
      expect(shots[i - 1].b - shots[i - 1].a).toBeLessThanOrEqual(FX.whip.maxShot)
      expect(w.style).toBe(p.style)
    }
    for (let i = 1; i < p.whips.length; i++) expect(p.whips[i].t - p.whips[i - 1].t).toBeGreaterThanOrEqual(FX.whip.gap)
    expect(planFx({ ...base, whipStyle: 'zoom' }).style).toBe('zoom')
  })

  test('whip frames: the zoom always covers the shift (no edge shows)', () => {
    for (const fps of [30, 60]) {
      for (const style of ['whip', 'zoom']) {
        const fs = whipFrames({ t: 4.3, style, dir: 1 }, { fps, width: 1080 })
        expect(fs.length).toBe(fps === 30 ? 3 : 5)
        for (const f of fs) expect(f.z).toBeGreaterThanOrEqual((2 * Math.abs(f.dx)) / 1080)
      }
    }
  })

  test('K2 push / pull: linear from the cut, about 3.6 %/s in or 2.7 %/s out, capped at 7 %', () => {
    const p = planFx(base)
    expect(p.pushes.length).toBeGreaterThan(3)
    for (const q of p.pushes) {
      const travel = Math.abs(q.z1 - q.z0), L = q.b - q.a
      expect(travel).toBeLessThanOrEqual(0.0701)
      expect(travel / L).toBeLessThanOrEqual(0.0365) // z is rounded to 3 decimals
      expect(Math.min(q.z0, q.z1)).toBe(1) // ends (or starts) at 1.0: no lasting scale
      // no push on a shot that has a punch
      expect(p.punches.some((x) => x.t >= q.a && x.t < q.b)).toBe(false)
    }
    // one long shot without a cut: push only in its last 8 s, ease-in, inward
    const long = planFx({ ...base, cuts: [], events: [] })
    // the 15 s before it keep moving: two 7.5 s humps (1.0 -> 1.04 -> 1.0)
    expect(long.pushes).toEqual([
      { a: 0, b: 7.5, z0: 1, z1: 1, peak: 1.04, ease: 'hump' },
      { a: 7.5, b: 15, z0: 1, z1: 1, peak: 1.04, ease: 'hump' },
      { a: 15, b: 23, z0: 1, z1: 1.07, ease: 'in' },
    ])
    const lz = zoomPerFrame(long)
    for (let n = 1; n < lz.length; n++) expect(Math.abs(lz[n] - lz[n - 1])).toBeLessThan(0.0025)
  })

  test('cuts: snapped to a detected change within 2 frames, the rest dropped', () => {
    const v = snapCuts([3.2 + 1 / 30, 4.3 + 2 / 30, 5.65, 6.5, 11.35], CUTS, 30)
    expect(v.cuts).toEqual([3.2, 4.3, 6.5])
    expect(v.dropped).toEqual([5.65, 11.35])
    expect(v.snapped).toBe(2)
    expect(snapCuts([3.2 + 3 / 30], CUTS, 30).cuts).toEqual([]) // 3 frames off is not the cut
    const p = planFx({ ...base, cuts: [3.2 + 1 / 30, 5.65, 10.1], events: [] })
    expect(p.cuts).toMatchObject({ verified: true, passed: 3, kept: 2, dropped: [5.65] })
    // the dropped cut stays an unverified edge: calm stretches still split there, but the zoom is 1.0 on it
    expect(shotsOf([3.2, 5.65, 10.1], 23, [3.2, 10.1]).map((s) => [s.a, s.vIn, s.vOut])).toEqual([[0, true, true], [3.2, true, false], [5.65, false, true], [10.1, true, true]])
    const z = zoomPerFrame(p)
    expect(Math.abs(z[Math.round(5.65 * 30)] - 1)).toBeLessThan(0.002)
    for (let n = 1; n < z.length; n++) if (![96, 303].includes(n)) expect(Math.abs(z[n] - z[n - 1])).toBeLessThan(0.0025)
  })

  test('scene peaks: a lone spike is a cut, fast motion (0.2-0.4 on every frame) is not', () => {
    const fr = (ss) => ss.map((s, i) => ({ t: i / 30, s }))
    const calm = Array(40).fill(0.02)
    calm[20] = 0.42
    expect(scenePeaks(fr(calm))).toEqual([Number((20 / 30).toFixed(3))])
    const fast = Array.from({ length: 40 }, (_, i) => 0.22 + 0.1 * Math.abs(Math.sin(i)))
    fast[20] = 0.39
    expect(scenePeaks(fr(fast))).toEqual([])
    // a two-frame change keeps one peak
    const two = Array(40).fill(0.03)
    two[10] = 0.44, (two[11] = 0.52)
    expect(scenePeaks(fr(two))).toEqual([Number((11 / 30).toFixed(3))])
  })

  test('unverified cuts (speech onsets): no zoom step anywhere, no whip, no auto glitch', () => {
    // the reviewer's case: the real cuts moved +0.35 s, as speech onsets sit
    const shifted = CUTS.map((c) => Number((c + 0.35).toFixed(2)))
    const p = planFx({ ...base, cuts: shifted, detectedCuts: undefined, events: [] })
    expect(p.cuts.verified).toBe(false)
    expect(p.whips).toEqual([])
    expect(p.glitches).toEqual([])
    expect(p.pushes.length).toBeGreaterThan(5) // everything still moves
    const z = zoomPerFrame(p)
    let worst = 0
    for (let n = 1; n < z.length; n++) worst = Math.max(worst, Math.abs(z[n] - z[n - 1]))
    expect(worst).toBeLessThan(0.0025) // K2 speed is 0.0013 per frame at 30 fps; a snap was 0.03-0.07
    for (const c of shifted) expect(Math.abs(z[Math.round(c * 30)] - 1)).toBeLessThan(0.002)
    for (const q of p.pushes) if (q.ease === 'hump') expect(q.peak).toBeLessThanOrEqual(1 + FX.push.humpCap)
  })

  test('verified cuts: the zoom steps only on a cut frame', () => {
    const p = planFx({ ...base, events: [] })
    const z = zoomPerFrame(p)
    const cutFrames = new Set(CUTS.map((c) => Math.round(c * 30)))
    // whip frames (outgoing, cut, incoming) and the frame after them are the whip's own zoom
    for (const f of cameraExpr(p).whipFrames) [f.n, f.n + 1].forEach((n) => cutFrames.add(n))
    expect(p.whips.length).toBeGreaterThan(0)
    const steps = []
    for (let n = 1; n < z.length; n++) if (Math.abs(z[n] - z[n - 1]) > 0.0025) steps.push(n)
    expect(steps.length).toBeGreaterThan(0)
    for (const n of steps) expect(cutFrames.has(n), `zoom step at frame ${n}`).toBe(true)
  })

  test('60 fps: a cut whose 3-decimal time rounds up still switches on its own frame', () => {
    // Erik final: frame 2188 = 36.4667 s, detected as 36.467; the push used to open one frame late
    const cuts = [2188, 2326, 3871].map((n) => Number((n / 60).toFixed(3)))
    const p = planFx({ duration: 70, fps: 60, width: 1080, height: 1920, seed: 4, cuts, detectedCuts: cuts, events: [], whipStyle: 'zoom' })
    const z = zoomPerFrame(p)
    const steps = []
    for (let n = 1; n < z.length; n++) if (Math.abs(z[n] - z[n - 1]) > 0.0025) steps.push(n)
    expect(steps.length).toBeGreaterThan(0)
    for (const n of steps) expect([2188, 2326, 3871]).toContain(n)
  })

  test('flash curve follows T2 (white dip 0.07 0.24 0.48 0.72 0.92 before the change)', () => {
    const { alpha } = flashExpr(planFx({ ...base, events: [{ t: 10, kind: 'section' }] }))
    // evaluate the ffmpeg expression in JS (only if/between/clip are used)
    const f = new Function('t', `const between=(x,a,b)=>x>=a&&x<=b?1:0, clip=(x,a,b)=>Math.min(b,Math.max(a,x)), If=(c,a,b)=>c?a:b; return ${alpha.replace(/if\(/g, 'If(')}`)
    const measured = [0.07, 0.24, 0.48, 0.72, 0.92]
    measured.forEach((m, i) => expect(Math.abs(f(10 - (5 - i) / 30) - m)).toBeLessThan(0.08))
    expect(f(10)).toBeCloseTo(0.5, 2) // flash frame after the change
    expect(f(10 + 1 / 30)).toBe(0)
    expect(f(9.5)).toBe(0)
  })
})

describe('planVideoFx filter strings', () => {
  test('API shape and empty plan (clip shorter than one push)', () => {
    const fx = planVideoFx({ duration: 0.6, fps: 30, width: 1080, height: 1920, dir: TMP })
    expect(fx.baseFilter(3)).toBe('[0:v]null[base]')
    expect(fx.finalFilter(3)).toBe('[fin_in]null[fin_out]')
    expect(typeof fx.log).toBe('string')
  })

  test('long expressions go to files, the -filter_complex stays short (Windows 32767 limit)', () => {
    const fx = planVideoFx({ ...dense(), dir: TMP })
    const g = fx.baseFilter(1) + ';' + fx.finalFilter(1)
    expect(fx.files.length).toBeGreaterThan(0)
    expect(g.length).toBeLessThan(6000)
    expect(g).toMatch(/^\[0:v\]perspective=\/x0='/)
    for (const f of fx.files) expect(readFileSync(f, 'utf8').length).toBeGreaterThan(0)
    expect(fx.plan.punches.length / 2).toBeLessThanOrEqual(40) // per minute
  })

  test('rgbSplitGeq matches the RGB split', () => {
    const g = rgbSplitGeq(10, 2)
    expect(g.lum).toContain('lum(X+10,Y+2)')
    expect(g.cr).toContain('cr(X+10*SW,Y+2*SH)')
    expect(g.cb).toContain('cb(X-10*SW,Y-2*SH)')
    expect(g.lum).toContain('cr((X+10)*0.5,(Y+2)*0.5)')
  })
})

// ---------- ffmpeg ----------

function ffmpeg(args) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-v', 'error', ...args], { encoding: 'utf8', maxBuffer: 64 << 20 })
  if (r.status !== 0) throw new Error(r.stderr)
  return r.stdout
}
const hasFfmpeg = spawnSync('ffmpeg', ['-version']).status === 0

describe.runIf(hasFfmpeg)('ffmpeg accepts the filters', () => {
  test('2 s lavfi render through compositeArgs keeps size, fps and frame count', () => {
    const src = path.join(TMP, 'src.mp4')
    ffmpeg(['-f', 'lavfi', '-i', 'testsrc2=s=360x640:r=30:d=2', '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-shortest', '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-c:a', 'aac', '-y', src])
    const fx = planVideoFx({
      duration: 2, fps: 30, width: 360, height: 640, seed: 2, dir: TMP, whipStyle: 'whip',
      cuts: [0.5, 0.9, 1.4],
      events: [{ t: 0.2, kind: 'hit' }, { t: 1.2, kind: 'giant' }, { t: 0.9, kind: 'section' }, { t: 1.4, kind: 'cut' }],
    })
    expect(fx.plan.punches.length).toBe(2)
    const out = path.join(TMP, 'out.mp4')
    const args = compositeArgs({ video: src, segments: [], fps: 30, out, baseFilter: fx.baseFilter, finalFilter: fx.finalFilter })
    ffmpeg(args.slice(2))
    const probe = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-count_frames', '-show_entries', 'stream=width,height,r_frame_rate,nb_read_frames', '-of', 'csv=p=0', out], { encoding: 'utf8' }).trim()
    expect(probe).toBe('360,640,30/1,60')
  })

  test('every filter type runs (whip + zoom styles, flash, glitch) and frames outside the effects stay bit-exact', () => {
    for (const whipStyle of ['whip', 'zoom']) {
      const plan = {
        duration: 8, fps: 30, width: 360, height: 640, seed: 5, dir: TMP, whipStyle,
        cuts: [1, 2, 3, 5.5], detectedCuts: [1, 2, 3, 5.5],
        events: [{ t: 0.4, kind: 'hit' }, { t: 4.0, kind: 'giant' }, { t: 5.5, kind: 'section' }, { t: 3, kind: 'cut' }],
      }
      const fx = planVideoFx(plan)
      expect(fx.plan.whips.length).toBe(1)
      expect(fx.plan.glitches.map((g) => g.t)).toEqual([3])
      expect(fx.plan.flashes.length).toBe(1)
      const lav = ['-f', 'lavfi', '-i', 'testsrc2=s=360x640:r=30:d=8,format=yuv420p']
      const graph = `${fx.baseFilter(1)};[base]null[fin_in];${fx.finalFilter(1)}`
      const a = ffmpeg([...lav, '-filter_complex', graph, '-map', '[fin_out]', '-f', 'framemd5', '-']).split('\n').filter((l) => /^0,/.test(l))
      const b = ffmpeg([...lav, '-f', 'framemd5', '-']).split('\n').filter((l) => /^0,/.test(l))
      expect(a).toHaveLength(240)
      const md5 = (l) => l.split(',').pop().trim()
      const changed = a.map((l, i) => (md5(l) !== md5(b[i]) ? i : -1)).filter((i) => i >= 0)
      // the effect frames: punch 0.4 s (+0.54), whip at 1.0, glitch 3.0, punch+shake 4.0, flash 5.5, pushes
      const t = (n) => n / 30
      const inside = (n) =>
        fx.plan.punches.some((p) => t(n) >= p.t - 0.04 && t(n) <= p.t + p.rise + p.settle + 0.04) ||
        fx.plan.pushes.some((q) => t(n) >= q.a - 0.04 && t(n) <= q.b) ||
        fx.plan.whips.some((w) => Math.abs(t(n) - w.t) <= 0.1) ||
        fx.plan.glitches.some((g) => Math.abs(t(n) - g.t) <= 0.1) ||
        fx.plan.flashes.some((f) => t(n) >= f.t - 0.22 && t(n) <= f.t + 0.05)
      for (const n of changed) expect(inside(n), `frame ${n} changed outside an effect`).toBe(true)
      // effects really happen
      for (const n of [Math.round(0.5 * 30), 30, 90, Math.round(4.1 * 30), Math.round(5.45 * 30)]) expect(changed).toContain(n)
      // and the untouched frames exist (sharp outside the effects)
      expect(changed.length).toBeLessThan(240)
    }
  }, 60000)

  test('detectCuts / verifyCuts find the real cuts of a rendered video and drop the rest', async () => {
    const v = path.join(TMP, 'cuts.mp4')
    ffmpeg([
      '-f', 'lavfi', '-i', 'testsrc2=s=320x240:r=30:d=1.5', '-f', 'lavfi', '-i', 'mandelbrot=s=320x240:r=30', '-f', 'lavfi', '-i', 'testsrc=s=320x240:r=30:d=1.5',
      '-filter_complex', '[1:v]trim=duration=1.5,setpts=PTS-STARTPTS[m];[0:v][m][2:v]concat=n=3:v=1:a=0,format=yuv420p[v]',
      '-map', '[v]', '-c:v', 'libx264', '-crf', '18', '-y', v,
    ])
    expect(await detectCuts(v)).toEqual([1.5, 3])
    const r = await verifyCuts(v, [1.5 + 1 / 30, 2.2, 3 - 2 / 30, 0.8], 30)
    expect(r.cuts).toEqual([1.5, 3])
    expect(r.dropped).toEqual([2.2, 0.8])
    expect(r.log).toContain('2 bestätigt, 2 verworfen')
    const fx = planVideoFx({ duration: 4.5, fps: 30, width: 320, height: 240, seed: 1, dir: TMP, cuts: [1.53, 2.2], detectedCuts: r.detected })
    expect(fx.plan.cuts).toMatchObject({ verified: true, kept: 1, dropped: [2.2] })
    expect(fx.log).toContain('1 am Bildwechsel bestätigt')
  }, 30000)

  test('the geq RGB split equals rgbashift (PSNR > 38 dB)', () => {
    const g = rgbSplitGeq(6, 0, 1)
    const out = ffmpeg([
      '-f', 'lavfi', '-i', 'testsrc2=s=320x240:r=1:d=1,format=yuv444p', '-filter_complex',
      `[0:v]split[a][b];[a]geq=lum='${g.lum}':cb='${g.cb}':cr='${g.cr}'[x];[b]format=gbrp,rgbashift=rh=6:bh=-6:edge=smear,format=yuv444p[y];[x][y]psnr=stats_file=-`,
      '-f', 'null', '-',
    ])
    // rgbashift rh=6 moves red right, i.e. R'(x) = R(x-6); geq(+6) samples R(x+6): compare the mirrored pair
    const g2 = rgbSplitGeq(-6, 0, 1)
    const out2 = ffmpeg([
      '-f', 'lavfi', '-i', 'testsrc2=s=320x240:r=1:d=1,format=yuv444p', '-filter_complex',
      `[0:v]split[a][b];[a]geq=lum='${g2.lum}':cb='${g2.cb}':cr='${g2.cr}'[x];[b]format=gbrp,rgbashift=rh=6:bh=-6:edge=smear,format=yuv444p[y];[x][y]psnr=stats_file=-`,
      '-f', 'null', '-',
    ])
    const psnr = (s) => Number((/psnr_avg:([\d.]+|inf)/.exec(s) || [])[1] === 'inf' ? 99 : (/psnr_avg:([\d.]+)/.exec(s) || [])[1])
    expect(Math.max(psnr(out), psnr(out2))).toBeGreaterThan(38)
  })
})
