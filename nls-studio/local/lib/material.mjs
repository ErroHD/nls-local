// Automatic material update: new clips, photos and Just Cut takes the owner adds to his Drive folders reach every
// NLS Local without a new pack. The owner's sync job (nls-kit clipsync, GitHub Actions) uploads them as delta files
// to the same Hugging Face dataset as the pack and lists them in <base>/manifest.json under `material`:
//
//   material: { version, updated, deltas: [{ id, created, files: [{ path, size, sha256, url, formats, kind }],
//                                            meta: { "clip-scenes.json": {…}, "clip-exclude.json": {…}, … } }] }
//
// `path` uses the pack layout (nls-studio/local/ASSETS.md): relative to NLS_ASSETS, `home/…` relative to NLS_HOME.
// The server checks on start and every 6 h, downloads while no video renders (curl at idle priority, resumable
// .part files, SHA-256 checked), writes the catalog entries to <NLS_HOME>/material-update/data (merged over
// worker/data by worker/lib/data-overlay.mjs) BEFORE the clip lands, then moves the clip into place. Nothing is ever
// deleted; a file a running job could read is never replaced. Off: NLS_AUTO_MATERIAL=0.
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createReadStream, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export const DEFAULT_BASE = 'https://huggingface.co/datasets/ErroHD/nls-local-assets/resolve/main/v1'
export const CHECK_EVERY_MS = 3600_000 // hourly, like the owner-side clipsync (owner 2026-12-09: new Drive clips must arrive by themselves)
export const enabled = (env = process.env) => env.NLS_AUTO_MATERIAL !== '0'
export const baseUrl = (env = process.env) => (env.NLS_MATERIAL_URL || DEFAULT_BASE).replace(/\/+$/, '')

const VIDEO = /\.(mov|mp4|m4v|mkv|webm)$/i

export const updateDir = (home) => path.join(home, 'material-update')
const stateFile = (home) => path.join(updateDir(home), 'state.json')

export function readState(home) {
  try {
    const s = JSON.parse(readFileSync(stateFile(home), 'utf8'))
    return { installed: {}, meta: [], ...s }
  } catch {
    return { installed: {}, meta: [] }
  }
}
export function writeState(home, s) {
  mkdirSync(updateDir(home), { recursive: true })
  const tmp = `${stateFile(home)}.tmp`
  writeFileSync(tmp, JSON.stringify(s, null, 1))
  renameSync(tmp, stateFile(home))
}

/** Where a pack path lives on this machine (`home/…` = NLS_HOME, the rest NLS_ASSETS); null for anything unsafe. */
export function localPath(rel, { home, assets }) {
  const parts = String(rel).split('/')
  if (!rel || parts.some((p) => !p || p === '.' || p === '..') || path.isAbsolute(rel) || /[\\:]/.test(rel)) return null
  return parts[0] === 'home' ? path.join(home, ...parts.slice(1)) : path.join(assets, ...parts)
}

/** All delta files of a manifest, oldest delta first; a later delta's file replaces an earlier one with the same path. */
export function deltaFiles(manifest) {
  const byPath = new Map()
  for (const d of manifest?.material?.deltas ?? []) for (const f of d.files ?? []) byPath.set(f.path, { ...f, delta: d.id })
  return [...byPath.values()]
}

/** Files this machine still needs: not installed with that hash. */
/** Paths installed by an earlier update that no delta of the manifest lists any more. */
export function staleFiles(manifest, state) {
  const now = new Set(deltaFiles(manifest).map((f) => f.path))
  return Object.keys(state.installed ?? {}).filter((p) => !now.has(p))
}

/**
 * Songs and sounds (sound pot, viral package, edit package): small, and without them a video has no music. They come
 * first and load even while a video renders (owner 2026-12-09: videos in a fresh cloud session came without music,
 * because the queue was never idle long enough for the update).
 */
export const isSoundFile = (rel) => /\.(mp3|m4a|wav|aac|ogg)$/i.test(rel)

export function pendingFiles(manifest, state) {
  const all = deltaFiles(manifest).filter((f) => state.installed[f.path] !== f.sha256)
  return [...all.filter((f) => isSoundFile(f.path)), ...all.filter((f) => !isSoundFile(f.path))]
}

/** Catalog entries of all deltas, merged per file (later deltas win), and the ids of the deltas they came from. */
export function mergedMeta(manifest) {
  const out = {}
  const ids = []
  for (const d of manifest?.material?.deltas ?? []) {
    ids.push(d.id)
    for (const [name, entries] of Object.entries(d.meta ?? {})) {
      if (!/^[a-z0-9-]+\.json$/.test(name) || !entries || typeof entries !== 'object') continue
      out[name] = { ...(out[name] ?? {}), ...entries }
    }
  }
  return { files: out, ids }
}

/** Writes the overlay catalogs (data-overlay.mjs reads them). Atomic per file. */
export function writeMeta(home, files) {
  const dir = path.join(updateDir(home), 'data')
  mkdirSync(dir, { recursive: true })
  for (const [name, entries] of Object.entries(files)) {
    const f = path.join(dir, name)
    writeFileSync(`${f}.tmp`, JSON.stringify(entries, null, 1))
    renameSync(`${f}.tmp`, f)
  }
}

