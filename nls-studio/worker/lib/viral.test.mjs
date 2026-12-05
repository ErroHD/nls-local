import { describe, expect, it } from 'vitest'
import { enough, makeJob, offFace, pickClips, pickStory, soundFor, STORIES, textHeight } from './viral.mjs'

const allText = (s) => (Array.isArray(s.texts) ? s.texts : [...s.texts.before, s.texts.after]).join(' ')
const CTA = [/\bschreib/i, /\bkommentier/i, /\bfolg/i, /link in/i, /\bdm\b/i, /melde dich/i]

describe('viral story bank (Benya: working people, High-Ticket Sales; Erik: never a CTA)', () => {
  it('speaks to working people, never to pupils or students', () => {
    for (const s of STORIES) expect(allText(s), s.id).not.toMatch(/schule|schüler|studier|student|ausbildung|abitur|\babi\b/i)
  })
  it('always says "High-Ticket Sales"', () => {
    for (const s of STORIES) {
      const t = allText(s)
      if (/sales/i.test(t)) expect(t, s.id).toMatch(/High-Ticket Sales/)
    }
  })
  it('never carries a call to action', () => {
    for (const s of STORIES) for (const re of CTA) expect(allText(s), s.id).not.toMatch(re)
  })
  it('has unique ids and every mode the generator knows', () => {
    expect(new Set(STORIES.map((s) => s.id)).size).toBe(STORIES.length)
    for (const s of STORIES) expect(['drop', 'cuts', 'photo']).toContain(s.mode)
  })
})

describe('variation: every press another video', () => {
  it('10 presses in a row give 10 different stories', () => {
    const h = { stories: [] }
    for (let i = 0; i < 10; i++) h.stories.push(pickStory(1000 + i * 31, h).id)
    expect(new Set(h.stories).size).toBe(10)
  })
  it('never the same format twice in a row', () => {
    const h = { stories: [] }
    for (let i = 0; i < 12; i++) {
      const s = pickStory(77 + i, h)
      const last = STORIES.find((x) => x.id === h.stories.at(-1))
      if (last) expect(s.mode).not.toBe(last.mode)
      h.stories.push(s.id)
    }
  })
  it('keeps working when every story was used recently', () => {
    expect(pickStory(5, { stories: STORIES.map((s) => s.id) })).toBeTruthy()
  })
})

describe('material', () => {
  const scenes = {
    'a__old1.mov': { tags: ['vergangenheit', 'jung'] },
    'b__old2.mov': { tags: ['nachdenken', 'nacht'] },
    'c__old3.mov': { tags: ['frust'] },
    'd__dubai.mov': { tags: ['dubai', 'luxus'] },
    'e__pool.mov': { tags: ['pool', 'hotel'] },
    'f__car.mov': { tags: ['auto', 'nacht'] },
    'g__money.mov': { tags: ['geld', 'dashboard'] },
    'h__club.mov': { tags: ['feiern', 'luxus'] },
    'i__face.mov': { exclude: 'face' },
    'j__sea.mov': { tags: ['meer', 'aussicht'] },
  }
  const items = Object.keys(scenes).map((k) => ({ id: k.split('__')[0], name: k.split('__')[1], kind: 'video' }))
  const drop = STORIES.find((s) => s.id === 'wenn-doch')

  it('old clips before the drop, flex clips after it, never party or excluded clips', () => {
    const c = pickClips(items, drop, 3, { scenes, exclude: { j: true } })
    expect(c.before.map((x) => x.id).sort()).toEqual(['a', 'b', 'c'])
    const after = c.after.map((x) => x.id)
    expect(after).not.toContain('h')
    expect(after).not.toContain('i')
    expect(after).not.toContain('j')
    expect(after).toEqual(expect.arrayContaining(['d', 'e']))
    expect(new Set([...c.before, ...c.after].map((x) => x.id)).size).toBe(c.before.length + c.after.length)
  })
  it('recently used clips come last', () => {
    const c = pickClips(items, { ...drop, clips: [0, 1] }, 9, { scenes, recent: ['d', 'e', 'f', 'g'] })
    expect(c.after.map((x) => x.id)).toEqual(['j'])
  })
  it('a story without enough material is skipped', () => {
    expect(enough(drop, { before: [{}], after: [{}, {}, {}, {}] })).toBe(false)
    expect(enough(drop, { before: [{}, {}, {}], after: [{}, {}, {}, {}] })).toBe(true)
    expect(enough(STORIES.find((s) => s.mode === 'photo'), { before: [], after: [] }, null)).toBe(false)
  })
})

