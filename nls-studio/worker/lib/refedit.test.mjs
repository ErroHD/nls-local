import { describe, expect, it } from 'vitest'
import { josephTrack, JOSEPH_FULL, JOSEPH_OVER, josephPlan, JOSEPH, josephCaptions, josephFrames, josephSfx, josephBlurs, refIntroBlock, refChapters, refFill, refSplits, pickRefStyle, refOpener, refPace, refVary, refPunches, refTransitionKinds, REF_RULES, refCaptions, refGroups, refSentencesFromCards, refPills, refPostFilter, refSfx, refTransitions, refZoomExpr, REF_INK } from './refedit.mjs'

// a sentence of words with start / end times, 0.3 s per word
const sent = (text, t0) => {
  const ws = text.split(' ').map((w, i) => ({ w, s: Math.round((t0 + i * 0.3) * 100) / 100, e: Math.round((t0 + i * 0.3 + 0.25) * 100) / 100 }))
  return { text, words: ws }
}
const S = [
  sent('Viele Leute denken nur weil ich ein bisschen jünger bin,', 0.1),
  sent('dass meine kompletten Einnahmen gelogen sind.', 3.6),
  sent('Ich habe heute 900.000 Euro Umsatz gemacht.', 6.0),
  sent('Schreib mir einen Kommentar und ich schick dir den Link.', 9.5),
  sent('Das ist der ganze Plan für dich.', 14.0),
  sent('Und so fängst du an.', 18.0),
  sent('Mehr brauchst du am Anfang nicht.', 22.0),
]

describe('refGroups', () => {
  it('breaks at punctuation, keeps 3-8 words per group', () => {
    const g = refGroups(S)
    expect(g.every((x) => x.length >= 3 && x.length <= 8)).toBe(true)
    expect(g[0].map((w) => w.w).join(' ')).toBe('Viele Leute denken nur weil')
  })
})

describe('refCaptions', () => {
  const caps = refCaptions(S, { landscape: true, dur: 26 })
  it('two lines: a small sans line over a big serif line, words revealed in place', () => {
    const c = caps.find((x) => x.lines.length === 2)
    expect(c.lines[0].size).toBeLessThan(c.lines[1].size)
    expect(c.words.at(-1)[2].face).toBe('play')
    expect(c.anim).toBe('ref')
    expect(c.motion).toBe('cut')
  })
  it('money in green, groups never overlap and leave 3-4 empty frames', () => {
    expect(caps.find((x) => /Euro/.test(x.words.map((w) => w[0]).join(' '))).tone).toBe('green')
    for (let i = 1; i < caps.length; i++) expect(caps[i].start - caps[i - 1].end).toBeGreaterThanOrEqual(0.1)
    expect(new Set(caps.map((x) => x.tone)).size).toBeGreaterThan(2)
    expect(Object.values(REF_INK)).toContain(caps[0].words.at(-1)[2].ink)
  })
})

describe('refPills + refTransitions', () => {
  const ins = [
    { type: 'hfInsert', comp: 'iconword', start: 3.2, end: 5.6, vars: {} },
    { type: 'hfInsert', comp: 'umsatz', start: 5.8, end: 8.6, land: 1.2, vars: { amount: 900000 } },
  ]
  const { pills, keep } = refPills(ins, S, { landscape: true, dur: 26 })
  it('turns the amount into a red counter pill that lands on the spoken number', () => {
    expect(keep.map((x) => x.comp)).toEqual(['iconword'])
    const p = pills.find((x) => x.kind === 'count')
    expect(p.value).toBe(900000)
    expect(p.start + 0.07 + 39 / 30).toBeCloseTo(7, 1)
  })
  it('puts a blue pill on the CTA word', () => {
    expect(pills.find((x) => x.kind === 'label')?.text).toMatch(/Kommentar|Link/)
  })
  it('flashes into every graphic, one close-up late, never on a graphic', () => {
    const t = refTransitions({ sentences: S, inserts: keep, pills, dur: 26 })
    expect(t.burns).toContain(3.2)
    expect(t.closeAt).toBeGreaterThan(26 * 0.35)
    expect(keep.some((x) => t.closeAt > x.start && t.closeAt < x.end)).toBe(false)
  })
})

