// Where the sibling folders of this repo live. Defaults to the repo layout (nls-system/tiktok-videos);
// NLS_TIKTOK_DIR overrides it when the "Tiktok Videos" folder lives somewhere else.
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
export const REPO_ROOT = path.resolve(HERE, '..', '..', '..')
export const TIKTOK_DIR = (process.env.NLS_TIKTOK_DIR || path.join(REPO_ROOT, 'tiktok-videos')).replace(/\\/g, '/')