describe('photo: text off the face', () => {
  const story = { mode: 'photo', texts: ['Wie kann es unrealistisch sein, wenn es jemand schon hat?'], y: [0.3, 0.3] }
  it('keeps the height when no face is under the text', () => {
    expect(offFace(story, [{ x: 0.1, y: 0.6, w: 0.1, h: 0.08 }])).toBe(story)
    expect(offFace(story, [])).toBe(story)
  })
  it('moves the text off a head it would cover', () => {
    const f = { x: 0.45, y: 0.3, w: 0.08, h: 0.07 }
    const y = offFace(story, [f]).y[0]
    const h = textHeight(story.texts[0])
    expect(y + h / 2 < f.y - f.h * 0.5 || y - h / 2 > f.y + f.h * 1.5).toBe(true)
  })
})

describe('job file for clip_build.py', () => {
  it('drop: old and new clips, the texts and the layout of the story', () => {
    const s = STORIES.find((x) => x.id === 'kleines-business')
    const j = makeJob(s, { clips: { before: [{ file: '/a.mov' }], after: [{ file: '/b.mov' }] }, sound: 'x.mp3', out: '/o.mp4' })
    expect(j).toMatchObject({ mode: 'drop', sound: 'x.mp3', out: '/o.mp4', before: [{ file: '/a.mov' }], after: [{ file: '/b.mov' }] })
    expect(j.emoji).toBeUndefined() // the speech emoji rendered as a broken dot (owner 2026-11-30)
    expect(j.texts.after).toBe('Besser als dein Job.')
  })
  it('photo: the photo, no clips', () => {
    const s = STORIES.find((x) => x.mode === 'photo')
    const j = makeJob(s, { clips: { before: [], after: [] }, photo: '/p.jpg', sound: 'auto', out: '/o.mp4' })
    expect(j.photo).toBe('/p.jpg')
    expect(j.clips).toBeUndefined()
  })
  it('keeps the hit sound when it is prepared, else any music with a drop', () => {
    const s = STORIES.find((x) => x.sound !== 'auto')
    expect(soundFor(s, [{ id: s.sound, file: `${s.sound}.mp3` }])).toBe(`${s.sound}.mp3`)
    expect(soundFor(s, [])).toBe('auto')
    expect(soundFor({ sound: 'auto' }, [])).toBe('auto')
  })
})

