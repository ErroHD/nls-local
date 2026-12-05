import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { sceneSource } from './mgdesign.mjs'
import { fitting, GRAMMAR_NAMES, mixCamera } from './mgcam.mjs'

const lib = (k, slots, start) => ({ comp: 'mglib', start, end: start + 3.2, vars: { slots, bg: '#F4F4F7', ink: '#000000', accent: '#F84824' }, lib: 'x', base: k === 'number' ? 'dnodo' : 'jkinetic' })
const VIDEO = (n = 8) => Array.from({ length: n }, (_, i) => [
  lib('statement', { phrase: 'Ich habe mein ganzes Leben umgestellt', word: 'Leben' }, i * 6),
  { type: 'hfInsert', comp: 'mglib', start: i * 6 + 3, end: i * 6 + 6.2, vars: { slots: { items: ['Kunden finden', 'Gespräch', 'Abschluss'] }, bg: '#0B0B0B' }, base: 'dsbiglist' },
][i % 2])

test('seven grammars, each a different camera move', () => {
  expect(GRAMMAR_NAMES).toEqual(['tunnel', 'track', 'crane', 'orbit', 'reveal', 'iso', 'portal'])
  const src = readFileSync(new URL('../../mograph/library/camrig.js', import.meta.url), 'utf8')
  for (const g of GRAMMAR_NAMES) expect(src).toMatch(new RegExp(`\\b${g}\\(\\) \\{`))
})

test('the rig has no blur, flash, shake, grain or glitch, and no plate behind text (owner 2026-11-29 / 11-30)', () => {
  const src = readFileSync(new URL('../../mograph/library/camrig.js', import.meta.url), 'utf8').split('\n').filter((l) => !l.trim().startsWith('//')).join('\n')
  expect(src).not.toMatch(/filter\s*:|blur\(|K\.blurIn|K\.punch|shake|glitch|flash/i)
  // the only filled areas are the portal wall and room (the stage itself), lines, dots and the iso blocks (no text on them)
  expect(src).toMatch(/dk-dith"\)\.forEach\(\(e\) => e\.remove\(\)\)/)
  // the composition inlines the rig
  const scene = sceneSource('mgcam')
  expect(scene).toContain('function MGC(id)')
  expect(scene).toContain('function DK(id, o)')
  expect(scene).not.toContain('/*@mgcam*/')
})

test('a video: never the same grammar twice in a row, at least 3 different ones', () => {
  for (let seed = 1; seed < 30; seed++) {
    const r = mixCamera(VIDEO(), { seed, share: 1 })
    const gs = r.grammars
    expect(gs.length).toBeGreaterThanOrEqual(6)
    for (let i = 1; i < gs.length; i++) expect(gs[i]).not.toBe(gs[i - 1])
    expect(new Set(gs).size).toBeGreaterThanOrEqual(3)
    const cams = r.inserts.filter((x) => x.comp === 'mgcam')
    for (const x of cams) {
      expect(x.vars.camrig.g).toBeTruthy()
      expect(x.vars.slots).toBeTruthy()
      expect(x.vars.bg).toBeTruthy() // the video's theme is kept
    }
  }
})

test('the next video opens with other grammars than the last one', () => {
  let recent = []
  const firsts = []
  for (let v = 0; v < 8; v++) {
    const r = mixCamera(VIDEO(4), { seed: 100 + v * 31, recent, share: 1 })
    const last = new Set(recent.at(-1) ?? [])
    if (last.size && last.size < 7) expect(last.has(r.grammars[0])).toBe(false)
    firsts.push(r.grammars[0])
    recent = [...recent, r.grammars]
  }
  expect(new Set(firsts).size).toBeGreaterThanOrEqual(4)
})

test('a grammar only takes content it can show (nothing invented)', () => {
  expect(fitting('number', { value: 50000, unit: '' })).toEqual([])
  expect(fitting('number', { value: 50000, unit: '€', label: 'im Monat' })).toEqual(expect.arrayContaining(['reveal', 'tunnel', 'track']))
  expect(fitting('steps', { items: ['eine sehr lange Aufzählung hier', 'b'] })).not.toContain('iso')
  expect(fitting('comparison', { a: { t: 'Angestellt' }, b: { t: 'Selbstständig' } })).toEqual(expect.arrayContaining(['orbit', 'portal', 'iso']))
  expect(fitting('statement', { phrase: '' })).toEqual([])
  // the comment card and the money card keep their own design
  const keep = mixCamera([{ type: 'hfInsert', comp: 'kommentar', start: 0, end: 3, vars: { word: 'X' } }], { seed: 3, share: 1 })
  expect(keep.inserts[0].comp).toBe('kommentar')
})

test('never a broken number or a small amount in a camera graphic', () => {
  const x = (slots) => ({ comp: 'mglib', start: 2, end: 5.4, vars: { slots, bg: '#000000' }, base: 'jkinetic' })
  expect(mixCamera([x({ phrase: 'Dropshipping Typen die von 10.20' })], { seed: 2, share: 1 }).grammars).toEqual([])
  expect(mixCamera([{ ...x({ value: 497, unit: '€', label: 'Kurs' }), base: 'dnodo' }], { seed: 2, share: 1 }).grammars).toEqual([])
})

test('a phrase that stops mid-clause never becomes a graphic (Benya 2026-12-01: "Leuten schicken oder")', async () => {
  const { openEnd, validNegation } = await import('./mglib.mjs')
  expect(openEnd('Leuten schicken oder')).toBe(true)
  expect(openEnd('kein Startkapital')).toBe(false)
  expect(validNegation({ items: ['Leuten schicken oder'] }, 'nicht')).toBe(false)
  expect(mixCamera([{ comp: 'mglib', start: 2, end: 5.4, vars: { slots: { phrase: 'Leuten schicken oder' }, bg: '#000' }, base: 'jkinetic' }], { seed: 4, share: 1 }).grammars).toEqual([])
})

test('no photo template (stills of his take as small cards) unless MG_TPL_PHOTOS=on', () => {
  const src = readFileSync(new URL('../worker.mjs', import.meta.url), 'utf8')
  expect(src).toMatch(/process\.env\.MG_TPL_PHOTOS === 'on' \? \[0\.15, 0\.35, 0\.55, 0\.75\] : \[\]/)
})

test('key words are one connected piece of what he said (owner 2026-12-03: "Umfeld Leuten" made no sense)', async () => {
  const { keyWords } = await import('./mgcam.mjs')
  expect(keyWords('sehr großes Umfeld von erfolgreichen Leuten')).toBe('großes Umfeld')
  expect(keyWords('ich habe eine kostenlose Anleitung aufgenommen')).toBe('kostenlose Anleitung')
  expect(keyWords('über 100.000 € schon alleine auf dem Account')).toBe('100.000 €')
  expect(keyWords('Mit 18 führt er sein eigenes Unternehmen')).toBe('eigenes Unternehmen')
  // the capital of the first word is no noun; nothing left = no graphic
  expect(keyWords('Heutzutage ist einfacher')).toBe('')
  expect(keyWords('Manche haben einfach durchgezogen')).toBe('')
  expect(keyWords('habe Videos für die gepostet')).toBe('Videos')
  // a denial keeps its word
  expect(keyWords('Dafür brauchst du kein Startkapital')).toBe('kein Startkapital')
  expect(keyWords('ohne irgendwie Vorkenntnisse zu haben')).toBe('ohne Vorkenntnisse')
})
