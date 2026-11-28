import { expect, test } from 'vitest'
import { contrast } from './adaptcolor.mjs'
import {
  STACK_INKS,
  STACK_SAFE,
  captionStacks,
  erikStacks,
  inkStacks,
  isCool,
  isWarm,
  pickStackLook,
  planKeyStacks,
  stackBox,
  stackInk,
  stackKey,
  stackLayout,
  warmShare,
  warmthOf,
} from './keystack.mjs'

const W = (list, t0 = 0.3, step = 0.36) => list.map((w, i) => ({ w, s: +(t0 + i * step).toFixed(2), e: +(t0 + i * step + 0.3).toFixed(2) }))
const group = (t0, list, step = 0.36) => {
  const words = W(list, t0, step)
  return { start: +(t0 - 0.03).toFixed(2), end: +(words.at(-1).e + 0.6).toFixed(2), words }
}
const px = (rgb, n) => Array.from({ length: n }, () => rgb).flat()
const sample = (o) => ({ warm: 0, cool: 0, mean: [60, 60, 60], luma: 0.25, p90: 0.4, ...o })
const WARM = sample({ warm: 0.05 })
const COOL = sample({ cool: 0.4, mean: [40, 70, 120] })
const NEUTRAL = sample({})

// ---------------------------------------------------------------- colours
test('orange look: peach top, saturated orange foot, warm glow, slightly see-through (reference car shot)', () => {
  const o = STACK_INKS.orange
  expect(o.grad).toEqual(['#FFE6C4', '#FF7A1A'])
  expect(o.glow).toBe('#FF7426')
  expect(o.alpha).toBeLessThan(1)
  expect(o.alpha).toBeGreaterThan(0.85)
  // the sans words are lighter than the script (cream in an orange halo)
  expect(contrast(o.gradSans[1], '#000000')).toBeGreaterThan(contrast(o.grad[1], '#000000'))
  // the foot is orange, the top is much lighter
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(o.grad[1].slice(i, i + 2), 16))
  expect(r).toBe(255)
  expect(g).toBeGreaterThan(b + 80)
  expect(contrast(o.grad[0], '#000000')).toBeGreaterThan(contrast(o.grad[1], '#000000') + 4)
  // white look: white, readable on dark footage
  expect(STACK_INKS.white.grad[0]).toBe('#FFFFFF')
  expect(contrast(STACK_INKS.white.grad[1], '#202020')).toBeGreaterThan(10)
})

test('warmth: saturated orange counts, skin and grey do not, blue is cool', () => {
  const orange = px([235, 120, 40], 10)
  const skin = px([140, 95, 75], 90)
  const grey = px([120, 120, 118], 90)
  expect(warmthOf([...orange, ...grey]).warm).toBeCloseTo(0.1, 2)
  expect(warmthOf(skin).warm).toBe(0)
  expect(warmthOf(grey).warm).toBe(0)
  expect(warmthOf(px([40, 90, 200], 10)).cool).toBe(1)
  expect(isWarm(WARM)).toBe(true)
  expect(isWarm(NEUTRAL)).toBe(false)
  // a clearly warm mean colour (sunset) counts without saturated pixels too
  expect(isWarm(sample({ mean: [170, 110, 60] }))).toBe(true)
  expect(isCool(COOL)).toBe(true)
  expect(isCool(WARM)).toBe(false)
  const sampler = (t) => (t < 5 ? WARM : NEUTRAL)
  expect(warmShare(sampler, 20)).toBeCloseTo(5 / 20, 2)
})

