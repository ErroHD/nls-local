import path from 'node:path'
import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

export const STUDIO_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

export interface Dirs {
  root: string
  media: string
  cache: string
  thumbs: string
  transcripts: string
  jobs: string
  models: string
  projects: string
  output: string
  /** Filled by the user with their own tracks; listed in the dashboard. */
  music: string
  /** Stock clips the worker downloads (mp4); library ids `stock:<file>`. STUDIO_STOCK_DIR overrides. */
  stock: string
  /** Caption font files (Anton, Poppins, Montserrat, Barlow Condensed TTFs). STUDIO_FONTS_DIR overrides. */
  fonts: string
}

export function makeDirs(root = process.env.STUDIO_ROOT ?? path.resolve(STUDIO_DIR, '..'), env: Record<string, string | undefined> = process.env): Dirs {
  return {
    root,
    media: path.join(root, 'media'),
    cache: path.join(root, 'cache'),
    thumbs: path.join(root, 'cache', 'thumbs'),
    transcripts: path.join(root, 'cache', 'transcripts'),
    // several Studios on one STUDIO_ROOT (render server): each keeps its own render work folder, because
    // the start-up sweep empties it
    jobs: path.join(root, 'cache', env.STUDIO_INSTANCE ? `jobs-${env.STUDIO_INSTANCE}` : 'jobs'),
    // NLS Local reads the whisper models from its asset pack (STUDIO_MODELS_DIR)
    models: env.STUDIO_MODELS_DIR || path.join(root, 'models'),
    projects: path.join(root, 'data', 'projects'),
    output: path.join(root, 'output'),
    music: env.STUDIO_MUSIC_DIR || path.join(root, 'musik'),
    stock: env.STUDIO_STOCK_DIR || path.join(root, 'media', 'stock'),
    fonts: env.STUDIO_FONTS_DIR || path.join(root, 'fonts'),
  }
}

export async function ensureDirs(dirs: Dirs): Promise<void> {
  await Promise.all(Object.values(dirs).map((d) => mkdir(d, { recursive: true })))
}
