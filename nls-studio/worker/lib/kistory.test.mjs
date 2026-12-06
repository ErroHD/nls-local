import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  assignClips, buildAss, CAP_MAX_W, comboIds, cropFrac, envelopeHoles, facesInside, finalArgs, voiceArgs, fixKiWords, FPS, isKeyword, kiPool, kiRole, LEAD, loadKiClips,
  MAX_SEG, otherIns, pickVariant, planKi, spliceWords, wantsFace, wordGaps, alignScript, audioNumber, faceStandIns, kiWords, parseTexte, scriptFor, SPECIAL_STYLES, planCuts, remember, REVENUE_MIN, SAFE, segmentArgs, sentences, SQ, textWidth, toneMap, yearSpans,
} from './kistory.mjs'

// Audio 1 of Erik's list (Ralf Benz), as faster-whisper writes it: split numbers, "Skill." and all
const TEXT1 =
  'Er ist 18 Jahre alt. Und er gehört bereits zu den oberen 0 ,02 Prozent. Kein Erbe, kein Glück, kein Zufall. Der deutsche Jungunternehmer hat sich Marketing und Vertrieb selbst beigebracht, im eigenen Kinderzimmer. Heute bringt ihm sein Online-Business rund 80 .000 Euro im Monat. Er zeigt anderen, wie es geht und arbeitet mit Unternehmern zusammen. Wie er angefangen hat, steht in seiner Anleitung. Kommentiert Skill.'
// Audio 5 (Chris): a short question
const TEXT5 = 'Gleiches Alter, gleiche Schule, gleiche Chancen. Der Unterschied? Er hat mit 16 angefangen, sich High-Ticket -Sales beizubringen. Heute verdient er 80 .000 Euro im Monat. Schreibt Start in die Kommentare.'

/** Whisper-like word timings: ~0.32 s per word, a 0.35 s pause after a sentence. */
function voice(text, gap = 0.35) {
  const out = []
  let t = 0.12
  for (const w of text.split(/\s+/)) {
    const d = 0.18 + Math.min(0.4, w.length * 0.025)
    out.push({ w, s: Math.round(t * 100) / 100, e: Math.round((t + d) * 100) / 100 })
    t += d + 0.06 + (/[.?!]$/.test(w) ? gap : 0)
  }
  return { words: out, dur: Math.round((t + 0.4) * 100) / 100 }
}

const KI = loadKiClips()
/** The real catalogue as a pool, with made-up lengths (8 s, old clips 2.5 s, the revenue clip 6 s). */
function pool() {
  const items = Object.entries(KI)
    .filter(([id]) => !id.startsWith('_'))
    .map(([id, v]) => ({ id, name: v.name, file: `${id}.mov`, dur: v.role === 'old' ? 2.5 : v.role === 'revenue' ? 6.2 : 8, w: 1080, h: 1920, fps: 30 }))
  return kiPool(items, { ki: KI })
}

describe('word fixes (ANLEITUNG §2.2)', () => {
  const fixed = fixKiWords(voice(TEXT1).words).map((x) => x.w)
  it('joins split numbers and hyphen parts', () => {
    expect(fixed).toContain('0,02')
    expect(fixed).toContain('80.000')
    expect(fixKiWords([{ w: '18', s: 0, e: 0.2 }, { w: '-jährige', s: 0.2, e: 0.5 }])).toEqual([{ w: '18-jährige', s: 0, e: 0.5 }])
    const t5 = fixKiWords(voice(TEXT5).words).map((x) => x.w)
    expect(t5).toContain('High-Ticket-Sales')
  })
  it('Skill -> „SKILL“, Kommentiert -> Kommentiere, Schreibt -> Schreib, the CTA word quoted', () => {
    expect(fixed.slice(-2)).toEqual(['Kommentiere', '„SKILL“'])
    const t5 = fixKiWords(voice(TEXT5).words).map((x) => x.w)
    expect(t5).toContain('Schreib')
    expect(t5).toContain('„START“')
    expect(fixKiWords([{ w: 'Kommentiere', s: 0, e: 0.3 }, { w: 'Zusammenarbeit.', s: 0.3, e: 0.9 }]).map((x) => x.w)).toEqual(['Kommentiere', '„ZUSAMMENARBEIT“'])
  })
  it('keeps the timing of the joined word (start of the first, end of the last part)', () => {
    const w = fixKiWords([{ w: '80', s: 1, e: 1.2 }, { w: '.000', s: 1.2, e: 1.6 }])
    expect(w).toEqual([{ w: '80.000', s: 1, e: 1.6 }])
  })
  it('splits sentences on . ? ! and a closing quote', () => {
    const s = sentences(fixKiWords(voice(TEXT5).words))
    expect(s.find((x) => x.q).words.map((x) => x.w).join(' ')).toBe('Der Unterschied?')
  })
})

