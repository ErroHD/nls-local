// Storytelling planner for the trained K graphics (worker/motion/scenes/ref-k.js, SPEC-1zu1 §5.2):
// giantWord on turns, scrambleWord on the biggest number, splitHuge on percentages, strikeList on
// negated lists of 3+, giantCard on shout words, iconTile on money/price phrases, framedSerif on a
// value word, flashBurst at section changes. Everything is timed from the word timestamps, never on
// top of other graphics (busy), at most one K moment per `gap` seconds.
import { rng } from './broll.mjs'
import { gainFor, DELTA, ERIK_SOUNDS } from './sfx-levels.mjs'

const r3 = (x) => Math.round(x * 1000) / 1000
const bare = (w) => String(w || '').replace(/[„“"«»]/g, '').replace(/^[^\p{L}\p{N}%€]+|[^\p{L}\p{N}%€]+$/gu, '')
const THUMP = `${ERIK_SOUNDS}/cut_hit_punch.wav`
const SWISH = 'Shutter X Woosh.MP3'

const TURN = /^(aber|doch|trotzdem|jedoch|dennoch)$/i
const SHOUT = /^(ernsthaft|egal|genau|niemals|nie|alles|nichts|krass|wahnsinn|stopp|endlich|sofort|jetzt)$/i
const VALUE = /^(freiheit|unabhängigkeit|disziplin|familie|zeit|leben|erfolg|ruhe|selbstbewusstsein|vertrauen)$/i
const NEG = /^(kein\w*|ohne)$/i
const MONEY_WORD = /(€|\beuro\b|\bgeld\b|\bkurs(e|en)?\b|coaching|\bpreis|\bkostet?\b|\bkosten\b(?!los)|bezahl|investier|vermögen)/i
const BIG = /^(\d{1,3}(\.\d{3})+|\d{4,}|million\w*|milliard\w*|zehnfache\w*|hundertfache\w*)$/i

function wordsOf(s, all) {
  return all.filter((w) => w.start >= s.start - 0.05 && w.start < s.end - 0.01 && bare(w.text))
}

/** @param o { sentences, words, duration, orientation, seed, busy: [[t0,t1]], gap? } */
export function planKfx(o) {
  const rand = rng((o.seed ?? 1) ^ 0x6b3f1)
  const dur = Number(o.duration) || 0
  const all = (o.words || []).map((w) => ({ start: +w.start, end: +w.end, text: String(w.text) }))
  const busy = [...(o.busy || [])]
  const gap = o.gap ?? 9
  const scenes = []
  const sfx = []
  const hide = []
  const used = new Set()
  let last = -100
  const free = (a, b) => a > 1.5 && b < dur - 2.8 && a - last >= gap && !busy.some(([x, y]) => a < y + 0.35 && b > x - 0.35)
  const add = (scene, sound, full = true) => {
    scene.start = r3(scene.start)
    scene.end = r3(scene.end)
    if (!free(scene.start, scene.end)) return false
    scenes.push(scene)
    busy.push([scene.start, scene.end])
    if (full) hide.push([scene.start, scene.end])
    if (sound) sfx.push(sound)
    last = scene.start
    used.add(scene.type)
    return true
  }
  let side = rand() < 0.5 ? 'right' : 'left'
  let lastFlash = -100

  for (const s of o.sentences || []) {
    const ws = wordsOf(s, all)
    if (!ws.length) continue
    const first = ws[0]
    const texts = ws.map((w) => bare(w.text))

    // 1. turn word at the sentence start -> giant word over the footage (K1 "BUT")
    if (TURN.test(texts[0]) && ws.length > 2) {
      const t0 = first.start - 0.05
      const next = ws.slice(1, 3)
      const ok = add(
        {
          type: 'giantWord',
          start: t0,
          end: t0 + 1.2,
          text: texts[0].toUpperCase(),
          side: (side = side === 'right' ? 'left' : 'right'),
          wordsColor: '#ffffff',
          words: [{ text: next.map((w) => w.text).join(' '), t: r3(next[0].start), ...(o.orientation === 'portrait' ? { x: 0.08, y: 0.58, size: 0.075 } : { x: side === 'right' ? 0.6 : 0.08, y: 0.4, size: 0.09 }) }],
        },
        { t: r3(t0 + 0.03), file: THUMP, gainDb: gainFor(THUMP, DELTA.hit), maxDur: 0.35 },
      )
      if (ok) continue
    }

    // 2. the biggest number / "Million" -> scramble word with its neighbours as labels (K2 "BILLION")
    const bi = texts.findIndex((t) => BIG.test(t))
    if (bi >= 0 && !used.has('scrambleWord')) {
      const w = ws[bi]
      const before = ws.slice(Math.max(0, bi - 1), bi)
      const after = ws.slice(bi + 1, bi + 3)
      const t0 = (before[0] ?? w).start - 0.05
      const labels = [...before, ...after].map((x) => [bare(x.text).toUpperCase(), r3(x.start)]) // spread under the word by the scene
      if (add({ type: 'scrambleWord', start: t0, end: Math.max(w.end + 0.9, (after.at(-1)?.end ?? w.end) + 0.3), text: bare(w.text).toUpperCase(), t: r3(w.start), labels }, { t: r3(w.start + 0.55), file: THUMP, gainDb: gainFor(THUMP, DELTA.hit), maxDur: 0.35 })) continue
    }

    // 3. a percentage -> one huge word per card (K3 "FOR / 100% / FREE.")
    const pi = texts.findIndex((t, k) => /^\d{1,3}%$/.test(t) || (/^\d{1,3}$/.test(t) && /^prozent$/i.test(texts[k + 1] || '')))
    if (pi >= 0 && !used.has('splitHuge')) {
      const run = ws.slice(Math.max(0, pi - 1), pi + 2)
      const words = run.map((w, k) => {
        const tx = /^\d{1,3}$/.test(bare(w.text)) ? `${bare(w.text)}%` : bare(w.text).toUpperCase()
        return { text: tx, t: r3(w.start), bg: k === run.length - 1 ? 'blue' : 'white', ...(tx.endsWith('%') ? { strobe: 'flicker' } : {}) }
      }).filter((w) => !/^PROZENT$/.test(w.text))
      if (words.length >= 2 && add({ type: 'splitHuge', start: run[0].start - 0.05, end: run.at(-1).end + 0.45, words }, { t: r3(run[0].start - 0.08), file: SWISH, gainDb: gainFor(SWISH, DELTA.click), maxDur: 0.2 })) continue
    }

    // 4. negated list of 3+ -> one struck item per card (K3 "paid courses, / upsells, / bullsh*t")
    const items = []
    ws.forEach((w, k) => {
      if (!NEG.test(bare(w.text))) return
      const n = ws.slice(k + 1, k + 4).find((x) => /^\p{Lu}/u.test(bare(x.text)) || bare(x.text).length >= 5)
      if (n && !items.some((i) => i.w === n)) items.push({ w: n })
    })
    if (items.length >= 3 && !used.has('strikeList')) {
      const its = items.slice(0, 3).map((i, k) => ({ text: i.w.text.replace(/[.!?]$/, ','), t: r3(i.w.start - 0.05), bg: k % 2 ? 'white' : 'blue' }))
      if (add({ type: 'strikeList', start: its[0].t, end: items[Math.min(2, items.length - 1)].w.end + 0.8, items: its }, null)) continue
    }

    // 5. a one-word shout sentence -> giant card (K2 "ANYWAYS" / "RIGHT?")
    if (ws.length <= 2 && SHOUT.test(texts[0])) {
      const t0 = first.start - 0.05
      if (add({ type: 'giantCard', start: t0, end: Math.min(t0 + 0.75, first.end + 0.5), text: ws.map((w) => bare(w.text)).join(' ').toUpperCase() + (/[?!]$/.test(ws.at(-1).text) ? ws.at(-1).text.slice(-1) : ''), bg: rand() < 0.5 ? 'blue' : 'none' }, { t: r3(t0 + 0.03), file: THUMP, gainDb: gainFor(THUMP, DELTA.hit), maxDur: 0.35 })) continue
    }

    // 6. a price / money phrase -> icon tile with the phrase building word by word (K2 "$")
    if (MONEY_WORD.test(s.text) && ws.length >= 4 && ws.length <= 10 && !used.has('iconTile')) {
      // the phrase must fit one line under the tile: at most 6 words / 30 characters
      const run = []
      for (const w of ws) {
        if (run.length >= 6 || [...run, w].map((x) => x.text).join(' ').length > 30) break
        run.push(w)
      }
      if (run.length < 3) continue
      if (add({ type: 'iconTile', start: run[0].start - 0.05, end: run.at(-1).end + 0.5, icon: /kurs|coaching/i.test(s.text) ? 'dollar' : 'coin', bg: rand() < 0.5 ? 'blue' : 'white', words: run.map((w) => [w.text, r3(w.start)]) }, { t: r3(run[0].start - 0.081), file: `${ERIK_SOUNDS}/whoosh_fast_crisp.wav`, gainDb: gainFor('whoosh_fast_crisp.wav', DELTA.whoosh), maxDur: 0.3 })) continue
    }

    // 7. a value word -> serif italic word in a thin frame (K3 "Absolute"), once
    const vi = texts.findIndex((t) => VALUE.test(t))
    if (vi >= 0 && !used.has('framedSerif')) {
      const w = ws[vi]
      const lab = ws[vi + 1]
      if (add({ type: 'framedSerif', start: w.start - 0.08, end: w.end + 0.9, text: bare(w.text), wordAt: r3(w.start), ...(lab ? { label: { text: bare(lab.text).toLowerCase(), t: r3(lab.start) } } : {}) }, { t: r3(w.start - 0.18), file: `${ERIK_SOUNDS}/swipe_flick.wav`, gainDb: gainFor('swipe_flick.wav', DELTA.swish), maxDur: 0.3 })) continue
    }

    // 8b. nothing for 14 s+ -> the strongest noun of a short sentence as a giant word (keeps the K rhythm)
    if (first.start - last >= 14 && ws.length >= 3 && ws.length <= 9) {
      const nouns = ws.filter((w, k) => k > 0 && /^\p{Lu}\p{Ll}{4,}$/u.test(bare(w.text)))
      const n = nouns.sort((a, b) => bare(b.text).length - bare(a.text).length)[0]
      if (n) {
        const t0 = n.start - 0.06
        const ok = add(
          { type: 'giantWord', start: t0, end: Math.max(t0 + 1.1, n.end + 0.5), text: bare(n.text).toUpperCase(), side: (side = side === 'right' ? 'left' : 'right') },
          { t: r3(t0 + 0.03), file: THUMP, gainDb: gainFor(THUMP, DELTA.hit), maxDur: 0.35 },
        )
        if (ok) continue
      }
    }

    // 8. a section change (a pause of 0.7 s+ before the sentence) -> single-frame flash, ~1 per 25 s
    const prevEnd = all.filter((w) => w.end <= first.start).at(-1)?.end ?? 0
    if (first.start - prevEnd >= 0.7 && first.start - lastFlash >= 25 && first.start > 3 && first.start < dur - 3 && !busy.some(([x, y]) => first.start > x - 0.1 && first.start < y + 0.1)) {
      scenes.push({ type: 'flashBurst', start: r3(first.start - 0.04), end: r3(first.start + 0.05), n: 1, on: 1 / 30, alpha: 0.88 })
      sfx.push({ t: r3(first.start - 0.06), file: `${ERIK_SOUNDS}/whoosh_fast_crisp.wav`, gainDb: gainFor('whoosh_fast_crisp.wav', DELTA.whoosh), maxDur: 0.3 })
      lastFlash = first.start
    }
  }
  return { scenes: scenes.sort((a, b) => a.start - b.start), sfx, hide }
}
