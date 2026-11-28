#!/usr/bin/env node
// Bedienung von NLS Local ohne Browser (für Claude, vor allem in der Cloud-Sitzung am Handy). Spricht mit dem lokalen
// Server (nls-studio/local, nur 127.0.0.1) über dieselbe API wie die Seite.
//
//   node install/nls.mjs start                     Server + Studio + Worker im Hintergrund starten (Log: <NLS>/logs)
//   node install/nls.mjs stop
//   node install/nls.mjs status                    Warteschlange und fertige Videos
//   node install/nls.mjs neu <format> [--titel T] [--quer] [--anzahl N]
//                                                  format: justcut | storytelling | slideshow | viral | ki
//   node install/nls.mjs warten [--max-min 9]      bis alle Videos fertig sind; Exit 10 = ein Videoplan wartet auf Claude
//   node install/nls.mjs liefern [...]             fertige Videos aufs Handy (siehe install/deliver.mjs)
//   node install/nls.mjs eingang                   eigene Takes/Fotos/Audios vom Handy holen (siehe install/inbox.mjs)
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdirSync, openSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fail, nlsHome, ok, ROOT, say, warn } from './lib/common.mjs'

const PORT = Number(process.env.NLS_PORT) || 5190
const BASE = `http://127.0.0.1:${PORT}`
const HOME = nlsHome()
const LOGS = path.join(HOME, 'logs')
const PIDFILE = path.join(LOGS, 'nls-local.pid')
const FORMATS = ['justcut', 'storytelling', 'slideshow', 'viral', 'ki']
const [cmd = 'status', ...rest] = process.argv.slice(2)
const opt = (f, d = null) => (rest.includes(f) ? rest[rest.indexOf(f) + 1] : d)

async function api(p, init) {
  const r = await fetch(`${BASE}${p}`, { ...init, headers: { 'content-type': 'application/json', 'x-nls': '1' /* the server's CSRF guard wants it */ }, signal: AbortSignal.timeout(15_000) })
  if (!r.ok) throw new Error(`${p}: HTTP ${r.status} ${await r.text()}`)
  return r.json()
}
const up = () => api('/api/local/status').then(() => true, () => false)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/**
 * The Claude cloud runs everything as root, and Chrome refuses to start as root without --no-sandbox. Puppeteer honours
 * PUPPETEER_EXECUTABLE_PATH, so point it at a tiny wrapper that adds the flag (the VM itself is the sandbox there).
 */
function rootChromeWrapper() {
  const real = execFileSync(process.execPath, ['--input-type=module', '-e', "import p from 'puppeteer'; process.stdout.write(p.executablePath())"], { cwd: path.join(ROOT, 'nls-studio'), encoding: 'utf8' }).trim()
  const bin = path.join(HOME, 'bin')
  mkdirSync(bin, { recursive: true })
  const wrapper = path.join(bin, 'chrome-root')
  writeFileSync(wrapper, `#!/bin/sh\nexec "${real}" --no-sandbox "$@"\n`, { mode: 0o755 })
  warn(`läuft als root: Chrome startet über ${wrapper} (--no-sandbox)`)
  return wrapper
}

/** With --open: show the page in the default browser (desktop shortcut "NLS Studio"). */
function opened() {
  if (!rest.includes('--open')) return
  const [cmd, args] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', BASE]] : process.platform === 'darwin' ? ['open', [BASE]] : ['xdg-open', [BASE]]
  try {
    spawn(cmd, args, { detached: true, stdio: 'ignore', windowsHide: true }).on('error', () => {}).unref()
  } catch {
    /* no browser (cloud): the link above is enough */
  }
}

async function start() {
  if (await up()) return opened(ok(`läuft schon: ${BASE}`))
  mkdirSync(LOGS, { recursive: true })
  const log = path.join(LOGS, 'nls-local.log')
  const fd = openSync(log, 'a')
  const venvPy = path.join(HOME, 'venv', process.platform === 'win32' ? 'Scripts\\python.exe' : 'bin/python')
  const env = { ...process.env }
  if (!env.NLS_PYTHON && existsSync(venvPy)) env.NLS_PYTHON = venvPy
  if (process.getuid?.() === 0 && !env.PUPPETEER_EXECUTABLE_PATH) env.PUPPETEER_EXECUTABLE_PATH = rootChromeWrapper()
  const p = spawn(process.execPath, ['local/run.mjs'], { cwd: path.join(ROOT, 'nls-studio'), env, detached: true, stdio: ['ignore', fd, fd], windowsHide: true })
  writeFileSync(PIDFILE, String(p.pid))
  p.unref()
  say(`Starte NLS Local (Log: ${log}) ...`)
  for (let i = 0; i < 120; i++) {
    await sleep(2500)
    if (await up()) return opened(ok(`läuft: ${BASE}`))
    try {
      process.kill(p.pid, 0)
    } catch {
      fail(`NLS Local hat sich beendet. Letzte Zeilen im Log:\n${readFileSync(log, 'utf8').split('\n').slice(-25).join('\n')}`)
    }
  }
  fail(`Server antwortet nach 5 Minuten nicht. Log: ${log}`)
}

