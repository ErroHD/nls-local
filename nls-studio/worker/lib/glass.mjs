// Apple-style liquid glass for storytelling (docs/video-style/rebuild/glass.md).
//   planGlass(o)                     -> glass scenes from the transcript (about one per 10 s, never over busy windows)
//   glassBlurFilter(scenes, o)       -> baseFilter(extraIndex) for compositeArgs / renderMotion: the video exactly
//                                       under each plate blurred, toned and masked to the plate's squircle
//   glassBlur(scenes, o)             -> { baseFilter, extraInputs } ready to spread into renderMotion
//   glassSfx(scenes, o)              -> light sounds for the entrances (150 Hz high-pass happens in motion.mjs)
// The overlay (worker/motion/scenes/glass.js) draws tint, rim, sheen and content; ffmpeg draws the frosted
// picture. Geometry and motion come from ONE place: NLS_GLASS in glass.js, evaluated here in a vm.
import { execFile } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { promisify } from 'node:util'
import vm from 'node:vm'
import { rng } from './broll.mjs'
import { probeVideo, segmentsOf } from './motion.mjs'
import { DELTA, ERIK_SOUNDS, gainFor } from './sfx-levels.mjs'

const run = promisify(execFile)

const box = {}
vm.runInNewContext(readFileSync(new URL('../motion/scenes/glass.js', import.meta.url), 'utf8'), box)
/** the shared core of glass.js (geom, motion, dy, scale, alpha, blurFade, points, spring, ...) */
export const GLASS = box.NLS_GLASS
export const GLASS_TYPES = new Set(GLASS.TYPES)

const plain = (x) => JSON.parse(JSON.stringify(x))
/** plate geometry at rest in stage px (short side 1080), identical to what the overlay draws */
export const glassGeom = (scene, stageW, stageH) => plain(GLASS.geom(scene, stageW, stageH))

const r3 = (x) => Math.round(x * 1000) / 1000
// times in ffmpeg expressions: 3 decimals for whole milliseconds, 5 when shifted by the overlay lead (13.3 ms)
const f3 = (x) => (Math.abs(x * 1000 - Math.round(x * 1000)) < 1e-6 ? Number(x).toFixed(3) : Number(x).toFixed(5))

// ------------------------------------------------------------------ planner

