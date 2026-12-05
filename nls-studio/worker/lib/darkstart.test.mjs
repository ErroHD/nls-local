import { expect, test } from 'vitest'
import { darkStretches, sentencesOver } from './darkstart.mjs'

test('the dark start of a take is found, a dark night take is not', () => {
  const take = [...Array(16).fill(63), 80, 94, ...Array(40).fill(125)]
  expect(darkStretches(take)).toEqual([[0, 1.6]])
  expect(darkStretches(Array(50).fill(30))).toEqual([])
  expect(darkStretches([...Array(60).fill(40), ...Array(60).fill(125)])).toEqual([]) // 6 s dark scene: on purpose
  expect(darkStretches([...Array(2).fill(40), ...Array(40).fill(125)])).toEqual([]) // 0.2 s: too short to see
})

test('the sentences over a dark stretch get a clip', () => {
  const s = [{ id: 'a', start: 0, end: 1 }, { id: 'b', start: 1, end: 3 }, { id: 'c', start: 3, end: 5 }, { id: 'd', start: 1.2, end: 2, dropped: true }]
  expect(sentencesOver(s, [[1.5, 3.2]])).toEqual(['b', 'c'])
})
