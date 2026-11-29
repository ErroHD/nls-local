import { afterEach, describe, expect, it } from 'vitest'
import { applyDesigns, kindOf, pickDesigns, rankDesigns } from './mgdesign.mjs'
import { graphicSfx, SFX_FAMILIES } from './mgsfx.mjs'
import { iconOf, showWindows } from './hfinsert.mjs'
import { josephPlan, toLinePack } from './refedit.mjs'
import { mixScenes } from './scenemix.mjs'
import { parseAmount } from './scenes.mjs'
import { AXES, describeStructure, ensureFirstGraphic, graphicByStart, JC_FIRST_BY, parseStructure, pickStructure, shapeWindows, structureKey } from './structure.mjs'
import { setStyleDna, styleDna } from './styledna.mjs'

afterEach(() => setStyleDna(null))

// a ~62 s talking-head take in the niche: numbers, a negation, steps, a question, a call to action
const TEXT = [
  'Weißt du, warum die meisten Leute nie mehr als 2000 Euro verdienen?',
  'Weil sie glauben, dass Dropshipping und Crypto die Lösung sind.',
  'Das bringt dir nichts, das ist kein System.',
  'Ich habe mit 19 angefangen, High-Ticket Sales zu machen.',
  'Erst habe ich Videos gepostet, dann Gespräche geführt, am Ende abgeschlossen.',
  'Nach sechs Monaten hatte ich 12000 Euro Umsatz im Monat.',
  'Der Unterschied ist nicht Talent, sondern Disziplin und ein klarer Plan.',
  'Die meisten geben nach zwei Wochen auf, weil sie keine Ergebnisse sehen.',
  'Du brauchst keinen Abschluss, kein Startkapital und keine Kontakte.',
  'Du brauchst nur einen Skill, den Unternehmen wirklich bezahlen.',
  'Wenn du wissen willst, wie das geht, dann kommentiere einfach SYSTEM.',
]
function take(text = TEXT, gap = 0.36) {
  let t = 0.15
  return text.map((line) => {
    const words = line.split(' ').map((w) => {
      const x = { w, s: Math.round(t * 100) / 100, e: Math.round((t + gap - 0.06) * 100) / 100 }
      t += gap
      return x
    })
    t += 0.4
    return { words }
  })
}
const SENTS = take()
const DUR = Math.ceil(SENTS.at(-1).words.at(-1).e + 1)

describe('structure templates', () => {
  it('keys round-trip and describe themselves in plain German', () => {
    const s = pickStructure('justcut', 12345, [])
    expect(parseStructure(structureKey(s))).toEqual(s)
    expect(describeStructure(s)).toMatch(/Einstieg: .* Ende: /)
    const st = pickStructure('storytelling', 7, [])
    expect(parseStructure(structureKey(st))).toEqual(st)
  })

  it('never one of the last 5, another hook and ending than the last video, another curve than the last two', () => {
    for (const dna of [null, styleDna('ef'.repeat(16))]) {
      setStyleDna(dna)
      const recent = []
      for (let v = 0; v < 60; v++) {
        const s = pickStructure('justcut', 1000 + v * 7919, recent)
        const mine = recent.map(parseStructure)
        expect(recent.slice(-5)).not.toContain(structureKey(s))
        if (mine.length) {
          expect(s.hook).not.toBe(mine.at(-1).hook)
          expect(s.ending).not.toBe(mine.at(-1).ending)
          expect(mine.slice(-2).map((m) => m.curve)).not.toContain(s.curve)
        }
        recent.push(structureKey(s))
      }
    }
  })

  it('a feed of 30 videos uses every hook type and several curves', () => {
    const recent = []
    for (let v = 0; v < 30; v++) recent.push(structureKey(pickStructure('justcut', 99 + v * 104729, recent)))
    const all = recent.map(parseStructure)
    expect(new Set(all.map((s) => s.hook)).size).toBe(AXES.justcut.hook.length)
    expect(new Set(all.map((s) => s.curve)).size).toBeGreaterThanOrEqual(4)
  })
})

/** The rule path of a line-look Just Cut from the plan to the graphics (worker.mjs, without the renders). */
function buildJustCut(structure, seed) {
  const shown = showWindows(SENTS)
  let ins = josephPlan({ sentences: SENTS, dur: DUR, faces: [], seed, shown, iconOf, parseAmount, chapters: [], landscape: false })
  ins = shapeWindows(ins, { sentences: SENTS, dur: DUR, structure, shown, seed }).map((x) => ({ ...x, fixed: true, ...(x.role !== 'plan' ? { comp: 'jpaper' } : {}) }))
  const windows = ins.length
  ins = toLinePack(ins, SENTS, { iconOf, palette: { accent: '#E0B062' }, dur: DUR })
  ins = mixScenes(ins, { seed, recent: [], palette: {} }).inserts
  const designs = pickDesigns(seed, [])
  ins = applyDesigns(ins, designs, {}, rankDesigns(seed, designs, []))
  const fg = ensureFirstGraphic(ins, { words: SENTS.flatMap((x) => x.words), dur: DUR, comp: 'dtblur', from: structure.hook === 'cold' ? 0.25 : 1.2 })
  return { windows, ins: fg.inserts, added: fg.added }
}

