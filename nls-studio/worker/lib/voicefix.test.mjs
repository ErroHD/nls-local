import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { fixVoice, fixWords } from './wordfix.mjs'

const FIXES = JSON.parse(readFileSync(new URL('../data/voice-fixes.json', import.meta.url), 'utf8'))

describe('checked transcripts (owner 2026-12-03: Untertitel passend zum Gesagten)', () => {
  test('a fix replaces, drops and splits, keeping the time', () => {
    const w = [{ w: 'Piwi,', s: 0, e: 0.4 }, { w: 'ill', s: 0.4, e: 0.5 }, { w: 'sich', s: 0.5, e: 0.9 }, { w: 'gewesen', s: 0.9, e: 1.2 }]
    const out = fixVoice('x', w, [[0, 'Piwi,', 'POV:'], [1, 'ill', ''], [2, 'sich', 'nicht alles']])
    expect(out.map((x) => x.w)).toEqual(['POV:', 'nicht', 'alles', 'gewesen'])
    expect(out[1]).toMatchObject({ s: 0.5, e: 0.7 })
    expect(out[2]).toMatchObject({ s: 0.7, e: 0.9 })
  })
  test('a fix written for another transcript leaves the words alone', () => {
    const w = [{ w: 'Dieses', s: 0, e: 0.3 }]
    expect(fixVoice('x', w, [[0, 'Dies', 'Dieses'], [5, 'x', 'y']])).toBe(w)
  })
  test('general mishearings', () => {
    expect(fixWords([{ w: 'Pewi,', s: 0, e: 1 }, { w: 'Scamp,', s: 1, e: 2 }, { w: 'Gutsgespräch', s: 2, e: 3 }]).map((x) => x.w)).toEqual(['POV:', 'Scam,', 'gutes Gespräch'])
  })
  test('every fix still matches its cached transcript (where the cache is on this machine)', () => {
    const dir = `${process.env.HOME}/NLS/cache/erik-data/words`
    for (const [h, list] of Object.entries(FIXES)) {
      if (h === '_' || !existsSync(`${dir}/${h}-medium-nls1.json`)) continue
      const words = JSON.parse(readFileSync(`${dir}/${h}-medium-nls1.json`, 'utf8'))
      for (const [i, old] of list) expect(words[i]?.w, `${h}[${i}]`).toBe(old)
    }
  })
})

test('plan caption fixes change caption words only, punctuation kept', async () => {
  const { fixCaptions } = await import('./wordfix.mjs')
  const sc = [{ caption: true, words: [['Piwi,', 1], ['Skill', 2]] }, { type: 'x', text: 'Piwi' }]
  const out = fixCaptions(sc, [['piwi', 'POV:'], ['Skill', 'Skill']])
  expect(out[0].words).toEqual([['POV:', 1], ['Skill', 2]])
  expect(out[1]).toBe(sc[1])
})

test('"Kein Todsbiss Modell" reads "kein totes Business-Modell"', async () => {
  const { fixWords } = await import('./wordfix.mjs')
  expect(fixWords([{ w: 'Kein', s: 0, e: 1 }, { w: 'Todsbiss', s: 1, e: 2 }, { w: 'Modell', s: 2, e: 3 }]).map((x) => x.w)).toEqual(['Kein', 'totes', 'Business-Modell'])
})
