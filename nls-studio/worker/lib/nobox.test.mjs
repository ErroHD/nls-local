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
