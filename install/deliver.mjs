#!/usr/bin/env node
// Bringt fertige Videos aufs Handy (oder auf einen anderen Rechner).
//
// Am Handy (Claude Code in der Cloud) zuerst: "--chat" listet die neuen Dateien, Claude schickt sie mit SendUserFile direkt
// in den Chat (Dateikarte zum Antippen). Die Wege unten nur, wenn das nicht geht.
//
// Weg A, ohne GitHub: "--link"
//   Lädt die Videos zu einem anonymen, befristeten Datei-Dienst hoch und zeigt je Video einen Link zum Antippen.
//   Zuerst filebin.net (Link mit 24 Zufallszeichen, nach 6 Tagen automatisch gelöscht), wenn das nicht geht gofile.io.
//   Der Link ist nicht öffentlich gelistet, aber nicht passwortgeschützt: Wer ihn kennt, kann das Video laden.
//   Die Prüfsumme jeder Datei wird nach dem Hochladen verglichen. Hochgeladen wird nur dorthin, nirgends sonst.
// Weg B, mit eigenem privaten GitHub-Repo: GitHub-Release "nls-videos-<Zeit>" (bis 2 GB), sonst Branch "videos/<Zeit>".
//
//   node install/deliver.mjs                  neue Videos (seit der letzten Lieferung); Weg automatisch
//   node install/deliver.mjs --chat           neue Dateien auflisten (für SendUserFile) und als geliefert merken
//   node install/deliver.mjs --link           Weg A erzwingen
//   node install/deliver.mjs --github         Weg B erzwingen
//   node install/deliver.mjs DATEI...         genau diese Dateien
//   node install/deliver.mjs --letzte 3       die 3 neuesten
//   node install/deliver.mjs --loeschen       alle bisher per Link hochgeladenen Videos dort wieder löschen
//   node install/deliver.mjs --commit-only    nur committen nach lieferung/ (Agenten ohne Push, z. B. Codex: dann "Create PR")
//   node install/deliver.mjs --zip            zusätzlich eine ZIP mit galerie.html (zum Ansehen am PC)
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { fail, fmtBytes, nlsHome, ok, originRepo, readKit, ROOT, run, say, warn } from './lib/common.mjs'
import { filebinBinUrl, filebinDelete, filebinLock, filebinUpload, gofileDelete, gofileUpload, newBinName } from './lib/linkhost.mjs'
import { readZip } from './lib/unzip.mjs'
import { writeZip } from './lib/zip.mjs'

const args = process.argv.slice(2)
const opt = (f, d = null) => (args.includes(f) ? args[args.indexOf(f) + 1] : d)
const HOME = nlsHome()
const VIDEOS = path.join(HOME, 'Videos')
const STATE = path.join(HOME, '.geliefert.json')
const LINKS = path.join(HOME, '.links.json')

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

/** ASCII file names (hosts and phones handle them better). The still image travels along. */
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

// ---------------------------------------------------------------- Weg A: anonymous link

const readLinks = () => (existsSync(LINKS) ? JSON.parse(readFileSync(LINKS, 'utf8')) : [])
const saveLinks = (l) => {
  mkdirSync(HOME, { recursive: true })
  writeFileSync(LINKS, JSON.stringify(l, null, 1))
}

async function viaFilebin(files) {
  const bin = newBinName()
  const links = []
  let expires = null
  for (const f of files) {
    say(`  lade hoch: ${f.name} (${fmtBytes(f.size)}) ...`)
    const r = await filebinUpload(bin, f.path, f.name, f.size)
    expires = r.expires
    links.push({ name: f.name, url: r.url, isVideo: f.isVideo })
  }
  await filebinLock(bin)
  return { host: 'filebin', id: bin, page: filebinBinUrl(bin), links, expires }
}

async function viaGofile(files) {
  let folder = null
  const links = []
  for (const f of files) {
    say(`  lade hoch: ${f.name} (${fmtBytes(f.size)}) ...`)
    folder = await gofileUpload(f.path, f.size, folder)
    links.push({ name: f.name, url: folder.page, isVideo: f.isVideo })
  }
  return { host: 'gofile', id: folder.folderId, token: folder.token, page: folder.page, links, expires: null }
}