describe('Just Cut build', () => {
  it('every hook type: the opening window starts by 3 s (cold before the face)', () => {
    for (const hook of AXES.justcut.hook) {
      const s = { format: 'justcut', hook, curve: 'even', rhythm: 'steady', length: 'mixed', ending: 'statement', perMin: '12' }
      const w = shapeWindows([], { sentences: SENTS, dur: DUR, structure: s, seed: 3 })
      const open = w.find((x) => x.role === 'open')
      expect(open, hook).toBeTruthy()
      expect(open.start).toBeLessThanOrEqual(JC_FIRST_BY)
      if (hook === 'cold') expect(open.start).toBeLessThan(1)
      else expect(open.start).toBeGreaterThanOrEqual(1.2)
      if (hook === 'number') expect(open.hint).toBe('statement') // no number said by 2.75 s in this take: the fallback
    }
    // a number said in the opening: the number hook counts it
    const early = take(['Mit 19 Jahren hatte ich 0 Euro auf dem Konto.', ...TEXT.slice(1)])
    const s = { format: 'justcut', hook: 'number', curve: 'even', rhythm: 'steady', length: 'mixed', ending: 'statement', perMin: '12' }
    const open = shapeWindows([], { sentences: early, dur: DUR, structure: s, seed: 3 }).find((x) => x.role === 'open')
    expect(open.hint).toBe('number')
    expect(open.start).toBeLessThanOrEqual(JC_FIRST_BY)
  })

  it('HARD RULE: a designed graphic starts within the first 3 s, for every template and many seeds', () => {
    let n = 0
    for (let v = 0; v < 40; v++) {
      const s = pickStructure('justcut', 5 + v * 7919, [])
      const { ins } = buildJustCut(s, 5 + v * 7919)
      expect(graphicByStart(ins, JC_FIRST_BY), structureKey(s)).toBe(true)
      expect(Math.min(...ins.map((x) => x.start))).toBeLessThanOrEqual(3)
      n++
    }
    expect(n).toBe(40)
  })

  it('HARD RULE holds when the planner leaves the opening out ("none"): the said clause becomes a statement', () => {
    const late = [{ type: 'hfInsert', comp: 'lcounter', start: 4.3, end: 7.2, vars: { value: 2000 } }]
    const { inserts, added } = ensureFirstGraphic(late, { words: SENTS.flatMap((x) => x.words), dur: DUR, comp: 'dtstack' })
    expect(added.start).toBeLessThanOrEqual(3)
    expect(added.end).toBeLessThanOrEqual(4.3 - 0.3 + 1e-9)
    expect(added.comp).toBe('dtstack')
    // only spoken words, in the order said
    const said = SENTS.flatMap((x) => x.words).map((w) => w.w.replace(/[,;:.?]+$/, ''))
    for (const [w] of added.vars.words) expect(said).toContain(w.replace(/[,;:.?]+$/, ''))
    expect(inserts).toHaveLength(2)
  })

  it('density: 10-14 graphic windows per minute along the curve, more in the peak fifth', () => {
    for (const perMin of ['10', '12', '14']) {
      const s = { format: 'justcut', hook: 'graphic', curve: 'front', rhythm: 'tight', length: 'snappy', ending: 'statement', perMin }
      const w = shapeWindows([], { sentences: SENTS, dur: DUR, structure: s, seed: 11 })
      const perMinute = (w.length / DUR) * 60
      expect(perMinute).toBeGreaterThanOrEqual(Number(perMin) - 3)
      expect(perMinute).toBeLessThanOrEqual(Number(perMin) + 2)
      const first = w.filter((x) => x.start < DUR / 5).length
      const last = w.filter((x) => x.start >= (4 * DUR) / 5).length
      expect(first).toBeGreaterThanOrEqual(last)
    }
  })

  it('windows never overlap, keep the face gap and stay in the video', () => {
    for (let v = 0; v < 30; v++) {
      const s = pickStructure('justcut', 77 + v * 31, [])
      const w = shapeWindows([], { sentences: SENTS, dur: DUR, structure: s, seed: v })
      for (let i = 0; i < w.length; i++) {
        expect(w[i].end).toBeLessThanOrEqual(DUR - 0.6 + 1e-9)
        expect(w[i].end - w[i].start).toBeGreaterThanOrEqual(1.4 - 1e-9)
        if (i) expect(w[i].start).toBeGreaterThanOrEqual(w[i - 1].end + 0.29)
      }
      if (s.ending === 'clean') expect(w.filter((x) => x.role !== 'open').every((x) => x.start <= DUR - 4.5)).toBe(true)
    }
  })

  it('two templates build visibly different videos from the same take', () => {
    const a = buildJustCut({ format: 'justcut', hook: 'cold', curve: 'front', rhythm: 'tight', length: 'snappy', ending: 'call', perMin: '14' }, 1)
    const b = buildJustCut({ format: 'justcut', hook: 'question', curve: 'build', rhythm: 'bursts', length: 'held', ending: 'clean', perMin: '10' }, 2)
    expect(a.ins.map((x) => Math.round(x.start))).not.toEqual(b.ins.map((x) => Math.round(x.start)))
    expect(a.ins[0].start).toBeLessThan(1)
    expect(b.ins.at(-1).start).toBeLessThanOrEqual(DUR - 4.5)
  })

  it('every graphic of a video is another design while its kind has designs left', () => {
    for (let v = 0; v < 20; v++) {
      const s = pickStructure('justcut', 300 + v, [])
      const { ins } = buildJustCut(s, 300 + v)
      const byKind = {}
      for (const x of ins) {
        const k = kindOf(x.comp)
        if (k) (byKind[k] ??= []).push(x.comp)
      }
      for (const comps of Object.values(byKind)) expect(new Set(comps).size).toBe(comps.length)
    }
  })

  it('the call-to-action ending shows the spoken word as the comment call', () => {
    const s = { format: 'justcut', hook: 'statement', curve: 'even', rhythm: 'steady', length: 'mixed', ending: 'call', perMin: '11' }
    const { ins } = buildJustCut(s, 9)
    const call = ins.find((x) => kindOf(x.comp) === 'call')
    expect(call).toBeTruthy()
    expect(call.vars.word).toBe('SYSTEM')
  })
})

