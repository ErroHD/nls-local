// Caption extras the user asked for after the first landscape Just Cut (2026-11-07):
// "ein bisschen mehr Flackern" and "wenn der Text reinfliegt ... Soundeffekte".
// Works on the caption scenes from planCaptions (cinema.mjs) without changing them otherwise.

import { DELTA, gainFor } from './sfx-levels.mjs'
import { TIKTOK_DIR } from './paths.mjs'

const ERIK_SOUNDS = process.env.ERIK_ROOT ? `${process.env.ERIK_ROOT}/sounds` : `${TIKTOK_DIR}/erik-editor/sounds`
// short, light, measured as "GOOD short+light" in specs/SFX-LIBRARY.md
const FLY = [`${ERIK_SOUNDS}/whoosh_fast_tight.wav`, 'Shutter X Woosh.MP3']

const r3 = (x) => Math.round(x * 1000) / 1000
const keyTime = (c) => Math.max(c.start, c.words[c.key][1] - 0.1)
const keyText = (c) => String(c.words[c.key][0] || '').replace(/[^\p{L}\p{N}]/gu, '')

const FONT_SETS = ['A', 'B', 'C', 'D', 'E'] // scenes/fontsets.js

/** One font set per video, never one of the last two used for this person. */
export function pickFontSet(seed, recent = []) {
  const fresh = FONT_SETS.filter((f) => !recent.slice(-2).includes(f))
  const list = fresh.length ? fresh : FONT_SETS
  return list[Math.abs(Number(seed) || 0) % list.length]
}

/** Emphasis strobe (on/off 33 ms twice, K1) on a strong key word about every `every` seconds. */
export function enhanceCaptions(captions, { every = 6, fontSet = null, blockEvery = 15 } = {}) {
  let last = -10
  for (const c of captions) {
    if (c.strobe) last = c.start
  }
  last = -10
  let keyed = 0
  let lastBlock = -100
  return captions
    .map((c) => {
      // white block-out exits: about one per 15 s (K1 0.53 per 10 s at most, SPEC §5.1)
      if (!c.blockOut) return c
      if (c.start - lastBlock < blockEvery) return { ...c, blockOut: undefined }
      lastBlock = c.start
      return c
    })
    .map((c) => {
    if (!Number.isInteger(c.key)) return c
    // font set on every keyed caption; the accent face on every 3rd key word (script set: every 5th)
    const f = fontSet ? { fontSet, accent: keyed++ % (fontSet === 'E' ? 5 : 3) === 2 || undefined } : {}
    if (c.strobe) {
      last = c.start
      return { ...c, ...f }
    }
    if (keyText(c).length >= 5 && c.start - last >= every) {
      last = c.start
      return { ...c, ...f, strobe: true }
    }
    return { ...c, ...f }
  })
}

/**
 * A short light whoosh when a key word flies in (T1: the click lands with the word). Not on every
 * phrase: at least `gap` seconds apart, never within 300 ms of another sound, quiet under the voice.
 * Strobed words already get their swish from captionSfx, so they are skipped here.
 */
export function flyInSfx(captions, taken = [], { gap = 4, delta = DELTA.flyin } = {}) {
  const used = [...taken]
  const out = []
  let last = -10
  let k = 0
  for (const c of captions) {
    if (!Number.isInteger(c.key) || c.strobe) continue
    const t = r3(Math.max(0, keyTime(c) - 0.03))
    if (t - last < gap) continue
    if (used.some((u) => Math.abs(u - t) < 0.3)) continue
    const file = FLY[k++ % FLY.length]
    out.push({ t, file, gainDb: gainFor(file, delta), maxDur: 0.25 })
    used.push(t)
    last = t
  }
  return out
}