export function sha256File(file) {
  return new Promise((resolve, reject) => {
    const h = createHash('sha256')
    createReadStream(file).on('data', (b) => h.update(b)).on('error', reject).on('end', () => resolve(h.digest('hex')))
  })
}

/** curl (honours HTTPS_PROXY, unlike Node's fetch; Windows 10+ ships it) at idle priority. */
function curl(args, { onSpawn } = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn('curl', ['-fsSL', '--retry', '3', '--connect-timeout', '20', ...args], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
    try { os.setPriority(p.pid, os.constants.priority.PRIORITY_LOW) } catch { /* normal priority then */ }
    onSpawn?.(p)
    const out = []
    let err = ''
    p.stdout.on('data', (b) => out.push(b))
    p.stderr.on('data', (b) => (err += b))
    p.on('error', reject)
    p.on('exit', (code) => (code === 0 ? resolve(Buffer.concat(out)) : reject(new Error(`curl ${code}: ${err.trim().slice(0, 200)}`))))
  })
}

export async function fetchManifest(base = baseUrl(), get = (url) => curl([url])) {
  const buf = await get(`${base}/manifest.json`)
  const m = JSON.parse(buf.toString('utf8'))
  if (!m || typeof m !== 'object') throw new Error('manifest.json ist kein Objekt')
  return m
}

/** Resumable download into dest.part (curl -C -), then SHA-256 check and the move into place. */
export async function fetchFile(f, dest, { base = baseUrl(), download, onSpawn } = {}) {
  const part = `${dest}.nlspart`
  mkdirSync(path.dirname(dest), { recursive: true })
  const have = existsSync(part) ? statSync(part).size : 0
  if (have > f.size) rmSync(part, { force: true })
  if (!existsSync(part) || statSync(part).size < f.size) {
    const url = /^https?:\/\//.test(f.url) ? f.url : `${base}/${f.url.split('/').map(encodeURIComponent).join('/')}`
    if (download) await download(url, part)
    else await curl(['-C', '-', '-o', part, url], { onSpawn })
  }
  const size = statSync(part).size
  if (size !== f.size) throw new Error(`${f.path}: ${size} statt ${f.size} Bytes`)
  const sum = await sha256File(part)
  if (sum !== f.sha256) {
    rmSync(part, { force: true })
    throw new Error(`${f.path}: Prüfsumme falsch, wird neu geladen`)
  }
  return part
}

/**
 * One update pass. busy() = a video waits or renders: the pass stops before the next file (a started download is
 * cancelled and resumes next time). Returns { checked, installed, failed, pending, newClips }.
 */
export async function runUpdate({ home, assets, busy = () => false, log = () => {}, fetchJson, download, onSpawn, onFile = () => {}, base = baseUrl() }) {
  const manifest = fetchJson ? await fetchJson() : await fetchManifest(base)
  const state = readState(home)
  // the catalog entries first: a clip that lands before its tags would be cut untagged
  const meta = mergedMeta(manifest)
  if (JSON.stringify(meta.ids) !== JSON.stringify(state.meta)) {
    writeMeta(home, meta.files)
    state.meta = meta.ids
    writeState(home, state)
  }
  // files the team took out of the download (a replaced sound delta, a removed clip) leave this machine too: moved to
  // material-update/entfernt, never deleted
  for (const rel of staleFiles(manifest, state)) {
    const src = localPath(rel, { home, assets })
    try {
      if (src && existsSync(src)) {
        const dest = path.join(updateDir(home), 'entfernt', rel)
        mkdirSync(path.dirname(dest), { recursive: true })
        renameSync(src, dest)
      }
      delete state.installed[rel]
      log(`Material: entfernt ${rel}`)
    } catch (e) {
      log(`Material: ${rel} nicht entfernt (${e.message})`)
    }
  }
  writeState(home, state)
  const todo = pendingFiles(manifest, state)
  let installed = 0
  let failed = 0
  for (const f of todo) {
    const sound = isSoundFile(f.path)
    if (busy() && !sound) break
    onFile(f)
    const dest = localPath(f.path, { home, assets })
    if (!dest || !f.sha256 || !Number.isFinite(f.size)) {
      failed++
      continue
    }
    try {
      if (existsSync(dest) && statSync(dest).size === f.size && (await sha256File(dest)) === f.sha256) {
        state.installed[f.path] = f.sha256
      } else {
        const part = await fetchFile(f, dest, { base, download, onSpawn })
        // a changed file replaces the old one only while nothing renders (a job might have it open); a new song may
        // land any time
        if (busy() && !(sound && !existsSync(dest))) break
        renameSync(part, dest)
        state.installed[f.path] = f.sha256
        state.newClips = (state.newClips ?? 0) + (VIDEO.test(f.path) ? 1 : 0)
        installed++
        log(`Neues Material: ${f.path}`)
      }
      writeState(home, state)
    } catch (e) {
      failed++
      log(`Material-Update ${f.path}: ${e.message}`)
    }
  }
  state.lastCheck = new Date().toISOString()
  state.version = manifest?.material?.version ?? 0
  writeState(home, state)
  const left = pendingFiles(manifest, state)
  return { checked: true, installed, failed, pending: left.length, pendingSounds: left.filter((f) => isSoundFile(f.path)).length, newClips: state.newClips ?? 0 }
}
