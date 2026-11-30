import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { planJustcutFx } from './justcutfx.mjs'
import { openAmount } from './moneyfx.mjs'
import { parseAmount } from './scenes.mjs'

const cardsOf = (lines) => {
  const words = []
  const sentences = []
  let t = 0.3
  for (const text of lines) {
    const s = t
    for (const w of text.split(' ')) {
      words.push({ text: w, start: t, end: t + 0.28 })
      t += 0.3
    }
    sentences.push({ start: s, end: t, text })
    t += 2
  }
  return { words, sentences, duration: t + 1 }
}

describe('planJustcutFx (voice memo 2026-11-13, user 2026-11-14)', () => {
  const cards = cardsOf(['Ich habe letzten Monat 4.800 Euro verdient.', 'Ohne Startkapital, ohne Produkt, ohne Erfahrung.', 'Mein Umsatz ist dann einfach explodiert.', 'Und genau so kannst du das auch schaffen.', 'Kommentiere einfach Skill.'])
  const jc = planJustcutFx({ cards, seed: 5, hf: false })
  it('opens with a full-frame flash, the click, and the balance counting up', () => {
    expect(jc.scenes[0]).toMatchObject({ type: 'openFlash', start: 0 })
    expect(['white', 'double']).toContain(jc.scenes[0].tone)
    expect(jc.sfx[0]).toMatchObject({ t: 0 })
    // the count lands on "4.800" (said at 1.5 s), it does not stand there from 0.3 s (Benya 2026-11-14)
    const m = jc.scenes.find((x) => x.type === 'moneyShow')
    expect(m).toMatchObject({ start: 0.75, v1: 4800 })
    expect(m.start + m.te).toBeCloseTo(1.65, 2)
  })
  it('adds hook graphics from what is said, and a cut effect', () => {
    const types = jc.scenes.map((x) => x.type)
    expect(types.some((t) => ['noList', 'lineSpike'].includes(t))).toBe(true)
    // Benya 2026-11-14: few graphics, each full screen on its own background, at least 9 s apart
    const shown = jc.scenes.filter((x) => !['openFlash', 'fullBack'].includes(x.type))
    for (const x of shown) {
      expect(x).toMatchObject({ y: 0.5, full: true })
      expect(jc.scenes.some((b) => b.type === 'fullBack' && Math.abs(b.start - x.start) < 0.01 && b.end === x.end)).toBe(true)
    }
    const starts = shown.filter((x) => x.type !== 'ctaEnd' && !(x.type === 'moneyShow' && x.start < 1)).map((x) => x.start)
    for (let i = 1; i < starts.length; i++) expect(starts[i] - starts[i - 1]).toBeGreaterThanOrEqual(9)
    expect(jc.cutFxName).toBe('hart') // no video effects (owner 2026-11-30)
    for (const f of jc.sfx) expect(existsSync(f.file), f.file).toBe(true)
  })
  it('ends on the comment call as a CTA card with the word said', () => {
    const cta = jc.scenes.find((x) => x.type === 'ctaEnd')
    expect(cta).toMatchObject({ word: 'SKILL' })
    // on the word SKILL, not on "Kommentiere"
    const said = cards.words.find((w) => /^Skill/.test(w.text)).start
    expect(cta.start).toBeCloseTo(said - 0.12, 2)
    expect(jc.names.cta).toBe(cta.style)
    expect(jc.scenes.some((x) => x !== cta && !['openFlash', 'fullBack'].includes(x.type) && x.start < cta.end && x.end > cta.start)).toBe(false)
  })
  it('leaves the Studio cards alone', () => {
    const busy = [[6, 9]]
    const j2 = planJustcutFx({ cards, seed: 5, busy, hf: false })
    expect(j2.scenes.filter((x) => x.type !== 'openFlash').some((x) => x.start < 9 && x.end > 6)).toBe(false)
  })
})

describe('planJustcutFx with the reference scenes (user 2026-11-15, docs/video-style/refs-2026-11-15/SPEC.md)', () => {
  const cards = cardsOf(['Ich habe letzten Monat 4.800 Euro verdient.', 'Ohne Startkapital, ohne Produkt, ohne Erfahrung.', 'Ich habe kein eigenes Produkt.', 'Du machst Videos, dann Telefonate und dann Abschluss.', 'Das ist nicht Glück, sondern ein System.', 'Und genau so kannst du das auch schaffen.', 'Kommentiere einfach Skill.'])
  const jc = planJustcutFx({ cards, seed: 5, landscape: true })
  const hf = jc.scenes.filter((x) => x.type === 'hfInsert')
  const at = (re) => cards.words.find((w) => re.test(w.text)).start
  it('opens landscape with letterbox bars, no flash and no shutter, and no old flat cards', () => {
    expect(jc.scenes[0]).toMatchObject({ type: 'letterbox', start: 0 })
    expect(jc.scenes.some((x) => x.type === 'openFlash' || x.type === 'fullBack')).toBe(false)
    expect(jc.sfx.some((f) => /shutter/.test(f.file))).toBe(false)
  })
  it('the amount as a number landing on the word, the comment call as a typed comment field', () => {
    const n = hf.find((x) => x.comp === 'umsatz' && x.vars.amount === 4800)
    expect(n).toBeTruthy()
    expect(n.start + n.land).toBeCloseTo(at(/^4\.800/) + 0.15, 1)
    const k = hf.find((x) => x.comp === 'kommentar')
    expect(k.vars).toMatchObject({ word: 'SKILL', title: 'Kommentiere' })
    expect(jc.sfx).toEqual([]) // no sound effects on the scenes (user 2026-11-15)
    expect(k.start).toBeLessThan(at(/^Skill/))
  })
  it('contrast, steps and "kein eigenes Produkt" get their own scenes, on their words', () => {
    // close together, the higher one wins (steps before the contrast); alone, the contrast gets its serif pair
    const solo = planJustcutFx({ cards: cardsOf(['Das ist nicht Glück, sondern ein System.', 'Und genau so kannst du das auch schaffen.']), seed: 5, landscape: true })
    expect(solo.scenes.find((x) => x.comp === 'serifpair').vars.b[0][0]).toBe('sondern')
    const st = hf.find((x) => x.comp === 'nodes' || x.comp === 'ablauf')
    expect(st).toBeTruthy()
    const t3 = st.vars.t3 ?? st.vars.steps[2][1]
    expect(st.start + t3).toBeCloseTo(at(/^Abschluss/), 1)
    // every scene has a camera path, neighbours differ
    const cams = [...hf].sort((x, y) => x.start - y.start).map((x) => x.vars.cam)
    for (let i = 1; i < cams.length; i++) expect(cams[i]).not.toBe(cams[i - 1])
    expect(hf.length).toBeGreaterThanOrEqual(5)
  })
  it('scenes never overlap and leave the person at least 0.6 s between them', () => {
    const s = [...hf].sort((x, y) => x.start - y.start)
    for (let i = 1; i < s.length; i++) expect(s[i].start - s[i - 1].end).toBeGreaterThanOrEqual(0.59)
    for (const f of jc.sfx) expect(existsSync(f.file), f.file).toBe(true)
  })
})

describe('openAmount', () => {
  it('reads amounts and five-figure claims', () => {
    expect(openAmount('Ich verdiene 1.250 Euro', parseAmount)).toMatchObject({ value: 1250 })
    expect(openAmount('Ich verdiene 5-stellige Monate', parseAmount)).toMatchObject({ value: 10000, label: '5-stellig im Monat' })
    expect(openAmount('Ich bin 18', parseAmount)).toBe(null)
  })
})