describe('cut times (§2.4, §3)', () => {
  const v1 = voice(TEXT1)
  const w1 = fixKiWords(v1.words)
  for (const technique of [[], ['slowfast', 'black'], ['minicuts', 'zoom'], ['freeze', 'slowmo'], ['openq', 'black']]) {
    for (const seed of [1, 7, 42]) {
      const cuts = planCuts({ words: technique.includes('freeze') || technique.includes('openq') ? fixKiWords(voice(TEXT5).words) : w1, dur: technique.includes('freeze') || technique.includes('openq') ? voice(TEXT5).dur : v1.dur, technique, seed })
      const dur = technique.includes('freeze') || technique.includes('openq') ? voice(TEXT5).dur : v1.dur
      it(`${technique.join('+') || 'plain'} #${seed}: covers the voice frame-exact`, () => {
        expect(cuts[0].t0).toBe(0)
        expect(cuts.reduce((n, s) => n + s.frames, 0)).toBe(Math.round(dur * FPS))
        for (let i = 1; i < cuts.length; i++) expect(cuts[i].t0).toBeCloseTo(cuts[i - 1].t1, 9)
        for (const s of cuts) expect(Math.abs(s.t0 * FPS - Math.round(s.t0 * FPS))).toBeLessThan(1e-6)
      })
      it(`${technique.join('+') || 'plain'} #${seed}: a cut every ~1.2-3 s, only the fixed places differ`, () => {
        for (const s of cuts.filter((x) => x.kind === 'cut' && !x.mini)) {
          expect(s.t1 - s.t0).toBeLessThanOrEqual(MAX_SEG + 1.05)
          if (s !== cuts.at(-1)) expect(s.t1 - s.t0).toBeGreaterThanOrEqual(0.5)
        }
        for (const s of cuts.filter((x) => x.mini)) expect(s.t1 - s.t0).toBeLessThanOrEqual(1.25)
      })
    }
  }
  it('cuts sit shortly before a word start', () => {
    const cuts = planCuts({ words: w1, dur: v1.dur, technique: [], seed: 3 })
    const starts = w1.map((w) => w.s - LEAD)
    const onWord = cuts.slice(1).filter((s) => starts.some((t) => Math.abs(t - s.t0) <= 1 / FPS))
    expect(onWord.length / (cuts.length - 1)).toBeGreaterThan(0.8)
  })
  it('the big number gets the revenue clip for at least 3.4 s, cut on the number', () => {
    const cuts = planCuts({ words: w1, dur: v1.dur, technique: [], seed: 5 })
    const rev = cuts.find((s) => s.kind === 'revenue')
    const num = w1.find((w) => w.w === '80.000')
    expect(rev.t1 - rev.t0).toBeGreaterThanOrEqual(REVENUE_MIN - 1 / FPS)
    expect(Math.abs(rev.t0 - (num.s - LEAD))).toBeLessThanOrEqual(1 / FPS)
  })
  it('black: 0.2 s black right before the number', () => {
    const cuts = planCuts({ words: w1, dur: v1.dur, technique: ['black'], seed: 5 })
    const i = cuts.findIndex((s) => s.kind === 'revenue')
    expect(cuts[i - 1].kind).toBe('black')
    expect(cuts[i - 1].frames).toBe(12)
  })
  it('the past: 2-3 old cuts with "2024", one starting exactly on "Kinderzimmer"', () => {
    const cuts = planCuts({ words: w1, dur: v1.dur, technique: [], seed: 5 })
    const past = cuts.filter((s) => s.label === '2024')
    expect(past.length).toBeGreaterThanOrEqual(2)
    expect(past.length).toBeLessThanOrEqual(3)
    const kid = cuts.find((s) => s.kind === 'kid')
    expect(Math.abs(kid.t0 - (w1.find((w) => /^Kinderzimmer/.test(w.w)).s - LEAD))).toBeLessThanOrEqual(1 / FPS)
    expect(yearSpans(cuts)).toHaveLength(1)
  })
  it('freeze on the short question, openq a long calm clip there', () => {
    const v5 = voice(TEXT5)
    const w5 = fixKiWords(v5.words)
    const q = w5.find((w) => w.w === 'Unterschied?')
    const fr = planCuts({ words: w5, dur: v5.dur, technique: ['freeze'], seed: 2 }).find((s) => s.kind === 'freeze')
    expect(fr.t0).toBeLessThanOrEqual(q.s)
    expect(fr.t1).toBeGreaterThan(q.s)
    expect(fr.zoom).toBeGreaterThan(0.05)
    const calm = planCuts({ words: w5, dur: v5.dur, technique: ['openq'], seed: 2 }).find((s) => s.kind === 'calm')
    expect(calm.t1 - calm.t0).toBeGreaterThanOrEqual(1)
  })
  it('slow -> fast: the first cuts are longer than the last ones', () => {
    const cuts = planCuts({ words: w1, dur: v1.dur, technique: ['slowfast'], seed: 9 }).filter((s) => s.kind === 'cut')
    const avg = (l) => l.reduce((a, s) => a + s.t1 - s.t0, 0) / l.length
    expect(avg(cuts.slice(0, 2))).toBeGreaterThan(avg(cuts.slice(-3)))
  })
  it('minicuts: 3-4 very short cuts in a row', () => {
    const cuts = planCuts({ words: w1, dur: v1.dur, technique: ['minicuts'], seed: 4 })
    const n = cuts.filter((s) => s.mini).length
    expect(n).toBeGreaterThanOrEqual(3)
    expect(n).toBeLessThanOrEqual(4)
  })
})

