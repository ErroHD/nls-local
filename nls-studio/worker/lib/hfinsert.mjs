// Full-screen motion graphics built in HyperFrames (nls-studio/mograph, user 2026-11-15: "richtige MOTION
// graphics mit camera bewegungen IN den Motion graphics, mit grafiken, abbildungen"; all five approved). Each one
// is a 3D scene with its own virtual camera, fed with what is said (amount, words, steps, comment word), never
// with invented numbers. Planned here from the heard words, rendered in one HyperFrames pass, laid over the
// finished video full frame at its time.
import { viaCmd } from './cmdline.mjs'
import { themeScene } from './mgtheme.mjs'
import { sceneSource } from './mgdesign.mjs'
import { execFile } from 'node:child_process'
import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { cpuBudget, midEncode } from './cpu.mjs'
import { calmCameraScript, calmVars } from './zoom.mjs'

const execFileP = promisify(execFile)
const r2 = (x) => Math.round(x * 100) / 100
const bare = (w) => String(w ?? '').replace(/[^\p{L}\p{N}]/gu, '')

export const MOGRAPH = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'mograph')
export const HF_VERSION = '0.8.225'
export const HF_COMPS = ['umsatz', 'produkt', 'ablauf', 'woche', 'kommentar']

// a step of a process and its icon (ablauf scene)
const STEPS = [
  [/^videos?$/i, 'Video', 'video'],
  [/^(posten|poste|postest|post)$/i, 'Posten', 'post'],
  [/^(telefon\w*|anruf\w*|anrufen|calls?)$/i, 'Telefonat', 'phone'],
  [/^(weiterleit\w*|vermittel\w*)$/i, 'Weiterleiten', 'chat'],
  [/^(generier\w*|gewinn\w*|akquir\w*)$/i, 'Kunden gewinnen', 'user'],
  [/^(dms?|nachricht\w*)$/i, 'Nachricht', 'chat'],
  [/^termin\w*$/i, 'Termin', 'chat'],
  [/^kunde\w*$/i, 'Kunde', 'user'],
  [/^(abschlie\w*|abschluss|schlie(ß|ss)e|verkauf\w*|verkaufen)$/i, 'Abschluss', 'check'],
  [/^(provision\w*|bezahlt|auszahlung|geld)$/i, 'Geld', 'money'],
]

/** "kein eigenes Produkt", "ohne echte Erfahrung": the three words and when the first is said. */
export function findNegation(words) {
  for (let i = 0; i + 2 < words.length; i++) {
    const a = bare(words[i].w), b = bare(words[i + 1].w), c = bare(words[i + 2].w)
    if (!/^(kein|keine|keinen|keiner|keines|ohne)$/i.test(a)) continue
    if (!/^\p{Ll}{3,}$/u.test(b) || !/^\p{Lu}\p{L}{3,}$/u.test(c)) continue
    if (words[i + 2].s - words[i].s > 2.2) continue
    return { at: words[i].s, w1: a, w2: b, w3: c, end: words[i + 2].e ?? words[i + 2].s + 0.4 }
  }
  return null
}

/** Three different steps of a process said within ~2.7 s (Video ... Telefonat ... Abschluss). */
export function findSteps(words) {
  const hits = []
  for (const w of words) {
    const st = STEPS.find(([re]) => re.test(bare(w.w)))
    if (st) hits.push({ s: w.s, label: st[1], icon: st[2] })
  }
  for (let i = 0; i < hits.length; i++) {
    const seq = [hits[i]]
    for (let j = i + 1; j < hits.length && seq.length < 3; j++) {
      if (hits[j].s - hits[i].s > 6) break
      if (!seq.some((x) => x.label === hits[j].label)) seq.push(hits[j])
    }
    if (seq.length === 3) return seq
  }
  return null
}

/** "in 7 Tagen ... 10.000 €" / "in einer Woche ... 3.200 €": the days, the amount and when each is said. */
export function findWeek(sentences, parseAmount) {
  for (let k = 0; k < sentences.length; k++) {
    const ws = [...sentences[k].words, ...(sentences[k + 1]?.words ?? [])]
    for (let i = 0; i < ws.length; i++) {
      const a = bare(ws[i].w), b = bare(ws[i + 1]?.w)
      const week = /^woche$/i.test(a) ? 'Woche' : /^(7|sieben)$/i.test(a) && /^tag/i.test(b) ? '7' : null
      if (!week) continue
      const near = ws.filter((w) => Math.abs(w.s - ws[i].s) <= 3)
      const text = near.map((w) => w.w).join(' ')
      const amt = parseAmount(text)
      const amtWord = amt && near.find((w) => /\d/.test(w.w) && w !== ws[i] && Math.abs(Number(bare(w.w)) - 7) > 0)
      if (amt && amtWord && amt.value >= 100) return { days: week, at: ws[i].s, amount: amt.value, amountAt: amtWord.s }
    }
  }
  return null
}

/** The first amount he states as his own (not "nicht diese Kryptoboys ... 30.000"), with what it is per. */
export function findAmount(sentences, parseAmount, until = 20) {
  for (const x of sentences) {
    if (x.s > until) break
    if (/^\s*(nicht|kein\w*|ohne)\b/i.test(x.text) || /\b(kein\w*|nicht|nie|ohne)\s+(\S+\s+){0,2}\d/i.test(x.text)) continue
    const a = parseAmount(x.text)
    if (!a || a.value < 500) continue
    const w = x.words.find((y) => /\d/.test(y.w))
    if (!w) continue
    const per = x.text.match(/in\s+(?:den\s+letzten\s+)?(\d+)\s+(Stunden|Tagen)/i)?.[0]?.replace(/den\s+letzten\s+/i, '') ?? (/\bim\s+Monat\b/i.test(x.text) ? 'im Monat' : /\bheute\b/i.test(x.text) ? 'heute' : /\b(in\s+(einer|der)\s+Woche|pro\s+Woche)\b/i.test(x.text) ? 'diese Woche' : '')
    const last = [...x.words].reverse().find((y) => /\d/.test(y.w)) ?? w
    return { value: a.value, at: last.s, label: per ? `Umsatz · ${per}` : 'Umsatz' }
  }
  return null
}

/** "kommentier SKILL", "DM mir Skill", "schreib mir Skill" near the end: the word and when it is said. */
export function findCall(sentences, dur) {
  for (const x of [...sentences].reverse()) {
    if (x.s < dur * 0.5) break
    const ws = x.words
    for (let i = 0; i < ws.length; i++) {
      const v = bare(ws[i].w).toLowerCase()
      const kind = /^kommentier/.test(v) ? 'Kommentiere' : /^(dm|schreib\w*|folg\w*)$/.test(v) && /^mir$/i.test(bare(ws[i + 1]?.w)) ? 'Schreib mir' : null
      if (!kind) continue
      // "folgt mir, kommentiert mal Bruce Wayne": the comment call wins
      const title = ws.slice(i, i + 5).some((y) => /^kommentier/i.test(bare(y.w))) ? 'Kommentiere' : kind
      const hit = ws.slice(i + 1, i + 6).find((y) => /^\p{Lu}\p{Ll}{3,}$/u.test(bare(y.w)) && !/^(Mir|Dir|Einfach|Unten|Jetzt|Hier|Das|Wort)$/i.test(bare(y.w)))
      // a name of two words stays whole ("Bruce Wayne")
      const nx = ws[ws.indexOf(hit) + 1]
      const two = hit && nx && /^\p{Lu}\p{Ll}{2,}$/u.test(bare(nx.w)) && !/^(Und|Dann|Oder|Aber|Ich|Du|Wir)$/.test(bare(nx.w))
      if (hit) return { word: (two ? `${bare(hit.w)} ${bare(nx.w)}` : bare(hit.w)).toUpperCase(), at: hit.s, title }
    }
  }
  return null
}

