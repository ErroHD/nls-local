#!/usr/bin/env node
// Lädt das NLS-Materialpaket (Clips, Audios, Fotos, KI-Stimmen, Sounds, Schriften, Whisper-Modelle) aus den Releases
// der Vorlage, prüft jede Datei per SHA-256 und legt sie nach NLS_ASSETS (Standard ~/NLS/assets, siehe
// nls-studio/local/ASSETS.md).
//
//   node install/assets.mjs              herunterladen + entpacken (setzt nach Abbruch beim nächsten Teil fort)
//   node install/assets.mjs --verify     alle Dateien neu prüfen (dauert ein paar Minuten)
//   node install/assets.mjs --status     nur anzeigen, was fehlt
//   node install/assets.mjs --from DIR   aus einem lokalen Ordner (manifest.json + Teile), ohne GitHub
//   node install/assets.mjs --format slideshow[,storytelling]   nur was diese Formate brauchen (vom Clip-Pool nur den
//                                        ersten Teil; --voll: alles für sie). Läuft schon ein Download, wartet es darauf.
//   node install/assets.mjs --bereit FORMAT   Exit 0, wenn das Material für FORMAT da ist, sonst 1
//   node install/assets.mjs --hintergrund     den Rest im Hintergrund laden (Log <NLS>/logs/material.log); bestellte
//                                        Formate (--format, nls.mjs neu) kommen dabei zuerst dran
//
// Lädt anonym über HTTPS (keine Anmeldung, keine Zugangsdaten) aus dem öffentlichen GitHub-Release und den Spiegeln aus
// nls-kit.json ("mirrors", z. B. Hugging Face; gleiche Dateien). Am PC zuerst GitHub, in der Claude-Cloud zuerst der
// Spiegel (dort sperrt der GitHub-Proxy Releases ohne Repo). Weiterleitungen (CDN) und Fortsetzen per Range gehen über
// curl; jede Datei wird per SHA-256 geprüft. NLS_ASSETS_URL ersetzt alle Quellen.
// Lädt mit curl (beachtet HTTPS_PROXY, wie in der Claude-Cloud nötig), ohne curl mit Node-fetch.
import { spawn } from 'node:child_process'
import { chmodSync, createReadStream, createWriteStream, existsSync, mkdirSync, openSync, readFileSync, renameSync, rmSync, statfsSync, statSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { downloadOrder, FORMATS, normalizeFormats, partsFor } from './lib/assetplan.mjs'
import { extractTar } from './lib/tar.mjs'
import { assetSources, fail, fmtBytes, isCloud, nlsAssets, nlsHome, ok, readKit, say, sha256File, targetFor, warn } from './lib/common.mjs'
import { curlDownload } from './lib/net.mjs'

const args = process.argv.slice(2)
const flag = (f) => args.includes(f)
const opt = (f) => (args.includes(f) ? args[args.indexOf(f) + 1] : null)
const FROM = opt('--from')
const ASSETS = nlsAssets()
const DL = path.join(ASSETS, '.download')
const STATE_FILE = path.join(ASSETS, '.nls-pack.json')
const PLATFORM = `${process.platform}-${process.arch}`

const kit = readKit()
const { tag, version } = kit.assets

function loadState() {
  try {
    const s = JSON.parse(readFileSync(STATE_FILE, 'utf8'))
    return s.version === version ? s : { version, parts: {} }
  } catch {
    return { version, parts: {} }
  }
}
const saveState = (s) => writeFileSync(STATE_FILE, JSON.stringify(s, null, 2))

const SOURCES = assetSources(kit, process.env, isCloud())
let BASE = SOURCES[0]

const sessionBlock = (msg) => /not enabled for this session/i.test(msg)

function explainNetError(e, url) {
  const msg = String(e.message || e)
  if (/\b403\b|not enabled for this session/i.test(msg)) {
    const mirrors = SOURCES.length > 1
    fail(
      `Der Download wurde blockiert (${msg.trim().slice(0, 200)}).
` +
        (sessionBlock(msg) || isCloud()
          ? `  Claude-Cloud: Sitzungen ohne Repo dürfen keine GitHub-Releases laden (Einschränkung von Anthropic, nicht von NLS).
` +
            (mirrors
              ? `  Die Spiegel wurden auch versucht. Netzwerk der Umgebung auf "Full" stellen (oder ihre Domains erlauben), dann nochmal.
`
              : `  Diese Version hat noch keinen Spiegel für das Material: bitte beim Verkäufer melden (Version aus nls-kit.json nennen).
`) +
            `  Mit eigenem Repo in der Sitzung: "${kit.templateRepo}" zusätzlich in der Repo-Auswahl hinzufügen, neue Sitzung.
`
          : `  Internetzugang der Umgebung erlauben (github.com, *.githubusercontent.com${mirrors ? ' und die Spiegel' : ''}).
`),
    )
  }
  if (/\b404\b/.test(msg)) fail(`Das Materialpaket wurde nicht gefunden: ${url}
  (Release "${tag}" fehlt: bitte beim Verkäufer melden.)`)
  fail(`Download fehlgeschlagen: ${msg.trim()}
  Internet prüfen und den Befehl nochmal starten (fertige Teile bleiben).`)
}

/** Plain HTTPS download; resumes a .partial file with a Range request. onBytes(n) gets the bytes added. */
async function fetchTo(url, dest, onBytes = () => {}) {
  let seen = existsSync(dest) ? statSync(dest).size : 0
  try {
    await curlDownload(url, dest, {
      resume: seen > 0,
      onBytes: (size) => {
        if (size > seen) onBytes(size - seen)
        seen = Math.max(seen, size)
      },
    })
    const size = existsSync(dest) ? statSync(dest).size : 0
    if (size > seen) onBytes(size - seen)
    return
  } catch (e) {
    if (!/curl nicht startbar/.test(String(e.message))) throw e
  }
  // no curl on this machine: Node fetch (no proxy support)
  let have = existsSync(dest) ? statSync(dest).size : 0
  const res = await fetch(url, { headers: have ? { Range: `bytes=${have}-` } : {}, redirect: 'follow' })
  if (res.status === 416) return
  if (!res.ok) throw new Error(`HTTP ${res.status} für ${url}: ${(await res.text().catch(() => '')).slice(0, 200)}`)
  if (have && res.status !== 206) have = 0 // server ignored the range: start over
  const out = createWriteStream(dest, { flags: have ? 'a' : 'w' })
  onBytes(have)
  try {
    for await (const chunk of res.body) {
      if (!out.write(chunk)) await new Promise((r) => out.once('drain', r))
      onBytes(chunk.length)
    }
  } finally {
    await new Promise((r) => out.end(r))
  }
}

async function loadManifest() {
  mkdirSync(DL, { recursive: true })
  if (FROM) {
    const m = path.join(FROM, 'manifest.json')
    if (!existsSync(m)) fail(`In ${FROM} liegt kein manifest.json (Paket unvollständig oder falscher Ordner).`)
    return JSON.parse(readFileSync(m, 'utf8'))
  }
  // a copy of the manifest stays next to the pack: --bereit/--status (asked before every order) work offline
  const cache = path.join(ASSETS, `.nls-manifest-${version}.json`)
  if ((flag('--bereit') || flag('--status')) && existsSync(cache)) return JSON.parse(readFileSync(cache, 'utf8'))
  const dest = path.join(DL, `manifest-${process.pid}.json`)
  let lastErr = null
  for (const src of SOURCES) {
    rmSync(dest, { force: true })
    try {
      await fetchTo(`${src}/manifest.json`, dest)
      const m = JSON.parse(readFileSync(dest, 'utf8'))
      if (src !== BASE) warn(`Quelle: ${src}`)
      BASE = src
      renameSync(dest, cache)
      return m
    } catch (e) {
      lastErr = e
      if (SOURCES.length > 1) warn(`${src}: ${String(e.message).split('\n')[0].slice(0, 160)}`)
    }
  }
  explainNetError(lastErr, `${SOURCES[SOURCES.length - 1]}/manifest.json`)
}

// "alle": parts for every platform that installers before 1.3.1 must skip (they would unpack home/… into the pack)
const wanted = (part) => !part.platform || part.platform === 'alle' || part.platform === PLATFORM

function freeBytes(dir) {
  try {
    const s = statfsSync(dir)
    return s.bavail * s.bsize
  } catch {
    return Infinity
  }
}

async function downloadPart(part) {
  if (FROM) return path.join(FROM, part.file)
  const dest = path.join(DL, part.file)
  if (existsSync(dest) && statSync(dest).size === part.size) {
    say(`  ${part.file}: schon geladen, prüfe Prüfsumme ...`)
    if ((await sha256File(dest)) === part.sha256) return dest
    rmSync(dest)
  }
  const tmp = `${dest}.partial`
  let url = `${BASE}/${part.file}`
  for (let attempt = 1; attempt <= 5; attempt++) {
    let got = 0
    let last = 0
    try {
      await fetchTo(url, tmp, (n) => {
        got += n
        if (got - last > 100e6 || got >= part.size) {
          last = got
          process.stdout.write(`\r  ${part.file}: ${fmtBytes(got)} / ${fmtBytes(part.size)}   `)
        }
      })
      process.stdout.write('\n')
      const size = statSync(tmp).size
      if (size < part.size) throw new Error(`unvollständig (${fmtBytes(size)} von ${fmtBytes(part.size)}), setze fort`)
      if (size > part.size || (await sha256File(tmp)) !== part.sha256) {
        rmSync(tmp, { force: true })
        throw new Error('Prüfsumme stimmt nicht, lade neu')
      }
      renameSync(tmp, dest)
      return dest
    } catch (e) {
      process.stdout.write('\n')
      if (/HTTP (403|404)/.test(String(e.message))) {
        // this source refuses the part: the next mirror may have it
        const next = SOURCES[SOURCES.indexOf(BASE) + 1]
        if (!next) explainNetError(e, url)
        warn(`${BASE}: ${String(e.message).slice(0, 120)}; nehme ${next}`)
        BASE = next
        url = `${BASE}/${part.file}`
        continue
      }
      warn(`${part.file}: Versuch ${attempt}/5: ${e.message}`)
      await new Promise((r) => setTimeout(r, 3000 * attempt))
    }
  }
  fail(`${part.file} ließ sich nicht laden. Internet prüfen und "node install/assets.mjs" nochmal starten (es setzt fort).`)
}

async function extractPart(file, part, byPath) {
  let n = 0
  const seen = await extractTar(createReadStream(file, { highWaterMark: 1 << 20 }), async ({ name, size }) => {
    const f = byPath.get(name)
    if (!f) throw new Error(`unerwartete Datei im Paket: ${name}`)
    if (f.size !== size) throw new Error(`Größe passt nicht: ${name}`)
    const dest = targetFor(name)
    mkdirSync(path.dirname(dest), { recursive: true })
    const tmp = `${dest}.nlspart`
    const out = createWriteStream(tmp)
    const h = createHash('sha256')
    return {
      write: (buf) =>
        new Promise((res, rej) => {
          h.update(buf)
          out.write(buf, (e) => (e ? rej(e) : res()))
        }),
      end: () =>
        new Promise((res, rej) => {
          out.end(() => {
            if (h.digest('hex') !== f.sha256) return rej(new Error(`Prüfsumme falsch: ${name}`))
            renameSync(tmp, dest)
            if (name.startsWith('bin/')) chmodSync(dest, 0o755)
            n++
            res()
          })
        }),
    }
  })
  if (seen.length !== part.files) throw new Error(`${part.file}: ${seen.length} Dateien statt ${part.files}`)
  return n
}

async function verifyAll(manifest) {
  let bad = 0
  for (const f of manifest.files) {
    const part = manifest.parts.find((p) => p.file === f.part)
    if (!wanted(part)) continue
    const t = targetFor(f.path)
    if (!existsSync(t) || statSync(t).size !== f.size || (await sha256File(t)) !== f.sha256) {
      bad++
      warn(`fehlt oder beschädigt: ${f.path}`)
    }
  }
  return bad
}

// ---------------------------------------------------------------- per format, in the background (lib/assetplan.mjs)

const LOCK = path.join(ASSETS, '.nls-lock')
const WANT = path.join(ASSETS, '.nls-want.json')
const BG_LOG = path.join(nlsHome(), 'logs', 'material.log')

function alive(pid) {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}
/** pid of a running downloader, or null */
function lockHolder() {
  try {
    const pid = Number(readFileSync(LOCK, 'utf8'))
    return pid && pid !== process.pid && alive(pid) ? pid : null
  } catch {
    return null
  }
}
function takeLock() {
  mkdirSync(ASSETS, { recursive: true })
  writeFileSync(LOCK, String(process.pid))
  const free = () => {
    try {
      if (Number(readFileSync(LOCK, 'utf8')) === process.pid) rmSync(LOCK, { force: true })
    } catch {
      /* gone */
    }
  }
  process.on('exit', free)
}
const readWant = () => {
  try {
    return normalizeFormats(JSON.parse(readFileSync(WANT, 'utf8')).join(','))
  } catch {
    return []
  }
}
function addWant(formats) {
  mkdirSync(ASSETS, { recursive: true })
  writeFileSync(WANT, JSON.stringify([...new Set([...formats, ...readWant()])]))
}

/** Starts this script detached (whole pack, wanted formats first); a second start finds the running one. */
function startBackground() {
  const pid = lockHolder()
  if (pid) return ok(`Material lädt schon im Hintergrund (Prozess ${pid}, Log ${BG_LOG})`)
  mkdirSync(path.dirname(BG_LOG), { recursive: true })
  const fd = openSync(BG_LOG, 'a')
  const p = spawn(process.execPath, [fileURLToPath(import.meta.url)], { detached: true, stdio: ['ignore', fd, fd], windowsHide: true, env: process.env })
  p.unref()
  ok(`Material lädt im Hintergrund weiter (Prozess ${p.pid}, Log ${BG_LOG})`)
}

const missingFor = (parts, state) => parts.filter((p) => !state.parts[p.file]?.done)

async function runParts(list, manifest, state) {
  const byPath = new Map(manifest.files.map((f) => [f.path, f]))
  for (const part of list) {
    if (state.parts[part.file]?.done) continue
    say(`\n  Teil ${part.file} (${part.group}, ${part.files} Dateien, ${fmtBytes(part.size)})`)
    const file = await downloadPart(part)
    if (FROM) {
      const sum = await sha256File(file)
      if (sum !== part.sha256) fail(`${part.file}: Prüfsumme stimmt nicht (Datei beschädigt).`)
    }
    try {
      const n = await extractPart(file, part, byPath)
      ok(`${n} Dateien entpackt und geprüft`)
    } catch (e) {
      fail(`${part.file}: ${e.message}. Befehl nochmal starten (der Teil wird neu geladen).`)
    }
    state.parts[part.file] = { done: true, sha256: part.sha256 }
    saveState(state)
    if (!FROM && !flag('--keep')) rmSync(file, { force: true })
  }
}

async function main() {
  if (flag('--hintergrund')) return startBackground()
  const formats = normalizeFormats(opt('--format') ?? opt('--bereit') ?? '')
  const quiet = flag('--bereit')
  if (!quiet) say(`\n== NLS-Materialpaket ${version} (${FROM ? `aus ${FROM}` : BASE})${formats.length ? `, für: ${formats.join(', ')}` : ''}`)
  const manifest = await loadManifest()
  if (manifest.version !== version) fail(`Paket-Version ${manifest.version} passt nicht zu ${version} in nls-kit.json.`)
  let state = loadState()
  const parts = manifest.parts.filter(wanted)
  const scoped = formats.length ? partsFor(manifest, formats, { minimal: !flag('--voll') }).filter(wanted) : parts
  const total = scoped.reduce((s, p) => s + p.size, 0)
  const open = missingFor(scoped, state)

  if (quiet) {
    // --bereit FORMAT: exit 0 when the material for it is there, else 1 with what is missing
    if (!open.length) return say(`bereit: ${formats.join(', ')}`)
    say(`fehlt noch für ${formats.join(', ')}: ${fmtBytes(open.reduce((s, p) => s + p.size, 0))} (${open.map((p) => p.file).join(', ')})`)
    process.exit(1)
  }
  say(`  ${scoped.length} Teile, ${fmtBytes(total)}, ${open.length} noch offen.`)
  if (flag('--status')) {
    if (!formats.length) for (const f of FORMATS) say(`  ${f.padEnd(13)} ${missingFor(partsFor(manifest, [f]), state).length ? 'fehlt noch' : 'bereit'}`)
    return
  }
  if (flag('--verify')) {
    const bad = await verifyAll(manifest)
    if (bad) {
      for (const p of parts) state.parts[p.file] = { done: false }
      saveState(state)
      fail(`${bad} Dateien fehlen oder sind beschädigt. "node install/assets.mjs" lädt die betroffenen Teile neu.`)
    }
    ok('Alle Dateien vorhanden und geprüft.')
    return
  }
  if (!open.length) return ok(formats.length ? `Material für ${formats.join(', ')} ist da.` : `Materialpaket ${version} vollständig in ${ASSETS}`)

  if (formats.length) addWant(formats)
  const holder = lockHolder()
  if (holder) {
    // another downloader runs (background): it takes the wanted formats first; wait for them
    say(`  Es lädt schon jemand (Prozess ${holder}); warte, bis das Material für ${formats.join(', ') || 'alles'} da ist ...`)
    const until = Date.now() + Number(opt('--max-min') ?? 9) * 60_000
    while (Date.now() < until) {
      await new Promise((r) => setTimeout(r, 5000))
      state = loadState()
      if (!missingFor(scoped, state).length) return ok(`Material für ${formats.join(', ') || 'alles'} ist da.`)
      if (!lockHolder()) return main()
    }
    say('  Noch nicht fertig (Zeitlimit dieses Aufrufs). Einfach nochmal starten.')
    process.exit(12)
  }

  const need = open.reduce((s, p) => s + p.size, 0) + (FROM ? 0 : Math.max(0, ...open.map((p) => p.size)))
  mkdirSync(ASSETS, { recursive: true })
  const free = freeBytes(ASSETS)
  if (need > free) fail(`Zu wenig Speicherplatz: brauche ca. ${fmtBytes(need)}, frei sind ${fmtBytes(free)}. Platz schaffen und neu starten.`)
  takeLock()

  if (formats.length) {
    await runParts(scoped, manifest, state)
    ok(`Material für ${formats.join(', ')} ist da.`)
    if (formats.includes('viral')) await viralPaket()
    return
  }
  // whole pack: re-read the wish list before every part, so a newly ordered format jumps the queue
  for (;;) {
    const next = downloadOrder(manifest, readWant()).filter(wanted).find((p) => !state.parts[p.file]?.done)
    if (!next) break
    await runParts([next], manifest, state)
  }
  rmSync(DL, { recursive: true, force: true })
  rmSync(WANT, { force: true })
  ok(`Materialpaket ${version} vollständig in ${ASSETS}${isCloud() ? ' (Cloud)' : ''}`)
  await viralPaket()
}

/** Erik's viral package (install/viral-paket.mjs): set up once the material is there; never fails the pack. */
function viralPaket() {
  const v = path.join(path.dirname(fileURLToPath(import.meta.url)), 'viral-paket.mjs')
  if (!existsSync(v)) return
  const p = spawn(process.execPath, [v], { stdio: 'inherit' })
  return new Promise((resolve) => p.on('close', resolve).on('error', resolve))
}

main().catch((e) => fail(e.stack || e.message))