describe('clip choice (§1)', () => {
  const v1 = voice(TEXT1)
  const w1 = fixKiWords(v1.words)
  const P = pool()
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const tech = [['slowfast', 'black'], ['freeze', 'zoom'], ['minicuts'], ['slowmo', 'openq'], ['zoom'], []][seed - 1]
    const plan = assignClips(planCuts({ words: w1, dur: v1.dur, technique: tech, seed }), P, { seed })
    const clips = plan.filter((s) => s.clip)
    it(`#${seed}: no clip twice, no two of one group in a row`, () => {
      expect(new Set(clips.map((s) => s.clip.id)).size).toBe(clips.length)
      expect(new Set(clips.map((s) => (/^Alte/.test(s.clip.name) ? s.clip.id : s.clip.name))).size).toBe(clips.length)
      for (let i = 1; i < plan.length; i++) if (plan[i].clip && plan[i - 1].clip) expect(plan[i].clip.group).not.toBe(plan[i - 1].clip.group)
    })
    it(`#${seed}: the first clip shows him, filmed by someone else`, () => {
      expect(['him', 'old']).toContain(plan[0].clip.role)
      expect(KI[plan[0].clip.id].block).toBeUndefined()
    })
    it(`#${seed}: old clips only on the past, the revenue clip on the number from ~0.9 s`, () => {
      for (const s of plan) if (s.clip?.role === 'old') expect(s.label).toBe('2024')
      const rev = plan.find((s) => s.kind === 'revenue')
      expect(rev.clip.role).toBe('revenue')
      expect(rev.in).toBeGreaterThanOrEqual(0.9)
      expect(rev.in).toBeLessThanOrEqual(1.0)
      expect(plan.find((s) => s.kind === 'kid').clip.kid).toBe(true)
    })
    it(`#${seed}: every clip is long enough, never blocked, never party`, () => {
      for (const s of clips) {
        expect(s.in + (s.t1 - s.t0) * s.speed).toBeLessThanOrEqual(s.clip.dur * (s.clip.range?.[1] ?? 1) + 1e-6)
        expect(KI[s.clip.id].block).toBeUndefined()
        expect(s.clip.role).not.toBe(undefined)
      }
    })
    it(`#${seed}: his face is often in the picture`, () => {
      const him = clips.filter((s) => ['him', 'old', 'revenue'].includes(s.clip.role)).length
      expect(him / clips.length).toBeGreaterThanOrEqual(0.6)
    })
  }
  it('collaboration -> him at a table with someone, learning -> laptop', () => {
    let collab = 0
    let laptop = 0
    for (let seed = 1; seed <= 12; seed++) {
      const plan = assignClips(planCuts({ words: w1, dur: v1.dur, technique: [], seed }), P, { seed })
      for (const s of plan) {
        if (s.topic === 'collab' && (s.clip.with || s.clip.table)) collab++
        if (s.topic === 'laptop' && s.clip.laptop) laptop++
      }
    }
    expect(collab).toBeGreaterThanOrEqual(8)
    expect(laptop).toBeGreaterThanOrEqual(8)
  })
  it('slow motion takes a strong shot at half speed', () => {
    const plan = assignClips(planCuts({ words: w1, dur: v1.dur, technique: ['slowmo'], seed: 8 }), P, { seed: 8 })
    const s = plan.find((x) => x.kind === 'slow')
    expect(s.speed).toBe(0.5)
    expect(s.clip.strong || s.clip.calm).toBe(true)
  })
  it('blocked clips (selfies, The World Is Yours, song text) and party never enter the pool', () => {
    for (const [id, v] of Object.entries(KI)) if (v.block) expect(kiRole(id, v.name, { ki: KI })).toBeNull()
    const blocked = Object.keys(KI).filter((id) => KI[id].block)
    for (const c of P) expect(blocked).not.toContain(c.id)
    expect(KI['1TBDFJ1ACs0mUNemzoogpiGl5NvDhH655'].block).toMatch(/Champagner|Party/) // IMG_4622, Erik's #66
    expect(kiRole('x', 'y', { ki: {}, scene: { tags: ['club', 'nacht'] } })).toBeNull()
    expect(kiRole('x', 'y', { ki: {}, scene: { tags: ['vergangenheit'], pastOnly: true } }).role).toBe('old')
  })
})

describe('crop keeps faces whole (§1)', () => {
  const src = { w: 1080, h: 1920 }
  const sq = { w: 1080, h: 1080 }
  it('a face high in a portrait clip pulls the 1:1 window up and stays inside', () => {
    const faces = [{ x: 0.4, y: 0.08, w: 0.2, h: 0.1 }]
    const c = cropFrac(faces, src, sq)
    expect(c.y).toBeLessThan(0.2)
    expect(facesInside(faces, src, sq, c)).toBe(true)
  })
  it('a face low in the picture (the revenue clip) pulls it down', () => {
    const faces = [{ x: 0.42, y: 0.78, w: 0.16, h: 0.1 }]
    const c = cropFrac(faces, src, sq)
    expect(c.y).toBeGreaterThan(0.7)
    expect(facesInside(faces, src, sq, c)).toBe(true)
  })
  it('two people: both inside', () => {
    const faces = [{ x: 0.2, y: 0.3, w: 0.15, h: 0.08 }, { x: 0.6, y: 0.55, w: 0.14, h: 0.08 }]
    const c = cropFrac(faces, src, sq)
    expect(facesInside(faces, src, sq, c)).toBe(true)
  })
  it('no face: the fallback; full 9:16 from a 9:16 clip has nothing to crop', () => {
    expect(cropFrac([], src, sq, 0.4).y).toBe(0.4)
    expect(cropFrac([{ x: 0.1, y: 0.1, w: 0.1, h: 0.1 }], src, { w: 1080, h: 1920 }).y).toBe(0.5)
  })
})

