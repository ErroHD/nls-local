#!/usr/bin/env node
// Bringt fertige Videos aufs Handy (oder auf einen anderen Rechner): lädt sie in DEIN privates GitHub-Repo hoch und
// zeigt die Links. Auf dem Handy: Link öffnen (bei GitHub angemeldet), Video antippen, "Teilen" -> "Video sichern".
//
//   node install/deliver.mjs                  alle Videos, die seit der letzten Lieferung fertig wurden
//   node install/deliver.mjs DATEI...         genau diese Dateien
//   node install/deliver.mjs --letzte 3       die 3 neuesten
//   node install/deliver.mjs --commit-only    nur committen nach lieferung/ (für Agenten ohne Push, z. B. Codex: dann "Create PR")
//   node install/deliver.mjs --zip            zusätzlich eine ZIP mit galerie.html (zum Ansehen am PC)
//
// Weg 1: GitHub-Release "nls-videos-<Zeit>" (Dateien bis 2 GB). Klappt das nicht (z. B. in der Cloud-Sitzung, wenn der
// Proxy Uploads nicht durchlässt), Weg 2: ein eigener Branch "videos/<Zeit>" (Dateien bis 95 MB).
// Postet nichts irgendwo, lädt nur in das eigene private Repo.
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fail, fmtBytes, nlsHome, ok, ownRepo, ROOT, run, say, warn } from './lib/common.mjs'
import { writeZip } from './lib/zip.mjs'

const args = process.argv.slice(2)
const opt = (f, d = null) => (args.includes(f) ? args[args.indexOf(f) + 1] : d)
const HOME = nlsHome()
const VIDEOS = path.join(HOME, 'Videos')
const STATE = path.join(HOME, '.geliefert.json')
const MEDIA = /\.(mp4|mov|zip|jpg|png)$/i

function allVideos(dir = VIDEOS) {
  if (!existsSync(dir)) return []
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name)
    return e.isDirectory() ? allVideos(p) : /\.(mp4|zip)$/i.test(e.name) ? [p] : []
  })
}

function pick() {
  const explicit = args.filter((a) => !a.startsWith('--') && a !== opt('--letzte') && existsSync(a))
  if (explicit.length) return explicit.map((f) => path.resolve(f))
  const all = allVideos().sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)
  if (opt('--letzte')) return all.slice(0, Number(opt('--letzte')))
  const done = existsSync(STATE) ? new Set(JSON.parse(readFileSync(STATE, 'utf8'))) : new Set()
  return all.filter((f) => !done.has(f))
}

/** ASCII file names (GitHub renames others, and phones handle them better). The still image travels along. */
function stage(files) {
  const dir = mkdtempSync(path.join(tmpdir(), 'nls-liefern-'))
  const out = []
  for (const f of files) {
    for (const src of [f, f.replace(/\.(mp4|zip)$/i, '.jpg'), f.replace(/\.(mp4|zip)$/i, '.png')]) {
      if (!existsSync(src) || (src !== f && out.some((o) => o.src === src))) continue
      const name = path.basename(src).normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss').replace(/[^A-Za-z0-9._-]+/g, '-')
      copyFileSync(src, path.join(dir, name))
      out.push({ src, name, path: path.join(dir, name), size: statSync(src).size, isVideo: src === f })
    }
  }
  return { dir, out }
}

function gallery(items) {
  const cards = items
    .filter((i) => i.isVideo && i.name.endsWith('.mp4'))
    .map((i) => `<figure><video src="${i.name}" controls playsinline preload="metadata"></video><figcaption><a href="${i.name}" download>${i.name}</a></figcaption></figure>`)
    .join('\n')
  return `<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>NLS Videos</title>
<style>body{margin:0;padding:16px;background:#0b0b0c;color:#eee;font:16px system-ui}main{display:grid;gap:16px;grid-template-columns:repeat(auto-fill,minmax(220px,1fr))}video{width:100%;border-radius:12px;background:#000}a{color:#9cf}</style>
<h1>NLS Videos</h1><main>${cards}</main></html>`
}

async function viaRelease(repo, tag, files) {
  const notes = `Videos von NLS Local (${new Date().toLocaleString('de-DE')}). Antippen, dann Teilen -> Video sichern.`
  const r = await run('gh', ['release', 'create', tag, ...files.map((f) => f.path), '--repo', repo, '--title', `NLS Videos ${new Date().toLocaleString('de-DE')}`, '--notes', notes, '--prerelease'])
  if (r.code !== 0) throw new Error(r.stderr.trim() || r.stdout.trim())
  return { page: `https://github.com/${repo}/releases/tag/${tag}`, links: files.map((f) => `https://github.com/${repo}/releases/download/${tag}/${f.name}`) }
}

