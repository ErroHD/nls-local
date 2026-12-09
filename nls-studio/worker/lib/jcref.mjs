// Clean Just Cut after Erik's reference (2026-12-08, TikTok ZGd4yRpva, "so sieht ein gutes Beispiel aus"):
// only the speaker and a few calm full-screen cards, no b-roll clips. Besides the planned graphics, a said figure
// with a unit ("10 Stunden") becomes the light number card and one short punchline types in on a colour screen with
// its last word big ("ihr werdet nicht von heute auf morgen / reichen,"). The captions step aside under a card.

import { openAmount } from './moneyfx.mjs'
import { DELTA, gainFor } from './sfx-levels.mjs'

const r2 = (x) => Math.round(x * 100) / 100
const clean = (w) => String(w ?? '').replace(/[„“"»«()]/g, '').trim()
const bare = (w) => clean(w).replace(/[.,!?;:]+$/, '')
const FUNC = /^(und|oder|aber|dass|weil|wenn|dann|also|der|die|das|den|dem|des|ein|eine|einen|einem|einer|ich|du|er|sie|es|wir|ihr|mir|mich|dir|dich|ist|sind|war|hat|habe|haben|mal|halt|ja|nein|so|auch|noch|schon|nur|doch|eben|man|zu|mit|von|für|auf|in|an|im|am|um|bei|nach|vor|wie|was|wer|hier|da|jetzt|einfach|eigentlich|quasi|gesagt|genau|okay|ok)$/i
const WORDN = { zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, zwölf: 12, zwanzig: 20, dreißig: 30, hundert: 100 }
const STAT = /(?<![\d,.-])(\d{1,4}|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn|zwölf|zwanzig|dreißig|hundert)\s+(Stunden|Minuten|Tage|Tagen|Wochen|Monate|Monaten|Jahre|Jahren|Kunden|Videos|Follower|Leute|Leuten|Mitarbeiter|Calls|Termine|Gespräche)\b(?![\s-]*(€|euro))/i
const PUNCH = /von heute auf morgen|über nacht|die wahrheit ist|das geheimnis|der unterschied|merk dir|niemand|keiner|am ende|im endeffekt|ehrlich gesagt|das problem|der grund|nie wieder|jeden tag|immer|nie\b|nicht\b/i
// the colour screens: the reference blue first, then calm darker / warmer ones (one per video, never loud)
export const PUNCH_SKINS = [
  { name: 'blau', from: '#1F4FCC', mid: '#3F74D8', to: '#8FC0EA' },
  { name: 'navy', from: '#0E1A33', mid: '#1C3360', to: '#4F6E9E' },
  { name: 'graphit', from: '#141414', mid: '#2A2A2C', to: '#5A5A5E' },
  { name: 'espresso', from: '#1E140D', mid: '#3B2A1C', to: '#8A6B4A' },
]

/** A said figure with a unit: { n, unit, kicker, t } or null. */
export function statOf(sent) {
  const m = String(sent.text).match(STAT)
  if (!m) return null
  const n = Number(m[1]) || WORDN[m[1].toLowerCase()]
  if (!(n >= 2)) return null
  const unit = (m[2].charAt(0).toUpperCase() + m[2].slice(1)).replace(/(Tagen|Monaten|Jahren|Leuten)$/i, (x) => x.slice(0, -1))
  const time = /stunden|minuten|tage|wochen|monate|jahre/i.test(unit)
  const at = sent.words.find((w) => bare(w.w).toLowerCase() === m[1].toLowerCase())?.s
  return at == null ? null : { n, unit, kicker: time ? 'Zeit' : '', t: at }
}

/** How well a sentence works as the typed punchline (0 = not at all). */
export function punchScore(sent) {
  const ws = sent.words
  const last = bare(ws.at(-1)?.w ?? '')
  if (ws.length < 4 || ws.length > 10 || sent.e - sent.s > 4.2 || last.length < 4 || FUNC.test(last) || /\d/.test(sent.text)) return 0
  // a whole sentence only ("… wenn ich nicht vorhabe," stood as a punchline, 2026-12-08)
  if (!/[.!?]$/.test(String(ws.at(-1)?.w ?? ''))) return 0
  let k = 1
  if (PUNCH.test(sent.text)) k += 2
  if (/[.!]$/.test(String(ws.at(-1)?.w ?? ''))) k += 0.5
  return k
}

/**
 * The graphics look of a video (Erik 2026-12-08: "mal solche Videos, mal solche"): 'ref' = mostly the reference
 * graphics (phone hook, number card, typed punchlines, big word, comment phone), the planned graphics only where they
 * leave room; 'mix' = the planned graphics with a few reference cards; 'lib' = the planned graphics, one number card.
 */
export const GFX_LOOKS = ['ref', 'mix', 'lib']

/**
 * Erik's recipe book (2026-12-09: "wo ich gesagt habe, das ist gut ... genauso nachmachen, um Variationen einzuführen
 * ... nicht nur eine Sache"): every Just Cut takes a whole look he approved, another one than the last videos, so his
 * accounts never look alike (TikTok limits sameness). gfx = the graphics look, caps = the caption family (type | lux |
 * classic) or one style id. New approved looks go here with their source.
 */
export const JC_RECIPES = [
  { id: 'referenz', gfx: 'ref', caps: 'type', from: 'TikTok ZGd4yRpva, Erik 08.12.: "so sollst du\'s immer nachmachen"' },
  { id: 'bibliothek-warm', gfx: 'lib', caps: 'lux', from: 'TikTok ZGd4mqU1u, Erik 08.12.: "super ... genau so was weiter"' },
  { id: 'luxus-clean', gfx: 'mix', caps: 'lux', from: 'Erik 07.12.: cleane luxuriöse Untertitel, nur ab und zu Grafiken' },
  { id: 'joseph-serif', gfx: 'mix', caps: 'serif', from: 'Erik 17.11.: "Das will ich genauso haben" (Payoff-Wort Playfair)' },
  { id: 'referenz-luxus', gfx: 'ref', caps: 'lux', from: 'Referenz-Grafiken (08.12.) + Luxus-Untertitel (07.12.)' },
  { id: 'bibliothek-getippt', gfx: 'lib', caps: 'type', from: 'Bibliothek-Look (08.12.) + getippte Untertitel (08.12.)' },
  { id: 'bibliothek-klassisch', gfx: 'lib', caps: 'classic', from: 'Bibliothek-Look (08.12.) + klassische Untertitel (17.11.)' },
  { id: 'mix-getippt', gfx: 'mix', caps: 'type', from: 'ruhige Grafiken (07.12.) + getippte Untertitel (08.12.)' },
]
/** The recipe for this video: forced by JC_RECIPE, else one of the two shown longest ago (pick: pickFresh). */
export function pickRecipe(recent = [], seed = 1, pick, env = process.env) {
  const forced = JC_RECIPES.find((r) => r.id === env.JC_RECIPE)
  if (forced) return forced
  // all of them come in turn: only the two shown longest ago (or never) are open
  const id = pick(JC_RECIPES.map((r) => r.id), recent, seed, JC_RECIPES.length - 2, 'jcRecipe')
  return JC_RECIPES.find((r) => r.id === id) ?? JC_RECIPES[0]
}
const LIMITS = {
  ref: (dur) => ({ max: Math.max(4, Math.round(dur / 14)), punch: dur > 75 ? 2 : 1, big: dur > 75 ? 2 : 1 }),
  mix: (dur) => ({ max: Math.max(3, Math.round(dur / 18)), punch: 1, big: 1 }),
  lib: () => ({ max: 1, punch: 0, big: 0 }),
}
// the one big word ("GUTE"): said words with weight of their own, never a filler
const STRONG = /^(gute?n?|krass\w*|simpel|kostenlos\w*|freiheit|disziplin|geduld|ergebnisse?|skills?|system|business|kunden|profitabel|langfristig|nachweislich|beweis|unternehmen|marketing|vertrieb|closing|setting)$/i
// never inside a filler ("auf jeden Fall", "ganz ehrlich")
const FILLER = /auf jeden fall|ganz ehrlich|was auch immer|oder so/i

/**
 * The anchors of the reference look, placed before anything else ('ref' and 'mix'): the 3D phone counting up to the
 * amount said in the first seconds (the hook) and the comment phone on the call ("kommentiere ... WORT").
 */
export function anchorCards(sentences, { dur, look = 'mix', allow = () => true, parseAmount = null, seed = 1, accent } = {}) {
  if (look === 'lib') return []
  const out = []
  if (parseAmount) {
    for (const s of sentences.filter((x) => x.s < 6)) {
      const a = openAmount(s.text, parseAmount)
      const at = a && s.words.find((w) => /\d|stellig/i.test(w.w))?.s
      if (!a || at == null || at > 6.5) continue
      const t0 = r2(Math.max(0.25, at - 0.55))
      const t1 = r2(Math.min(dur - 1, at + 2.3))
      if (t1 - t0 < 1.8 || !allow(t0, t1)) break
      out.push({ type: 'moneyShow', box: 'phone', start: t0, end: t1, v0: 0, v1: a.value, tc: 0.2, te: r2(at - t0 + 0.1), label: 'Umsatz', seed, refCard: true, anchor: true })
      break
    }
  }
  const com = [...sentences].reverse().find((x) => x.s > dur * 0.5 && /kommentier/i.test(x.text))
  const word = com?.text.match(/kommentier\w*\s+(?:(?:dafür|einfach|mal|unten|jetzt|hier|das|wort|mir|gerne)\s+)*["„]?(\p{L}{3,})/iu)?.[1]
  if (com && word && !/^(und|dann|oder|unter|unten|bitte)$/i.test(word)) {
    const k = com.words.find((w) => /^kommentier/i.test(w.w))
    const t0 = r2(Math.max(com.s, (k?.s ?? com.s) - 0.1))
    const t1 = r2(Math.min(dur - 0.05, t0 + 3.4))
    if (t1 - t0 >= 2.4) out.push({ type: 'ctaPhone', start: t0, end: t1, word, title: 'Kommentiere', accent: accent || '#E8B04A', refCard: true, anchor: true })
  }
  return out
}

/**
 * The reference cards between the planned graphics. busy: [[t0, t1]] of the graphics already there. Returns scenes
 * (statCard / bigWord / blueType) at least `gap` s from everything else, never in the first 3 s or the last 2 s.
 */
export function refCards(sentences, { dur, busy = [], seed = 1, gap = 2.5, look = 'mix', allow = () => true } = {}) {
  const lim = (LIMITS[look] ?? LIMITS.mix)(dur)
  const taken = busy.map(([a, b]) => [a, b])
  // allow: never over his proof (a card covers the whole frame; the worker passes: his face is in the picture)
  const free = (a, b) => a >= 3 && b <= dur - 2 && allow(a, b) && taken.every(([x, y]) => b + gap <= x || a >= y + gap)
  const out = []
  // a figure with a unit (at most one): the light card from the word on
  for (const s of sentences) {
    const st = statOf(s)
    if (!st) continue
    const a = r2(Math.max(0, st.t - 0.08))
    const b = r2(a + 2.0)
    if (!free(a, b)) continue
    out.push({ type: 'statCard', start: a, end: b, n: st.n, unit: st.unit, kicker: st.kicker, face: 'inter', y: 0.46, refCard: true })
    taken.push([a, b])
    break
  }
  const skin = PUNCH_SKINS[(Number(seed) >>> 0) % PUNCH_SKINS.length]
  // the big word: on the screen colour of the video, from the word on, 1.5 s
  const bigs = sentences.flatMap((s) => s.words.filter((w, i) => STRONG.test(bare(w.w)) && bare(w.w).length >= 4 && !FILLER.test(s.words.slice(Math.max(0, i - 2), i + 2).map((x) => x.w).join(' '))).map((w) => ({ w, s })))
  const r = (Number(seed) >>> 0) % 7
  for (let i = 0, n = 0; i < bigs.length && n < lim.big && out.length < lim.max; i++) {
    const { w } = bigs[(i + r) % bigs.length]
    const a = r2(Math.max(0, w.s - 0.06))
    const b = r2(a + 1.5)
    if (!free(a, b) || out.some((x) => x.type === 'bigWord' && Math.abs(x.start - a) < 15)) continue
    out.push({ type: 'bigWord', start: a, end: b, word: bare(w.w), from: skin.from, mid: skin.mid, to: skin.to, refCard: true })
    taken.push([a, b])
    n++
  }
  // the punchlines, best first, typed as they are said
  const cands = sentences.map((s) => ({ s, k: punchScore(s) })).filter((x) => x.k >= 2.5).sort((a, b) => b.k - a.k || a.s.s - b.s.s)
  for (const { s } of cands) {
    if (out.length >= lim.max || out.filter((x) => x.type === 'blueType').length >= lim.punch) break
    const a = r2(Math.max(0, s.s - 0.1))
    const b = r2(Math.min(dur - 0.05, s.e + 0.7))
    if (!free(a, b)) continue
    out.push({ type: 'blueType', start: a, end: b, words: s.words.map((w) => [clean(w.w), r2(Math.max(0, w.s - a))]), from: skin.from, mid: skin.mid, to: skin.to, face: 'inter', y: 0.42, refCard: true })
    taken.push([a, b])
  }
  return out.sort((a, b) => a.start - b.start)
}

/** Captions step aside under a full-screen card: cut short before it, the ones inside it dropped. */
export function capsAround(scenes, cards) {
  if (!cards.length) return scenes
  const out = []
  for (const x of scenes) {
    if (!x.caption) {
      out.push(x)
      continue
    }
    const hit = cards.find((c) => x.start < c.end && x.end > c.start)
    if (!hit) {
      out.push(x)
      continue
    }
    if (x.start < hit.start - 0.3) out.push({ ...x, end: r2(hit.start - 0.02) })
  }
  return out
}

/** The sounds of the cards: a soft whoosh into each; the phone dings when the amount lands, the comment phone types. */
export function refCardSfx(cards, dir) {
  const out = []
  const add = (t, name, kind, maxDur) => {
    const file = `${dir}/${name}`
    out.push({ t: r2(Math.max(0, t)), file, gainDb: gainFor(file, DELTA[kind] + 1), maxDur, duck: true, family: kind })
  }
  for (const c of cards) {
    add(c.start - 0.12, 'Woosh.WAV', 'whoosh', 0.6)
    if (c.type === 'moneyShow') add(c.start + Number(c.te ?? 1), 'ding_g5.wav', 'chime', 0.8)
    if (c.type === 'ctaPhone') add(c.start + 0.35, 'Mac Typing.WAV', 'typing', 0.9)
  }
  return out.sort((a, b) => a.t - b.t)
}
