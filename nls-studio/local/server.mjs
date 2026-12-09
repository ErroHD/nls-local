// NLS Local: one process for one customer on one computer. Serves the site (dist-local), a small API for it and for
// the render worker, keeps the queue in NLS_HOME/state.json, and runs the TikTok Studio and the worker beside it.
// Bound to 127.0.0.1 only: no login, nothing leaves the computer (except the optional APIs the customer sets up).
//
//   node local/server.mjs        (npm run local builds the site first and starts this)
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { copyFileSync, createReadStream, createWriteStream, existsSync, mkdirSync, openSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { rename, rm, stat } from 'node:fs/promises'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { pipeline } from 'node:stream/promises'
import { ERIK_ROOT, OWNER, REPO, SITE_DIR, STUDIO_APP, TIKTOK_STUDIO, WORKER_DIR, ensureDirs, findPython, layout, readSettings, setHomePointer, studioEnv, workerEnv, writeSettings } from './lib/config.mjs'
import { doctor } from './lib/doctor.mjs'
import { freePort, identity, occupiedMessage, portTaken, siteOccupant } from './lib/ports.mjs'
import { createState } from './lib/state.mjs'
import { ensureInstallId } from '../worker/lib/styledna.mjs'
import { clipCounts } from '../worker/lib/mezz.mjs'
import * as material from './lib/material.mjs'
import * as autotag from './lib/autotag.mjs'
import { sceneOf } from '../worker/lib/clip-match.mjs'
import { withOverlay } from '../worker/lib/data-overlay.mjs'

const L = layout()
const log = (m) => process.stdout.write(`[${new Date().toLocaleTimeString('de-DE')}] ${m}\n`)

// the version the customer installed (nls-kit.json of the exported repo), else the package's
function readVersion() {
  for (const f of [path.join(REPO, 'nls-kit.json'), path.join(STUDIO_APP, 'package.json')]) {
    try {
      const v = JSON.parse(readFileSync(f, 'utf8')).version
      if (v) return String(v)
    } catch {
      /* next */
    }
  }
  return 'dev'
}
const VERSION = readVersion()
// names the Studio this server starts: the worker accepts no other Studio on its port (another install's, an old one)
const IDENT = randomBytes(9).toString('base64url')

// before anything is written: is the port ours to take? (a starter that only asked "does something answer on 5190?"
// sent the customer to another install's page)
{
  const occ = await siteOccupant(L.port, L.home)
  const msg = occupiedMessage(occ, L.port, L.home)
  if (msg) {
    log(msg.text)
    process.exit(msg.code)
  }
}

ensureDirs(L)
// this install's random id (first start = install): its style DNA makes this customer's videos lean their own way
// (worker/lib/styledna.mjs). It stays in NLS_HOME/install-id.json and is never sent anywhere.
// a copy goes into the customer's own eigene/ (backed up with the variations: a new cloud session keeps the DNA)
ensureInstallId(L.home, existsSync(path.join(REPO, 'eigene')) ? { mirror: path.join(REPO, 'eigene', 'stil-dna.json') } : {})
const state = createState(L.state)

// a job left "running" by a crash or a closed window goes back into the queue
const back = state.requeue()
if (back.length) log(`${back.length} Video(s) wieder in die Warteschlange gestellt`)

// his clip database keeps the clip ids of our render PC when it starts from the repo's copy (same cuts, same combos)
for (const f of ['clipinfo.json', 'bright.json']) {
  const src = path.join(ERIK_ROOT, 'data-nls', f)
  const dst = path.join(L.erikData, f)
  if (!existsSync(dst) && existsSync(src)) copyFileSync(src, dst)
}
// the render PC's transcripts per voiceover (Whisper falls back to sampling on some voiceovers and then hears other
// words every run): with the same transcript the same voiceover gives the same cut, captions and graphics
function seed(dirs, dst) {
  mkdirSync(dst, { recursive: true })
  let n = 0
  for (const dir of dirs) {
    let names = []
    try {
      names = readdirSync(dir).filter((f) => f.endsWith('.json'))
    } catch {
      continue
    }
    for (const f of names) {
      if (existsSync(path.join(dst, f))) continue
      copyFileSync(path.join(dir, f), path.join(dst, f))
      n++
    }
  }
  return n
}
seed([L.a.erikWords, path.join(ERIK_ROOT, 'data-nls', 'words'), path.join(ERIK_ROOT, 'data-nls', 'data-nls', 'words')], path.join(L.erikData, 'words'))
// the KI voices' transcripts ship with the program (worker/data/ki-words): the first KI-Story skips faster-whisper
seed([L.a.kiWords, path.join(WORKER_DIR, 'data', 'ki-words')], path.join(L.workerCache, 'ki-words'))

// ---------------------------------------------------------------- child processes (Studio, worker) ---

const PRIORITY = (process.env.NLS_PRIORITY || 'niedrig').toLowerCase()
function lower(child) {
  // renders take every core: below normal keeps the computer usable; ffmpeg, Python and Chrome inherit it
  if (PRIORITY === 'normal' || !child.pid) return
  try {
    os.setPriority(child.pid, os.constants.priority.PRIORITY_BELOW_NORMAL)
  } catch {
    /* not allowed here: runs at normal priority */
  }
}

function logTo(name) {
  return openSync(path.join(L.logs, `${name}.log`), 'a')
}

// NLS_WORKERS=2 (or "workers" in settings.json): two videos render side by side (needs ~16 GB RAM, 8+ cores)
const WORKERS = Math.max(1, Math.min(4, Number(process.env.NLS_WORKERS || readSettings(L.home).workers) || 1))
const workerName = (i) => (i === 0 ? 'lokal' : `lokal-${i + 1}`)
const procs = { studio: null, workers: [], studioPort: L.studioPort }
let quitting = false
const restartWorker = new Set()

/**
 * The Studio's port: NLS_STUDIO_PORT (5192) when nobody is on it, else the next free one. Whatever answers on a taken
 * port is never used (another install's Studio, a leftover): our Studio gets its own port and the worker its address.
 */
async function pickStudioPort() {
  if (!(await portTaken(L.studioPort))) return L.studioPort
  const who = await identity(`http://127.0.0.1:${L.studioPort}/api/health`)
  // an older Studio answers only { ok: true }: still a Studio, just not ours
  const what = who?.app === 'tiktok-studio' || who?.ok === true ? `ein TikTok Studio${who.root ? ` (${who.root})` : ''}, nicht das dieser Installation` : 'ein anderes Programm'
  const p = await freePort(L.studioPort + 1, { avoid: [L.port], tries: 40 })
  if (p == null) throw new Error(`Port ${L.studioPort} ist belegt (${what}) und kein Port bis ${L.studioPort + 40} ist frei`)
  log(`Port ${L.studioPort} ist belegt (${what}): das Studio dieser Installation läuft auf ${p}`)
  return p
}

async function startStudio() {
  const cli = path.join(TIKTOK_STUDIO, 'node_modules', 'tsx', 'dist', 'cli.mjs')
  if (!existsSync(cli)) {
    log('TikTok Studio: Pakete fehlen (im Ordner tiktok-videos/studio einmal "npm ci"), Just Cut geht so nicht')
    return
  }
  let port
  try {
    port = await pickStudioPort()
  } catch (e) {
    log(`TikTok Studio startet nicht: ${e.message}. Neuer Versuch in 30 s`)
    return void setTimeout(startStudio, 30_000)
  }
  if (quitting) return
  const moved = port !== procs.studioPort
  procs.studioPort = port
  const fd = logTo('studio')
  const child = spawn(process.execPath, [cli, 'server/index.ts', '--prod'], { cwd: TIKTOK_STUDIO, env: studioEnv(L, { port, ident: IDENT }), stdio: ['ignore', fd, fd], windowsHide: true })
  lower(child)
  procs.studio = child
  // the workers know the Studio by its address: a new port means new workers (a held job goes back into the queue)
  if (moved) restartWorkersNow()
  child.on('exit', (code) => {
    procs.studio = null
    if (quitting) return
    // 2 = its port was taken in the meantime (pickStudioPort finds another one on the next start)
    log(code === 2 ? `TikTok Studio: Port ${port} wurde belegt, starte auf einem freien Port neu` : `TikTok Studio beendet (${code}), Neustart in 5 s (Log: ${path.join(L.logs, 'studio.log')})`)
    setTimeout(startStudio, code === 2 ? 500 : 5000)
  })
}

function startWorker(i = 0) {
  const settings = readSettings(L.home)
  const python = findPython(L)
  const name = workerName(i)
  const env = { ...workerEnv(L, settings, python, { studioPort: procs.studioPort, studioIdent: IDENT }), WORKER_NAME: name }
  if (i > 0) env.WORKER_TMP = path.join(L.tmp, name)
  // several workers share the cores (thread pools of whisper and ffmpeg filters, lib/cpu.mjs)
  if (WORKERS > 1) env.WORKER_CPUS = String(Math.max(2, Math.floor(os.cpus().length / WORKERS)))
  const child = spawn(process.execPath, [path.join(WORKER_DIR, 'worker.mjs')], { cwd: WORKER_DIR, env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true })
  lower(child)
  procs.workers[i] = child
  const file = createWriteStream(path.join(L.logs, `${name === 'lokal' ? 'worker' : `worker-${i + 1}`}.log`), { flags: 'a' })
  const tag = WORKERS > 1 ? `  worker ${i + 1} | ` : '  worker | '
  for (const s of [child.stdout, child.stderr]) {
    s.on('data', (d) => {
      file.write(d)
      if (!process.env.NLS_QUIET) process.stdout.write(String(d).replace(/^(?=.)/gm, tag))
    })
  }
  child.on('exit', (code) => {
    procs.workers[i] = null
    file.end()
    if (quitting) return
    const again = restartWorker.delete(i)
    if (!again) log(`Worker ${name} beendet (${code}), Neustart in 5 s`)
    // whatever it held goes back into the queue
    state.requeue(name)
    setTimeout(() => startWorker(i), again ? 300 : 5000)
  })
}

/** The Studio moved to another port: every worker restarts at once with its new address. */
function restartWorkersNow() {
  procs.workers.forEach((w, i) => {
    if (!w) return
    restartWorker.add(i)
    w.kill()
  })
}

/** New settings for the worker (Pexels key, plan mode): restart it, but never in the middle of a video. */
function scheduleWorkerRestart() {
  const tick = () => {
    if (!procs.workers.some(Boolean)) return
    if (state.jobs().some((j) => j.status === 'laeuft')) return void setTimeout(tick, 5000)
    procs.workers.forEach((w, i) => {
      if (!w) return
      restartWorker.add(i)
      w.kill()
    })
  }
  tick()
}

// ---------------------------------------------------------------- idle clip warm-up ---
// Storytelling / Viral / KI-Story cut prepared 1080p copies of the library clips (worker/lib/mezz.mjs). Preparing them in
// the job cost 248-717 s of a Storytelling video; while the server is idle one background process prepares them, at idle
// priority with 2 threads, most-used clips first. It pauses (is stopped) when a job waits or runs and resumes where it
// stopped (finished clips are skipped). Machines with 4 cores or fewer keep preparing only what a job needs, as before
// (NLS_CLIP_WARM=1 forces it on, =0 off).
const WARM_IDLE_MS = 20_000
const WARM_ON = process.env.NLS_CLIP_WARM === '1' || (process.env.NLS_CLIP_WARM !== '0' && os.availableParallelism() > 4)
let warmChild = null
let warmIdleSince = Date.now()
let warmDone = ''
let warmErr = 0
function killTree(child) {
  if (process.platform === 'win32') spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' })
  else child.kill()
}
function clipWarmTick() {
  if (!WARM_ON || quitting) return
  const busy = state.jobs().some((j) => j.status === 'laeuft' || j.status === 'wartet')
  if (busy) {
    warmIdleSince = Date.now()
    warmDone = ''
    if (warmChild) killTree(warmChild)
    return
  }
  const left = clipCounts(L.a.anonym, L.mezz)
  const sig = `${left.done}/${left.total}`
  if (warmChild || left.done >= left.total || warmDone === sig || Date.now() - warmIdleSince < WARM_IDLE_MS || warmErr > 3) return
  const child = spawn(process.execPath, [path.join(WORKER_DIR, 'warm-clips.mjs')], { cwd: WORKER_DIR, env: workerEnv(L, readSettings(L.home), findPython(L), { studioPort: procs.studioPort, studioIdent: IDENT }), stdio: 'ignore', windowsHide: true })
  warmChild = child
  try { os.setPriority(child.pid, os.constants.priority.PRIORITY_LOW) } catch { /* normal priority then */ }
  child.on('exit', (code) => {
    warmChild = null
    const now = clipCounts(L.a.anonym, L.mezz)
    // nothing more got prepared (all done, or the rest fails): not again until something changes
    warmDone = `${now.done}/${now.total}`
    warmErr = code === 0 || now.done > left.done ? 0 : warmErr + 1
  })
}
setInterval(clipWarmTick, 5000).unref()

// ---------------------------------------------------------------- material update ---
// New clips/photos/takes from the owner (lib/material.mjs): on start, every hour, and when `nls start` asks
// (POST /api/local/material/check). Only while no video waits or renders; a download in flight is stopped then.
const mat = { on: material.enabled(), running: false, child: null, error: '', last: null, wantAt: Date.now() + 30_000 }
// A Beat-Edit job waits for its material (a delta, <home>/Edit-Paket): it is not handed to the worker and does not
// count as busy, else it would block the very material update it waits for (and fail at once).
const editMaterialMissing = () => !existsSync(path.join(process.env.NLS_EDIT_PAKET || path.join(L.home, 'Edit-Paket'), 'lib', 'words.json'))
// Songs come with the material update too (Sound-Topf <home>/Material/Sounds/<Format>). On a fresh install a video that
// lays a song waits for its format's songs, at most SOUND_WAIT_MS, then goes without (owner 2026-12-09: the first cloud
// videos had no music). The songs load first and even while videos render (lib/material.mjs isSoundFile).
const SOUND_POT = { storytelling: 'Storytelling', justcut: 'JustCut', ki: 'KI-Story', viral: 'Viral', slideshow: 'Slideshow' }
const SOUND_WAIT_MS = 10 * 60_000
const potCache = new Map()
function potEmpty(dir) {
  const hit = potCache.get(dir)
  if (hit && Date.now() - hit.at < 5000) return hit.empty
  let empty = true
  try {
    empty = !readdirSync(path.join(L.home, 'Material', 'Sounds', dir), { recursive: true }).some((f) => /\.(mp3|m4a|wav|aac|ogg)$/i.test(String(f)))
  } catch {}
  potCache.set(dir, { at: Date.now(), empty })
  return empty
}
const waitsForSongs = (j) => mat.on && !mat.soundsDone && SOUND_POT[j.format] && Date.now() - Date.parse(j.created_at) < SOUND_WAIT_MS && potEmpty(SOUND_POT[j.format])
const heldForMaterial = (j) => (j.format === 'edits' && editMaterialMissing()) || waitsForSongs(j)
const jobsBusy = () => state.jobs().some((j) => j.status === 'laeuft' || (j.status === 'wartet' && !heldForMaterial(j)))
async function materialTick() {
  // while songs are still missing the update runs next to the videos (only the songs, see lib/material.mjs)
  if (!mat.on || quitting || mat.running || Date.now() < mat.wantAt || (jobsBusy() && mat.soundsDone)) return
  mat.running = true
  try {
    mat.last = await material.runUpdate({
      home: L.home,
      assets: L.assets,
      busy: () => quitting || jobsBusy(),
      onSpawn: (p) => (mat.child = p),
      onFile: (f) => (mat.soundFile = material.isSoundFile(f.path)),
      log: (line) => console.log(line),
    })
    mat.soundsDone = mat.last.pendingSounds === 0
    potCache.clear()
    mat.error = ''
    if (mat.last.installed) tags.wantAt = 0
    // stopped by a job: try again once it is idle; otherwise the next regular check
    mat.wantAt = Date.now() + (mat.last.pending ? 60_000 : material.CHECK_EVERY_MS)
  } catch (e) {
    mat.error = e.message
    mat.wantAt = Date.now() + 30 * 60_000
  } finally {
    mat.child = null
    mat.running = false
  }
}
setInterval(() => {
  if (mat.child && (quitting || (jobsBusy() && !mat.soundFile))) killTree(mat.child)
  materialTick()
}, 5000).unref()
// New files without tags (lib/autotag.mjs): tagged with the customer's Anthropic key when there is one, else the
// contact sheets wait in <home>/eigene/tags/OFFEN for the customer's Claude. Only while no video renders.
const tags = { running: false, child: null, wantAt: Date.now() + 60_000, untagged: 0, queued: 0, error: '' }
const shipped = (name) => JSON.parse(readFileSync(new URL(`../worker/data/${name}`, import.meta.url), 'utf8'))
function findUntagged() {
  process.env.NLS_HOME ||= L.home // the overlay layers (worker/lib/data-overlay.mjs) live under NLS_HOME
  return autotag.findUntagged({
    clipDirs: [L.a.anonym],
    photoDirs: [L.a.fotos, L.material.fotos],
    scenes: withOverlay('clip-scenes.json', shipped('clip-scenes.json')),
    photos: withOverlay('slide-photos.json', shipped('slide-photos.json')),
    sceneOf,
  })
}
async function tagTick() {
  if (!mat.on || quitting || tags.running || Date.now() < tags.wantAt || jobsBusy()) return
  tags.running = true
  try {
    const key = readSettings(L.home).anthropicKey || process.env.ANTHROPIC_API_KEY || ''
    const r = await autotag.runTagging({ home: L.home, find: findUntagged, key, busy: () => quitting || jobsBusy(), log: (m) => console.log(m) })
    tags.untagged = r.untagged - r.tagged
    tags.queued = r.queued
    tags.error = r.failed ? `${r.failed} Dateien konnten nicht getaggt werden` : ''
    tags.wantAt = Date.now() + (r.tagged && r.untagged > r.tagged ? 10_000 : r.failed ? 30 * 60_000 : 10 * 60_000)
  } catch (e) {
    tags.error = e.message
    tags.wantAt = Date.now() + 30 * 60_000
  } finally {
    tags.running = false
  }
}
setInterval(tagTick, 15_000).unref()
function materialStatus() {
  const s = material.readState(L.home)
  return { enabled: mat.on, running: mat.running, newClips: s.newClips ?? 0, pending: mat.last?.pending ?? 0, lastCheck: s.lastCheck ?? null, error: mat.error || null, untagged: tags.untagged, tagQueue: tags.queued, tagError: tags.error || null }
}

function stopAll() {
  if (warmChild) killTree(warmChild)
  if (mat.child) killTree(mat.child)
  quitting = true
  for (const p of [procs.studio, ...procs.workers]) {
    if (!p?.pid) continue
    try {
      if (process.platform === 'win32') spawn('taskkill', ['/PID', String(p.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' })
      else p.kill('SIGTERM')
    } catch {
      /* gone already */
    }
  }
  state.requeue()
  state.flush()
}

// ---------------------------------------------------------------- HTTP helpers ---

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.woff': 'font/woff', '.mp4': 'video/mp4', '.zip': 'application/zip', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8' }

function send(res, status, body, headers = {}) {
  const json = typeof body !== 'string' && !Buffer.isBuffer(body)
  res.writeHead(status, { 'Content-Type': json ? 'application/json; charset=utf-8' : 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', ...headers })
  res.end(json ? JSON.stringify(body ?? null) : body)
}
const fail = (res, status, error) => send(res, status, { error })

async function readJson(req, limit = 4 * 1024 * 1024) {
  let size = 0
  const chunks = []
  for await (const c of req) {
    size += c.length
    if (size > limit) throw Object.assign(new Error('Anfrage zu groß'), { status: 413 })
    chunks.push(c)
  }
  if (!chunks.length) return {}
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw Object.assign(new Error('Ungültiges JSON'), { status: 400 })
  }
}

/** A path inside `root`, or null when it would leave it. */
function inside(root, rel) {
  const p = path.resolve(root, rel)
  return p === root || p.startsWith(root + path.sep) ? p : null
}

/** Streams a file with Range support (the video player seeks). */
async function serveFile(req, res, file, { download = false, cache = 'no-cache' } = {}) {
  let st
  try {
    st = await stat(file)
    if (!st.isFile()) throw new Error('kein File')
  } catch {
    return fail(res, 404, 'Datei nicht gefunden')
  }
  const type = TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream'
  const headers = { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Cache-Control': cache }
  if (download) headers['Content-Disposition'] = `attachment; filename*=UTF-8''${encodeURIComponent(path.basename(file))}`
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '')
  if (m && (m[1] || m[2])) {
    let start = m[1] ? Number(m[1]) : st.size - Number(m[2])
    let end = m[1] && m[2] ? Number(m[2]) : st.size - 1
    start = Math.max(0, start)
    end = Math.min(end, st.size - 1)
    if (start > end) {
      res.writeHead(416, { 'Content-Range': `bytes */${st.size}` })
      return res.end()
    }
    res.writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${st.size}`, 'Content-Length': end - start + 1 })
    if (req.method === 'HEAD') return res.end()
    return pipeline(createReadStream(file, { start, end }), res).catch(() => undefined)
  }
  res.writeHead(200, { ...headers, 'Content-Length': st.size })
  if (req.method === 'HEAD') return res.end()
  return pipeline(createReadStream(file), res).catch(() => undefined)
}

// ---------------------------------------------------------------- the customer's material ---

const KINDS = {
  justcut: { dir: L.material.justcut, re: /\.(mov|mp4|m4v|webm|mkv)$/i, label: 'Just-Cut-Takes' },
  fotos: { dir: L.material.fotos, re: /\.(jpe?g|png|heic|heif|webp)$/i, label: 'Fotos' },
  audios: { dir: L.material.audios, re: /\.(m4a|mp3|wav|aac|mp4)$/i, label: 'Voiceovers' },
}
const DRIVE_NAME = /^([A-Za-z0-9_-]{10,})__(.+)$/

function listDir(dir, re) {
  let names = []
  try {
    names = readdirSync(dir)
  } catch {
    return []
  }
  return names
    .filter((n) => re.test(n) && !n.startsWith('.'))
    .map((n) => {
      const st = statSync(path.join(dir, n), { throwIfNoEntry: false })
      return st?.isFile() ? { file: n, name: DRIVE_NAME.exec(n)?.[2] ?? n, size: st.size, modified: st.mtime.toISOString() } : null
    })
    .filter(Boolean)
    .sort((a, b) => b.modified.localeCompare(a.modified))
}

function library() {
  const own = Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [k, listDir(v.dir, v.re)]))
  const pack = {
    clips: listDir(L.a.anonym, KINDS.justcut.re).length,
    audios: listDir(L.a.audios, KINDS.audios.re).length,
    fotos: listDir(L.a.fotos, KINDS.fotos.re).length,
    kiAudios: listDir(L.a.kiAudios, /\.(mp3|m4a|wav)$/i).length,
  }
  return { own, pack, dirs: Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [k, v.dir])), assets: L.assets }
}

/** Upload: the raw body is written next to the target as .part and renamed when complete. */
async function upload(req, res, kind, name) {
  const k = KINDS[kind]
  if (!k) return fail(res, 404, 'Unbekannter Bereich')
  const clean = String(name ?? '').replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').replace(/\s+/g, ' ').trim().slice(0, 120)
  if (!clean || !k.re.test(clean)) return fail(res, 400, `Dateityp passt nicht zu ${k.label}`)
  mkdirSync(k.dir, { recursive: true })
  // an id in the Drive naming: the Studio and the catalogues treat it like every other library file
  const id = `u${randomBytes(12).toString('base64url').replace(/[^A-Za-z0-9]/g, 'x').slice(0, 15)}`
  const dest = path.join(k.dir, `${id}__${clean}`)
  const part = `${dest}.part`
  try {
    await pipeline(req, createWriteStream(part))
    await rename(part, dest)
  } catch (e) {
    await rm(part, { force: true })
    return fail(res, 500, `Upload abgebrochen (${e.message})`)
  }
  const st = statSync(dest)
  log(`Material: ${k.label} + ${clean} (${(st.size / 1e6).toFixed(1)} MB)`)
  if (kind === 'fotos') tags.wantAt = 0
  return send(res, 200, { file: path.basename(dest), name: clean, size: st.size, modified: st.mtime.toISOString() })
}

// ---------------------------------------------------------------- settings ---

const hint = (v) => (typeof v === 'string' && v.length > 4 ? `…${v.slice(-4)}` : '')
function publicSettings() {
  const s = readSettings(L.home)
  return {
    name: s.name ?? '',
    anthropic: { set: Boolean(s.anthropicKey || process.env.ANTHROPIC_API_KEY), hint: hint(s.anthropicKey) || (process.env.ANTHROPIC_API_KEY ? 'aus der Umgebung' : '') },
    pexels: { set: Boolean(s.pexelsKey), hint: hint(s.pexelsKey) },
    planMode: s.planMode ?? 'claude',
    planWaitMin: Number(s.planWaitMin) > 0 ? Number(s.planWaitMin) : 20,
    director_model: s.director_model ?? 'opus-low-batch',
    home: L.home,
    nextHome: s.nextHome ?? '',
    assets: L.assets,
    videos: L.videos,
    plans: L.plans,
    python: findPython(L) ?? '',
  }
}

function saveSettings(patch) {
  const s = readSettings(L.home)
  let worker = false
  if (typeof patch.name === 'string') s.name = patch.name.trim().slice(0, 60)
  if (typeof patch.anthropicKey === 'string') {
    s.anthropicKey = patch.anthropicKey.trim()
    if (!s.anthropicKey) delete s.anthropicKey
  }
  if (typeof patch.pexelsKey === 'string') {
    s.pexelsKey = patch.pexelsKey.trim()
    if (!s.pexelsKey) delete s.pexelsKey
    worker = true
  }
  if (patch.planMode === 'claude' || patch.planMode === 'regeln') {
    s.planMode = patch.planMode
    worker = true
  }
  if (Number(patch.planWaitMin) > 0) {
    s.planWaitMin = Math.min(240, Math.round(Number(patch.planWaitMin)))
    worker = true
  }
  if (['opus-low-batch', 'opus-low', 'opus', 'sonnet-batch', 'sonnet', 'haiku'].includes(patch.director_model)) s.director_model = patch.director_model
  if (typeof patch.assets === 'string' && patch.assets.trim()) s.assets = path.resolve(patch.assets.trim())
  if (typeof patch.home === 'string' && patch.home.trim()) {
    const next = path.resolve(patch.home.trim())
    mkdirSync(next, { recursive: true })
    setHomePointer(next)
    s.nextHome = next
  }
  writeSettings(L.home, s)
  if (worker) scheduleWorkerRestart()
  return publicSettings()
}

// ---------------------------------------------------------------- routes ---

let checkCache = null
async function check(fresh) {
  if (!fresh && checkCache && Date.now() - checkCache.at < 60_000) return checkCache.r
  const r = await doctor(L, { slow: false })
  checkCache = { at: Date.now(), r }
  return r
}

/** Who answers here: a starter checks `app` and `home` before it trusts this port (lib/ports.mjs siteOccupant). */
function whoami() {
  return { app: 'nls-local', home: L.home, version: VERSION, port: L.port, studioPort: procs.studioPort, pid: process.pid }
}

function status() {
  const beat = state.lastBeat()
  const jobs = state.jobs()
  return {
    worker: { running: procs.workers.some(Boolean), count: procs.workers.filter(Boolean).length, lastSeen: beat?.at ?? null, current: beat?.current_job ?? null },
    studio: { running: Boolean(procs.studio) },
    // the queue is what waits plus what renders right now ("0 in der Warteschlange" while a video rendered, 2026-11-28)
    clips: { ...clipCounts(L.a.anonym, L.mezz), warming: Boolean(warmChild) },
    material: materialStatus(),
    waiting: jobs.filter((j) => j.status === 'wartet').length,
    running: jobs.filter((j) => j.status === 'laeuft').length,
    plans: jobs.filter((j) => j.status === 'laeuft' && j.plan?.state === 'wartet').map((j) => ({ id: j.id, dump: j.plan.dump, plan: j.plan.plan, until: j.plan.until })),
  }
}

async function deleteJob(id) {
  const j = state.fullJob(id)
  if (!j) return false
  if (j.status === 'laeuft') throw Object.assign(new Error('Das Video wird gerade gerendert'), { status: 409 })
  if (j.storage_path) {
    const base = j.storage_path.replace(/\.(mp4|zip)$/, '')
    for (const ext of ['mp4', 'zip', 'jpg', 'png']) {
      const f = inside(L.videos, `${base}.${ext}`)
      if (f) await rm(f, { force: true })
    }
  }
  state.remove(id)
  return true
}

async function api(req, res, url) {
  const p = url.pathname
  const m = req.method
  // --- the site
  if (p === '/api/local/whoami' && m === 'GET') return send(res, 200, whoami())
  if (p === '/api/local/jobs' && m === 'GET') return send(res, 200, state.jobs())
  if (p === '/api/local/jobs' && m === 'POST') {
    const b = await readJson(req)
    if (b.format === 'edits' && editMaterialMissing()) mat.wantAt = 0 // fetch the edit material now; the job waits for it
    if (SOUND_POT[b.format] && !mat.soundsDone && potEmpty(SOUND_POT[b.format])) mat.wantAt = 0 // same for the songs
    return send(res, 200, state.create(b, OWNER))
  }
  let r = /^\/api\/local\/jobs\/([\w-]+)$/.exec(p)
  if (r && m === 'DELETE') return (await deleteJob(r[1])) ? send(res, 200, { ok: true }) : fail(res, 404, 'Video nicht gefunden')
  if (p === '/api/local/urls' && m === 'POST') {
    // the links of many files at once; a file that is not there (a still that was not made) is ""
    const { paths = [] } = await readJson(req)
    const out = {}
    for (const rel of paths.slice(0, 5000).map(String)) {
      const f = inside(L.videos, rel)
      out[rel] = f && existsSync(f) ? `/files/${rel.split('/').map(encodeURIComponent).join('/')}` : ''
    }
    return send(res, 200, out)
  }
  if (p === '/api/local/settings' && m === 'GET') return send(res, 200, publicSettings())
  if (p === '/api/local/settings' && m === 'PUT') return send(res, 200, saveSettings(await readJson(req)))
  if (p === '/api/local/library' && m === 'GET') return send(res, 200, library())
  r = /^\/api\/local\/library\/(\w+)$/.exec(p)
  if (r && m === 'PUT') return upload(req, res, r[1], url.searchParams.get('name'))
  r = /^\/api\/local\/library\/(\w+)\/(.+)$/.exec(p)
  if (r && m === 'DELETE') {
    const k = KINDS[r[1]]
    const f = k ? inside(k.dir, decodeURIComponent(r[2])) : null
    if (!f || path.dirname(f) !== k.dir) return fail(res, 404, 'Datei nicht gefunden')
    await rm(f, { force: true })
    return send(res, 200, { ok: true })
  }
  if (p === '/api/local/status' && m === 'GET') return send(res, 200, status())
  if (p === '/api/local/material/check' && m === 'POST') {
    mat.wantAt = 0
    return send(res, 202, { ok: true, enabled: mat.on })
  }
  // measured minutes per format on this computer (median of the last runs): the site's ETA
  if (p === '/api/local/timings' && m === 'GET') return send(res, 200, { kinds: state.timings(), planMode: readSettings(L.home).planMode ?? 'claude' })
  if (p === '/api/local/check' && m === 'GET') return send(res, 200, await check(url.searchParams.get('fresh') === '1'))

  // --- the worker (lib/localdb.mjs)
  if (p === '/api/worker/ping') return send(res, 200, { ok: true })
  if (p === '/api/worker/claim' && m === 'POST') return send(res, 200, state.claim(String((await readJson(req)).worker || 'lokal'), { hold: heldForMaterial }))
  r = /^\/api\/worker\/jobs\/([\w-]+)$/.exec(p)
  if (r && m === 'GET') return send(res, 200, state.fullJob(r[1]))
  if (r && m === 'PATCH') {
    const b = await readJson(req)
    return send(res, 200, { ok: state.update(r[1], String(b.worker || ''), b.patch) })
  }
  if (p === '/api/worker/requeue' && m === 'POST') return send(res, 200, { ids: state.requeue(String((await readJson(req)).worker || 'lokal')) })
  if (p === '/api/worker/usage' && m === 'GET') return send(res, 200, state.usage())
  if (p === '/api/worker/combos' && m === 'POST') return state.claimCombo(await readJson(req)) ? send(res, 200, { ok: true }) : fail(res, 409, 'duplicate key value violates unique constraint "studio_used_combos_pkey"')
  if (p === '/api/worker/combos/release' && m === 'POST') {
    const b = await readJson(req)
    state.releaseCombos(String(b.job_id), String(b.keep ?? ''))
    return send(res, 200, { ok: true })
  }
  if (p === '/api/worker/combos/seed' && m === 'POST') {
    state.seedCombos((await readJson(req, 64 * 1024 * 1024)).rows)
    return send(res, 200, { ok: true })
  }
  if (p === '/api/worker/used-material' && m === 'POST') return send(res, 200, state.usedMaterial(String((await readJson(req)).who ?? '')))
  if (p === '/api/worker/heartbeat' && m === 'POST') {
    state.beat(await readJson(req))
    return send(res, 200, { ok: true })
  }
  return fail(res, 404, 'Unbekannte Anfrage')
}

const ALLOWED_HOSTS = new Set([`127.0.0.1:${L.port}`, `localhost:${L.port}`, `[::1]:${L.port}`])

const server = http.createServer(async (req, res) => {
  try {
    // DNS rebinding: only our own host names; a page elsewhere cannot read or change anything here
    if (!ALLOWED_HOSTS.has(String(req.headers.host ?? '').toLowerCase())) return fail(res, 403, 'Nur lokal erreichbar')
    const url = new URL(req.url ?? '/', `http://${req.headers.host}`)
    if (url.pathname.startsWith('/api/')) {
      // every API call carries this header: a cross-site form or image request cannot set it (CSRF); whoami only
      // reads, so a starter may ask it without one
      if (req.headers['x-nls'] !== '1' && url.pathname !== '/api/local/whoami') return fail(res, 403, 'Fehlender Header')
      return await api(req, res, url)
    }
    if (url.pathname.startsWith('/files/')) {
      if (req.method !== 'GET' && req.method !== 'HEAD') return fail(res, 405, 'Nur lesen')
      const f = inside(L.videos, decodeURIComponent(url.pathname.slice('/files/'.length)))
      if (!f) return fail(res, 404, 'Datei nicht gefunden')
      return serveFile(req, res, f, { download: url.searchParams.get('download') === '1' })
    }
    // the site: hashed assets are immutable, everything else falls back to index.html (hash routes)
    const rel = decodeURIComponent(url.pathname).replace(/^\/+/, '')
    const f = rel ? inside(SITE_DIR, rel) : null
    if (f && existsSync(f) && statSync(f).isFile()) return serveFile(req, res, f, { cache: rel.startsWith('assets/') ? 'public, max-age=31536000, immutable' : 'no-cache' })
    const index = path.join(SITE_DIR, 'index.html')
    if (!existsSync(index)) return send(res, 503, 'Die Seite ist nicht gebaut: "npm run local" ausführen.')
    return serveFile(req, res, index)
  } catch (e) {
    if (!res.headersSent) fail(res, e.status ?? 500, e.status ? e.message : 'Interner Fehler')
    if (!e.status) log(`Fehler: ${e.stack ?? e.message}`)
  }
})

server.on('error', async (e) => {
  if (e.code === 'EADDRINUSE') {
    // taken between the check above and now: say by whom
    const msg = occupiedMessage(await siteOccupant(L.port, L.home), L.port, L.home)
    log(msg?.text ?? `Port ${L.port} ist belegt: NLS_PORT auf einen freien Port setzen.`)
    process.exit(msg?.code ?? 2)
  }
  log(`Server-Fehler: ${e.message}`)
  process.exit(1)
})

server.listen(L.port, '127.0.0.1', () => {
  log(`NLS Local ${VERSION} läuft: http://127.0.0.1:${L.port}`)
  log(`Ordner: ${L.home}  ·  Assets: ${L.assets}`)
  if (process.env.NLS_NO_RENDER === '1') return log('NLS_NO_RENDER=1: Studio und Worker bleiben aus')
  // the workers start once the Studio's port is known (they get its address and name)
  void startStudio().finally(() => {
    for (let i = 0; i < WORKERS; i++) setTimeout(() => startWorker(i), i * 2000)
  })
})

for (const sig of ['SIGINT', 'SIGTERM', 'SIGBREAK', 'SIGHUP']) {
  process.on(sig, () => {
    log('Beende NLS Local …')
    stopAll()
    setTimeout(() => process.exit(0), 300)
  })
}
process.on('exit', () => {
  if (!quitting) stopAll()
})
