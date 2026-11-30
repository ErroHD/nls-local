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
export function withOverlay(name, base, env = process.env) {
  let out = base
  for (const dir of layers(env)) {
    try {
      const extra = JSON.parse(readFileSync(path.join(dir, name), 'utf8'))
      if (extra && typeof extra === 'object' && !Array.isArray(extra)) out = { ...out, ...extra }
    } catch {
      /* missing or damaged layer */
    }
  }
  return out
}