async function deliverLink(out) {
  const order = opt('--host') === 'gofile' ? [viaGofile] : opt('--host') === 'filebin' ? [viaFilebin] : [viaFilebin, viaGofile]
  let res = null
  for (const via of order) {
    try {
      res = await via(out)
      ok(`hochgeladen (${res.host}), Prüfsummen stimmen`)
      break
    } catch (e) {
      const msg = String(e.message)
      warn(`${via === viaFilebin ? 'filebin.net' : 'gofile.io'} ging nicht: ${msg.split('\n')[0].slice(0, 200)}`)
      if (/host_not_allowed|\b403\b/.test(msg)) warn('Vermutlich blockiert das Netzwerk der Cloud-Umgebung diese Domain (siehe Masterprompt: Netzwerk "Full" oder Domains erlauben).')
    }
  }
  if (!res) fail('Hochladen ging bei keinem Dienst. Netzwerk der Umgebung prüfen: "Full" oder filebin.net, *.filebin.net, *.gofile.io erlauben.')
  const all = readLinks()
  all.push({ ...res, at: new Date().toISOString() })
  saveLinks(all)
  const until = res.expires ? new Date(res.expires).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' }) : null
  say(`\nAuf dem Handy antippen (Video öffnen, dann Teilen -> "Video sichern" bzw. Herunterladen):`)
  if (res.host === 'filebin') {
    for (const l of res.links.filter((x) => x.isVideo)) say(`  ${l.url}`)
    say(`  Alle Dateien: ${res.page}`)
    say(`\nBeim ersten Öffnen zeigt filebin einmal eine Warnseite: "Proceed to download" antippen.`)
  } else {
    say(`  ${res.page}   (dort "Download" antippen)`)
  }
  say(
    `\nGut zu wissen: Der Link ist nirgends gelistet und nicht zu erraten, aber nicht passwortgeschützt. Wer ihn hat, kann das Video laden.` +
      (until ? ` Er wird am ${until} automatisch gelöscht.` : ' Gofile nennt kein festes Ablaufdatum.') +
      `\nSofort löschen, wenn die Videos auf dem Handy sind: node install/nls.mjs liefern --loeschen`,
  )
  return true
}

async function deleteLinks() {
  const all = readLinks()
  if (!all.length) return say('Keine hochgeladenen Links gespeichert.')
  const keep = []
  for (const l of all) {
    try {
      const gone = l.host === 'filebin' ? await filebinDelete(l.id) : await gofileDelete({ token: l.token, folderId: l.id })
      if (!gone) throw new Error('Dienst hat das Löschen nicht bestätigt')
      ok(`gelöscht: ${l.page}`)
    } catch (e) {
      warn(`${l.page}: ${String(e.message).slice(0, 160)}`)
      keep.push(l)
    }
  }
  saveLinks(keep)
  if (keep.length) fail(`${keep.length} Link(s) konnten nicht gelöscht werden (später nochmal: --loeschen).`)
}

// ---------------------------------------------------------------- Weg B: own private GitHub repo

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

async function deliverGithub(repo, stamp, out) {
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
      fail(`Hochladen ging nicht: ${e2.message}\nOhne GitHub geht es so: node install/nls.mjs liefern --link`)
    }
  }
  say(`\nAuf dem Handy öffnen (bei GitHub angemeldet sein, das Repo ist privat):\n  ${res.page}\n`)
  for (const l of res.links) say(`  ${l}`)
}

/**
 * Which way: --link / --github win; otherwise GitHub only with the customer's own repo as origin. A program folder
 * cloned straight from the public template (or installed without git) has no repo of the customer: link.
 */
export function chooseMode({ flags, origin, templateRepo }) {
  if (flags.includes('--link')) return 'link'
  if (flags.includes('--github')) return 'github'
  if (!origin || origin.toLowerCase() === String(templateRepo).toLowerCase()) return 'link'
  return 'github'
}

export const SHARE_LINE = 'Antippen → Teilen → TikTok oder CapCut (oder „Video sichern“ und dann in TikTok öffnen).'

/**
 * A slideshow ZIP becomes what the chat can show: the slide images (01.png, 02.png, …) in <NLS>/Lieferung/<name>/ and
 * the texts. caption.txt is the post text, sound.txt the sound hint (no file goes to the chat for them).
 */
export function unpackSlideshow(zipFile, destRoot) {
  const entries = readZip(readFileSync(zipFile))
  const dest = path.join(destRoot, path.basename(zipFile).replace(/\.zip$/i, ''))
  mkdirSync(dest, { recursive: true })
  const images = []
  let caption = ''
  let sound = ''
  for (const e of entries) {
    const base = path.basename(e.name)
    if (/\.(png|jpe?g|webp)$/i.test(base)) {
      const f = path.join(dest, base)
      writeFileSync(f, e.data)
      images.push(f)
    } else if (base === 'caption.txt') caption = e.data.toString('utf8').trim()
    else if (base === 'sound.txt') sound = e.data.toString('utf8').trim()
  }
  images.sort()
  return { dir: dest, images, caption, sound }
}

