import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { expect, test } from 'vitest'
import { fitScore, photoFits, photoNeeds, tagsAllow } from './photofit.mjs'
import { listPool, pickSound } from './soundpool.mjs'
import { STORIES } from './viral.mjs'

const face = { x: 0.4, y: 0.3, w: 0.2, h: 0.2 }

test('Benya 2026-11-30: a bro text never goes on a photo of him alone', () => {
  const pov = STORIES.find((s) => s.id === 'pov-idee').texts[0]
  const n = photoNeeds(pov)
  expect(n.minFaces).toBe(2)
  expect(photoFits(n, { tags: ['night', 'selfie'] }, [face])).toBe(false) // his selfie, one face
  expect(photoFits(n, undefined, [face])).toBe(false) // unknown photo, one face
  expect(photoFits(n, { tags: ['bro', 'night'] }, [face])).toBe(false) // the tag alone is not enough, two faces must be seen
  expect(photoFits(n, undefined, [face, { ...face, x: 0.1 }])).toBe(true) // two faces found
})

test('a plain quote needs him in the picture, never a screenshot or money shot', () => {
  const n = photoNeeds('Wie kann es unrealistisch sein, wenn es jemand schon hat?')
  expect(photoFits(n, { tags: ['sea', 'back'] }, [])).toBe(true)
  expect(photoFits(n, { tags: ['sea'] }, [])).toBe(false)
  expect(tagsAllow(n, { tags: ['screenshot'] })).toBe(false)
  expect(tagsAllow(n, { tags: ['lifestyle'], money: true })).toBe(false)
  expect(tagsAllow(n, { tags: ['lifestyle'], skip: 'Hand im Anschnitt' })).toBe(false)
})

test('night and work texts prefer matching photos', () => {
  const n = photoNeeds('Lieber keinen Schlaf für meine Ziele, anstatt nur von ihnen zu träumen.')
  expect(fitScore(n, { tags: ['night', 'laptop'] })).toBeGreaterThan(fitScore(n, { tags: ['sea', 'pool'] }))
})

test('every photo story can find some photo shape', () => {
  for (const s of STORIES.filter((x) => x.mode === 'photo')) expect(photoNeeds(s.texts[0]).minFaces).toBeLessThanOrEqual(2)
})

test('sound pot: own format folder first, shared root files too, tiny files out', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'pot-'))
  mkdirSync(path.join(root, 'Viral'))
  mkdirSync(path.join(root, 'Just Cut'))
  const big = Buffer.alloc(30_000)
  writeFileSync(path.join(root, 'Viral', 'a.mp3'), big)
  writeFileSync(path.join(root, 'Viral', 'tiny.mp3'), Buffer.alloc(10))
  writeFileSync(path.join(root, 'Viral', 'notes.txt'), big)
  writeFileSync(path.join(root, 'Just Cut', 'j.wav'), big)
  writeFileSync(path.join(root, 'all.m4a'), big)
  mkdirSync(path.join(root, 'Alle'))
  writeFileSync(path.join(root, 'Alle', 'z.mp3'), big)
  const viral = listPool('viral', { roots: [root] }).map((f) => path.basename(f))
  expect(viral.sort()).toEqual(['a.mp3', 'all.m4a', 'z.mp3'])
  expect(listPool('justcut', { roots: [root] }).map((f) => path.basename(f))).toEqual(['j.wav', 'all.m4a', 'z.mp3'])
  expect(listPool('viral', { roots: [path.join(root, 'nope')] })).toEqual([])
})

test('sound pot: recently used sounds wait, empty pot gives null', () => {
  const files = ['/x/a.mp3', '/x/b.mp3', '/x/c.mp3']
  for (let s = 0; s < 20; s++) expect(pickSound(files, s, ['a.mp3', 'b.mp3'])).not.toBe('/x/a.mp3')
  expect(pickSound([], 3)).toBe(null)
  expect(pickSound(files, 1, [], files)).toBe(null)
})