describe('filters and sounds', () => {
  it('zoom expression has the open, the landings and the close-up', () => {
    const c = refZoomExpr({ fps: 30, landings: [5.6], closeAt: 18 })
    expect(c.x0).toContain('1.883')
    expect(c.x0).toContain('1-0.025')
    expect(c.x0).toContain('1.486')
    expect(Object.keys(c)).toHaveLength(8)
  })
  it('post filter: burns, invert, no black frames at the end (owner 2026-11-24)', () => {
    const f = refPostFilter({ fps: 30, burns: [3.2], closeAt: 18, dur: 26 })
    expect(f).toContain('0xFCF3B7')
    expect(f).toContain('negate=')
    expect(f).not.toContain('tpad')
    expect(refPostFilter({ fps: 30 })).toBe('null')
  })
  it('four sounds: riser into the first flash, ticks + ding per count, click into the invert', () => {
    const s = refSfx({ dir: 'X', burns: [3.2], pills: [{ kind: 'count', start: 5.6 }], closeAt: 18 })
    expect(s.map((x) => x.file.split('/').pop())).toEqual(['Metallic Riser.WAV', 'digital_counting.mp3', 'ding_g5.wav', 'swish_click.wav'])
    expect(s[0].t + 1.65).toBeCloseTo(3.2, 1)
  })
})

describe('refSentencesFromCards', () => {
  it('keeps words heard before the first sentence range', () => {
    const cards = { words: [{ text: 'Viele', start: 0.1, end: 0.3 }, { text: 'Leute', start: 0.35, end: 0.6 }, { text: 'denken,', start: 0.65, end: 0.9 }, { text: 'Hallo', start: 2, end: 2.3 }], sentences: [{ start: 0.6, end: 1 }, { start: 2, end: 2.4 }] }
    const s = refSentencesFromCards(cards)
    expect(s[0].words.map((w) => w.w)).toEqual(['Viele', 'Leute', 'denken,'])
    expect(s[1].words[0].w).toBe('Hallo')
  })
})

describe('refSentencesFromCards lead words', () => {
  it('adds heard words before the first Studio word', () => {
    const cards = { words: [{ text: 'Euro', start: 1.14, end: 1.4 }], sentences: [{ start: 1.14, end: 1.5 }], heard: [{ text: 'Neunhundert', start: 0.3, end: 0.9 }, { text: 'Euro', start: 1.14, end: 1.4 }] }
    expect(refSentencesFromCards(cards)[0].words.map((w) => w.w)).toEqual(['Neunhundert', 'Euro'])
  })
})

describe('refPills placement', () => {
  const ins = [{ type: 'hfInsert', comp: 'umsatz', start: 5.8, end: 8.6, land: 1.2, vars: { amount: 900000 } }]
  it('moves the pill off the face (face high in frame -> pill low)', () => {
    const { pills } = refPills(ins, S, { landscape: true, dur: 26, faces: [{ t: 7, cx: 0.5, cy: 0.25, w: 0.12 }] })
    expect(pills[0].y).toBeGreaterThan(0.6)
  })
  it('no pill while he shows the account', () => {
    const shown = [sent('Ich habe heute 900.000 Euro auf dem Account.', 6.0)]
    expect(refPills(ins, shown, { landscape: true, dur: 26 }).pills.filter((p) => p.kind === 'count')).toHaveLength(0)
  })
})

describe('refPills on b-roll', () => {
  it('no counter pill when no face is seen around the amount', () => {
    const ins = [{ type: 'hfInsert', comp: 'umsatz', start: 5.8, end: 8.6, land: 1.2, vars: { amount: 731 } }]
    const { pills } = refPills(ins, S, { landscape: false, dur: 26, faces: [{ t: 2, cx: 0.5, cy: 0.3, w: 0.3 }, { t: 12, cx: 0.5, cy: 0.3, w: 0.3 }] })
    expect(pills.filter((p) => p.kind === 'count')).toHaveLength(0)
  })
})