test('ink per collage: orange look skips cool footage, adapt goes orange only on warm footage, white never', () => {
  expect(stackInk('orange', NEUTRAL).ink).toBe('orange')
  expect(stackInk('orange', COOL).ink).toBe('white')
  expect(stackInk('adapt', WARM).ink).toBe('orange')
  expect(stackInk('adapt', NEUTRAL).ink).toBe('white')
  expect(stackInk('white', WARM).ink).toBe('white')
  // a bright picture gets a stronger dark drop under the letters
  expect(stackInk('adapt', sample({ luma: 0.7, p90: 0.9 })).shade).toBeGreaterThan(STACK_INKS.white.shade)
  // orange letters on a mostly orange picture get a clearly darker drop so they do not melt into it
  expect(stackInk('orange', sample({ warm: 0.3 })).shade).toBeGreaterThan(STACK_INKS.orange.shade + 0.3)
  expect(stackInk('orange', WARM).shade).toBe(STACK_INKS.orange.shade)
  const st = [{ start: 1, end: 3 }, { start: 20, end: 22 }]
  expect(inkStacks(st, 'adapt', (t) => (t < 10 ? WARM : NEUTRAL))).toBe('orange')
  expect(st.map((x) => x.ink)).toEqual(['orange', 'white'])
  expect(st[0].grad).toEqual(STACK_INKS.orange.grad)
  expect(inkStacks(st, 'adapt', () => NEUTRAL)).toBe('white')
})

// ---------------------------------------------------------------- rotation
test('look rotation: warm footage gets orange, never three orange videos in a row', () => {
  expect(pickStackLook(1, [], 0.4)).toBe('orange')
  expect(pickStackLook(1, ['white', 'orange'], 0.4)).toBe('orange')
  expect(pickStackLook(1, ['orange', 'orange'], 0.9)).toBe('white')
  // right after an orange video, neutral footage only shows orange where it is warm
  expect(pickStackLook(0, ['orange'], 0)).toBe('adapt')
})

test('look rotation: orange in some videos, not all, on neutral footage', () => {
  const hist = []
  for (let seed = 1; seed <= 60; seed++) {
    const look = pickStackLook(seed * 7919, hist, 0)
    hist.push(look === 'orange' ? 'orange' : 'white')
  }
  const n = hist.filter((x) => x === 'orange').length
  expect(n).toBeGreaterThan(6)
  expect(n).toBeLessThan(30)
  // never two orange videos in a row on neutral footage
  expect(hist.some((x, i) => x === 'orange' && hist[i + 1] === 'orange')).toBe(false)
  // deterministic per seed
  expect(pickStackLook(42, ['white'], 0)).toBe(pickStackLook(42, ['white'], 0))
})

// ---------------------------------------------------------------- phrases and layout
test('key word: the strongest content word, never a filler or a number', () => {
  expect(stackKey(W(['deutlich', 'smarter', 'gemacht,']))).toBe(0)
  expect(stackKey(W(['meine', 'erste', 'Million.']))).toBe(2)
  expect(stackKey(W(['und', 'dann', 'halt']))).toBe(-1)
  expect(stackKey(W(['5000', 'Euro']))).toBe(1)
})

test('layout: key word in script, the same word in sans under it, then script / sans alternating', () => {
  const ws = W(['deutlich', 'smarter', 'gemacht,'])
  const it = stackLayout(ws, 0)
  expect(it.map((x) => [x.text, x.face, x.role])).toEqual([
    ['deutlich', 'script', 'key'],
    ['deutlich', 'sans', 'echo'],
    ['smarter', 'script', 'word'],
    ['gemacht', 'sans', 'word'],
  ])
  // the echo comes a beat after the key word, every next word lower than the one before, overlapping (closer than
  // its own size)
  expect(it[1].t).toBeGreaterThan(it[0].t)
  for (let i = 1; i < it.length; i++) {
    expect(it[i].base).toBeGreaterThan(it[i - 1].base)
    expect(it[i].base - it[i - 1].base).toBeLessThan(it[i].size)
  }
  // the script word is the big one (reference: ~0.15 of the frame height), the sans a third of it or less
  expect(it[0].size).toBeGreaterThan(2.5 * it[1].size)
  // key word last: the words before it as one small sans line over it (reference "meine erste / Million")
  const it2 = stackLayout(W(['meine', 'erste', 'Million.']), 2)
  expect(it2.map((x) => [x.text, x.face, x.role])).toEqual([
    ['meine erste', 'sans', 'pre'],
    ['Million', 'script', 'key'],
  ])
  expect(it2[0].base).toBeLessThan(it2[1].base)
})

