import { describe, expect, test } from 'vitest'
import { buildProject, keywordsOf, planCuts, planInserts, sentencesOf, STYLES } from './erik.mjs'
import { rng } from './broll.mjs'
import { captionSkip } from './storyfx.mjs'
import { LOUDER } from './sfx-levels.mjs'

// a fake transcript: "word" timestamps every 0.35 s
function transcript(text) {
  let t = 0.2
  return text.split(' ').map((w) => {
    const x = { w, s: Math.round(t * 100) / 100, e: Math.round((t + 0.3) * 100) / 100 }
    t += 0.35
    return x
  })
}
const TEXT =
  'Ich habe 2.000 Euro in einer Woche gemacht. Früher war ich in der Ausbildung und hatte nichts. Damals hatte ich null Euro auf dem Konto. ' +
  'Krypto, Trading, Dropshipping und Amazon. Es geht nicht um Glück, sondern um ein System. Heute mache ich 20.000 Euro im Monat. ' +
  'Viele schreiben mir das ist doch Fake. Und das kannst du auch lernen wenn du dranbleibst jeden Tag.'
const words = transcript(TEXT)
const chunks = []
for (let i = 0; i < words.length; i += 3) chunks.push(words.slice(i, i + 3).map((w) => ({ t: w.w, s: w.s, e: w.e, k: false })))
const clips = Array.from({ length: 30 }, (_, i) => ({
  id: i,
  file: `c${i}.mov`,
  dur: 6 + (i % 5),
  w: 1080,
  h: 1920,
  bright: { 0: 40 + i * 5, 1: 40 + i * 5, 2: 40 + i * 5, 3: 40 + i * 5, 4: 40 + i * 5, 5: 40 + i * 5 },
  categories: i < 4 ? ['vergangenheit'] : i < 8 ? ['geld'] : i < 12 ? ['luxus'] : ['alltag'],
}))

test('sentences and keywords from word timestamps', () => {
  const s = sentencesOf(words)
  expect(s.length).toBe(8)
  expect(s[0].text).toContain('2.000 Euro')
  const keys = keywordsOf(words)
  expect(keys).toContain('2.000')
  expect(keys).toContain('Euro')
})

describe('planCuts', () => {
  const dur = words.at(-1).e + 0.5
  const edl = planCuts(chunks, clips, dur, rng(5))
  test('a cut every 1.2-1.8 s (reference shot rate), starting at 0, clips long enough', () => {
    expect(edl[0].row[0]).toBe(0)
    for (let j = 1; j < edl.length; j++) expect(edl[j].row[0] - edl[j - 1].row[0]).toBeGreaterThanOrEqual(1.1)
    edl.forEach((e, j) => {
      const len = (edl[j + 1]?.row[0] ?? dur) - e.row[0]
      const c = clips.find((x) => x.id === e.row[1])
      expect(e.row[2] + len).toBeLessThanOrEqual(c.dur)
    })
  })
  test('old-life clips only where the voice talks about the past', () => {
    for (const e of edl) {
      if (!e.past) continue
      const words2 = chunks.filter((c) => c[0].s >= e.row[0] - 0.01).slice(0, 3).flatMap((c) => c.map((x) => x.t)).join(' ')
      expect(words2).toMatch(/Früher|Damals|Ausbildung|war ich|hatte ich/i)
    }
    expect(edl.some((e) => e.past)).toBe(true)
  })
})

test('inserts: his slot-number hook for an amount said at the start, proven effects later', () => {
  const dur = words.at(-1).e + 0.5
  const { inserts, cues, hideCaps } = planInserts(sentencesOf(words), words, dur, rng(2))
  // his hook: the amount said in the first seconds rattles from frame 0 and locks quickly (user 2026-11-08)
  expect(inserts[0].kind).toBe('SlotNumber')
  expect(inserts[0].t0).toBe(0)
  expect(inserts[0].text).toBe('2.000 €')
  expect(inserts[0].lock0 + 0.08 * 4).toBeLessThanOrEqual(inserts[0].t1)
  expect(inserts.slice(1).every((i) => i.t0 >= inserts[0].t1)).toBe(true)
  const kinds = inserts.map((i) => i.kind)
  expect(kinds.length).toBeLessThanOrEqual(Math.ceil(dur / 4))
  for (const k of kinds) expect(['SlotNumber', 'BigTitle', 'BalanceCard', 'Checklist', 'WordPop', 'Chips', 'Stamp', 'CommentCard']).toContain(k)
  for (let i = 1; i < inserts.length; i++) expect(inserts[i].t0).toBeGreaterThanOrEqual(inserts[i - 1].t1)
  for (const [t, name, db] of cues) {
    expect(t).toBeGreaterThanOrEqual(0)
    expect(typeof name).toBe('string')
    expect(db).toBeLessThanOrEqual(0)
  }
})

