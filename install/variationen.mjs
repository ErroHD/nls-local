#!/usr/bin/env node
// Eigene Variationen sichern und wiederherstellen (Skill nls-variation).
//
//   node install/variationen.mjs sichern                 -> <NLS>/meine-variationen.zip
//   node install/variationen.mjs wiederherstellen DATEI  spielt die Variationen in dieses Programm ein
//   node install/variationen.mjs liste                   zeigt, was zu den Variationen gehört
//
// In der ZIP: der Ordner eigene/, jede eigene neue Datei (Name beginnt mit "eigene-"), und jede Programmdatei, die für
// eine Variation geändert wurde (deine Fassung + die Fassung der Vorlage, auf der sie beruht). Beim Wiederherstellen in
// einer neueren Version werden die Änderungen mit "git merge-file" eingearbeitet (wie ein Update); Konflikte werden
// gemeldet. Gebraucht vor allem in der Handy-Cloud: dort ist jede Maschine neu, die ZIP kommt über den Chat zurück.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { fail, nlsHome, ok, readKit, ROOT, run, say, warn } from './lib/common.mjs'
import { curl } from './lib/net.mjs'
import { readZip } from './lib/unzip.mjs'
import { writeZip } from './lib/zip.mjs'

const [cmd = 'liste', arg] = process.argv.slice(2)
const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'dist-local', '.venv', 'venv', '__pycache__', 'lieferung'])

const sha = (buf) => createHash('sha256').update(buf).digest('hex')
/** git stores text with LF; a Windows checkout may have CRLF: both count as unchanged */
const sameAs = (buf, want) => sha(buf) === want || sha(Buffer.from(buf.toString('latin1').replace(/\r\n/g, '\n'), 'latin1')) === want

function walk(dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(e.name)) continue
    const p = path.join(dir, e.name)
    if (e.isDirectory()) walk(p, out)
    else if (e.isFile()) out.push(p)
  }
  return out
}
const rel = (p) => path.relative(ROOT, p).split(path.sep).join('/')

/** Template files of this version: path -> sha256 (install/files.txt, written at export). */
function templateFiles() {
  const f = path.join(ROOT, 'install', 'files.txt')
  if (!existsSync(f)) fail('install/files.txt fehlt (zu alte Version): erst aktualisieren.')
  const map = new Map()
  for (const line of readFileSync(f, 'utf8').split('\n')) {
    const [, sum, , p] = line.split('\t')
    if (p) map.set(p, sum)
  }
  return map
}

/** What belongs to the customer's variations right now. */
export function collect(root = ROOT, tpl = templateFiles()) {
  const own = []
  const changed = []
  for (const abs of walk(root)) {
    const r = path.relative(root, abs).split(path.sep).join('/')
    if (r.startsWith('eigene/') || path.basename(r).startsWith('eigene-')) {
      if (!tpl.has(r) || !sameAs(readFileSync(abs), tpl.get(r))) own.push(r)
      continue
    }
    if (r === 'install/files.txt' || r === 'nls-kit.json') continue
    if (tpl.has(r) && !sameAs(readFileSync(abs), tpl.get(r))) changed.push(r)
  }
  return { own: own.sort(), changed: changed.sort() }
}

/** The template's version of a file: from git (last release commit) or raw.githubusercontent.com at the version tag. */
async function baseOf(file, kit) {
  const c = await run('git', ['-C', ROOT, 'log', '-1', '--format=%H', '--author=release@nls-local.invalid'])
  const commit = c.code === 0 ? c.stdout.trim() : ''
  if (commit) {
    const r = await run('git', ['-C', ROOT, 'show', `${commit}:${file}`])
    if (r.code === 0) return Buffer.from(r.stdout, 'utf8')
  }
  const url = `https://raw.githubusercontent.com/${kit.templateRepo}/v${kit.version}/${file.split('/').map(encodeURIComponent).join('/')}`
  const r = await curl(['-fsSL', '--retry', '3', url], { binary: true })
  if (r.code !== 0) throw new Error(`Vorlage von ${file} nicht erreichbar (${url})`)
  return r.stdout
}

