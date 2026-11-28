#!/usr/bin/env node
// Holt eigenes Material vom Handy in NLS Local: Takes (Just Cut), Fotos, Voiceovers. Sortiert nach Typ:
//   Videos -> <NLS>/Material/JustCut, Bilder -> Material/Fotos, Audio -> Material/Audios
//
// Ohne GitHub (Handy-Cloud ohne Repo): der Kunde lädt die Dateien am Handy hoch und schickt Claude den Link.
//   node install/inbox.mjs --link URL [URL ...]
//   - filebin.net: im Handy-Browser filebin.net öffnen, "Upload files", Dateien wählen, Adresse der Seite kopieren
//     (https://filebin.net/<name>); alle Dateien dieser Ablage werden geholt.
//   - Google Drive: Datei teilen -> "Jeder mit dem Link" -> Link kopieren (einzelne Dateien, keine Ordner).
//   - Dropbox: Link teilen (…?dl=0 wird automatisch zu dl=1).
//   - jeder andere direkte Download-Link (https://…/datei.mov).
//   Die Cloud-Umgebung muss die Domain erreichen dürfen (Netzwerk "Full", oder z. B. filebin.net und *.filebin.net).
// Mit eigenem privaten GitHub-Repo: Releases -> "Draft a new release" -> Tag "eingang-1" (dann eingang-2, ...) ->
//   Dateien anhängen -> "Publish release". Dann:
//   node install/inbox.mjs            alle neuen eingang-*-Releases
//   node install/inbox.mjs --tag X    genau diesen Release (auch nochmal)
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { fail, fmtBytes, ghDownloadAsset, ghJson, nlsHome, ok, ownRepo, say, warn } from './lib/common.mjs'
import { curl, curlJson } from './lib/net.mjs'

const args = process.argv.slice(2)
const TAG = args.includes('--tag') ? args[args.indexOf('--tag') + 1] : null
const HOME = nlsHome()
const STATE = path.join(HOME, '.eingang.json')
const KIND = [
  [/\.(mov|mp4|m4v|webm|mkv)$/i, 'JustCut'],
  [/\.(jpe?g|png|heic|heif|webp)$/i, 'Fotos'],
  [/\.(m4a|mp3|wav|aac)$/i, 'Audios'],
]
export const kindOf = (name) => KIND.find(([re]) => re.test(name))?.[1] ?? null

/**
 * Turns a share link into what to download. Returns {type:'filebin-bin', bin} | {type:'url', url, name?}.
 * Google Drive file links become the direct download URL (confirm=t skips the virus-scan page for big files).
 */
export function normalizeLink(raw) {
  const u = new URL(String(raw).trim())
  if (u.protocol !== 'https:' && u.protocol !== 'http:') throw new Error(`kein Web-Link: ${raw}`)
  const host = u.hostname.toLowerCase()
  const parts = u.pathname.split('/').filter(Boolean)
  if (host === 'filebin.net' || host === 'www.filebin.net') {
    if (parts.length === 1) return { type: 'filebin-bin', bin: parts[0] }
    if (parts.length >= 2) return { type: 'url', url: `https://filebin.net/${parts[0]}/${parts.slice(1).join('/')}`, name: decodeURIComponent(parts[parts.length - 1]) }
  }
  if (host === 'drive.google.com' || host === 'docs.google.com') {
    if (parts[0] === 'drive' && parts[1] === 'folders') throw new Error('Google-Drive-Ordner gehen nicht: bitte die Dateien einzeln teilen (oder filebin.net nehmen).')
    const id = parts[0] === 'file' && parts[1] === 'd' ? parts[2] : u.searchParams.get('id')
    if (!id) throw new Error(`Google-Drive-Link ohne Datei-ID: ${raw}`)
    return { type: 'url', url: `https://drive.usercontent.google.com/download?id=${encodeURIComponent(id)}&export=download&confirm=t` }
  }
  if (host === 'www.dropbox.com' || host === 'dropbox.com') {
    u.searchParams.set('dl', '1')
    return { type: 'url', url: u.toString(), name: decodeURIComponent(parts[parts.length - 1] || '') || undefined }
  }
  if (/(^|\.)wetransfer\.com$|^we\.tl$/.test(host)) throw new Error('WeTransfer-Links lassen sich nicht automatisch laden: bitte filebin.net oder Google Drive nehmen.')
  return { type: 'url', url: u.toString(), name: decodeURIComponent(parts[parts.length - 1] || '') || undefined }
}