describe('refPills on a short phone shot', () => {
  it('skips the pill when one sample under it has no face', () => {
    const ins = [{ type: 'hfInsert', comp: 'umsatz', start: 5.8, end: 8.6, land: 1.2, vars: { amount: 731 } }]
    const faces = [5.5, 6, 6.5, 7.5, 8, 8.5].map((t) => ({ t, cx: 0.5, cy: 0.3, w: 0.3 }))
    expect(refPills(ins, S, { landscape: false, dur: 26, faces }).pills.filter((p) => p.kind === 'count')).toHaveLength(0)
    const all = [5.5, 6, 6.5, 7, 7.5, 8, 8.5].map((t) => ({ t, cx: 0.5, cy: 0.3, w: 0.3 }))
    expect(refPills(ins, S, { landscape: false, dur: 26, faces: all }).pills.filter((p) => p.kind === 'count')).toHaveLength(1)
  })
})

describe('rules (Benya 2026-11-16: faster, a graphic in the first 3 s, always variation)', () => {
  it('a graphic starts within the first 3 s, always', () => {
    const op = refOpener(S, [], [], { dur: 26 })
    expect(op.start).toBeGreaterThanOrEqual(REF_RULES.firstGraphicFrom)
    expect(op.start).toBeLessThanOrEqual(REF_RULES.firstGraphicBy)
    expect(refOpener(S, [{ start: 2, end: 3.5 }], [], { dur: 26 })).toBeNull()
  })
  it('graphics are short and every one has another camera path than the one before', () => {
    const ins = [3, 8, 13, 18].map((t, i) => ({ type: 'hfInsert', comp: 'iconword', start: t, end: t + 3.2, land: 0.5, vars: { keyAt: 0.5, tone: 'light' } }))
    const p = refPace(ins, 7)
    expect(p.every((x) => x.end - x.start <= REF_RULES.maxGraphic + 1e-9)).toBe(true)
    for (let i = 1; i < p.length; i++) {
      expect(p[i].vars.cam).not.toBe(p[i - 1].vars.cam)
      expect(p[i].vars.tone).not.toBe(p[i - 1].vars.tone)
    }
  })
  it('every video differs from the last two in opening, palette and caption entrance', () => {
    const hist = []
    for (let k = 0; k < 8; k++) {
      const st = pickRefStyle(1000 + k * 13, hist)
      for (const h of hist.slice(-2).map((x) => x.split('/'))) {
        expect(st.open).not.toBe(h[0])
        expect(st.palette).not.toBe(h[1])
        expect(st.capAnim).not.toBe(h[2])
      }
      hist.push(st.key)
    }
  })
  it('never the same transition twice in a row', () => {
    const tr = refTransitionKinds([2, 6, 10, 14, 18, 22], pickRefStyle(3))
    for (let i = 1; i < tr.length; i++) expect(tr[i].kind).not.toBe(tr[i - 1].kind)
  })
  it('the speaker never stands longer than the camera gap without a camera event', () => {
    const long = Array.from({ length: 12 }, (_, k) => sent('und dann sage ich dir das hier noch einmal genau,', 0.2 + k * 3))
    const dur = 37
    const pu = refPunches({ sentences: long, dur, seed: 2 })
    const ev = [1.9, ...pu.flatMap((p) => [p.a, p.b]), dur].sort((a, b) => a - b)
    for (let i = 1; i < ev.length; i++) expect(ev[i] - ev[i - 1]).toBeLessThanOrEqual(REF_RULES.cameraGap)
    expect(new Set(pu.map((p) => p.kind)).size).toBe(5)
  })
})

describe('rule: never the same graphic twice in a row', () => {
  it('turns repeated icon scenes into flip / serif pair, at most two of a kind', () => {
    const icon = (w) => (/Umsatz|Kommentar|Link|Plan|Euro/.test(w) ? w.replace(/\W/g, '') : null)
    const ins = [0.2, 3.6, 6.0, 9.5, 14.0].map((t) => ({ type: 'hfInsert', comp: 'iconword', start: t, end: t + 2.4, vars: { key: 'x', keyAt: 0.5 } }))
    const v = refVary(ins, S, { iconOf: icon })
    for (let i = 1; i < v.length; i++) expect(v[i].comp).not.toBe(v[i - 1].comp)
    expect(v.filter((x) => x.comp === 'iconword').length).toBeLessThanOrEqual(3)
  })
})