const STOPK = /^(und|oder|aber|der|die|das|den|dem|des|ein|eine|einen|einem|einer|ich|du|er|sie|es|wir|ihr|in|im|an|am|auf|zu|zum|zur|mit|von|vom|für|ist|bin|bist|war|hat|hab|habe|haben|so|da|wie|was|wo|nur|noch|schon|mal|ja|nein|nicht|kein|keine|dann|wenn|dass|weil|auch|bei|aus|um|einfach|genau|eigentlich|wirklich|irgendwie|halt|eben|also|sozusagen|beziehungsweise|grundsätzlich|natürlich|komplett|ganz|ganze|ganzen|diese|dieser|diesen|dieses|mein|meine|meinen|dein|deine|man|wird|werden|kann|kannst|können|muss|musst|sein|seine|mir|dir|mich|dich|uns|euch|hier|jetzt|immer|wieder|mehr|sehr|viel|viele|alles|alle|etwas|nichts|weiß|sag|sage|sagen|mache|machen|macht|gehen|geht)$/i
const UNITS = { tag: 'Tage', tage: 'Tage', tagen: 'Tage', stunde: 'Stunden', stunden: 'Stunden', minute: 'Minuten', minuten: 'Minuten', woche: 'Wochen', wochen: 'Wochen', monat: 'Monate', monate: 'Monate', monaten: 'Monate', prozent: 'Prozent' }

/** Every amount he states as his own, with what it is per ("in 30 Tagen"). */
export function findAmounts(sentences, parseAmount) {
  const out = []
  for (const x of sentences) {
    if (/^\s*(nicht|kein\w*|ohne)\b/i.test(x.text) || /\b(kein\w*|nicht|nie|ohne)\s+(\S+\s+){0,2}\d/i.test(x.text)) continue
    const a = parseAmount(x.text)
    if (!a || a.value < 100) continue
    const digits = x.words.filter((y) => /\d/.test(y.w))
    const last = digits.find((y) => /\d{3}|\./.test(y.w)) ?? digits.at(-1)
    if (!last) continue
    const per = x.text.match(/in\s+(?:den\s+letzten\s+)?(\d+)\s+(Stunden|Tagen)/i)?.[0]?.replace(/den\s+letzten\s+/i, '') ?? (/\bim\s+Monat\b/i.test(x.text) ? 'im Monat' : /\bheute\b/i.test(x.text) ? 'heute' : /\b(in\s+(einer|der)\s+Woche|pro\s+Woche)\b/i.test(x.text) ? 'pro Woche' : /\bverdien/i.test(x.text) ? 'verdient' : 'Umsatz')
    out.push({ value: a.value, at: last.s, label: per })
  }
  return out
}

/** Spans of time and percentages said as numbers ("30 Tage", "24 Stunden", "90 Prozent"), not part of an amount. */
export function findSpans(sentences) {
  const out = []
  for (const x of sentences) {
    const ws = x.words
    for (let i = 0; i + 1 < ws.length; i++) {
      const n = Number(bare(ws[i].w))
      const unit = UNITS[bare(ws[i + 1].w).toLowerCase()]
      if (!unit || !Number.isFinite(n) || n <= 0 || n > 999) continue
      if (/€|euro/i.test(ws.slice(i, i + 5).map((y) => y.w).join(' '))) continue
      const frac = unit === 'Prozent' ? n / 100 : unit === 'Tage' ? Math.min(1, n / 31) : unit === 'Stunden' ? Math.min(1, n / 24) : unit === 'Minuten' ? Math.min(1, n / 60) : 0.8
      // one of it is singular ("1 Minuten" on the clock, 2026-11-16)
      const ONE = { Tage: 'Tag', Stunden: 'Stunde', Minuten: 'Minute', Wochen: 'Woche', Monate: 'Monat' }
      out.push({ value: n, unit: n === 1 ? ONE[unit] ?? unit : unit, at: ws[i].s, frac })
    }
  }
  return out
}

/** A short kinetic title from a sentence: up to two words before its strongest word, the strong word as the punch. */
export function kineticOf(x) {
  const ws = x.words
  if (ws.length < 3) return null
  let k = -1
  let best = 0
  ws.forEach((w, i) => {
    const b = bare(w.w)
    if (b.length < 5 || STOPK.test(b) || /\d/.test(b)) return
    const score = b.length + (/^\p{Lu}/u.test(b) ? 2 : 0) + i * 0.15
    if (score > best) { best = score; k = i }
  })
  if (k < 0) return null
  const pre = []
  for (let j = k - 1; j >= 0 && pre.length < 2; j--) {
    const b = bare(ws[j].w)
    if (!b || /\d/.test(b)) break
    if ([...pre, b].join(' ').length > 16) break
    pre.unshift(b)
  }
  while (pre.length > 1 && STOPK.test(pre[0])) pre.shift()
  const head = pre.length ? ws[k - pre.length] : ws[k]
  const w1 = pre.join(' ')
  return { at: head.s, keyAt: ws[k].s, w1: w1 ? w1[0].toUpperCase() + w1.slice(1) : '', w2: bare(ws[k].w) + '.' }
}

