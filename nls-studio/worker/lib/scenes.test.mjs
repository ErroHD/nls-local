import { describe, expect, test } from 'vitest'
import { classify, keyword, parseAmount, planScenes, sceneLength } from './scenes.mjs'

test('parseAmount reads German money amounts', () => {
  expect(parseAmount('Ich habe 5000 Euro gemacht')).toEqual({ value: 5000, display: '5.000 €' })
  expect(parseAmount('12k im Monat').value).toBe(12000)
  expect(parseAmount('3 tausend').value).toBe(3000)
  expect(parseAmount('1.500 €').value).toBe(1500)
  expect(parseAmount('mit 25 Jahren')).toBeNull()
})

test('classify picks the graphic the sentence asks for', () => {
  expect(classify('Ich habe 2.000 Euro verdient.', 3, 10).kind).toBe('count')
  const c = classify('Es geht nicht um Glück, sondern um System.', 3, 10)
  expect(c.kind).toBe('strike')
  expect(c.right).toBe('um System')
  expect(classify('Krypto, Trading, Dropshipping und Amazon.', 3, 10).kind).toBe('list')
  expect(classify('Willst du das auch?', 3, 10).kind).toBe('question')
  expect(classify('Niemals aufgeben.', 3, 10).kind).toBe('slam')
  expect(classify('Heute zeige ich dir, wie das funktioniert hat.', 0, 10).kind).toBe('hook')
})

test('keyword and scene length', () => {
  expect(keyword('Das ist die Freiheit, die ich meine.')).toBe('Freiheit')
  expect(sceneLength(2)).toBeGreaterThanOrEqual(0.7)
  expect(sceneLength(200)).toBeLessThanOrEqual(1.5)
})

const text = [
  'Mit 17 hatte ich null Euro auf dem Konto.',
  'Früher war ich in der Ausbildung und hatte keine Zeit.',
  'Dann habe ich angefangen zu lernen, wie Vertrieb funktioniert.',
  'Krypto, Trading, Dropshipping und Amazon.',
  'Das ist nicht das Problem, sondern dein System.',
  'Letzten Monat waren es 12.000 Euro.',
  'Mein Kunde schreibt mir jeden Tag eine Nachricht.',
  'Willst du wissen wie?',
  'Dann schreib mir jetzt.',
]
const sentences = text.map((t, i) => ({ id: `s${i}`, start: i * 4, end: i * 4 + 3.5, text: t }))
const words = sentences.flatMap((s) => s.text.split(' ').map((w, k) => ({ start: s.start + k * 0.3, end: s.start + k * 0.3 + 0.25, text: w })))
const cards = { duration: 37, width: 1080, height: 1920, orientation: 'portrait', sentences, words, sfx: [{ t: 8.0, role: 'shutter', file: 'x' }] }

describe('planScenes', () => {
  const plan = planScenes(cards, { seed: 42 })
  const main = plan.scenes.filter((s) => s.type !== 'endCard')

  test('graphics are 0.7-1.5 s, do not overlap, and never repeat back to back', () => {
    for (const s of main) {
      expect(s.end - s.start).toBeGreaterThanOrEqual(0.69)
      expect(s.end - s.start).toBeLessThanOrEqual(1.51)
    }
    for (let i = 1; i < plan.scenes.length; i++) {
      expect(plan.scenes[i].start).toBeGreaterThanOrEqual(plan.scenes[i - 1].end)
      expect(plan.scenes[i].type).not.toBe(plan.scenes[i - 1].type)
    }
  })

  test('few strong graphics: at most a third of the runtime, hook in the first seconds, end card last', () => {
    const covered = main.reduce((a, s) => a + (s.end - s.start), 0)
    expect(covered / cards.duration).toBeLessThan(0.35)
    expect(plan.scenes[0].start).toBeLessThan(1.5)
    expect(plan.scenes.at(-1).type).toBe('endCard')
  })

  test('money becomes a proven number effect, the past becomes FRÜHER / HEUTE, no film looks', () => {
    const types = plan.scenes.map((s) => s.type)
    expect(types.some((t) => ['slotNumber', 'bigTitle', 'balanceCard'].includes(t))).toBe(true)
    expect(plan.look.frame).toBe('none')
    const past = plan.scenes.find((s) => s.past)
    if (past) expect(past.type).toBe('splitLabels')
  })

  test('portrait graphics sit in the middle band; big ones hide the captions', () => {
    for (const s of main) expect(s.band).toBe('lower') // justcut default: below the face
    for (const s of main.filter((x) => ['slotNumber', 'bigTitle', 'balanceCard', 'slam'].includes(x.type))) expect(s.hideCaptions).toBe(true)
  })

  test('sound: few cues, never within 250 ms of each other or of a Studio cue, silence before the end card', () => {
    const ts = plan.sfx.map((x) => x.t)
    expect(plan.sfx.length).toBeLessThanOrEqual(Math.ceil(cards.duration / 2))
    for (let i = 1; i < ts.length; i++) expect(ts[i] - ts[i - 1]).toBeGreaterThanOrEqual(0.25)
    for (const t of ts) expect(Math.abs(t - 8.0)).toBeGreaterThanOrEqual(0.25)
    const end = plan.scenes.at(-1).start
    expect(plan.sfx.filter((x) => x.t > end - 0.3 && x.t < end)).toHaveLength(0)
    for (const x of plan.sfx) expect(x.file).toMatch(/\.(WAV|MP3)$/)
  })

  test('same seed same plan, other seed other plan', () => {
    expect(planScenes(cards, { seed: 42 })).toEqual(plan)
    const other = [1, 2, 3, 4, 5].map((seed) => JSON.stringify(planScenes(cards, { seed }).scenes.map((s) => s.type)))
    expect(new Set(other).size).toBeGreaterThan(1)
  })

  test('landscape uses left/right thirds', () => {
    const l = planScenes({ ...cards, width: 1920, height: 1080, orientation: 'landscape' }, { seed: 7 })
    for (const s of l.scenes.filter((x) => x.type !== 'endCard')) expect(['left', 'right']).toContain(s.band)
  })
})