describe('captions (§4) and safe zone', () => {
  const v1 = voice(TEXT1)
  const w1 = fixKiWords(v1.words)
  const plan = planCuts({ words: w1, dur: v1.dur, technique: [], seed: 5 })
  for (const capStyle of ['poppins', 'barlow', 'anton', 'special-barlow', 'special-anton']) {
    for (const layout of ['sq', 'full']) {
      const ass = buildAss({ words: [...w1, { w: 'Online-Business-Bereich-Hochpreisverkauf', s: v1.dur - 0.3, e: v1.dur - 0.2 }], dur: v1.dur + 0.1, capStyle, layout, years: yearSpans(plan) })
      it(`${capStyle} ${layout}: one word at a time, inside the safe zone`, () => {
        expect(ass.text).toContain('PlayResX: 1080')
        expect(ass.text).toContain('PlayResY: 1920')
        for (const e of ass.events) {
          expect(e.text.split(' ')).toHaveLength(1)
          // centred on x 540: the widest moment of the pop must end left of x 900
          expect((textWidth(e.text, capStyle, e.box) * e.scale) / 100).toBeLessThanOrEqual(CAP_MAX_W + 1)
        }
        expect(ass.y).toBeGreaterThan(SAFE.top + 100)
        expect(ass.y + 70).toBeLessThan(SAFE.bottom)
        expect(ass.yearY).toBeGreaterThanOrEqual(SAFE.top)
        if (layout === 'sq') expect(ass.yearY).toBeGreaterThan(SQ.top)
        expect(ass.text).not.toMatch(/ERIK|BX/) // §5.6: no name bar
        expect(ass.text).toContain('}2024')
      })
    }
  }
  it('keywords yellow in standard, boxed in special; standard pops 92 -> 100, special 140 -> 100', () => {
    const std = buildAss({ words: w1, dur: v1.dur, capStyle: 'barlow', layout: 'sq' })
    expect(std.text).toMatch(/\{\\c&H0033D6FF\}80\.000/)
    expect(std.text).toMatch(/\\fscx92\\fscy92\\t\(0,90,\\fscx100\\fscy100\)/)
    expect(std.text).toContain('„SKILL“')
    const sp = buildAss({ words: w1, dur: v1.dur, capStyle: 'special-barlow', layout: 'full' })
    expect(sp.text).toMatch(/,K,,0,0,0,,\{\\pos\(540,1250\)\\fscx140\\fscy140\\t\(0,120,\\fscx100\\fscy100\)\}80\.000/)
    expect(sp.text).toMatch(/Style: K,Barlow Condensed,66/)
  })
  it('barlow and special are capitals, poppins keeps the case', () => {
    expect(buildAss({ words: w1, dur: v1.dur, capStyle: 'barlow', layout: 'sq' }).text).toContain('JUNGUNTERNEHMER')
    expect(buildAss({ words: w1, dur: v1.dur, capStyle: 'poppins', layout: 'sq' }).text).toContain('Jungunternehmer')
  })
  it('a word after a sentence end stays at most 0.8 s, the last word until the end', () => {
    const ass = buildAss({ words: [{ w: 'Alt.', s: 1, e: 1.3 }, { w: 'Neu', s: 4, e: 4.3 }], dur: 6, capStyle: 'anton', layout: 'full' })
    expect(ass.events[0].e).toBeCloseTo(1.8, 5)
    expect(ass.events[1].e).toBeCloseTo(5.95, 5)
  })
  it('knows the keywords', () => {
    for (const k of ['18', '80.000', '0,02', '4.000', 'High-Ticket-Sales', 'Kinderzimmer.', '„SKILL“', '18-jährige']) expect(isKeyword(k), k).toBe(true)
    for (const k of ['Er', 'Monat', 'Kommentiere']) expect(isKeyword(k)).toBe(false)
  })
})

describe('variety between videos (§1 Abwechslung)', () => {
  function run(n, seed) {
    process.env.KI_CAPS = 'kits' // the rotation of the old looks (documentary captions are the default since 2026-12-02)
    try {
      return runKits(n, seed)
    } finally {
      delete process.env.KI_CAPS
    }
  }
  function runKits(n, seed) {
    let h = {}
    const out = []
    let x = seed
    const rand = () => ((x = (x * 1103515245 + 12345) % 2147483648) / 2147483648)
    for (let i = 0; i < n; i++) {
      const v = pickVariant(h, rand)
      out.push(v)
      h = remember(h, v, `a${i % 3}`, [])
    }
    return out
  }
  for (const seed of [1, 99, 12345]) {
    const vs = run(24, seed)
    // owner 2026-12-03: two square windows, then one full 9:16 ("jedes dritte Video nur in 9:16")
    it(`#${seed}: every third video full 9:16, the others the square window`, () => {
      expect(vs.map((v) => v.layout).join(' ')).toBe(Array.from({ length: 24 }, (_, i) => (i % 3 === 2 ? 'full' : 'sq')).join(' '))
    })
    it(`#${seed}: special captions every 3rd-4th video, standard styles rotate`, () => {
      const sp = vs.map((v, i) => (v.special ? i : -1)).filter((i) => i >= 0)
      expect(sp.length).toBeGreaterThanOrEqual(5)
      for (let i = 1; i < sp.length; i++) expect(sp[i] - sp[i - 1]).toBeGreaterThanOrEqual(3)
      for (let i = 1; i < sp.length; i++) expect(sp[i] - sp[i - 1]).toBeLessThanOrEqual(4)
      const std = vs.filter((v) => !v.special).map((v) => v.capStyle)
      for (let i = 1; i < vs.length; i++) if (!vs[i].special && !vs[i - 1].special) expect(vs[i].capStyle).not.toBe(vs[i - 1].capStyle)
      expect(new Set(std).size).toBe(3)
    })
    it(`#${seed}: two tension techniques, not the last video's`, () => {
      for (let i = 0; i < vs.length; i++) {
        expect(vs[i].technique).toHaveLength(2)
        // with four serious techniques (2026-12-02) one may come back when the fresh ones do not go together
        if (i) expect(vs[i].technique.filter((t) => vs[i - 1].technique.includes(t)).length).toBeLessThanOrEqual(1)
        expect(vs[i].technique.some((t) => t === 'slowfast' || t === 'slowmo')).toBe(false)
        expect(vs[i].technique.filter((t) => t === 'freeze' || t === 'openq').length).toBeLessThanOrEqual(1)
      }
    })
  }
  it('no big number: no black before it; no question: no freeze', () => {
    for (let i = 0; i < 30; i++) {
      const v = pickVariant({}, Math.random, { money: false, question: false })
      expect(v.technique).not.toContain('black')
      expect(v.technique).not.toContain('freeze')
      expect(v.technique).not.toContain('openq')
    }
  })
  it('the combo carries audio, layout, caption style and every clip', () => {
    const ids = comboIds('kiaudio:KI-Audio 1.mp3', { layout: 'sq', capStyle: 'anton' }, [{ clip: { id: 'a' } }, { clip: null }, { clip: { id: 'b' } }])
    expect(ids).toEqual(['kiaudio:KI-Audio 1.mp3', 'ki-layout:sq', 'ki-cap:anton', 'a', 'b'])
  })
})