/** Words of a sentence (or of a span of words) with their times relative to `t0`, punctuation kept. */
const rel = (ws, t0) => ws.map((w) => [String(w.w), r2(Math.max(0, w.s - t0))])
const clean = (w) => bare(w).toLowerCase()
// the picture for a spoken word: an icon that draws itself (iconword scene); first match wins
const ICON_OF = [
  [/^(geld|euro|einnahm\w*|umsatz\w*|umsätz\w*|provision\w*|verdien\w*|gehalt|cash|bezahl\w*)$/i, 'money'],
  [/^(kunde\w*|klient\w*|leute|menschen|team|zielgruppe)$/i, 'users'],
  [/^(account|profil|follower\w*|person|mittelmann)$/i, 'user'],
  [/^(video\w*|content|reels?|tiktok|youtube)$/i, 'video'],
  [/^(handy\w*|smartphone|app\w*)$/i, 'phone'],
  [/^(anruf\w*|telefon\w*|gespräch\w*|calls?)$/i, 'call'],
  [/^(zeit|stunde\w*|minute\w*|tag\w*|woche\w*|monat\w*|jahr\w*|morgen|heute)$/i, 'clock'],
  [/^(laptop|computer|rechner|seite|website)$/i, 'laptop'],
  [/^(unternehm\w*|firma|firmen|business\w*|agentur\w*|branche|markt)$/i, 'building'],
  [/^(anleitung\w*|kurs\w*|programm\w*|dokument\w*|vertrag\w*|plan|system\w*)$/i, 'doc'],
  [/^(wachs\w*|erfolg\w*|steiger\w*|ergebnis\w*|skalier\w*|zahlen)$/i, 'chart'],
  [/^(ziel\w*|fokus\w*|nische\w*)$/i, 'target'],
  [/^(idee\w*|skill\w*|wissen|lern\w*|erfahrung\w*|vorerfahrung\w*|tipp\w*|strategie\w*)$/i, 'bulb'],
  [/^(dubai|welt|online|internet|international)$/i, 'globe'],
  [/^(sicher\w*|risiko\w*|garantie\w*|startkapital|kapital)$/i, 'lock'],
  [/^(produkt\w*|shop\w*|verkauf\w*|verkaufen|dropshipping|bestell\w*)$/i, 'cart'],
  [/^(nachricht\w*|dms?|kommentar\w*|chat\w*|mail\w*)$/i, 'chat'],
  [/^(frei\w*|leben|traum\w*|ziel)$/i, 'star'],
  [/^(abschl\w*|deal\w*|zugang|schlüssel)$/i, 'key'],
  [/^(fertig|erledigt|geschafft|ergebnis)$/i, 'check'],
]
export const iconOf = (w) => ICON_OF.find(([re]) => re.test(bare(w)))?.[1] ?? null

const MEANING_NEG = /^(nicht|kein\w*|nie|niemals|ohne|falsch|scam|betrug|verlier\w*|problem\w*|fehler\w*|schlecht\w*)$/i
const MEANING_PAY = /^(geld|euro|umsatz|gewinn\w*|verdien\w*|provision\w*|kunden?|erfolg\w*|frei\w*|reich\w*|lösung\w*|system\w*)$/i

/** "nicht X, sondern Y" in one sentence: the two halves (beat 1 up to "sondern", beat 2 from it). */
export function findContrast(sentences) {
  const out = []
  for (const x of sentences) {
    const k = x.words.findIndex((w) => /^sondern$/i.test(bare(w.w)))
    if (k < 1 || k > x.words.length - 2) continue
    const i0 = Math.max(0, x.words.slice(0, k).findIndex((w) => /^(nicht|kein\w*)$/i.test(bare(w.w))))
    const a = x.words.slice(i0, k), b = x.words.slice(k, Math.min(x.words.length, k + 4))
    if (a.length > 5 || a.length < 1) continue
    out.push({ a, b, at: a[0].s, end: b.at(-1).e ?? b.at(-1).s + 0.4 })
  }
  return out
}

/**
 * Candidates from what is said, most important first (user 2026-11-15, references in Downloads/dwadwq, spec
 * docs/video-style/refs-2026-11-15/SPEC.md): flat full-screen scenes tied to the spoken words, no glow.
 *   comment call -> search (comment field typed)    process -> nodes / flip      amount, time span -> number
 *   "nicht X, sondern Y" -> serifpair                "kein eigenes Produkt" -> stretch
 *   every other sentence -> stretch (short) / statement (medium) / stack (long)
 * Each: { type: 'hfInsert', comp, start, end, land, vars, prio }.
 */
