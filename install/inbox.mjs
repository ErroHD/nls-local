#!/usr/bin/env node
// Holt eigenes Material vom Handy in NLS Local: Takes (Just Cut), Fotos, Voiceovers.
// So legt der Kunde es ab (am Handy im Browser, github.com, eigenes privates Repo):
//   Releases -> "Draft a new release" -> Tag "eingang-1" (dann eingang-2, ...) -> Dateien anhängen -> "Publish release"
// Dieses Skript lädt jeden noch nicht geholten "eingang-*"-Release und sortiert die Dateien nach Typ ein:
//   Videos -> <NLS>/Material/JustCut, Bilder -> Material/Fotos, Audio -> Material/Audios
//
//   node install/inbox.mjs            alle neuen eingang-*-Releases
//   node install/inbox.mjs --tag X    genau diesen Release (auch nochmal)
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fail, fmtBytes, ghDownloadAsset, ghJson, nlsHome, ok, ownRepo, say, warn } from './lib/common.mjs'

const args = process.argv.slice(2)
const TAG = args.includes('--tag') ? args[args.indexOf('--tag') + 1] : null
const HOME = nlsHome()
const STATE = path.join(HOME, '.eingang.json')
const KIND = [
  [/\.(mov|mp4|m4v|webm|mkv)$/i, 'JustCut'],
  [/\.(jpe?g|png|heic|heif|webp)$/i, 'Fotos'],
  [/\.(m4a|mp3|wav|aac)$/i, 'Audios'],
]

async function main() {
  const repo = await ownRepo()
  const done = existsSync(STATE) ? JSON.parse(readFileSync(STATE, 'utf8')) : []
  // REST only: the cloud GitHub proxy blocks GraphQL
  const rels = await ghJson(`repos/${repo}/releases?per_page=100`)
  const todo = rels.filter((r) => (TAG ? r.tag_name === TAG : r.tag_name.startsWith('eingang') && !done.includes(r.tag_name)))
  if (!todo.length) return say(`Nichts Neues. Am Handy: github.com/${repo}/releases/new, Tag "eingang-${done.length + 1}", Dateien anhängen, veröffentlichen.`)
  for (const r of todo) {
    say(`\n${r.tag_name}: ${r.assets.length} Datei(en)`)
    for (const a of r.assets) {
      const kind = KIND.find(([re]) => re.test(a.name))?.[1]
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

main().catch((e) => fail(e.message))
