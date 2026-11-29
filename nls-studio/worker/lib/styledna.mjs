// Install-unique style DNA (owner 2026-11-29: "Hunderte Leute benutzen den Prompt auf verschiedenen PCs ... auf 100
// Accounts hat jeder gefühlt die gleichen Videos"). Every NLS Local install creates a random id once (crypto, kept in
// NLS_HOME/install-id.json, never sent anywhere) and derives a personal lean from it: weights over every axis the
// variety pickers choose from (themes, palettes, stages, fonts, design variants, scene types, caption looks, sound
// kits, structures ...). Two customers' feeds lean towards different looks, and the id is mixed into every job seed,
// so the same take on two PCs never gives the same video. The per-customer history rules (never one of the last N)
// stay as they are: the DNA only weights what the history leaves in the pool. Rules: local/RULES.md.
//
// Without an id (the seller's own server, the tests) every picker behaves exactly as before: weights are all 1 and
// seeds stay untouched.
import { createHash, randomBytes } from 'node:crypto'
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import path from 'node:path'

export const INSTALL_FILE = 'install-id.json'

/** A fresh install id: 128 random bits as hex. */
export const newInstallId = () => randomBytes(16).toString('hex')

const readId = (file) => {
  try {
    const j = JSON.parse(readFileSync(file, 'utf8'))
    return /^[0-9a-f]{32}$/.test(String(j?.id)) ? j.id : null
  } catch {
    return null
  }
}
const writeId = (file, id) => {
  mkdirSync(path.dirname(file), { recursive: true })
  writeFileSync(`${file}.tmp`, JSON.stringify({ id, created: new Date().toISOString(), note: 'Persönliche Stil-DNA dieser Installation. Bleibt auf diesem Computer, wird nie gesendet.' }, null, 1))
  renameSync(`${file}.tmp`, file)
}

/**
 * The install id of this NLS folder, created on first use (atomic write; a broken file is replaced). `mirror`: a copy
 * in the customer's own folder `eigene/` (backed up with the customer's variations, so a new cloud session or a new
 * NLS folder keeps the same style DNA); an id found only there is taken back.
 */
export function ensureInstallId(home, { mirror = null } = {}) {
  const file = path.join(home, INSTALL_FILE)
  const id = readId(file) ?? (mirror ? readId(mirror) : null) ?? newInstallId()
  if (readId(file) !== id) writeId(file, id)
  if (mirror && readId(mirror) !== id) {
    try {
      writeId(mirror, id)
    } catch {
      // the program folder may be read-only: the NLS folder keeps it
    }
  }
  return id
}

/** Reads the id without creating one (null when there is none). */
export const readInstallId = (home) => readId(path.join(home, INSTALL_FILE))

const h32 = (s) => createHash('sha256').update(String(s)).digest().readUInt32LE(0)
/** Standard normal from a uniform (Acklam-free logit approximation, good enough for a lean). */
const z = (u) => Math.log(u / (1 - u)) / 1.7

/**
 * How strongly each axis leans (sigma of the log-weight). Higher = this customer's feed sticks more to its favourites
 * on that axis. Axes not listed lean with DEFAULT_SPREAD.
 */
export const SPREAD = { palette: 1.5, stage: 1.3, font: 1.3, stroke: 1.0, glow: 0.8, structure: 1.2, hook: 1.3, curve: 1.2, rhythm: 1.1, length: 1.0, ending: 1.1, perMin: 0.9, soundKit: 1.3, sfx: 1.2, capLook: 1.4, scene: 1.1, design: 1.3 }
export const DEFAULT_SPREAD = 1.2

/** The DNA of an install id: `weight(axis, name)` > 0, `salt` for the seeds, `tag` (short, for logs; not the id). */
export function styleDna(id) {
  if (!id) return null
  const tag = createHash('sha256').update(`tag:${id}`).digest('hex').slice(0, 8)
  const salt = h32(`salt:${id}`)
  const cache = new Map()
  const weight = (axis, name) => {
    const k = `${axis}\u0000${name}`
    let w = cache.get(k)
    if (w === undefined) {
      const ax = String(axis).split(':')[0]
      const u = (h32(`w:${id}:${axis}:${name}`) + 0.5) / 4294967297
      w = Math.exp((SPREAD[ax] ?? DEFAULT_SPREAD) * z(u))
      cache.set(k, w)
    }
    return w
  }
  return { tag, salt, weight }
}

// ---- the install's DNA, set once by the worker at start (one process = one install)
let current = null
export const setStyleDna = (dna) => (current = dna ?? null)
export const getStyleDna = () => current

/** Loads the DNA of this install: NLS_INSTALL_ID (simulations), else NLS_HOME/install-id.json (created when missing). */
export function loadStyleDna(env = process.env) {
  if (env.NLS_STYLE_DNA === 'off') return setStyleDna(null)
  const id = env.NLS_INSTALL_ID || (env.NLS_HOME ? ensureInstallId(env.NLS_HOME) : null)
  return setStyleDna(id ? styleDna(id) : null)
}

/** Weight of `name` on `axis` under the current DNA (1 without one). */
export const dnaWeight = (axis, name, dna = current) => (dna ? dna.weight(axis, name) : 1)

/** The job seed with the install mixed in (unchanged without a DNA). */
export function mixSeed(seed, dna = current) {
  if (!dna) return seed >>> 0
  let h = (seed >>> 0) ^ dna.salt
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  return (h ^ (h >>> 16)) >>> 0
}

/**
 * One of `list` with the random number `r()`: uniform without a DNA (exactly the old `list[floor(r * n)]`), else
 * weighted by the DNA's lean on `axis`. `nameOf` turns an entry into the name the DNA weighs.
 */
export function pickWeighted(list, r, axis, nameOf = (x) => x, dna = current) {
  if (!list.length) return undefined
  const u = r()
  if (!dna || !axis) return list[Math.floor(u * list.length)]
  // `axis` may be a function entry -> weight (a pair of axes: palette x stage)
  const ws = list.map((x) => (typeof axis === 'function' ? axis(x, dna) : dna.weight(axis, nameOf(x))))
  const total = ws.reduce((a, b) => a + b, 0)
  let acc = 0
  for (let i = 0; i < list.length; i++) {
    acc += ws[i] / total
    if (u < acc) return list[i]
  }
  return list.at(-1)
}

/** `list` ordered by the DNA's lean on `axis` with a seeded jitter (no DNA: a seeded shuffle). */
export function rankWeighted(list, r, axis, nameOf = (x) => x, dna = current) {
  // Efraimidis-Spirakis: key = u^(1/w), highest first = a weighted random order
  const w = (x) => (!dna || !axis ? 1 : typeof axis === 'function' ? axis(x, dna) : dna.weight(axis, nameOf(x)))
  return list.map((x) => ({ x, k: Math.pow(Math.max(1e-9, r()), 1 / w(x)) })).sort((a, b) => b.k - a.k).map((e) => e.x)
}

/** The axis names this install leans to most, for the customer's Claude (variation status): top `n` per axis. */
export function favourites(axes, n = 3, dna = current) {
  if (!dna) return {}
  return Object.fromEntries(Object.entries(axes).map(([axis, names]) => [axis, [...names].sort((a, b) => dna.weight(axis, b) - dna.weight(axis, a)).slice(0, n)]))
}
