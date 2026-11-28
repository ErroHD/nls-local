#!/usr/bin/env node
// Lädt das NLS-Materialpaket (Clips, Audios, Fotos, KI-Stimmen, Sounds, Schriften, Whisper-Modelle) aus den Releases
// der Vorlage, prüft jede Datei per SHA-256 und legt sie nach NLS_ASSETS (Standard ~/NLS/assets, siehe
// nls-studio/local/ASSETS.md).
//
//   node install/assets.mjs              herunterladen + entpacken (setzt nach Abbruch beim nächsten Teil fort)
//   node install/assets.mjs --verify     alle Dateien neu prüfen (dauert ein paar Minuten)
//   node install/assets.mjs --status     nur anzeigen, was fehlt
//   node install/assets.mjs --from DIR   aus einem lokalen Ordner (manifest.json + Teile), ohne GitHub
//
// Lädt anonym über HTTPS aus dem öffentlichen Release (keine Anmeldung, keine Zugangsdaten). NLS_ASSETS_URL überschreibt die Quelle.
import { chmodSync, createReadStream, createWriteStream, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statfsSync, statSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import path from 'node:path'
import { extractTar } from './lib/tar.mjs'
import { fail, fmtBytes, isCloud, nlsAssets, ok, readKit, say, sha256File, targetFor, warn } from './lib/common.mjs'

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

const BASE = (process.env.NLS_ASSETS_URL || `https://github.com/${kit.templateRepo}/releases/download/${tag}`).replace(/\/$/, '')

function explainNetError(e, url) {
  const msg = String(e.message || e)
  if (/\b403\b|not enabled for this session/i.test(msg)) {
    fail(
      `Der Download wurde blockiert (${msg.trim()}).
` +
        `  Claude-Cloud: in der Repo-Auswahl der Sitzung zusätzlich "${kit.templateRepo}" hinzufügen, neue Sitzung starten.
` +
        `  Codex/andere Cloud: Internetzugang der Umgebung erlauben (github.com, *.githubusercontent.com).`,
    )
  }
  if (/\b404\b/.test(msg)) fail(`Das Materialpaket wurde nicht gefunden: ${url}
  (Release "${tag}" fehlt im Repo ${kit.templateRepo}: bitte beim Verkäufer melden.)`)
  fail(`Download fehlgeschlagen: ${msg.trim()}
  Internet prüfen und den Befehl nochmal starten (fertige Teile bleiben).`)
}

/**
 * Plain HTTPS download from the public release (no login). Resumes a .partial file with a Range request;
 * GitHub redirects to release-assets.githubusercontent.com, which supports ranges.
 */
async function fetchTo(url, dest, onBytes = () => {}) {
  let have = existsSync(dest) ? statSync(dest).size : 0
  const res = await fetch(url, { headers: have ? { Range: `bytes=${have}-` } : {}, redirect: 'follow' })
  if (res.status === 416) return
  if (!res.ok) throw new Error(`HTTP ${res.status} für ${url}`)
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
  const dest = path.join(DL, 'manifest.json')
  rmSync(dest, { force: true })
  try {
    await fetchTo(`${BASE}/manifest.json`, dest)
  } catch (e) {
    explainNetError(e, `${BASE}/manifest.json`)
  }
  return JSON.parse(readFileSync(dest, 'utf8'))
}

const wanted = (part) => !part.platform || part.platform === PLATFORM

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
  const url = `${BASE}/${part.file}`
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
      if (/HTTP (403|404)/.test(String(e.message))) explainNetError(e, url)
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

async function main() {
  say(`\n== NLS-Materialpaket ${version} (${FROM ? `aus ${FROM}` : BASE})`)
  const manifest = await loadManifest()
  if (manifest.version !== version) fail(`Paket-Version ${manifest.version} passt nicht zu ${version} in nls-kit.json.`)
  const state = loadState()
  const parts = manifest.parts.filter(wanted)
  const todo = parts.filter((p) => !state.parts[p.file]?.done)
  const total = parts.reduce((s, p) => s + p.size, 0)
  say(`  ${parts.length} Teile, ${fmtBytes(total)} gesamt, ${todo.length} noch offen.`)

  if (flag('--status')) return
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

  const need = todo.reduce((s, p) => s + p.size, 0) + (FROM ? 0 : Math.max(0, ...todo.map((p) => p.size)))
  mkdirSync(ASSETS, { recursive: true })
  const free = freeBytes(ASSETS)
  if (need > free) fail(`Zu wenig Speicherplatz: brauche ca. ${fmtBytes(need)}, frei sind ${fmtBytes(free)}. Platz schaffen und neu starten.`)

  const byPath = new Map(manifest.files.map((f) => [f.path, f]))
  for (const part of todo) {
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
  rmSync(DL, { recursive: true, force: true })
  ok(`Materialpaket ${version} vollständig in ${ASSETS}${isCloud() ? ' (Cloud)' : ''}`)
}

main().catch((e) => fail(e.stack || e.message))
