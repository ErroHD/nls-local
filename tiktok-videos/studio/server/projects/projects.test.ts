import { describe, expect, it } from 'vitest'
import path from 'node:path'
import { tempRoot } from '../test/media'
import { applyEdits, slug, stamp } from './edits'
import { createStore } from './store'

describe('store', () => {
  it('creates, lists, updates without touching on system writes', async () => {
    const store = createStore(path.join(await tempRoot(), 'data', 'projects'))
    const p = await store.create('Mein Video', 'justcut')
    expect((await store.get(p.id))?.name).toBe('Mein Video')
    const sys = await store.update(p.id, (cur) => ({ ...cur, renders: [] }), { touch: false })
    expect(sys.updatedAt).toBe(p.updatedAt)
    await new Promise((r) => setTimeout(r, 5))
    const user = await store.update(p.id, (cur) => ({ ...cur, hook: 'x' }))
    expect(user.updatedAt > p.updatedAt).toBe(true)
    expect((await store.list()).map((x) => x.id)).toEqual([p.id])
  })

  it('serialises concurrent updates', async () => {
    const store = createStore(path.join(await tempRoot(), 'p'))
    const p = await store.create('X', 'anonym')
    await Promise.all(
      Array.from({ length: 10 }, (_, i) => store.update(p.id, (cur) => ({ ...cur, anonym: { ...cur.anonym, poolIds: [...cur.anonym.poolIds, `c${i}`] } }))),
    )
    expect((await store.get(p.id))?.anonym.poolIds).toHaveLength(10)
  })

  it('rejects odd ids', async () => {
    const store = createStore(path.join(await tempRoot(), 'p'))
    expect(await store.get('../etc')).toBeNull()
  })
})