describe('ffmpeg (seg.sh / render.sh)', () => {
  const clip = { id: 'c', file: 'C:/x/c.mov', tr: 'arib-std-b67' }
  it('HLG clips are tone-mapped, SDR clips not', () => {
    expect(toneMap('arib-std-b67')).toContain('tonemap=clip')
    expect(toneMap('arib-std-b67')).toContain('npl=203')
    expect(toneMap('arib-std-b67')).not.toMatch(/mobius|hable|reinhard/)
    expect(toneMap('bt709')).toBe('')
  })
  it('a cut: frame-exact, 60 fps, no audio, the face crop, held last frame', () => {
    const [args] = segmentArgs({ kind: 'cut', frames: 117, in: 1.5, speed: 1, zoom: 0, clip, crop: { x: 0.5, y: 0.31 } }, 'seg.mp4', { layout: 'sq' })
    const vf = args[args.indexOf('-vf') + 1]
    expect(args).toContain('-an')
    expect(args[args.indexOf('-frames:v') + 1]).toBe('117')
    expect(vf).toContain('crop=1080:1080:(iw-1080)*0.5:(ih-1080)*0.31')
    expect(vf).toContain('fps=60')
    expect(vf).toContain('tpad=stop_mode=clone')
    expect(vf.indexOf('scale=1080')).toBeLessThan(vf.indexOf('zscale'))
  })
  it('slow motion, zoom, freeze, black', () => {
    expect(segmentArgs({ kind: 'slow', frames: 90, in: 0, speed: 0.5, zoom: 0, clip }, 's.mp4', { layout: 'full' })[0].join(' ')).toContain('setpts=PTS/0.5')
    expect(segmentArgs({ kind: 'revenue', frames: 210, in: 0.9, speed: 1, zoom: 0.07, clip }, 's.mp4', { layout: 'full' })[0].join(' ')).toContain('1+0.07*n/210')
    const fr = segmentArgs({ kind: 'freeze', frames: 120, in: 2, speed: 1, zoom: 0.065, clip }, 'f.mp4', { layout: 'sq' })
    expect(fr).toHaveLength(2)
    expect(fr[1]).toContain('-loop')
    const bl = segmentArgs({ kind: 'black', frames: 12, clip: null }, 'b.mp4', { layout: 'sq' })[0]
    expect(bl.join(' ')).toContain('color=black:s=1080x1080:r=60')
  })
  it('final: 1:1 padded at y 360, only the mastered voice, cut to the voice length', () => {
    const a = finalArgs({ cat: 'cat.mp4', audio: 'voice.wav', ass: 'sub.ass', fontsDir: 'fonts', layout: 'sq', dur: 21.37, out: 'o.mp4', encode: ['-c:v', 'libx264'] })
    const fc = a[a.indexOf('-filter_complex') + 1]
    expect(fc).toContain('pad=1080:1920:0:360:black')
    expect(fc).toContain('ass=sub.ass:fontsdir=fonts')
    expect(fc).not.toContain('loudnorm') // never inside the video graph (holes in the sound, 2026-11-22)
    expect(a[a.indexOf('-t') + 1]).toBe('21.370')
    expect(a.filter((x) => x === '-map')).toHaveLength(2) // the clips' own sound is never mapped
    expect(a[a.lastIndexOf('-map') + 1]).toBe('1:a:0')
    expect(finalArgs({ cat: 'c', audio: 'v', ass: 's', fontsDir: 'f', layout: 'full', dur: 10, out: 'o', encode: [] }).join(' ')).not.toContain('pad=1080')
  })
  it('the voice is mastered alone to a gapless WAV: -14 LUFS / TP -1.5, new timestamps after loudnorm', () => {
    const a = voiceArgs({ voice: 'KI-Audio 1.mp3', dur: 24.999, out: 'voice.wav' })
    const af = a[a.indexOf('-af') + 1]
    expect(af).toContain('loudnorm=I=-14:TP=-1.5')
    expect(af.indexOf('asetpts=N/SR/TB')).toBeGreaterThan(af.indexOf('loudnorm'))
    expect(a).toContain('pcm_s16le')
    expect(a[a.indexOf('-t') + 1]).toBe('24.999')
  })
  it('finds holes in the sound: where the voice speaks and the output is 20 dB quieter', () => {
    const src = [-60, -23, -22, -24, -25, -50, -23]
    const out = [-70, -20, -91, -21, -60, -90, -26]
    expect(envelopeHoles(src, out)).toEqual([{ t: 0.2, src: -22, out: -91 }, { t: 0.4, src: -25, out: -60 }])
    expect(envelopeHoles(src, src)).toEqual([])
    expect(envelopeHoles([-23, -23], [-23])).toHaveLength(1) // output shorter than the voice
  })
})

