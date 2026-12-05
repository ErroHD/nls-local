import { describe, expect, test } from 'vitest'
import { comboKey, comboRow, firstFree, isComboClash, isMissingTable, legacyRows, othersOf, owners, takenCombos, withUsed } from './unique.mjs'
import { pickJustcut, rankVoices, usageCounts } from './select.mjs'
import { pickPhotos, pickSlideText } from './slideshow.mjs'
import { pickStory } from './viral.mjs'

describe('comboKey', () => {
  test('same main material and same clips in any order is the same video', () => {
    expect(comboKey('justcut', ['take1', 'c2', 'c1', 'c3'])).toBe(comboKey('justcut', ['take1', 'c3', 'c1', 'c2', 'c1']))
  })
  test('the main material keeps its place: swapping it with a clip is another video', () => {
    expect(comboKey('justcut', ['take1', 'c1'])).not.toBe(comboKey('justcut', ['c1', 'take1']))
  })
  test('format is part of the key, nothing gives an empty key', () => {
    expect(comboKey('viral', ['s1', 'c1'])).not.toBe(comboKey('slideshow', ['s1', 'c1']))
    expect(comboKey('viral', [])).toBe('')
    expect(comboKey('', ['a'])).toBe('')
  })
})

describe('takenCombos / owners', () => {
  const rows = [
    { id: 'j1', owner_email: 'a@x', format: 'slideshow', status: 'fertig', source_ids: ['t1', 'p1', 'p2'] },
    { id: 'j2', owner_email: 'b@x', format: 'slideshow', status: 'fehler', source_ids: ['t2', 'p1'] },
    { id: 'j3', owner_email: 'b@x', format: 'viral', status: 'laeuft', source_ids: ['s1', 'c1'], combo: 'viral:stored' },
  ]
  test('legacy rows count by their source_ids, stored combos as stored, failed jobs release theirs', () => {
    const t = takenCombos(rows)
    expect(t.has(comboKey('slideshow', ['t1', 'p2', 'p1']))).toBe(true)
    expect(t.has(comboKey('slideshow', ['t2', 'p1']))).toBe(false)
    expect(t.has('viral:stored')).toBe(true)
    expect(takenCombos(rows, 'j1').has(comboKey('slideshow', ['t1', 'p1', 'p2']))).toBe(false)
  })
  test('othersOf counts other people only, for main material only', () => {
    const counts = usageCounts(rows, 'a@x', 'none')
    expect(othersOf(counts, 't1')).toBe(0) // a's own text
    expect(othersOf(counts, 's1')).toBe(1) // b's story
    expect(othersOf(counts, 'c1')).toBe(0) // a clip is never "main"
    expect(othersOf(usageCounts(rows, 'b@x'), 't1')).toBe(1)
    expect(owners(rows).main.get('t2')).toBeUndefined() // failed job
  })
})

describe('ranking puts other people\'s material last', () => {
  const rows = [
    { id: 'j1', owner_email: 'b@x', format: 'justcut', source_ids: ['take1'] },
    { id: 'j2', owner_email: 'a@x', format: 'justcut', source_ids: ['take2'] },
  ]
  const lib = ['take1', 'take2', 'take3'].map((id) => ({ id, kind: 'video' }))
  test('fresh first, then own, then another person\'s', () => {
    for (let s = 0; s < 10; s++) {
      const { ranked } = pickJustcut(lib, usageCounts(rows, 'a@x'), () => s / 10)
      expect(ranked).toEqual(['take3', 'take2', 'take1'])
    }
  })
  test('voiceovers: never one another person got while any other is there, even if heard long ago', () => {
    const voices = ['v1', 'v2'].map((id) => ({ id, kind: 'audio' }))
    const counts = usageCounts([{ id: 'x', owner_email: 'b@x', source_ids: ['v2'] }, { id: 'y', owner_email: 'a@x', source_ids: ['v1'] }], 'a@x')
    expect(rankVoices(voices, counts).map((v) => v.id)).toEqual(['v1', 'v2'])
  })
  test('viral: a story another person got is skipped while others are free', () => {
    const stories = [{ id: 's1', mode: 'cuts' }, { id: 's2', mode: 'cuts' }, { id: 's3', mode: 'cuts' }]
    for (let seed = 1; seed < 40; seed++) expect(pickStory(seed, {}, { stories, taken: new Set(['s1', 's2']), gen: 0 }).id).toBe('s3')
    // all taken: still a story (the combination guard keeps the video itself unique)
    expect(pickStory(5, {}, { stories, taken: new Set(['s1', 's2', 's3']), gen: 0 })).not.toBeNull()
  })
})

describe('firstFree / errors', () => {
  test('skips taken combinations, gives up after the tries', () => {
    const taken = new Set([comboKey('slideshow', ['t', 'p0'])])
    expect(firstFree('slideshow', taken, (i) => ({ ids: ['t', `p${i}`] })).ids).toEqual(['t', 'p1'])
    expect(firstFree('slideshow', taken, () => ({ ids: ['t', 'p0'] }), 3)).toBeNull()
  })
  test('recognises the primary-key clash and a missing table', () => {
    expect(isComboClash(new Error('Supabase 409: duplicate key value violates unique constraint "studio_used_combos_pkey"'))).toBe(true)
    expect(isComboClash(new Error('Supabase 409: insert or update violates foreign key constraint'))).toBe(false)
    expect(isComboClash(new Error('Supabase 500: timeout'))).toBe(false)
    expect(isMissingTable(new Error("Supabase 404: Could not find the table 'public.studio_used_combos' in the schema cache"))).toBe(true)
    expect(isMissingTable(new Error('Supabase 404: Could not find the function public.studio_used_material(who) in the schema cache'))).toBe(true)
    expect(isMissingTable(new Error('Supabase 500: timeout'))).toBe(false)
  })
})

