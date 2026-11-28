// Kinetic text on the spoken words, with the windows and words of the customer test of 2026-11-28 (job 754a1587): the
// jkinetic scenes at 19.18, 32.88 and 64.88 s opened with 2.5-3 s of empty stage and lost their last words.
import { describe, expect, it } from 'vitest'
import { applyLineScenes } from './lineplanner.mjs'
import { blankTexts, extendToClause, kineticFromWindow, kineticTiming, locatePhrase, toLinePack } from './refedit.mjs'
import { lineDump } from './localdb.mjs'

// [word, spoken at] from the job's dump (Pläne/754a1587.dump.json); a word ends where the next starts (max 0.4 s)
const RAW = [['Code', 4.26], ['gefunden.', 4.4], ['Schau', 5.24], ['dir', 5.48], ['das', 5.58], ['Ganze', 5.72], ['mal', 5.94], ['an.', 6.12], ['Letzte', 6.64], ['30', 6.76], ['Tage', 7], ['fast', 7.28], ['45', 7.6], ['generieren,', 18.7], ['weiterleiten,', 19.44], ['fertig.', 20.38], ['So,', 21.22], ['das', 21.56], ['ist', 21.74], ['so', 21.78], ['das', 21.92], ['einzige', 22.06], ['was', 22.38], ['ich', 22.54], ['gemacht', 22.78], ['habe', 23.1], ['und', 23.34], ['ich', 23.46], ['weiß', 23.6], ['es', 23.78], ['klingt', 23.92], ['sketchy.', 24.1], ['Du', 24.68], ['siehst', 24.82], ['Ja,', 31.82], ['am', 31.88], ['Anfang', 32], ['wollte', 32.12], ['ich', 32.3], ['gar', 32.38], ['nicht', 32.56], ['starten', 32.74], ['wegen', 33.12], ['sowas,', 33.26], ['weil', 33.5], ['ich', 33.54], ['so', 33.64], ['viel', 33.78], ['Angst', 33.88], ['hatte.', 34.14], ['Ich', 34.62], ['hatte', 34.68], ['es', 34.78], ['dann', 34.84], ['aber', 34.92], ['tausendmal', 35.2], ['auf', 35.74], ['meiner', 35.86], ['4U', 36.06], ['gehabt,', 36.28], ['so', 36.64], ['meine', 64.58], ['ersten', 64.78], ['4', 64.98], ['-500€', 65.28], ['dann', 65.78], ['verdient', 66.04], ['an', 66.26], ['einem', 66.38], ['Tag,', 66.54], ['habe', 66.96], ['gemerkt,', 66.98], ['okay,', 67.4], ['das', 67.7], ['Ganze', 67.78], ['ist', 67.98], ['möglich,', 68.32], ['das', 68.68], ['Ganze', 68.76], ['funktioniert', 69.36]]
const WORDS = RAW.map(([w, s], i) => ({ w, s, e: Math.min(s + 0.4, RAW[i + 1]?.[1] ?? s + 0.4) }))
const SENTS = [{ words: WORDS }]
// the job's graphic windows 0, 3, 5, 7 and the ones after them (as the worker made them)
const WINDOWS = [{ start: 4.28, end: 7.48 }, { start: 9.06, end: 12.26 }, { start: 16.45, end: 18.88 }, { start: 19.18, end: 22.38 }, { start: 28.23, end: 31.43 }, { start: 32.88, end: 36.08 }, { start: 56.44, end: 59.84 }, { start: 64.88, end: 68.28 }]
// the plan Claude Code wrote for the test video (Pläne/754a1587.plan.json)
const PLAN = [
  { i: 0, comp: 'lcounter', title: 'Letzte 30 Tage', items: [], center: '', stamp: '', value: 45000, suffix: '€', winner: 0, phrase: '' },
  { i: 1, comp: 'lcurve', title: 'Ein Account', items: ['Letzte 30 Tage', 'Insgesamt'], center: '', stamp: '', value: 50000, suffix: '€', winner: 0, phrase: '' },
  { i: 2, comp: 'lgears', title: 'High-Ticket Sales', items: ['Kunden generieren', 'Weiterleiten', 'Fertig'], center: '', stamp: '', value: 0, suffix: '', winner: 0, phrase: '' },
  { i: 3, comp: 'jkinetic', title: '', items: [], center: '', stamp: '', value: 0, suffix: '', winner: 0, phrase: 'das einzige was ich gemacht' },
  { i: 4, comp: 'lstamp', title: 'Kurs für 1.000 €', items: ['Crypto Boys', 'Trading Boys'], center: '', stamp: 'NEIN', value: 0, suffix: '', winner: 0, phrase: '' },
  { i: 5, comp: 'jkinetic', title: '', items: [], center: '', stamp: '', value: 0, suffix: '', winner: 0, phrase: 'weil ich so viel Angst hatte' },
  { i: 6, comp: 'lcounter', title: 'Erster Sale', items: [], center: '', stamp: '', value: 500, suffix: '€', winner: 0, phrase: '' },
  { i: 7, comp: 'jkinetic', title: '', items: [], center: '', stamp: '', value: 0, suffix: '', winner: 0, phrase: 'das Ganze ist möglich' },
]
const DUR = 89.6
const kin = (i, phrase) => ({ i, comp: 'jkinetic', title: '', items: [], center: '', stamp: '', value: 0, suffix: '', winner: 0, phrase })

