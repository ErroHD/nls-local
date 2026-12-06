import { describe, expect, it } from 'vitest'
import { buildTemplates, templateFor } from './mgtpl.mjs'

const say = (s, e, phrase) => ({ comp: 'dtstack', base: 'jkinetic', start: s, end: e, vars: { phrases: [[phrase, 0.05]], hi: [phrase.split(' ').at(-1)] } })
const steps = (s, e) => ({ comp: 'dscards', base: 'lgears', start: s, end: e, vars: { items: [['Unterkunft', 0.2], ['Flüge', 0.8], ['Aktivitäten', 1.4]], title: 'Checkliste' } })
const call = (s, e) => ({ comp: 'kommentar', start: s, end: e, vars: { word: 'SKILL', title: 'Kommentiere' } })

describe('reference templates (mgtpl)', () => {
  it('fills a template only with what the plan says', () => {
    const t = templateFor([say(0, 2.4, 'Wie sehr haben sich Menschen verändert?'), say(3, 5.4, 'und wie stark sie glauben sich zu verändern')])
    expect(t.name).toBe('frage')
    expect(t.tpl.text1).toBe('Wie sehr haben sich Menschen verändert?')
    expect(t.tpl.t2).toBe(3)
    const l = templateFor([steps(0, 2.8), say(3.4, 6, 'dass sich alle auf einen Termin einigen')])
    expect(l.tpl.items).toEqual(['Unterkunft', 'Flüge', 'Aktivitäten'])
    expect(templateFor([call(0, 3), say(3.5, 6, 'wenn du das System willst')]).name).toBe('kommentar')
  })
  it('groups close graphics into one sequence, leaves the rest', () => {
    const ins = [say(1, 3.4, 'Was willst du eigentlich?'), say(4.2, 6.6, 'fünf sechs sieben acht'), { comp: 'dngold', start: 12, end: 14.8, vars: {} }]
    const { inserts, used } = buildTemplates(ins, { seed: 2 })
    expect(used).toEqual(['frage'])
    expect(inserts.map((x) => x.comp)).toEqual(['mgtpl', 'dngold'])
    expect(inserts[0]).toMatchObject({ start: 1, end: 6.6 })
    expect(inserts[0].vars.tpl).toMatchObject({ name: 'frage', t2: 3.2 })
  })
  it('plain statements never land on the slider card', () => {
    expect(templateFor([say(0, 2.4, 'High-Ticket Sales Kunden generieren'), say(3, 5.4, 'das ist so das einzige')])?.name ?? null).not.toBe('frage')
  })
  it('photo templates need photos', () => {
    const t = templateFor([steps(0, 2.8), say(3.4, 6, 'du kennst nur die Version von dir')], { photos: [] })
    expect(t.name).not.toBe('polaroid')
  })
})

describe('1.7.2: graphics that would show something wrong', async () => {
  const { replaceWrong, validNegation } = await import('./mglib.mjs')
  const W = (t, s) => t.split(' ').map((w, i) => ({ w, s: s + i * 0.3 }))
  it('a stamp only over whole negated clauses; a fragment becomes the clause said', () => {
    expect(validNegation({ items: ['Angst hatte. Ich'] }, 'weil ich so viel Angst hatte. Ich')).toBe(false)
    expect(validNegation({ items: ['nur zum Flexen'] }, 'ich bin nicht hier nur zum Flexen')).toBe(true)
    const x = { comp: 'lstamp', start: 10, end: 12.6, vars: { items: [['Angst hatte. Ich', 0.3]], stamp: 'NEIN' } }
    const r = replaceWrong(x, W('weil ich so viel Angst hatte.', 10.1))
    expect(r.comp).toBe('jkinetic')
    expect(r.type).toBe('hfInsert')
    expect(r.vars.phrases[0][0]).toBe('weil ich so viel Angst hatte')
    // 1.7.2c: only a whole clause; the tail of one begun before the window is no start, a cut one no end
    expect(replaceWrong(x, [...W('weil ich so viel', 8.8), ...W('Angst hatte. Ich hatte es dann', 10.1)])).toBe(null)
  })
  it('1.7.2c: a statement fragment becomes the whole clause said, small money none at all', () => {
    const cut = { comp: 'dtstack', base: 'jkinetic', start: 32.8, end: 36.4, vars: { phrases: [['starten wegen sowas weil ich so', 0.02]] } }
    const said = [...W('Ja, am Anfang wollte ich gar nicht starten wegen sowas,', 31.8), ...W('weil ich so viel Angst hatte.', 34.6)]
    const r = replaceWrong(cut, said)
    expect(r.vars.phrases[0][0]).toBe('weil ich so viel Angst hatte')
    const money = { comp: 'dtblur', base: 'jkinetic', start: 56, end: 58.6, vars: { phrases: [['waren dann um die 4 -500€.', 0.02]] } }
    expect(replaceWrong(money, W('waren dann um die 4 -500€.', 56.1))).toBe(null)
    const whole = { comp: 'dtblur', base: 'jkinetic', start: 1, end: 3.6, vars: { phrases: [['den Kurs für 1 .000€ verkaufen', 0.02]] } }
    expect(replaceWrong(whole, W('den Kurs für 1 .000€ verkaufen.', 1.1))).toBe(whole)
  })
  it('no number without its unit, no small money as income', () => {
    const ring = { comp: 'lcounter', start: 5, end: 7.6, vars: { value: 4, suffix: '', label: 'tausendmal auf meiner' } }
    expect(replaceWrong(ring, W('tausendmal auf meiner For You.', 5.1)).comp).toBe('jkinetic')
    const small = { comp: 'lcounter', start: 20, end: 22.6, vars: { value: 500, suffix: '€', label: 'erster Sale' } }
    // the clause names the small amount itself: no graphic there (the density floor takes another clause)
    expect(replaceWrong(small, W('um die 400 500 Euro.', 20.1))).toBe(null)
    const ok = { comp: 'lcounter', start: 1, end: 3.6, vars: { value: 45000, suffix: '€', label: 'Letzte 30 Tage' } }
    expect(replaceWrong(ok, W('fast 45.000 Euro', 1.1))).toBe(ok)
  })
})