describe('rule: graphic families take turns', () => {
  it('split screens and UI cards take turns with the flat scenes, never two of them in a row, sides and tones alternate', () => {
    const ins = [0.2, 3.6, 6.0, 9.5, 14.0, 18.0].map((t) => ({ type: 'hfInsert', comp: 'iconword', start: t, end: t + 2.2, vars: { key: 'x', keyAt: 0.5 } }))
    const v = refSplits(ins, S, 4)
    const sp = v.filter((x) => x.comp === 'splitword')
    expect(sp.length).toBeGreaterThanOrEqual(2)
    for (let i = 1; i < v.length; i++) expect(v[i].comp === 'splitword' && v[i - 1].comp === 'splitword').toBe(false)
    expect(sp[0].vars.side).not.toBe(sp[1].vars.side)
    expect(sp[0].vars.tone).not.toBe(sp[1].vars.tone)
    expect(sp.every((x) => x.vars.key && x.vars.keyAt > 0)).toBe(true)
  })
})

describe('rule: more graphics, denser in the intro', () => {
  it('fills long gaps with UI cards on strong words, never over shown proof', () => {
    const long = Array.from({ length: 10 }, (_, k) => sent('ich zeige dir heute Kunden Umsatz und Strategie jetzt', 0.2 + k * 3))
    const icon = (w) => (/Kunden|Umsatz/.test(w) ? 'users' : null)
    const shown = [[18, 21]]
    const f = refFill({ sentences: long, dur: 30, shown, iconOf: icon })
    const intro = f.filter((x) => x.start < 15)
    expect(intro.length).toBeGreaterThanOrEqual(2)
    expect(f.every((x) => x.comp === 'uicard' && x.end - x.start >= 1.4)).toBe(true)
    expect(f.some((x) => x.start < 21 && x.end > 18)).toBe(false)
    for (let i = 1; i < f.length; i++) expect(f[i].start).toBeGreaterThanOrEqual(f[i - 1].end)
  })
})

describe('chapters (same chapter scene every time he counts)', () => {
  it('finds counting words and makes one chapter scene per number', () => {
    const ss = [sent('Erstens musst du Kunden finden.', 1), sent('Zweitens rufst du sie an.', 5), sent('Schritt drei ist der Abschluss.', 9), sent('Das war zum ersten Mal so.', 13)]
    const c = refChapters(ss, { dur: 30 })
    expect(c.map((x) => x.vars.active)).toEqual([0, 1, 2])
    expect(c[0].vars.items.map((x) => x[0])).toEqual(['Kunden finden', 'rufst sie', 'Abschluss'])
    expect(c.every((x) => x.comp === 'chapters' && Math.abs(x.end - x.start - 1.8) < 1e-6)).toBe(true)
  })
  it('nothing when he only counts once', () => {
    expect(refChapters([sent('Erstens ist das gut.', 1)], { dur: 30 })).toEqual([])
  })
})

describe('intro block (graphics back to back until 7 s)', () => {
  it('chains graphics after the first one', () => {
    const first = { type: 'hfInsert', comp: 'splitword', start: 1.2, end: 3.0 }
    const b = refIntroBlock(S, [first], { dur: 26, iconOf: (w) => (/Einnahmen|gelogen|heute|Euro/.test(w) ? 'money' : null) })
    expect(b.length).toBeGreaterThanOrEqual(2)
    expect(b[0].start).toBe(3.0)
    for (let i = 1; i < b.length; i++) expect(b[i].start).toBe(b[i - 1].end)
    expect(b.at(-1).end).toBeGreaterThanOrEqual(REF_RULES.introBlockUntil - 0.8)
  })
})

