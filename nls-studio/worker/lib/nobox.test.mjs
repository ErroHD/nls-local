import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { COMPOSITIONS, checkNoBox } from './nobox.mjs'

// Owner rule (2026-11-29): never a background behind text, in any composition. UI objects that are themselves the
// message stay: the versus cards (a card per side), the race bar (data), the chat bubbles of the DM design, and the
// strike-through line of a negated word.
const OBJECTS = new Set(['dccards', 'dgrace', 'dkdm', 'produkt'])
let L = null
describe('no box behind text (all compositions)', () => {
  beforeAll(async () => { try { L = await (await import('./dpage.mjs')).launch() } catch { L = null } }, 60_000)
  afterAll(async () => { await L?.close() })
  it('no composition lays a fill under a word', async (ctx) => {
    if (!L) return ctx.skip()
    const bad = []
    for (const c of COMPOSITIONS.filter((x) => !OBJECTS.has(x))) bad.push(...(await checkNoBox(L, c)))
    expect(bad).toEqual([])
  }, 900_000)
})

// Owner rule (2026-11-29): no ghost / decorative words. A text element in a decor layer is a word nobody said in that
// place (dtblur's giant blurred key word, dtstack's outlined echo up the edge): never again in the statement designs.
describe('no ghost words (statement designs)', () => {
  it('dtblur and dtstack draw no text into a decor layer', async () => {
    const { readFileSync } = await import('node:fs')
    const path = (await import('node:path')).default
    const { fileURLToPath } = await import('node:url')
    const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'mograph', 'compositions')
    for (const c of ['dtblur', 'dtstack']) {
      const src = readFileSync(path.join(dir, `${c}.html`), 'utf8')
      expect(src).not.toMatch(/K\.text\([^;]*par:\s*deco/)
      expect(src).not.toMatch(/\.(ghost|echo)\b/)
    }
  })
})

// 1.7.3 (5 fps check): the library's alert pill drew an accent outline around the words
describe('no outline around words (library runtime)', () => {
  it('the pill archetype has no border around its text', async () => {
    const { readFileSync } = await import('node:fs')
    const path = (await import('node:path')).default
    const { fileURLToPath } = await import('node:url')
    const src = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'mograph', 'library', 'runtime.js'), 'utf8')
    const pill = src.slice(src.indexOf('pill() {'), src.indexOf('browser() {'))
    expect(pill).not.toMatch(/border = px\(/)
  })
})
