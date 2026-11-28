// Shared helpers for the NLS Local install scripts (assets, update, deliver, inbox).
// Plain Node 22, no npm packages: these run before `npm ci`.
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createReadStream, createWriteStream, existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')

export function readKit() {
  const kit = JSON.parse(readFileSync(path.join(ROOT, 'nls-kit.json'), 'utf8'))
  if (!kit.templateRepo || kit.templateRepo.includes('CHANGE-ME')) {
    fail('nls-kit.json: "templateRepo" ist nicht gesetzt. Bitte beim Verkäufer melden (Vorlage falsch exportiert).')
  }
  return kit
}

export const say = (msg) => console.log(msg)
export const ok = (msg) => console.log(`  OK     ${msg}`)
export const warn = (msg) => console.log(`  HINWEIS ${msg}`)
export function fail(msg, code = 1) {
  console.error(`\nFEHLER: ${msg}`)
  process.exit(code)
}

export function fmtBytes(n) {
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)} GB`
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)} MB`
  if (n >= 1e3) return `${(n / 1e3).toFixed(0)} KB`
  return `${n} B`
}

export async function sha256File(file) {
  const h = createHash('sha256')
  for await (const c of createReadStream(file, { highWaterMark: 1 << 20 })) h.update(c)
  return h.digest('hex')
}

/** Runs a command, resolves {code, stdout, stderr}. Never throws on a non-zero exit. */
export function run(cmd, args, opts = {}) {
  return new Promise((resolve) => {
    const p = spawn(cmd, args, { cwd: opts.cwd ?? ROOT, env: opts.env ?? process.env, shell: false, windowsHide: true })
    let stdout = ''
    let stderr = ''
    p.stdout.on('data', (d) => (stdout += d))
    p.stderr.on('data', (d) => (stderr += d))
    if (opts.input) p.stdin.end(opts.input)
    else p.stdin.end()
    p.on('error', (e) => resolve({ code: 127, stdout, stderr: String(e) }))
    p.on('close', (code) => resolve({ code, stdout, stderr }))
  })
}

export async function ghJson(endpoint, extra = []) {
  const r = await run('gh', ['api', ...extra, endpoint])
  if (r.code !== 0) {
    const e = new Error(`gh api ${endpoint}: ${r.stderr.trim() || r.stdout.trim()}`)
    e.stderr = r.stderr
    throw e
  }
  return JSON.parse(r.stdout)
}

/**
 * Downloads a release asset through `gh api` (REST only: the Claude cloud GitHub proxy blocks GraphQL,
 * and `gh` there needs no token). Streams to `dest`, calls onBytes(n) for progress.
 */
export function ghDownloadAsset(repo, assetId, dest, onBytes = () => {}) {
  return new Promise((resolve, reject) => {
    const out = createWriteStream(dest)
    const p = spawn('gh', ['api', '-H', 'Accept: application/octet-stream', `repos/${repo}/releases/assets/${assetId}`], { windowsHide: true })
    let err = ''
    p.stdout.on('data', (d) => onBytes(d.length))
    p.stdout.pipe(out)
    p.stderr.on('data', (d) => (err += d))
    p.on('error', reject)
    p.on('close', (code) => {
      out.end(() => (code === 0 ? resolve() : reject(new Error(`Download fehlgeschlagen (gh api, Code ${code}): ${err.trim()}`))))
    })
  })
}

/** NLS_HOME exactly as nls-studio/local/lib/config.mjs resolves it: env, ~/.nls-local.json, ~/NLS. */
export function nlsHome() {
  if (process.env.NLS_HOME) return path.resolve(process.env.NLS_HOME)
  try {
    const p = JSON.parse(readFileSync(path.join(homedir(), '.nls-local.json'), 'utf8'))
    if (p?.home) return path.resolve(p.home)
  } catch {
    /* no pointer */
  }
  return path.join(homedir(), 'NLS')
}