// Caption looks for storytelling (user 2026-11-08: "mach immer unterschiedliche Untertitel"): one look per
// video, never one of the last three again. Key colours are bright enough on dark footage and carry the
// caption shadow on bright footage.
// Caption systems (user 2026-11-10: "jedes Video wirklich unterschiedliche Untertitel ... von den
// Animationen und vom Aufbau her", and never a switch inside one video). Every video gets ONE look for all
// its captions; the look differs from the last ones, and its system (layout + animation) from the video
// before:
//   slide    the 08.11 Erik look: small line, big key word, small line; words slide in
//   snap     same layout; words snap in place, the key word strobes in (every other phrase)
//   karaoke  one line of words; the one being said lights up, the others stay dimmed
//   line     the reference look (SnapTik 7704012715009805601): one line, hard black edge, words appear in place
// On a bright picture the small words turn black and the key word gets a black edge (worker: markLight).
const LIME = '#BEF843'
const YELLOW = '#FFD43B'
const CYAN = '#4FD8FF'
const PINK = '#FF5CA8'
const ORANGE = '#FF9A1F'
const RED = '#FF4A3D'
const PURPLE = '#B98CFF'
const FLAT = { flat: true, contrast: true, align: 'center', x: 0.5, full: true, track: 0, gap: 0.26 } // full: whole frame, not the K band
// faces: Inter (default, tight), Montserrat ExtraBold Italic, Anton (narrow caps), Unbounded (wide), Fredoka (round)
const MONT = { font: 'montI', weight: 800, track: 0 }
const ANTON = { font: 'anton', weight: 400, track: 0.01, upper: true }
const UNB = { font: 'unbounded', weight: 800, track: -0.01 }
const ROUND = { font: 'fredoka', weight: 700, track: 0 }
export const CAP_LOOKS = [
  // slide: the 08.11 Erik look
  { name: 'gelb', system: 'slide', keyInk: YELLOW, upper: false, motion: 'slide', y: 0.5 },
  { name: 'caps-gelb', system: 'slide', keyInk: YELLOW, upper: true, motion: 'slide', y: 0.5 },
  { name: 'gelbgruen', system: 'slide', keyInk: LIME, upper: false, motion: 'slide', y: 0.5 },
  { name: 'slide-cyan-anton', system: 'slide', keyInk: CYAN, motion: 'slide', y: 0.5, ...ANTON },
  { name: 'slide-pink-mont', system: 'slide', keyInk: PINK, upper: false, motion: 'slide', y: 0.52, ...MONT },
  { name: 'slide-orange-wide', system: 'slide', keyInk: ORANGE, upper: true, motion: 'slide', y: 0.5, ...UNB, keySize: 0.12 },
  // snap
  { name: 'snap-gelb', system: 'snap', keyInk: YELLOW, upper: true, motion: 'cut', y: 0.52 },
  { name: 'snap-gelbgruen', system: 'snap', keyInk: LIME, upper: false, motion: 'cut', y: 0.5 },
  { name: 'snap-rot-anton', system: 'snap', keyInk: RED, motion: 'cut', y: 0.5, ...ANTON },
  { name: 'snap-cyan-rund', system: 'snap', keyInk: CYAN, upper: false, motion: 'cut', y: 0.5, ...ROUND },
  // karaoke
  { name: 'karaoke-gelb', system: 'karaoke', keyInk: YELLOW, upper: true, motion: 'cut', y: 0.56, karaoke: true, size: 0.11, dim: 0.55 },
  { name: 'karaoke-gelbgruen', system: 'karaoke', keyInk: LIME, upper: false, motion: 'cut', y: 0.56, karaoke: true, size: 0.115, dim: 0.55 },
  { name: 'karaoke-pink-mont', system: 'karaoke', keyInk: PINK, upper: false, motion: 'cut', y: 0.56, karaoke: true, size: 0.11, dim: 0.55, ...MONT },
  { name: 'karaoke-orange-anton', system: 'karaoke', keyInk: ORANGE, motion: 'cut', y: 0.56, karaoke: true, size: 0.13, dim: 0.55, ...ANTON },
  // line: the reference look
  { name: 'kontrast-lime', system: 'line', keyInk: LIME, upper: false, motion: 'cut', y: 0.66, ...FLAT, ...MONT },
  { name: 'kontrast-caps-gelb', system: 'line', keyInk: YELLOW, upper: true, motion: 'cut', y: 0.62, weight: 900, ...FLAT, flatSize: 0.033 },
  { name: 'line-cyan-wide', system: 'line', keyInk: CYAN, upper: true, motion: 'cut', y: 0.62, ...FLAT, ...UNB, flatSize: 0.028 },
  { name: 'line-lila-rund', system: 'line', keyInk: PURPLE, upper: false, motion: 'cut', y: 0.66, ...FLAT, ...ROUND, flatSize: 0.038 },
]
export const CONTRAST_LOOKS = CAP_LOOKS.filter((l) => l.system === 'line')
const lookOf = (name) => CAP_LOOKS.find((l) => l.name === name)
const faceOf = (l) => l?.font ?? 'inter'
/**
 * The look for the next video: never one of the last five, never the system of the video before, and as far
 * as the looks allow never the key colour or the face of the last two (user 2026-11-10: "es muss schon so
 * unterschiedlich sein alles"). The rules relax one by one when nothing is left.
 */