test('buildProject: his format, a new caption style per video, shutter into the old life', () => {
  const { project, cinema } = buildProject({ words, chunks, clips, seed: 9, history: { styles: ['S17', 'S6'] }, erik11: false })
  expect(project.voice).toBe('voice.m4a')
  expect(STYLES).toContain(project.style)
  expect(['S17', 'S6']).not.toContain(project.style)
  expect(project.dur).toBeCloseTo(words.at(-1).e + 0.5, 2)
  expect(project.edl.every((r) => r.length === 3 || (r.length === 4 && r[3] >= 0.6 && r[3] < 1))).toBe(true)
  // all sounds go through the overlay mix now; his mix keeps the voice only
  expect(project.cues).toEqual([])
  // the shutter into the old life, played by the video's sound kit (each kit has its own shutter)
  expect(cinema.sfx.some((f) => /(shutter|Shutter|Camera)[^/]*$/.test(f.file))).toBe(true)
  const sorted = [...cinema.sfx].sort((a, b) => a.t - b.t)
  expect(cinema.sfx).toEqual(sorted)
})

test('buildProject: cards between his inserts, continuous captions instead of his chunks, soft sounds', () => {
  const { project, cinema } = buildProject({ words, chunks, clips, seed: 9, erik11: false })
  expect(project.hide_caps).toEqual([[0, project.dur]])
  const cards = cinema.scenes.filter((s) => !s.caption && s.type !== 'letterbox' && s.type !== 'frameWindow' && s.type !== 'flashBurst')
  const caps = cinema.scenes.filter((s) => s.caption)
  for (const s of cards) for (const i of project.inserts) expect(s.end <= i.t0 || s.start >= i.t1).toBe(true)
  // captions pause only under graphics that show the words themselves (giant words / glass sit beside them)
  const full = cards.filter((s) => captionSkip([s]).length)
  // captions cover most of the speech and never sit on a card
  const spoken = words.at(-1).e - words[0].s
  const covered = caps.reduce((a, s) => a + (s.end - s.start), 0)
  expect(covered / spoken).toBeGreaterThan(0.35)
  for (const c of caps) for (const k of full) expect(c.end <= k.start + 0.001 || c.start >= k.end - 0.001).toBe(true)
  // every caption word is a transcript word at its own time
  for (const c of caps) for (const [w, t] of c.words) expect(words.some((x) => x.w.replace(/[„“"]/g, '') === w && Math.abs(x.s - t) < 0.001)).toBe(true)
  // sounds: no booming hits (none of the long low files), measured levels, never two within 120 ms
  for (const f of cinema.sfx) {
    expect(f.file).not.toMatch(/pro_sub_drop_quick|impact_punch|pro_impact_short|shimmer_m2|whoosh_big_thump|riser_build/)
    // the soft swell only as a short text fly-in (first 0.45 s of the file)
    if (/pro_whoosh_big_swell/.test(f.file)) expect(f.maxDur).toBeLessThanOrEqual(0.45)
    expect(f.gainDb).toBeLessThanOrEqual(6 + LOUDER) // owner 2026-12-03: sounds louder (sfx-levels LOUDER)
  }
  for (let i = 1; i < cinema.sfx.length; i++) expect(cinema.sfx[i].t - cinema.sfx[i - 1].t).toBeGreaterThanOrEqual(0.12)
})

test('every video opens on a face and with one of his animations in the first 5 s', () => {
  const faceClips = clips.map((c, i) => (i % 7 === 3 ? { ...c, tags: ['gesicht', 'stehen'] } : c))
  const dur = words.at(-1).e + 0.5
  const faces = faceClips.filter((c) => c.tags?.includes('gesicht')).map((c) => c.id)
  const edl = planCuts(chunks, faceClips, dur, rng(4))
  expect(faces).toContain(edl[0].row[1])
  // never the face the last videos opened on, while another is left
  const first = faceClips.find((c) => c.id === edl[0].row[1]).file
  const edl2 = planCuts(chunks, faceClips, dur, rng(4), {}, [1.8, 2.6], { avoidFace: [first] })
  expect(faceClips.find((c) => c.id === edl2[0].row[1]).file).not.toBe(first)
  // the opening: an animation that ends inside the first 5 s, another kind than last time
  const noAmount = transcript('Hör mir zu, wenn du Freiheit und Geld willst. Dein Leben ändert sich nicht von allein. ' + TEXT.split('. ').slice(3).join('. '))
  const kinds = new Set()
  for (let seed = 1; seed <= 20; seed++) {
    const r = planInserts(sentencesOf(noAmount), noAmount, noAmount.at(-1).e + 0.5, rng(seed), { lastOpen: 'title' })
    expect(['stack', 'pop', 'satz']).toContain(r.openKind)
    expect(r.inserts[0].t0).toBeLessThan(5)
    expect(r.inserts[0].t1).toBeLessThanOrEqual(5)
    kinds.add(r.openKind)
  }
  expect(kinds.size).toBeGreaterThan(1)
})

test('the opening uses real words: no sentence-start word, no filler, numbers with their unit', () => {
  const w = transcript('Alle reden über Geld. Du bist 18 Jahre alt und hast nichts. ' + TEXT)
  const texts = new Set()
  for (let seed = 1; seed <= 30; seed++) {
    const r = planInserts(sentencesOf(w), w, w.at(-1).e + 0.5, rng(seed))
    const i = r.inserts[0]
    texts.add(JSON.stringify(i.text ?? i.lines ?? i.words))
  }
  const all = [...texts].join(' ')
  expect(all).not.toMatch(/"ALLE"/)
  expect(all).toMatch(/18 JAHRE|GELD/)
})

test('captions pause under the opening balance card in the middle of the frame', () => {
  const w = transcript('2.000 Euro habe ich in einer Woche gemacht und das mit nur einem Video. ' + TEXT)
  for (let seed = 1; seed <= 12; seed++) {
    const { project, cinema } = buildProject({ words: w, chunks, clips, seed, erik11: false })
    const card = project.inserts.find((i) => i.kind === 'BalanceCard' && i.t0 === 0)
    if (!card) continue
    const caps = cinema.scenes.filter((s) => s.caption)
    for (const c of caps) expect(c.start >= card.t1 - 0.05 || c.end <= card.t0).toBe(true)
  }
})

test('storytelling is Erik 1:1 by default: his inserts, captions and sounds, nothing of ours on top (Benya 2026-11-14)', () => {
  const { project, cinema } = buildProject({ words, chunks, clips, seed: 9 })
  expect(cinema.scenes).toEqual([])
  expect(cinema.sfx).toEqual([])
  expect(cinema.erik11).toBe(true)
  // his captions show (only hidden under his own big inserts), his sounds go through his mix
  expect(project.hide_caps).not.toContainEqual([0, project.dur])
  expect(project.cues.length).toBeGreaterThan(0)
  for (const [t, name, db] of project.cues) {
    expect(t).toBeGreaterThanOrEqual(0)
    expect(typeof name).toBe('string')
    expect(db).toBeLessThanOrEqual(0)
  }
  expect(project.inserts.length).toBeGreaterThan(0)
  expect(project.theme).toBeUndefined()
  // every insert after the opener starts with what it shows, never seconds ahead of it
  for (const i of project.inserts.filter((x) => x.t0 > 0)) {
    const first = [...(i.items ?? []), ...(i.lines ?? []), ...(i.words ?? [])].map((x) => (Array.isArray(x) ? Number(x[1]) : NaN)).filter(Number.isFinite)
    if (first.length) expect(Math.min(...first) - i.t0).toBeLessThanOrEqual(0.5)
  }
})

test('storytelling keyword collages (Benya 2026-11-23): a few of his chunks become KeyStack inserts, his caption blanked meanwhile', () => {
  const plain = buildProject({ words, chunks, clips, seed: 9 })
  expect(plain.project.inserts.some((i) => i.kind === 'KeyStack')).toBe(false)
  const { project } = buildProject({ words, chunks, clips, seed: 9, stacks: true })
  const ks = project.inserts.filter((i) => i.kind === 'KeyStack')
  expect(ks.length).toBeGreaterThanOrEqual(1)
  expect(ks.length).toBeLessThanOrEqual(2)
  const his = project.inserts.filter((i) => i.kind !== 'KeyStack')
  expect(his).toEqual(plain.project.inserts)
  for (const k of ks) {
    // never over one of his inserts, his caption hidden for the whole collage
    expect(his.some((i) => k.t0 < i.t1 + 0.25 && k.t1 > i.t0 - 0.25)).toBe(false)
    expect(project.hide_caps.some(([a, b]) => a <= k.t0 && b >= k.t1)).toBe(true)
    // [text, t, face, size px, x px, baseline px] with the script key word, every word on its spoken time
    expect(k.items.some((x) => x[2] === 'script')).toBe(true)
    for (const [text, t] of k.items) {
      expect(words.some((w) => Math.abs(w.s - t) < 0.2 && w.w.replace(/[^\p{L}]/gu, '') === text.replace(/[^\p{L}]/gu, ''))).toBe(true)
      expect(t >= k.t0 && t < k.t1).toBe(true)
    }
    expect(k.grad).toHaveLength(2)
  }
  // a face clip (tag gesicht) keeps the collage off the face
  const faced = clips.map((c) => ({ ...c, tags: ['gesicht'], faceY: 0.56 }))
  const f = buildProject({ words, chunks, clips: faced, seed: 9, stacks: true }).project.inserts.filter((i) => i.kind === 'KeyStack')
  expect(f.length).toBeGreaterThan(0)
  for (const k of f) {
    const tops = k.items.map(([, , face, size, , base]) => base - (face === 'script' ? 0.86 : 0.78) * size)
    const bottoms = k.items.map(([, , face, size, , base]) => base + (face === 'script' ? 0.34 : 0.22) * size)
    const fy0 = 0.56 * 1920 - 0.34 * 1080 * 0.8
    const fy1 = 0.56 * 1920 + 0.34 * 1080 * 0.75
    expect(Math.max(...bottoms) <= fy0 || Math.min(...tops) >= fy1).toBe(true)
  }
})
