// Failed jobs only tell the customer a short reason ("Interner Fehler im Render-Worker"). The real cause, with its
// stack, goes to logs/errors.log on the render machine, so a failure can be traced after the worker window is gone.
// One file per machine, kept under ~5 MB (the previous file is kept once as errors.1.log). Tokens are masked.
import { appendFileSync, existsSync, mkdirSync, renameSync, statSync } from 'node:fs'
import { constants } from 'node:os'
import path from 'node:path'

export const MAX_BYTES = 5 * 1024 * 1024

/** Masks JWTs and key-like values so a log file can be shared without leaking secrets. */
export function mask(text) {
  return String(text)
    .replace(/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, '…')
    .replace(/\b(sk|sb|pk|key|token|secret)[_-][\w-]{12,}/gi, '…')
}

const ERRNO_TEXT = {
  ENOSPC: 'kein Platz mehr auf dem Laufwerk',
  ENOMEM: 'kein Arbeitsspeicher mehr',
  EIO: 'Lese-/Schreibfehler am Laufwerk',
  EACCES: 'keine Berechtigung',
  EPERM: 'nicht erlaubt',
  ENOENT: 'Datei oder Ordner fehlt',
  EPIPE: 'Gegenstelle hat die Verbindung geschlossen',
  EINVAL: 'ungültiges Argument',
}
const NTSTATUS = { 0xc0000005: 'Zugriffsverletzung (Absturz)', 0xc00000fd: 'Stapelüberlauf', 0xc0000409: 'Speicherfehler (Absturz)', 0xc000013a: 'mit Strg+C abgebrochen' }
const SIGNALS = { 1: 'SIGHUP', 2: 'SIGINT', 6: 'SIGABRT', 9: 'SIGKILL (z. B. kein Speicher mehr)', 11: 'SIGSEGV (Absturz)', 15: 'SIGTERM' }

/**
 * Readable meaning of a tool's exit code. ffmpeg returns AVERROR(errno), a negative errno that Windows reports
 * unsigned: 4294967268 is -28, ENOSPC. Also Windows crash codes (0xC0000005) and Linux signal exits (128 + n).
 */
export function explainExit(code) {
  const n = Number(code)
  if (!Number.isInteger(n) || n === 0) return null
  const signed = n > 0x7fffffff && n <= 0xffffffff ? n - 0x100000000 : n
  if (NTSTATUS[n >>> 0] && n > 0x7fffffff) return `${n} = 0x${(n >>> 0).toString(16).toUpperCase()}, ${NTSTATUS[n >>> 0]}`
  if (signed < 0) {
    const name = Object.entries(constants.errno).find(([, v]) => v === -signed)?.[0]
    const head = n === signed ? `${n}` : `${n} = ${signed}`
    return name ? `${head} = ${name}${ERRNO_TEXT[name] ? ` (${ERRNO_TEXT[name]})` : ''}` : head
  }
  if (n > 128 && n < 160 && SIGNALS[n - 128]) return `${n} = beendet durch ${SIGNALS[n - 128]}`
  return null
}

/** Exit codes in an error message ("… fehlgeschlagen (4294967268)", "exited with code 1"), each explained once. */
export function explainExits(text) {
  const seen = new Set()
  const out = []
  for (const m of String(text).matchAll(/\((-?\d{1,10})\)|code[:= ]+(-?\d{1,10})/gi)) {
    const code = m[1] ?? m[2]
    if (seen.has(code)) continue
    seen.add(code)
    const x = explainExit(code)
    if (x) out.push(`Exit-Code ${x}`)
  }
  return out
}

/** One plain-text block per failure: time, worker, job, format, user-facing reason, then the full error. */
export function formatEntry({ at = new Date(), worker, job, err, reason }) {
  const detail = err?.stack || err?.message || String(err)
  const extra = err?.stderr ? `\nstderr: ${String(err.stderr).slice(-4000)}` : ''
  return mask(
    [
      `=== ${at.toISOString()} · ${worker} · Job ${job?.id ?? '?'} · ${job?.format ?? '?'}${job?.orientation ? ` (${job.orientation})` : ''}`,
      `Kunde sieht: ${reason}`,
      ...explainExits(`${err?.message ?? err} ${err?.code ?? ''}`),
      detail + extra,
      '',
    ].join('\n'),
  )
}

/** Appends an entry; never throws (logging must not break the worker). Returns the file path, or null on failure. */
export function writeErrorLog(dir, entry, max = MAX_BYTES) {
  try {
    mkdirSync(dir, { recursive: true })
    const file = path.join(dir, 'errors.log')
    if (existsSync(file) && statSync(file).size > max) renameSync(file, path.join(dir, 'errors.1.log'))
    appendFileSync(file, entry + '\n')
    return file
  } catch {
    return null
  }
}
