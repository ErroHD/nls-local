// NLS Local: where everything lives. One customer, one computer, no Supabase, no server, no Google Drive.
//
//   NLS_HOME    the customer's folder (default ~/NLS): Videos, Material, Pläne, settings, state, caches
//   NLS_ASSETS  the asset pack (default <NLS_HOME>/assets): clip pool, voiceovers, photos, KI voices, sounds,
//               fonts, whisper models (layout: local/ASSETS.md)
//   NLS_PORT    the site (default 5190), always on 127.0.0.1; the TikTok Studio runs on NLS_STUDIO_PORT (5192)
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
export const STUDIO_APP = path.resolve(HERE, '..', '..') // nls-studio
export const REPO = path.resolve(STUDIO_APP, '..')
export const WORKER_DIR = path.join(STUDIO_APP, 'worker')
export const TIKTOK_STUDIO = path.join(REPO, 'tiktok-videos', 'studio')
export const ERIK_ROOT = path.join(REPO, 'tiktok-videos', 'erik-editor')
export const SITE_DIR = path.join(STUDIO_APP, 'dist-local')
export const OWNER = 'lokal'
const POINTER = path.join(os.homedir(), '.nls-local.json')

const isWin = process.platform === 'win32'
export const venvPy = (venv) => path.join(venv, isWin ? 'Scripts' : 'bin', isWin ? 'python.exe' : 'python')

function readJson(file, fallback) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'))
  } catch {
    return fallback
  }
}

/** NLS_HOME: the environment, else the folder chosen in the settings page (~/.nls-local.json), else ~/NLS. */
export function resolveHome(env = process.env) {
  if (env.NLS_HOME) return path.resolve(env.NLS_HOME)
  const p = readJson(POINTER, null)
  return p?.home ? path.resolve(p.home) : path.join(os.homedir(), 'NLS')
}

/** Remembers another NLS folder for the next start (the settings page); the environment still wins. */
export function setHomePointer(home) {
  writeFileSync(POINTER, JSON.stringify({ home: path.resolve(home) }, null, 1))
}

export function readSettings(home) {
  return readJson(path.join(home, 'settings.json'), {})
}

export function writeSettings(home, s) {
  mkdirSync(home, { recursive: true })
  const file = path.join(home, 'settings.json')
  // rename over the old file: a crash never leaves half a settings file
  writeFileSync(`${file}.tmp`, JSON.stringify(s, null, 1))
  renameSync(`${file}.tmp`, file)
}

/** Every path of this install. */
export function layout(env = process.env) {
  const home = resolveHome(env)
  const settings = readSettings(home)
  const assets = path.resolve(env.NLS_ASSETS || settings.assets || path.join(home, 'assets'))
  const work = path.join(home, 'work')
  const cache = path.join(home, 'cache')
  return {
    home,
    assets,
    port: Number(env.NLS_PORT) || 5190,
    studioPort: Number(env.NLS_STUDIO_PORT) || 5192,
    videos: path.join(home, 'Videos'),
    material: { justcut: path.join(home, 'Material', 'JustCut'), fotos: path.join(home, 'Material', 'Fotos'), audios: path.join(home, 'Material', 'Audios') },
    plans: path.join(home, 'Pläne'),
    logs: path.join(home, 'logs'),
    state: path.join(home, 'state.json'),
    history: path.join(home, 'history.json'),
    work,
    cache,
    studioRoot: path.join(work, 'studio'),
    tmp: path.join(work, 'tmp'),
    erikProjects: path.join(work, 'erik-projects'),
    erikData: path.join(cache, 'erik-data'),
    mezz: existsSync(path.join(assets, 'clips-mezz')) ? path.join(assets, 'clips-mezz') : path.join(cache, 'clips-mezz'),
    stock: path.join(cache, 'stock'),
    workerCache: path.join(cache, 'worker'),
    a: {
      anonym: path.join(assets, 'media', 'anonym'),
      audios: path.join(assets, 'media', 'audios'),
      fotos: path.join(assets, 'media', 'fotos'),
      kiAudios: path.join(assets, 'media', 'ki-audios'),
      sfx: path.join(assets, 'sfx-nls'),
      fonts: path.join(assets, 'fonts'),
      musik: path.join(assets, 'musik'),
      models: path.join(assets, 'models'),
      viralSounds: path.join(assets, 'viral-sounds'),
      hf: path.join(assets, 'hf'),
      venv: path.join(assets, 'venv'),
      erikWords: path.join(assets, 'erik-words'),
      kiWords: path.join(assets, 'ki-words'),
    },
  }
}

/**
 * The Python with faster-whisper and OpenCV: NLS_PYTHON, the settings, a venv the installer put in NLS_HOME/venv or the
 * asset pack, or the editor's own .venv (developer checkout). null when none is there.
 */
