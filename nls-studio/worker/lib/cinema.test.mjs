import { describe, expect, test } from 'vitest'
import { planCinema } from './cinema.mjs'

const TEXT = [
  'Heute zeige ich dir, wie ich angefangen habe.',
  'Ich hatte kein Geld, kein Netzwerk, keinen Plan.',
  'Fehler Nummer zwei war der schlimmste.',
  'Du musst nicht perfekt sein.',
  'Ich habe mit 17 angefangen, online zu verkaufen.',
  'Neunzig Prozent geben nach einer Woche auf, weil sie keinen Plan haben.',
  'Disziplin schlägt Talent.',
  'Die meisten Leute verschwenden ihre Abende vor dem Fernseher.',
  'Am Ende zählt nur, was du wirklich durchziehst.',
  'Kommentiere jetzt System.',
]
function cards() {
  const sentences = []
  const words = []
  let t = 0.3
  for (const s of TEXT) {
    const start = t
    for (const w of s.split(' ')) {
      words.push({ start: +t.toFixed(2), end: +(t + 0.26).toFixed(2), text: w })
      t += 0.3
    }
    sentences.push({ start, end: +(t - 0.04).toFixed(2), text: s })
    t += 0.25
  }
  return { sentences, words, duration: +(t + 0.5).toFixed(2) }
}

describe('planCinema', () => {
  const c = cards()
  const plan = planCinema({ ...c, orientation: 'portrait', seed: 3, clusters: true })

  test('dense: a graphic about every 2.5-4.5 s, each 0.7-1.5 s, never overlapping', () => {
    expect(plan.scenes.length).toBeGreaterThanOrEqual(Math.floor((c.duration - 4) / 4.5))
    for (const s of plan.scenes) {
      expect(s.end - s.start).toBeGreaterThanOrEqual(0.69)
      expect(s.end - s.start).toBeLessThanOrEqual(1.51)
    }
    for (let i = 1; i < plan.scenes.length; i++) expect(plan.scenes[i].start).toBeGreaterThanOrEqual(plan.scenes[i - 1].end)
    expect(plan.hide).toHaveLength(plan.scenes.length)
  })

  test('the words shown are the words said, at their own times', () => {
    for (const s of plan.scenes.filter((x) => x.words)) {
      for (const [text, t] of s.words) {
        if (s.variant === 'huge') continue
        const w = c.words.find((x) => Math.abs(x.start - t) < 0.001)
        expect(w?.text).toBe(text)
        expect(t).toBeGreaterThanOrEqual(s.start)
        expect(t).toBeLessThan(s.end)
      }
    }
  })

  test('reference effects show up where the voice asks for them', () => {
    const neg = plan.scenes.find((s) => s.strike)
    expect(neg.variant).toBe('blue')
    expect(neg.strike.map((k) => neg.words[k][0].replace(/[,.]/g, ''))).toEqual(expect.arrayContaining(['Geld', 'Netzwerk']))
    expect(plan.scenes.find((s) => s.type === 'chapterCard')).toMatchObject({ n: 2, label: 'Fehler' })
    expect(plan.scenes.some((s) => s.variant === 'huge')).toBe(true)
    expect(plan.scenes.some((s) => s.type === 'wordCluster')).toBe(true)
  })

  test('busy windows, the hook and the end stay free; sounds come from the pack', () => {
    const p = planCinema({ ...c, orientation: 'landscape', seed: 3, clusters: false, busy: [[3, 9]] })
    for (const s of p.scenes) {
      expect(s.end <= 2.65 || s.start >= 9.35).toBe(true)
      expect(s.start).toBeGreaterThanOrEqual(1.3)
      expect(s.end).toBeLessThanOrEqual(c.duration - 2.8)
      expect(s.type).not.toBe('wordCluster')
    }
    for (const x of p.sfx) expect(x.file).toMatch(/\.(wav|mp3)$/i)
  })

  test('no false chapter on "das erste Mal", no fragment cards, no card cut before its last word', () => {
    const words = []
    const sentences = []
    let t = 0.3
    for (const x of ['Das war das erste Mal in meinem Leben.', 'der Fall war.', 'Ohne ein eigenes Produkt, ohne Startkapital, keine Ahnung von Marketing.', 'Das ist der dritte Fehler hier.']) {
      const st = t
      for (const w of x.split(' ')) {
        words.push({ start: +t.toFixed(2), end: +(t + 0.26).toFixed(2), text: w })
        t += 0.3
      }
      sentences.push({ start: st, end: +(t - 0.04).toFixed(2), text: x })
      t += 0.25
    }
    const p = planCinema({ sentences, words, duration: t + 4, orientation: 'portrait', seed: 1, clusters: false })
    const ch = p.scenes.filter((s) => s.type === 'chapterCard')
    expect(ch).toHaveLength(1)
    expect(ch[0]).toMatchObject({ n: 3, label: 'Fehler' })
    expect(p.scenes.some((s) => s.words?.[0]?.[0] === 'der')).toBe(false)
    const neg = p.scenes.find((x) => x.strike)
    expect(neg.strike.map((k) => neg.words[k][0].replace(/[,.]/g, ''))[0]).toBe('Produkt') // never the article
    for (const s of p.scenes.filter((x) => x.words && x.variant !== 'huge')) {
      expect(s.words.at(-1)[1]).toBeLessThanOrEqual(s.end - 0.3)
      expect(s.words.at(-1)[0]).not.toMatch(/^(kein|keine|eigenes)$/i)
    }
  })

  test('seeded', () => {
    expect(planCinema({ ...c, orientation: 'portrait', seed: 3, clusters: true })).toEqual(plan)
  })
})

describe('owner 2026-12-05: Dropshipping, Trading ... land on a card and get struck', () => {
  test('a sentence naming the old business models gets a struck blue card', async () => {
    const { planCinema } = await import('./cinema.mjs')
    const txt = 'Ich habe einmal Krypto, Trading, Dropshipping und Ecom ausprobiert und nichts davon hat funktioniert.'
    const words = []
    let t = 2
    for (const w of txt.split(' ')) { words.push({ text: w, start: t, end: t + 0.28 }); t += 0.32 }
    const sentences = [{ text: 'Hallo zusammen, heute erzähle ich euch was.', start: 0, end: 1.9 }, { text: txt, start: 2, end: t }]
    const pre = 'Hallo zusammen, heute erzähle ich euch was.'.split(' ').map((w, i) => ({ text: w, start: i * 0.3, end: i * 0.3 + 0.25 }))
    const p = planCinema({ sentences, words: [...pre, ...words], duration: t + 3, orientation: 'portrait', seed: 1, clusters: false })
    const card = p.scenes.find((x) => x.type === 'colorCard' && x.strike?.length)
    expect(card).toBeTruthy()
    const struck = card.strike.map((k) => card.words[k][0].replace(/[,.]/g, ''))
    expect(struck).toContain('Trading')
    expect(struck).toContain('Dropshipping')
  })
})
