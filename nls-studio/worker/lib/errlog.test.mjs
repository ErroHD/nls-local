import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { formatEntry, mask, writeErrorLog } from './errlog.mjs'

const dirs = []
const tmp = () => {
  const d = mkdtempSync(path.join(tmpdir(), 'errlog-'))
  dirs.push(d)
  return d
}
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })))

describe('errlog', () => {
  it('writes the stack, job and the reason the customer saw', () => {
    const err = new Error('ffmpeg exited 1')
    err.stderr = 'Invalid data found'
    const entry = formatEntry({ at: new Date('2026-11-23T16:12:02Z'), worker: 'PC', job: { id: 'abc', format: 'justcut', orientation: 'portrait' }, err, reason: 'Interner Fehler im Render-Worker' })
    expect(entry).toContain('2026-11-23T16:12:02.000Z · PC · Job abc · justcut (portrait)')
    expect(entry).toContain('Kunde sieht: Interner Fehler im Render-Worker')
    expect(entry).toContain('ffmpeg exited 1')
    expect(entry).toContain('stderr: Invalid data found')
  })

  it('masks tokens', () => {
    expect(mask('Bearer eyJhbGciOi.eyJzdWIiOi.c2lnbmF0dXJl x')).toBe('Bearer … x')
    expect(mask('key sb_secret_abcdefghijklmnop')).not.toContain('abcdefghijklmnop')
  })

  it('appends and rotates past the size limit', () => {
    const d = tmp()
    writeFileSync(path.join(d, 'errors.log'), 'x'.repeat(50))
    writeErrorLog(d, 'new entry', 10)
    expect(existsSync(path.join(d, 'errors.1.log'))).toBe(true)
    expect(readFileSync(path.join(d, 'errors.log'), 'utf8')).toBe('new entry\n')
    writeErrorLog(d, 'second', 10)
    expect(readFileSync(path.join(d, 'errors.log'), 'utf8')).toBe('new entry\nsecond\n')
  })

  it('never throws', () => {
    expect(writeErrorLog('\0bad', 'x')).toBeNull()
  })
})

describe('exit codes', () => {
  it('reads an unsigned ffmpeg exit code as the errno it is', async () => {
    const { explainExit, explainExits } = await import('./errlog.mjs')
    expect(explainExit(4294967268)).toBe('4294967268 = -28 = ENOSPC (kein Platz mehr auf dem Laufwerk)')
    expect(explainExit(3221225477)).toContain('0xC0000005')
    expect(explainExit(137)).toContain('SIGKILL')
    expect(explainExit(1)).toBe(null)
    expect(explainExits('Basisvideo fehlgeschlagen (4294967268)')).toEqual(['Exit-Code 4294967268 = -28 = ENOSPC (kein Platz mehr auf dem Laufwerk)'])
  })

  it('puts the meaning into the log entry', () => {
    const entry = formatEntry({ worker: 'PC', job: { id: 'x', format: 'storytelling' }, err: new Error('Basisvideo fehlgeschlagen (4294967268)'), reason: 'Interner Fehler im Render-Worker' })
    expect(entry).toContain('Exit-Code 4294967268 = -28 = ENOSPC')
  })
})