describe('kinetic text lands on its spoken words', () => {
  it('the customer plan: every phrase is on screen within 0.3 s of its scene start, whole, before the next scene', () => {
    const skipped = []
    const all = applyLineScenes(WINDOWS, PLAN, { sentences: SENTS, dur: DUR, onSkip: (k) => skipped.push(k) })
    expect(skipped).toEqual([])
    expect(all.map((x) => x.comp)).toEqual(PLAN.map((x) => x.comp))
    const out = all.filter((x) => x.comp === 'jkinetic')
    expect(out).toHaveLength(3)
    for (const x of out) {
      const [first] = x.vars.words
      // the first word starts flying in at most 0.07 s after the scene starts (7 frames to land: within 0.3 s)
      expect(first[1]).toBeLessThanOrEqual(0.07)
      // every word is shown before the scene ends, and the scene ends before the next window
      expect(Math.max(...x.vars.words.map((w) => w[1]))).toBeLessThan(x.end - x.start)
      const next = WINDOWS.find((w) => w.start > x.start + 0.5)
      if (next) expect(x.end).toBeLessThanOrEqual(next.start - 0.3 + 1e-9)
    }
    // the scene moved onto the words: "das einzige" is said at 21.92 s, not at the window start 19.18 s
    expect(out[0].start).toBeCloseTo(21.87, 2)
    expect(out[1].start).toBeCloseTo(33.45, 2)
    expect(out[2].start).toBeCloseTo(67.65, 2)
    // the text is the planned phrase, every word said ("möglich," ends the clause: nothing added)
    expect(out.map((x) => x.vars.phrases[0][0])).toEqual(['das einzige was ich gemacht', 'weil ich so viel Angst hatte', 'das Ganze ist möglich'])
  })

  it('never shows a phrase that is not said there', () => {
    const skipped = []
    // a made-up phrase, and a real one planned on the wrong window (said 30 s later)
    const out = applyLineScenes(WINDOWS, [kin(3, 'das ist der Schlüssel zum Erfolg'), kin(5, 'das Ganze ist möglich')], { sentences: SENTS, dur: DUR, onSkip: (k) => skipped.push(k) })
    expect(out).toEqual([])
    expect(skipped.map((k) => k.reason)).toEqual(['so nicht gesagt', 'so nicht gesagt'])
  })

  it('finds a phrase across different word splits and keeps its spelling', () => {
    const words = [{ w: 'ein', s: 1, e: 1.2 }, { w: 'Business', s: 1.2, e: 1.5 }, { w: '-Modell.', s: 1.5, e: 1.9 }]
    const hit = locatePhrase('ein Business-Modell', words)
    expect(hit.words.map((w) => [w.show, w.s])).toEqual([['ein', 1], ['Business-Modell', 1.2]])
    expect(hit.run.at(-1).w).toBe('-Modell.')
  })

  it('completes the clause when it ends right after the phrase', () => {
    const hit = locatePhrase('weil ich so viel Angst', WORDS, { from: 33 })
    const ext = extendToClause(hit)
    expect(ext.words.map((w) => w.show).join(' ')).toBe('weil ich so viel Angst hatte')
    // no clause end within three words: as planned
    const open = locatePhrase('das einzige was ich gemacht', WORDS, { from: 21 })
    expect(extendToClause(open)).toBe(open)
  })

  it('a phrase that runs into the next scene is cut back to a clause end, or dropped', () => {
    const hit = locatePhrase('weil ich so viel Angst hatte Ich hatte es dann aber', WORDS, { from: 33 })
    const k = kineticTiming(hit, { maxEnd: 35 })
    expect(k.text).toBe('weil ich so viel Angst hatte')
    expect(k.end).toBeLessThanOrEqual(35)
    expect(kineticTiming(locatePhrase('Ich hatte es dann aber tausendmal', WORDS, { from: 34 }), { maxEnd: 35.5 })).toBeNull()
  })

  it('the rule planner takes the clause that starts the window', () => {
    const k = kineticFromWindow(WORDS, { start: 64.88, end: 68.28 }, { maxEnd: 72 })
    expect(k.words[0]).toEqual(['meine', 0.05, 0])
    expect(k.text).toBe('meine ersten 4 500€ dann verdient an einem Tag')
    const k2 = kineticFromWindow(WORDS, { start: 67.6, end: 69 }, { maxEnd: 72 })
    expect(k2.text).toBe('das Ganze ist möglich')
    expect(k2.start).toBeCloseTo(67.65, 2)
  })

  it('rule plan (toLinePack): kinetic scenes sit on their words, the curve gets no invented text', () => {
    const plan = [{ type: 'hfInsert', comp: 'jkinetic', start: 21.9, end: 24.4, vars: {} }, { type: 'hfInsert', comp: 'jgraph', start: 64.88, end: 68.28, vars: { value: 500, suffix: '€', small: 'meine ersten', steps: [0.4, 0.9] } }]
    const out = toLinePack(plan, SENTS, { dur: DUR })
    const k = out.find((x) => x.comp === 'jkinetic')
    expect(k.vars.words[0][1]).toBeLessThanOrEqual(0.07)
    const curve = out.find((x) => x.comp === 'lcounter' || x.comp === 'lcurve')
    expect(curve.vars.label).toBe('')
    if (curve.comp === 'lcurve') expect(curve.vars.points.map((p) => p[0])).toEqual(['', ''])
  })
})