function stop() {
  if (!existsSync(PIDFILE)) return warn('keine PID-Datei: läuft vermutlich nicht (oder wurde anders gestartet)')
  const pid = Number(readFileSync(PIDFILE, 'utf8'))
  try {
    if (process.platform === 'win32') spawn('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' })
    else process.kill(-pid, 'SIGTERM')
    ok('gestoppt')
  } catch {
    warn('Prozess lief nicht mehr')
  }
  rmSync(PIDFILE, { force: true })
}

const line = (j) => `${j.id.slice(0, 8)}  ${j.format.padEnd(12)} ${String(j.status).padEnd(10)} ${String(j.progress ?? 0).padStart(3)}%  ${j.title || ''}${j.message ? `  (${j.message})` : ''}${j.storage_path ? `\n          -> ${path.join(HOME, 'Videos', j.storage_path)}` : ''}`

function waitingPlans() {
  const dir = path.join(HOME, 'Pläne')
  if (!existsSync(dir)) return []
  const files = new Set(readdirSync(dir))
  return [...files].filter((f) => f.endsWith('.dump.json') && !files.has(f.replace('.dump.json', '.plan.json'))).map((f) => path.join(dir, f))
}

async function status() {
  if (!(await up())) fail('NLS Local läuft nicht. Starten: node install/nls.mjs start', 2)
  const jobs = await api('/api/local/jobs')
  if (!jobs.length) say('Noch keine Videos.')
  for (const j of jobs) say(line(j))
  for (const p of waitingPlans()) say(`WARTET AUF PLAN: ${p}`)
  return jobs
}

async function neu() {
  const format = rest[0]
  if (!FORMATS.includes(format)) fail(`Format fehlt oder falsch. Möglich: ${FORMATS.join(', ')}`)
  if (!(await up())) await start()
  const n = Math.max(1, Math.min(20, Number(opt('--anzahl', 1))))
  for (let i = 0; i < n; i++) {
    const j = await api('/api/local/jobs', { method: 'POST', body: JSON.stringify({ format, title: opt('--titel', ''), orientation: rest.includes('--quer') ? 'landscape' : 'portrait' }) })
    ok(`in der Warteschlange: ${j.id.slice(0, 8)} ${format}`)
  }
}

const DONE = new Set(['fertig', 'done', 'fehler', 'failed', 'error', 'abgebrochen', 'cancelled'])

async function warten() {
  const until = Date.now() + Number(opt('--max-min', 9)) * 60_000
  let last = ''
  while (Date.now() < until) {
    const jobs = await api('/api/local/jobs')
    const open = jobs.filter((j) => !DONE.has(String(j.status)))
    const now = open.map((j) => `${j.id.slice(0, 8)} ${j.status} ${j.progress ?? 0}%`).join(' | ')
    if (now !== last) say(`${new Date().toLocaleTimeString('de-DE')}  ${now || 'alles fertig'}`)
    last = now
    const plans = waitingPlans()
    if (plans.length) {
      say(`\nWARTET AUF PLAN (Skill plan-video, nls-studio/local/skills/plan-video.md):\n${plans.join('\n')}`)
      process.exit(10)
    }
    if (!open.length) {
      for (const j of jobs.slice(0, 10)) say(line(j))
      return
    }
    await sleep(10_000)
  }
  say('\nNoch nicht fertig (Zeitlimit dieses Aufrufs). Einfach nochmal: node install/nls.mjs warten')
  process.exit(11)
}

async function main() {
  if (cmd === 'start') return start()
  if (cmd === 'stop') return stop()
  if (cmd === 'status') return status()
  if (cmd === 'neu') return neu()
  if (cmd === 'warten') return warten()
  if (cmd === 'liefern' || cmd === 'eingang') {
    const file = path.join(ROOT, 'install', cmd === 'liefern' ? 'deliver.mjs' : 'inbox.mjs')
    const p = spawn(process.execPath, [file, ...rest], { stdio: 'inherit' })
    return new Promise((r) => p.on('close', (c) => process.exit(c ?? 1)))
  }
  fail(`Unbekannter Befehl "${cmd}". Möglich: start, stop, status, neu, warten, liefern, eingang`)
}

main().catch((e) => fail(e.message))
