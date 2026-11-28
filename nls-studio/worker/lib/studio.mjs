import { spawn } from 'node:child_process'
import { existsSync, openSync, closeSync } from 'node:fs'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { UserError } from './select.mjs'

/**
 * HTTP client for the local TikTok Studio (Express on 127.0.0.1:5180). With `ident` (NLS Local: STUDIO_IDENT, the name
 * the local server gave its Studio) only that Studio counts as healthy: another install's Studio on the same port is
 * never used (2026-11-28: the worker rendered through a foreign Studio and logged "Studio lief schon").
 */
export function createStudio(baseUrl, { ident = '' } = {}) {
  async function call(p, init = {}, timeoutMs = 30_000) {
    let res
    try {
      res = await fetch(`${baseUrl}${p}`, {
        ...init,
        headers: init.body ? { 'Content-Type': 'application/json', ...(init.headers ?? {}) } : init.headers,
        signal: AbortSignal.timeout(timeoutMs),
      })
    } catch (err) {
      if (err?.name === 'TimeoutError') throw new UserError('Studio antwortet nicht')
      throw new UserError('Studio nicht erreichbar')
    }
    const text = await res.text()
    let body = null
    try {
      body = text ? JSON.parse(text) : null
    } catch {
      body = null
    }
    // The Studio's own errors are short German sentences ({ error }); pass them through.
    if (!res.ok) throw new UserError(body?.error || `Studio-Fehler ${res.status}`)
    return body
  }

  /** { up, ours, info }: something answers, it is our Studio, and what it says about itself. */
  async function probe() {
    try {
      const r = await fetch(`${baseUrl}/api/health`, { signal: AbortSignal.timeout(3000) })
      const info = r.ok ? await r.json() : null
      const up = info?.ok === true
      return { up, ours: up && (!ident || info.ident === ident), info }
    } catch {
      return { up: false, ours: false, info: null }
    }
  }

  return {
    probe,
    async healthy() {
      return (await probe()).ours
    },
    // The first listing of a folder asks Drive for every file size; give it time.
    // force=1 skips the Studio's 10-minute listing cache, so new Drive material is used at once.
    library: (folder, force = false) => call(`/api/library/${folder}${force ? '?force=1' : ''}`, {}, 5 * 60_000),
    download: (ids) => call('/api/download', { method: 'POST', body: JSON.stringify({ ids }) }),
    music: () => call('/api/music'),
    createProject: (name, format) => call('/api/projects', { method: 'POST', body: JSON.stringify({ name, format }) }),
    updateProject: (id, edits) => call(`/api/projects/${id}`, { method: 'PUT', body: JSON.stringify(edits) }),
    getProject: (id) => call(`/api/projects/${id}`),
    analyze: (id) => call(`/api/projects/${id}/analyze`, { method: 'POST', body: '{}' }),
    render: (id) => call(`/api/projects/${id}/render`, { method: 'POST', body: JSON.stringify({ quality: 'final' }) }),
    jobs: () => call('/api/jobs'),
    /** Streams a file the Studio serves (fallback when the output dir is not where we expect it). */
    async fetchFile(url) {
      const res = await fetch(`${baseUrl}${url}`, { signal: AbortSignal.timeout(10 * 60_000) })
      if (!res.ok || !res.body) throw new UserError('Fertiges Video nicht abrufbar')
      return res
    },
  }
}

/** How `npm <args>` is started: through cmd.exe on Windows (npm is a .cmd shim there), directly elsewhere. */
export function npmCommand(args, platform = process.platform) {
  return platform === 'win32' ? ['cmd.exe', ['/d', '/s', '/c', `npm ${args}`]] : ['npm', args.split(/\s+/).filter(Boolean)]
}

/** Runs `npm <args>`. Resolves with the exit code (or returns the detached child). */
function npm(args, { cwd, logFile, detached }) {
  const fd = openSync(logFile, 'a')
  const [cmd, argv] = npmCommand(args)
  const child = spawn(cmd, argv, {
    cwd,
    detached,
    stdio: ['ignore', fd, fd],
    windowsHide: true,
  })
  closeSync(fd)
  if (detached) {
    child.unref()
    return child
  }
  return new Promise((resolve, reject) => {
    child.on('error', reject)
    child.on('close', (code) => resolve(code))
  })
}

export function studioBuilt(studioDir) {
  return existsSync(path.join(studioDir, 'dist', 'index.html'))
}

/**
 * Makes sure the Studio answers on /api/health; builds and starts it once if needed.
 * With STUDIO_EXTERNAL=1 (render server: systemd runs one Studio per worker) it only waits for it.
 */
export async function ensureStudio(studio, { studioDir, tmpDir, log, startTimeoutMs = 180_000, external = process.env.STUDIO_EXTERNAL === '1', pollMs = 2000 }) {
  if (await studio.healthy()) return 'lief schon'
  // a Studio answers, but not ours (another install's on our port): never use it, never start a second one there
  const foreign = async () => {
    const p = studio.probe ? await studio.probe() : null
    return p?.up && !p.ours ? p.info : null
  }
  const other = await foreign()
  if (other) log(`Auf dem Studio-Port antwortet ein fremdes Studio${other.root ? ` (${other.root})` : ''}: wird nicht benutzt, warte auf das eigene`)
  if (external || other) {
    if (!other) log('Studio antwortet nicht, warte auf den Dienst (STUDIO_EXTERNAL) …')
    const until = Date.now() + startTimeoutMs
    while (Date.now() < until) {
      await sleep(pollMs)
      if (await studio.healthy()) return 'ist wieder da'
    }
    if (await foreign()) throw new Error('Auf dem Studio-Port läuft ein fremdes Studio (andere Installation), das eigene antwortet nicht')
    throw new Error(`Studio (STUDIO_EXTERNAL) ist nach ${Math.round(startTimeoutMs / 1000)} s nicht erreichbar`)
  }
  if (!existsSync(path.join(studioDir, 'package.json'))) throw new Error(`STUDIO_DIR hat keine package.json`)
  if (!studioBuilt(studioDir)) {
    log('Studio ist nicht gebaut, führe einmal "npm run build" aus …')
    const code = await npm('run build', { cwd: studioDir, logFile: path.join(tmpDir, 'studio-build.log'), detached: false })
    if (code !== 0 || !studioBuilt(studioDir)) throw new Error('Studio-Build fehlgeschlagen, siehe tmp/studio-build.log')
  }
  log('Studio läuft nicht, starte "npm start" (Log: tmp/studio.log) …')
  npm('start', { cwd: studioDir, logFile: path.join(tmpDir, 'studio.log'), detached: true })
  const until = Date.now() + startTimeoutMs
  while (Date.now() < until) {
    await sleep(2000)
    if (await studio.healthy()) return 'gestartet'
  }
  throw new Error(`Studio ist nach ${Math.round(startTimeoutMs / 1000)} s nicht erreichbar, siehe tmp/studio.log`)
}