describe('matched graphic sounds', () => {
  const ins = Array.from({ length: 12 }, (_, i) => ({ start: 1.5 + i * 4.6, end: 4 + i * 4.6, comp: ['dnodo', 'dxslash', 'dtblur', 'dstimeline', 'dgrocket', 'dkdm', 'dcsplit', 'lcounter', 'jkinetic', 'nmuenzen', 'lorbit', 'dtstack'][i], vars: { landAt: 1.2, stampAt: 1.4 } }))

  it('50-70 % of the graphics, the first always, never the same file twice in a row, ducked, from the pack only', () => {
    for (let seed = 1; seed < 40; seed++) {
      for (const dna of [null, styleDna(seed.toString(16).padStart(32, '7'))]) {
        setStyleDna(dna)
        const sfx = graphicSfx(ins, { dir: 'P', seed })
        expect(sfx.length).toBeGreaterThanOrEqual(6)
        expect(sfx.length).toBeLessThanOrEqual(8)
        expect(sfx[0].comp).toBe('dnodo')
        for (let i = 1; i < sfx.length; i++) {
          expect(sfx[i].file).not.toBe(sfx[i - 1].file)
          expect(sfx[i].t - sfx[i - 1].t).toBeGreaterThanOrEqual(0.6)
        }
        const pack = new Set(Object.values(SFX_FAMILIES).flatMap((f) => f.files.map((x) => `P/${x}`)))
        for (const f of sfx) {
          expect(pack.has(f.file)).toBe(true)
          expect(f.duck).toBe(true)
          // the measured level under the voice (sfx-levels.mjs: quiet files get a positive gain, never an unknown -14)
          expect(Number.isFinite(f.gainDb) && f.gainDb !== -14).toBe(true)
        }
      }
    }
  })

  it('the sound fits the graphic: a NEIN stamps on its stamp, a count ticks or rings, a call types or pops', () => {
    const sfx = graphicSfx(ins, { dir: 'P', seed: 3, share: 1 })
    const of = (comp) => sfx.find((f) => f.comp === comp)
    expect(['stamp', 'whoosh', 'pop']).toContain(of('dxslash')?.family)
    expect(['tick', 'cash', 'pop']).toContain(of('dnodo')?.family)
    expect(['type', 'pop']).toContain(of('dkdm')?.family)
    const stamp = sfx.find((f) => f.family === 'stamp')
    if (stamp) expect(stamp.t).toBeCloseTo(ins.find((x) => x.comp === stamp.comp).start + 1.4, 2)
  })
})
