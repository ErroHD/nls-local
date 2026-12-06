// Material updates (local/lib/material.mjs) and the automatic tagger (local/lib/autotag.mjs) bring catalog entries for
// new clips and photos. They live beside the program, never in worker/data (that stays as git delivered it, so
// `nls update` never conflicts). Loaders merge them over the shipped catalog, later layers win:
//   shipped worker/data/<name>.json  <  <NLS_HOME>/material-update/data/<name>.json (the owner's updates)
//                                    <  <NLS_HOME>/eigene/tags/<name>.json (tags made on this computer)
import { readFileSync, statSync } from 'node:fs'
import path from 'node:path'

export const overlayDir = (env = process.env) => (env.NLS_HOME ? path.join(env.NLS_HOME, 'material-update', 'data') : null)
export const ownTagsDir = (env = process.env) => (env.NLS_HOME ? path.join(env.NLS_HOME, 'eigene', 'tags') : null)
const layers = (env) => [overlayDir(env), ownTagsDir(env)].filter(Boolean)

/** newest mtime of the overlay files of `name` (0 = none): loaders that cache re-read when it changes. */
export function overlayStamp(name, env = process.env) {
  let t = 0
  for (const dir of layers(env)) {
    try {
      t = Math.max(t, statSync(path.join(dir, name)).mtimeMs)
    } catch {
      /* no such layer */
    }
  }
  return t
}

/** base merged with the overlay entries of `name` (a damaged layer is ignored, the rest stays). */
/**
 * One layer over the merged catalog, per entry: a later layer adds or replaces fields but never lifts a block
 * (1.8.5: the material update's clip-scenes entries carried only tags and so dropped the shipped {"exclude":"balken"}
 * of 5 clips with burned-in bars; Storytelling showed them letterboxed).
 */
export function mergeLayer(base, extra) {
  const plain = (x) => x && typeof x === 'object' && !Array.isArray(x)
  const out = { ...base }
  for (const [k, v] of Object.entries(extra)) {
    const b = out[k]
    // "ungeprueft" is no block but "not tagged yet": a layer with tags for the file lifts it (lib/autotag.mjs)
    const keep = b?.exclude && b.exclude !== 'ungeprueft'
    out[k] = plain(b) && plain(v) ? { ...b, ...v, ...(keep && !v.exclude ? { exclude: b.exclude } : {}) } : v
    if (plain(out[k]) && out[k].exclude === 'ungeprueft' && plain(v) && !v.exclude && v.tags?.length) delete out[k].exclude
  }
  return out
}

export function withOverlay(name, base, env = process.env) {
  let out = base
  for (const dir of layers(env)) {
    try {
      const extra = JSON.parse(readFileSync(path.join(dir, name), 'utf8'))
      if (extra && typeof extra === 'object' && !Array.isArray(extra)) out = mergeLayer(out, extra)
    } catch {
      /* missing or damaged layer */
    }
  }
  return out
}