export function planHfCandidates({ sentences, dur, parseAmount, seed = 1 }) {
  const words = sentences.flatMap((x) => x.words)
  const out = []
  // a scene lasts while its words are said, plus half a second to read, 1.6-3.4 s
  const span = (t0, tEnd, min = 1.6, max = 3.4) => r2(Math.min(dur - 0.05, t0 + Math.min(max, Math.max(min, tEnd - t0 + 0.5))))
  const call = findCall(sentences, dur)
  if (call) {
    const start = r2(Math.max(0.3, Math.min(call.at - 0.7, dur - 2.2)))
    const head = call.title === 'Kommentiere' ? 'Kommentar' : 'Nachricht'
    void head
    out.push({ type: 'hfInsert', comp: 'kommentar', prio: 0, start, end: r2(Math.min(dur - 0.05, start + 3.2)), land: 1.2, vars: { word: call.word, title: call.title } })
  }
  const steps = findSteps(words)
  if (steps) {
    const start = r2(Math.max(0.3, steps[0].s - 0.15))
    const end = span(start, steps[2].s + 0.9, 2.2, 3.6)
    const t2 = r2(steps[1].s - start), t3 = r2(steps[2].s - start)
    if ((seed >>> 3) % 2) out.push({ type: 'hfInsert', comp: 'nodes', prio: 1, start, end, land: t3, vars: { steps: steps.map((x) => [x.label, r2(x.s - start), x.icon]), title: 'So läuft es' } })
    else out.push({ type: 'hfInsert', comp: 'ablauf', prio: 1, start, end: r2(Math.min(dur - 0.05, start + Math.max(3.2, t3 + 1.3))), land: t3, vars: { s1: steps[0].label, i1: steps[0].icon, s2: steps[1].label, i2: steps[1].icon, s3: steps[2].label, i3: steps[2].icon, t2, t3 } })
  }
  const shown = showWindows(sentences)
  let nAmt = 0
  for (const a of findAmounts(sentences, parseAmount)) {
    if (shown.some(([s0, s1]) => a.at >= s0 && a.at <= s1)) continue
    if (nAmt++ % 2 === 0) {
      const landAt = a.at + 0.15
      const st = r2(Math.max(0.3, landAt - 1.62))
      const ld = r2(Math.min(2.2, Math.max(0.9, landAt - st)))
      out.push({ type: 'hfInsert', comp: 'umsatz', prio: 2, start: st, end: r2(Math.min(dur - 0.05, st + 3.2)), land: ld, vars: { amount: a.value, land: ld, label: /^(in |im |pro |heute)/.test(a.label) ? `Umsatz · ${a.label}` : 'Umsatz' } })
      continue
    }
    const start = r2(Math.max(0.3, a.at - 0.9))
    const land = r2(a.at + 0.15 - start)
    const label = /^Umsatz$|^verdient$/.test(a.label) ? 'Umsatz' : 'Umsatz'
    const pill = /^(in |im |pro |heute)/.test(a.label) ? a.label : ''
    out.push({ type: 'hfInsert', comp: 'number', prio: 2, start, end: span(start, a.at + 1.2, 2.2, 3), land, vars: { value: a.value, suffix: '€', label, pill, land } })
  }
  for (const sp of findSpans(sentences)) {
    const start = r2(Math.max(0.3, sp.at - 0.8))
    const land = r2(sp.at + 0.15 - start)
    out.push({ type: 'hfInsert', comp: 'number', prio: 3, start, end: span(start, sp.at + 1.1, 2, 2.8), land, vars: { value: sp.value, suffix: sp.unit, label: sp.unit === 'Prozent' ? 'Anteil' : 'Zeit', pill: '', land, clock: sp.unit !== 'Prozent' } })
  }
  for (const c of findContrast(sentences)) {
    const start = r2(Math.max(0.3, c.at - 0.1))
    out.push({ type: 'hfInsert', comp: 'serifpair', prio: 3, start, end: span(start, c.end, 2, 3.6), land: 1, vars: { a: rel(c.a, start), b: rel(c.b, start) } })
  }
  const neg = findNegation(words)
  if (neg) {
    const i = words.findIndex((w) => w.s === neg.at)
    const ws = words.slice(i, i + 3)
    const start = r2(Math.max(0.3, neg.at - 0.08))
    void ws
    out.push({ type: 'hfInsert', comp: 'produkt', prio: 4, start: r2(Math.max(0.3, neg.at - 0.12)), end: r2(Math.min(dur - 0.05, Math.max(0.3, neg.at - 0.12) + 3)), land: 1.62, vars: { w1: neg.w1, w2: neg.w2, w3: neg.w3 } })
  }
  // every other sentence with a real key word (a noun inside the sentence, 6+ letters, no question): stretched words,
  // a statement or a stack take turns; at most 3 / 2 / 2 of them per video, so no scene type carries the video
  const used = { iconword: 0, statement: 0 }
  const more = dur > 55 ? 1 : 0 // a long video takes one more of each
  const CAP = { iconword: 6 + 2 * more, statement: 2 + more }
  // clauses, not whole sentences (a 60 s video had three long sentences and so three graphics): cut after a comma
  // or full stop once four words are in, and after ten words at the latest
  const clauses = sentences.flatMap((x) => {
    const parts = []
    let cur = []
    for (const w of x.words) {
      cur.push(w)
      if ((/[,.;:!?]$/.test(w.w) && cur.length >= 4) || cur.length >= 10) { parts.push(cur); cur = [] }
    }
    if (cur.length >= 3) parts.push(cur)
    else if (parts.length) parts.at(-1).push(...cur)
    return parts.map((ws) => ({ s: ws[0].s, e: ws.at(-1).e, text: ws.map((w) => w.w).join(' '), words: ws }))
  })
  let n = 0
  for (const x of clauses) {
    const ws = x.words.filter((w) => bare(w.w))
    if (ws.length < 3 || /\?/.test(x.text)) continue
    const kk = kineticOf(x)
    const keyIdx = kk ? ws.findIndex((w) => w.s === kk.keyAt) : -1
    if (keyIdx < 1 || !/^\p{L}{5,}$/u.test(bare(ws[keyIdx].w))) continue
    n++
    const meaning = ws.some((w) => MEANING_NEG.test(clean(w.w))) ? 'red' : ws.some((w) => MEANING_PAY.test(clean(w.w))) ? 'gold' : 'concept'
    const build = {
      // the key word under an icon that fits a word of the clause (user 2026-11-15: clean motion graphics, no text slabs)
      iconword: () => {
        const ki = [keyIdx, ...ws.map((_, i) => i).filter((i) => i !== keyIdx)].find((i) => iconOf(ws[i].w))
        if (ki == null) return null
        const kw = ws[ki]
        const lead = ws.slice(Math.max(0, ki - 3), ki).map((w) => bare(w.w)).join(' ').toLowerCase()
        const start = r2(Math.max(0.3, Math.min(kw.s - 0.5, ws[0].s - 0.05)))
        return { type: 'hfInsert', comp: 'iconword', prio: 6, start, end: span(start, kw.s + 1.1, 1.8, 2.8), land: r2(kw.s - start), vars: { icon: iconOf(kw.w), key: bare(kw.w), lead, keyAt: r2(kw.s - start), tone: n % 3 === 2 ? 'dark' : 'light' } }
      },
      stretch: () => {
        const a0 = Math.max(0, Math.min(keyIdx - 1, ws.length - 3))
        const pick = ws.slice(a0, a0 + 3).filter((w) => !STOPK.test(bare(w.w)) || w === ws[keyIdx]).filter((w, i2, arr) => !i2 || clean(w.w) !== clean(arr[i2 - 1].w))
        if (pick.length < 2) return null
        const start = r2(Math.max(0.3, pick[0].s - 0.08))
        return { type: 'hfInsert', comp: 'stretch', prio: 6, start, end: span(start, pick.at(-1).s + 0.6, 1.4, 2.4), land: 0.4, vars: { words: rel(pick, start), tone: n % 2 ? 'blue' : 'white' } }
      },
      statement: () => {
        if (ws.length < 4) return null
        const a0 = Math.max(0, Math.min(keyIdx - 4, ws.length - 7))
        const take = ws.slice(a0, a0 + 7)
        const start = r2(Math.max(0.3, take[0].s - 0.08))
        return { type: 'hfInsert', comp: 'statement', prio: 6, start, end: span(start, take.at(-1).e ?? take.at(-1).s + 0.4, 1.8, 3.2), land: 0.5, vars: { words: rel(take, start), key: take.indexOf(ws[keyIdx]), tone: (n >>> 1) % 2 ? 'pale' : 'blue' } }
      },
      stack: () => {
        if (ws.length < 6) return null
        const lines = []
        let cur = []
        const flush = (role) => { if (cur.length) lines.push([cur.map((w) => bare(w.w)).join(' '), cur[0], role]); cur = [] }
        ws.slice(0, 11).forEach((w, i) => {
          if (i === keyIdx) { flush('body'); cur = [w]; flush('key'); return }
          cur.push(w)
          if (cur.length === 3) flush(lines.length ? 'body' : 'lab')
        })
        flush('body')
        const ls = lines.slice(0, 4)
        if (!ls.some((l) => l[2] === 'key')) return null
        const start = r2(Math.max(0.3, ls[0][1].s - 0.1))
        const lastW = ws[Math.min(ws.length, 11) - 1]
        return { type: 'hfInsert', comp: 'stack', prio: 6, start, end: span(start, lastW.e ?? lastW.s + 0.4, 2, 3.4), land: 0.5, vars: { lines: ls.map(([t, w, role]) => [t, r2(w.s - start), role]), meaning } }
      },
    }
    // mostly icons; every third clause a calm blue statement card
    const order = (n + seed) % 3 === 2 ? ['statement', 'iconword'] : ['iconword', 'statement']
    for (let j = 0; j < 2; j++) {
      const kind = order[j]
      if (used[kind] >= CAP[kind]) continue
      const sc = build[kind]()
      if (!sc) continue
      used[kind]++
      out.push(sc)
      break
    }
  }
  // nothing over the moments where he shows his screen (user 2026-11-15: "wenn er Umsatz zeigt, dann soll er auch
  // das zeigen und keine Motion Graphics"); every scene gets another camera path than the one before
  // the video ends on him: nothing in the last 1.2 s except the comment call
  const keep = out.filter((x) => x.end - x.start >= 1.4 && (x.comp === 'kommentar' || x.end <= dur - 1.2) && !shown.some(([s0, s1]) => x.start < s1 && x.end > s0)).sort((a, b) => a.start - b.start)
  keep.forEach((x, i) => (x.vars.cam = (i + seed) % 4))
  return keep.sort((a, b) => a.prio - b.prio || a.start - b.start)
}

