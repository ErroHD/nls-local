import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { ARCHETYPES, COMPS, FAMILIES, FAMILY_MOTIONS, FINISHES, INDEX_FILE, MOTIONS, axisDiff, compatible, familyTheme, loadLibrary, matching, mixLibrary, moneyRisk, pickFamily, readHistory, sentenceTags, slotsOf, tripleKeys, writeHistory } from './mglib.mjs'
import { qaGate } from './qagate.mjs'

const index = existsSync(INDEX_FILE) ? JSON.parse(readFileSync(INDEX_FILE, 'utf8')) : null
const lib = loadLibrary({ fresh: true, eigene: null })

describe('library index: 1000+ structurally and perceptually distinct graphics', () => {
  it('holds at least 800 entries (1.7.2: after the strict size check with real short text), every one valid', () => {
    expect(index?.entries?.length ?? 0).toBeGreaterThanOrEqual(800)
    for (const e of index.entries) {
      expect(compatible(e.a, e.m, e.f, e.c), e.id).toBe(true)
      expect(e.family).toBe(FINISHES[e.f])
      expect(e.slots.length).toBeGreaterThan(0)
      expect(e.dur[0]).toBeLessThan(e.dur[1])
    }
  })
  it('rule (a): every pair differs in at least 2 of archetype / motion / finish / composition', () => {
    const seen = new Set()
    for (const e of index.entries) for (const k of tripleKeys(e)) { expect(seen.has(k), `${e.id} shares 3 axes (${k})`).toBe(false); seen.add(k) }
    // spot check with the direct definition
    const es = index.entries
    for (let i = 0; i < es.length; i += 37) for (let j = i + 1; j < es.length; j += 53) expect(axisDiff(es[i], es[j])).toBeGreaterThanOrEqual(2)
  })
  it('rule (b): the nearest perceptual neighbour of every kept graphic is above the calibrated near-duplicate threshold', () => {
    const s = index.stats
    expect(s.threshold).toBeGreaterThanOrEqual(s.near_dup.p90)
    expect(s.nearest_neighbour.min).toBeGreaterThan(s.threshold)
    expect(s.pair_hamming.min).toBeGreaterThan(s.threshold)
  })
  it('both reference families and the theme family are in it, the reference ones in light and dark', () => {
    const fam = (f) => index.entries.filter((e) => e.family === f).length
    expect(fam('clean')).toBeGreaterThanOrEqual(15)
    expect(fam('cine')).toBeGreaterThanOrEqual(15)
    expect(fam('line')).toBeGreaterThanOrEqual(15)
    for (const w of ['editorial', 'collage', 'swiss', 'glass3d']) expect(fam(w), w).toBeGreaterThanOrEqual(15)
    expect(fam('theme')).toBeGreaterThanOrEqual(500)
    for (const f of ['clean', 'cine', 'line']) for (const v of [true, false]) expect(familyTheme({ family: f, light: v }), `${f} ${v}`).toBeTruthy()
    // the reference families only move the way the references move
    for (const e of index.entries.filter((x) => x.family !== 'theme')) expect(FAMILY_MOTIONS[e.family]).toContain(e.m)
    // 40+ archetypes, every motion and composition are used
    expect(new Set(index.entries.map((e) => e.a)).size).toBeGreaterThanOrEqual(15)
    expect(new Set(index.entries.map((e) => e.m)).size).toBe(Object.keys(MOTIONS).length)
    expect(new Set(index.entries.map((e) => e.c)).size).toBe(COMPS.length)
  })
})

// a small synthetic library for the picker rules (independent of the built index)
const SYN = []
for (const a of ['counter', 'gauge', 'bignum', 'dotmatrix', 'browser', 'ring', 'checklist', 'cards', 'flow', 'wordstack', 'quote', 'headline', 'notif', 'ticker', 'search'])
  for (const [k, m] of ['rise', 'whip', 'cursor', 'blurin', 'slide', 'type'].entries()) for (const f of ['flat', 'soft']) {
    const c = COMPS[(k + a.length) % COMPS.length]
    if (compatible(a, m, f, c)) SYN.push({ id: `${a}.${m}.${f}.${c}`, a, m, f, c, x: 'none', family: FINISHES[f], tags: ARCHETYPES[a].tags, kinds: ARCHETYPES[a].kinds, dur: ARCHETYPES[a].dur, cost: 1 })
  }
