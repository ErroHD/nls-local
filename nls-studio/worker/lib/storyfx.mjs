// Storytelling extras from Workflow 2, shared by the Erik (portrait) and Studio (landscape) paths:
//   1. direct()      Claude director (one Opus call per video) -> scenes, caption keys, font set; null = rules
//   2. directedSfx() sounds for the directed scenes (the director plans pictures, not sounds)
//   3. ruleGlass()   rule-based liquid-glass plates when there is no director
//   4. storyFilters() video FX (push / punch / shake / whip / glitch / flash) + the frosted glass under the
//      plates, chained into one baseFilter for renderMotion
import { applySoundKit } from './soundkit.mjs'
import { getAnthropicKey } from './secrets.mjs'
import { directVideo, directorMode, directorScenes } from './director.mjs'
import { GLASS_TYPES, glassHide, glassPrepare, glassSfx, planGlass } from './glass.mjs'
import { detectCuts, planVideoFx, verifyCuts } from './videofx.mjs'
import { probeVideo } from './motion.mjs'
import { DELTA, ERIK_SOUNDS, gainFor } from './sfx-levels.mjs'
import { cutFxOptions } from './variety.mjs'
import { pickWeighted } from './styledna.mjs'
import { ZOOM_RULE } from './zoom.mjs'

const r3 = (x) => Math.round(x * 1000) / 1000
const THUMP = `${ERIK_SOUNDS}/cut_hit_punch.wav`
const WHOOSH = `${ERIK_SOUNDS}/whoosh_fast_crisp.wav`
const SWIPE = `${ERIK_SOUNDS}/swipe_flick.wav`
const SWISH = 'Shutter X Woosh.MP3'

/**
 * Claude plans the video when an Anthropic key is stored (Settings) or ANTHROPIC_API_KEY is set.
 * @returns { d (directorScenes output), costEur } or null (no key, API error, refusal: rules take over)
 */
export async function direct({ db, words, sentences, duration, orientation, seed, history = {}, busy = [], log = () => {} }) {
  try {
    const apiKey = await getAnthropicKey(db, { log })
    if (!apiKey) {
      log('  Regie: kein Anthropic-Key, Regel-Planung')
      return null
    }
    // Settings -> "Claude-Modell" (default Haiku: cheap enough for hundreds of videos a day)
    const mode = directorMode(await db?.getSetting?.('director_model').catch(() => '') ?? '')
    log(`  Regie: ${mode.model}, Aufwand ${mode.effort}${mode.batch ? ', Sammelauftrag' : ''}`)
    const res = await directVideo({ apiKey, ...mode, words, sentences, duration, orientation, seed, history: { fontSets: history.fontSets ?? [] }, log: (m) => log('  ' + m) })
    if (!res) return null
    const d = directorScenes(res.plan, words, { orientation, duration, sentences, busy })
    if (d.rejected?.length) log(`  Regie: ${d.rejected.length} Effekt(e) verworfen (${d.rejected.slice(0, 4).map((r) => `${r.type}: ${r.reason}`).join('; ')})`)
    log(`  Regie: ${d.scenes.length} Effekte, Schrift ${d.fontSet}, Kosten ${res.costEur.toFixed(3)} EUR`)
    return { d, costEur: res.costEur }
  } catch (e) {
    log(`  Regie übersprungen: ${e.message}`)
    return null
  }
}

/** Sounds for directed scenes, same files and levels as the rule planners (SPEC §4); glass via glassSfx. */
export function directedSfx(scenes, taken = []) {
  const out = []
  for (const s of scenes) {
    const at = (t, file, delta, maxDur) => out.push({ t: r3(Math.max(0, t)), file, gainDb: gainFor(file, delta), maxDur })
    switch (s.type) {
      case 'giantWord':
      case 'giantCard':
        at(s.start + 0.03, THUMP, DELTA.hit, 0.35)
        break
      case 'scrambleWord':
        at((s.t ?? s.start) + 0.55, THUMP, DELTA.hit, 0.35)
        break
      case 'colorCard':
      case 'chapterCard':
      case 'iconTile':
        at(s.start - 0.081, WHOOSH, DELTA.whoosh, 0.3)
        break
      case 'splitHuge':
      case 'strikeList':
        at(s.start - 0.08, SWISH, DELTA.click, 0.2)
        break
      case 'framedSerif':
        at((s.wordAt ?? s.start) - 0.18, SWIPE, DELTA.swish, 0.3)
        break
      case 'flashBurst':
        at(s.start - 0.02, WHOOSH, DELTA.whoosh, 0.3)
        break
    }
  }
  return [...out, ...glassSfx(scenes.filter((s) => GLASS_TYPES.has(s.type)), { taken: [...taken, ...out.map((f) => f.t)] })]
}

