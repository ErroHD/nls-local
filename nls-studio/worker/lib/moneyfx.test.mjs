import { expect, test } from 'vitest'
import { MONEY_AXES, moneyName, moneyScenes, nextMoney } from './moneyfx.mjs'

test('tens of thousands of money looks; never the box, counter or entrance of the last two', () => {
  const n = Object.values(MONEY_AXES).reduce((a, v) => a * v.length, 1)
  expect(n).toBeGreaterThan(10000)
  const seen = []
  for (let i = 0; i < 12; i++) seen.push(moneyName(nextMoney(11 + i * 7919, seen)))
  const ax = seen.map((s) => s.split('.').map(Number))
  for (let i = 1; i < ax.length; i++)
    for (const j of [i - 1, i - 2].filter((x) => x >= 0)) for (const k of [0, 1, 5]) expect(ax[i][k]).not.toBe(ax[j][k])
  expect(new Set(seen).size).toBe(12)
})

test("Erik's money inserts become moneyShow scenes with his times and values; the rest stays his", () => {
  const ins = [
    { kind: 'BalanceCard', t0: 0, t1: 3, v0: 259, v1: 2595, t_count: 0.25, t_end: 1.6, label0: 'KONTOSTAND', label1: 'HEUTE' },
    { kind: 'SlotNumber', t0: 5, t1: 7, text: '20.000 €', lock0: 5.6, sub: 'IM MONAT' },
    { kind: 'Stamp', t0: 9, t1: 10, text: 'SCAM' },
  ]
  const look = nextMoney(3)
  const r = moneyScenes(ins, look)
  expect(r.inserts.map((i) => i.kind)).toEqual(['Stamp'])
  // the card comes in 0.9 s before the count lands (never seconds ahead of the amount, Benya 2026-11-14)
  expect(r.scenes[0]).toMatchObject({ type: 'moneyShow', start: 0.7, end: 3, v0: 259, v1: 2595, label: 'HEUTE', box: look.box })
  expect(r.scenes[0].start + r.scenes[0].te).toBeCloseTo(1.6, 2)
  expect(r.scenes[1]).toMatchObject({ start: 5, end: 7, v1: 20000 })
})