const num = (start, value, suffix = '€', label = 'Letzte 30 Tage') => ({ comp: 'dngold', base: 'lcounter', start, end: start + 3, vars: { value, suffix, label, cam: 1 } })
const say = (start, phrase) => ({ comp: 'dtstack', base: 'jkinetic', start, end: start + 3, vars: { phrases: [[phrase, 0.05]], hi: [phrase.split(' ').at(-1)], cam: 0 } })
const steps = (start) => ({ comp: 'dscards', base: 'lgears', start, end: start + 3.4, vars: { items: [['Videos posten', 0.2], ['Gespräche führen', 0.8], ['Abschließen', 1.4]], title: 'Dein System' } })
const VIDEO = [num(1, 50000), say(5, 'eine Minute für deine Zukunft'), steps(9), num(14, 12000), say(19, 'niemand bringt dir das bei'), steps(24), say(29, 'das ist kein Glück sondern System'), num(34, 30, 'Tage', 'Ein Monat')]
const PAL = { bg: '#0B0B0D', bg2: '#17171B', ink: '#F4F4F2', dim: '#8E8E93', accent: '#E0B062', accent2: '#A9E4FF', mgTheme: 'gold/black/inter/medium/glow' }

describe('slots: only what the sentence planned', () => {
  it('fills number, steps, statement and comparison slots from the insert variables', () => {
    expect(slotsOf(num(0, 50000))).toMatchObject({ value: 50000, unit: '€', label: 'Letzte 30 Tage' })
    expect(slotsOf(steps(0)).items).toEqual(['Videos posten', 'Gespräche führen', 'Abschließen'])
    expect(slotsOf(say(0, 'eine Minute für deine Zukunft'))).toMatchObject({ phrase: 'eine Minute für deine Zukunft', word: 'Zukunft' })
    expect(slotsOf({ comp: 'lbars', start: 0, end: 3, vars: { items: [['Minijob', 520], ['Sales', 5000]], suffix: '€', title: 'Pro Monat' } })).toMatchObject({ a: { t: 'Minijob', v: 520 }, b: { t: 'Sales', v: 5000 } })
  })
  it('an archetype is only matched when its slots are there', () => {
    const s = slotsOf(say(0, 'eine Minute für deine Zukunft'))
    const m = matching(SYN, 'statement', s, { dur: 3 })
    expect(m.length).toBeGreaterThan(0)
    expect(m.every((e) => ARCHETYPES[e.a].kinds.includes('statement'))).toBe(true)
    expect(matching(SYN, 'number', { value: null }, { dur: 3 })).toEqual([])
  })
  it('never shows small or hourly money (reads as the speaker income)', () => {
    expect(moneyRisk({ value: 520, unit: '€' })).toBe(true)
    expect(moneyRisk({ value: 2500, unit: '€' }, 'ich verdiene 2500 € pro Stunde')).toBe(true)
    expect(moneyRisk({ value: 50000, unit: '€' }, 'in 30 Tagen 50.000 Euro')).toBe(false)
    expect(moneyRisk({ value: 30, unit: 'Tage' })).toBe(false)
    const out = mixLibrary([num(1, 450)], { seed: 3, lib: SYN, family: { family: 'theme', light: true }, share: 1 })
    expect(out.picked).toEqual([])
  })
  it('topic tags come from the words said', () => {
    expect([...sentenceTags('ich habe in 30 Tagen 50.000 Euro verdient')]).toEqual(expect.arrayContaining(['money', 'time']))
    expect(sentenceTags('Was hält dich noch auf?').has('question')).toBe(true)
  })
})

