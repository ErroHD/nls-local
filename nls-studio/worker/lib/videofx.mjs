// "Everything moves": camera effects on the base video (under the graphics) and on the finished
// picture, as ffmpeg filter chains for motion.mjs (compositeArgs/renderMotion baseFilter/finalFilter).
//
//   base  [0:v] -> [base]       perspective (sub-pixel zoom + shift: punch-ins, K2 push/pull per shot,
//                               impact shake, whip/zoom-through on fast cuts) + dblur/gblur on the cut frames
//   final [fin_in] -> [fin_out] eq (white dip/flash at section changes, T2 measured) + chromashift (RGB split)
//
// Every effect is time-pure and gated with `enable`, so frames outside the effects pass through
// bit-exact (perspective with an identity mapping is exact too: PSNR inf, measured). Output size and
// fps never change. Long expressions are written to small files and loaded with ffmpeg's `/option=file`
// syntax, so the -filter_complex argument stays short (Windows caps a command line at 32767 chars).
//
// Cuts are only trusted once verified: verifyCuts() runs one low-res scene pass over the base video and
// snaps every passed cut to a detected picture change within +-2 frames (the rest is dropped). Pass the
// detected list as `detectedCuts`. Without it every passed cut counts as unverified (speech onsets, EDL
// rows): push/pull then reaches 1.0 with zero speed at every unverified edge, and no whip or auto
// glitch lands on one, so nothing can snap in the middle of a shot.
// Measurements and reasoning: docs/video-style/rebuild/videofx.md.
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

/** Tuned constants. Times in seconds, sizes as fractions of the frame. */
export const FX = {
  punch: {
    rise: 0.12, // 100-140 ms to the peak, easeOutCubic
    settle: 0.42, // 350-500 ms back to 1.0, easeInOutSine
    amp: { hit: 0.07, giant: 0.09 }, // 1.06-1.10
    jitter: 0.005,
    gap: 0.9, // minimum distance between two punch starts
  },
  // K2 speaker shots (measured): linear, centred, constant rate from the cut; push-in 3.0-3.8 %/s,
  // pull-out 2.6-2.7 %/s, total up to 7.6 % per shot. Capped at 7 % (longer shots move slower).
  // humpCap: a window with no verified edge goes 1.0 -> peak -> 1.0 (sin^2), peak at most 1.04
  push: { rateIn: 0.036, rateOut: 0.027, cap: 0.07, humpCap: 0.04, minShot: 0.8, maxWindow: 8, pIn: 0.6 },
  // cut verification: scene score of a 160 px wide copy; a cut is a local peak >= threshold and >= ratio x
  // the median score of the frames 2-8 away (fast motion scores 0.2-0.4 on every frame, a cut stands alone)
  cuts: { tol: 2, threshold: 0.25, ratio: 3, scale: 160, reach: 8 },
  shake: { amp: 0.006, decay: 0.55, gap: 3, dur: 0.075 }, // amp of min(W,H): 6.5 px at 1080
  // T2 (measured, 30 fps): white dip 0.07 0.24 0.48 0.72 0.92 on the 5 frames before the scene change.
  // We add the flash frame(s) after the change: 1 frame at 30 fps, 2 at 60 fps.
  flash: { pre: 0.185, ramp: 0.165, white: 235 / 256, after: [0.5, 0.22], gap: 6 },
  glitch: { gap: 20, perMin: 3, shift: 0.009, first: 3 }, // RGB split: 10 / 6 / 3 px at 1080 wide
  // whip: shift 5 % W with a 1.10 zoom so the shifted picture still covers the frame (no edge smear)
  whip: { gap: 6, perMin: 6, maxShot: 1.6, minShot: 0.3, blur: 0.03, shift: 0.05, whipZoom: 0.1, zoom: 0.14 },
  inlineMax: 300, // expressions longer than this go to a file
}

const KIND_PUNCH = { hit: 'hit', giant: 'giant' }

