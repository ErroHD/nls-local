// Many graphic types per video (owner 2026-11-28: "die Motion Graphics sehen ja immer noch gleich aus"): every planned
// line scene may become one of the 13 designed scenes of scenes-new.mjs that shows the same content (an amount as coin
// stacks, a magnifier on a sheet or a calendar; a negation as a check list; steps as a funnel ...). Within a video every
// graphic is another type; types of the last video come last. The theme colours reach them as their palette.
import { rng } from './broll.mjs'
import { DIRECTED_ONLY, PICK_SCENES, pickVars } from './scenes-new.mjs'
import { dnaWeight } from './styledna.mjs'

/** What a line scene shows, in the picker's kinds. */
export const KIND_OF = { lcounter: 'number', lcurve: 'number', lstamp: 'negation', lgears: 'steps', lorbit: 'list', lbars: 'compare' }

/** The content of a planned line scene, in the picker's shape (items [[text, at]], value, suffix, label, title, word, landAt). */
export function contentOf(x) {
  const v = x.vars ?? {}
  const items = Array.isArray(v.items) ? v.items.map((it) => (Array.isArray(it) ? it : [it, 0.3])) : Array.isArray(v.points) ? v.points : []
  return {
    items: x.comp === 'lbars' ? items.map(([t, n]) => [t, 0.3, n]) : items,
    value: v.value,
    suffix: v.suffix ?? '',
    label: v.label || v.title || '',
    title: v.title || v.label || '',
    word: v.word ?? '',
    ...(Number.isFinite(Number(v.landAt)) ? { landAt: Number(v.landAt) } : {}),
  }
}

/**
 * Re-picks the graphic of every line scene: candidates are its own design plus every designed scene of the same kind
 * whose needs the content meets; unused in this video first, then not in `recent` (the last video's types), seeded.
 * Returns the new inserts (same windows) and the list of types used.
 */
export function mixScenes(inserts, { seed = 1, recent = [], palette = {} } = {}) {
  const r = rng((seed >>> 0) ^ 0x51ce)
  const used = new Set()
  const last = new Set(recent)
  const out = inserts.map((x) => {
    const kind = KIND_OF[x.comp]
    if (!kind) {
      used.add(x.comp)
      return x
    }
    const content = contentOf(x)
    const cands = [{ comp: x.comp, vars: null }]
    for (const e of PICK_SCENES) {
      if (e.kind !== kind || DIRECTED_ONLY.includes(e.comp)) continue
      const vars = pickVars(e, content)
      if (vars) cands.push({ comp: e.comp, vars })
    }
    // the install's style DNA leans towards its favourite types (lib/styledna.mjs; 0 without one): never past the rules
    const score = (c) => (used.has(c.comp) ? 2 : 0) + (last.has(c.comp) ? 1 : 0) + r() * 0.9 - Math.max(-0.45, Math.min(0.45, 0.22 * Math.log(dnaWeight('scene', c.comp))))
    const best = cands.map((c) => ({ c, k: score(c) })).sort((a, b) => a.k - b.k)[0].c
    used.add(best.comp)
    if (!best.vars) return x
    return { ...x, comp: best.comp, vars: { ...best.vars, ...palette, cam: x.vars?.cam ?? 0 } }
  })
  return { inserts: out, comps: out.map((x) => x.comp) }
}