export function findPython(L, env = process.env) {
  const s = readSettings(L.home)
  const cands = [env.NLS_PYTHON, s.python, venvPy(path.join(L.home, 'venv')), venvPy(L.a.venv), venvPy(path.join(ERIK_ROOT, '.venv'))].filter(Boolean)
  return cands.find((p) => existsSync(p)) ?? null
}

export function ensureDirs(L) {
  for (const d of [L.home, L.videos, ...Object.values(L.material), L.plans, L.logs, L.work, L.cache, L.studioRoot, L.tmp, L.erikProjects, L.erikData, L.stock, L.workerCache]) mkdirSync(d, { recursive: true })
}

/** Environment without anything of our production setup: no Supabase, no Drive folder, no WhatsApp. */
export function cleanEnv(env = process.env) {
  const out = { ...env }
  for (const k of Object.keys(out)) if (/^(SUPABASE_|VITE_SUPABASE|KI_AUDIOS_DRIVE_ID$|WHATSAPP_PC$|WA_|CALENDLY_|DIGISTORE_|STUDIO_EXTERNAL$|STUDIO_INSTANCE$)/.test(k)) delete out[k]
  return out
}

/** Library folders of the TikTok Studio: the customer's own material first, then the asset pack. */
export function studioLibrary(L) {
  return {
    justcut: [L.material.justcut],
    anonym: [L.a.anonym],
    audios: [L.material.audios, L.a.audios],
    fotos: [L.material.fotos, L.a.fotos],
  }
}

/** The Studio's environment; `port` is the one the server picked (lib/ports.mjs), `ident` names this server's Studio. */
export function studioEnv(L, { port = L.studioPort, ident = '' } = {}) {
  return {
    ...cleanEnv(),
    STUDIO_PORT: String(port),
    STUDIO_IDENT: ident,
    STUDIO_ROOT: L.studioRoot,
    STUDIO_LOCAL_LIBRARY: JSON.stringify(studioLibrary(L)),
    STUDIO_MODELS_DIR: L.a.models,
    STUDIO_SFX_DIR: L.a.sfx,
    STUDIO_FONTS_DIR: L.a.fonts,
    STUDIO_MUSIC_DIR: L.a.musik,
    STUDIO_STOCK_DIR: L.stock,
  }
}

/** `studioPort` / `studioIdent`: the Studio this server started; the worker uses no other (lib/studio.mjs healthy). */
export function workerEnv(L, settings, python, { studioPort = L.studioPort, studioIdent = '' } = {}) {
  const e = {
    ...cleanEnv(),
    NLS_LOCAL: '1',
    NLS_HOME: L.home,
    NLS_ASSETS: L.assets,
    NLS_SERVER_URL: `http://127.0.0.1:${L.port}`,
    WORKER_NAME: 'lokal',
    WORKER_TMP: L.tmp,
    WORKER_HISTORY_FILE: L.history,
    WORKER_LOG_DIR: L.logs,
    WORKER_CACHE_DIR: L.workerCache,
    STUDIO_URL: `http://127.0.0.1:${studioPort}`,
    STUDIO_IDENT: studioIdent,
    STUDIO_DIR: TIKTOK_STUDIO,
    STUDIO_ROOT: L.studioRoot,
    STUDIO_EXTERNAL: '1', // the local server runs the Studio
    STUDIO_SFX_DIR: L.a.sfx,
    STUDIO_STOCK_DIR: L.stock,
    ERIK_ROOT,
    ERIK_CLIPS_DIR: L.a.anonym,
    ERIK_DATA_DIR: L.erikData,
    ERIK_MEZZ_DIR: L.mezz,
    ERIK_PROJECTS_DIR: L.erikProjects,
    KI_AUDIO_DIR: L.a.kiAudios,
    KI_FONTS_DIR: L.a.fonts, // KI-Story captions (Poppins, Barlow, Anton) from the pack
    NLS_VIRAL_SOUNDS: L.a.viralSounds,
    PYTHONUTF8: '1',
    // npx hyperframes@<version> from the npm cache, without asking the registry first (offline after the first run)
    npm_config_prefer_offline: 'true',
  }
  if (python) e.NLS_PYTHON = python
  // a second Python just for the face tools (OpenCV 4), when the main one has OpenCV 5
  const face = process.env.NLS_FACE_PYTHON || settings.facePython
  if (face) e.NLS_FACE_PYTHON = face
  // the faster-whisper models from the pack, and no update check against huggingface.co
  if (existsSync(path.join(L.a.hf, 'hub'))) Object.assign(e, { HF_HOME: L.a.hf, HF_HUB_OFFLINE: '1' })
  if (settings.pexelsKey) e.PEXELS_API_KEY = settings.pexelsKey
  else delete e.PEXELS_API_KEY
  if ((settings.planMode ?? 'claude') === 'claude') {
    e.NLS_PLAN_DIR = L.plans
    e.NLS_PLAN_WAIT_MIN = String(Number(settings.planWaitMin) > 0 ? Number(settings.planWaitMin) : 20)
  }
  return e
}