function rng(seed) {
  let a = (Number(seed) || 0) >>> 0 || 0x9e3779b9
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const r3 = (v) => Number(v.toFixed(3))
const n4 = (v) => {
  const s = Number(v.toFixed(4)).toString()
  return s.startsWith('0.') ? s.slice(1) : s.startsWith('-0.') ? '-' + s.slice(2) : s
}

const cleanCuts = (cuts, duration) =>
  [...new Set((cuts || []).filter((c) => Number.isFinite(c) && c > 0.05 && c < duration - 0.05).map(r3))].sort((x, y) => x - y)

/**
 * Shots from a cut list: [{ a, b, cutIn, cutOut, vIn, vOut }] covering 0..duration. vIn / vOut: the edge
 * is a verified shot boundary (the video's start and end always are).
 */
export function shotsOf(cuts, duration, verified = true) {
  const edges = [0, ...cleanCuts(cuts, duration), duration]
  // verified: true (all), false (none) or the list of verified cut times
  const isV = (c) => verified === true || (Array.isArray(verified) && verified.some((v) => Math.abs(v - c) < 1e-6))
  const out = []
  for (let i = 0; i + 1 < edges.length; i++) {
    const cutIn = i > 0, cutOut = i + 1 < edges.length - 1
    out.push({ a: edges[i], b: edges[i + 1], cutIn, cutOut, vIn: !cutIn || isV(edges[i]), vOut: !cutOut || isV(edges[i + 1]) })
  }
  return out
}

// ---------- cut verification ----------

/**
 * Cuts from per-frame scene scores [{ t, s }]: local peak, >= threshold, and >= ratio x the median score
 * of the frames 2..reach away. Pure; detectCuts() feeds it from ffmpeg.
 */
export function scenePeaks(frames, { threshold = FX.cuts.threshold, ratio = FX.cuts.ratio, reach = FX.cuts.reach } = {}) {
  const s = frames.map((f) => f.s)
  const out = []
  for (let i = 1; i < s.length; i++) {
    if (s[i] < threshold || s[i] < s[i - 1] || (i + 1 < s.length && s[i] <= s[i + 1])) continue
    const nb = []
    for (let j = i - reach; j <= i + reach; j++) if (j >= 0 && j < s.length && Math.abs(j - i) >= 2) nb.push(s[j])
    nb.sort((x, y) => x - y)
    const med = nb.length ? nb[Math.floor(nb.length / 2)] : 0
    if (s[i] >= ratio * med) out.push(r3(frames[i].t))
  }
  return out
}

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { windowsHide: true })
    const err = []
    p.stderr.on('data', (d) => err.push(d))
    p.stdout.on('data', () => {})
    p.on('error', reject)
    p.on('close', (code) => {
      const text = Buffer.concat(err).toString('utf8')
      code === 0 ? resolve(text) : reject(new Error(`${cmd} exit ${code}: ${text.slice(-400)}`))
    })
  })
}

/** Picture changes in a video (s), one low-res scene pass (about 1/10 of real time at 1080x1920 60 fps). */
export async function detectCuts(video, opts = {}) {
  const vf = `scale=${FX.cuts.scale}:-2:flags=fast_bilinear,select='gte(scene,0)',metadata=print:key=lavfi.scene_score`
  const text = await run('ffmpeg', ['-hide_banner', '-nostats', '-v', 'info', '-i', video, '-an', '-sn', '-dn', '-vf', vf, '-f', 'null', '-'])
  const frames = []
  let t = null
  for (const line of text.split(/\r?\n/)) {
    const m = /pts_time:\s*(-?[\d.]+)/.exec(line)
    if (m) t = Number(m[1])
    const k = /lavfi\.scene_score=([\d.]+)/.exec(line)
    if (k && t != null) frames.push({ t, s: Number(k[1]) }), (t = null)
  }
  return scenePeaks(frames, opts)
}

/**
 * Snaps every passed cut to a detected change within +-tol frames; the others are dropped.
 * @returns { cuts (verified, at the detected time), dropped (passed, no change nearby), snapped (count moved) }
 */
export function snapCuts(cuts, detected, fps = 30, tol = FX.cuts.tol) {
  const d = [...(detected || [])].filter(Number.isFinite).sort((x, y) => x - y)
  const lim = tol / fps + 1e-3
  const kept = new Set(), dropped = []
  let snapped = 0
  for (const c of (cuts || []).filter(Number.isFinite)) {
    let best = null
    for (const x of d) if (best == null || Math.abs(x - c) < Math.abs(best - c)) best = x
    if (best != null && Math.abs(best - c) <= lim) {
      kept.add(r3(best))
      if (Math.abs(best - c) > 0.5 / fps) snapped++
    } else dropped.push(c)
  }
  return { cuts: [...kept].sort((x, y) => x - y), dropped, snapped }
}

/**
 * verifyCuts(video, cuts, fps) -> { cuts, detected, dropped, snapped, log }. Pass `detected` to
 * planVideoFx as `detectedCuts` (or `cuts` as both): only verified cuts drive K2 push/pull, whips and
 * auto glitches.
 */
export async function verifyCuts(video, cuts, fps = 30, opts = {}) {
  const detected = await detectCuts(video, opts)
  const real = (cuts || []).filter((c) => Number.isFinite(c) && c > 0.05) // 0 is the video's start, not a cut
  const v = snapCuts(real, detected, fps, opts.tol)
  const log = `  Video-FX: Schnitte geprüft: ${real.length} übergeben, ${v.cuts.length} bestätigt, ${v.dropped.length} verworfen (${detected.length} Bildwechsel erkannt)`
  return { ...v, detected, log }
}

/** Hidden windows: full-frame cards / chapter cards with a known end cover the base video. */
function hiddenOf(events) {
  return events
    .filter((e) => (e.kind === 'card' || e.kind === 'chapter') && Number.isFinite(e.end) && e.end > e.t)
    .map((e) => [e.t, e.end])
}
const inside = (t, wins, pad = 0) => wins.some(([a, b]) => t >= a - pad && t <= b + pad)
const near = (t, xs, d) => xs.some((x) => Math.abs(x - t) < d)