// "zeig" / "schau" are left out: "eine Anleitung, wo ich dir alles zeige" blocked the last 15 s of a video
const SHOW = /\b(siehst|seht|sieht man|konto|umsätze|neu ?laden|lade\w*|aktualisier\w*|seite|screenshot|bildschirm|dashboard|beweis|proof|live|einnahmen|kontostand)\b/i
/** Where he shows something on his screen: these sentences (plus a short tail) stay free of graphics. */
export function showWindows(sentences) {
  return sentences.filter((x) => SHOW.test(x.text)).map((x) => [r2(x.s - 0.3), r2(x.e + 1.2)])
}

/** The money card and the comment end card as their HyperFrames scenes (null when it does not fit). */
export function toHf(x, dur) {
  if (x.type === 'moneyShow') {
    const start = r2(x.start)
    const land = r2(Math.min(2.2, Math.max(0.9, x.te ?? 1.62)))
    const end = r2(Math.min(dur - 0.05, start + 3))
    return end - start >= 1.6 ? { type: 'hfInsert', comp: 'number', start, end: r2(Math.min(dur - 0.05, start + 2.8)), land, vars: { value: x.v1, suffix: '€', label: 'Umsatz', pill: '', land } } : null
  }
  if (x.type === 'ctaEnd') {
    // the word is typed while he says it, sent, and the title lands after it
    const start = r2(Math.max(0.3, x.start - 0.35))
    const end = r2(Math.min(dur - 0.05, start + 3))
    return end - start >= 2.0 ? { type: 'hfInsert', comp: 'search', start, end, land: 0.6, vars: { query: x.word, mode: 'comment', head: 'Kommentar', typeAt: 0.55 } } : null
  }
  return null
}

/** The footage accent made strong enough for a graphic: saturation at least 55 %, lightness 58-68 %; gold without one. */
export function boostAccent(hex) {
  if (!/^#[0-9a-f]{6}$/i.test(hex ?? '')) return '#E0B062'
  const n = parseInt(hex.slice(1), 16)
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255)
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn
  let h = 0
  if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4
  h = (h * 60 + 360) % 360
  const s2 = Math.max(0.55, d ? d / (1 - Math.abs(2 * l - 1)) : 0)
  const l2 = Math.min(0.68, Math.max(0.58, l))
  const c = (1 - Math.abs(2 * l2 - 1)) * s2, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l2 - c / 2
  const [R, G, B] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]
  return '#' + [R, G, B].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('')
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/'/g, '&#39;').replace(/</g, '&lt;')

// ------------------------------------------------------------------ nothing from the network at render time
// Cloud Just Cut 2026-11-28 (Claude Code cloud session, Ubuntu 24.04 as root): HyperFrames failed on every video with
// "sub_timeline_script_failure: A sub-composition timeline script failed to load (https://cdn.jsdelivr.net/npm/gsap@3.15.0
// ...)": the cloud network does not reach cdn.jsdelivr.net, HyperFrames' own CDN interception does not cover the
// sub-compositions, and the worker skipped the graphics without a word. Reproduced on Linux with jsdelivr blocked; with
// GSAP served from the render folder it renders. Fonts the same way: a family the page does not declare is fetched by
// HyperFrames from Google Fonts at compile time (blocked there too: Oswald, JetBrains Mono ... fell back to DejaVu).
export const GSAP_CDN = 'https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js'
export const GSAP_LOCAL = 'vendor/gsap.min.js'
/** GSAP 3.15.0 as HyperFrames vendors it: the gsap package if installed, else HyperFrames' own copy in the npx cache. */
export function findGsap({ roots = [path.join(process.env.LOCALAPPDATA ?? '', 'npm-cache', '_npx'), path.join(process.env.npm_config_cache ?? path.join(os.homedir(), '.npm'), '_npx'), path.join(os.homedir(), '.npm', '_npx')] } = {}) {
  const own = path.resolve(MOGRAPH, '..', 'node_modules', 'gsap', 'dist', 'gsap.min.js')
  if (existsSync(own) && JSON.parse(readFileSync(path.resolve(own, '..', '..', 'package.json'), 'utf8')).version === '3.15.0') return own
  for (const r of roots) {
    let dirs = []
    try {
      dirs = readdirSync(r)
    } catch {
      continue
    }
    for (const d of dirs) {
      const f = path.join(r, d, 'node_modules', 'hyperframes', 'dist', 'vendor', 'npm', 'gsap@3.15.0', 'dist', 'gsap.min.js')
      if (existsSync(f)) return f
    }
  }
  return null
}

// every family the scenes and themes use (mograph/compositions, lib/mgtheme.mjs FONT_PAIRS), from mograph/assets/fonts
export const FACES = [
  ['Inter', 'inter-latin-wght-normal', 'normal', '100 900'], ['Inter', 'inter-latin-wght-italic', 'italic', '100 900'],
  ['Montserrat', 'montserrat-latin-wght-normal', 'normal', '100 900'], ['Montserrat', 'montserrat-latin-wght-italic', 'italic', '100 900'],
  ['Playfair Display', 'playfair-display-latin-wght-normal', 'normal', '400 900'], ['Playfair Display', 'playfair-display-latin-wght-italic', 'italic', '400 900'],
  ['Instrument Serif', 'instrument-serif-latin-400-normal', 'normal', '400'], ['Instrument Serif', 'instrument-serif-latin-400-italic', 'italic', '400'],
  ['Oswald', 'oswald-latin-wght-normal', 'normal', '200 700'],
  ['JetBrains Mono', 'jetbrains-mono-latin-wght-normal', 'normal', '100 800'], ['JetBrains Mono', 'jetbrains-mono-latin-wght-italic', 'italic', '100 800'],
  ['League Gothic', 'league-gothic-latin-400-normal', 'normal', '400'],
]
/** The @font-face rules of every bundled family (only files that exist in fontDir). */
export function fontFaceCss(fontDir = path.join(MOGRAPH, 'assets', 'fonts')) {
  return FACES.filter(([, f]) => existsSync(path.join(fontDir, `${f}.woff2`))).map(([fam, f, style, weight]) => `@font-face { font-family: '${fam}'; src: url('assets/fonts/${f}.woff2') format('woff2'); font-style: ${style}; font-weight: ${weight}; font-display: block; }`).join(' ')
}

/** index.html of one render: every insert after the other, each as its scene with its values. */
export function hfIndex(inserts, { width, height, bg = '#0a0b0d', calm = false, gsap = GSAP_CDN, fonts = '' }) {
  let at = 0
  const hosts = inserts.map((x, i) => {
    const d = r2(x.end - x.start)
    // host id = scene root id = timeline key (else HyperFrames waits 45 s per scene); a scene used again is its own copy
    const id = x.inst ?? x.comp
    const h = `      <div id="${id}" class="clip" data-composition-id="${id}" data-composition-src="compositions/${id}.html" data-variable-values='${esc(JSON.stringify(x.vars ?? {}))}' data-track-kind="graphics" data-start="${r2(at)}" data-duration="${d}" data-track-index="1" data-width="${width}" data-height="${height}"></div>`
    x.offset = r2(at)
    at += d
    return h
  })
  return {
    total: r2(at),
    html: `<!doctype html>
<html lang="de">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=${width}, height=${height}" />
    <script src="${gsap}"></script>
${calm ? `    <script>${calmCameraScript()}</script>
` : ''}    <style>${fonts}${fonts ? ' ' : ''}* { margin: 0; padding: 0; box-sizing: border-box; } html, body { width: ${width}px; height: ${height}px; overflow: hidden; background: ${bg}; } #main { position: relative; width: 100%; height: 100%; }</style>
  </head>
  <body>
    <div id="main" data-composition-id="main" data-start="0" data-duration="${r2(at)}" data-width="${width}" data-height="${height}">
${hosts.join('\n')}
    </div>
    <script>window.__timelines = window.__timelines || {}; window.__timelines["main"] = gsap.timeline({ paused: true });</script>
  </body>
</html>
`,
  }
}

