#!/usr/bin/env node
// Holt die neue Version von NLS Local aus dem Vorlagen-Repo (Remote "nls-vorlage") in DEIN Repo.
// Deine eigenen Änderungen (Variationen, Regeln) bleiben erhalten; vorher wird ein Sicherungs-Branch angelegt.
//
//   node install/update.mjs            prüfen + aktualisieren
//   node install/update.mjs --check    nur zeigen, ob es etwas Neues gibt
//
// Exit 0 = aktuell/aktualisiert, 2 = Konflikte (Claude löst sie nach .claude/skills/nls-update), 1 = Fehler.
import { fail, ok, readKit, repoFromUrl, run, say, warn } from './lib/common.mjs'

const CHECK = process.argv.includes('--check')

async function git(args, allowFail = false) {
  const r = await run('git', args)
  if (r.code !== 0 && !allowFail) fail(`git ${args.join(' ')}:\n${r.stderr.trim() || r.stdout.trim()}`)
  return r
}

async function main() {
  const kit = readKit()
  const url = `https://github.com/${kit.templateRepo}.git`
  if ((await git(['rev-parse', '--git-dir'], true)).code !== 0) {
    fail('Dieser Ordner ist kein Git-Repo (aus der ZIP installiert). Update: den Installationsbefehl (get.ps1 / get.sh) nochmal ausführen; er behält deine Daten in ~/NLS.')
  }
  // installed with get.ps1/get.sh: origin IS the public repo; a fork/template copy (phone) gets a second remote
  const origin = repoFromUrl((await git(['remote', 'get-url', 'origin'], true)).stdout)
  const REMOTE = origin?.toLowerCase() === kit.templateRepo.toLowerCase() ? 'origin' : 'nls-vorlage'
  if (REMOTE !== 'origin') {
    const remotes = (await git(['remote'])).stdout.split('\n').map((s) => s.trim())
    if (!remotes.includes(REMOTE)) await git(['remote', 'add', REMOTE, url])
    else await git(['remote', 'set-url', REMOTE, url])
  }

  const f = await git(['fetch', '--quiet', REMOTE, 'main'], true)
  if (f.code !== 0) {
    if (/not enabled for this session|403/.test(f.stderr)) fail(`Diese Cloud-Sitzung darf ${kit.templateRepo} nicht lesen: das Repo ${kit.templateRepo} in der Repo-Auswahl zusätzlich hinzufügen.`)
    fail(`${kit.templateRepo} ist nicht erreichbar (Internet?).\n${f.stderr.trim()}`)
  }
  const theirs = JSON.parse((await git(['show', `${REMOTE}/main:nls-kit.json`])).stdout)
  say(`Deine Version: ${kit.version}   Neueste Version: ${theirs.version}`)
  const behind = (await git(['rev-list', '--count', `HEAD..${REMOTE}/main`], true)).stdout.trim()
  const base = await git(['merge-base', 'HEAD', `${REMOTE}/main`], true)
  if (base.code === 0 && behind === '0') return ok('Du bist aktuell.')
  if (CHECK) return say('Es gibt eine neue Version. Aktualisieren: node install/update.mjs')

  const dirty = (await git(['status', '--porcelain'])).stdout.trim()
  if (dirty) fail('Es gibt ungespeicherte Änderungen. Erst committen (Claude: "git add -A && git commit -m ..."), dann nochmal.')
  const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '')
  await git(['branch', `sicherung/vor-update-${stamp}`])
  ok(`Sicherung: Branch sicherung/vor-update-${stamp}`)

  // "Use this template" copies have their own history: the first update needs --allow-unrelated-histories
  const m = await git(['-c', 'user.name=NLS Local Update', '-c', 'user.email=nls-local@users.noreply.github.com', 'merge', '--no-edit', ...(base.code === 0 ? [] : ['--allow-unrelated-histories']), '-m', `NLS Local Update auf ${theirs.version}`, `${REMOTE}/main`], true)
  if (m.code !== 0) {
    const conflicts = (await git(['diff', '--name-only', '--diff-filter=U'], true)).stdout.trim().split('\n').filter(Boolean)
    say(`\nKONFLIKTE in ${conflicts.length} Datei(en):\n${conflicts.map((c) => `  ${c}`).join('\n')}`)
    say('\nClaude löst sie nach der Anleitung im Skill nls-update (eigene Variationen und Regeln behalten, sonst die neue Version nehmen).')
    process.exit(2)
  }
  ok(`Aktualisiert auf ${theirs.version}.`)
  if (JSON.stringify(theirs.assets) !== JSON.stringify(kit.assets)) warn(`Neues Materialpaket ${theirs.assets.version}: als Nächstes "node install/assets.mjs" ausführen.`)
  const changed = (await git(['diff', '--name-only', 'HEAD@{1}', 'HEAD'], true)).stdout
  if (/package-lock\.json/.test(changed)) warn('Node-Pakete haben sich geändert: das Installationsskript nochmal laufen lassen (es macht nur npm ci).')
  if (/requirements\.txt/.test(changed)) warn('Python-Pakete haben sich geändert: das Installationsskript nochmal laufen lassen.')
  say(`\nDanach prüfen: cd nls-studio && npm test && npm run local:check`)
}

main().catch((e) => fail(e.message))