/**
 * Plans every effect. Pure (no ffmpeg), deterministic for a seed.
 * events: [{ t, kind: 'hit'|'card'|'giant'|'chapter'|'section'|'cut', end?, shake?, strength? }]
 *   hit     impact moment on the video (big word with a hit sound)  -> punch-in 1.07
 *   giant   giant word over the video                               -> punch-in 1.09 + shake
 *   section section change                                          -> white dip + flash frame
 *   chapter chapter card appears (section change too)               -> white dip + flash frame
 *   cut     a transition the caller picked for the RGB-split glitch -> glitch (2-4 frames)
 *   card    full-frame card; with `end` its window counts as hidden (no base effects under it)
 * cuts: shot boundaries of the base video (s) -> K2 push/pull per calm shot, whip on fast cuts.
 * detectedCuts: picture changes found in the base video (verifyCuts / detectCuts). With it, every passed
 *   cut is snapped to a detected change within +-2 frames or dropped, and the kept ones are verified.
 *   Without it the passed cuts are unverified: they still split calm stretches, but push/pull eases to
 *   1.0 at each of them and no whip or auto glitch uses them.
 */
export function planFx({ duration, events = [], cuts = [], detectedCuts, seed = 1, width = 1080, height = 1920, fps = 30, whipStyle, calm = false, pushScale = 1, moves = [], budget = null } = {}) {
  const D = Number(duration) || 0
  const F = Number(fps) > 0 ? Number(fps) : 30
  const R = rng(seed)
  const passed = cleanCuts(cuts, D)
  const verified = Array.isArray(detectedCuts)
  const snap = verified ? snapCuts(passed, detectedCuts, F) : { cuts: passed, dropped: [], snapped: 0 }
  const cutInfo = { verified, passed: passed.length, kept: verified ? snap.cuts.length : 0, dropped: snap.dropped, snapped: snap.snapped }
  // dropped cuts stay as unverified edges: they still split calm stretches (speech pauses), but nothing
  // may jump on them. An unverified edge within 0.3 s of a verified cut is the same moment: skip it.
  const hard = verified ? snap.cuts : []
  const soft = verified ? snap.dropped.map(r3).filter((c) => !hard.some((k) => Math.abs(k - c) < 0.3)) : passed
  const shots = shotsOf([...hard, ...soft], D, hard)
  const ev = (events || []).filter((e) => e && Number.isFinite(e.t) && e.t >= 0 && e.t < D).map((e) => ({ ...e, t: r3(e.t) })).sort((a, b) => a.t - b.t)
  const hidden = hiddenOf(ev)
  const frame = 1 / F
  const short = Math.min(width, height)

  // 1. punch-ins: giant first, then hits; minimum gap; never under a hidden card
  const punches = []
  const want = ev.filter((e) => KIND_PUNCH[e.kind] && !inside(e.t, hidden))
  for (const e of [...want.filter((e) => e.kind === 'giant'), ...want.filter((e) => e.kind !== 'giant')]) {
    if (near(e.t, punches.map((p) => p.t), FX.punch.gap)) continue
    if (e.t + FX.punch.rise > D) continue
    const base = FX.punch.amp[e.kind] * (Number.isFinite(e.strength) ? e.strength : 1)
    const amp = Math.min(0.1, Math.max(0.04, base + (R() * 2 - 1) * FX.punch.jitter))
    punches.push({ t: e.t, amp: Number(amp.toFixed(3)), rise: FX.punch.rise, settle: Math.min(FX.punch.settle, Math.max(0.2, D - e.t - FX.punch.rise)), kind: e.kind })
  }
  punches.sort((a, b) => a.t - b.t)

  // 2. shakes on impacts (giant words, or events flagged shake: true)
  const shakes = []
  const nShake = Math.max(3, Math.min(5, Math.round(FX.shake.dur * F)))
  for (const e of ev.filter((e) => (e.kind === 'giant' || e.shake === true) && e.shake !== false && !inside(e.t, hidden))) {
    if (near(e.t, shakes.map((s) => s.t), FX.shake.gap)) continue
    const f0 = Math.round(e.t * F)
    if ((f0 + nShake) / F > D) continue
    const A = FX.shake.amp * short
    const ang = R() * Math.PI * 2
    const frames = []
    for (let k = 0; k < nShake; k++) {
      const a = A * Math.pow(FX.shake.decay, k) * (k % 2 ? -1 : 1)
      const th = ang + (R() - 0.5) * 1.2
      frames.push({ n: f0 + k, dx: Number((a * Math.cos(th)).toFixed(2)), dy: Number((a * Math.sin(th)).toFixed(2)) })
    }
    shakes.push({ t: e.t, frames })
  }

  // 3. white dip + flash frames at section changes
  const flashes = []
  for (const e of ev.filter((e) => e.kind === 'section' || e.kind === 'chapter')) {
    if (e.t < FX.flash.pre + frame) continue
    if (near(e.t, flashes.map((f) => f.t), FX.flash.gap)) continue
    flashes.push({ t: e.t })
  }

  // 4. glitches: picked transitions ('cut' events), else auto-picked cuts; rare
  const glitches = []
  const cutList = shots.filter((s) => s.cutIn && s.vIn).map((s) => s.a) // verified cuts only
  const busy = (t) => near(t, flashes.map((f) => f.t), 1) || near(t, punches.map((p) => p.t), 0.25)
  const tryGlitch = (t) => {
    if (t < FX.glitch.first || t > D - 0.2 || busy(t)) return false
    if (near(t, glitches.map((g) => g.t), FX.glitch.gap)) return false
    if (glitches.length >= Math.max(1, Math.floor((FX.glitch.perMin * D) / 60))) return false
    glitches.push({ t })
    return true
  }
  for (const e of ev.filter((e) => e.kind === 'cut')) tryGlitch(e.t)
  // calm (storytelling, user 2026-11-08: "Editing-Style passt nicht"): no RGB-split glitches, they read as AI
  if (calm) glitches.length = 0
  else if (!ev.some((e) => e.kind === 'cut')) {
    // one auto glitch per ~25 s on a seeded cut
    const pool = cutList.filter((c) => !inside(c, hidden, 0.1))
    const n = Math.floor(D / 25)
    for (let i = 0; i < n && pool.length; i++) {
      const lo = (i * D) / Math.max(1, n), hi = ((i + 1) * D) / Math.max(1, n)
      const cand = pool.filter((c) => c >= lo && c < hi)
      if (cand.length) tryGlitch(cand[Math.floor(R() * cand.length)])
    }
  }
  glitches.sort((a, b) => a.t - b.t)

  // 5. whip / zoom-through on fast cuts (both neighbouring shots short), one style per video
  const style = whipStyle || (R() < 0.5 ? 'whip' : 'zoom')
  const whips = []
  let dir = R() < 0.5 ? -1 : 1
  // 'none': this video cuts without whip or zoom-through
  for (let i = 1; style !== 'none' && i < shots.length; i++) {
    const c = shots[i].a
    // a whip needs a real cut and two real shot lengths around it
    if (!shots[i].vIn || !shots[i - 1].vIn || !shots[i].vOut) continue
    const l0 = shots[i - 1].b - shots[i - 1].a, l1 = shots[i].b - shots[i].a
    // a chosen transition style (per-video variety, user 2026-11-13) also goes between Erik's 2-3 s shots
    const maxShot = whipStyle && whipStyle !== 'none' ? 4 : FX.whip.maxShot
    if (l0 > maxShot || l1 > maxShot || l0 < FX.whip.minShot || l1 < FX.whip.minShot) continue
    if (inside(c, hidden, 0.1) || near(c, glitches.map((g) => g.t), 0.5) || near(c, flashes.map((f) => f.t), 0.5)) continue
    if (punches.some((p) => c > p.t - 0.15 && c < p.t + p.rise + 0.2)) continue
    if (near(c, whips.map((w) => w.t), FX.whip.gap)) continue
    if (whips.length >= Math.max(1, Math.floor((FX.whip.perMin * D) / 60))) break
    whips.push({ t: c, style, dir })
    dir = -dir
  }

  // 6. push / pull on calm shots (no punch inside). The zoom may only differ from 1.0 at a verified edge
  //    (the picture changes there anyway); at an unverified edge it arrives at 1.0 with zero speed.
  //    both edges verified : K2, linear from the cut, seeded in/out
  //    only the start      : pull-out from the cut, ease-out to 1.0
  //    only the end        : push-in, ease-in from 1.0 (also a long take's last 8 s)
  //    neither             : 1.0 -> peak -> 1.0 (sin^2), peak speed at most the K2 push-in rate
  //    whatever a shot longer than 8 s has left over is filled with such humps (a long take keeps moving)
  const pushes = []
  const MW = FX.push.maxWindow
  const humps = (a, b) => {
    const n = Math.ceil((b - a) / MW - 1e-9)
    const win = (b - a) / n
    return Array.from({ length: n }, (_, k) => ({ a: a + k * win, b: a + (k + 1) * win, z0: 1, z1: 1, peak: 1 + Math.min(FX.push.humpCap, (FX.push.rateIn * win) / Math.PI), ease: 'hump' }))
  }
  for (const s of shots) {
    const L = s.b - s.a
    if (L < FX.push.minShot) continue
    if (punches.some((p) => p.t >= s.a - 0.05 && p.t < s.b)) continue
    let q = null
    if (s.vIn && s.vOut) {
      const a = Math.max(s.a, s.b - MW)
      // a window that does not start on a cut can only push in (a pull-out would jump at its start)
      const inward = R() < FX.push.pIn || a > s.a + 0.01
      const travel = Math.min(FX.push.cap, (inward ? FX.push.rateIn : FX.push.rateOut) * (s.b - a))
      q = { a, b: s.b, z0: inward ? 1 : 1 + travel, z1: inward ? 1 + travel : 1, ease: a > s.a + 0.01 ? 'in' : 'linear' }
    } else if (s.vIn) {
      const b = Math.min(s.b, s.a + MW)
      q = { a: s.a, b, z0: 1 + Math.min(FX.push.cap, (FX.push.rateOut * (b - s.a)) / 2), z1: 1, ease: 'out' }
    } else if (s.vOut) {
      const a = Math.max(s.a, s.b - MW)
      q = { a, b: s.b, z0: 1, z1: 1 + Math.min(FX.push.cap, (FX.push.rateIn * (s.b - a)) / 2), ease: 'in' }
    }
    const list = q ? [q] : []
    const lo = q ? q.a : s.b, hi = q ? q.b : s.b
    if (lo - s.a >= FX.push.minShot) list.push(...humps(s.a, lo))
    if (s.b - hi >= FX.push.minShot) list.push(...humps(hi, s.b))
    for (const w of list) {
      if (hidden.some(([h0, h1]) => h0 <= w.a + 0.05 && h1 >= w.b - 0.05)) continue
      // the opening stands still: no zoom-in feel when the video starts (user 2026-11-08)
      if (calm && w.a < 2) continue
      // per-video camera profile: 0 = still footage, 1 = gentle, 1.6 = dynamic (bigger push / pull)
      if (pushScale <= 0) continue
      const sc = (z) => 1 + (z - 1) * pushScale
      const out = { a: r3(w.a), b: r3(w.b), z0: r3(sc(w.z0)), z1: r3(sc(w.z1)), ease: w.ease }
      if (w.peak) out.peak = r3(sc(w.peak))
      pushes.push(out)
    }
  }
  pushes.sort((x, y) => x.a - y.a)

  // the zoom budget (rule 29, Benya 2026-11-25 "er zoomt zu krass"): no punch-ins, no whip / zoom-through, and of the
  // push / pull moves only a light one now and then: at most budget.max, over at least budget.minDur, one per budget.every
  if (budget) {
    punches.length = 0
    whips.length = 0
    const keep = []
    for (const w of pushes) {
      if (w.b - w.a < budget.minDur) continue
      if (keep.length && w.a < keep.at(-1).a + budget.every) continue
      const cap = (z) => r3(Math.min(budget.max - 0.01, z))
      keep.push({ ...w, z0: cap(w.z0), z1: cap(w.z1), ...(w.peak ? { peak: cap(w.peak) } : {}) })
    }
    pushes.length = 0
    pushes.push(...keep)
  }

  // speaker camera moves (lib/speakercam.mjs): breaths, snaps on stressed words, settles after graphics
  const mv = (moves || []).filter((m) => m && Number.isFinite(m.t0) && m.t0 < D).map((m) => ({ ...m }))
  return { duration: D, fps: F, width, height, style, cuts: cutInfo, punches, shakes, flashes, glitches, whips, pushes, moves: mv }
}

