import http from 'node:http'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { freePort, occupiedMessage, portTaken, siteOccupant } from './ports.mjs'

// a stand-in for "something else on the port": a server that answers whoami like NLS Local (or not at all)
let srv
let port
let answer = null
beforeAll(async () => {
  srv = http.createServer((req, res) => {
    if (answer && req.url === '/api/local/whoami') {
      res.writeHead(200, { 'Content-Type': 'application/json' })
      return res.end(JSON.stringify(answer))
    }
    res.writeHead(404)
    res.end('nope')
  })
  await new Promise((r) => srv.listen(0, '127.0.0.1', r))
  port = srv.address().port
})
afterAll(() => new Promise((r) => srv.close(r)))

describe('ports (who is on the port)', () => {
  it('sees a taken and a free port', async () => {
    expect(await portTaken(port)).toBe(true)
    const p = await freePort(port + 1, { tries: 50 })
    expect(p).toBeGreaterThan(port)
    expect(await portTaken(p)).toBe(false)
  })

  it('tells this install, another install and a foreign program apart', async () => {
    const home = 'C:\\Users\\kunde\\NLS'
    answer = null
    expect((await siteOccupant(port, home)).kind).toBe('foreign')
    answer = { app: 'nls-local', home: 'C:\\Users\\anderer\\NLS', version: '1.1.0' }
    const other = await siteOccupant(port, home)
    expect(other.kind).toBe('other-install')
    answer = { app: 'nls-local', home, version: '1.1.0' }
    expect((await siteOccupant(port, home)).kind).toBe('self')
  })

  it('refuses with a German message and its own exit code', () => {
    const home = '/home/k/NLS'
    expect(occupiedMessage({ kind: 'free' }, 5190, home)).toBeNull()
    expect(occupiedMessage({ kind: 'self' }, 5190, home)).toMatchObject({ code: 3 })
    const o = occupiedMessage({ kind: 'other-install', who: { home: '/x/NLS' } }, 5190, home)
    expect(o.code).toBe(2)
    expect(o.text).toMatch(/anderen NLS-Local-Installation \(Ordner \/x\/NLS\)/)
    expect(occupiedMessage({ kind: 'foreign' }, 5190, home).text).toMatch(/anderen Programm belegt/)
  })

  it('skips ports to avoid and taken ones', async () => {
    const taken = async (p) => p === 6001
    expect(await freePort(6000, { avoid: [6000], taken })).toBe(6002)
    expect(await freePort(6000, { tries: 2, taken: async () => true })).toBeNull()
  })
})