describe('Joseph look (docs/video-style/joseph/SPEC.md)', () => {
  it('captions: one low line, one accent word in Playfair italic sky blue, wiped in', () => {
    const caps = josephCaptions(S, { landscape: true, dur: 26 })
    for (const c of caps) {
      const acc = c.words.filter((w) => w[2].wipe)
      expect(acc).toHaveLength(1)
      expect(acc[0][2].ink).toBe(JOSEPH.accent)
      expect(c.anim).toBe('jo')
      expect(c.lines.at(-1).base).toBeGreaterThan(0.85)
    }
  })
  it('reframing: never the same framing twice in a row, side layout at 1.32x, push inside each shot', () => {
    const fr = josephFrames({ sentences: S, sides: [{ start: 9.5, end: 12.5, vars: {} }], dur: 26, seed: 3 })
    for (let i = 1; i < fr.length; i++) if (!fr[i].emph && !fr[i - 1].emph && fr[i].z !== JOSEPH.side.s) expect(`${fr[i].z}/${fr[i].ax}`).not.toBe(`${fr[i - 1].z}/${fr[i - 1].ax}`)
    expect(fr.some((f) => f.z === JOSEPH.side.s && f.a >= 9.5)).toBe(true)
    expect(fr.filter((f) => f.z !== JOSEPH.side.s).every((f) => f.push > 0)).toBe(true)
  })
  it('sounds: a soft whoosh only into full-screen scenes, pops on tiles, riser + hit into the first graphic, 0.5 s apart', () => {
    const full = [{ start: 3, end: 5 }]
    const sx = josephSfx({ erik: 'E', nls: 'N', blurs: josephBlurs([...full, { start: 8, end: 11 }]), full, tiles: [9.2], first: full[0] })
    const names = sx.map((x) => x.file.split('/').pop())
    expect(names.filter((n) => n.startsWith('whoosh'))).toHaveLength(1)
    expect(names).toContain('ui_pop_blip.wav')
    expect(names).toContain('riser_build.wav')
    for (let i = 1; i < sx.length; i++) expect(sx[i].t - sx[i - 1].t).toBeGreaterThanOrEqual(0.5)
  })

})

describe('Joseph planner (his scene types, balance and pacing rules)', () => {
  const SS = [sent('Viele Leute denken nur weil ich ein bisschen jünger bin,', 0.1), sent('dass meine kompletten Einnahmen auf TikTok gelogen sind.', 3.6), sent('Ich habe heute 900.000 Euro Umsatz gemacht.', 7.0), sent('Als Anfänger bist du kein Profi, sondern lernst.', 10.5), sent('Der erste Fehler ist Kunden Zeit Geld zu verschwenden.', 14.5), sent('Das Video zeigt dir die komplette Strategie für dein Business.', 19), sent('Mehr brauchst du am Anfang wirklich nicht.', 24)]
  const icon = (w) => (/Kunden|Zeit|Geld|Video|Strategie|Business|Umsatz/.test(w) ? 'users' : null)
  const parse = (t) => { const m = t.match(/(\d[\d.]*)/); return m ? { value: Number(m[1].replace(/\./g, '')) } : null }
  const plan = josephPlan({ sentences: SS, dur: 28, iconOf: icon, parseAmount: parse })
  it('uses only his scenes', () => {
    expect(plan.every((x) => JOSEPH_FULL.has(x.comp) || JOSEPH_OVER.has(x.comp))).toBe(true)
    expect(plan.map((x) => x.comp)).toContain('jgraph')
  })
  it('never the same scene twice in a row, his face between two full-screen scenes, nothing overlaps', () => {
    for (let i = 1; i < plan.length; i++) {
      expect(plan[i].comp).not.toBe(plan[i - 1].comp)
      expect(plan[i].start).toBeGreaterThanOrEqual(plan[i - 1].end)
      if (JOSEPH_FULL.has(plan[i].comp) && JOSEPH_FULL.has(plan[i - 1].comp)) expect(plan[i].start - plan[i - 1].end).toBeGreaterThanOrEqual(1.5)
    }
  })
  it('a graphic within the first 3 s while he is on screen', () => {
    expect(plan[0].start).toBeLessThanOrEqual(3)
    expect(JOSEPH_OVER.has(plan[0].comp)).toBe(true)
  })
})