// the id prefix of each scene's inner elements (kinetic: #kn-l1 ...); a copy gets its own (#kn2-l1)
const PREFIX = { lstamp: 'ls', lcounter: 'lc', lgears: 'lg', lorbit: 'lo', lbars: 'lb', lcurve: 'lv', jpaper: 'jp', jkinetic: 'jk', jstar: 'js', jgraph: 'jg', jlogo: 'jo', jpills: 'pl', jcircles: 'jc', jslider: 'sl', jtitle: 'jt', sidehead: 'sh', chapters: 'ch', uicard: 'uc', splitword: 'sw', iconword: 'iw', kinetic: 'kn', stat: 'st', gauge: 'ga', umsatz: 'us', produkt: 'pd', ablauf: 'ab', woche: 'wo', kommentar: 'km', stretch: 'sr', stack: 'sk', number: 'nb', flip: 'fl', serifpair: 'sp', statement: 'stm', nodes: 'nd', search: 'se' }
/** A second mount of a scene: every id renamed, so two copies on one page never reach each other's elements. */
export function cloneScene(src, comp, inst, n) {
  let s = src.replace(new RegExp('\\b' + comp + '\\b', 'g'), inst)
  const pre = PREFIX[comp]
  if (pre) s = s.replace(new RegExp(String.raw`(["#'\s.])${pre}-`, 'g'), `$1${pre}${n}-`)
  return s
}

// owner 2026-12-03 "die Schrift ist überall zu groß ... nicht an den Rand": the scenes on the shared kits (dkit, nkit) shrink
// their text themselves; the older stand-alone scenes get every CSS font size scaled down here
export const TYPE_SCALE = 0.78
export function smallerType(src, k = TYPE_SCALE) {
  if (/\bdk-t\b|\bnk-t\b/.test(src)) return src
  return src.replace(/(font-size\s*:\s*)([\d.]+)(vh|vw|vmin|px)/g, (_, a, n, u) => `${a}${+(Number(n) * k).toFixed(2)}${u}`)
}