const bare = (w) =>
  String(w || '')
    .replace(/[„“"«»]/g, '')
    .replace(/^[^\p{L}\p{N}%€]+|[^\p{L}\p{N}%€]+$/gu, '')
const FILLER =
  /^(und|oder|aber|dann|denn|weil|dass|das|der|die|den|dem|des|ein|eine|einen|einem|ich|du|er|sie|es|wir|ihr|mir|mich|dir|dich|mal|halt|einfach|also|so|ja|nein|nicht|auch|noch|schon|nur|sehr|ganz|hier|da|wie|was|wenn|mit|von|zu|zum|zur|auf|in|im|an|am|für|bei|nach|vor|aus|ist|sind|war|hat|habe|hatte|wird|kann|muss|will|bist|bin|sein|haben|jetzt|heute|gestern|mein|meine|dein|deine|man|so|um|über|unter|durch|ohne|dieser|diese|dieses|doch|gerade|immer|wieder|mehr|viel|plötzlich|dann)$/i
const words = (t) => String(t || '').split(/\s+/).filter(Boolean)

// "80.000 €", "5000 Euro", "12k", "2,5 Millionen", "3.000 Euro". The number is anchored on both sides (never
// starts inside "2023"), and only a dot groups thousands: Whisper writes 5.000 or 5000, while a space joins two
// numbers ("Mit 25 500 Euro" is the age and the amount, not 25.500).
const MONEY = /(?<![\d.,])(\d{1,3}(?:\.\d{3})+|\d+(?:,\d+)?)(?![\d])\s*(k\b|tausend|mio\.?|millionen?|€|euro)(?:\s*(€|euro))?/gi
/** all money amounts of a text: [{ value, display, index }] */
export function amounts(text) {
  const out = []
  for (const m of String(text || '').matchAll(MONEY)) {
    let n = Number(m[1].replace(/\./g, '').replace(',', '.'))
    const unit = m[2].toLowerCase()
    if (unit === 'k' || unit === 'tausend') n *= 1000
    if (/^mio|^million/.test(unit)) n *= 1e6
    // "12 Tausend" without euro is still money in Benya's talks only when euro/€ follows or the unit is k
    if ((unit === 'tausend' || /^mio|^million/.test(unit)) && !m[3] && !/euro|€|umsatz|verdien|gewinn/i.test(text)) continue
    if (!Number.isFinite(n) || n <= 0) continue
    out.push({ value: Math.round(n), display: `${Math.round(n).toLocaleString('de-DE')} €`, index: m.index })
  }
  // "von 500 auf 8000 Euro": the first number shares the unit of the second
  const ft = String(text || '').match(/\bvon\s+(\d{1,3}(?:\.\d{3})+|\d+)(?![\d.,])\s+(?:auf|zu)\s+\S/i)
  if (out.length === 1 && ft && ft.index < out[0].index) {
    let n = Number(ft[1].replace(/\./g, ''))
    if (out[0].value >= 1000 && /k\b|tausend/i.test(text.slice(out[0].index)) && n < 1000) n *= 1000
    out.unshift({ value: n, display: `${n.toLocaleString('de-DE')} €`, index: ft.index + 4 })
  }
  return out
}

const PERIOD = [
  [/\b(im|pro|jeden|einem)\s+monat\b|\bmonatlich\b/i, 'im Monat'],
  [/\b(im|pro|jedes|einem)\s+jahr\b|\bjährlich\b/i, 'im Jahr'],
  [/\b(pro|in der|jede|einer)\s+woche\b|\bwöchentlich\b/i, 'pro Woche'],
  [/\b(am|pro|jeden|einem)\s+tag\b|\btäglich\b/i, 'am Tag'],
  [/\b(in|nach)\s+(\d+|zwei|drei|vier|sechs|zwölf)\s+(tagen|wochen|monaten|jahren)\b/i, null],
  [/\berste[nrm]?\s+monat/i, 'erster Monat'],
  [/\bumsatz\b/i, 'Umsatz'],
  [/\bgewinn\b/i, 'Gewinn'],
]
/** small label for a money card, from the sentence's own words; '' when nothing fits */
export function moneyLabel(text) {
  for (const [re, label] of PERIOD) {
    const m = String(text).match(re)
    if (m) return label ?? m[0].toLowerCase().replace(/^\w/, (c) => c.toUpperCase())
  }
  // a capitalised noun (German noun) other than the currency
  const noun = words(text)
    .slice(1)
    .map(bare)
    .find((w) => /^\p{Lu}\p{Ll}{3,}$/u.test(w) && !/^(Euro|Prozent|Tausend|Millionen?)$/.test(w))
  return noun || ''
}

// A banner states that something HAPPENED, so the readers below only fire on event forms: a message that was
// written / came in, something that was sold, a payment or booking made by someone else, a customer who came.
// Advice ("besser verkaufen"), infinitives ("lernen zu verkaufen"), the speaker's own purchases ("ich habe
// 3000 Euro bezahlt"), calls to action ("schreib mir eine Nachricht") and negated sentences never do.
/** calls to action: the end card owns them (pills and banners skip these sentences) */
const CTA = /\b(folg\w*|abonnier\w*|link|kommentier\w*)\b|^\W*(?:(?:also|dann|einfach|jetzt|gerne|bitte|und|ok|okay)\W+)*(?:schreib|schick|send|kommentier|folg|abonnier)e?\b/i
const NEG = /\b(nicht|kein\w*|null|nie|niemals|niemand|nichts)\b/i
const MSG_WORD = /\b(nachrichte?n?|dm|whatsapp|e-?mail|mail|sprachnachricht)\b/i
const MSG_EVENT = /\b(schrieb|schreibt|geschrieben|bekam|bekommen|bekomme|bekommt|kam|kamen|kommt|erhalten|geschickt|schickte|schickt|gesendet)\b/i
const MSG = /\b(nachrichte?n?|schrieb|schreibt|geschrieben|dm|whatsapp|e-?mail|mail)\b/i // the word the banner is timed to
const SOLD = /\bverkauft\b/i // "ich habe ... verkauft", "wurde verkauft": the speaker sold
// (\b is ASCII-only in JS, it never matches before "ü", so these words use letter lookarounds)
const BOUGHT = /(?<!\p{L})(gekauft|bestellt|gebucht|bezahlt|überwiesen)(?!\p{L})/iu // a sale only when SOMEONE ELSE did it
const SALE_NOUN = /(?<!\p{L})(bestellung|zahlung|überweisung|buchung)(?!\p{L})/iu
const ARRIVED = /\b(kam|kamen|kommt|rein|reingekommen|eingegangen|erhalten|bekommen|bekam)\b/i
const THIRD = /\b(er|sie|jemand|einer|eine|wer|kunden?|kundin(?:nen)?|klient\w*|leute|teilnehmer\w*)\b|\b\p{Lu}\p{Ll}+\s+(?:hat|hatte|haben)\b/u
const FIRST = /\b(ich|wir)\s+(?:habe?|hab|hatte|hatten|haben)\b|\b(?:habe?|hab|hatte)\s+ich\b/i
const SALE = /(?<!\p{L})(verkauft|gekauft|bestellt|gebucht|bezahlt|überwiesen|bestellung|zahlung|überweisung|buchung)(?!\p{L})/iu
const CUSTOMER = /\b(kunden?|kundin\w*|anfrage\w*|klienten?|klientin)\b/i

/** notification fields for a sentence, or null */
export function notificationFor(text) {
  const t = String(text || '')
  if (/\?\s*$/.test(t)) return null // a question ("wie findest du Kunden?") is not an event
  if (NEG.test(t)) return null // "Kunden kamen nicht", "ich hab keine Kunden gewonnen"
  if (CTA.test(t.trim())) return null // "Schreib mir eine Nachricht", "Schick mir eine DM"
  const money = amounts(t)[0]
  const clean = t.replace(/\s+/g, ' ').trim()
  const named = t.match(/(?:^|\s)(\p{Lu}\p{Ll}+)\s+(?:hat\s+mir\s+)?(?:schrieb|schreibt|geschrieben)/u)
  if (named || (MSG_WORD.test(t) && MSG_EVENT.test(t)) || /\b(schrieb|geschrieben)\b/i.test(t)) {
    const name = named && !FILLER.test(named[1]) ? named[1] : null
    return { icon: 'chat', title: name || 'Neue Nachricht', text: clean, trigger: MSG }
  }
  const other = THIRD.test(t) && !FIRST.test(t)
  const sold = SOLD.test(t) || (BOUGHT.test(t) && other) || (SALE_NOUN.test(t) && ARRIVED.test(t))
  if (sold) {
    const kind = /zahlung|überweis|überwies|bezahlt/i.test(t) ? 'Zahlung erhalten' : /gebucht|buchung/i.test(t) && !SOLD.test(t) ? 'Neue Buchung' : 'Neuer Verkauf'
    return { icon: 'coin', title: money ? `${kind} · ${money.display}` : kind, text: clean, trigger: SALE }
  }
  // a customer only with an event ("ein neuer Kunde kam dazu"), not "wie findest du Kunden"
  if (CUSTOMER.test(t) && /\b(neue[rn]?|kam|kamen|gewonnen|dazu|unterschrieb\w*|meldete|gebucht|angefragt|zahlt\w*|gekauft)\b/i.test(t)) {
    const title = /anfrage/i.test(t) ? 'Neue Anfrage' : /kundin/i.test(t) ? 'Neue Kundin' : 'Neuer Kunde'
    return { icon: 'user', title, text: clean, trigger: CUSTOMER }
  }
  return null
}

/** 3-4 short items ("Hook, Angebot und Abschluss."), or null */
export function listItems(text) {
  const t = String(text || '').replace(/[.!]+$/, '')
  if (/\?$/.test(t)) return null
  const colon = t.indexOf(':')
  const lead = colon > 0 ? t.slice(0, colon).trim() : ''
  const rest = colon > 0 ? t.slice(colon + 1) : t
  if (!/,/.test(rest)) return null
  const parts = rest
    .split(/,\s*|\s+und\s+|\s+oder\s+/)
    .map((p) => p.trim())
    .filter(Boolean)
  if (parts.length < 3 || parts.length > 4) return null
  if (parts.some((p) => words(p).length > 3 || !words(p).some((w) => !FILLER.test(bare(w))))) return null
  return { title: lead && words(lead).length <= 4 ? lead : '', items: parts.map((p) => p.replace(/[„“"]/g, '')) }
}

/** a strong short statement for a pill (1-5 words, not a question, has a content word), or null */
export function pillText(text) {
  const t = String(text || '').trim()
  if (!t || /\?$/.test(t)) return null
  // numbered points belong to the chapter cards, calls to action to the end card
  if (/\b(schritt|nummer|punkt|fehler|tipp|regel|teil)\s+\d/i.test(t) || CTA.test(t)) return null
  const ws = words(t)
  if (ws.length > 5) return null
  if (!ws.some((w) => !FILLER.test(bare(w)) && bare(w).length >= 4)) return null
  return t.replace(/[.,;:]+$/, '')
}

/** time of the first word of `ws` (inside the sentence) whose bare form matches `test` */
function timeOf(ws, test, fallback) {
  const w = ws.find((x) => test(bare(x.text), x.text))
  return w ? w.start : fallback
}

/**
 * @param o { sentences:[{start,end,text}], words:[{start,end,text}], duration, orientation, busy:[[t0,t1]], seed,
 *            every?: seconds per glass scene (10), minGap?: seconds between two (7), head?: first free second (1.2) }
 * @returns glass scenes, sorted by start
 */
export function planGlass(o) {
  const rand = rng((o.seed ?? 1) ^ 0x61a55)
  const dur = Number(o.duration) || 0
  const every = o.every ?? 10
  const minGap = o.minGap ?? 7
  const head = o.head ?? 1.2
  const busy = (o.busy || []).filter((b) => Array.isArray(b) && b.length >= 2)
  const isBusy = (a, b, m = 0.3) => busy.some(([x, y]) => a < y + m && b > x - m)
  const allWords = (o.words || []).map((w) => ({ start: Number(w.start), end: Number(w.end), text: String(w.text) })).filter((w) => Number.isFinite(w.start))
  const sents = (o.sentences || []).map((s) => ({ start: Number(s.start), end: Number(s.end), text: String(s.text || '') })).filter((s) => Number.isFinite(s.start) && s.end > s.start)
  const wordsIn = (s) => allWords.filter((w) => w.start >= s.start - 0.05 && w.start < s.end - 0.01)
  const cands = []
  const used = new Set()

  sents.forEach((s, i) => {
    const ws = wordsIn(s)
    const t = s.text
    const money = amounts(t)
    const numT = (k = 0) => {
      const hits = ws.filter((w) => /\d/.test(w.text))
      return (hits[k] ?? hits[0])?.start ?? s.start
    }
    // before -> after: two amounts in one sentence ("von 500 auf 8.000 Euro"), or one here and one in the
    // next sentence when the pair is told as then / now
    const next = sents[i + 1]
    const nextMoney = next ? amounts(next.text) : []
    if (money.length >= 2) {
      const [b, a] = money
      const start = numT(0) - 0.12
      cands.push({ score: 10, i, scene: { type: 'glassStat', start, end: Math.min(start + 4.2, Math.max(numT(1) + 1.8, start + 2.8)), before: { display: b.display, value: b.value, label: /früher|damals|anfang/i.test(t) ? 'Früher' : 'Vorher', t: r3(numT(0)) }, after: { display: a.display, value: a.value, label: /heute|jetzt|mittlerweile/i.test(t) ? 'Heute' : 'Nachher', t: r3(numT(1)) } } })
    } else if (money.length === 1 && nextMoney.length === 1 && next.start - s.end < 3 && (/heute|jetzt|mittlerweile|danach|später/i.test(next.text) || /früher|damals|anfang|vorher/i.test(t))) {
      const nws = wordsIn(next)
      const tb = numT(0)
      const ta = (nws.find((w) => /\d/.test(w.text)) ?? nws[0])?.start ?? next.start
      const start = tb - 0.12
      cands.push({ score: 10, i, pair: i + 1, scene: { type: 'glassStat', start, end: Math.min(start + 5, Math.max(ta + 1.8, start + 2.8)), before: { display: money[0].display, value: money[0].value, label: /früher|damals|anfang/i.test(t) ? 'Früher' : 'Vorher', t: r3(tb) }, after: { display: nextMoney[0].display, value: nextMoney[0].value, label: /heute/i.test(next.text) ? 'Heute' : /jetzt|mittlerweile/i.test(next.text) ? 'Jetzt' : 'Danach', t: r3(ta) } } })
    }
    const note = notificationFor(t)
    if (note) {
      const at = timeOf(ws, (b) => note.trigger.test(b), s.start)
      const start = Math.max(s.start - 0.1, at - 0.25)
      cands.push({ score: 8, i, scene: { type: 'glassNotification', start, end: start + Math.min(3.4, Math.max(2.6, s.end - start + 0.8)), icon: note.icon, title: note.title, text: note.text, time: 'jetzt' } })
    }
    if (money.length === 1) {
      const start = numT(0) - 0.12
      cands.push({ score: 9, i, scene: { type: 'glassCard', start, end: start + Math.min(3.2, Math.max(2.2, s.end - start + 0.4)), display: money[0].display, value: money[0].value, label: moneyLabel(t) } })
    } else if (!money.length) {
      const pct = t.match(/\b(\d{1,3})\s?(%|prozent)/i)
      if (pct) {
        const start = timeOf(ws, (b) => b.startsWith(pct[1]), s.start) - 0.12
        cands.push({ score: 7, i, scene: { type: 'glassCard', start, end: start + Math.min(3, Math.max(2.2, s.end - start + 0.4)), display: `${pct[1]} %`, value: Number(pct[1]), label: moneyLabel(t) } })
      }
    }
    const li = listItems(t)
    if (li) {
      let k = 0
      const items = li.items.map((text) => {
        const first = bare(words(text)[0]).toLowerCase()
        const hit = ws.slice(k).findIndex((w) => bare(w.text).toLowerCase() === first)
        const w = hit >= 0 ? ws[k + hit] : null
        if (hit >= 0) k += hit + 1
        return { text, t: r3(w ? w.start : s.start + 0.4) }
      })
      const start = Math.min(items[0].t - 0.35, s.start)
      cands.push({ score: 7, i, scene: { type: 'glassList', start, end: Math.min(start + 5.5, Math.max(items[items.length - 1].t + 1.4, start + 2.4)), title: li.title, items } })
    }
    const pill = !li && !money.length ? pillText(t) : null
    if (pill) {
      const start = s.start - 0.05
      cands.push({ score: 5 + (words(pill).length <= 2 ? 1 : 0), i, scene: { type: 'glassPill', start, end: start + Math.min(2.6, Math.max(1.6, s.end - start + 0.5)), text: pill } })
    }
  })

  // best first (ties broken by the seed), then time; one per sentence, spaced, never over busy windows
  cands.forEach((c) => (c.k = rand()))
  cands.sort((a, b) => b.score - a.score || a.k - b.k)
  const max = Math.max(1, Math.round(dur / every))
  const out = []
  for (const c of cands) {
    if (out.length >= max) break
    const sc = c.scene
    sc.start = r3(Math.max(0, sc.start))
    sc.end = r3(sc.end)
    if (sc.start < head || sc.end > dur - 0.3) continue
    if (used.has(c.i) || (c.pair != null && used.has(c.pair))) continue
    if (isBusy(sc.start, sc.end)) continue
    if (out.some((x) => sc.start < x.end + 0.5 && sc.end > x.start - 0.5 || Math.abs(x.start - sc.start) < minGap)) continue
    used.add(c.i)
    if (c.pair != null) used.add(c.pair)
    out.push(sc)
  }
  return out.sort((a, b) => a.start - b.start)
}

/** caption windows to blank while a glass scene is on (one focus point) */
export const glassHide = (scenes) => (scenes || []).filter((s) => GLASS_TYPES.has(s.type)).map((s) => [s.start, s.end])

/** light entrance sounds: a glass tap for plates, a short chime for notifications, a tick per list item */
export function glassSfx(scenes, { taken = [] } = {}) {
  const out = []
  const free = [...taken]
  const add = (t, name, kind, maxDur) => {
    const at = r3(Math.max(0, t))
    if (free.some((u) => Math.abs(u - at) < 0.25)) return
    free.push(at)
    const file = `${ERIK_SOUNDS}/${name}`
    out.push({ t: at, file, gainDb: gainFor(file, DELTA[kind]), maxDur })
  }
  for (const s of scenes || []) {
    if (!GLASS_TYPES.has(s.type)) continue
    if (s.type === 'glassNotification') add(s.start + 0.04, 'pro_notify_ding_2045.wav', 'chime', 0.9)
    else if (s.type === 'glassPill') add(s.start + 0.02, 'ui_pop_blip.wav', 'pop', 0.3)
    else add(s.start + 0.02, 'tap_glass.wav', 'click', 0.3)
    if (s.type === 'glassList') for (const it of GLASS.items(s).slice(1)) if (Number.isFinite(Number(it.t))) add(Number(it.t), 'click_snap.wav', 'tick', 0.25)
  }
  return out.sort((a, b) => a.t - b.t)
}

// ------------------------------------------------------------------ frosted blur (ffmpeg)

// Frosted look: gaussian blur (sigma 22 at 1080), luma lifted and compressed (milky shadows, highlights
// held down so white text stays legible), colour boosted (vibrancy); the overlay adds the 8-17 % white tint.
// TONE is the default; glassTone() measures the footage under each plate and darkens bright plates (scene.tone).
export const TONE = { sigma: 22, lift: 0.1, gain: 0.56, sat: 1.4 }
/** brightest frosted mean (sRGB 0-255, before the overlay's tint) that keeps white text >= 4.5:1 and the 88 %
 *  labels >= 4.5:1 on the tinted plate (tint 10 %: plate <= ~94; tint 17 % at the top: plate <= ~108) */
export const FROST_MAX = 76

/**
 * Tone for a plate over footage of brightness `luma` (sRGB 0-255, mean of the plate region, weighted toward its
 * bright end): the default TONE when it already stays under FROST_MAX, else the gain drops (down to 0.36, the
 * frosted texture flattens first), then gain and lift scale down together.
 * @returns { gain, lift, luma, frost } frost = expected frosted mean (sRGB)
 */
export function toneFor(luma, max = FROST_MAX) {
  const m = Math.max(0, Math.min(255, Number(luma) || 0))
  let lift = TONE.lift, gain = TONE.gain
  const F = () => lift * 255 + gain * m
  if (F() > max && m > 0) gain = Math.max(0.36, Math.min(gain, (max - lift * 255) / m))
  if (F() > max) {
    const f = max / F()
    lift *= f
    gain *= f
  }
  return { gain: r3(gain), lift: r3(lift), luma: Math.round(m), frost: Math.round(F()) }
}

/** plate box at rest in OUTPUT px (integers, inset so the shadow and rim are not measured) */
export function plateBox(s, width, height, inset = 0.08) {
  const k = Math.min(width, height) / 1080
  const g = GLASS.geom(s, Math.round(width / k), Math.round(height / k))
  const ix = g.w * inset, iy = g.h * inset
  const x = Math.max(0, Math.round((g.x + ix) * k)), y = Math.max(0, Math.round((g.y + iy) * k))
  const w = Math.min(width - x, Math.round((g.w - 2 * ix) * k)), h = Math.min(height - y, Math.round((g.h - 2 * iy) * k))
  return { x, y, w: Math.max(2, w), h: Math.max(2, h) }
}

/** mean and 90th-percentile luma (full range 0-255) of a box of `video` at second t */
export async function boxLuma(video, t, box) {
  const vf = `crop=${box.w}:${box.h}:${box.x}:${box.y},scale=out_range=full:flags=neighbor,format=yuv444p,signalstats,metadata=print:file=-`
  const { stdout } = await run('ffmpeg', ['-v', 'error', '-ss', Math.max(0, t).toFixed(3), '-i', video, '-frames:v', '1', '-an', '-vf', vf, '-f', 'null', '-'], { maxBuffer: 1 << 22 })
  const get = (key) => Number((String(stdout).match(new RegExp('signalstats\\.' + key + '=([\\d.]+)')) || [])[1])
  return { avg: get('YAVG'), high: get('YHIGH') }
}

/**
 * Measures the footage under every glass plate (at start + 0.3 s and mid-scene, both at rest) and writes
 * scene.tone = { gain, lift, luma, frost } so bright plates (sky, white walls) are darkened enough for the white
 * text, per plate. Call before renderMotion (glassPrepare does it). Mutates and returns `scenes`.
 * @param o { width, height } of the video (probed when missing)
 */
export async function glassTone(scenes, video, o = {}) {
  let { width, height } = o
  if (!width || !height) ({ width, height } = await probeVideo(video))
  const list = (scenes || []).filter((s) => GLASS_TYPES.has(s.type) && Number.isFinite(s.start) && s.end > s.start)
  await Promise.all(
    list.map(async (s) => {
      const box = plateBox(s, width, height)
      const at = [...new Set([Math.min(s.start + 0.3, s.end - 0.05), (s.start + s.end) / 2].map(r3))]
      const ms = await Promise.all(at.map((t) => boxLuma(video, t, box)))
      // weighted toward the bright end: the blur spreads a bright part over the plate
      const luma = Math.max(...ms.map((m) => (Number.isFinite(m.high) ? 0.5 * m.avg + 0.5 * m.high : m.avg)).filter(Number.isFinite), 0)
      s.tone = toneFor(luma)
    }),
  )
  return scenes
}

/**
 * Seconds the overlay frame shown at output time t was rendered AHEAD of t, for a renderMotion segment starting
 * at `from`: frame f is rendered at seek(from + f/fps) but placed by setpts at trunc(N + from.toFixed(3)/TB) x TB,
 * which truncates from to the frame grid. The same double arithmetic as ffmpeg's expression (mode over frames).
 */
export function overlayLead(from, fps) {
  if (!(fps > 0) || !Number.isFinite(from)) return 0
  const TB = 1 / fps
  const f = Number(from.toFixed(3))
  const count = new Map()
  for (let N = 0; N < 60; N++) {
    const base = Math.trunc(N / fps / TB + f / TB) - N
    count.set(base, (count.get(base) || 0) + 1)
  }
  const base = [...count.entries()].sort((a, b) => b[1] - a[1])[0][0]
  return from - base * TB
}

/**
 * Lead per scene (Map scene -> seconds): the segment of renderMotion that holds it. `scenes` must be the FULL
 * scene list renderMotion gets (cards.scenes), because neighbouring scenes merge into one segment.
 * @param o { fps, duration?, segments? } (segments: renderMotion's own list, else segmentsOf(scenes, duration, { all: true }))
 */
export function glassLeads(scenes, { fps, duration = Infinity, segments } = {}) {
  const out = new Map()
  if (!(fps > 0)) return out
  const segs = segments || segmentsOf(scenes, duration, { all: true })
  for (const s of scenes || []) {
    const seg = segs.find((x) => s.start >= x.from - 1e-9 && s.start < x.to)
    out.set(s, seg ? overlayLead(seg.from, fps) : 0)
  }
  return out
}

/** spring 0 -> 1 from t0 as an ffmpeg expression (same closed form as NLS_GLASS.spring) */
export function springExpr(t0, [w, z]) {
  const zw = z * w
  const wd = w * Math.sqrt(1 - z * z)
  const u = `(t-${f3(t0)})`
  return `if(lt(t,${f3(t0)}),0,1-exp(-${zw.toFixed(5)}*${u})*(cos(${wd.toFixed(5)}*${u})+${(zw / wd).toFixed(5)}*sin(${wd.toFixed(5)}*${u})))`
}

/** y offset of a plate in OUTPUT px as an ffmpeg expression of t (same as NLS_GLASS.dy x k) */
export function dyExpr(s, g, k) {
  const m = GLASS.motion(s, g)
  const e0 = s.end - GLASS.OUT
  const q = `pow(clip((t-${f3(e0)})/${f3(GLASS.OUT)},0,1),2)`
  return `${(m.dy0 * k).toFixed(3)}*(1-${springExpr(s.start, m.sp)})+${(m.dyOut * k).toFixed(3)}*${q}`
}

const even = (x) => Math.floor(x / 2) * 2

/**
 * y of the frosted layer in OUTPUT px: rest row Y plus the spring, ROUNDED to an even row. overlay and crop
 * truncate y to an even integer ((int)y & ~1), so a raw Y + dy of 727.9996 (the spring's tail dipping below
 * zero) would land on 726: a 2 px band of blur above the rim every other frame at rest. Rounded, it is Y at rest.
 */
export const yExpr = (Y, s, g, k) => `2*floor((${Y}+${dyExpr(s, g, k)})/2+0.5)`

/** squircle alpha mask (gray, w x h) for a plate of size pw x ph at offset ox, oy inside it, via geq */
export function maskSource(w, h, { ox, oy, pw, ph, R, n }) {
  const cx = ox + pw / 2, cy = oy + ph / 2
  const ax = `max(abs(X+0.5-${cx.toFixed(3)})-${(pw / 2 - R).toFixed(3)},0)/${R.toFixed(3)}`
  const ay = `max(abs(Y+0.5-${cy.toFixed(3)})-${(ph / 2 - R).toFixed(3)},0)/${R.toFixed(3)}`
  const d = `${R.toFixed(3)}*(pow(pow(${ax},${n})+pow(${ay},${n}),${(1 / n).toFixed(5)})-1)`
  return `color=c=black:s=${w}x${h}:r=1:d=1,format=gray,geq=lum='255*clip(0.5-${d},0,1)'`
}

/**
 * baseFilter for compositeArgs / renderMotion: [from] -> [to], the frosted picture under every glass plate.
 * Per scene: crop around the plate (+3 sigma), blur, tone, crop to the plate, squircle alpha, linear fades
 * (with the plate's opacity), overlay at the plate's position following its spring (y), only inside the
 * scene window. Heavy filters are timeline-enabled only there, so the rest of the video costs nothing.
 * Timing: renderMotion's overlay frames run up to one frame AHEAD of the video (see overlayLead), so with
 * { fps } every expression of a scene is evaluated at t + lead, the time the plate in the same frame was drawn at.
 * @param scenes the FULL scene list renderMotion gets (non-glass scenes are ignored for layers but decide the
 *               overlay segments); a scene's own `tone` ({ gain, lift }, from glassTone) wins over TONE / o
 * @param o { width, height } of the video; { fps, duration?, segments? } for the overlay lead (0 without fps);
 *          { sigma, lift, gain, sat } override TONE; { from = '0:v', to = 'base' }
 * @returns (extraIndex) => filter string (extraIndex unused: the masks are built in the graph)
 */
export function glassBlurFilter(scenes, o) {
  const W = Number(o.width), H = Number(o.height)
  const k = Math.min(W, H) / 1080
  const stageW = Math.round(W / k), stageH = Math.round(H / k)
  const base = { ...TONE, ...Object.fromEntries(['sigma', 'lift', 'gain', 'sat'].filter((key) => o[key] != null).map((key) => [key, o[key]])) }
  const from = o.from || '0:v', to = o.to || 'base'
  const leads = glassLeads(scenes, o)
  const list = (scenes || []).filter((s) => GLASS_TYPES.has(s.type) && Number.isFinite(s.start) && s.end > s.start)
  return () => {
    if (!list.length) return `[${from}]null[${to}]`
    const sigma = base.sigma * k
    const pad = even(Math.ceil(sigma * 3)) + 2
    const parts = [`[${from}]split=${list.length + 1}[gb0]${list.map((_, i) => `[gc${i + 1}]`).join('')}`]
    list.forEach((s0, j) => {
      const i = j + 1
      const tone = { ...base, ...(s0.tone || {}) }
      const lift = Math.round(tone.lift * 219), gain = r3(tone.gain)
      const lut = `lutyuv=y='clip(16+${lift}+(val-16)*${gain},16,235)':u='clip(128+(val-128)*${tone.sat},16,240)':v='clip(128+(val-128)*${tone.sat},16,240)'`
      // evaluating at t + lead == shifting the scene's clock back by lead
      const lead = leads.get(s0) || 0
      const s = lead ? { ...s0, start: s0.start - lead, end: s0.end - lead } : s0
      const g = GLASS.geom(s, stageW, stageH)
      // plate in output px (fractional), layer on an even pixel grid around it
      const px = g.x * k, py = g.y * k, pw = g.w * k, ph = g.h * k
      const X = even(px), Y = even(py)
      const lw = Math.min(W, Math.ceil((px + pw - X) / 2) * 2), lh = Math.min(H, Math.ceil((py + ph - Y) / 2) * 2)
      const cw = Math.min(W, lw + 2 * pad), ch = Math.min(H, lh + 2 * pad)
      const cx = Math.max(0, Math.min(W - cw, X - pad))
      const yT = `(${yExpr(Y, s, g, k)})`
      const cy = `clip(${yT}-${pad},0,${H - ch})`
      const fade = GLASS.blurFade(s, g)
      const win = `between(t,${f3(s.start)},${f3(s.end)})`
      parts.push(`${maskSource(lw, lh, { ox: px - X, oy: py - Y, pw, ph, R: g.R * k, n: g.n })}[gm${i}]`)
      parts.push(
        `[gc${i}]crop=w=${cw}:h=${ch}:x=${cx}:y='${cy}',gblur=sigma=${sigma.toFixed(2)}:steps=3:enable='${win}',${lut}:enable='${win}',` +
          `crop=w=${lw}:h=${lh}:x=${X - cx}:y='clip(${yT}-${cy},0,${ch - lh})',format=yuva420p[gk${i}]`,
      )
      const fades = [`fade=t=in:st=${f3(fade.inStart)}:d=${f3(fade.inDur)}:alpha=1`]
      if (fade.outStart != null) fades.push(`fade=t=out:st=${f3(fade.outStart)}:d=${f3(fade.outDur)}:alpha=1`)
      parts.push(`[gk${i}][gm${i}]alphamerge,${fades.join(',')}[gl${i}]`)
      parts.push(`[gb${j}][gl${i}]overlay=x=${X}:y='${yT}':eval=frame:enable='${win}'[${i === list.length ? to : `gb${i}`}]`)
    })
    return parts.join(';')
  }
}

/** { baseFilter, extraInputs } for renderMotion({ ..., ...glassBlur(scenes, { width, height, fps }) }) */
export function glassBlur(scenes, o) {
  return { baseFilter: glassBlurFilter(scenes, o), extraInputs: [] }
}

/**
 * One call before renderMotion: probes the video (size, fps, duration), measures the footage under every plate
 * (glassTone: writes scene.tone, so do this BEFORE renderMotion reads the scenes) and returns
 * { baseFilter, extraInputs } with the overlay lead built in.
 * @param scenes the full cards.scenes list renderMotion will get
 * @param o { video } plus anything glassBlurFilter takes (from, to, sigma, ...)
 */
export async function glassPrepare(scenes, o) {
  const info = await probeVideo(o.video)
  await glassTone(scenes, o.video, info)
  return glassBlur(scenes, { ...o, width: info.width, height: info.height, fps: info.fps, duration: info.duration })
}
