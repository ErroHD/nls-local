// One sound kit per video (user 2026-11-14: "3 Storytelling mit 3 verschiedenen Sounds immer jeweils"). Every
// planned sound keeps its moment and its role (whoosh, pop, hit, click, shutter, chime, typing, riser); the kit
// decides which file plays it. Four kits with their own character, another one than the last two videos:
//   clean   - soft UI pops, glass taps, tight whooshes
//   cinema  - big air whooshes, deep impacts, metallic risers
//   analog  - camera shutters, mouse clicks, desk bell
//   snappy  - finger snaps, flicks, punchy hits
// Levels: every file measured (high-passed at 150 Hz, momentary max; sfx-levels.mjs), so a kit sits at the same
// distance under the voice as any other.
import { DELTA, ERIK_SOUNDS, gainFor, registerLevels } from './sfx-levels.mjs'
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { spawn } from 'node:child_process'
import path from 'node:path'
import { pickFresh } from './variety.mjs'
import { TIKTOK_DIR } from './paths.mjs'

export const NLS_SOUNDS = process.env.STUDIO_SFX_DIR || `${TIKTOK_DIR}/sfx-nls`
const E = (f) => `${ERIK_SOUNDS}/${f}`
const N = (f) => `${NLS_SOUNDS}/${f}`

/** file name -> role (every file a plan can put in) */
const ROLE_OF = {
  'whoosh_fast_crisp.wav': 'whoosh', 'whoosh_fast_tight.wav': 'whoosh', 'pro_whoosh_big_swell.wav': 'whoosh', 'whoosh_big_thump.wav': 'whoosh',
  'swipe_flick.wav': 'whoosh', 'Woosh.WAV': 'whoosh', 'Shutter X Woosh.MP3': 'whoosh',
  'pro_pop_in_round.wav': 'pop', 'ui_pop_blip.wav': 'pop', 'toggle_on.wav': 'pop', 'pro_tap_finger.wav': 'pop', 'pro_zip_up.wav': 'pop',
  'cut_hit_punch.wav': 'hit', 'impact_punch.wav': 'hit', 'pro_impact_short.wav': 'hit', 'pro_sub_drop_quick.wav': 'hit', 'Cinematic Impact.WAV': 'hit', 'Camera Burst.MP3': 'hit',
  'tap_glass.wav': 'click', 'click_snap.wav': 'click', 'Mouse Click.WAV': 'click', 'Gear.WAV': 'click', 'Reflex Lens Clicks.MP3': 'click',
  'shutter_dslr.wav': 'shutter', 'shutter_quick.wav': 'shutter', 'Camera Shutter.WAV': 'shutter', 'Camera Shutter Click.MP3': 'shutter', 'Single Camera Click.MP3': 'shutter', 'Camera Clicks.WAV': 'shutter',
  'pro_notify_ding_2045.wav': 'chime', 'notify_m2.wav': 'chime', 'Ding.WAV': 'chime', 'Message Tone.WAV': 'chime', 'shimmer_m2.wav': 'chime',
  'pro_typing_run_soft.wav': 'typing', 'Mac Typing.WAV': 'typing',
  'riser_build.wav': 'riser', 'pro_riser_roll.wav': 'riser', 'Metallic Riser.WAV': 'riser', 'Punch Stop Riser.WAV': 'riser',
}
const KIND = { whoosh: 'whoosh', pop: 'pop', hit: 'hit', click: 'click', shutter: 'click', chime: 'chime', typing: 'typing', riser: 'whoosh' }

export const SOUND_KITS = {
  clean: {
    whoosh: [E('whoosh_fast_tight.wav'), E('swipe_flick.wav')], pop: [E('pro_pop_in_round.wav'), E('ui_pop_blip.wav')], hit: [E('pro_impact_short.wav')],
    click: [E('tap_glass.wav')], shutter: [E('shutter_quick.wav')], chime: [E('pro_notify_ding_2045.wav')], typing: [E('pro_typing_run_soft.wav')], riser: [E('pro_riser_roll.wav')],
  },
  cinema: {
    whoosh: [N('Woosh.WAV'), E('whoosh_big_thump.wav')], pop: [E('pro_tap_finger.wav')], hit: [N('Cinematic Impact.WAV'), E('impact_punch.wav')],
    click: [N('Gear.WAV')], shutter: [N('Shutter X Woosh.MP3')], chime: [E('shimmer_m2.wav')], typing: [N('Mac Typing.WAV')], riser: [N('Metallic Riser.WAV'), N('Punch Stop Riser.WAV')],
  },
  analog: {
    whoosh: [N('Shutter X Woosh.MP3'), E('whoosh_fast_crisp.wav')], pop: [N('Single Camera Click.MP3'), N('Camera Shutter Click.MP3')], hit: [N('Camera Burst.MP3'), E('cut_hit_punch.wav')],
    click: [N('Mouse Click.WAV'), N('Reflex Lens Clicks.MP3')], shutter: [N('Camera Shutter.WAV'), N('Camera Clicks.WAV')], chime: [N('Ding.WAV'), N('Message Tone.WAV')], typing: [N('Mac Typing.WAV')], riser: [N('Punch Stop Riser.WAV')],
  },
  snappy: {
    whoosh: [E('swipe_flick.wav'), E('whoosh_fast_crisp.wav')], pop: [E('toggle_on.wav'), E('click_snap.wav')], hit: [E('cut_hit_punch.wav'), E('pro_impact_short.wav')],
    click: [E('click_snap.wav')], shutter: [E('shutter_dslr.wav')], chime: [E('notify_m2.wav')], typing: [E('pro_typing_run_soft.wav')], riser: [E('riser_build.wav')],
  },
}
export const HAND_KITS = Object.keys(SOUND_KITS)
export let KIT_NAMES = Object.keys(SOUND_KITS)

