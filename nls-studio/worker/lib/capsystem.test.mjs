import { describe, it, expect } from 'vitest'
import { capSystem, pickCapSystem, CAP_SYSTEMS } from './caption-fx.mjs'

const cap = { type: 'wordCluster', caption: true, start: 1, end: 3, key: 2, words: [['ich', 1], ['war', 1.2], ['wirklich', 1.4], ['erfolgreich', 1.9], ['mit', 2.3], ['meinem', 2.4], ['Business', 2.6]] }
describe('caption systems', () => {
  it('box and serif keep the captions, mark the key word', () => {
    expect(capSystem([cap], 'box')[0]).toMatchObject({ keyBox: true, start: 1, end: 3 })
    expect(capSystem([cap], 'serif')[0]).toMatchObject({ keySerif: true, upper: false })
  })
  it('punch splits into word beats inside the caption, short words ride along', () => {
    const p = capSystem([cap], 'punch')
    expect(p.map((x) => x.words.map((w) => w[0]).join(' '))).toEqual(['ich war', 'wirklich', 'erfolgreich', 'mit meinem', 'Business'])
    expect(p[0].start).toBeGreaterThanOrEqual(1)
    expect(p.at(-1).end).toBe(3)
    for (let i = 1; i < p.length; i++) expect(p[i].start).toBeGreaterThanOrEqual(p[i - 1].end - 0.001)
    expect(p[1].key).toBe(0)
    expect(p[0].key).toBe(-1)
  })
  it('three videos in a row get three systems', () => {
    const seen = []
    for (let i = 0; i < 3; i++) seen.push(pickCapSystem(11 + i * 5, seen))
    expect(new Set(seen).size).toBe(3)
    expect(seen.every((x) => CAP_SYSTEMS.includes(x))).toBe(true)
  })
})
