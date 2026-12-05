import { TIKTOK_DIR } from './paths.mjs'
// SFX levels measured against the references (docs/video-style/SPEC-1zu1.md §4): every sound is
// high-passed at 150 Hz in motion.mjs, and its loudest moment sits `delta` LU under a -14 LUFS
// voice. gainDb as motion.mjs expects it (it subtracts 6 dB headroom): -8 - delta - Mmax_hpf.
export const ERIK_SOUNDS = process.env.ERIK_ROOT ? `${process.env.ERIK_ROOT}/sounds` : `${TIKTOK_DIR}/erik-editor/sounds`

const MMAX_HPF = {
  'pro_sub_drop_quick.wav': -19.6, // measured 2026-11-10
  'cut_hit_punch.wav': -19.5,
  'tap_glass.wav': -25.0,
  'click_snap.wav': -23.5,
  'pro_pop_in_round.wav': -23.7,
  'pro_tap_finger.wav': -22.4,
  'pro_whoosh_big_swell.wav': -21.8,
  'toggle_on.wav': -18.3,
  'ui_pop_blip.wav': -17.6,
  'whoosh_fast_crisp.wav': -15.4,
  'whoosh_fast_tight.wav': -16.8,
  'swipe_flick.wav': -19.5,
  'shutter_quick.wav': -23.3,
  'shutter_dslr.wav': -22.8,
  'pro_notify_ding_2045.wav': -11.1,
  'Shutter X Woosh.MP3': -23.7,
  'Single Camera Click.MP3': -23.1,
  'Mac Typing.WAV': -24.1,
  'Mouse Click.WAV': -24.5,
  // measured 2026-11-14 for the sound kits (lib/soundkit.mjs): high-pass 150 Hz, momentary max, short files padded
  'impact_punch.wav': -16.2, 'mallet_up4.wav': -7.4, 'notify_m2.wav': -12.1, 'pro_impact_short.wav': -20.3, 'pro_riser_roll.wav': -9.5,
  'pro_typing_run_soft.wav': -17.4, 'pro_zip_up.wav': -6.2, 'riser_build.wav': -18.1, 'shimmer_m2.wav': -9.9, 'whoosh_big_thump.wav': -17.2,
  'Camera Burst.MP3': -18.9, 'Camera Clicks.WAV': -18.7, 'Camera Shutter Click.MP3': -21.2, 'Camera Shutter.WAV': -20.2, 'Cinematic Impact.WAV': -17.3,
  'DSLR Camera Click.MP3': -29.2, 'Ding.WAV': -28.4, 'Gear.WAV': -14.0, 'Heartbeat.WAV': -18.5, 'Knife Draw.WAV': -15.7, 'Message Tone.WAV': -8.7,
  'Metallic Riser.WAV': -9.4, 'Punch Stop Riser.WAV': -19.1, 'Rapid Fire Shutter.MP3': -23.7, 'Reflex Lens Clicks.MP3': -20.7, 'Reverse Crash.WAV': -15.9,
  // measured 2026-11-16 for the reference edit 16.39.52 (lib/refedit.mjs), same method
  'digital_counting.mp3': -14.9, 'ding_g5.wav': -16.8, 'swish_click.wav': -24.2,
  'Timer.WAV': -26.2, 'Woosh.WAV': -16.2, 'iPhone Charging.WAV': -22.3,
}
// LU under the voice by kind (SPEC §4.1, matched to K2's measured whooshes and thuds), all 5 LU closer to the voice
// since owner 2026-12-03: "die Sounds sind viel zu leise, du musst lauter machen" (was hit 8, whoosh 11, ... typing 16)
export const LOUDER = 5
export const DELTA = Object.fromEntries(Object.entries({ hit: 8, whoosh: 11, pop: 11, chime: 11, click: 12, swish: 12, tick: 14, typing: 16, flyin: 14 }).map(([k, v]) => [k, v - LOUDER]))

/** Measured levels of more files (the generated kits, lib/soundkit.mjs). */
export function registerLevels(map) {
  Object.assign(MMAX_HPF, map)
}

/** gainDb for motion.mjs: file (path or name) at `delta` LU under the voice. */
export function gainFor(file, delta) {
  const name = String(file).split(/[\/]/).pop()
  const m = MMAX_HPF[name]
  if (m == null) return -14 // unknown file: the old default
  return Math.round((-8 - delta - m) * 10) / 10
}

// Erik's cue names -> kind (for the level) and how long the sound may ring
const CUE_KIND = {
  cut_hit_punch: ['hit', 0.35],
  whoosh_fast_crisp: ['whoosh', 0.4],
  whoosh_fast_tight: ['whoosh', 0.35],
  pro_pop_in_round: ['pop', 0.3],
  ui_pop_blip: ['pop', 0.3],
  tap_glass: ['click', 0.3],
  toggle_on: ['click', 0.3],
  click_snap: ['click', 0.25],
  notify_m2: ['chime', 0.9],
  pro_notify_ding_2045: ['chime', 0.9],
  shutter_dslr: ['click', 0.45],
  shutter_quick: ['click', 0.35],
  pro_typing_run_soft: ['typing', 1.6],
}

/** Erik's [t, name, dB] cues as overlay-mix SFX: high-passed and at the measured levels (SPEC §4). */
export function cuesToSfx(cues) {
  return cues
    .filter(([, name]) => CUE_KIND[name])
    .map(([t, name]) => {
      const file = `${ERIK_SOUNDS}/${name}.wav`
      const [kind, maxDur] = CUE_KIND[name]
      return { t: Math.max(0, Math.round(t * 1000) / 1000), file, gainDb: gainFor(file, DELTA[kind]), maxDur }
    })
}

/** Never two transients within `gap` s (SPEC §4.1): keep the more important one (hit > whoosh > rest). */
export function spaceSfx(list, gap = 0.12) {
  const rank = (f) => (/cut_hit_punch/.test(f.file) ? 3 : /whoosh|Woosh/.test(f.file) ? 2 : 1)
  const out = []
  for (const f of [...list].sort((a, b) => a.t - b.t)) {
    const last = out.at(-1)
    if (last && f.t - last.t < gap) {
      if (rank(f) > rank(last)) out[out.length - 1] = f
      continue
    }
    out.push(f)
  }
  return out
}