// Generated kits (owner 2026-12-03: "viele Soundeffekte ... um Variation einzubringen, da es sehr viele Leute mit
// diesem Prompt machen werden"): erik-editor/tools/sfxgen.py turns the recordings above into many kits with their own
// character (pitch, sub under the hit, air over the whoosh, double clicks ...), each file measured like the recordings.
export const GEN_DIR = (process.env.NLS_SFX_GEN_DIR || `${TIKTOK_DIR}/sfx-gen`).replace(/\\/g, '/')
export const GEN_KITS = Number(process.env.NLS_SFX_GEN_KITS ?? 32)

/** Reads GEN_DIR/manifest.json into SOUND_KITS (returns how many generated kits are in). */
export function loadGenKits(dir = GEN_DIR) {
  const file = `${dir}/manifest.json`
  if (!existsSync(file)) return 0
  let man
  try { man = JSON.parse(readFileSync(file, 'utf8')) } catch { return 0 }
  registerLevels(man.mmax ?? {})
  let n = 0
  for (const [name, roles] of Object.entries(man.kits ?? {})) {
    const kit = {}
    for (const [role, files] of Object.entries(roles)) {
      kit[role] = files.map((f) => `${dir}/${f}`)
      for (const f of files) ROLE_OF[f] = role
    }
    SOUND_KITS[name] = kit
    n++
  }
  KIT_NAMES = Object.keys(SOUND_KITS)
  return n
}
loadGenKits()

/** Every recording by role (the material sfxgen.py builds from). */
export function roleBank() {
  const bank = {}
  for (const [name, role] of Object.entries(ROLE_OF)) {
    if (/^gk\d+-/.test(name)) continue
    const file = [E(name), N(name)].find((f) => existsSync(f))
    if (file) (bank[role] ??= []).push(file)
  }
  return bank
}

/** Builds the generated kits once (in the background; the hand kits play meanwhile). */
export function ensureGenKits({ python, tools, log = () => {} }) {
  if (existsSync(`${GEN_DIR}/manifest.json`) || !python || !existsSync(path.join(tools, 'sfxgen.py'))) return Promise.resolve(loadGenKits())
  mkdirSync(GEN_DIR, { recursive: true })
  const roles = `${GEN_DIR}/roles.json`
  writeFileSync(roles, JSON.stringify(roleBank()))
  log(`  Sound-Pakete: baue ${GEN_KITS} neue (einmalig)`)
  return new Promise((resolve) => {
    const p = spawn(python, ['-I', path.join(tools, 'sfxgen.py'), GEN_DIR, roles, '--kits', String(GEN_KITS)], { stdio: ['ignore', 'ignore', 'pipe'] })
    let err = ''
    p.stderr.on('data', (d) => { err = (err + d).slice(-400) })
    p.on('error', (e) => { log(`  Sound-Pakete: ${e.message}`); resolve(0) })
    p.on('close', (code) => {
      const n = loadGenKits()
      log(code === 0 ? `  Sound-Pakete: ${n} neue bereit` : `  Sound-Pakete fehlgeschlagen: ${err.trim().split('\n').pop()}`)
      resolve(n)
    })
  })
}

/** The kit for this video: another one than the last two. */
export const pickKit = (seed, recent = []) => pickFresh(KIT_NAMES, recent, seed ^ 0x50d, 2, 'soundKit')

/**
 * The planned sounds played by the kit (new list): same moment, same role, the kit's file at the measured level.
 * A role the kit has two files for alternates, so two pops in a row are not the same click. The ring time never
 * grows (a long impact is cut where the planned one would have ended).
 */
export function applySoundKit(sfx, kitName) {
  const kit = SOUND_KITS[kitName]
  if (!kit) return sfx
  const turn = {}
  return sfx.map((f) => {
    const name = String(f.file).split(/[\\/]/).pop()
    const role = ROLE_OF[name]
    if (!role || !kit[role]) return f
    const files = kit[role]
    const k = (turn[role] = (turn[role] ?? -1) + 1)
    const file = files[k % files.length]
    if (file === f.file) return f
    // the kind's distance under the voice, plus what the plan added on top (louder hit on the opener ...)
    const was = gainFor(f.file, DELTA[KIND[role]])
    const extra = typeof f.gainDb === 'number' && was !== -14 ? f.gainDb - was : 0
    return { ...f, file, gainDb: Math.round((gainFor(file, DELTA[KIND[role]]) + Math.max(-6, Math.min(6, extra))) * 10) / 10 }
  })
}