describe('smooth zoom track (keyframes + speed curves instead of jump cuts)', () => {
  const long = Array.from({ length: 10 }, (_, k) => sent('und dann sage ich dir das hier noch einmal genau,', 0.2 + k * 3))
  const tr = josephTrack({ sentences: long, full: [{ start: 9, end: 11 }], overs: [{ start: 15, end: 17 }], dur: 30, seed: 2 })
  it('covers the whole video without gaps or jumps', () => {
    expect(tr[0].a).toBe(0)
    for (let i = 1; i < tr.length; i++) {
      expect(tr[i].a).toBeCloseTo(tr[i - 1].b, 3)
      if (!(tr[i].a >= 11 - 1e-6 && tr[i].a <= 11.05)) expect(tr[i].z0).toBeCloseTo(tr[i - 1].z1, 3)
    }
    expect(tr.at(-1).b).toBeGreaterThanOrEqual(30)
  })
  it('zooms in and out with several speed curves, ramps into the UI, lands out after a full scene', () => {
    expect(new Set(tr.map((g) => g.ease)).size).toBeGreaterThanOrEqual(4)
    expect(tr.some((g) => g.z1 > g.z0 + 0.1)).toBe(true)
    expect(tr.some((g) => g.z1 < g.z0 - 0.1)).toBe(true)
    expect(tr.find((g) => Math.abs(g.a - 15) < 0.01)?.ease).toBe('expo.out')
    expect(tr.find((g) => Math.abs(g.a - 11) < 0.01)?.z1).toBe(1)
  })
})

describe('portrait captions under the chin (owner 2026-12-05)', async () => {
  const { captionBase, captionChunks, josephCaptions } = await import('./refedit.mjs')
  it('chunks of one to three words, at most 18 characters', () => {
    const g = 'Ihr habt mich mit den ganzen Fragen auseinandergenommen'.split(' ').map((w, i) => ({ w, s: i * 0.5 }))
    const c = captionChunks(g)
    expect(c.every((x) => x.length <= 3)).toBe(true)
    expect(c.every((x) => x.length === 1 || x.map((w) => w.w).join(' ').length <= 18)).toBe(true)
    expect(c.flat().length).toBe(g.length)
  })
  it('fast speech: chunks stay longer, at most four words', () => {
    const g = 'Ihr habt mich mit den ganzen Fragen auseinandergenommen'.split(' ').map((w, i) => ({ w, s: i * 0.2 }))
    const c = captionChunks(g)
    expect(c.every((x) => x.length <= 4)).toBe(true)
    expect(c.every((x) => x.length === 1 || x.map((w) => w.w).join(' ').length <= 24)).toBe(true)
    expect(c[0].length).toBe(4)
    expect(c.flat().length).toBe(g.length)
  })
  it('sits under the face, inside 0.5-0.72', () => {
    const faces = [{ t: 1, cx: 0.5, cy: 0.45, w: 0.28 }]
    const y = captionBase(1, { faces })
    expect(y).toBeGreaterThan(0.45 + 0.1)
    expect(y).toBeLessThanOrEqual(0.72)
    expect(captionBase(1, { faces: [{ t: 1, cx: 0.5, cy: 0.25, w: 0.2 }] })).toBe(0.5)
    expect(captionBase(1)).toBe(0.62)
  })
  it('portrait captions are one line each', () => {
    const S = [{ words: 'Ihr habt mich mit den ganzen Fragen auseinandergenommen, hab letzten Monat viel verdient.'.split(' ').map((w, i) => ({ w, s: i * 0.35, e: i * 0.35 + 0.3 })) }]
    const caps = josephCaptions(S, { landscape: false, dur: 10, faces: [{ t: 0, cx: 0.5, cy: 0.45, w: 0.28 }] })
    expect(caps.every((c) => c.lines.length === 1 && c.words.length <= 4)).toBe(true)
  })
})
