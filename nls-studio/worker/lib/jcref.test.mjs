import { describe, expect, it } from 'vitest'
import { capsAround, punchScore, refCards, statOf } from './jcref.mjs'
import { TYPE_STYLES, jcCapRotation, josephCaptions } from './refedit.mjs'

// Erik 2026-12-08 (TikTok ZGd4yRpva): only the speaker, a few calm full-screen cards, small typed captions
const mk = (txt, s0) => {
  const w = txt.split(' ')
  return { s: s0, e: s0 + w.length * 0.3, text: txt, words: w.map((x, i) => ({ w: x, s: s0 + i * 0.3, e: s0 + i * 0.3 + 0.28 })) }
}

describe('reference cards', () => {
  it('a figure with a unit on the light card from the word on, a punchline typed', () => {
    const sents = [mk('Ich habe damals 10 Stunden am Tag gearbeitet.', 5), mk('Ihr werdet nicht von heute auf morgen reich.', 14), mk('Und dann ging es los.', 22)]
    const rc = refCards(sents, { dur: 30, seed: 0 })
    const st = rc.find((x) => x.type === 'statCard')
    expect(st).toMatchObject({ n: 10, unit: 'Stunden', kicker: 'Zeit', face: 'inter' })
    expect(st.start).toBeGreaterThanOrEqual(5.8)
    const bt = rc.find((x) => x.type === 'blueType')
    expect(bt.words.at(-1)[0]).toBe('reich.')
    expect(bt.from).toBe('#1F4FCC')
  })
  it('never on a planned graphic, never in the first 3 s', () => {
    const sents = [mk('Ich arbeite 10 Stunden.', 1), mk('Ihr werdet nicht von heute auf morgen reich.', 10)]
    expect(refCards(sents, { dur: 20, busy: [[9, 13]] })).toEqual([])
  })
  it('never over his proof: only where allow() says so', () => {
    const sents = [mk('Ich habe damals 10 Stunden am Tag gearbeitet.', 5)]
    expect(refCards(sents, { dur: 30, allow: () => false })).toEqual([])
  })
  it('the big word is a strong word, never from a filler like "auf jeden Fall"', () => {
    const sents = [mk('Das klappt auf jeden Fall immer gut so.', 5), mk('Das ist ein echter Skill den du lernst.', 12)]
    const big = refCards(sents, { dur: 30, look: 'ref' }).filter((x) => x.type === 'bigWord')
    expect(big.map((x) => x.word)).toEqual(['Skill'])
  })
  it('numbers and long sentences are no punchline', () => {
    expect(punchScore(mk('Ich habe 5000 Euro nicht verdient.', 0))).toBe(0)
    expect(statOf(mk('Ich verdiene 3 Euro', 0))).toBe(null)
  })
  it('captions under a card are cut short or dropped', () => {
    const caps = [{ caption: true, start: 1, end: 4.4 }, { caption: true, start: 4.5, end: 5 }, { type: 'x', start: 4, end: 6 }]
    const out = capsAround(caps, [{ start: 4, end: 6 }])
    expect(out.filter((x) => x.caption)).toEqual([{ caption: true, start: 1, end: 3.98 }])
  })
})

describe('typed captions', () => {
  it('are the default rotation, with many variants', () => {
    expect(jcCapRotation({ JC_CAP_LOOK: 'type' }).every((k) => k.startsWith('type-'))).toBe(true)
    expect(Object.keys(TYPE_STYLES).length).toBeGreaterThanOrEqual(40)
  })
  it('left-aligned, a bar in front, the next word faint, white words', () => {
    const caps = josephCaptions([mk('Ich mache Marketing und Vertrieb ganz simpel', 1)], { landscape: false, dur: 9, style: 'type-inter6-none-champ-s' })
    expect(caps.length).toBeGreaterThan(1)
    for (const c of caps) {
      expect(c.lines[0].align).toBe('left')
      expect(c.bar).toBe('#E9D9B6')
      expect(c.ghost).toBeGreaterThan(0)
      expect(c.words.every((w) => w[2].ink === '#FFFFFF' && w[2].face === 'inter')).toBe(true)
    }
  })

  it('takes another caption family than the last two videos (Erik 2026-12-09)', async () => {
    const { jcCapFamily, capFamily } = await import('./refedit.mjs')
    expect(jcCapFamily({}, ['type-inter5-none-white-l', 'type-mont6-none-champ-l'])).not.toBe('type')
    const seen = []
    let hist = []
    for (let i = 0; i < 6; i++) {
      const f = jcCapFamily({}, hist)
      seen.push(f)
      hist = [...hist, Object.keys((await import('./refedit.mjs')).CAP_FAMILIES[f])[0]]
    }
    for (let i = 1; i < seen.length; i++) expect(seen[i]).not.toBe(seen[i - 1])
    expect(new Set(seen).size).toBe(3)
    expect(capFamily('serif')).toBe('classic')
    expect(jcCapFamily({ JC_CAP_LOOK: 'type' }, ['type-x'])).toBe('type')
  })

  it('takes another approved recipe than the last four videos (Erik 2026-12-09)', async () => {
    const { JC_RECIPES, pickRecipe, GFX_LOOKS } = await import('./jcref.mjs')
    const { pickFresh } = await import('./variety.mjs')
    const { jcCapStyle, CAP_FAMILIES } = await import('./refedit.mjs')
    for (const r of JC_RECIPES) {
      expect(GFX_LOOKS).toContain(r.gfx)
      expect(Boolean(CAP_FAMILIES[r.caps] || jcCapStyle(r.caps))).toBe(true)
      expect(r.from.length).toBeGreaterThan(5)
    }
    let hist = []
    for (let i = 0; i < 12; i++) {
      const r = pickRecipe(hist, 7 + i, pickFresh, {})
      expect(hist.slice(-4)).not.toContain(r.id)
      hist = [...hist, r.id]
    }
    expect(new Set(hist).size).toBeGreaterThanOrEqual(6)
    expect(pickRecipe(hist, 1, pickFresh, { JC_RECIPE: 'joseph-serif' }).id).toBe('joseph-serif')
  })
})