async function sichern() {
  const kit = readKit()
  const { own, changed } = collect()
  if (!own.length && !changed.length) return say('Noch keine eigenen Variationen.')
  const dir = mkdtempSync(path.join(tmpdir(), 'nls-var-'))
  const entries = []
  const put = (name, buf) => {
    const f = path.join(dir, `${entries.length}`)
    writeFileSync(f, buf)
    entries.push({ name, path: f })
  }
  for (const r of own) put(`eigene-dateien/${r}`, readFileSync(path.join(ROOT, r)))
  for (const r of changed) {
    put(`geaendert/${r}`, readFileSync(path.join(ROOT, r)))
    put(`vorlage/${r}`, await baseOf(r, kit))
  }
  put('info.json', Buffer.from(JSON.stringify({ produkt: 'NLS Local', version: kit.version, gesichert: new Date().toISOString(), eigene: own, geaendert: changed }, null, 1)))
  const zip = path.join(nlsHome(), 'meine-variationen.zip')
  mkdirSync(path.dirname(zip), { recursive: true })
  await writeZip(zip, entries)
  rmSync(dir, { recursive: true, force: true })
  ok(`${zip} (${own.length} eigene Dateien, ${changed.length} geänderte Programmdateien, ${Math.round(statSync(zip).size / 1024)} KB)`)
  say('Diese Datei in den Chat schicken (SendUserFile). In einer neuen Sitzung: node install/variationen.mjs wiederherstellen <Datei>')
}

async function wiederherstellen(file) {
  if (!file || !existsSync(file)) fail('ZIP fehlt: node install/variationen.mjs wiederherstellen <meine-variationen.zip>')
  const items = new Map(readZip(readFileSync(file)).map((e) => [e.name, e.data]))
  const info = JSON.parse(items.get('info.json')?.toString('utf8') ?? 'null')
  if (!info) fail('Das ist keine Variationen-Datei von NLS Local (info.json fehlt).')
  const safe = (r) => {
    if (r.startsWith('/') || r.includes('\\') || r.split('/').some((s) => s === '..' || s === '')) throw new Error(`unsicherer Pfad: ${r}`)
    return path.join(ROOT, ...r.split('/'))
  }
  for (const r of info.eigene) {
    const dest = safe(r)
    mkdirSync(path.dirname(dest), { recursive: true })
    writeFileSync(dest, items.get(`eigene-dateien/${r}`))
  }
  const conflicts = []
  for (const r of info.geaendert) {
    const dest = safe(r)
    const mine = items.get(`geaendert/${r}`)
    const base = items.get(`vorlage/${r}`)
    const cur = existsSync(dest) ? readFileSync(dest) : null
    if (!cur || sha(cur) === sha(base) || sameAs(cur, sha(base))) {
      writeFileSync(dest, mine)
      continue
    }
    if (sha(cur) === sha(mine)) continue
    // newer program version: three-way merge like an update (current file + the customer's change on the old base)
    const tmp = mkdtempSync(path.join(tmpdir(), 'nls-merge-'))
    for (const [n, b] of [['basis', base], ['mein', mine]]) writeFileSync(path.join(tmp, n), b)
    const m = await run('git', ['merge-file', '-L', 'neue Version', '-L', 'Vorlage alt', '-L', 'meine Variation', dest, path.join(tmp, 'basis'), path.join(tmp, 'mein')])
    rmSync(tmp, { recursive: true, force: true })
    if (m.code !== 0) conflicts.push(r)
  }
  ok(`${info.eigene.length} eigene Dateien und ${info.geaendert.length - conflicts.length} von ${info.geaendert.length} Programmänderungen eingespielt (gesichert mit Version ${info.version}).`)
  if (conflicts.length) {
    warn(`Konflikte (Markierungen <<<<<<< in der Datei, nach Skill nls-update lösen): ${conflicts.join(', ')}`)
    process.exit(2)
  }
  say('Danach: cd nls-studio && npm test (muss grün sein).')
}

async function main() {
  if (cmd === 'sichern') return sichern()
  if (cmd === 'wiederherstellen') return wiederherstellen(arg && path.resolve(arg))
  if (cmd === 'liste') {
    const { own, changed } = collect()
    say(`Eigene Dateien (${own.length}):${own.map((r) => `\n  ${r}`).join('')}`)
    return say(`Geänderte Programmdateien (${changed.length}):${changed.map((r) => `\n  ${r}`).join('')}`)
  }
  fail(`Unbekannt: ${cmd}. Möglich: sichern, wiederherstellen <Datei>, liste`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((e) => fail(e.message))
}