/** Glass plates by rule (no director): about one per 10 s, never on other graphics. */
export function ruleGlass({ sentences, words, duration, orientation, seed, busy, every = 15 }) {
  const scenes = planGlass({ sentences, words, duration, orientation, seed, busy })
  // fallback: his money sentences already carry Erik's balance cards, so planGlass often finds no free
  // slot; then a glass pill carries the sentence's key phrase (2-3 spoken words) about every 15 s
  const taken = [...busy, ...scenes.map((x) => [x.start, x.end])]
  const free = (a, b) => a > 1.5 && b < duration - 2.8 && !taken.some(([x, y]) => a < y + 0.35 && b > x - 0.35)
  const all = (words || []).map((w) => ({ start: +w.start, end: +w.end, text: String(w.text) }))
  const bare = (w) => w.replace(/[„“"«»]/g, '').replace(/^[^\p{L}\p{N}%€]+|[^\p{L}\p{N}%€]+$/gu, '')
  let last = -100
  for (const x of scenes) last = Math.max(last, x.start)
  for (const sen of sentences || []) {
    if (sen.start - last < every) continue
    const ws = all.filter((w) => w.start >= sen.start - 0.05 && w.start < sen.end - 0.01 && bare(w.text))
    const k = ws.findIndex((w, i) => i > 0 && /^\p{Lu}\p{Ll}{4,}$/u.test(bare(w.text)))
    if (k < 0) continue
    const prev = ws[k - 1] && bare(ws[k - 1].text)
    const run = prev && prev.length >= 4 && !/^(eine[mnrs]?|dein\w*|mein\w*|sein\w*|ihr\w*|unser\w*|diese\w*|jede\w*)$/i.test(prev) ? ws.slice(k - 1, k + 1) : [ws[k]]
    const start = run[0].start - 0.05
    const end = start + Math.min(2.6, Math.max(1.6, run.at(-1).end - start + 1.2))
    if (!free(start, end)) continue
    const pill = { type: 'glassPill', start: r3(start), end: r3(end), text: run.map((w) => bare(w.text)).join(' ') }
    scenes.push(pill)
    taken.push([pill.start, pill.end])
    last = pill.start
  }
  scenes.sort((a, b) => a.start - b.start)
  return { scenes, hide: glassHide(scenes), sfx: glassSfx(scenes) }
}

const FULL = new Set(['colorCard', 'chapterCard', 'scrambleWord', 'splitHuge', 'strikeList', 'giantCard', 'iconTile'])

/** Events for the video FX planner, read off the overlay scenes. */
export function fxEvents(scenes) {
  const ev = []
  for (const s of scenes) {
    if (FULL.has(s.type)) ev.push({ t: s.start, kind: 'card', end: s.end })
    else if (s.type === 'giantWord') ev.push({ t: s.start, kind: 'giant' })
    else if (s.type === 'flashBurst') ev.push({ t: s.start, kind: 'section' })
    else if (s.type === 'framedSerif' || GLASS_TYPES.has(s.type)) ev.push({ t: s.start, kind: 'hit', shake: false })
  }
  return ev.sort((a, b) => a.t - b.t)
}

/**
 * Video FX + frosted glass for renderMotion. Call right before it (glassPrepare measures the footage under
 * every plate and writes scene.tone). Returns { baseFilter, finalFilter, extraInputs }.
 */
export async function storyFilters({ scenes, video, cuts = [], seed = 1, sfx = null, fxScale = 1, cutFx = null, soundKit = null, moves = null, budget = ZOOM_RULE, log = () => {} }) {
  const info = await probeVideo(video)
  // only cuts that really are picture changes get the K2 push from the cut and whips
  // no known cut list (Studio storytelling): the detected picture changes are the cuts
  if (!cuts.length) cuts = ((await detectCuts(video).catch(() => [])) || []).map((c) => (typeof c === 'number' ? c : c.t)).filter(Number.isFinite)
  // a combo given by name only (Just cut has no cut list): its events land on the detected cuts
  if (cutFx?.name && !cutFx.events?.length) cutFx = { ...cutFxOptions(cutFx.name, cuts), name: cutFx.name }
  const v = await verifyCuts(video, cuts, info.fps).catch(() => null)
  if (v?.log) log(v.log)
  const fx = planVideoFx({ ...(moves ? { moves } : {}), duration: info.duration, width: info.width, height: info.height, fps: info.fps, seed, cuts, detectedCuts: v?.detected, events: [...fxEvents(scenes), ...(cutFx?.events ?? [])], calm: !cutFx?.glitch, pushScale: moves?.length ? 0 : cutFx?.pushScale ?? fxScale, ...(cutFx?.whipStyle ? { whipStyle: cutFx.whipStyle } : {}), budget })
  if (fx.log) log(fx.log)
  // a whip is a visible camera move: it gets one whoosh (and nothing else of ours within 1 s of it)
  // white flashes get a soft shutter, glitches a dry click (both rare by plan); punches stay silent
  const extra = [
    ...(fx.plan?.flashes ?? []).filter((f) => f.t > 1).map((f) => ({ t: r3(Math.max(0, f.t - 0.05)), file: `${ERIK_SOUNDS}/shutter_quick.wav`, gainDb: gainFor('shutter_quick.wav', DELTA.click + 2), maxDur: 0.4 })),
    ...(fx.plan?.glitches ?? []).map((g) => ({ t: r3(g.t), file: `${ERIK_SOUNDS}/click_snap.wav`, gainDb: gainFor('click_snap.wav', DELTA.click + 2), maxDur: 0.3 })),
  ]
  // the whips and flashes added here are played by the video's sound kit too
  const out = sfx ? { sfx: applySoundKit(withWhips([...sfx.filter((f) => !extra.some((e) => Math.abs(e.t - f.t) < 0.5)), ...extra], fx.plan?.whips ?? []), soundKit) } : {}
  const hasGlass = scenes.some((s) => GLASS_TYPES.has(s.type))
  // the camera of this pass for the gate's zoom check (lib/zoom.mjs)
  out.zoomPlan = { pushes: fx.plan?.pushes ?? [], punches: (fx.plan?.punches ?? []).map((p) => ({ a: p.t, b: p.t + p.rise + p.settle, amp: p.amp, kind: 'punch' })), whips: (fx.plan?.whips ?? []).length }
  if (!hasGlass) return { baseFilter: fx.baseFilter, finalFilter: fx.finalFilter, extraInputs: [], ...out }
  const glass = await glassPrepare(scenes, { video, from: 'vfx', to: 'base' })
  const baseFilter = (k) => {
    const v = fx.baseFilter(k)
    if (!v.endsWith('[base]')) throw new Error('videofx baseFilter endet nicht auf [base]')
    return `${v.slice(0, -'[base]'.length)}[vfx];${glass.baseFilter(k)}`
  }
  return { baseFilter, finalFilter: fx.finalFilter, extraInputs: glass.extraInputs, ...out }
}

function withWhips(sfx, whips) {
  const ws = whips.map((w) => w.t).filter(Number.isFinite)
  const keep = sfx.filter((f) => !ws.some((t) => Math.abs(f.t - t) < 1))
  const add = ws.map((t) => ({ t: r3(Math.max(0, t - 0.12)), file: WHOOSH, gainDb: gainFor(WHOOSH, DELTA.whoosh + 3), maxDur: 0.35 }))
  return [...keep, ...add].sort((a, b) => a.t - b.t)
}

const FULL_CAP = new Set(['colorCard', 'chapterCard', 'scrambleWord', 'splitHuge', 'strikeList', 'giantCard', 'iconTile', 'endCard', 'bigTitle', 'balanceCard', 'slotNumber', 'checklist', 'commentCard', 'splitLabels', 'count', 'blueType'])
/** Windows where captions pause: only graphics that show the spoken words themselves (full cards). */
export function captionSkip(scenes) {
  return scenes.filter((s) => FULL_CAP.has(s.type)).map((s) => [s.start, s.end])
}

/**
 * Sounds only where something visibly happens (user 2026-11-08: "Sounds mitten im Video, die keinen Sinn
 * machen", "viel zu AI"): a sound survives only within -0.3 / +0.4 s of a graphic's entrance, an insert or
 * a cut it belongs to; never two within `gap` s (the earlier one wins); everything 3 dB under the old level.
 */
export function visibleSfx(sfx, anchors, { gap = 0.7, trim = -3 } = {}) {
  const near = (t) => anchors.some((a) => t >= a - 0.3 && t <= a + 0.4)
  const out = []
  for (const f of [...sfx].sort((a, b) => a.t - b.t)) {
    if (!near(f.t)) continue
    if (out.length && f.t - out.at(-1).t < gap) continue
    out.push({ ...f, gainDb: Math.round(((f.gainDb ?? 0) + trim) * 10) / 10 })
  }
  return out
}

/**
 * Giant words sit above the caption line (user 2026-11-08: "VIDEO" lay over "Video weitergescrollt"): upper
 * third, a bit smaller, and without their own follow-up words (the captions carry those).
 */
export function placeGiants(scenes, orientation) {
  for (const s of scenes) {
    if (s.type !== 'giantWord') continue
    s.y = orientation === 'portrait' ? 0.27 : 0.25
    s.size = orientation === 'portrait' ? 0.17 : 0.22
    delete s.words
    delete s.lines
  }
  return scenes
}

// Taken out of storytelling (user 2026-11-08): the rounded frame boxes, the Apple glass plates, the giant
// words ("UNTERSCHIED") and the letterbox intro. The director may still name them; they are dropped here.
export const STORY_OFF = new Set(['frameWindow', 'letterbox', 'giantWord', 'glassCard', 'glassPill', 'glassNotification', 'glassList', 'glassStat'])
export const storyAllowed = (scenes) => scenes.filter((s) => !STORY_OFF.has(s.type))

const SWELL = `${ERIK_SOUNDS}/pro_whoosh_big_swell.wav`
const TAP = `${ERIK_SOUNDS}/pro_tap_finger.wav`
/**
 * Sounds when caption text flies in (user 2026-11-08, after the Artlist reference: every text entrance gets a
 * soft sound, low whoosh for a new block, a short tap for a word, quiet under the voice). Only keyed captions
 * (the big word that flies in), a new sentence gets the swell, other keys a tap; at least `gap` s apart and
 * never within 0.6 s of another sound.
 */
export function textFlySfx(caps, sentences, taken = [], { gap = 4, palette = null } = {}) {
  const starts = (sentences || []).map((s) => Number(s.start))
  const out = []
  let last = -10
  for (const c of [...caps].sort((a, b) => a.start - b.start)) {
    if (!Number.isInteger(c.key) || !c.words?.[c.key]) continue
    const kt = Number(c.words[c.key][1])
    const fresh = starts.some((t) => Math.abs(t - Number(c.words[0][1])) < 0.15)
    const t = r3(Math.max(0, kt - (fresh ? 0.14 : 0.02)))
    if (t - last < gap || [...taken, ...out.map((f) => f.t)].some((x) => Math.abs(x - t) < 0.6)) continue
    // user 2026-11-08: the tap on nearly every caption and the cut-off swell sounded buggy; now one short
    // sound, played whole, when a new sentence flies in
    if (!fresh) continue
    const file = `${ERIK_SOUNDS}/${palette ? palette[1] : 'pro_tap_finger.wav'}`
    out.push({ t, file, gainDb: gainFor(file, 15), maxDur: 1 })
    last = t
  }
  return out
}

/**
 * Every storytelling video gets its own profile (user 2026-11-08: "jedes Video soll unterschiedlich sein:
 * Untertitel, Sounds, Schnittstil, Animationen, Motion Graphics"). Four axes, picked by the seed, never the
 * same combination as one of the last two videos.
 *   cut      shot length range in seconds
 *   fx       camera movement on the footage: 0 still, 1 gentle (K2 push / pull), 1.6 dynamic
 *   sound    the fly-in palette: [block entrance, word entrance]
 *   family   which motion graphics this video uses besides Erik's inserts
 */
export const PROFILE_AXES = {
  // Erik 1:1 (user 2026-11-08, "kopiere das von Erik 1:1"; his docs/STIL.md): a cut every 2-3 s, few strong
  // inserts of his own and nothing else, small changes from video to video, never everything at once
  cut: { ruhig: [2.4, 3.0], mittel: [2.2, 2.8], schnell: [2.0, 2.6] },
  fx: { still: 0, sanft: 1 },
  sound: {
    weich: ['pro_tap_finger.wav', 'pro_tap_finger.wav'],
    knackig: ['click_snap.wav', 'click_snap.wav'],
    tief: ['pro_pop_in_round.wav', 'pro_pop_in_round.wav'],
  },
  family: {
    erik: [], // only his inserts (BalanceCard, SlotNumber, BigTitle, Checklist, Chips, Stamp, ...); no extra cards
  },
}
export function pickProfile(seed, recent = []) {
  const keys = (o) => Object.keys(o)
  const r = rngOf(Number(seed) || 1)
  // the install's style DNA leans each axis (lib/styledna.mjs); without one the plain seeded pick
  const pick = (o) => pickWeighted(keys(o), r, `profile:${Object.keys(PROFILE_AXES).find((k) => PROFILE_AXES[k] === o)}`)
  let p
  // every video edited differently from the one before (user 2026-11-11: "jedes Video soll unterschiedlich
  // sein ... Editing Style"): another cut pace, camera and sound than last time, in Erik's ranges
  const [lcut, lfx, lsound] = String(recent.at(-1) ?? '').split('/')
  for (let i = 0; i < 40; i++) {
    p = { cut: pick(PROFILE_AXES.cut), fx: pick(PROFILE_AXES.fx), sound: pick(PROFILE_AXES.sound), family: pick(PROFILE_AXES.family) }
    if (!recent.slice(-2).includes(profileName(p)) && p.cut !== lcut && p.fx !== lfx && p.sound !== lsound) break
  }
  return p
}
export const profileName = (p) => `${p.cut}/${p.fx}/${p.sound}/${p.family}`
function rngOf(seed) {
  let s = seed >>> 0 || 1
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
}

/**
 * Clean, not crowded (user 2026-11-08: "nicht zu viele Motion Graphics, es soll clean sein"): graphics of
 * the chosen family only, and at least `gap` seconds between any two graphics (Erik's inserts first).
 */
export function thinGraphics(scenes, { family = null, busy = [], gap = 6, busyGap = 4, head = 5, seed = 0 } = {}) {
  const r = rngOf((Number(seed) || 1) ^ 0x5eed)
  const allowed = family ? new Set(PROFILE_AXES.family[family]) : null
  const caps = scenes.filter((s) => s.caption)
  // the white single-frame flash is tiny: it never blocks a graphic, it only keeps 1 s to the next one
  const flash = (s) => s.type === 'flashBurst'
  const cand = scenes.filter((s) => !s.caption && (!allowed || allowed.has(s.type)) && s.start >= head)
  const kept = []
  const blocks = (s) =>
    busy.some(([a, b]) => s.start < b + busyGap && s.end > a - busyGap) ||
    kept.some((k) => (flash(s) || flash(k) ? s.start < k.end + 1 && s.end > k.start - 1 : s.start < k.end + gap && s.end > k.start - gap))
  for (const s of [...cand.filter((x) => !flash(x)), ...cand.filter(flash)].sort((a, b) => (flash(a) - flash(b)) || a.start - b.start)) {
    // variation: about a quarter of the candidate moments are left out, a different quarter per video
    if (r() < 0.25) continue
    if (blocks(s)) continue
    // card colours swap per video
    if (s.type === 'colorCard' && (s.variant === 'blue' || s.variant === 'light') && r() < 0.5) s.variant = s.variant === 'blue' ? 'light' : 'blue'
    kept.push(s)
  }
  return [...kept, ...caps].sort((a, b) => a.start - b.start)
}