export function pickCapLook(seed, recent = []) {
  const last = recent.map(lookOf).filter(Boolean)
  const sys = last.at(-1)?.system
  const inks = new Set(last.slice(-2).map((l) => l.keyInk))
  const faces = new Set(last.slice(-2).map(faceOf))
  const names = new Set(recent.slice(-5))
  const tiers = [
    (l) => !names.has(l.name) && l.system !== sys && !inks.has(l.keyInk) && !faces.has(faceOf(l)),
    (l) => !names.has(l.name) && l.system !== sys && !inks.has(l.keyInk),
    (l) => !names.has(l.name) && l.system !== sys,
    (l) => l.system !== sys,
    () => true,
  ]
  for (const ok of tiers) {
    const pool = CAP_LOOKS.filter(ok)
    if (pool.length) return pool[Math.abs(Number(seed) || 0) % pool.length]
  }
  return CAP_LOOKS[0]
}
// The storytelling videos use Erik's slide captions only (user 2026-11-10, after the 200-500 generator:
// "die alten waren viel besser", pointing at Serie-1 Slide Cyan and Serie-3 Slide Gelb): yellow, yellow
// capitals, cyan Anton. 2026-11-11 the user picked Serie-neu-2 (yellow capitals) and Serie-neu-3 (yellow):
// "in diese Richtung ... aber jedes Video soll unterschiedlich sein". So every video keeps Erik's K1 slide
// layout (small line, big yellow key word, small line) and changes within it: the face, capitals or not, the
// colour of the key word and whether words slide in (Erik) or cut in: 5 face / case pairs x 6 colours x 2 entrances = 60.
// (Unbounded is out: its small lines came out as big as the key word, the K1 hierarchy was gone)
const STORY_FACES = { inter: {}, montI: MONT, anton: ANTON }
// key-word colours (user 2026-11-11: "benutz unterschiedliche Farben von den Untertiteln"): the yellows plus the
// colours of the Serie videos, every one bright on dark footage, none neon
const STORY_YELLOWS = { gelb: YELLOW, hell: '#FFE266', cyan: CYAN, gruen: '#4ADE80', orange: '#FF9A3C', rot: '#FF5A5F' }
export const STORY_VARIANTS = []
for (const [face, F] of Object.entries(STORY_FACES))
  for (const caps of face === 'anton' ? [true] : [false, true])
    for (const [shade, ink] of Object.entries(STORY_YELLOWS))
      for (const motion of ['slide', 'cut'])
        STORY_VARIANTS.push({ name: `k1-${face}-${caps ? 'caps' : 'normal'}-${shade}-${motion}`, system: 'slide', keyInk: ink, motion, y: 0.5, ...F, upper: caps, face, shade })
export const STORY_LOOKS = STORY_VARIANTS.map((l) => l.name)
/** The next video's caption variant: another face and another yellow than the last video, best also another case and entrance. */
export function pickStoryLook(seed, recent = []) {
  const last = STORY_VARIANTS.find((l) => l.name === recent.at(-1))
  const names = new Set(recent)
  // the colour of the last two videos never comes back right away
  const shades2 = recent.slice(-2).map((n) => STORY_VARIANTS.find((l) => l.name === n)?.shade).filter(Boolean)
  const tiers = [
    (l) => !names.has(l.name) && !shades2.includes(l.shade) && (!last || (l.face !== last.face && l.motion !== last.motion && l.upper !== last.upper)),
    (l) => !names.has(l.name) && !shades2.includes(l.shade) && (!last || (l.face !== last.face && l.motion !== last.motion)),
    (l) => !names.has(l.name) && (!last || (l.face !== last.face && l.shade !== last.shade && l.motion !== last.motion)),
    (l) => !names.has(l.name) && (!last || (l.face !== last.face && l.shade !== last.shade)),
    (l) => !last || l.name !== last.name,
  ]
  for (const ok of tiers) {
    const pool = STORY_VARIANTS.filter(ok)
    if (pool.length) return pool[Math.abs(Number(seed) || 0) % pool.length]
  }
  return STORY_VARIANTS[0]
}
/** Puts the look on caption scenes (key colour, capitals, motion, height). */
export function applyCapLook(caps, look) {
  const extra = Object.fromEntries(['font', 'weight', 'flat', 'flatSize', 'contrast', 'align', 'x', 'full', 'track', 'gap', 'karaoke', 'size', 'dim', 'keySize', 'pop', 'anim', 'weightKaraoke', 'lower', 'clean', 'scrim', 'keySerif', 'keyGlow', 'serifScale', 'bar'].filter((k) => look[k] != null).map((k) => [k, look[k]]))
  return caps.map((c, i) => {
    const out = { ...c, ...(look.keyInk ? { keyInk: look.keyInk } : {}), ...(look.upper ? { upper: true } : {}), motion: look.motion, y: look.y, ...extra }
    // snap: the key word strobes in on every other phrase (two 33 ms flashes), the rest just snaps in
    // no strobe in any look (user 2026-11-10: "manchmal ist so Flackern da")
    delete out.strobe
    void i
    return out
  })
}

