// NLS Local: who sits on a port. The server only starts on a port nobody else answers on, and the TikTok Studio of this
// install gets a port that is really free (a Studio of another install on 5192 was used by our worker, 2026-11-28).
import net from 'node:net'

/** true when something accepts a connection on `port` at `host` (127.0.0.1 or ::1). */
export function answers(port, host = '127.0.0.1', timeoutMs = 800) {
  return new Promise((resolve) => {
    const s = net.connect({ port, host })
    const done = (v) => {
      s.destroy()
      resolve(v)
    }
    s.setTimeout(timeoutMs, () => done(false))
    s.once('connect', () => done(true))
    s.once('error', () => done(false))
  })
}

/** true when this process could listen on 127.0.0.1:`port` right now. */
export function canBind(port, host = '127.0.0.1') {
  return new Promise((resolve) => {
    const srv = net.createServer()
    srv.once('error', () => resolve(false))
    srv.listen(port, host, () => srv.close(() => resolve(true)))
  })
}

/** The port is taken: something answers on IPv4 or IPv6 localhost ("localhost" in a browser may mean either), or it cannot be bound. */
export async function portTaken(port) {
  if ((await answers(port, '127.0.0.1')) || (await answers(port, '::1'))) return true
  return !(await canBind(port))
}

/** GET a JSON identity endpoint; null when nothing (or no JSON) answers. */
export async function identity(url, timeoutMs = 1500, fetchImpl = globalThis.fetch) {
  try {
    const r = await fetchImpl(url, { headers: { 'X-NLS': '1' }, signal: AbortSignal.timeout(timeoutMs) })
    const j = await r.json()
    return j && typeof j === 'object' ? j : null
  } catch {
    return null
  }
}

const same = (a, b) => (process.platform === 'win32' ? String(a ?? '').toLowerCase() === String(b ?? '').toLowerCase() : String(a ?? '') === String(b ?? ''))

/**
 * What is on our site port, in plain German: `free`, `self` (this install runs already), `other-install` (NLS Local
 * from another folder) or `foreign` (some other program). `who` is the whoami answer when there is one.
 */
export async function siteOccupant(port, home, { taken = portTaken, ask = identity } = {}) {
  if (!(await taken(port))) return { kind: 'free' }
  const who = (await ask(`http://127.0.0.1:${port}/api/local/whoami`)) ?? (await ask(`http://[::1]:${port}/api/local/whoami`))
  if (who?.app !== 'nls-local') return { kind: 'foreign', who }
  return { kind: same(who.home, home) ? 'self' : 'other-install', who }
}

/** The message and exit code for a site port that is not free (null when it is). */
export function occupiedMessage(occ, port, home) {
  if (occ.kind === 'free') return null
  if (occ.kind === 'self') return { code: 3, text: `NLS Local läuft schon für diesen Ordner (${home}): http://127.0.0.1:${port} im Browser öffnen. Kein zweiter Start.` }
  if (occ.kind === 'other-install') return { code: 2, text: `Port ${port} gehört einer anderen NLS-Local-Installation (Ordner ${occ.who.home}). Diese hier startet nicht: die andere beenden oder hier NLS_PORT auf einen freien Port setzen (z. B. NLS_PORT=${port + 10}).` }
  return { code: 2, text: `Port ${port} ist von einem anderen Programm belegt (kein NLS Local). NLS Local startet nicht: das Programm beenden oder NLS_PORT auf einen freien Port setzen (z. B. NLS_PORT=${port + 10}).` }
}

/** The first port from `start` on (at most `tries`) that is free and not in `avoid`; null when none is. */
export async function freePort(start, { avoid = [], tries = 20, taken = portTaken } = {}) {
  for (let p = start; p < start + tries && p <= 65535; p++) {
    if (avoid.includes(p)) continue
    if (!(await taken(p))) return p
  }
  return null
}
