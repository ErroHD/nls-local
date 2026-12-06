// Editing styles (owner 2026-12-01: "Just Cut und Storytelling sind fast immer gleich, auch vom Editing-Style").
// One style per video, never one of the customer's last two, leaned by the install's style DNA (so two installs drift
// apart). A style is a whole way of editing, not one knob: rhythm (shot / b-roll length, pause trimming), graphic
// density (how many graphics and how far apart), which camera grammars carry the graphics, and the caption system.
// No style adds an effect: every cut stays a clean hard cut (owner 2026-11-30).
import { pickWeighted } from './styledna.mjs'

const rng = (seed) => {
  let s = (Number(seed) >>> 0) || 1
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
}

/**
 * Just Cut: brollMax = seconds a b-roll clip covers him, silenceMin = pauses longer than this are cut (lower = tighter
 * rhythm), gap = minimum seconds between two graphics (face time between), camShare = share of graphics that become
 * camera-rig worlds, grammars = the camera grammars of this style (in preference order), caps = caption system.
 */
export const JUSTCUT_STYLES = {
  // fast, tight, many graphics, forward and sideways camera
  staccato: { label: 'Staccato', brollMax: 1.2, silenceMin: 0.3, gap: 1.2, camShare: 1, grammars: ['tunnel', 'track', 'portal', 'reveal'], caps: 'punch' },
  // calm, documentary: long face holds, few big graphics, slow pull-outs and cranes
  ruhig: { label: 'Ruhig', brollMax: 2.6, silenceMin: 0.6, gap: 6, camShare: 1, grammars: ['reveal', 'crane', 'orbit'], caps: 'serif' },
  // explainer: graphics carry the talk, long windows, structural worlds (iso stage, orbit, crane)
  erklaer: { label: 'Erklärer', brollMax: 1.8, silenceMin: 0.45, gap: 2.5, camShare: 1, grammars: ['iso', 'crane', 'orbit', 'track'], caps: 'stack' },
  // story: face first, b-roll heavy, a few portals and tunnels at the turns
  story: { label: 'Story', brollMax: 2.2, silenceMin: 0.5, gap: 4, camShare: 1, grammars: ['portal', 'tunnel', 'reveal'], caps: 'serif' },
  // punchy list: numbered stations along a rail, quick b-roll
  liste: { label: 'Liste', brollMax: 1.5, silenceMin: 0.38, gap: 2, camShare: 1, grammars: ['track', 'crane', 'iso', 'tunnel'], caps: 'stack' },
}

/**
 * Storytelling: cut = shot length range (s) of the clip cuts, gap = seconds between designed graphics, camShare and
 * grammars as above, capsBig = captions as large centred words instead of the lower line.
 */
export const STORY_STYLES = {
  puls: { label: 'Puls', cut: [1.5, 2.1], gap: 5, camShare: 1, grammars: ['tunnel', 'track', 'portal'] },
  erzaehlung: { label: 'Erzählung', cut: [2.8, 3.6], gap: 9, camShare: 1, grammars: ['reveal', 'crane', 'orbit'] },
  wechsel: { label: 'Wechsel', cut: [1.8, 3.2], gap: 6, camShare: 1, grammars: ['portal', 'iso', 'reveal', 'track'] },
  kapitel: { label: 'Kapitel', cut: [2.3, 2.9], gap: 7, camShare: 1, grammars: ['crane', 'track', 'tunnel'] },
}

const TABLE = { justcut: JUSTCUT_STYLES, storytelling: STORY_STYLES }

/** The style of a video: seeded, DNA-leaned, never one of the last two of this customer. Returns { name, ...style }. */
export function pickEditStyle(format, seed, recent = []) {
  const t = TABLE[format]
  if (!t) return null
  const names = Object.keys(t)
  const last2 = recent.slice(-2)
  const pool = names.filter((n) => !last2.includes(n))
  const name = pickWeighted(pool.length ? pool : names, rng((Number(seed) || 1) ^ 0x3d1e), `editStyle:${format}`)
  return { name, ...t[name] }
}

/** Graphics thinned to the style's minimum gap (the earlier one stays; the money card and the end card always stay). */
export function thinToGap(inserts, gap) {
  if (!(gap > 0)) return inserts
  const keep = []
  for (const x of [...inserts].sort((a, b) => a.start - b.start)) {
    const always = ['kommentar', 'search', 'number'].includes(x.comp) || x.dead
    const prev = keep.at(-1)
    if (!always && prev && x.start < prev.end + gap) continue
    keep.push(x)
  }
  return keep
}