const inside = (st, portrait = true) => {
  const Z = STACK_SAFE[portrait ? 'portrait' : 'landscape']
  const items = st.items.map((i) => ({ ...i, size: i.size * Z.H, x: i.x * Z.W, base: i.base * Z.H }))
  const [x0, y0, x1, y1] = stackBox(items)
  return x0 >= Z.x0 - 1 && x1 <= Z.x1 + 1 && y0 >= Z.y0 - 1 && y1 <= Z.y1 + 1
}

test('planKeyStacks: the opening first, a few per video, spread out, never over a graphic, inside the safe zone', () => {
  const groups = [
    group(0.4, ['deutlich', 'smarter', 'gemacht,']),
    group(3, ['und', 'dann', 'war', 'es', 'vorbei']),
    group(5, ['meine', 'erste', 'Million.']),
    group(14, ['Freiheit', 'statt', 'Hamsterrad.']),
    group(20, ['niemand', 'glaubt', 'daran.']),
    group(31, ['jeder', 'Kunde', 'zählt.']),
    group(44, ['Disziplin', 'schlägt', 'Talent.']),
    group(52, ['ohne', 'Ausreden', 'starten.']),
  ]
  const st = planKeyStacks(groups, { dur: 60, busy: [[30, 34]], seed: 3 })
  expect(st.length).toBeGreaterThanOrEqual(2)
  expect(st.length).toBeLessThanOrEqual(3) // 1 + 60 / 25
  expect(st[0].start).toBeLessThan(6)
  expect(st[0].key).toBe('deutlich')
  for (let i = 1; i < st.length; i++) expect(st[i].start - st[i - 1].start).toBeGreaterThanOrEqual(12)
  for (const x of st) {
    expect(x.type).toBe('keyStack')
    expect(x.start < 34.25 && x.end > 29.75).toBe(false)
    expect(inside(x)).toBe(true)
    // a stack is one whole phrase: same window as its caption
    expect(x.start).toBe(groups[x.group].start)
    expect(x.end).toBe(groups[x.group].end)
    // every item appears on its spoken word, inside the window
    for (const it of x.items) expect(it.t >= x.start && it.t < x.end).toBe(true)
  }
  // long phrases, fillers only and phrases with very long words are never stacked
  expect(st.some((x) => x.group === 1)).toBe(false)
  expect(planKeyStacks([group(1, ['Selbstständigkeitserklärung', 'jetzt'])], { dur: 30 })).toEqual([])
  expect(planKeyStacks([group(1, ['und', 'dann', 'halt'])], { dur: 30 })).toEqual([])
})

test('planKeyStacks: never on the face (face_x.py track), and no stack where the face leaves no room', () => {
  const g = [group(1, ['deutlich', 'smarter', 'gemacht,'])]
  // a talking head with the face in the middle of the lower frame (where the collage would go first)
  const faces = [0.5, 1, 1.5, 2, 2.5, 3].map((t) => ({ t, cx: 0.5, cy: 0.56, w: 0.3 }))
  const [st] = planKeyStacks(g, { dur: 30, faces })
  expect(st).toBeTruthy()
  const Z = STACK_SAFE.portrait
  const items = st.items.map((i) => ({ ...i, size: i.size * Z.H, x: i.x * Z.W, base: i.base * Z.H }))
  const [, y0, , y1] = stackBox(items)
  const fy0 = 0.56 * Z.H - 0.3 * Z.W * 0.8
  const fy1 = 0.56 * Z.H + 0.3 * Z.W * 0.75
  expect(y1 <= fy0 || y0 >= fy1).toBe(true)
  // a face filling the frame: no room, no stack (the caption stays)
  const huge = [1, 2, 3].map((t) => ({ t, cx: 0.5, cy: 0.5, w: 0.95 }))
  expect(planKeyStacks(g, { dur: 30, faces: huge })).toEqual([])
  // landscape: on the side away from the face
  const left = [1, 2, 3].map((t) => ({ t, cx: 0.3, cy: 0.45, w: 0.16 }))
  const [ls] = planKeyStacks(g, { dur: 30, faces: left, portrait: false })
  expect(ls.items.every((i) => i.x > 0.42)).toBe(true)
  expect(inside(ls, false)).toBe(true)
})

