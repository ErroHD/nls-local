// Sound pot (owner 2026-11-30: "ein Ordner mit 100 Sounds für die jeweiligen Formate, die KI nimmt es aus dem Topf").
// NLS_HOME/Material/Sounds/<Format>/ holds the sounds of one format, files directly in Sounds/ fit every format;
// NLS_SOUNDS_DIR adds another root. A beat-drop edit only ever happens on a real sound from the pot, and the delivered
// video carries that sound: a drop without sound looks like random effects (Benya 2026-11-30).
import { readdirSync, statSync } from 'node:fs'
import path from 'node:path'

export const AUDIO_RE = /\.(mp3|wav|m4a|aac|ogg|flac)$/i
/** Folder names per format, compared without case, spaces and dashes. */
export const FORMAT_DIRS = {
  viral: ['viral'],
  slideshow: ['slideshow', 'slideshows'],
  justcut: ['justcut'],
  storytelling: ['storytelling'],
  ki: ['kistory', 'ki'],
}
const SHARED = new Set(['alle', 'all'])
const norm = (s) => String(s).toLowerCase().replace(/[\s_-]+/g, '')

export function soundRoots(env = process.env) {
  const roots = []
  if (env.NLS_HOME) roots.push(path.join(env.NLS_HOME, 'Material', 'Sounds'))
  if (env.NLS_SOUNDS_DIR) roots.push(env.NLS_SOUNDS_DIR)
  return roots
}

const entries = (dir) => {
  try {
    return readdirSync(dir, { withFileTypes: true })
  } catch {
    return []
  }
}

/** All sound files for a format: its own folder first, then the shared ones in the root. Tiny files (< 20 KB) are left out. */
export function listPool(format, { roots = soundRoots() } = {}) {
  const want = new Set((FORMAT_DIRS[format] ?? [format]).map(norm))
  const own = []
  const shared = []
  // the same order on every disk (APFS lists "Alle" before "all.m4a", ext4 by its own order): own folder, then
  // the files in the root, then Sounds/Alle
  const alle = []
  for (const root of roots) {
    for (const e of entries(root)) {
      const p = path.join(root, e.name)
      if (e.isDirectory() && want.has(norm(e.name))) {
        for (const f of entries(p)) if (f.isFile() && AUDIO_RE.test(f.name)) own.push(path.join(p, f.name))
      } else if (e.isDirectory() && SHARED.has(norm(e.name))) {
        // the material sync puts the files from the root of the owner's sound folder into Sounds/Alle
        for (const f of entries(p)) if (f.isFile() && AUDIO_RE.test(f.name)) alle.push(path.join(p, f.name))
      } else if (e.isFile() && AUDIO_RE.test(e.name)) shared.push(p)
    }
  }
  const big = (f) => {
    try {
      return statSync(f).size >= 20_000
    } catch {
      return false
    }
  }
  return [...own, ...shared, ...alle].filter(big)
}

/** A sound not among the recently used ones (by base name), chosen by seed; null when the pot is empty. */
export function pickSound(files, seed = 1, recent = [], skip = []) {
  if (!files.length) return null
  const bad = new Set(skip)
  const ok = files.filter((f) => !bad.has(f))
  if (!ok.length) return null
  const used = new Set(recent.slice(-Math.max(0, ok.length - 1)))
  const fresh = ok.filter((f) => !used.has(path.basename(f)))
  const pool = fresh.length ? fresh : ok
  return pool[(seed >>> 0) % pool.length]
}
