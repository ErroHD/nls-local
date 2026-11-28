// Prepares every library clip once for fast cutting (lib/mezz.mjs). Run after new clips arrive, and once on
// every new render server:  node prepare-clips.mjs
import { readFileSync } from 'node:fs'
import { cpus } from 'node:os'
import path from 'node:path'
import { ensureMezz } from './lib/mezz.mjs'
import { TIKTOK_DIR } from './lib/paths.mjs'

const root = process.env.ERIK_ROOT || path.join(TIKTOK_DIR, 'erik-editor')
const info = JSON.parse(readFileSync(path.join(root, 'data-nls', 'clipinfo.json'), 'utf8'))
const t0 = Date.now()
const r = await ensureMezz(Object.keys(info), { clipsDir: path.join(root, 'clips-nls'), mezzDir: path.join(root, 'clips-mezz'), info, par: Math.max(2, Math.floor(cpus().length / 4)), log: console.log })
console.log(`fertig: ${r.made} vorbereitet, ${r.failed} übersprungen, ${Math.round((Date.now() - t0) / 1000)} s`)
