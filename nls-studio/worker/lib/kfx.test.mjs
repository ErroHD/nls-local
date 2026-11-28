import { test } from 'vitest'
import assert from 'node:assert/strict'
import { planKfx } from './kfx.mjs'

// builds word timings 0.3 s apart from a list of sentences
function script(list) {
  const words = []
  const sentences = []
  let t = 2
  for (const s of list) {
    const start = t
    for (const w of s.split(' ')) {
      words.push({ start: t, end: t + 0.25, text: w })
      t += 0.3
    }
    sentences.push({ start, end: t, text: s })
    t += 0.9
  }
  return { words, sentences, duration: t + 4 }
}

test('turn word, big number, percent, strike list and value word each get their K graphic', () => {
  const s = script([
    'Ich habe lange gewartet und nichts ist passiert dabei.',
    'Aber dann kam alles ganz anders als gedacht.',
    'Füller Satz eins zwei drei vier fünf sechs sieben acht.',
    'Füller Satz eins zwei drei vier fünf sechs sieben acht.',
    'Ich habe 10.000 Euro verloren in einem Monat.',
    'Füller Satz eins zwei drei vier fünf sechs sieben acht.',
    'Füller Satz eins zwei drei vier fünf sechs sieben acht.',
    'Du bekommst 100 Prozent Freiheit sofort.',
    'Füller Satz eins zwei drei vier fünf sechs sieben acht.',
    'Füller Satz eins zwei drei vier fünf sechs sieben acht.',
    'Ohne Kurse, kein Upsell, keine Ausreden mehr.',
    'Füller Satz eins zwei drei vier fünf sechs sieben acht.',
    'Füller Satz eins zwei drei vier fünf sechs sieben acht.',
    'Am Ende zählt nur deine Freiheit wirklich.',
    'Füller Satz eins zwei drei vier fünf sechs sieben acht.',
  ])
  const r = planKfx({ ...s, orientation: 'portrait', seed: 1, busy: [] })
  const types = r.scenes.map((x) => x.type)
  for (const t of ['giantWord', 'scrambleWord', 'splitHuge', 'strikeList', 'framedSerif']) assert.ok(types.includes(t), `${t} missing in ${types}`)
  const sh = r.scenes.find((x) => x.type === 'splitHuge')
  assert.ok(sh.words.some((w) => w.text === '100%'))
  assert.equal(r.scenes.find((x) => x.type === 'strikeList').items.length, 3)
  // nothing overlaps
  const sorted = [...r.scenes].sort((a, b) => a.start - b.start)
  for (let i = 1; i < sorted.length; i++) assert.ok(sorted[i].start >= sorted[i - 1].end, 'overlap')
  for (const f of r.sfx) assert.ok(Number.isFinite(f.gainDb) && f.t >= 0)
})

test('busy windows and the end of the video stay free', () => {
  const s = script(['Aber dann kam alles ganz anders als gedacht.', 'Aber das war erst der Anfang von allem.'])
  const r = planKfx({ ...s, orientation: 'portrait', seed: 1, busy: [[0, s.duration]] })
  assert.equal(r.scenes.length, 0)
})