/* Caption systems (user 2026-11-14: "andere Untertitel ... sieht fast immer alles auch gleich aus"). Every video
   still has one look from start to end; the system changes how the words are set, keeping the big key word:
     stack  the approved K1 stack (small line, big key word, small line)
     box    the same stack, the key word in dark type on a box in the key colour (reference 10.30.12)
     serif  lower-case small lines, the key word in a large italic serif (reference 10.30.12)
     punch  one or two words at a time, all big, content words in the key colour (reference 10.30.14) */
// no 'box' (the key word on a box) since 1.8.5: never a box behind text (owner 2026-11-29)
export const CAP_SYSTEMS = ['stack', 'serif', 'punch']
const SMALLWORD = /^(und|oder|aber|der|die|das|den|dem|des|ein|eine|einen|einem|ich|du|er|sie|es|wir|ihr|in|im|an|am|auf|zu|zum|zur|mit|von|vom|für|ist|bin|bist|war|hat|hab|habe|so|da|wie|was|wo|nur|noch|schon|mal|ja|nein|nicht|kein|dann|wenn|dass|weil|auch|bei|aus|um)$/i
const bareW = (w) => String(w).replace(/[^\p{L}\p{N}-]/gu, '')

/** The captions set in a system (new list; punch splits each caption into word beats). */
export function capSystem(caps, system) {
  if (system === 'box') return caps.map((c) => ({ ...c, keyBox: true }))
  // the thin serif needs a light key colour: red / orange turned unreadable on a bright laptop screen
  if (system === 'serif') return caps.map((c) => ({ ...c, keySerif: true, upper: false, keySize: 0.23, ...(/^#ff(5a|9a)/i.test(c.keyInk ?? '') ? { keyInk: '#FFE266' } : {}) }))
  if (system !== 'punch') return caps
  const out = []
  for (const c of caps) {
    const ws = c.words ?? []
    for (let i = 0; i < ws.length; i++) {
      // a short function word rides with the next word ("auf TikTok", "ich bin")
      const group = [ws[i]]
      if (SMALLWORD.test(bareW(ws[i][0])) && ws[i + 1] && String(ws[i][0]).length + String(ws[i + 1][0]).length <= 14) group.push(ws[++i])
      const start = Math.max(c.start, group[0][1] - 0.02)
      const next = ws[i + 1]?.[1]
      const end = next != null ? Math.max(start + 0.12, next - 0.02) : c.end
      const k = group.findIndex((w) => bareW(w[0]).length >= 5 && !SMALLWORD.test(bareW(w[0])))
      out.push({ ...c, start: Math.round(start * 1000) / 1000, end: Math.round(end * 1000) / 1000, words: group, key: k, flat: true, flatSize: 0.15, punch: true, align: 'center', x: 0.5 })
    }
  }
  return out
}

/** The caption system for this video: another than the last two. */
export function pickCapSystem(seed, recent = []) {
  const last2 = recent.slice(-2)
  const pool = CAP_SYSTEMS.filter((x) => !last2.includes(x))
  return (pool.length ? pool : CAP_SYSTEMS)[Math.abs(Number(seed) || 0) % (pool.length || CAP_SYSTEMS.length)]
}