// ---------- expressions ----------

/** Zoom/shift expression parts in seconds T = ld(0). Each returns additive terms. */
function punchTerm(p) {
  const a = n4(p.t), r = n4(p.rise), s = n4(p.settle), e = n4(p.t + p.rise + p.settle), m = n4(p.t + p.rise)
  return `if(between(ld(0),${a},${e}),${n4(p.amp)}*if(lt(ld(0),${m}),1-pow(1-(ld(0)-${a})/${r},3),.5+.5*cos(PI*(ld(0)-${m})/${s})),0)`
}
/** 0..1 envelope of a speaker move at ld(0) (breath: expo in, hold, cosine out; snap: hard; settle: expo decay). */
function moveEnv(m) {
  const a = n4(m.t0)
  if (m.kind === 'snap') return `between(ld(0),${a},${n4(m.t0 + m.hold)})`
  if (m.kind === 'settle') return `if(between(ld(0),${a},${n4(m.t0 + m.rin)}),pow(2,-10*(ld(0)-${a})/${n4(m.rin)}),0)`
  const m1 = n4(m.t0 + m.rin), m2 = n4(m.t0 + m.rin + m.hold), e = n4(m.t0 + m.rin + m.hold + m.rout)
  return `if(between(ld(0),${a},${e}),if(lt(ld(0),${m1}),1-pow(2,-10*(ld(0)-${a})/${n4(m.rin)}),if(lt(ld(0),${m2}),1,.5+.5*cos(PI*(ld(0)-${m2})/${n4(m.rout)}))),0)`
}
const moveEnd = (m) => m.t0 + (m.kind === 'settle' ? m.rin : m.rin + m.hold + m.rout)

