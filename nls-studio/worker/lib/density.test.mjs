// 1.7.2c density floor on the sample take of the 1.7.2b test (worker/data/heard, 88.6 s, the take with "Heitige Sales"
// and "Boah, das ist ein Traum"): the rule planner's plan reaches >= 10 graphics a minute and never more than 6 s of
// face only, for every Just Cut build (structure template), with only clean spoken clauses on the fill graphics.
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, test } from 'vitest'
import { showWindows } from './hfinsert.mjs'
import { josephPlan, toLinePack } from './refedit.mjs'
import { densityOf, fillFaceGaps, JC_MAX_FACE, JC_MIN_PER_MIN, pickStructure, saysSomething, shapeWindows } from './structure.mjs'
import { fixWords, joinNumbers, oddWord } from './wordfix.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const words = fixWords(JSON.parse(readFileSync(path.join(here, '..', 'data', 'heard', '4ef32675c25fe93296af141c1ad914e0-medium.json'), 'utf8')))
const dur = 89
// sentences: broken after . ! ? (what refSentencesFromCards gives from the Studio sentence ends)
const sentences = []
let cur = []
for (const w of words) {
  cur.push(w)
  if (/[.!?]$/.test(w.w)) { sentences.push(cur); cur = [] }
}
if (cur.length) sentences.push(cur)
const sents = sentences.map((ws) => ({ s: ws[0].s, e: ws.at(-1).e, text: ws.map((w) => w.w).join(' '), words: ws }))

function rulePlan(seed) {
  const shown = showWindows(sents)
  let ins = josephPlan({ sentences: sents, dur, faces: [], seed, shown, landscape: false })
  const structure = pickStructure('justcut', seed, [])
  ins = shapeWindows(ins, { sentences: sents, dur, structure, shown, seed }).map((x) => ({ ...x, fixed: true, ...(x.role !== 'plan' && !['kommentar'].includes(x.comp) ? { comp: 'jpaper' } : {}) }))
  ins = toLinePack(ins, sents, { dur, kineticCap: Infinity })
  return { shown, ...fillFaceGaps(ins, { words, dur, shown }) }
}

describe('Just Cut density on the sample take', () => {
  test('the shipped take is the one of the test', () => {
    expect(words.length).toBeGreaterThan(300)
    expect(words.map((w) => w.w).join(' ')).toMatch(/High-Ticket Sales/)
  })
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
    test(`seed ${seed}: >= ${JC_MIN_PER_MIN}/min, no face-only stretch over ${JC_MAX_FACE} s`, () => {
      const { inserts, added, shown } = rulePlan(seed)
      const d = densityOf(inserts, { dur, shown })
      expect(d.perMin).toBeGreaterThanOrEqual(JC_MIN_PER_MIN)
      expect(d.maxGap).toBeLessThanOrEqual(JC_MAX_FACE)
      // graphics never overlap
      inserts.forEach((x, i) => i && expect(x.start).toBeGreaterThanOrEqual(inserts[i - 1].end - 1e-6))
      // the fill graphics show whole clean clauses: no interjection first, no misheard word
      for (const x of added) {
        const t = x.vars.phrases[0][0]
        expect(t.split(/\s+/).length).toBeGreaterThanOrEqual(2)
        expect(t.split(/\s+/).some(oddWord)).toBe(false)
        expect(t).not.toMatch(/^(Boah|Digga|Ey)\b/i)
        // 1.7.3: it says something (3+ words, a noun or a number) unless it closes a stretch over 6 s
        if (!saysSomething(t)) expect(t.split(/\s+/).length).toBeGreaterThanOrEqual(3)
        // a whole clause: the last word said ends it
        const lastS = x.start + x.vars.words.at(-1)[1]
        // amounts said in pieces ("45" ".000€,") are one word, as the graphic shows them
        const last = joinNumbers(words).reduce((b, w) => (Math.abs(w.s - lastS) < Math.abs(b.s - lastS) ? w : b))
        expect(last.w).toMatch(/[,.;:!?…]$/)
      }
    })
  }
})

test('a fill says something: no lone verb clause', () => {
  expect(saysSomething('habe gemerkt')).toBe(false)
  expect(saysSomething('Was passiert ist')).toBe(false)
  expect(saysSomething('das ist ein Traum')).toBe(true)
  expect(saysSomething('Letzte 30 Tage')).toBe(true)
})