describe('faces decide the in-point', () => {
  const clip = { id: 'c', dur: 10, role: 'him', face: true }
  it('other in-points spread over the usable range, away from the planned one', () => {
    const ins = otherIns({ kind: 'cut', t0: 0, t1: 2, in: 3, clip })
    expect(ins.length).toBeGreaterThanOrEqual(3)
    for (const t of ins) {
      expect(Math.abs(t - 3)).toBeGreaterThanOrEqual(0.3)
      expect(t + 2).toBeLessThanOrEqual(10 - 0.05 + 1e-9)
      expect(t).toBeGreaterThanOrEqual(0)
    }
    expect(otherIns({ kind: 'cut', t0: 0, t1: 2, in: 0, clip: { ...clip, dur: 2.02 } })).toEqual([])
    expect(Math.min(...otherIns({ kind: 'cut', t0: 0, t1: 1, in: 5, clip: { ...clip, range: [0.45, 1] } }))).toBeCloseTo(4.5, 5)
  })
  it('the first cut, a frozen frame and face clips must show a face; revenue not', () => {
    expect(wantsFace({ kind: 'cut', clip: { role: 'scene' } }, 0)).toBe(true)
    expect(wantsFace({ kind: 'cut', clip: { role: 'him' } }, 3)).toBe(false)
    expect(wantsFace({ kind: 'cut', clip }, 3)).toBe(true)
    expect(wantsFace({ kind: 'revenue', clip: { role: 'revenue', face: true } }, 3)).toBe(false)
    expect(wantsFace({ kind: 'black', clip: null }, 0)).toBe(false)
    expect(wantsFace({ kind: 'freeze', clip: { role: 'him' } }, 4)).toBe(true)
  })
})

describe('planKi', () => {
  const v = voice(TEXT1)
  const w = fixKiWords(v.words)
  it('forced parts of the look win, the rest comes from the history', () => {
    const { variant, plan } = planKi({ words: w, dur: v.dur, pool: pool(), seed: 3, force: { layout: 'full', capStyle: 'special-anton' } })
    expect(variant.layout).toBe('full')
    expect(variant.special).toBe(true)
    expect(plan.reduce((n, s) => n + s.frames, 0)).toBe(Math.round(v.dur * FPS))
  })
  it('another attempt gives another combination', () => {
    const a = planKi({ words: w, dur: v.dur, pool: pool(), seed: 3 })
    const b = planKi({ words: w, dur: v.dur, pool: pool(), seed: 3, attempt: 1 })
    expect(comboIds('x', a.variant, a.plan).join()).not.toBe(comboIds('x', b.variant, b.plan).join())
  })
  it('full 9:16 uses portrait clips only', () => {
    const P = pool().map((c, i) => (i % 2 ? { ...c, w: 1920, h: 1080 } : c))
    const { plan } = planKi({ words: w, dur: v.dur, pool: P, seed: 5, force: { layout: 'full' } })
    for (const s of plan) if (s.clip) expect(s.clip.h).toBeGreaterThan(s.clip.w)
  })
})

describe('words the model skipped', () => {
  const w = [{ w: 'Safe.', s: 28.5, e: 28.69 }, { w: 'Crypto,', s: 32.81, e: 33.2 }, { w: 'Erden.', s: 34.2, e: 34.55 }]
  it('finds gaps inside and at the end, not short pauses', () => {
    expect(wordGaps(w, 37.5)).toEqual([[0, 28.5], [28.69, 32.81], [34.55, 37.5]])
    expect(wordGaps([{ w: 'a', s: 0.2, e: 0.5 }, { w: 'b', s: 1.4, e: 1.8 }], 2.5)).toEqual([])
  })
  it('puts re-transcribed words into the gap at their real time, sorted', () => {
    const out = spliceWords(w, [{ w: 'Du', s: 0.2, e: 0.4 }, { w: 'früher', s: 1.5, e: 1.8 }, { w: 'Crypto,', s: 4.3, e: 4.6 }], 28.6, 28.69, 32.81)
    expect(out.map((x) => x.w)).toEqual(['Safe.', 'Du', 'früher', 'Crypto,', 'Erden.'])
    expect(out[2].s).toBeCloseTo(30.1, 5)
  })
  it('a word heard again by the slice is not shown twice', () => {
    const head = [{ w: '1470€', s: 2.61, e: 3.03 }, { w: 'So', s: 3.03, e: 3.55 }]
    const out = spliceWords(head, [{ w: '1470', s: 0.28, e: 2.34 }, { w: 'Euro', s: 2.34, e: 2.58 }], 0.15, 0, 2.61)
    expect(out.map((x) => x.w)).toEqual(['1470', 'Euro', 'So'])
  })
})

