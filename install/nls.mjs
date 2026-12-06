#!/usr/bin/env node
// Bedienung von NLS Local ohne Browser (für Claude, vor allem in der Cloud-Sitzung am Handy). Spricht mit dem lokalen
// Server (nls-studio/local, nur 127.0.0.1) über dieselbe API wie die Seite.
//
//   node install/nls.mjs start [--open]            Server + Studio + Worker im Hintergrund starten (Log: <NLS>/logs);
//                                                  prüft, dass auf dem Port wirklich DIESES NLS Local antwortet, sonst
//                                                  nimmt es den nächsten freien Port, merkt ihn sich und nennt die Adresse
//   node install/nls.mjs stop
//   node install/nls.mjs adresse                   die Adresse der Seite (http://127.0.0.1:<port>)
//   node install/nls.mjs status                    Warteschlange und fertige Videos
//   node install/nls.mjs neu <format> [--titel T] [--quer] [--anzahl N]   (--titel = Titel oder Thema)
//                                                  format: justcut | storytelling | slideshow | viral | ki
//                                                  (--anzahl Standard 1; --quer nur Just Cut/Storytelling).
//                                                  Lädt vorher das Material, das dieses Format braucht (Exit 12:
//                                                  lädt noch, nochmal aufrufen); der Rest lädt im Hintergrund.
//   node install/nls.mjs warten [--max-min 9]      bis alle Videos fertig sind; Exit 10 = ein Videoplan wartet auf
//                                                  Claude, Exit 11 = Zeitlimit dieses Aufrufs (einfach nochmal).
//                                                  --max-min 0 = ohne Zeitlimit (für Hintergrund-Aufrufe)
//   node install/nls.mjs liefern --chat            neue fertige Dateien auflisten: Claude schickt sie mit SendUserFile in
//                                                  den Chat (Handy, erste Wahl)
//   node install/nls.mjs liefern [--link]          fertige Videos aufs Handy: Link zum Antippen, ohne GitHub
//                                                  (filebin.net, sonst gofile.io; siehe install/deliver.mjs)
//   node install/nls.mjs liefern --loeschen        die hochgeladenen Videos dort wieder löschen
//   node install/nls.mjs eingang --link URL        eigene Takes/Fotos/Audios von einem Link holen (filebin, Google
//                                                  Drive, Dropbox; siehe install/inbox.mjs)
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, openSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { materialThere, paketDir } from './edit-paket.mjs'
import { fail, nlsHome, ok, ROOT, say, warn } from './lib/common.mjs'

const HOME = nlsHome()
const LOGS = path.join(HOME, 'logs')
const PIDFILE = path.join(LOGS, 'nls-local.pid')
const PORTFILE = path.join(HOME, 'port.json')
const DEFAULT_PORT = 5190
const FORMATS = ['justcut', 'storytelling', 'slideshow', 'viral', 'ki', 'edits']
const [cmd = 'status', ...rest] = process.argv.slice(2)
const opt = (f, d = null) => (rest.includes(f) ? rest[rest.indexOf(f) + 1] : d)

/** Port of this install: NLS_PORT, else the one start saved after a collision, else 5190. */
function savedPort() {
  if (Number(process.env.NLS_PORT)) return { port: Number(process.env.NLS_PORT), fixed: true }
  try {
    const p = JSON.parse(readFileSync(PORTFILE, 'utf8'))
    if (Number(p.port)) return { port: Number(p.port), fixed: false }
  } catch {
    /* none saved */
  }
  return { port: DEFAULT_PORT, fixed: false }
}
let PORT = savedPort().port
const base = () => `http://127.0.0.1:${PORT}`