/**
 * --chat: what Claude sends straight into the chat with SendUserFile (display "render": the Claude app shows the video
 * or the image inline). Videos as MP4, slideshows as their single images plus the caption as chat text; the ZIP only
 * as an optional extra. Nothing is uploaded here; the files are marked as delivered.
 */
export function chatItems(files, destRoot) {
  return files.map((f) => {
    if (/\.zip$/i.test(f)) return { type: 'slideshow', zip: f, ...unpackSlideshow(f, destRoot) }
    return { type: 'video', file: f, size: statSync(f).size }
  })
}

function listForChat(files) {
  const items = chatItems(files, path.join(HOME, 'Lieferung'))
  if (args.includes('--json')) say(JSON.stringify({ share: SHARE_LINE, items }, null, 1))
  else {
    say('Mit SendUserFile in den Chat schicken (display: "render", damit es im Chat sichtbar ist):')
    for (const it of items) {
      if (it.type === 'video') {
        say(`\nVIDEO  ${it.file}   (${fmtBytes(it.size)})`)
        say(`  Nachricht: "🎬 Dein Video ist fertig. ${SHARE_LINE}"`)
      } else {
        say(`\nSLIDESHOW  ${it.images.length} Bilder (der Reihe nach einzeln schicken):`)
        for (const img of it.images) say(`  BILD  ${img}`)
        say(`  Nachricht: "🖼️ Deine Slideshow (${it.images.length} Bilder, der Reihe nach). Bilder speichern → TikTok → Foto-Slideshow."`)
        say(`  Text zum Posten (in die Nachricht schreiben, keine Datei):\n${it.caption ? it.caption.split('\n').map((l) => `    ${l}`).join('\n') : '    (kein Text)'}`)
        if (it.sound) say(`  Sound (ein Satz dazu): ${it.sound.replace(/\s+/g, ' ')}`)
        say(`  Nur auf Wunsch „alles auf einmal“: ${it.zip}`)
      }
    }
  }
  say('\nGeht das Senden nicht (zu groß, keine Dateikarte): node install/nls.mjs liefern --link --letzte ' + files.length)
  const done = existsSync(STATE) ? JSON.parse(readFileSync(STATE, 'utf8')) : []
  mkdirSync(HOME, { recursive: true })
  writeFileSync(STATE, JSON.stringify([...new Set([...done, ...files])]))
}

async function main() {
  if (args.includes('--loeschen')) return deleteLinks()
  const files = pick()
  if (!files.length) return say('Keine neuen Videos. (Alle nochmal: --letzte 5)')
  if (args.includes('--chat')) return listForChat(files)
  const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '')
  const origin = await originRepo()
  const mode = args.includes('--commit-only') ? 'commit' : chooseMode({ flags: args, origin, templateRepo: readKit().templateRepo })
  if (mode === 'github' && origin && origin.toLowerCase() === readKit().templateRepo.toLowerCase()) {
    fail(`Das ist das öffentliche Vorlagen-Repo (${origin}), nicht deins. Dorthin wird nie etwas hochgeladen. Nimm --link.`)
  }
  const { dir, out } = stage(files)
  say(`${files.length} Video(s), ${fmtBytes(out.reduce((s, f) => s + f.size, 0))}, Weg: ${mode === 'link' ? 'Link (ohne GitHub)' : mode === 'github' ? `GitHub ${origin}` : 'Commit'}`)
  if (args.includes('--zip')) {
    const html = path.join(dir, 'galerie.html')
    writeFileSync(html, gallery(out))
    const zip = path.join(dir, `nls-videos-${stamp}.zip`)
    await writeZip(zip, [{ name: 'galerie.html', path: html }, ...out.map((f) => ({ name: f.name, path: f.path }))])
    out.push({ src: zip, name: path.basename(zip), path: zip, size: statSync(zip).size, isVideo: false })
  }
  if (mode === 'commit') {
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
  if (mode === 'link') await deliverLink(out)
  else await deliverGithub(origin, stamp, out)
  rmSync(dir, { recursive: true, force: true })
  const done = existsSync(STATE) ? JSON.parse(readFileSync(STATE, 'utf8')) : []
  mkdirSync(HOME, { recursive: true })
  writeFileSync(STATE, JSON.stringify([...new Set([...done, ...files])]))
}

// run as a program (node install/deliver.mjs), not when a test imports chooseMode
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((e) => fail(e.message))
}