function pushTerm(q, fps) {
  // edges on whole frames, gated half a frame early: a cut at 36.467 s (r3 of frame 2188 = 36.4667 at
  // 60 fps) must switch on frame 2188, not one frame after the cut
  const A = Math.round(q.a * fps) / fps, B = Math.round(q.b * fps) / fps, h = 0.5 / fps
  const u = `(ld(0)-${n4(A)})/${n4(B - A)}`
  const gate = `gte(ld(0),${n4(A - h)})*lt(ld(0),${n4(B - h)})`
  if (q.ease === 'hump') return `if(${gate},${n4(q.peak - 1)}*(.5-.5*cos(2*PI*${u})),0)`
  const shape = q.ease === 'in' ? `pow(${u},2)` : q.ease === 'out' ? `(1-pow(1-${u},2))` : u
  return `if(${gate},${n4(q.z0 - 1)}+${n4(q.z1 - q.z0)}*${shape},0)`
}

/** Per-frame tables of the cut transitions: { n: frame index, z (multiplier-1), dx (px), blur 0..1 }. */
export function whipFrames(w, { fps, width }) {
  const c = Math.round(w.t * fps)
  // 30 fps: 1 outgoing + 2 incoming frames; 60 fps: 2 + 3
  const k = fps >= 50 ? 2 : 1
  const out = []
  const outCurve = k === 2 ? [0.35, 1] : [1]
  const inCurve = k === 2 ? [1, 0.45, 0.15] : [1, 0.3]
  if (w.style === 'whip') {
    // zoom margin per side (z/2 of W) always covers the shift
    const zOf = (q) => Number(Math.max(FX.whip.whipZoom * q, 2 * FX.whip.shift * q + 0.004).toFixed(3))
    outCurve.forEach((q, i) => out.push({ n: c - outCurve.length + i, z: zOf(q), dx: Number((-w.dir * FX.whip.shift * q * width).toFixed(1)), blur: q }))
    inCurve.forEach((q, i) => out.push({ n: c + i, z: zOf(q), dx: Number((w.dir * FX.whip.shift * q * width).toFixed(1)), blur: q }))
  } else {
    outCurve.forEach((q, i) => out.push({ n: c - outCurve.length + i, z: Number((FX.whip.zoom * q).toFixed(3)), dx: 0, blur: q }))
    inCurve.forEach((q, i) => out.push({ n: c + i, z: Number((FX.whip.zoom * 0.85 * q).toFixed(3)), dx: 0, blur: q }))
  }
  return out
}