/** Renders all inserts in one HyperFrames pass; returns the clip (inserts get .offset into it) or null. */
export async function renderHf(inserts, { width, height, tmpDir, tag, log = () => {}, alpha = false, calm = true }) {
  if (!inserts.length) return null
  // the scene kit missing is an error, never a quiet video without graphics
  if (!existsSync(path.join(MOGRAPH, 'compositions'))) throw new Error(`Grafik-Szenen fehlen (${path.join(MOGRAPH, 'compositions')})`)
  const w = width % 2 ? width + 1 : width
  const h = height % 2 ? height + 1 : height
  const dir = path.join(tmpDir, `${tag}-hf`)
  rmSync(dir, { recursive: true, force: true })
  mkdirSync(path.join(dir, 'compositions'), { recursive: true })
  // the scene files are authored at 1080x1920; their root takes the size of this render (landscape too)
  const seen = {}
  for (const x of inserts) {
    const k = (seen[x.comp] = (seen[x.comp] ?? -1) + 1)
    x.inst = k ? `${x.comp}${k + 1}` : x.comp
    // sceneSource: the design variants (d*.html) get their shared kit inlined (lib/mgdesign.mjs)
    let src = sceneSource(x.comp).replace(/data-width="\d+" data-height="\d+"/, `data-width="${w}" data-height="${h}"`)
    if (k) src = cloneScene(src, x.comp, x.inst, k + 1)
    src = smallerType(themeScene(src, x.inst, x.vars))
    writeFileSync(path.join(dir, 'compositions', `${x.inst}.html`), src)
  }
  // fonts the scenes bring along (Instrument Serif is not bundled with HyperFrames)
  const fontDir = path.join(MOGRAPH, 'assets', 'fonts')
  if (existsSync(fontDir)) cpSync(fontDir, path.join(dir, 'assets', 'fonts'), { recursive: true })
  copyFileSync(path.join(MOGRAPH, 'hyperframes.json'), path.join(dir, 'hyperframes.json'))
  copyFileSync(path.join(MOGRAPH, 'meta.json'), path.join(dir, 'meta.json'))
  // the calm camera (rule 29, Benya 2026-11-25 "er zoomt zu krass"): every scene's camera inside the zoom budget
  if (calm) for (const x of inserts) { x.vars = calmVars(x.vars); x.calm = true }
  // GSAP and the fonts from the render folder, never from a CDN (blocked in the Claude cloud, see GSAP_LOCAL)
  let gsapFile = findGsap()
  if (!gsapFile) {
    // HyperFrames not in the npx cache yet (first video): fetch it now, it brings its GSAP copy along
    const [f0, a0, h0] = viaCmd(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['-y', `hyperframes@${HF_VERSION}`, '--version'])
    await execFileP(f0, a0, { ...h0, cwd: dir, timeout: 10 * 60_000, env: { ...process.env, HYPERFRAMES_NO_UPDATE_CHECK: '1', HYPERFRAMES_TELEMETRY: '0' } }).catch(() => null)
    gsapFile = findGsap()
  }
  if (gsapFile) {
    mkdirSync(path.join(dir, 'vendor'), { recursive: true })
    copyFileSync(gsapFile, path.join(dir, GSAP_LOCAL))
  } else log('  WARNUNG: keine lokale GSAP-Kopie gefunden, die Grafik-Seite lädt sie aus dem Netz (cdn.jsdelivr.net)')
  const { html, total } = hfIndex(inserts, { width: w, height: h, calm, gsap: gsapFile ? GSAP_LOCAL : GSAP_CDN, fonts: fontFaceCss(), ...(alpha ? { bg: 'transparent' } : {}) })
  writeFileSync(path.join(dir, 'index.html'), html)
  const out = path.join(dir, alpha ? 'hf.mov' : 'hf.mp4')
  const t0 = performance.now()
  // with a core budget (several worker instances on one server) its Chrome workers stay inside it; else 'auto'
  // no budget set: HyperFrames' 'auto' starts one Chrome per core (16 on a PC), which only fights itself: 6 workers took 89 s
  // against 101 s for auto on the same 38.7 s of graphics (16 threads, BelowNormal); small machines keep auto
  const workers = Number(process.env.WORKER_CPUS) > 0 ? ['-w', String(Math.max(1, Math.floor(cpuBudget() / 2)))] : os.availableParallelism() > 8 ? ['-w', '6'] : []
  // npx is a .cmd on Windows: through cmd.exe with quoted arguments (no shell option: DEP0190, and an output path with a
  // space in the user name broke the joined command line)
  const [file, args, how] = viaCmd(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['-y', `hyperframes@${HF_VERSION}`, 'render', '-q', 'high', ...workers, ...(alpha ? ['--format', 'mov'] : []), '-o', out])
  try {
    await execFileP(file, args, { ...how, cwd: dir, maxBuffer: 64 * 1024 * 1024, timeout: 15 * 60_000, env: { ...process.env, HYPERFRAMES_NO_UPDATE_CHECK: '1', HYPERFRAMES_TELEMETRY: '0' } })
  } catch (e) {
    // the reason is in HyperFrames' own output, not in "Command failed: npx ..."
    const said = [e.stderr, e.stdout].map((x) => String(x ?? '')).join('\n').split(/\r?\n/).map((l) => l.replace(/\u001b\[[0-9;]*m/g, '').trim()).filter(Boolean)
    const why = said.filter((l) => /error|fail|cannot|could not|not found|timeout|refused|sandbox|ERR_/i.test(l)).slice(-4).join(' | ') || said.slice(-4).join(' | ')
    throw new Error(`HyperFrames-Render fehlgeschlagen${e.killed ? ' (Zeitlimit)' : ''}: ${why || e.message}`.slice(0, 600))
  }
  if (!existsSync(out)) throw new Error('HyperFrames hat keine Datei geschrieben')
  log(`  HyperFrames: ${inserts.length} Grafik(en), ${total} s ⏱ ${((performance.now() - t0) / 1000).toFixed(1)} s`)
  return out
}

/**
 * The part of one scene in the rendered pass, one frame in from both of its edges (the frame at an edge belongs to the
 * neighbouring scene or the page's background: single-frame flashes at every scene cut, QA 2026-11-24), padded with its
 * last frame so it still covers its whole window.
 */
export const edgeTrim = (offset, d) => `trim=start=${r2(offset + 1 / 30)}:end=${r2(offset + d - 1 / 30)},setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop_duration=${r2(2 / 30)}`

/** ffmpeg filter that lays every insert full frame over the video at its time. */
/** The speaker window of the split scene (must match compositions/splitword.html: 4vw / 46vw x 25.9vw; portrait 8vw, 8vh, 84vw x 40vh). */
export function splitRect(width, height, side = 'left') {
  if (height > width) return { x: Math.round(0.08 * width), y: Math.round(0.08 * height), w: Math.round(0.84 * width) & ~1, h: Math.round(0.4 * height) & ~1 }
  const w = Math.round(0.46 * width) & ~1
  const h = Math.round(0.259 * width) & ~1
  return { x: Math.round((side === 'right' ? 0.5 : 0.04) * width), y: Math.round(0.5 * height - 0.1295 * width), w, h }
}


/**
 * `video` / `clip` / `maskInput` name the inputs (defaults: a pass of its own, [0:v] video, [1:v] clip, [2:v] mask);
 * `prefix` and `out` let the same graph sit inside a larger one (the one-pass finish, lib/onepass.mjs).
 */
export function hfOverlayFilter(inserts, { width, height, hard = false, maskInput = 2, video = '0:v', clip = 1, prefix = '', out = 'vout', fly: fly0 = 0 }) {
  const n = inserts.length
  const splits = inserts.map((x, i) => [x, i]).filter(([x]) => x.comp === 'splitword')
  const parts = [`[${clip}:v]scale=${width}:${height},setsar=1,split=${n}${inserts.map((_, i) => `[h${i}]`).join('')}`]
  let last = video
  if (splits.length) {
    // the speaker footage feeds the windows too
    parts.push(`[${video}]split=${splits.length + 1}[base]${splits.map(([, i]) => `[sv${i}]`).join('')}`)
    parts.push(`[${maskInput}:v]split=${splits.length}${splits.map(([, i]) => `[mk${i}]`).join('')}`)
    last = 'base'
  }
  inserts.forEach((x, i) => {
    const d = r2(x.end - x.start)
    // alpha fades at both ends (the zoom-through of the scene shows the video through it)
    // reference edit 16.39.52: a hard cut in (under the film-burn flash) and a hard cut out (into the landing zoom)
    const fades = hard ? '' : `,fade=t=in:st=0:d=0.18:alpha=1,fade=t=out:st=${r2(Math.max(0, d - 2 / 30 - 0.2))}:d=0.2:alpha=1`
    if (x.comp === 'splitword') {
      // split screen: the speaker, cropped into the rounded window, slides in from his side in 0.3 s (power3.out)
      const R = splitRect(width, height, x.vars?.side)
      const from = height > width ? -R.h - R.y : x.vars?.side === 'right' ? width - R.x : -R.w - R.x
      const axis = height > width ? 'y' : 'x'
      const pos0 = axis === 'x' ? R.x : R.y
      const move = `${pos0}+(${from})*pow(1-min(1,t/0.3),3)`
      parts.push(`[sv${i}]trim=start=${x.start}:end=${r2(x.start + d)},setpts=PTS-STARTPTS,scale=${R.w}:${R.h}:force_original_aspect_ratio=increase,crop=${R.w}:${R.h},format=yuva420p[sw${i}]`)
      parts.push(`[mk${i}]scale=${R.w}:${R.h},format=gray,trim=duration=${d},setpts=PTS-STARTPTS[mm${i}]`)
      parts.push(`[sw${i}][mm${i}]alphamerge[sa${i}]`)
      parts.push(`[h${i}]trim=start=${x.offset}:end=${r2(x.offset + d)},setpts=PTS-STARTPTS[hb${i}]`)
      parts.push(`[hb${i}][sa${i}]overlay=x='${axis === 'x' ? move : R.x}':y='${axis === 'y' ? move : R.y}':eval=frame:eof_action=pass,format=yuva420p${fades},setpts=PTS+${x.start}/TB[g${i}]`)
    } else {
      // no camera flying into the scene any more (Benya 2026-11-25: "er zoomt zu krass", rule 29): the hard mode is a
      // plain cut in and out, the soft mode a dissolve; `fly` (a scale per second of the scene) only for a proof
      const fly = fly0 > 0 ? `,scale=w='trunc(${width}*(1+${fly0}*t/${d})/2)*2':h=-2:eval=frame,crop=${width}:${height}` : ''
      // one frame in from both ends of the segment: the frame at a segment edge was the next scene or the dark index
      // background (single-frame flashes at every scene cut, QA 2026-11-24). The trimmed segment still covers the whole
      // window, [start, end]: it starts at `start` and holds its last frame
      parts.push(`[h${i}]${edgeTrim(x.offset, d)}${fly},format=yuva420p${fades},setpts=PTS+${x.start}/TB[g${i}]`)
    }
    const next = i === n - 1 ? 'vout' : `o${i}`
    parts.push(`[${last}][g${i}]overlay=0:0:enable='between(t,${x.start},${r2(x.start + d - 0.001)})':eof_action=pass[${next}]`)
    last = next
  })
  return relabel(parts.join(';'), prefix, out, [video])
}

/** Every internal [label] of a filter graph gets `prefix` (inputs like [0:v] and the names in `keep` stay), [vout] becomes [out]. */
export function relabel(graph, prefix = '', out = 'vout', keep = []) {
  if (!prefix && out === 'vout') return graph
  return graph.replace(/\[([A-Za-z_][\w]*)\]/g, (m, l) => (keep.includes(l) ? m : l === 'vout' ? `[${out}]` : `[${prefix}${l}]`))
}

/** A rounded-rectangle mask (white inside) for the split window. */
export async function splitMask(file, { width, height }) {
  const R = splitRect(width, height)
  const r = Math.round(Math.min(R.w, R.h) * 0.045)
  const geq = `lum='if(gt(abs(X-W/2),W/2-${r})*gt(abs(Y-H/2),H/2-${r}),if(lte(hypot(abs(X-W/2)-(W/2-${r}),abs(Y-H/2)-(H/2-${r})),${r}),255,0),255)'`
  await execFileP('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', `color=c=white:s=${R.w}x${R.h}:d=0.04`, '-vf', `format=gray,geq=${geq}`, '-frames:v', '1', file])
  return file
}