describe('beat grid instead of third-party sounds', async () => {
  const { gridFor, gridArgs, readTime } = await import('./viral.mjs')
  const sounds = [{ id: 'a', bpm: 128, drop: 4.2, dur: 20 }, { id: 'v', bpm: 100, drop: 2, dur: 9, speech: true }]
  it('keeps the hit tempo, puts the drop after the quote is read', () => {
    const g = gridFor({ mode: 'drop', sound: 'a', texts: { before: ['Und, wie läuft dein kleines Business so?'], after: ['Besser als du denkst.'] } }, sounds, 3)
    expect(g).toEqual({ bpm: 128, drop: Math.round((readTime('Und, wie läuft dein kleines Business so?') + 0.3) * 100) / 100, from: 'a' })
    expect(gridFor({ mode: 'cuts', sound: 'auto' }, sounds, 7)).toMatchObject({ bpm: 128, drop: 1.5 })
    expect(gridFor({ mode: 'cuts', sound: 'auto' }, [], 7)).toMatchObject({ bpm: 120 })
  })
  it('renders a lavfi kick track aligned to the drop', () => {
    const a = gridArgs({ bpm: 120, drop: 3 }, 'g.wav', 16)
    expect(a.join(' ')).toMatch(/aevalsrc=exprs='if\(lt\(t,3\),0.14,0.85\).*mod\(t-3\+1000\*0.50000,0.50000\)/)
    expect(a.at(-1)).toBe('g.wav')
  })
})

describe('viral clip variety (owner 2026-12-04)', async () => {
  const { pickClips } = await import('./viral.mjs')
  const scenes = {}
  const items = []
  const add = (id, tags) => { items.push({ id, name: id, kind: 'video', local: { path: `/x/${id}.mov` } }); scenes[`${id}.mov`] = { tags } }
  for (let i = 0; i < 4; i++) add(`jet${i}`, ['flugzeug', 'luxus', 'gesicht'])
  for (let i = 0; i < 8; i++) add(`lux${i}`, ['luxus', 'auto', 'dashboard', ...(i < 4 ? ['gesicht'] : [])])
  const story = { mode: 'cuts', tags: ['luxus', 'flugzeug', 'auto'], clips: [0, 6] }
  it('one jet clip per video at most', () => {
    for (let s = 1; s < 30; s++) {
      const c = pickClips(items, story, s, { scenes, fresh: new Set() })
      expect(c.after.filter((x) => x.tags.includes('flugzeug')).length).toBeLessThanOrEqual(1)
    }
  })
  it('the opener is not one of the last openers', () => {
    const openers = ['lux0', 'lux1', 'jet0']
    for (let s = 1; s < 30; s++) {
      const c = pickClips(items, story, s, { scenes, openers, fresh: new Set() })
      expect(openers).not.toContain(c.after[0].id)
    }
  })
})

describe('viral opener without face clips', async () => {
  const { pickClips } = await import('./viral.mjs')
  const scenes = {}
  const items = []
  for (let i = 0; i < 8; i++) { items.push({ id: `c${i}`, name: `c${i}`, kind: 'video', local: { path: `/x/c${i}.mov` } }); scenes[`c${i}.mov`] = { tags: ['luxus', 'auto', 'dashboard'] } }
  it('a clip that opened a recent video never opens again', () => {
    for (let s = 1; s < 20; s++) {
      const first = pickClips(items, { mode: 'cuts', tags: ['auto'], clips: [0, 5] }, s, { scenes, fresh: new Set() }).after[0].id
      const next = pickClips(items, { mode: 'cuts', tags: ['auto'], clips: [0, 5] }, s, { scenes, openers: [first], fresh: new Set() }).after[0].id
      expect(next).not.toBe(first)
    }
  })
})

describe('present-day lines show him today before the drop (owner 2026-12-05)', async () => {
  const { pickClips } = await import('./viral.mjs')
  const { genStory } = await import('./viralgen.mjs')
  const scenes = {}
  const items = []
  const add = (id, tags) => { items.push({ id, name: id, kind: 'video', local: { path: `/x/${id}.mov` } }); scenes[`${id}.mov`] = { tags } }
  for (let i = 0; i < 5; i++) add(`old${i}`, ['vergangenheit', 'jung'])
  for (let i = 0; i < 6; i++) add(`now${i}`, ['gehen', 'hotel', 'luxus'])
  for (let i = 0; i < 8; i++) add(`m${i}`, ['dashboard', 'auto', 'umsatz'])
  it('neu-bro never opens on old clips', () => {
    for (let s = 1; s < 20; s++) {
      const st = genStory(s, {}, { family: 'neu-bro' })
      const c = pickClips(items, st, s, { scenes, fresh: new Set() })
      expect(c.before.length).toBeGreaterThan(0)
      expect(c.before.some((x) => x.id.startsWith('old'))).toBe(false)
    }
  })
  it('frueher still opens on old clips', () => {
    const st = genStory(3, {}, { family: 'frueher' })
    const c = pickClips(items, st, 3, { scenes, fresh: new Set() })
    expect(c.before.every((x) => x.id.startsWith('old'))).toBe(true)
  })
})