/** Moves a downloaded file into Material/<Typ>; never overwrites an existing file. */
function sortIn(file, name) {
  const kind = kindOf(name)
  if (!kind) {
    warn(`${name}: unbekannter Dateityp, übersprungen (erlaubt: Videos, Fotos, Audios)`)
    return false
  }
  const dir = path.join(HOME, 'Material', kind)
  mkdirSync(dir, { recursive: true })
  let dest = path.join(dir, name)
  if (existsSync(dest)) {
    if (statSync(dest).size === statSync(file).size) {
      ok(`${name} schon da`)
      return true
    }
    const { name: base, ext } = path.parse(name)
    dest = path.join(dir, `${base}-${Date.now()}${ext}`)
  }
  renameSync(file, dest)
  ok(`${path.basename(dest)} (${fmtBytes(statSync(dest).size)}) -> Material/${kind}`)
  return true
}

/** curl -J -O: the server's file name (Content-Disposition) wins, else the last URL segment. */
async function download(url, name) {
  const dir = mkdtempSync(path.join(tmpdir(), 'nls-eingang-'))
  const a = ['-sS', '-fL', '--retry', '3', '--connect-timeout', '30', '--output-dir', dir]
  if (name) a.push('-o', name.replace(/[\\/:*?"<>|]+/g, '-'))
  else a.push('-J', '-O')
  a.push(url)
  const r = await curl(a)
  const got = readdirSync(dir)
  if (r.code !== 0 || !got.length) {
    rmSync(dir, { recursive: true, force: true })
    throw new Error(`Download ging nicht (${url}): ${r.stderr.trim().split('\n').pop() || `curl ${r.code}`}`)
  }
  return { dir, file: path.join(dir, got[0]), name: got[0] }
}

async function fromLinks(links) {
  let n = 0
  for (const raw of links) {
    let target
    try {
      target = normalizeLink(raw)
    } catch (e) {
      warn(e.message)
      continue
    }
    const items = []
    if (target.type === 'filebin-bin') {
      const bin = await curlJson(`https://filebin.net/${encodeURIComponent(target.bin)}`)
      for (const f of bin.files ?? []) items.push({ url: `https://filebin.net/${encodeURIComponent(target.bin)}/${encodeURIComponent(f.filename)}`, name: f.filename, size: f.bytes })
      say(`\nfilebin ${target.bin}: ${items.length} Datei(en)`)
    } else items.push(target)
    for (const it of items) {
      if (it.name && !kindOf(it.name)) {
        warn(`${it.name}: unbekannter Dateityp, übersprungen`)
        continue
      }
      try {
        const d = await download(it.url, it.name)
        if (sortIn(d.file, d.name)) n++
        rmSync(d.dir, { recursive: true, force: true })
      } catch (e) {
        warn(String(e.message).slice(0, 240))
        if (/\b403\b|host_not_allowed/.test(String(e.message))) warn('Das Netzwerk der Cloud-Umgebung blockiert diese Domain: Netzwerk auf "Full" stellen oder die Domain erlauben.')
      }
    }
  }
  if (!n) fail('Nichts geholt.')
  say(`\n${n} Datei(en) im Material. Just Cut: node install/nls.mjs neu justcut`)
}

async function fromReleases() {
  const repo = await ownRepo()
  const done = existsSync(STATE) ? JSON.parse(readFileSync(STATE, 'utf8')) : []
  // REST only: the cloud GitHub proxy blocks GraphQL
  const rels = await ghJson(`repos/${repo}/releases?per_page=100`)
  const todo = rels.filter((r) => (TAG ? r.tag_name === TAG : r.tag_name.startsWith('eingang') && !done.includes(r.tag_name)))
  if (!todo.length) return say(`Nichts Neues. Am Handy: github.com/${repo}/releases/new, Tag "eingang-${done.length + 1}", Dateien anhängen, veröffentlichen.`)
  for (const r of todo) {
    say(`\n${r.tag_name}: ${r.assets.length} Datei(en)`)
    for (const a of r.assets) {
      const kind = kindOf(a.name)
      if (!kind) {
        warn(`${a.name}: unbekannter Dateityp, übersprungen`)
        continue
      }
      const dir = path.join(HOME, 'Material', kind)
      mkdirSync(dir, { recursive: true })
      const dest = path.join(dir, a.name)
      if (existsSync(dest)) {
        ok(`${a.name} schon da`)
        continue
      }
      await ghDownloadAsset(repo, a.id, `${dest}.part`)
      renameSync(`${dest}.part`, dest)
      ok(`${a.name} (${fmtBytes(a.size)}) -> Material/${kind}`)
    }
    if (!done.includes(r.tag_name)) done.push(r.tag_name)
    mkdirSync(HOME, { recursive: true })
    writeFileSync(STATE, JSON.stringify(done))
  }
}

async function main() {
  if (args.includes('--link')) {
    const links = args.filter((a) => /^https?:\/\//i.test(a))
    if (!links.length) fail('Link fehlt: node install/nls.mjs eingang --link https://filebin.net/…')
    return fromLinks(links)
  }
  return fromReleases()
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((e) => fail(e.message))
}