async function api(p, init, port = PORT) {
  const r = await fetch(`http://127.0.0.1:${port}${p}`, { ...init, headers: { 'content-type': 'application/json', 'x-nls': '1' /* the server's CSRF guard wants it */ }, signal: AbortSignal.timeout(15_000) })
  if (!r.ok) throw new Error(`${p}: HTTP ${r.status} ${await r.text()}`)
  return r.json()
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const samePath = (a, b) => {
  const n = (p) => path.resolve(String(p)).replace(/[\\/]+$/, '')
  return process.platform === 'win32' || process.platform === 'darwin' ? n(a).toLowerCase() === n(b).toLowerCase() : n(a) === n(b)
}

/**
 * Who answers on a port: 'ours' (NLS Local with this NLS_HOME), 'other-nls' (NLS Local of another folder),
 * 'foreign' (some other program), 'none' (nothing listening).
 * Older versions without /api/local/whoami: an answering /api/local/status plus our own PID file count as ours.
 */
export function classify(whoami, statusOk, home) {
  if (whoami && whoami.app === 'nls-local') return whoami.home && samePath(whoami.home, home) ? 'ours' : 'other-nls'
  return statusOk ? 'legacy' : 'foreign'
}

async function identify(port) {
  const busy = !(await portFree(port))
  if (!busy) return 'none'
  let who = null
  try {
    who = await api('/api/local/whoami', undefined, port)
  } catch (e) {
    if (!/HTTP 404/.test(String(e.message))) who = undefined
  }
  const statusOk = await api('/api/local/status', undefined, port).then(() => true, () => false)
  const c = classify(who, statusOk, HOME)
  // remember the PID the server reports, so "stop" also works for a server another starter launched
  if (c === 'ours' && Number(who?.pid) && port === PORT) {
    mkdirSync(LOGS, { recursive: true })
    writeFileSync(PIDFILE, String(who.pid))
  }
  if (c !== 'legacy') return c
  // old server without whoami: only ours if our recorded process still runs
  return pidAlive() ? 'ours' : 'foreign'
}

function pidAlive() {
  if (!existsSync(PIDFILE)) return false
  try {
    process.kill(Number(readFileSync(PIDFILE, 'utf8')), 0)
    return true
  } catch {
    return false
  }
}

/** Something accepts connections on host:port ("localhost" in a browser may be IPv4 or IPv6). */
function answers(port, host) {
  return new Promise((resolve) => {
    const s = net.connect({ port, host })
    const done = (v) => {
      s.destroy()
      resolve(v)
    }
    s.setTimeout(800, () => done(false))
    s.once('connect', () => done(true))
    s.once('error', () => done(false))
  })
}

/** Same rule as the server (nls-studio/local/lib/ports.mjs): free = nobody answers on 127.0.0.1/::1 and it can be bound. */
async function portFree(port) {
  if ((await answers(port, '127.0.0.1')) || (await answers(port, '::1'))) return false
  return new Promise((resolve) => {
    const s = net.createServer()
    s.once('error', () => resolve(false))
    s.once('listening', () => s.close(() => resolve(true)))
    s.listen(port, '127.0.0.1')
  })
}

/** First free site port from `from` on. The TikTok Studio port is picked by the server itself (5192 or the next free). */
async function nextFreePort(from) {
  for (let p = from; p < from + 60; p++) if (await portFree(p)) return p
  fail(`Kein freier Port zwischen ${from} und ${from + 60}.`)
}

const up = async () => (await identify(PORT)) === 'ours'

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

/** With --open: show the verified page in the default browser (desktop shortcut "NLS Studio"). */
function opened() {
  say(`Adresse: ${base()}`)
  if (!rest.includes('--open')) return
  const url = base()
  const [c, a] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]]
  try {
    spawn(c, a, { detached: true, stdio: 'ignore', windowsHide: true }).on('error', () => {}).unref()
  } catch {
    /* no browser (cloud): the address above is enough */
  }
}

/** New material from the owner (nls-studio/local/lib/material.mjs): the server checks on its own start and every
 *  6 h; a cloud/phone session that only runs `nls start` against a running server asks for a check now. */
async function kickMaterial() {
  try {
    await fetch(`${base()}/api/local/material/check`, { method: 'POST' })
  } catch { /* an older server without the route: it checks on its own */ }
}