/** Builds the 8 perspective corner expressions; returns { corners: {x0..y3}, windows: [[a,b]] }. */
export function cameraExpr(plan) {
  const { fps, width, height } = plan
  const T = `st(0,(in-1)/${fps})`
  const zTerms = plan.punches.map(punchTerm)
  const pTerms = plan.pushes.map((q) => pushTerm(q, fps))
  const wf = plan.whips.flatMap((w) => whipFrames(w, plan))
  const wz = wf.filter((f) => f.z).map((f) => `eq(in,${f.n + 1})*${n4(f.z)}`)
  const sf = plan.shakes.flatMap((s) => s.frames)
  const dxT = [...sf.map((f) => `eq(in,${f.n + 1})*${f.dx}`), ...wf.filter((f) => f.dx).map((f) => `eq(in,${f.n + 1})*${f.dx}`)]
  const dyT = sf.map((f) => `eq(in,${f.n + 1})*${f.dy}`)
  // zoom floor while shaking: the shifted picture must still cover the frame
  const floorT = sf.map((f) => `eq(in,${f.n + 1})*${n4((2 * (Math.max(Math.abs(f.dx) / width, Math.abs(f.dy) / height)) + 2 / Math.min(width, height)))}`)
  const sum = (xs) => (xs.length ? xs.join('+') : '0')
  const mv = plan.moves ?? []
  const mz = mv.map((m) => `${n4(m.amp)}*${moveEnv(m)}`)
  dxT.push(...mv.filter((m) => m.dx).map((m) => `${m.dx}*${moveEnv(m)}`))
  dyT.push(...mv.filter((m) => m.dy).map((m) => `${m.dy}*${moveEnv(m)}`))
  const Z = `(1+${sum(pTerms)})*(1+${sum(zTerms)})*(1+${sum(wz)})*(1+${sum(mz)})`
  const pre = `${T};st(1,max(${Z},1+${sum(floorT)}));st(2,${sum(dxT)});st(3,${sum(dyT)});`
  const L = `W/2-(W/2+ld(2))/ld(1)`, Rr = `W/2+(W/2-ld(2))/ld(1)`
  const Tp = `H/2-(H/2+ld(3))/ld(1)`, B = `H/2+(H/2-ld(3))/ld(1)`
  const corners = { x0: pre + L, y0: pre + Tp, x1: pre + Rr, y1: pre + Tp, x2: pre + L, y2: pre + B, x3: pre + Rr, y3: pre + B }
  const f = 1 / fps
  const windows = [
    ...plan.punches.map((p) => [p.t - f, p.t + p.rise + p.settle + f]),
    ...plan.pushes.map((q) => [Math.round(q.a * fps) / fps - f, Math.round(q.b * fps) / fps]),
    ...wf.map((x) => [x.n / fps - f / 2, x.n / fps + f / 2]),
    ...sf.map((x) => [x.n / fps - f / 2, x.n / fps + f / 2]),
    ...mv.map((m) => [m.t0 - f, moveEnd(m) + f]),
  ]
  return { corners, windows: mergeWindows(windows), whipFrames: wf }
}

export function mergeWindows(ws) {
  const s = ws.filter(([a, b]) => b > a).map(([a, b]) => [Math.max(0, a), b]).sort((x, y) => x[0] - y[0])
  const out = []
  for (const [a, b] of s) {
    const last = out[out.length - 1]
    if (last && a <= last[1] + 1e-6) last[1] = Math.max(last[1], b)
    else out.push([a, b])
  }
  return out
}
const enableOf = (ws) => (ws.length ? ws.map(([a, b]) => `between(t,${n4(a)},${n4(b)})`).join('+') : '0')