describe('1.7.2c: only clean spoken words in templates', () => {
  const T = (txt, t0) => txt.split(' ').map((w, i) => ({ w, s: t0 + i * 0.4, e: t0 + i * 0.4 + 0.3 }))
  it('list items are the whole clauses said, misheard words fixed', async () => {
    const { clauseItems } = await import('./mgtpl.mjs')
    expect(clauseItems(T('Heitige Sales, Kunden generieren, weiterleiten, fertig.', 17.5), 17.5, 21)).toEqual(['High-Ticket Sales', 'Kunden generieren', 'weiterleiten'])
    // a clause still running at the window end is not whole; an odd token ("4U") drops its clause
    expect(clauseItems(T('auf meiner 4U gehabt, so dass ich', 36), 36, 39)).toEqual([])
  })
  it('a lone interjection or fragment never becomes a phrase or label', async () => {
    const { cleanSlots } = await import('./mgtpl.mjs')
    const s = cleanSlots({ phrase: 'Boah, das ist ein Traum.', word: 'Traum', label: 'Traum.', items: ['Heitige', 'Digga', '-Click'] })
    expect(s.phrase).toBe('das ist ein Traum')
    expect(s.word).toBe('Traum')
    expect(s.label).toBe('')
    expect(s.items).toEqual(['High-Ticket'])
  })
  it('no list template when fewer than 2 clean clauses are said', () => {
    const W = T('Ja, auf meiner 4U gehabt, okay.', 10)
    const g = { comp: 'lgears', start: 10, end: 13, vars: { items: [['4U', 0.2], ['Heitige', 0.8]], title: '' } }
    const r = buildTemplates([g], { words: W, min: 1 })
    expect(r.used.filter((n) => n === 'liste' || n === 'polaroid')).toEqual([])
  })
  it('a plan written by Claude keeps its own list items (Erik 2026-12-05: "leitst sie weiter / heißt" made no sense)', () => {
    const W = T('Du generierst Kunden für ein Unternehmen, leitst sie weiter, machst Gespräche. heißt, erledigst simple Aufgaben.', 10)
    const g = { comp: 'lgears', start: 10, end: 15, vars: { items: [['Kunden generieren', 0.2], ['Weiterleiten', 0.8], ['Gespräche', 1.4]], title: '' } }
    const own = buildTemplates([g], { words: W, min: 1, keepPlanned: true }).inserts.find((x) => x.tplName === 'liste')
    expect(own.vars.tpl.items).toEqual(['Kunden generieren', 'Weiterleiten', 'Gespräche'])
    const rule = buildTemplates([g], { words: W, min: 1 }).inserts.find((x) => x.tplName === 'liste')
    expect(rule?.vars.tpl.items ?? []).not.toEqual(['Kunden generieren', 'Weiterleiten', 'Gespräche'])
  })
  it('a clause may start on a conjunction; a leading "und" is not shown', async () => {
    const { clauseIn } = await import('./mglib.mjs')
    const c = clauseIn(T('das Ganze funktioniert und habe das Ganze dann ausgebaut.', 69), 70, 76)
    expect(c.text).toBe('habe das Ganze dann ausgebaut')
    expect(clauseIn(T('ich weiß weil ich so viel Angst hatte.', 30), 30.5, 36).text).toBe('weil ich so viel Angst hatte')
  })
})

describe('1.7.3: no silent template beats', () => {
  it('a question card never takes a beat without a phrase', () => {
    const q = { comp: 'dtstack', base: 'jkinetic', start: 31.4, end: 33.8, vars: { phrases: [['kannst du Ergebnisse sehen?', 0.05]] } }
    const gears = { comp: 'lgears', start: 35.9, end: 39, vars: { items: [['Umsetzen', 0.2], ['Lernen', 0.8]], title: '' } }
    const t = templateFor([q, gears])
    expect(t?.name).not.toBe('frage')
  })
})