/** Erik's viral package (install/viral-paket.mjs): its code from this program, its Node packages; quiet when ready. */
function viralPaket() {
  const v = path.join(ROOT, 'install', 'viral-paket.mjs')
  if (existsSync(v)) spawnSync(process.execPath, [v], { cwd: ROOT, stdio: 'inherit', timeout: 15 * 60_000 })
}

/** Beat-Edits (install/edit-paket.mjs): the Python packages of its engine in the venv; quiet when ready. */
function editPaket() {
  const e = path.join(ROOT, 'install', 'edit-paket.mjs')
  if (existsSync(e)) spawnSync(process.execPath, [e], { cwd: ROOT, stdio: 'inherit', timeout: 25 * 60_000 })
}

async function start(retry = 0) {
  const saved = savedPort()
  const state = await identify(PORT)
  // every start brings the newest version (owner 2026-11-30); NLS_AUTO_UPDATE=0 switches it off. A running server is
  // never updated under its jobs.
  if (state !== 'ours' && retry === 0 && process.env.NLS_AUTO_UPDATE !== '0') {
    const u = spawnSync(process.execPath, [path.join(ROOT, 'install', 'update.mjs'), '--auto'], { cwd: ROOT, stdio: 'inherit', timeout: 15 * 60_000 })
    if (u.status !== 0) warn('Update-Prüfung nicht möglich (offline?): die vorhandene Version startet.')
  }
  if (state !== 'ours' && retry === 0) {
    viralPaket()
    editPaket()
  }
  if (state === 'ours') {
    await kickMaterial()
    return opened(ok(`läuft schon: ${base()}`))
  }
  if (state !== 'none') {
    if (saved.fixed) fail(`Port ${PORT} (NLS_PORT) ist belegt${state === 'other-nls' ? ' von einem anderen NLS Local' : ' von einem anderen Programm'}. Anderen Port setzen oder das Programm beenden.`)
    const next = await nextFreePort(PORT + 1)
    warn(`Port ${PORT} ist belegt (${state === 'other-nls' ? 'anderes NLS Local mit anderem Ordner' : 'anderes Programm'}): nehme ${next}`)
    PORT = next
    mkdirSync(HOME, { recursive: true })
    writeFileSync(PORTFILE, JSON.stringify({ port: PORT }, null, 1))
  }
  mkdirSync(LOGS, { recursive: true })
  const log = path.join(LOGS, 'nls-local.log')
  const fd = openSync(log, 'a')
  const venvPy = path.join(HOME, 'venv', process.platform === 'win32' ? 'Scripts\\python.exe' : 'bin/python')
  // the server picks the TikTok Studio port itself (5192 or the next free one)
  const env = { ...process.env, NLS_PORT: String(PORT) }
  if (!env.NLS_PYTHON && existsSync(venvPy)) env.NLS_PYTHON = venvPy
  if (process.getuid?.() === 0 && !env.PUPPETEER_EXECUTABLE_PATH) env.PUPPETEER_EXECUTABLE_PATH = rootChromeWrapper()
  const p = spawn(process.execPath, ['local/run.mjs'], { cwd: path.join(ROOT, 'nls-studio'), env, detached: true, stdio: ['ignore', fd, fd], windowsHide: true })
  let exitCode = null
  p.on('exit', (c) => (exitCode = c ?? 1))
  writeFileSync(PIDFILE, String(p.pid))
  p.unref()
  say(`Starte NLS Local auf ${base()} (Log: ${log}) ...`)
  const tail = () => readFileSync(log, 'utf8').split('\n').slice(-25).join('\n')
  for (let i = 0; i < 120; i++) {
    await sleep(2500)
    if (await up()) return opened(ok(`läuft: ${base()}`))
    if (exitCode === null) continue
    // the server's own port check (nls-studio/local/lib/ports.mjs): 3 = this install runs already, 2 = port taken
    if (exitCode === 3) {
      rmSync(PIDFILE, { force: true })
      if (await up()) return opened(ok(`läuft schon: ${base()}`))
    }
    if (exitCode === 2 && !saved.fixed && retry < 3) {
      warn(`Port ${PORT} wurde gerade belegt (siehe Log), versuche den nächsten freien`)
      rmSync(PIDFILE, { force: true })
      PORT = await nextFreePort(PORT + 1)
      writeFileSync(PORTFILE, JSON.stringify({ port: PORT }, null, 1))
      return start(retry + 1)
    }
    fail(`NLS Local hat sich beendet (Code ${exitCode}). Letzte Zeilen im Log:\n${tail()}${exitCode === 2 ? '\nEinen freien Port wählen: NLS_PORT=<port> setzen und nochmal starten.' : ''}`)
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

const PLAN_WAIT = (j) => j.status === 'laeuft' && j.plan?.state === 'wartet'
const line = (j) =>
  `${j.id.slice(0, 8)}  ${j.format.padEnd(12)} ${(PLAN_WAIT(j) ? 'WARTET AUF PLAN' : String(j.status)).padEnd(10)} ${String(j.progress ?? 0).padStart(3)}%  ${j.title || ''}${j.message ? `  (${j.message})` : ''}` +
  `${j.storage_path ? `\n          -> ${path.join(HOME, 'Videos', j.storage_path)}${/\.zip$/i.test(j.storage_path) ? '   (ZIP: Bilder + caption.txt + sound.txt)' : ''}` : ''}`

/** Plan dumps without a plan yet: from the files in <NLS>/Pläne and from the server's status (whichever knows). */
async function waitingPlans() {
  const out = new Set()
  const dir = path.join(HOME, 'Pläne')
  if (existsSync(dir)) {
    const files = new Set(readdirSync(dir))
    for (const f of files) if (f.endsWith('.dump.json') && !files.has(f.replace('.dump.json', '.plan.json'))) out.add(path.join(dir, f))
  }
  try {
    const s = await api('/api/local/status')
    for (const p of s.plans ?? []) if (p.dump) out.add(p.dump)
  } catch {
    /* server busy: the files are enough */
  }
  return [...out]
}

async function status() {
  if (!(await up())) fail(`NLS Local läuft nicht (auf ${base()} antwortet es nicht). Starten: node install/nls.mjs start`, 2)
  const jobs = await api('/api/local/jobs')
  if (!jobs.length) say('Noch keine Videos.')
  for (const j of jobs) say(line(j))
  for (const p of await waitingPlans()) say(`WARTET AUF PLAN: ${p}`)
  return jobs
}

/**
 * The material is loaded per format (install/assets.mjs --format): before an order, make sure what this format needs
 * is there, then let the rest continue in the background. Exit 12: still loading after this call's time limit.
 * An unknown answer (offline, older pack) lets the order through; the worker reports what is missing.
 */
function ensureMaterial(format) {
  const a = path.join(ROOT, 'install', 'assets.mjs')
  if (!existsSync(a)) return
  const r = spawnSync(process.execPath, [a, '--bereit', format], { encoding: 'utf8' })
  if (r.status !== 1) return
  say(`Material für ${format} wird zuerst geladen (${r.stdout.trim().replace(/^fehlt noch für [^:]+: /, '')}) ...`)
  const d = spawnSync(process.execPath, [a, '--format', format], { stdio: 'inherit' })
  if (d.status === 12) {
    say(`Das Material für ${format} lädt noch. Einfach nochmal: node install/nls.mjs neu ${format}`)
    process.exit(12)
  }
  if (d.status !== 0) fail(`Material für ${format} ließ sich nicht laden (siehe oben).`)
  spawnSync(process.execPath, [a, '--hintergrund'], { stdio: 'inherit' })
}

/**
 * Beat-Edits need the edit material, a material delta. The server only updates material while no job waits or
 * renders, so an edit job queued at once would block the very download it needs and fail. Wait for it here instead.
 * Exit 12: still loading after this call's time limit (other videos running, slow line): just order again.
 */
async function ensureEditMaterial(maxMin = 8) {
  const paket = paketDir(HOME)
  if (materialThere(paket)) return
  say('Das Material für Beat-Edits wird zuerst geladen (ca. 180 MB) ...')
  await kickMaterial()
  const until = Date.now() + maxMin * 60_000
  while (Date.now() < until) {
    await new Promise((r) => setTimeout(r, 5000))
    if (materialThere(paket)) return ok('Material für Beat-Edits da')
  }
  say('Das Material für Beat-Edits lädt noch (laufen gerade andere Videos, kommt es danach). Einfach nochmal: node install/nls.mjs neu edits')
  process.exit(12)
}

async function neu() {
  const format = rest[0]
  if (!FORMATS.includes(format)) fail(`Format fehlt oder falsch. Möglich: ${FORMATS.join(', ')}`)
  if (!(await up())) await start()
  if (!rest.includes('--ohne-material-check')) ensureMaterial(format)
  if (format === 'viral') viralPaket()
  if (format === 'edits') {
    editPaket()
    await ensureEditMaterial()
  }
  const n = Math.max(1, Math.min(20, Number(opt('--anzahl', 1)) || 1))
  for (let i = 0; i < n; i++) {
    const body = { format, orientation: rest.includes('--quer') ? 'landscape' : 'portrait' }
    // like the order page: the typed title/topic names the job and goes to the plan as context (job.topic)
    const topic = opt('--titel') ?? opt('--thema')
    if (topic) Object.assign(body, { title: topic, topic })
    const j = await api('/api/local/jobs', { method: 'POST', body: JSON.stringify(body) })
    ok(`in der Warteschlange: ${j.id.slice(0, 8)} ${format}${format === 'slideshow' ? ' (Ergebnis: ZIP mit Bildern, caption.txt, sound.txt)' : ''}`)
  }
}

const DONE = new Set(['fertig', 'done', 'fehler', 'failed', 'error', 'abgebrochen', 'cancelled'])

async function warten() {
  const max = Number(opt('--max-min', 9))
  const until = max > 0 ? Date.now() + max * 60_000 : Infinity
  let last = ''
  if (!(await up())) fail(`NLS Local läuft nicht. Starten: node install/nls.mjs start`, 2)
  while (Date.now() < until) {
    const jobs = await api('/api/local/jobs')
    const open = jobs.filter((j) => !DONE.has(String(j.status)))
    const now = open.map((j) => `${j.id.slice(0, 8)} ${PLAN_WAIT(j) ? 'WARTET AUF PLAN' : j.status} ${j.progress ?? 0}%`).join(' | ')
    if (now !== last) say(`${new Date().toLocaleTimeString('de-DE')}  ${now || 'alles fertig'}`)
    last = now
    const plans = await waitingPlans()
    if (plans.length) {
      say(`\nWARTET AUF PLAN (Skill plan-video, nls-studio/local/skills/plan-video.md). Plan schreiben, dann wieder "warten":\n${plans.join('\n')}`)
      process.exit(10)
    }
    if (!open.length) {
      for (const j of jobs.slice(0, 10)) say(line(j))
      return
    }
    await sleep(10_000)
  }
  say(`\nNoch nicht fertig nach ${max} Minuten (Zeitlimit dieses Aufrufs, nichts ist kaputt). Stand:`)
  for (const j of (await api('/api/local/jobs')).filter((x) => !DONE.has(String(x.status)))) say(line(j))
  say('Einfach nochmal: node install/nls.mjs warten   (Just Cut braucht oft über 10 Minuten bis zum Plan)')
  process.exit(11)
}

async function main() {
  if (cmd === 'start') return start()
  if (cmd === 'stop') return stop()
  if (cmd === 'adresse') return say(base())
  if (cmd === 'status') return status()
  if (cmd === 'neu') return neu()
  if (cmd === 'warten') return warten()
  if (cmd === 'liefern' || cmd === 'eingang') {
    const file = path.join(ROOT, 'install', cmd === 'liefern' ? 'deliver.mjs' : 'inbox.mjs')
    const p = spawn(process.execPath, [file, ...rest], { stdio: 'inherit' })
    return new Promise((r) => p.on('close', (c) => process.exit(c ?? 1)))
  }
  fail(`Unbekannter Befehl "${cmd}". Möglich: start, stop, adresse, status, neu, warten, liefern, eingang`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((e) => fail(e.message))
}