describe("Erik's material (ki-story/material, NACHTRAG 22.11.)", () => {
  const texte = parseTexte(readFileSync(new URL('../../../ki-story/material/texte.md', import.meta.url), 'utf8'))
  it('reads all sixteen texts, without his notes, with his [corrections]', () => {
    expect(Object.keys(texte).map(Number).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16])
    expect(texte[15]).toContain('Rich-Kid-Leben')
    expect(texte[5]).toContain('Online-Wissensbereich unterwegs und')
    expect(texte[5]).not.toMatch(/Untertitel|\(/)
    expect(texte[8]).toContain('den er lernte.')
    expect(texte[10]).toContain('Self-Made-Millionäre')
    expect(texte[10]).not.toMatch(/kein CTA/)
    expect(audioNumber('kiaudio:KI-Audio 10.mp3')).toBe(10)
    expect(scriptFor('C:/x/KI-Audio 7.mp3')).toMatch(/^Die meisten Menschen/)
    expect(scriptFor('C:/x/Audio 4.m4a')).toBeNull()
  })
  it('Whisper mishearings: Staat -> START, lente -> lernte, Self-Make -> Self-Made, Kommentiert -> Kommentiere', () => {
    const t = (s) => s.split(' ').map((w, i) => ({ w, s: i * 0.4, e: i * 0.4 + 0.3 }))
    expect(fixKiWords(t('kommentiere für die Staat.')).at(-1).w).toBe('„START“')
    expect(fixKiWords(t('ein Skill, den er lente.')).map((x) => x.w)).toEqual(['ein', 'Skill,', 'den', 'er', 'lernte.'])
    expect(fixKiWords(t('jüngsten Self-Make-Millionäre')).at(-1).w).toBe('Self-Made-Millionäre')
    expect(fixKiWords(t('Kommentiert „Skill“ und er')).map((x) => x.w)).toEqual(['Kommentiere', '„SKILL“', 'und', 'er'])
    expect(fixKiWords(t('Ein Staat ist groß.')).map((x) => x.w)[1]).toBe('Staat')
  })
  it('the known text corrects what Whisper heard and keeps its timing', () => {
    const heard = 'Nicht das Alter, er ist 18, sondern ein Skill den er lente. Wie er das geschafft hat hat er in einer Anleitung aufgenommen. Kommentiert Staat und er schickt sie dir zu.'
    const words = heard.split(' ').map((w, i) => ({ w, s: i * 0.4, e: i * 0.4 + 0.3 }))
    const { words: out, matched } = kiWords(words, texte[8])
    expect(matched).toBeGreaterThan(0.4)
    const txt = out.map((x) => x.w).join(' ')
    expect(txt).toContain('ein Skill, den er lernte.')
    expect(txt).toContain('Kommentiere „START“ und er')
    const lernte = out.find((x) => x.w === 'lernte.')
    expect(lernte.s).toBeCloseTo(words.findIndex((x) => x.w === 'lente.') * 0.4, 5)
  })
  it('a written word Whisper missed gets a time between its neighbours, a wrong text is left alone', () => {
    const words = 'Er zeigt wie es geht.'.split(' ').map((w, i) => ({ w, s: i * 0.5, e: i * 0.5 + 0.2 }))
    const { words: out } = alignScript(words, 'Er zeigt anderen, wie es geht.')
    expect(out.map((x) => x.w)).toEqual(['Er', 'zeigt', 'anderen,', 'wie', 'es', 'geht.'])
    expect(out[2].s).toBeGreaterThanOrEqual(out[1].e - 1e-9)
    expect(out[2].e).toBeLessThanOrEqual(out[3].s + 1e-9)
    const other = alignScript(words, texte[1])
    expect(other.words).toBe(words)
  })
  it('"ca." is no sentence end and keeps its dot', () => {
    const w = [{ w: 'ca.', s: 1, e: 1.2 }, { w: '80.000', s: 1.3, e: 2 }, { w: 'Euro.', s: 2, e: 2.4 }]
    expect(sentences(w)).toHaveLength(1)
    const ass = buildAss({ words: w, dur: 3, capStyle: 'poppins', layout: 'sq' })
    expect(ass.events[0].text).toBe('ca.')
    expect(ass.events[0].e).toBeCloseTo(1.3, 5)
  })
  it('special Anton is 66 (Audio 10, 22.11.)', () => {
    expect(SPECIAL_STYLES.anton.join('\n')).toMatch(/Style: S,Anton,66,[\s\S]*Style: K,Anton,66,/)
  })
  it("his numbered clips map onto our pool", () => {
    const by = (n) => Object.entries(KI).filter(([, v]) => v.erik === n).map(([, v]) => v)
    expect(by(1)[0].role).toBe('revenue')
    expect(by(13)[0].kid).toBe(true)
    expect(by(14)[0].class).toBe(true)
    for (const n of [12, 14, 20]) expect(by(n)[0].role).toBe('old')
    expect(by(69)[0].table).toBe(true)
    expect(by(81)[0]).toMatchObject({ table: true, allow: true })
    expect(by(81)[0].block).toBeUndefined()
    for (const n of [53, 61]) expect(by(n)[0].laptop).toBe(true)
    for (const n of [17, 18, 47, 72, 93, 104]) expect(by(n)[0].block, `#${n}`).toBeTruthy()
    for (const n of [19, 58, 62, 64, 70, 83, 88, 108, 110]) expect(by(n).every((v) => v.rare), `#${n}`).toBe(true)
    for (const n of [4, 51, 71, 73, 74, 78, 94]) expect(by(n)[0].revenueAlt, `#${n}`).toBe(true)
  })
  it('a clip Erik named for KI stays in the pool although storytelling excludes it', () => {
    const id = Object.keys(KI).find((k) => KI[k].erik === 81)
    const p = kiPool([{ id, name: 'IMG_6103.mov', file: 'x', dur: 8, w: 1080, h: 1920 }], { ki: KI, exclude: { [id]: { grund: 'feiern' } } })
    expect(p).toHaveLength(1)
    const other = Object.keys(KI).find((k) => KI[k].role === 'him' && !KI[k].allow)
    expect(kiPool([{ id: other, name: 'y', file: 'x', dur: 8, w: 1080, h: 1920 }], { ki: KI, exclude: { [other]: {} } })).toHaveLength(0)
  })
  it('rare clips never open or close a video; the classroom comes right before the headset clip', () => {
    const v = voice(TEXT1)
    const w = fixKiWords(v.words)
    let cls = 0
    for (let seed = 1; seed <= 10; seed++) {
      const plan = assignClips(planCuts({ words: w, dur: v.dur, technique: [], seed }), pool(), { seed })
      expect(plan[0].clip.rare).toBeFalsy()
      expect(plan.at(-1).clip?.rare).toBeFalsy()
      const k = plan.findIndex((s) => s.kind === 'kid')
      if (plan[k - 1]?.clip?.class) cls++
    }
    // 7 of 10 since the opener became a checked face clip (2026-12-03), which moves the draws after it
    expect(cls).toBeGreaterThanOrEqual(7)
  })
  it('without #1 the number takes one of his other revenue clips', () => {
    const v = voice(TEXT1)
    const w = fixKiWords(v.words)
    const plan = assignClips(planCuts({ words: w, dur: v.dur, technique: [], seed: 2 }), pool().filter((c) => c.role !== 'revenue'), { seed: 2 })
    expect(plan.find((s) => s.kind === 'revenue').clip.revenueAlt).toBe(true)
  })
  it('stand-ins for a faceless cut: unused clips of him with a face, other groups than the neighbours', () => {
    const v = voice(TEXT1)
    const P = pool()
    const plan = assignClips(planCuts({ words: fixKiWords(v.words), dur: v.dur, technique: [], seed: 3 }), P, { seed: 3 })
    const i = plan.findIndex((s, k) => k > 0 && s.kind === 'cut' && s.clip.role === 'him')
    const alts = faceStandIns(plan, i, P)
    expect(alts.length).toBeGreaterThan(0)
    const usedIds = new Set(plan.map((s) => s.clip?.id))
    for (const c of alts) {
      expect(c.role).toBe('him')
      expect(c.face).toBe(true)
      expect(usedIds.has(c.id)).toBe(false)
      expect([plan[i - 1].clip?.group, plan[i + 1]?.clip?.group]).not.toContain(c.group)
    }
  })
})