/** The on-screen UI pass: the speaker stays, the lower part of the picture blurs and darkens under the card. */
export function uiOverlayFilter(inserts, { width, height, video = '0:v', clip = 1, grad = 2, prefix = '', out = 'vout' }) {
  const n = inserts.length
  const h0 = Math.round(height * 0.6) & ~1
  const y0 = height - h0
  const parts = [`[${video}]split=${n + 1}[base]${inserts.map((_, i) => `[b${i}]`).join('')}`, `[${clip}:v]scale=${width}:${height},split=${n}${inserts.map((_, i) => `[u${i}]`).join('')}`, `[${grad}:v]split=${n}${inserts.map((_, i) => `[gm${i}]`).join('')}`]
  let last = 'base'
  inserts.forEach((x, i) => {
    const d = r2(x.end - x.start)
    const en = `between(t,${x.start},${r2(x.start + d - 0.001)})`
    parts.push(`[b${i}]trim=start=${x.start}:end=${r2(x.start + d)},setpts=PTS-STARTPTS,crop=iw:${h0}:0:${y0},colorchannelmixer=rr=0.55:gg=0.55:bb=0.55,format=yuva420p[bl${i}]`)
    parts.push(`[gm${i}]scale=${width}:${h0},format=gray,trim=duration=${d},setpts=PTS-STARTPTS[gg${i}]`)
    parts.push(`[bl${i}][gg${i}]alphamerge,fade=t=in:st=0:d=0.2:alpha=1,fade=t=out:st=${r2(Math.max(0, d - 0.18))}:d=0.18:alpha=1,setpts=PTS+${x.start}/TB[bd${i}]`)
    parts.push(`[u${i}]${edgeTrim(x.offset, d)},format=yuva444p,setpts=PTS+${x.start}/TB[uc${i}]`)
    // the side layout brings its own black gradient: no blur under it
    parts.push(x.comp === 'sidehead' || x.comp === 'jtitle' ? `[${last}]null[m${i}];[bd${i}]nullsink` : `[${last}][bd${i}]overlay=0:${y0}:enable='${en}':eof_action=pass[m${i}]`)
    const next = i === n - 1 ? 'vout' : `o${i}`
    parts.push(`[m${i}][uc${i}]overlay=0:0:enable='${en}':eof_action=pass[${next}]`)
    last = next
  })
  return relabel(parts.join(';'), prefix, out, [video])
}

export async function overlayUi({ video, clip, inserts, out, width, height }) {
  const grad = out.replace(/\.mp4$/, '-grad.png')
  const h0 = Math.round(height * 0.6) & ~1
  await execFileP('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', `color=c=white:s=${width}x${h0}:d=0.04`, '-vf', `format=gray,geq=lum='clip(Y/(H*0.4),0,1)*255'`, '-frames:v', '1', grad])
  await execFileP('ffmpeg', ['-v', 'error', '-y', '-i', video, '-i', clip, '-loop', '1', '-i', grad, '-filter_complex', uiOverlayFilter(inserts, { width, height }), '-map', '[vout]', '-map', '0:a?', ...midEncode('medium', 16), '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-movflags', '+faststart', out], { maxBuffer: 64 * 1024 * 1024 })
  return out
}

/** Lays the rendered inserts over the video; the sound stays untouched. */
export async function overlayHf({ video, clip, inserts, out, width, height, hard = false }) {
  const mask = inserts.some((x) => x.comp === 'splitword') ? await splitMask(out.replace(/\.mp4$/, '-mask.png'), { width, height }) : null
  await execFileP('ffmpeg', ['-v', 'error', '-y', '-i', video, '-i', clip, ...(mask ? ['-loop', '1', '-i', mask] : []), '-filter_complex', hfOverlayFilter(inserts, { width, height, hard }), '-map', '[vout]', '-map', '0:a?', ...midEncode('medium', 16), '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-movflags', '+faststart', out], { maxBuffer: 64 * 1024 * 1024 })
  return out
}

/**
 * Scenes of a rendered pass that show only stage colour (customer test 2026-11-28: kinetic-text windows stayed empty
 * navy for seconds). Per insert a small frame at 0.35 s and at 60 % of its window; a frame counts as content when
 * enough pixels are near the scene's ink / accent colours or far from the stage's luma. Returns the empty inserts.
 * `inserts` carry .offset from renderHf; frames are taken from `file` (the pass), 108 px wide.
 */
export async function blankWindows(file, inserts, { width, height, min = 12 } = {}) {
  const w = 108, h = Math.max(2, Math.round((w * height) / width / 2) * 2)
  const hex = (c) => (/^#[0-9a-f]{6}$/i.test(c ?? '') ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) : null)
  const luma = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b
  const out = []
  for (const x of inserts) {
    if (x.offset == null) continue
    const v = x.vars ?? {}
    const cs = [v.ink, v.accent, v.accent2].map(hex).filter(Boolean)
    const st = [v.bg, v.bg2].map(hex).filter(Boolean).map(luma)
    if (!st.length) continue // a scene without a stage colour (its own look) is not judged
    const lo = Math.min(...st) - 70, hi = Math.max(...st) + 70
    const d = x.end - x.start
    let shown = false
    for (const t of [Math.min(0.35, d / 2), d * 0.6]) {
      const { stdout } = await execFileP('ffmpeg', ['-v', 'error', '-ss', String(x.offset + t), '-i', file, '-frames:v', '1', '-vf', `scale=${w}:${h}`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { encoding: 'buffer', maxBuffer: 8 * 1024 * 1024 })
      let k = 0
      for (let i = 0; i + 2 < stdout.length; i += 3) {
        const p = [stdout[i], stdout[i + 1], stdout[i + 2]], y = luma(p)
        if (y < lo || y > hi || cs.some((c) => Math.abs(p[0] - c[0]) + Math.abs(p[1] - c[1]) + Math.abs(p[2] - c[2]) < 100)) k++
      }
      if (k >= min) { shown = true; break }
    }
    if (!shown) out.push(x)
  }
  return out
}
