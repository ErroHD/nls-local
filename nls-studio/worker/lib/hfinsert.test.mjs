import { describe, expect, it } from 'vitest'
import { findNegation, findSteps, findWeek, hfIndex, hfOverlayFilter, planHfCandidates, toHf } from './hfinsert.mjs'
import { parseAmount } from './scenes.mjs'

const W = (text, t0 = 1) => text.split(' ').map((w, i) => ({ w, s: t0 + i * 0.3, e: t0 + i * 0.3 + 0.28 }))

describe('hfinsert triggers', () => {
  it('reads "kein eigenes Produkt" but not a loose "kein"', () => {
    expect(findNegation(W('ich habe kein eigenes Produkt.'))).toMatchObject({ w1: 'kein', w2: 'eigenes', w3: 'Produkt', at: 1.6 })
    expect(findNegation(W('das ist kein Problem für mich'))).toBe(null)
  })
  it('reads three different steps said close together', () => {
    const s = findSteps(W('du machst Videos dann Telefonate und dann der Abschluss'))
    expect(s.map((x) => x.label)).toEqual(['Video', 'Telefonat', 'Abschluss'])
    expect(findSteps(W('Videos Videos Videos'))).toBe(null)
  })
  it('reads a week and its amount, not the 7 as the amount', () => {
    const words = W('in 7 Tagen waren es 10.000 Euro')
    const wk = findWeek([{ words, text: words.map((w) => w.w).join(' ') }], parseAmount)
    expect(wk).toMatchObject({ days: '7', amount: 10000 })
    expect(wk.amountAt).toBeCloseTo(2.5, 2)
  })
  it('maps the money card and the CTA, lays every insert full frame at its time', () => {
    expect(toHf({ type: 'moneyShow', start: 0.75, te: 0.9, v1: 4800 }, 40)).toMatchObject({ comp: 'number', start: 0.75, land: 0.9, vars: { value: 4800, suffix: '€' } })
    expect(toHf({ type: 'ctaEnd', start: 30, word: 'SKILL' }, 40)).toMatchObject({ comp: 'search', start: 29.65, vars: { query: 'SKILL', mode: 'comment' } })
    expect(toHf({ type: 'ctaEnd', start: 39.5, word: 'SKILL' }, 40)).toBe(null)
    const ins = [{ comp: 'number', start: 0.75, end: 3.75, vars: { value: 1 } }, { comp: 'stretch', start: 12, end: 15, vars: {} }]
    const { html, total } = hfIndex(ins, { width: 1080, height: 1920 })
    expect(total).toBe(6)
    expect(ins.map((x) => x.offset)).toEqual([0, 3])
    expect(html).toContain('id="stretch" class="clip" data-composition-id="stretch"')
    const f = hfOverlayFilter(ins, { width: 1080, height: 1920 })
    // one frame in from both segment edges (the edge frame belonged to the next scene: single-frame flashes), held to the end
    expect(f).toContain('trim=start=3.03:end=5.97,setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop_duration=0.07')
    expect(f).toContain('fade=t=out:st=2.73:d=0.2:alpha=1,setpts=PTS+12/TB')
    expect(f).toContain("enable='between(t,0.75,3.75)'")
    expect(f.endsWith('[vout]')).toBe(true)
    // rule 29: the hard cut has no camera flying into the scene
    expect(hfOverlayFilter(ins, { width: 1080, height: 1920, hard: true })).not.toContain('scale=w=')
    // the calm camera sits in the page right after GSAP
    const calm = hfIndex(ins, { width: 1080, height: 1920, calm: true }).html
    expect(calm.indexOf('__nlsCalm')).toBeGreaterThan(calm.indexOf('gsap.min.js'))
  })
})

describe('the reference scenes from what is said (user 2026-11-15)', () => {
  const S = (text, t0) => { const words = W(text, t0); return { s: words[0].s, e: words.at(-1).e, text, words } }
  const sentences = [S('Ich habe in 30 Tagen 50.000 Euro verdient', 1), S('das ist nicht Glück sondern System', 6), S('der Algorithmus entscheidet am Ende alles für dich jeden Tag', 11), S('das dauert nur 24 Stunden', 16)]
  const c = planHfCandidates({ sentences, dur: 25, parseAmount, seed: 3 })
  it('a number for the amount and the time span, a serif pair for the contrast, one scene per sentence', () => {
    expect(c.find((x) => x.comp === 'umsatz')).toMatchObject({ vars: { amount: 50000, label: 'Umsatz · in 30 Tagen' } })
    expect(c.find((x) => x.comp === 'number' && x.vars.value === 24)).toMatchObject({ vars: { suffix: 'Stunden' } })
    expect(c.find((x) => x.comp === 'serifpair').vars.b.map((w) => w[0])).toEqual(['sondern', 'System'])
    for (const x of c) {
      expect(x.end - x.start).toBeGreaterThanOrEqual(1.4)
      expect(x.end - x.start).toBeLessThanOrEqual(3.61)
    }
  })
  it('leaves the footage alone while he shows his screen', () => {
    const show = [S('ich zeige dir jetzt meine Einnahmen', 1), S('du siehst hier 50.000 Euro in 30 Tagen', 4), S('der Algorithmus entscheidet am Ende alles für dich jeden Tag', 12)]
    const cc = planHfCandidates({ sentences: show, dur: 20, parseAmount, seed: 3 })
    expect(cc.some((x) => x.start < 8)).toBe(false)
    expect(cc.length).toBeGreaterThan(0)
  })
  it('never invents: every word on a scene was said, at or after its start', () => {
    const said = new Set(sentences.flatMap((x) => x.words.map((w) => w.w.replace(/[^\p{L}\p{N}]/gu, '').toLowerCase())))
    for (const x of c) {
      const ws = [...(x.vars.words ?? []), ...(x.vars.a ?? []), ...(x.vars.b ?? []), ...(x.vars.lines ?? [])]
      for (const [w, t] of ws) {
        for (const p of String(w).split(/\s+/).filter(Boolean)) expect(said.has(p.replace(/[^\p{L}\p{N}]/gu, '').toLowerCase())).toBe(true)
        expect(t).toBeGreaterThanOrEqual(0)
      }
    }
  })
})

describe('the graphics page needs no network (cloud Just Cut 2026-11-28: jsdelivr blocked, no graphics at all)', () => {
  it('GSAP from the render folder and every theme font as a local @font-face', async () => {
    const { fontFaceCss, GSAP_LOCAL } = await import('./hfinsert.mjs')
    const css = fontFaceCss()
    for (const fam of ['Inter', 'Montserrat', 'Playfair Display', 'Instrument Serif', 'Oswald', 'JetBrains Mono', 'League Gothic']) expect(css).toContain(`font-family: '${fam}'`)
    expect(css).not.toMatch(/https?:/)
    const html = hfIndex([{ comp: 'number', start: 0, end: 2, vars: {} }], { width: 1080, height: 1920, gsap: GSAP_LOCAL, fonts: css }).html
    expect(html).toContain(`<script src="${GSAP_LOCAL}"></script>`)
    expect(html).not.toContain('cdn.jsdelivr.net')
  })
})