/** NLS_ASSETS: env, "assets" in <NLS_HOME>/settings.json, <NLS_HOME>/assets (nls-studio/local/ASSETS.md). */
export function nlsAssets() {
  if (process.env.NLS_ASSETS) return path.resolve(process.env.NLS_ASSETS)
  try {
    const s = JSON.parse(readFileSync(path.join(nlsHome(), 'settings.json'), 'utf8'))
    if (s?.assets) return path.resolve(s.assets)
  } catch {
    /* no settings yet */
  }
  return path.join(nlsHome(), 'assets')
}

/**
 * Maps a pack path to a file on disk, refusing anything that could escape. Paths are relative to NLS_ASSETS, except
 * "home/…", which goes to NLS_HOME: the sample Just Cut takes land in <NLS_HOME>/Material/JustCut, where NLS Local
 * reads the customer's own takes too (nls-studio/local/lib/config.mjs, studioLibrary).
 */
export function targetFor(packPath, root = nlsAssets(), home = nlsHome()) {
  if (packPath.startsWith('/') || packPath.split('/').some((s) => s === '..' || s === '' || s === '.') || /^[a-zA-Z]:/.test(packPath) || packPath.includes('\\')) {
    throw new Error(`unsicherer Pfad im Paket: ${packPath}`)
  }
  const segs = packPath.split('/')
  if (segs[0] === 'home') {
    if (segs.length < 3) throw new Error(`unsicherer Pfad im Paket: ${packPath}`)
    return path.join(home, ...segs.slice(1))
  }
  return path.join(root, ...segs)
}

/** owner/name of a git remote URL, also for proxy URLs like http://127.0.0.1:1234/git/owner/name. */
export function repoFromUrl(url) {
  const m = String(url).trim().replace(/\.git$/, '').match(/[/:]([^/:]+)\/([^/]+)$/)
  return m ? `${m[1]}/${m[2]}` : null
}

export async function ownRepo() {
  if (process.env.NLS_REPO) return process.env.NLS_REPO
  const r = await run('git', ['remote', 'get-url', 'origin'])
  const repo = r.code === 0 ? repoFromUrl(r.stdout) : null
  if (!repo) fail('Kann dein GitHub-Repo nicht erkennen (git remote "origin" fehlt). Repo mit "gh repo clone" holen.')
  return repo
}

/**
 * Where the asset pack comes from: NLS_ASSETS_URL alone, else the public GitHub release and the mirrors in nls-kit.json.
 * A mirror is a folder URL holding manifest.json and the parts; "{version}" / "{tag}" in it are filled in (without a
 * placeholder "/<tag>" is appended). Claude cloud sessions without a repository get 403 for every GitHub release
 * (Anthropic's GitHub proxy), so in the cloud the mirrors come first; on PCs GitHub comes first.
 */
export function assetSources(kit, env = process.env, cloud = false) {
  if (env.NLS_ASSETS_URL) return [env.NLS_ASSETS_URL.replace(/\/$/, '')]
  const gh = `https://github.com/${kit.templateRepo}/releases/download/${kit.assets.tag}`
  const mirrors = (kit.mirrors ?? []).map((m) => {
    const s = String(m).replace(/\/$/, '')
    return /\{(version|tag)\}/.test(s) ? s.replaceAll('{version}', kit.assets.version).replaceAll('{tag}', kit.assets.tag) : `${s}/${kit.assets.tag}`
  })
  return cloud ? [...mirrors, gh] : [gh, ...mirrors]
}

/** owner/name of the git remote "origin" in the program folder, or null (no git, no remote, ZIP/raw install). */
export async function originRepo(cwd = ROOT) {
  const r = await run('git', ['-C', cwd, 'remote', 'get-url', 'origin'])
  return r.code === 0 ? repoFromUrl(r.stdout) : null
}

export const isCloud = () => Boolean(process.env.CLAUDE_CODE_REMOTE) || existsSync('/.nls-cloud')