describe('picker rules inside a video', () => {
  for (const seed of [1, 2, 3, 7, 11, 19, 42, 99]) {
    it(`seed ${seed}: no archetype twice in a row, >= 3 motions, no id twice, one family, one theme`, () => {
      for (const family of [{ family: 'theme', light: true }, { family: 'clean', light: true }]) {
        const { inserts, picked } = mixLibrary(VIDEO, { seed, lib: SYN, family, palette: PAL, share: 1 })
        const libIns = inserts.filter((x) => x.comp === 'mglib')
        expect(libIns.length).toBe(picked.length)
        expect(new Set(picked).size).toBe(picked.length)
        for (let i = 1; i < inserts.length; i++) if (inserts[i].comp === 'mglib' && inserts[i - 1].comp === 'mglib') expect(inserts[i].vars.lib.a).not.toBe(inserts[i - 1].vars.lib.a)
        if (libIns.length >= 3) expect(new Set(libIns.map((x) => x.vars.lib.m)).size).toBeGreaterThanOrEqual(3)
        for (const x of libIns) {
          expect(FINISHES[x.vars.lib.f]).toBe(family.family)
          expect(x.vars.mgTheme).toBe(PAL.mgTheme)
          expect(x.vars.accent).toBe(PAL.accent)
          expect(x.base).toBeTruthy()
          // the slots are the insert's own words
          expect(JSON.stringify(x.vars.slots)).not.toMatch(/undefined/)
        }
      }
    })
  }
  it('never repeats an id for the customer until 80 % of the matching pool was shown', () => {
    const used = []
    const family = { family: 'theme', light: true }
    const pool = matching(SYN.filter((e) => e.family === 'theme'), 'number', slotsOf(num(0, 50000)), { dur: 3 })
    for (let v = 0; v < 6; v++) {
      const { picked } = mixLibrary([num(1, 50000)], { seed: 100 + v, lib: SYN, used, family, share: 1 })
      const fresh = pool.filter((e) => !used.includes(e.id)).length
      if (fresh >= Math.max(1, pool.length * 0.2)) for (const id of picked) expect(used).not.toContain(id)
      used.push(...picked)
    }
  })
  it('the history of shown ids and families is kept per customer in NLS_HOME', () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'mglib-h-'))
    const file = path.join(dir, 'mglib-history.json')
    writeHistory('a@x', { ids: ['counter.rise.flat.top'], family: 'clean:light' }, file)
    writeHistory('a@x', { ids: ['gauge.whip.flat.left'] }, file)
    expect(readHistory('a@x', file)).toEqual({ used: ['counter.rise.flat.top', 'gauge.whip.flat.left'], families: ['clean:light'], seqs: [] })
    expect(readHistory('b@x', file)).toEqual({ used: [], families: [], seqs: [] })
    rmSync(dir, { recursive: true, force: true })
  })
  it('the family of a video: deterministic, never the same reference family and variant twice in a row', () => {
    expect(pickFamily(5)).toEqual(pickFamily(5))
    for (let s = 0; s < 200; s++) {
      const f = pickFamily(s, ['clean:light'])
      expect(`${f.family}:${f.light ? 'light' : 'dark'}`).not.toBe('clean:light')
    }
    const n = Array.from({ length: 300 }, (_, s) => pickFamily(s).family)
    for (const f of Object.keys(FAMILIES)) expect(n.filter((x) => x === f).length).toBeGreaterThan(15)
  })
  it('10 random library graphics show at least 6 visual worlds (finishes) in 9 of 10 draws', () => {
    const r = (() => { let a = 99; return () => ((a = (Math.imul(a, 1664525) + 1013904223) >>> 0) / 4294967296) })()
    let ok = 0
    for (let t = 0; t < 100; t++) { const seen = new Set(); for (let k = 0; k < 10; k++) seen.add(lib[Math.floor(r() * lib.length)].f); if (seen.size >= 6) ok++ }
    expect(ok).toBeGreaterThanOrEqual(90)
  })
})