describe('edits', () => {
  it('applies only editable fields and clamps values', async () => {
    const store = createStore(path.join(await tempRoot(), 'p'))
    const cur = { ...(await store.create('A', 'justcut')), sentences: [
      { id: 't:0', sourceId: 't', start: 0, end: 1, text: 'Hallo', brollId: null, auto: true, dropped: false },
    ] }
    const next = applyEdits(cur, {
      id: 'evil', name: '  Neu  ', format: 'anonym', renders: [{ file: 'x' }],
      justcut: { takeIds: ['a', 7], silenceMin: 9, dropRetakes: false },
      anonym: { voiceoverId: 'v', poolIds: ['p'], keywords: [' früher ', ''], beat: 0 },
      captions: { enabled: false, position: 'center' }, hook: 'H'.repeat(200),
      sentences: [{ id: 't:0', brollId: 'b', auto: false, dropped: true, manualDrop: true, text: 'manipuliert' }],
    })
    expect(next.id).toBe(cur.id)
    expect(next.renders).toEqual([])
    expect(next.name).toBe('Neu')
    expect(next.format).toBe('anonym')
    expect(next.justcut).toEqual({ takeIds: ['a'], silenceMin: 1, dropRetakes: false })
    expect(next.anonym).toEqual({ voiceoverId: 'v', poolIds: ['p'], keywords: ['früher'], beat: 1.5 })
    expect(next.hook).toHaveLength(80)
    expect(next.sentences[0]).toMatchObject({ text: 'Hallo', brollId: 'b', auto: false, dropped: true, manualDrop: true })
  })

  it('accepts a music file name, clears it with null, ignores paths', async () => {
    const store = createStore(path.join(await tempRoot(), 'p'))
    const cur = await store.create('M', 'anonym')
    expect(applyEdits(cur, { music: 'beat.mp3' }).music).toBe('beat.mp3')
    expect(applyEdits({ ...cur, music: 'beat.mp3' }, { music: null }).music).toBeNull()
    expect(applyEdits({ ...cur, music: 'beat.mp3' }, { music: '../../secret.mp3' }).music).toBe('beat.mp3')
    expect(applyEdits({ ...cur, music: 'beat.mp3' }, { hook: 'x' }).music).toBe('beat.mp3')
  })

  it('toggles sfx and keeps it when the body says nothing', async () => {
    const store = createStore(path.join(await tempRoot(), 'p'))
    const cur = await store.create('S', 'justcut')
    expect(applyEdits(cur, { sfx: false }).sfx).toBe(false)
    expect(applyEdits({ ...cur, sfx: false }, { sfx: true }).sfx).toBe(true)
    expect(applyEdits({ ...cur, sfx: false }, { hook: 'x' }).sfx).toBe(false)
    expect(applyEdits({ ...cur, sfx: false }, { sfx: 'nein' }).sfx).toBe(false)
  })

  it('accepts a seed only as a finite integer >= 0', async () => {
    const store = createStore(path.join(await tempRoot(), 'p'))
    const cur = { ...(await store.create('S', 'justcut')), seed: 7 }
    expect(applyEdits(cur, { seed: 0 }).seed).toBe(0)
    expect(applyEdits(cur, { seed: 42 }).seed).toBe(42)
    for (const bad of [-1, 1.5, Infinity, NaN, '3', null, 2 ** 60]) expect(applyEdits(cur, { seed: bad }).seed).toBe(7)
    expect(applyEdits(cur, { hook: 'x' }).seed).toBe(7)
  })

  it('takes the cards mode only as ass, json or off', async () => {
    const store = createStore(path.join(await tempRoot(), 'p'))
    const cur = await store.create('C', 'justcut')
    for (const mode of ['ass', 'json', 'off'] as const) expect(applyEdits(cur, { cards: mode }).cards).toBe(mode)
    for (const bad of [true, false, 'html', '', null, 1]) expect(applyEdits({ ...cur, cards: 'ass' }, { cards: bad }).cards).toBe('ass')
    expect(applyEdits({ ...cur, cards: 'off' }, { hook: 'x' }).cards).toBe('off')
  })

  it('takes a call to action up to 40 characters, empty or null resets it', async () => {
    const store = createStore(path.join(await tempRoot(), 'p'))
    const cur = { ...(await store.create('C', 'justcut')), cta: 'Folg mir' }
    expect(applyEdits(cur, { cta: '  Schreib JA  ' }).cta).toBe('Schreib JA')
    expect(applyEdits(cur, { cta: 'x'.repeat(60) }).cta).toHaveLength(40)
    expect(applyEdits(cur, { cta: '' }).cta).toBeUndefined()
    expect(applyEdits(cur, { cta: null }).cta).toBeUndefined()
    expect(applyEdits(cur, { cta: 5 }).cta).toBe('Folg mir')
    expect(applyEdits(cur, { hook: 'x' }).cta).toBe('Folg mir')
  })

  it('takes the orientation only as portrait or landscape', async () => {
    const store = createStore(path.join(await tempRoot(), 'p'))
    const cur = await store.create('O', 'anonym')
    expect(applyEdits(cur, { orientation: 'landscape' }).orientation).toBe('landscape')
    expect(applyEdits({ ...cur, orientation: 'landscape' }, { orientation: 'portrait' }).orientation).toBe('portrait')
    for (const bad of ['quer', '', null, 1, true]) expect(applyEdits({ ...cur, orientation: 'landscape' }, { orientation: bad }).orientation).toBe('landscape')
    expect(applyEdits(cur, { hook: 'x' }).orientation).toBeUndefined()
  })

  it('never picks a music track on its own', async () => {
    const store = createStore(path.join(await tempRoot(), 'p'))
    const cur = await store.create('M', 'anonym')
    expect(cur.music ?? null).toBeNull()
    expect(applyEdits(cur, { hook: 'x', sfx: true }).music).toBeNull()
    expect(applyEdits(cur, { music: '' }).music).toBeNull()
  })

  it('accepts stock clip ids as pool and B-roll, drops ones that would leave the stock folder', async () => {
    const store = createStore(path.join(await tempRoot(), 'p'))
    const cur = { ...(await store.create('S', 'anonym')), sentences: [
      { id: 'v:0', sourceId: 'v', start: 0, end: 1, text: 'A', brollId: null, auto: true, dropped: false },
      { id: 'v:1', sourceId: 'v', start: 1, end: 2, text: 'B', brollId: null, auto: true, dropped: false },
    ] }
    const long = `stock:${'a'.repeat(190)}.mp4`
    const next = applyEdits(cur, {
      anonym: { voiceoverId: 'v', poolIds: ['drive1', 'stock:pexels 1.mp4', 'stock:../x.mp4', 'stock:a/b.mp4', long] },
      sentences: [{ id: 'v:0', brollId: 'stock:pexels 2.mp4', auto: false }, { id: 'v:1', brollId: String.raw`stock:..\x.mp4`, auto: false }],
    })
    expect(next.anonym.poolIds).toEqual(['drive1', 'stock:pexels 1.mp4', long])
    expect(next.sentences.map((r) => r.brollId)).toEqual(['stock:pexels 2.mp4', null])
  })

  it('keeps a past mark only as brollMark: past on a row that has a B-roll', async () => {
    const store = createStore(path.join(await tempRoot(), 'p'))
    const row = (id: string) => ({ id, sourceId: 't', start: 0, end: 1, text: id, brollId: null, auto: true, dropped: false })
    const cur = { ...(await store.create('M', 'justcut')), sentences: [row('t:0'), row('t:1'), row('t:2')] }
    const next = applyEdits(cur, { sentences: [
      { id: 't:0', brollId: 'c1', auto: false, brollMark: 'past' },
      { id: 't:1', brollId: null, auto: true, brollMark: 'past' },
      { id: 't:2', brollId: 'c2', auto: false, brollMark: 'alt' },
    ] })
    expect(next.sentences.map((r) => r.brollMark)).toEqual(['past', undefined, undefined])
    expect(applyEdits(next, { sentences: [{ id: 't:0', brollId: 'c1', auto: false }] }).sentences[0].brollMark).toBeUndefined()
  })

  it('takes caption hide ranges as [start, end] pairs, keeps them when the body says nothing', async () => {
    const store = createStore(path.join(await tempRoot(), 'p'))
    const cur = await store.create('H', 'justcut')
    const next = applyEdits(cur, { captions: { enabled: true, position: 'lower', hide: [[0, 1.95], [5, 4], [-1, 2], [3, 'x'], [6.5, 8]] } })
    expect(next.captions.hide).toEqual([[0, 1.95], [6.5, 8]])
    expect(applyEdits(next, { captions: { enabled: true, position: 'lower' } }).captions.hide).toEqual([[0, 1.95], [6.5, 8]])
    expect(applyEdits(next, { captions: { enabled: true, position: 'lower', hide: null } }).captions.hide).toBeUndefined()
    expect(applyEdits(next, { captions: { enabled: true, position: 'lower', hide: [] } }).captions.hide).toBeUndefined()
  })

  it('takes a caption style preset by name; null resets to classic, unknown or missing keeps it', async () => {
    const store = createStore(path.join(await tempRoot(), 'p'))
    const cur = await store.create('C', 'anonym')
    const cap = (extra: Record<string, unknown>) => ({ captions: { enabled: true, position: 'lower', ...extra } })
    const styled = applyEdits(cur, cap({ style: 'anton-yellow-slide' }))
    expect(styled.captions.style).toBe('anton-yellow-slide')
    expect(applyEdits(styled, cap({ style: 'comic-sans' })).captions.style).toBe('anton-yellow-slide')
    expect(applyEdits(styled, cap({})).captions.style).toBe('anton-yellow-slide')
    expect(applyEdits(styled, cap({ style: null })).captions.style).toBeUndefined()
    expect(applyEdits(styled, cap({ style: 'classic' })).captions.style).toBe('classic')
  })

  it('makes file-safe slugs and stamps', () => {
    expect(slug('Mein erstes Video – Über Geld!')).toBe('mein-erstes-video-uber-geld')
    expect(slug('!!!')).toBe('video')
    expect(stamp(new Date(2026, 9, 15, 21, 5))).toBe('20261015-2105')
  })
})