test('captionStacks: a collage replaces exactly the caption of its phrase, graphics stay clear', () => {
  const cap = (t0, list) => {
    const g = group(t0, list)
    return { type: 'wordCluster', caption: true, start: g.start, end: g.end, words: g.words.map((w) => [w.w, w.s, { shadow: true }]) }
  }
  const scenes = [
    { type: 'letterbox', start: 0, end: 2.4 },
    cap(0.5, ['deutlich', 'smarter', 'gemacht,']),
    cap(2.2, ['und', 'dann', 'war', 'es']),
    { type: 'hfInsert', start: 13.5, end: 16 },
    cap(14, ['Freiheit', 'statt', 'Hamsterrad.']),
    cap(20, ['niemand', 'glaubt', 'daran.']),
  ]
  const { scenes: out, stacks } = captionStacks(scenes, { dur: 30, seed: 2 })
  expect(stacks.map((x) => x.key)).toEqual(['deutlich', 'niemand'])
  expect(out.filter((x) => x.caption).length).toBe(4 - stacks.length)
  for (const st of stacks) expect(out.some((x) => x.caption && x.start === st.start)).toBe(false)
  // the opening bars do not block the collage, the graphic does
  expect(stacks.some((x) => x.start > 13 && x.start < 16.3)).toBe(false)
  expect(out.at(-1).start).toBeGreaterThanOrEqual(out[0].start)
})

test('erikStacks: KeyStack inserts in px for his renderer, his caption blanked for the whole chunk', () => {
  const chunk = (t0, list) => W(list, t0).map((x) => ({ t: x.w, s: x.s, e: x.e, k: false }))
  const chunks = [chunk(0.4, ['deutlich', 'smarter', 'gemacht,']), chunk(2, ['und', 'dann', 'halt']), chunk(16, ['Freiheit', 'statt', 'Hamsterrad.']), chunk(18, ['jetzt', 'geht', 'es', 'los'])]
  const inserts = [{ kind: 'BigTitle', t0: 15.5, t1: 18 }]
  const { inserts: ins, hide } = erikStacks(chunks, { inserts, dur: 30, seed: 5 })
  expect(ins.length).toBe(1)
  const k = ins[0]
  expect(k.kind).toBe('KeyStack')
  expect(k.items[0]).toEqual(['deutlich', 0.4, 'script', expect.any(Number), expect.any(Number), expect.any(Number)])
  // px on the 1080 x 1920 frame, inside his safe zone (x 45-1035, y 220-1545, action column from x 900)
  for (const [, , , size, x, base] of k.items) {
    expect(size).toBeGreaterThan(40)
    expect(x).toBeGreaterThan(45)
    expect(x).toBeLessThan(900)
    expect(base).toBeGreaterThan(220)
    expect(base).toBeLessThan(1545)
  }
  expect(k.grad).toEqual(STACK_INKS.white.grad)
  // the caption of that chunk is hidden from 50 ms before its first word until the next chunk starts
  expect(hide[0][0]).toBeLessThanOrEqual(0.4 - 0.05)
  expect(hide[0][1]).toBeCloseTo(2, 2)
  expect(k.t1).toBeLessThanOrEqual(2)
})