/**
 * The worker's slideshow loop (processSlideshow) for many people ordering a full day each, on a small bank:
 * no combination is ever handed out twice, and while fresh texts exist nobody gets a text another person had.
 */
describe('simulation: 5 people x 25 slideshows on a small bank', () => {
  const texts = Array.from({ length: 30 }, (_, i) => ({ id: `t${i}`, kind: 'viral', slides: ['a', 'b', 'c'] }))
  const fotos = Array.from({ length: 12 }, (_, i) => ({ id: `p${i}`, kind: 'image' }))
  const people = ['a@x', 'b@x', 'c@x', 'd@x', 'e@x']

  test('every video is unique, texts stay with one person until the bank runs out', () => {
    const rows = []
    let n = 0
    for (let round = 0; round < 25; round++) {
      for (const who of people) {
        const id = `j${n++}`
        const counts = usageCounts(rows, who, id)
        let got = null
        for (let k = 0; k < 12 && !got; k++) {
          const text = pickSlideText(texts, counts, n * 31 + 7, Math.floor(k / 3))
          const photoIds = pickPhotos(fotos, text.slides.length, counts, n * 17 + 1 + k * 7919)
          const key = comboKey('slideshow', [text.id, ...photoIds])
          if (!counts.combos.has(key)) got = { text, photoIds, key }
        }
        expect(got).not.toBeNull()
        rows.unshift({ id, owner_email: who, format: 'slideshow', status: 'fertig', source_ids: [got.text.id, ...got.photoIds], combo: got.key })
      }
    }
    const keys = rows.map((r) => r.combo)
    expect(new Set(keys).size).toBe(keys.length)
    // the first 30 videos use 30 different texts: no text reached a second person before the bank was used up
    const first = rows.slice(-30).map((r) => r.source_ids[0])
    expect(new Set(first).size).toBe(30)
  })
})

describe('permanent record (studio_used_combos)', () => {
  test('comboRow / legacyRows: one row per combination, failed jobs left out', () => {
    const job = { id: 'j1', owner_email: 'a@x', format: 'slideshow' }
    expect(comboRow(job, ['t1', 'p2', 'p1'])).toEqual({ combo: comboKey('slideshow', ['t1', 'p1', 'p2']), owner_email: 'a@x', format: 'slideshow', main: 't1', source_ids: ['t1', 'p2', 'p1'], job_id: 'j1' })
    const rows = legacyRows([
      { ...job, status: 'fertig', source_ids: ['t1', 'p1'] },
      { id: 'j2', owner_email: 'b@x', format: 'slideshow', status: 'fertig', source_ids: ['t1', 'p1'] },
      { id: 'j3', owner_email: 'b@x', format: 'slideshow', status: 'fehler', source_ids: ['t9'] },
      { id: 'j4', owner_email: 'b@x', format: 'slideshow', status: 'wartet', source_ids: [] },
    ])
    expect(rows.map((r) => r.job_id)).toEqual(['j1'])
  })
  test('material of another person stays taken after their job rows were cleaned up', () => {
    const counts = withUsed(usageCounts([], 'a@x'), [{ material: 'take1', others: 2, mine: 0 }, { material: 'take2', others: 0, mine: 3 }])
    expect(othersOf(counts, 'take1')).toBe(2)
    expect(othersOf(counts, 'take2')).toBe(0)
    const lib = ['take1', 'take2', 'take3'].map((id) => ({ id, kind: 'video' }))
    expect(pickJustcut(lib, counts, () => 0.5).ranked).toEqual(['take3', 'take2', 'take1'])
  })

  /** 14 days of 3 people x 10 slideshows, with the 7-day cleanup deleting job rows: no combination ever repeats. */
  test('simulation across the 7-day cleanup', () => {
    const texts = Array.from({ length: 40 }, (_, i) => ({ id: `t${i}`, kind: 'viral', slides: ['a', 'b', 'c'] }))
    const fotos = Array.from({ length: 10 }, (_, i) => ({ id: `p${i}`, kind: 'image' }))
    const table = new Map() // combo -> row, never cleaned
    let rows = [] // job rows, cleaned after 7 days
    const given = []
    let n = 0
    for (let dayNo = 0; dayNo < 14; dayNo++) {
      rows = rows.filter((r) => dayNo - r.day < 7)
      for (let k = 0; k < 10; k++) {
        for (const who of ['a@x', 'b@x', 'c@x']) {
          const id = `j${n++}`
          const used = [...new Set([...table.values()].map((r) => r.main))].map((material) => {
            const mine = [...table.values()].filter((r) => r.main === material && r.owner_email === who).length
            const others = new Set([...table.values()].filter((r) => r.main === material && r.owner_email !== who).map((r) => r.owner_email)).size
            return { material, others, mine }
          })
          const counts = withUsed(usageCounts(rows, who, id), used)
          let got = null
          for (let t = 0; t < 12 && !got; t++) {
            const text = pickSlideText(texts, counts, n * 31 + 7, Math.floor(t / 3))
            const photoIds = pickPhotos(fotos, 3, counts, n * 17 + 1 + t * 7919)
            const key = comboKey('slideshow', [text.id, ...photoIds])
            if (!counts.combos.has(key) && !table.has(key)) got = { ids: [text.id, ...photoIds], key }
          }
          expect(got).not.toBeNull()
          table.set(got.key, comboRow({ id, owner_email: who, format: 'slideshow' }, got.ids, got.key))
          rows.unshift({ id, owner_email: who, format: 'slideshow', status: 'fertig', source_ids: got.ids, day: dayNo })
          given.push(got.key)
        }
      }
    }
    expect(new Set(given).size).toBe(given.length)
    expect(given.length).toBe(420)
  })
})
