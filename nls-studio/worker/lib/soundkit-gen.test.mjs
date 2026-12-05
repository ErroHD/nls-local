import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, test } from 'vitest'
import { applySoundKit, KIT_NAMES, loadGenKits, pickKit, roleBank, SOUND_KITS } from './soundkit.mjs'
import { gainFor } from './sfx-levels.mjs'

describe('generated sound kits (owner 2026-12-03: viele Soundeffekte für Variation)', () => {
  test('a manifest adds kits, their levels and roles', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'sfxgen-'))
    writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({ kits: { gk91: { hit: ['gk91-hit-1.wav', 'gk91-hit-2.wav'], whoosh: ['gk91-whoosh-1.wav'] } }, mmax: { 'gk91-hit-1.wav': -20, 'gk91-hit-2.wav': -24, 'gk91-whoosh-1.wav': -19 } }))
    expect(loadGenKits(dir)).toBe(1)
    expect(SOUND_KITS.gk91.hit[0]).toBe(`${dir}/gk91-hit-1.wav`)
    expect(KIT_NAMES).toContain('gk91')
    expect(gainFor('gk91-hit-2.wav', 8)).toBe(-8 - 8 + 24)
    const out = applySoundKit([{ t: 1, file: '/x/cut_hit_punch.wav', gainDb: gainFor('cut_hit_punch.wav', 8) }, { t: 2, file: '/x/cut_hit_punch.wav' }], 'gk91')
    expect(out.map((f) => path.basename(f.file))).toEqual(['gk91-hit-1.wav', 'gk91-hit-2.wav'])
    // with many kits, twelve videos in a row get twelve different ones
    const seen = []
    for (let s = 1; s <= 12; s++) seen.push(pickKit(s * 7919, seen))
    expect(new Set(seen.slice(-3)).size).toBe(3)
  })
  test('the material bank holds the recordings by role', () => {
    const bank = roleBank()
    for (const role of ['whoosh', 'hit', 'pop']) expect(bank[role]?.length ?? 0).toBeGreaterThan(0)
    expect(Object.values(bank).flat().some((f) => /gk\d+-/.test(f))).toBe(false)
  })
})