describe('no invented text in line scenes', () => {
  it('every text variable the plan leaves out is empty, so no composition default shows', () => {
    expect(blankTexts('lcurve', { word: 'Ein Account' })).toEqual({ word: 'Ein Account', label: '' })
    expect(blankTexts('lgears', {})).toEqual({ label: '', title: '' })
    expect(blankTexts('jkinetic', { phrases: [] })).toEqual({ phrases: [] })
  })

  it('the curve of the customer plan shows its plan fields only, labels on the curve', () => {
    const out = applyLineScenes(WINDOWS, [{ i: 1, comp: 'lcurve', title: 'Ein Account', items: ['Letzte 30 Tage', 'Insgesamt'], center: '', stamp: '', value: 50000, suffix: '€', winner: 0, phrase: '' }], { sentences: SENTS, dur: DUR })
    expect(out[0].vars).toMatchObject({ label: '', word: 'Ein Account', points: [['Letzte 30 Tage', 0.3], ['Insgesamt', 0.8]] })
  })
})

describe('the plan dump says what the planner needs', () => {
  it('names the first window, where each window must end, and the whole clauses that start it', () => {
    const d = lineDump(WINDOWS, SENTS, { dur: DUR })
    expect(d.first_window_start).toBe(4.28)
    expect(d.windows[3].max_end).toBe(27.93)
    expect(d.windows.at(-1).max_end).toBe(89)
    // window 7 (64.88 s): the clause that starts it, whole and in time
    expect(d.windows[7].clauses[0]).toMatchObject({ text: 'meine ersten 4 500€ dann verdient an', start: 64.58 })
    expect(d.windows[5].clauses.map((c) => c.text)).toContain('weil ich so viel Angst hatte')
  })
})
