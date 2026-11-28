import { readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import { STUDIO_DIR } from '../paths'
import { SFX_MAX } from '../render/mix'

/**
 * Roles in the owner's pack (sfx.json). The renderer places only big moments: impact (hook), shutter
 * (cut into the old life) and ding (first money line); the rest is catalogued for the worker.
 */
export const SFX_ROLES = ['whoosh', 'shutter', 'camera', 'cut', 'impact', 'riser', 'ding', 'click', 'typing', 'tick', 'pulse'] as const
export type SfxRole = (typeof SFX_ROLES)[number]

/** One catalog entry: a bare file name, its peak (volumedetect, dBFS), length and optional cut. */
export interface SfxEntry {
  file: string
  peakDb: number
  duration?: number
  maxSeconds?: number
  /** Seconds from the start of the sound to its moment (a swell's peak): start it this much early. */
  hit?: number
}
export interface SfxCatalog {
  /** Upper bound for every entry's maxSeconds. */
  maxSeconds?: number
  roles: Partial<Record<SfxRole, SfxEntry[]>>
}
export interface SfxFile {
  path: string
  peakDb: number
  /** How long the mix plays it: its own cap, else SFX_MAX, never longer than the file. */
  maxSeconds: number
  /** Seconds from the start to the moment that should land on the cue; 0 = the start itself. */
  hit: number
}
export type SfxLibrary = Record<SfxRole, SfxFile[]>

export const emptySfxLibrary = (): SfxLibrary => Object.fromEntries(SFX_ROLES.map((r) => [r, []])) as unknown as SfxLibrary

/** The owner's pack lives next to the studio folder, in `Tiktok Videos/sfx-nls`. */
export const DEFAULT_SFX_DIR = path.resolve(STUDIO_DIR, '..', 'sfx-nls')

export function sfxDir(env: Record<string, string | undefined> = process.env): string {
  if (env.STUDIO_SFX_DIR) return env.STUDIO_SFX_DIR
  return env.STUDIO_ROOT ? path.join(env.STUDIO_ROOT, 'sfx-nls') : DEFAULT_SFX_DIR
}

const bare = (name: string) => name.length > 0 && name.length < 200 && !/[\\/]/.test(name) && !name.includes('..')
const isFile = (file: string) => stat(file).then((s) => s.isFile()).catch(() => false)

async function readCatalog(): Promise<SfxCatalog | null> {
  return readFile(new URL('./sfx.json', import.meta.url), 'utf8')
    .then((t) => JSON.parse(t) as SfxCatalog)
    .catch(() => null)
}

/**
 * The catalogued files that exist in `dir`, per role. A missing dir, catalog or file only shrinks
 * the library — rendering then goes on with fewer or no sound effects, it never fails.
 */
export async function loadSfxLibrary(dir = sfxDir(), catalog?: SfxCatalog): Promise<SfxLibrary> {
  const cat = catalog ?? (await readCatalog())
  const cap = cat?.maxSeconds ?? Infinity
  const entries = await Promise.all(
    SFX_ROLES.map(async (role) => {
      const list = (cat?.roles[role] ?? []).filter((e) => bare(e.file))
      const found = await Promise.all(
        list.map(async (e): Promise<SfxFile | null> =>
          (await isFile(path.join(dir, e.file)))
            ? { path: path.join(dir, e.file), peakDb: e.peakDb, maxSeconds: Math.min(e.maxSeconds ?? SFX_MAX, e.duration ?? Infinity, cap), hit: e.hit ?? 0 }
            : null,
        ),
      )
      return [role, found.filter((f): f is SfxFile => f !== null)] as const
    }),
  )
  return Object.fromEntries(entries) as SfxLibrary
}
