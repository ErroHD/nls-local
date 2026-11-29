// Sequence camera (owner 2026-11-29: "mehr Kamerafahrten wie in den 4 Videos ... die sehen immer noch alle fast gleich
// aus"). Consecutive library graphics of a Just Cut become ONE sequence on a shared 3D canvas (scene
// mograph/compositions/mgseq.html, runtime SEQ in mograph/library/runtime.js): a generated layout of the cards and a
// camera path (pan, whip, dolly through, orbit, push-pan, rack focus; drift or push on the holds; pull-out composite,
// orbit out or push through at the end), entered and left with the references' transitions (T1 whip, T5 red block,
// T9 hole, tilt / T2, T8, pull). Every sequence gets a path shape the customer's recent sequences did not have.
import { rng } from './broll.mjs'
import { dnaWeight } from './styledna.mjs'

export const LAYOUTS = ['row', 'column', 'diagonal', 'grid', 'depth', 'arc', 'scatter', 'stairs']
export const MOVES = ['pan', 'whip', 'dolly', 'orbit', 'pushpan', 'rack']
export const HOLDS = ['drift', 'push']
export const FINALS = ['pullout', 'orbitout', 'pushthrough', 'hold']
export const ENTERS = ['whip', 'hole', 'wipe', 'tilt']
export const EXITS = ['whip', 'tilt', 'collapse', 'pull']

/** The shape of a camera path: what makes two sequences look alike (layout, moves, hold, end). */
export const pathKey = (p) => `${p.layout}|${p.moves.join('-')}|${p.hold}|${p.final}`

/** A camera path for n beats, seeded, leaned by the DNA, never one of `recent` (path keys). */
export function pickPath(n, seed, recent = []) {
  const r = rng((seed >>> 0) ^ 0x5e9c)
  const pick = (list, axis) => {
    const ws = list.map((x) => dnaWeight(axis, x))
    let u = r() * ws.reduce((a, b) => a + b, 0)
    for (let i = 0; i < list.length; i++) { if (u < ws[i]) return list[i]; u -= ws[i] }
    return list.at(-1)
  }
  const used = new Set(recent)
  for (let attempt = 0; attempt < 40; attempt++) {
    const layout = pick(LAYOUTS, 'seqLayout')
    // a depth layout is flown through, an arc orbited: their own move first
    const own = layout === 'depth' ? 'dolly' : layout === 'arc' ? 'orbit' : null
    const moves = Array.from({ length: Math.max(0, n - 1) }, (_, i) => (i === 0 && own ? own : pick(MOVES, 'seqMove')))
    const p = { layout, moves, hold: pick(HOLDS, 'seqHold'), final: n > 1 ? (r() < 0.6 ? 'pullout' : pick(FINALS, 'seqFinal')) : 'hold', enter: pick(ENTERS, 'seqEnter'), exit: pick(EXITS, 'seqExit'), seed: Math.floor(r() * 2 ** 31) }
    if (!used.has(pathKey(p))) return p
  }
  return { layout: 'row', moves: Array(Math.max(0, n - 1)).fill('pan'), hold: 'drift', final: 'pullout', enter: 'whip', exit: 'whip', seed: 7 }
}

/**
 * Groups consecutive library graphics into sequences: 2-4 beats whose gaps are at most `gap` seconds and whose whole
 * span is at most `span` seconds (the face shows between sequences, never inside one). Each group becomes one insert of
 * the scene mgseq covering the span; the beats keep their own start inside it. Returns { inserts, paths }.
 */
export function buildSequences(inserts, { seed = 1, recent = [], gap = 2.2, span = 8.5, min = 2, max = 4 } = {}) {
  const out = []
  const paths = []
  const keys = [...recent]
  let i = 0
  while (i < inserts.length) {
    const x = inserts[i]
    if (x.comp !== 'mglib') { out.push(x); i++; continue }
    const group = [x]
    while (group.length < max && inserts[i + group.length]?.comp === 'mglib') {
      const nx = inserts[i + group.length]
      if (nx.start - group.at(-1).end > gap || nx.end - x.start > span) break
      group.push(nx)
    }
    if (group.length < min) { out.push(x); i++; continue }
    const p = pickPath(group.length, (seed + i * 977) >>> 0, keys)
    keys.push(pathKey(p))
    paths.push(pathKey(p))
    const start = x.start, end = group.at(-1).end
    const beats = group.map((g) => ({ at: Math.round((g.start - start) * 100) / 100, lib: g.vars.lib, slots: g.vars.slots, id: g.lib }))
    const { lib, slots, ...theme } = x.vars
    out.push({ ...x, comp: 'mgseq', start, end, libs: group.map((g) => g.lib), beats: group, vars: { ...theme, dur: Math.round((end - start) * 100) / 100, seq: { ...p, beats } } })
    i += group.length
  }
  return { inserts: out, paths }
}