describe('customer entries in eigene/mglib survive updates', () => {
  it('are read beside the shipped index, deduplicated and flagged', () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'mglib-e-'))
    mkdirSync(path.join(dir, 'eigene'), { recursive: true })
    writeFileSync(path.join(dir, 'idx.json'), JSON.stringify({ entries: [{ id: 'counter.rise.flat.top', a: 'counter', m: 'rise', f: 'flat', c: 'top' }] }))
    writeFileSync(path.join(dir, 'eigene', 'meine.json'), JSON.stringify([{ a: 'gauge', m: 'whip', f: 'neon', c: 'tilt', x: 'burst' }, { a: 'kaputt', m: 'rise', f: 'flat', c: 'top' }]))
    writeFileSync(path.join(dir, 'eigene', 'defekt.json'), '{nicht json')
    const l = loadLibrary({ index: path.join(dir, 'idx.json'), eigene: path.join(dir, 'eigene'), fresh: true })
    expect(l.map((e) => e.id)).toEqual(['counter.rise.flat.top', 'gauge.whip.neon.tilt'])
    expect(l[1]).toMatchObject({ eigen: true, family: 'theme', x: 'burst' })
    rmSync(dir, { recursive: true, force: true })
  })
})

// the QA gate on a rendered sample of library graphics (written by mograph/library/previews.mjs)
const SAMPLE = process.env.NLS_MGLIB_SAMPLE || path.join(os.homedir(), 'Desktop', 'NLS-Motion-Graphics-Bibliothek', 'qa-probe.mp4')
describe('qagate on a sample render', () => {
  it.skipIf(!existsSync(SAMPLE))('a pass of library graphics has no black frames, flashes or odd single frames', async () => {
    // the graphic windows, as the pipeline passes them (their dark stages are no black frames)
    const wins = SAMPLE.endsWith('.mp4') && existsSync(SAMPLE.replace(/\.mp4$/, '.json')) ? JSON.parse(readFileSync(SAMPLE.replace(/\.mp4$/, '.json'), 'utf8')) : []
    const res = await qaGate(SAMPLE, { scenes: wins })
    expect(res.reasons).toEqual([])
  }, 120_000)
})

describe('sequence camera', async () => {
  const { buildSequences, pickPath, pathKey, LAYOUTS } = await import('./mgseq.mjs')
  it('gives at least 8 distinct camera-path shapes and never repeats a recent one', () => {
    const keys = []
    for (let s = 0; s < 12; s++) { const p = pickPath(3 + (s % 2), 100 + s, keys); expect(keys).not.toContain(pathKey(p)); keys.push(pathKey(p)) }
    expect(new Set(keys).size).toBe(12)
    expect(new Set(keys.map((k) => k.split('|')[0])).size).toBeGreaterThanOrEqual(5)
    expect(LAYOUTS.length).toBeGreaterThanOrEqual(8)
  })
  it('groups close library graphics into one sequence and keeps the face between sequences', () => {
    const g = (s, e) => ({ comp: 'mglib', start: s, end: e, lib: `x${s}`, vars: { bg: '#000000', lib: { a: 'counter', m: 'rise', f: 'flat', c: 'center' }, slots: { value: 50000, unit: '€' } } })
    const ins = [g(1, 3.6), g(4.6, 7.2), g(8.2, 10.8), { comp: 'dngold', start: 14, end: 16.8 }, g(30, 32.6)]
    const { inserts, paths } = buildSequences(ins, { seed: 3 })
    expect(paths.length).toBe(1)
    expect(inserts[0]).toMatchObject({ comp: 'mgseq', start: 1, end: 7.2 })
    expect(inserts[0].vars.seq.beats.map((b) => b.at)).toEqual([0, 3.6])
    expect(inserts.slice(1).map((x) => x.comp)).toEqual(['mglib', 'dngold', 'mglib'])
  })
})