/** Flash alpha a(t) in eq's t, white dip before the change (T2) + flash frames after it. */
export function flashExpr(plan) {
  const { fps } = plan
  const f = 1 / fps
  const after = fps >= 50 ? FX.flash.after : [Math.max(FX.flash.after[0], 0.45)]
  const terms = []
  const windows = []
  for (const fl of plan.flashes) {
    const c = Math.round(fl.t * fps) / fps // the change lands on a frame
    const a0 = c - FX.flash.pre
    terms.push(`if(between(t,${n4(a0)},${n4(c - f / 2)}),clip((t-${n4(a0)})/${n4(FX.flash.ramp)},0,1),0)`)
    after.forEach((v, i) => terms.push(`if(between(t,${n4(c + i * f - f / 2)},${n4(c + i * f + f / 2)}),${v},0)`))
    windows.push([a0 - f / 2, c + after.length * f])
  }
  return { alpha: terms.join('+') || '0', windows: mergeWindows(windows) }
}

/** Glitch frames: [{ n, level: 0|1|2 }], level 0 = strongest. */
export function glitchFrames(g, { fps }) {
  const c = Math.round(g.t * fps)
  return fps >= 50
    ? [{ n: c - 1, level: 1 }, { n: c, level: 0 }, { n: c + 1, level: 2 }, { n: c + 2, level: 1 }]
    : [{ n: c - 1, level: 1 }, { n: c, level: 0 }, { n: c + 1, level: 2 }]
}

/**
 * geq expressions for an RGB split in YUV: R' = R(x+s, y+v), B' = B(x-s, y-v), G' = G.
 * dR = dY + 1.402 dCr, dB = dY + 1.772 dCb (BT.601), then Y' = Y + .299 dR + .114 dB,
 * Cb' = Cb + .564 (dB - dY'), Cr' = Cr + .713 (dR - dY'). X/SW is the luma coordinate on any plane;
 * `cs` is the chroma scale of the pixel format (0.5 for 4:2:0, 1 for 4:4:4), used on the luma plane
 * to read chroma at luma positions.
 */
export function rgbSplitGeq(s, v = 0, cs = 0.5) {
  const sg = (d) => (d ? (d > 0 ? '+' : '') + d : '')
  const L = (dx, dy) => `lum(X/SW${sg(dx)},Y/SH${sg(dy)})`
  const C = (p, dx, dy) => `${p}(X${dx > 0 ? '+' : '-'}${Math.abs(dx)}*SW,Y${dy >= 0 ? '+' : '-'}${Math.abs(dy)}*SH)`
  const dR = `(${L(s, v)}-${L(0, 0)}+1.402*(${C('cr', s, v)}-cr(X,Y)))`
  const dB = `(${L(-s, -v)}-${L(0, 0)}+1.772*(${C('cb', -s, -v)}-cb(X,Y)))`
  // luma plane: chroma read at (X*cs, Y*cs)
  const Cl = (p, dx, dy) => `${p}((X${sg(dx)})*${cs},(Y${sg(dy)})*${cs})`
  const dRl = `(lum(X${sg(s)},Y${sg(v)})-lum(X,Y)+1.402*(${Cl('cr', s, v)}-${Cl('cr', 0, 0)}))`
  const dBl = `(lum(X${sg(-s)},Y${sg(-v)})-lum(X,Y)+1.772*(${Cl('cb', -s, -v)}-${Cl('cb', 0, 0)}))`
  return {
    lum: `lum(X,Y)+.299*${dRl}+.114*${dBl}`,
    cb: `cb(X,Y)+.564*(.886*${dB}-.299*${dR})`,
    cr: `cr(X,Y)+.713*(.701*${dR}-.114*${dB})`,
  }
}

// ---------- filter strings ----------

function esc(p) {
  const s = p.replace(/\\/g, '/')
  if (s.includes("'")) throw new Error(`videofx: Pfad mit Apostroph nicht erlaubt: ${s}`)
  return s.replace(/:/g, '\\:')
}

/** option=value, or /option='file' when long. `files` collects what was written. */
function opt(name, value, ctx) {
  if (value.length <= FX.inlineMax) return `${name}='${value}'`
  mkdirSync(ctx.dir, { recursive: true })
  const file = path.join(ctx.dir, `${ctx.prefix}-${name}.txt`)
  writeFileSync(file, value)
  ctx.files.push(file)
  return `/${name}='${esc(file)}'`
}

/**
 * The public API.
 * planVideoFx({ duration, events, cuts, detectedCuts?, seed, width, height, fps, dir?, whipStyle? })
 *   detectedCuts: from verifyCuts(video, cuts, fps).detected; without it the cuts count as unverified
 *   -> { baseFilter(extraIndex) ([0:v] -> [base]), finalFilter(extraIndex) ([fin_in] -> [fin_out]),
 *        log, plan, files }
 * `dir`: where long expressions are written (default: os.tmpdir()/nls-videofx). Files are named by a
 * hash of the plan, so reruns reuse them; they are small (a few KB).
 */