/** Fallback: one commit with only these files, pushed as its own branch (git plumbing, the work tree stays untouched). */
async function viaBranch(repo, branch, files) {
  const small = files.filter((f) => f.size <= 95e6)
  for (const f of files.filter((x) => x.size > 95e6)) warn(`${f.name} ist ${fmtBytes(f.size)} groß: zu groß für Git (max 95 MB), nur per Release möglich`)
  if (!small.length) throw new Error('keine Datei klein genug für den Branch-Weg')
  const entries = []
  for (const f of small) {
    const h = await run('git', ['hash-object', '-w', f.path])
    if (h.code !== 0) throw new Error(h.stderr)
    entries.push(`100644 blob ${h.stdout.trim()}\t${f.name}`)
  }
  const tree = await run('git', ['mktree'], { input: entries.join('\n') + '\n' })
  if (tree.code !== 0) throw new Error(tree.stderr)
  const commit = await run('git', ['-c', 'user.name=NLS Local', '-c', 'user.email=nls-local@users.noreply.github.com', 'commit-tree', tree.stdout.trim(), '-m', `NLS Videos ${new Date().toISOString()}`])
  if (commit.code !== 0) throw new Error(commit.stderr)
  const push = await run('git', ['push', 'origin', `${commit.stdout.trim()}:refs/heads/${branch}`])
  if (push.code !== 0) throw new Error(push.stderr.trim())
  return { page: `https://github.com/${repo}/tree/${branch}`, links: small.map((f) => `https://github.com/${repo}/blob/${branch}/${f.name}`) }
}

async function main() {
  const files = pick()
  if (!files.length) return say('Keine neuen Videos. (Alle nochmal: --letzte 5)')
  const repo = await ownRepo()
  const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '')
  const { dir, out } = stage(files)
  say(`${files.length} Video(s), ${fmtBytes(out.reduce((s, f) => s + f.size, 0))}, Ziel: ${repo}`)
  if (args.includes('--zip')) {
    const html = path.join(dir, 'galerie.html')
    writeFileSync(html, gallery(out))
    const zip = path.join(dir, `nls-videos-${stamp}.zip`)
    await writeZip(zip, [{ name: 'galerie.html', path: html }, ...out.map((f) => ({ name: f.name, path: f.path }))])
    out.push({ src: zip, name: path.basename(zip), path: zip, size: statSync(zip).size, isVideo: false })
  }
  if (args.includes('--commit-only')) {
    // agents that cannot push (e.g. Codex cloud): commit into lieferung/, the user's "Create PR" carries the files
    const dest = path.join(ROOT, 'lieferung', stamp)
    mkdirSync(dest, { recursive: true })
    for (const f of out) if (f.size <= 95e6) copyFileSync(f.path, path.join(dest, f.name))
    else warn(`${f.name} ist zu groß für Git (${fmtBytes(f.size)}), übersprungen`)
    await run('git', ['add', '-f', dest])
    const c = await run('git', ['-c', 'user.name=NLS Local', '-c', 'user.email=nls-local@users.noreply.github.com', 'commit', '-m', `NLS Videos ${stamp}`])
    if (c.code !== 0) fail(`git commit ging nicht: ${c.stderr.trim()}`)
    rmSync(dir, { recursive: true, force: true })
    return say(`\nIm Ordner lieferung/${stamp}/ committet. Jetzt in der Oberfläche "Create PR" wählen und die Videos im PR am Handy öffnen.`)
  }
  let res
  try {
    res = await viaRelease(repo, `nls-videos-${stamp}`, out)
    ok('als GitHub-Release hochgeladen')
  } catch (e) {
    warn(`Release ging nicht (${String(e.message).split('\n')[0]}), nehme den Branch-Weg`)
    try {
      res = await viaBranch(repo, `videos/${stamp}`, out)
      ok(`als Branch videos/${stamp} hochgeladen`)
    } catch (e2) {
      fail(`Hochladen ging nicht: ${e2.message}`)
    }
  }
  rmSync(dir, { recursive: true, force: true })
  const done = existsSync(STATE) ? JSON.parse(readFileSync(STATE, 'utf8')) : []
  mkdirSync(HOME, { recursive: true })
  writeFileSync(STATE, JSON.stringify([...new Set([...done, ...files])]))
  say(`\nAuf dem Handy öffnen (bei GitHub angemeldet sein, das Repo ist privat):\n  ${res.page}\n`)
  for (const l of res.links) say(`  ${l}`)
}

main().catch((e) => fail(e.message))
