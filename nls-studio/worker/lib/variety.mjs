// Per-video variety the user picked from the preview sheets on 2026-11-13 ("Take all of them"):
// 10 caption entrances, 6 designs for Erik's graphics, 6 cut effects. Each video takes one of each that the
// last videos did not have. The look stays the approved K1 storytelling look (memory: nls-storytelling-look).

import { pickWeighted } from './styledna.mjs'

const rng = (seed) => {
  let s = (Number(seed) >>> 0) || 1
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
}
/**
 * One of `names`, not among the last `keep` of `recent`. `axis` names the choice for the install's style DNA
 * (lib/styledna.mjs), which leans the pick; without a DNA it is the plain seeded pick.
 */
export function pickFresh(names, recent = [], seed = 1, keep = 2, axis = null) {
  const used = recent.slice(-keep)
  const pool = names.filter((n) => !used.includes(n))
  const list = pool.length ? pool : names
  return pickWeighted(list, rng(seed), axis)
}

// ---- caption entrances (motion/scenes/cinema.js): what applyCapLook needs for each
export const CAP_ANIMS = {
  slide: { motion: 'slide' },
  cut: { motion: 'cut' },
  pop: { motion: 'cut', pop: true },
  rise: { motion: 'cut', anim: 'rise' },
  drop: { motion: 'cut', anim: 'drop' },
  zoom: { motion: 'cut', anim: 'zoom' },
  flip: { motion: 'cut', anim: 'flip' },
  stretch: { motion: 'cut', anim: 'stretch' },
  // no 'wipe' / 'type' (user 2026-11-14: "manchmal sind die Untertitel verkackt"): revealing left to right shows
  // half words ("We", "ir") on most frames
}

// ---- Erik's graphics: colour + face (tools/overlay.py THEME, read by render.py from project.json "theme")
export const ERIK_DESIGNS = {
  gruen: { accent: [34, 197, 94], alert: [239, 68, 68], card: [18, 18, 22], plate: [255, 255, 255], plateInk: [20, 20, 20], faces: {}, title: 'white' },
  gold: { accent: [242, 201, 76], alert: [230, 120, 70], card: [14, 14, 16], plate: [22, 22, 26], plateInk: [245, 245, 245], faces: { mont: 'anton' }, title: 'accent' },
  blau: { accent: [156, 201, 245], alert: [229, 72, 77], card: [14, 22, 40], plate: [245, 240, 230], plateInk: [26, 24, 20], faces: { mont: 'poppins' }, title: 'white' },
  rose: { accent: [242, 167, 167], alert: [214, 84, 112], card: [28, 16, 36], plate: [255, 255, 255], plateInk: [20, 20, 20], faces: { mont: 'barlow' }, title: 'accent' },
  salbei: { accent: [168, 213, 162], alert: [224, 108, 94], card: [8, 8, 8], plate: [22, 22, 26], plateInk: [245, 245, 245], faces: { mont: 'poppins' }, title: 'white' },
  aprikose: { accent: [246, 185, 138], alert: [229, 72, 77], card: [18, 18, 22], plate: [245, 240, 230], plateInk: [26, 24, 20], faces: { mont: 'anton' }, title: 'accent' },
}
const GREEN = [34, 197, 94]
const RED = [239, 68, 68]
const same = (a, b) => Array.isArray(a) && a[0] === b[0] && a[1] === b[1] && a[2] === b[2]
/** project.json "theme" for his tools (without the planner-only field). */
export const toolTheme = ({ title, ...t }) => (void title, t)
/** His inserts in the design: the planner's green / red become the design's accent / alert. */
export function designInserts(inserts, d) {
  return inserts.map((i) => {
    const o = { ...i }
    for (const k of ['col', 'col_end', 'label_col', 'col_top', 'col_bottom']) {
      if (same(o[k], GREEN)) o[k] = d.accent
      else if (same(o[k], RED)) o[k] = d.alert
    }
    if (o.kind === 'BigTitle' && d.title === 'accent' && (o.col == null || same(o.col, [255, 255, 255]))) o.col = d.accent
    return o
  })
}

// ---- cut effects (lib/videofx.mjs via storyFilters)
// owner 2026-11-30 HARD RULE: no video effects. Every cut is a clean hard cut (the old list: push, punch, whip, zoom,
// shake, whipflash, zoompunch, whipshake, flashpush, glitchwhip, punchflash, zoomglitch)
export const CUT_FX = ['hart']
/** storyFilters options for an effect: push strength, transition style, extra events on cuts, glitch allowed.
 *  Combos (user 2026-11-13: "die Effekte sehen fast immer gleich aus ... mehr Variation", the swooshes liked):
 *  a swoosh style plus a second accent on every n-th cut (white flash 'section', punch 'hit', shake, glitch 'cut'). */
export function cutFxOptions(name, cuts = []) {
  const every = (n, kind, extra = {}, off = 0) => cuts.filter((_, i) => i > 0 && (i + off) % n === 0).map((t) => ({ t, kind, ...extra }))
  switch (name) {
    case 'hart': return { pushScale: 0, whipStyle: 'none', events: [] }
    case 'punch': return { pushScale: 0.5, whipStyle: 'none', events: every(2, 'hit') }
    case 'whip': return { pushScale: 0.6, whipStyle: 'whip', events: [] }
    case 'zoom': return { pushScale: 0.6, whipStyle: 'zoom', events: [] }
    case 'shake': return { pushScale: 0.5, whipStyle: 'none', events: every(3, 'hit', { shake: true }) }
    case 'whipflash': return { pushScale: 0.6, whipStyle: 'whip', events: every(4, 'section') }
    case 'zoompunch': return { pushScale: 0.5, whipStyle: 'zoom', events: every(3, 'hit') }
    case 'whipshake': return { pushScale: 0.5, whipStyle: 'whip', events: every(4, 'hit', { shake: true }) }
    case 'flashpush': return { pushScale: 1, whipStyle: 'none', events: every(3, 'section') }
    case 'glitchwhip': return { pushScale: 0.6, whipStyle: 'whip', events: every(3, 'cut'), glitch: true }
    case 'punchflash': return { pushScale: 0.5, whipStyle: 'none', events: [...every(2, 'hit'), ...every(5, 'section', {}, 1)] }
    case 'zoomglitch': return { pushScale: 0.5, whipStyle: 'zoom', events: every(4, 'cut'), glitch: true }
    default: return { pushScale: 0, whipStyle: 'none', events: [] } // no effects (owner 2026-11-30)
  }
}

/** Design packs of the hook graphics (motion/scenes/hooks.js PACKS): one per video. */
export const MG_PACKS = ['soft', 'block', 'editorial', 'tech', 'capsule']