describe('the number wins over the past (Audio 1: "ca. 80.000 Euro" right before "Kinderzimmer")', () => {
  it('both get their place: revenue >= 3.4 s, the old clips after it', () => {
    const text = 'Er hat ein Business, welches ihm ca. 80.000 Euro im Monat einbringt. Er arbeitete sich vom Kinderzimmer aus komplett bis an die Spitze. Somit gehört er dazu.'
    const v = voice(text)
    const w = fixKiWords(v.words)
    for (const seed of [1, 2, 3]) {
      const cuts = planCuts({ words: w, dur: v.dur, technique: ['black'], seed })
      const rev = cuts.find((s) => s.kind === 'revenue')
      expect(rev.t1 - rev.t0).toBeGreaterThanOrEqual(REVENUE_MIN - 1 / FPS)
      const old = cuts.filter((s) => s.label === '2024')
      expect(old.length).toBeGreaterThanOrEqual(1)
      for (const s of old) expect(s.t0).toBeGreaterThanOrEqual(rev.t1 - 1e-6)
      expect(cuts.some((s) => s.kind === 'kid')).toBe(true) // "Kinderzimmer" keeps its headset clip
    }
  })
})

describe('Audio 10 beat edit', async () => {
  const { beatTail, isAudio10, A10 } = await import('./kistory.mjs')
  it('finds Audio 10 by name only', () => {
    expect(isAudio10('KI-Audio 10.mp3')).toBe(true)
    expect(isAudio10('KI-Audio 1.mp3')).toBe(false)
    expect(isAudio10('KI-Audio 11')).toBe(false)
  })
  it('cuts every 0.55 s after the drop and ends on 17.3 s with the long ones', () => {
    const t = beatTail()
    expect(t[0].t0).toBeCloseTo(A10.drop, 2)
    expect(t.at(-1).t1).toBeCloseTo(A10.end, 2)
    const lens = t.map((c) => +(c.t1 - c.t0).toFixed(2))
    expect(lens.slice(0, 6).every((l) => Math.abs(l - 0.55) < 0.02)).toBe(true)
    expect(lens.slice(-3)).toEqual([1.1, 1.1, 2.2])
  })
})

describe('owner 2026-12-05: the clip shows what he talks about', async () => {
  const { topicOfWord, clipShows, assignClips } = await import('./kistory.mjs')
  it('Rolex, Privatjet, Auto become topics', () => {
    expect(topicOfWord('Rolex.')).toBe('watch')
    expect(topicOfWord('Privatjet')).toBe('jet')
    expect(topicOfWord('Ferrari,')).toBe('car')
  })
  it('a jet ski is no jet, the watch clip is a watch', () => {
    expect(clipShows({ group: 'jetski', note: 'Jetski' }, 'jet')).toBe(false)
    expect(clipShows({ group: 'jet-watch', note: 'Privatjet, schaut auf seine Rolex' }, 'watch')).toBe(true)
    expect(clipShows({ group: 'plane', note: 'Flugzeugfenster' }, 'jet')).toBe(true)
  })
  it('a cut about the Rolex gets the watch clip', () => {
    const pool = [
      { id: 'a', role: 'him', face: true, group: 'g1', note: 'Läuft', dur: 9 },
      { id: 'b', role: 'him', face: true, group: 'g2', note: 'Terrasse', dur: 9 },
      { id: 'w', role: 'him', face: true, group: 'jet-watch', note: 'Privatjet, schaut auf seine Rolex', dur: 9 },
      { id: 'c', role: 'him', face: true, group: 'g3', note: 'Hotel', dur: 9 },
    ]
    const cuts = [{ t0: 0, t1: 2, kind: 'cut' }, { t0: 2, t1: 4, kind: 'cut', topic: 'watch' }, { t0: 4, t1: 6, kind: 'cut' }]
    for (let seed = 1; seed < 20; seed++) expect(assignClips(cuts, pool, { seed })[1].clip.id).toBe('w')
  })
})