export function planVideoFx(opts = {}) {
  const plan = planFx(opts)
  const { fps, width, height } = plan
  const hash = createHash('sha1').update(JSON.stringify(plan)).digest('hex').slice(0, 12)
  const ctx = { dir: opts.dir || path.join(os.tmpdir(), 'nls-videofx'), prefix: `fx-${hash}`, files: [] }

  // base: camera + cut blur
  const cam = cameraExpr(plan)
  const base = []
  if (cam.windows.length) {
    const c = cam.corners
    base.push(`perspective=${['x0', 'y0', 'x1', 'y1', 'x2', 'y2', 'x3', 'y3'].map((k) => opt(k, c[k], ctx)).join(':')}:interpolation=cubic:eval=frame:${opt('enable', enableOf(cam.windows), ctx)}`)
  }
  const strong = cam.whipFrames.filter((f) => f.blur >= 0.7)
  const soft = cam.whipFrames.filter((f) => f.blur > 0.2 && f.blur < 0.7)
  const fwin = (fs) => mergeWindows(fs.map((x) => [x.n / fps - 0.5 / fps, x.n / fps + 0.5 / fps]))
  const blurFilter = (q) =>
    plan.style === 'whip'
      ? `dblur=angle=0:radius=${Math.max(2, Math.round(FX.whip.blur * width * q))}`
      : `gblur=sigma=${Math.max(1, Math.round(0.006 * Math.min(width, height) * q))}:steps=2`
  if (strong.length) base.push(`${blurFilter(1)}:${opt('enable', enableOf(fwin(strong)), { ...ctx, prefix: ctx.prefix + '-b1' })}`)
  if (soft.length) base.push(`${blurFilter(0.45)}:${opt('enable', enableOf(fwin(soft)), { ...ctx, prefix: ctx.prefix + '-b2' })}`)

  // final: white dip/flash, RGB split
  const fin = []
  const fl = flashExpr(plan)
  if (fl.windows.length) {
    const a = `st(0,${fl.alpha})`
    const w = n4(FX.flash.white - 0.5)
    fin.push(`eq=${opt('contrast', `${a};1-ld(0)`, { ...ctx, prefix: ctx.prefix + '-f' })}:${opt('brightness', `${a};${w}*ld(0)`, { ...ctx, prefix: ctx.prefix + '-f' })}:${opt('saturation', `${a};1-ld(0)`, { ...ctx, prefix: ctx.prefix + '-f' })}:eval=frame:${opt('enable', enableOf(fl.windows), { ...ctx, prefix: ctx.prefix + '-f' })}`)
  }
  // RGB split: red sampled from +s, blue from -s, green stays. Done in YUV with geq (the RGB maths
  // per pixel, verified identical to rgbashift), gated to the 3-4 glitch frames: no colour round trip
  // and no cost on any other frame (rgbashift needs planar RGB: +2.7 ms on every frame).
  const gf = plan.glitches.flatMap((g) => glitchFrames(g, plan))
  const s0 = Math.max(2, Math.round(FX.glitch.shift * width))
  const levels = [
    { s: s0, v: 0 },
    { s: -Math.round(s0 * 0.6), v: Math.max(1, Math.round(s0 * 0.15)) },
    { s: Math.round(s0 * 0.3), v: 0 },
  ]
  levels.forEach((L, i) => {
    const fs = gf.filter((g) => g.level === i)
    if (!fs.length) return
    const g = rgbSplitGeq(L.s, L.v)
    const c = { ...ctx, prefix: ctx.prefix + '-g' + i }
    fin.push(`geq=${opt('lum', g.lum, c)}:${opt('cb', g.cb, c)}:${opt('cr', g.cr, c)}:${opt('enable', enableOf(fwin(fs)), c)}`)
  })
  if (gf.length) fin.splice(fin.length - levels.filter((_, i) => gf.some((g) => g.level === i)).length, 0, 'format=yuv420p')

  const baseChain = base.length ? base.join(',') : 'null'
  const finChain = fin.length ? fin.join(',') : 'null'
  const ci = plan.cuts
  const log = [
    ci.verified
      ? `  Video-FX: Schnitte: ${ci.passed} übergeben, ${ci.kept} am Bildwechsel bestätigt${ci.snapped ? ` (${ci.snapped} verschoben)` : ''}, ${ci.dropped.length} verworfen`
      : ci.passed
        ? `  Video-FX: ${ci.passed} Schnitte ungeprüft: Push/Pull läuft an ihnen weich auf 1.0 aus, keine Whips`
        : '',
    `  Video-FX: ${plan.punches.length} Punch-in(s), ${plan.pushes.length} Push/Pull, ${plan.shakes.length} Shake(s), ${plan.flashes.length} Weiß-Blitz(e), ${plan.glitches.length} Glitch(es), ${plan.whips.length} ${plan.style === 'whip' ? 'Whip' : 'Zoom-Through'}(s)`,
    ctx.files.length ? `  Video-FX: ${ctx.files.length} Ausdrucksdatei(en) in ${ctx.dir}` : '',
  ].filter(Boolean).join('\n')
  return {
    baseFilter: () => `[0:v]${baseChain}[base]`,
    finalFilter: () => `[fin_in]${finChain}[fin_out]`,
    log,
    plan,
    files: ctx.files,
  }
}
