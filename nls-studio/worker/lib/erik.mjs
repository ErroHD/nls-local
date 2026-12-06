// Storytelling renderer built on Erik's editor (tiktok-videos/erik-editor in this repo,
// installed at <Tiktok Videos>/erik-editor). The owner asked to use it for storytelling videos.
// This module fills in his project.json automatically from the voiceover transcript (cuts every
// 2-3 s with clips that fit the sentence, his proven inserts, his sound cues, a caption style that
// changes per video) and then runs his tools: captions, cutlist, safezone, cut, render, mix, finish.
// His rules: docs/video-style/erik-STIL.md and erik-EFFEKTE.md.
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { moneyName, moneyScenes, nextMoney, openAmount } from './moneyfx.mjs'
import { HOOK_FAMILIES, planHooks } from './hookfx.mjs'
import { fixVoice, fixWords } from './wordfix.mjs'
import { applySoundKit, pickKit } from './soundkit.mjs'
import { pauseCaptions, sfx as sfxAt, spreadStyles, varyErik } from './erikvary.mjs'
import { ERIK_SOUNDS, gainFor } from './sfx-levels.mjs'
import { CAP_ANIMS, CUT_FX, MG_PACKS, cutFxOptions, designInserts, ERIK_DESIGNS, pickFresh, toolTheme } from './variety.mjs'
import { capLookOf, pickCapVariant } from './capvariants.mjs'
import { applyCapLook, CAP_LOOKS, capSystem, pickCapSystem, enhanceCaptions, flyInSfx, pickFontSet, pickStoryLook, STORY_VARIANTS } from './caption-fx.mjs'
import { planKfx } from './kfx.mjs'
import { cutVoice, loadEnergy, speechSpans } from './voicecut.mjs'
import { ensureMezz } from './mezz.mjs'
import { writeSlotRoll } from './slotsfx.mjs'
import { clipFits, dropFraming } from './aspect.mjs'
import { mixCamera } from './mgcam.mjs'
import { thinToGap } from './editstyle.mjs'
import { clashes, fitScore, hasTopic, isParty, sceneOf, wantedTags } from './clip-match.mjs'
import { captionSkip, directedSfx, PROFILE_AXES, pickProfile, placeGiants, profileName, storyAllowed, textFlySfx, thinGraphics, visibleSfx } from './storyfx.mjs'
import { applyCaptionPlan } from './director.mjs'
import { cuesToSfx, spaceSfx } from './sfx-levels.mjs'
import { captionSfx, planCaptions, planCinema } from './cinema.mjs'
const DEAD_MODELS = /\b(krypto|crypto|kryptos|trading|daytrading|forex|dropshipping|ecom|e-?commerce|amazon|fba|nfts?|sportwetten|gambling)\b/i
import { copyFileSync, existsSync, linkSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync, renameSync } from 'node:fs'
import { cpuBudget, threadEnv, venvPython } from './cpu.mjs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { rng } from './broll.mjs'
import { parseAmount } from './scenes.mjs'
import { storyGraphics } from './storymg.mjs'
import { topicOf } from './topics.mjs'
import { erikInk, erikStacks, inkStacks, pickStackLook, sampleWarmth, warmShare } from './keystack.mjs'

export const STYLES = ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8', 'S9', 'S10', 'S11', 'S12', 'S13', 'S14', 'S15', 'S16', 'S17', 'S18', 'S19']
const GREEN = [34, 197, 94]
const RED = [239, 68, 68]
const pick = (arr, rand) => arr[Math.floor(rand() * arr.length)]
const clean = (w) => String(w || '').replace(/[.,!?;:„“"]+/g, '')
const r2 = (x) => Math.round(x * 100) / 100

const ZERO = /(nichts|null|keinen cent)\b.*\bverdien|verdien\w*\b.*\b(nichts|null|keinen cent)\b|\b(null euro|0 euro)\b|0,00 ?€/i
const COMMENT = /\b(schreiben mir|schrieben mir|in den kommentaren|unter meinen videos)\b/
// the call to action ("Kommentiere das Wort Skill ...") becomes a big end title with the word
const CTA = /\b(kommentier\w*|schreib\w*)\s+(?:mir\s+)?(?:jetzt\s+)?(?:einfach\s+)?(?:das\s+wort\s+)?[„"]?([A-Za-zÄÖÜäöüß]{3,})/i
// nouns that carry no message on their own ("Gott sei Dank", "die Leute", "mal so ein Ding")
const STACK_STOP = /^(gott|dank|leute|typen|typ|dinge?|sachen?|sache|mal|male|jahr(e|en)?|tag(e|en)?|woche(n)?|monat(e|en)?|minute(n)?|stunde(n)?|uhr|euro|video|videos|frage|fragen|mensch|menschen|teil|ende|anfang|stelle|grund|beispiel|prozent|tiktok|instagram|youtube)$/i
const FILLER = /^(irgendwie|irgendwelche|irgendein|irgendeine|irgendeinen|irgendwas|sowas|gerade|wirklich|eigentlich|vielleicht|schon|etwas|etc|usw|bist|ist|sind|war|hast|hat|habe|haben|wird|werden|kann|können|musst|gebaut|da|pro|ganz|weißt|gar|nichts|alles|immer|wieder|mehr|weniger|sehr|weil|dass|das|der|die|den|dem|des|ein|eine|einen|einem|es|ist|sind|war|um|zu|zum|zur|mit|auf|in|im|an|am|und|oder|aber|nur|auch|noch|so|wie|man|du|ich|wir|sie|er|dein|deine|mein|meine|sein|seine|einfach|halt|mal|ja|nein|dann|wenn)$/i
/** Content words of a phrase (function words dropped), for short labels. */
const content = (s) => clean(s).split(/\s+/).filter((w) => w && !FILLER.test(w))

/**
 * Whisper sometimes splits numbers ("18" ".732€." or "2." "595"). Glue them back so the hook and
 * the captions show the real amount.
 */
export function normalizeWords(words) {
  const out = []
  for (const w of words) {
    const prev = out[out.length - 1]
    if (prev && /^\d{1,3}[.,]?$/.test(prev.w) && /^[.,]?\d/.test(w.w) && w.s - prev.e < 0.6) {
      const head = prev.w.replace(/[.,]$/, '')
      prev.w = head + (/^[.,]/.test(w.w) ? w.w : '.' + w.w)
      prev.e = w.e
      continue
    }
    // "TikTok" "-Shop" -> "TikTok-Shop"
    if (prev && /^-\p{L}/u.test(w.w) && w.s - prev.e < 0.4) {
      prev.w = prev.w.replace(/[.,]$/, '') + w.w
      prev.e = w.e
      continue
    }
    out.push({ ...w })
  }
  return out
}

/** "keine 10k", "nicht 5.000 €", "nie 100 Euro": an amount that is denied, never a graphic of it. */
export const negatedAmount = (text) => /\b(kein(e|en|er)?|nicht|nie|niemals|ohne)\s+(\S+\s+){0,2}\d/i.test(String(text))

/**
 * Sentences from word timestamps (a word ending in . ! ? closes one). The transcript sometimes sets no full
 * stop at all (2026-11-10: an 87 s voiceover came back as one "sentence" of commas, so his graphics, planned
 * per sentence, got one slot in the whole video); a sentence longer than `maxWords` is then split at its
 * commas, else at its longest pauses, into pieces of about 6-18 words.
 */
export function sentencesOf(words, { maxWords = 22 } = {}) {
  const raw = []
  let cur = []
  for (const w of words) {
    cur.push(w)
    if (/[.!?…]$/.test(w.w)) {
      raw.push(cur)
      cur = []
    }
  }
  if (cur.length) raw.push(cur)
  const out = []
  const split = (ws) => {
    if (ws.length <= maxWords) return out.push(ws)
    // the best cut: a comma (or the longest pause) between word 6 and the end minus 6, nearest the middle
    let best = -1
    let score = -Infinity
    for (let k = 6; k < ws.length - 6; k++) {
      const comma = /[,;:]$/.test(ws[k - 1].w) ? 1 : 0
      const gap = (ws[k].s ?? 0) - (ws[k - 1].e ?? 0)
      const sc = comma * 2 + Math.min(1, gap * 3) - Math.abs(k - ws.length / 2) / ws.length
      if (sc > score) [best, score] = [k, sc]
    }
    if (best < 0) return out.push(ws)
    split(ws.slice(0, best))
    split(ws.slice(best))
  }
  for (const ws of raw) split(ws)
  return out.map((ws) => ({ s: ws[0].s, e: ws.at(-1).e, text: ws.map((x) => x.w).join(' '), words: ws }))
}

/** Words to colour in the captions: amounts, money and topic words (max one group per caption, his rule). */
export function keywordsOf(words) {
  const keys = new Set()
  for (const w of words) {
    const t = w.w
    if (/\d/.test(t) || /€|euro/i.test(t) || topicOf(t)) keys.add(t)
  }
  return [...keys]
}

/** Brightness target over the video: dark/night start, brighter towards success (his rule). */
const targetBright = (t, dur) => 55 + 95 * Math.min(1, t / Math.max(dur, 1))
function brightAt(clip, inPoint, len) {
  const vals = clip.bright || {}
  const q = Math.min(5, Math.floor((6 * (inPoint + len / 2)) / Math.max(clip.dur, 0.1)))
  return Number(vals[String(q)] ?? 100)
}

/**
 * The cut list: a new cut every 2-3 s at a caption boundary; each cut gets a clip that fits what is
 * said in it (old-life clips only for the past, then 2-3 in a row), brightness rising over the video,
 * no clip twice while others are left.
 * @param chunks his caption chunks [[{t,s,e,k}]]
 * @param clips [{ id, file, dur, w, h, bright, categories }] (portrait clips only, his rule)
 */
export function planCuts(chunks, clips, dur, rand, usage = {}, [g0, g1] = [1.8, 2.6], { avoidFace = [] } = {}) {
  // a new shot on a phrase boundary every 1.8-2.6 s (user 2026-11-08: the 1.2 s cutting through random
  // clips was unwatchable); each shot shows what the phrase is about (data/clip-scenes.json tags)
  clips = clips.filter((c) => !c.exclude && !isParty(c.tags))
  const pastOnly = (c) => !!c.pastOnly
  const starts = []
  let last = -10
  let gap = g0 + rand() * (g1 - g0)
  for (const c of chunks) {
    if (c[0].s - last >= gap || !starts.length) {
      starts.push(starts.length ? c[0].s : 0)
      last = c[0].s
      gap = g0 + rand() * (g1 - g0)
    }
  }
  const used = new Set()
  const edl = []
  const textIn = (a, b) => chunks.filter((c) => c[0].s >= a - 0.01 && c[0].s < b).flatMap((c) => c.map((x) => x.t)).join(' ')
  // shots whose words ask for something specific ("fünfstellig", the old self) pick their clip first, so
  // the few dashboard / old clips are not used up by weaker mentions earlier in the video
  const shots = starts.map((t0, j) => {
    const t1 = j + 1 < starts.length ? starts[j + 1] : dur
    const text = textIn(t0, t1)
    const want = wantedTags(hasTopic(text) ? text : text + ' ' + textIn(t1, t1 + 1.5))
    // revenue shown on screen and the old self are the moments where the clip has to fit (user 2026-11-08)
    const strength = /(fünfstellig|sechsstellig|vierstellig|[4-7]-stellig|im monat|umsatz)/i.test(text) ? 3 : (want.get('vergangenheit') ?? 0) >= 2.5 ? 2 : 1
    // the old self only where THIS shot's words talk about it (not the next sentence)
    const past = (wantedTags(text).get('vergangenheit') ?? 0) >= 2.5
    return { j, t0, t1, text, want, strength, past }
  })
  // the first shot shows his face (user 2026-11-11: "am Anfang soll immer ein Gesicht zu sehen sein, das baut
  // Vertrauen auf"): picked first, from the clips tagged 'gesicht', another one than the last videos opened on
  const order = [shots[0], ...shots.slice(1).sort((a, b) => b.strength - a.strength || a.t0 - b.t0)]
  const isFace = (c) => (c.tags ?? []).includes('gesicht')
  const picked = new Map()
  for (const { j, t0, t1, text, want, past } of order) {
    const len = t1 - t0
    const tagsOf = (c) => c.tags ?? c.categories ?? []
    const isPast = (c) => tagsOf(c).includes('vergangenheit') || (c.categories ?? []).includes('vergangenheit')
    const pastTalk = past
    const target = targetBright(t0, dur)
    // only the clean part of a clip (no face / app UI / logo at its start or end: data/clip-scenes.json range)
    const span = (c) => [(c.range?.[0] ?? 0) * c.dur, (c.range?.[1] ?? 1) * c.dur]
    // old clips are short (1.5-3.5 s): for the old self one may run up to 40 % slower (his cut list speed)
    const fits = (c) => span(c)[1] - span(c)[0] >= len + 0.4 || (pastTalk && isPast(c) && span(c)[1] - span(c)[0] >= len * 0.6 + 0.2)
    const pool0 = clips.filter((c) => fits(c) && (pastTalk || (!isPast(c) && !pastOnly(c))))
    let pool = pool0.length ? pool0 : clips.filter((c) => fits(c) && !pastOnly(c))
    if (j === 0) {
      // a face clip a bit shorter than the first shot plays at up to 80 % speed
      const faces = clips.filter((c) => isFace(c) && !pastOnly(c) && (fits(c) || span(c)[1] - span(c)[0] >= len * 0.8 + 0.2))
      const fresh = faces.filter((c) => !avoidFace.includes(c.file))
      if (fresh.length || faces.length) pool = fresh.length ? fresh : faces
    }
    if (!pool.length) throw new Error('Zu wenige passende Clips')
    const scored = pool.map((c) => {
      const [lo, hi] = span(c)
      const inPoint = Math.min(Math.max(lo, hi - len - 0.2), lo + 0.3 + rand() * Math.max(0, hi - lo - len - 0.5))
      const k = -3 * fitScore(tagsOf(c), want) + Math.abs(brightAt(c, inPoint, len) - target) / 80 + (usage[c.file] ?? 0) + (used.has(c.id) ? 50 : 0) + (clashes(tagsOf(c), text) ? 80 : 0) + rand() * 0.6
      return { c, inPoint, k }
    })
    scored.sort((a, b) => a.k - b.k)
    // the opener: any clip with his face, drawn at random (owner 2026-12-03 "fängt alles mit dem ersten Clip an, wo er
    // im Auto sitzt ... Hauptsache, da ist dein Gesicht drin. Ansonsten kannst du fast jeden Clip nehmen"); the best
    // score kept winning the same car clip
    const fine = j === 0 ? scored.filter((x) => !clashes(tagsOf(x.c), text)) : []
    const pickd = fine.length ? fine[Math.floor(rand() * fine.length)] : scored[0]
    used.add(pickd.c.id)
    const [plo, phi] = span(pickd.c)
    const slow = phi - plo < len + 0.4 ? Math.max(0.6, Math.min(1, (phi - plo - 0.15) / len)) : 1
    const row = slow < 1 ? [r2(t0), pickd.c.id, r2(plo + 0.05), r2(slow)] : [r2(t0), pickd.c.id, r2(pickd.inPoint)]
    picked.set(j, { row, past: isPast(pickd.c), file: pickd.c.file })
  }
  for (const sh of shots) edl.push(picked.get(sh.j))
  return edl
}

/** Every amount in a sentence, in order, with the word to time it by ("500" / "8.000"). */
function amountsIn(text) {
  const out = []
  const re = /(\d{1,3}(?:\.\d{3})+|\d+)(?:,\d+)?\s*(k|tausend)?\s*(?:€|euro)/gi
  let m
  while ((m = re.exec(String(text || '')))) {
    let n = Number(m[1].replace(/\./g, ''))
    if (m[2]) n *= 1000
    if (n > 0) out.push({ value: n, display: `${n.toLocaleString('de-DE')} €`, word: m[1] })
  }
  // "von 500 auf 8.000 Euro": the first number carries no unit
  const ft = String(text || '').match(/von\s+(\d{1,3}(?:\.\d{3})+|\d+)\s*(?:€|euro)?\s+auf\s+(\d{1,3}(?:\.\d{3})+|\d+)\s*(k|tausend)?\s*(?:€|euro)/i)
  if (ft && out.length < 2) {
    const mk = (x, k) => {
      const n = Number(x.replace(/\./g, '')) * (k ? 1000 : 1)
      return { value: n, display: `${n.toLocaleString('de-DE')} €`, word: x }
    }
    return [mk(ft[1], ft[3]), mk(ft[2], ft[3])]
  }
  return out
}

/** Time a word containing `needle` is spoken (first match after `from`), or null. */
// An insert comes in with the first thing it shows, never ahead of it (Benya 2026-11-14: "dieses Beweis steht da
// schon so 2 Sekunden vorher ... der soll das währenddessen machen"). Mid-video inserts were planned from the
// sentence start; the first row / the amount is often said seconds later.
export function anchorTime(ins, s) {
  const rows = [...(ins.items ?? []), ...(ins.lines ?? []), ...(ins.words ?? [])].map((x) => (Array.isArray(x) ? Number(x[1]) : NaN)).filter(Number.isFinite)
  if (ins.t_a != null) rows.push(Number(ins.t_a))
  if (rows.length) return Math.min(...rows)
  if (['BalanceCard', 'DayCard'].includes(ins.kind) || (ins.kind === 'BigTitle' && /\d/.test(ins.text ?? '') && !/^0,00/.test(ins.text))) return s.words.find((w) => /\d/.test(w.w))?.s ?? null
  if (ins.kind === 'BigTitle' && /^0,00/.test(ins.text ?? '')) return s.words.find((w) => /^(null|0|nichts)/i.test(clean(w.w)))?.s ?? null
  return null
}
function anchorInsert(ins, s, cues, c0) {
  const first = anchorTime(ins, s)
  if (first == null) return
  const d = r2(first - 0.12 - ins.t0)
  if (d <= 0.05) return
  const moved = new Map()
  for (const k of ['t0', 't1', 't_count', 't_end', 'punch', 'flip']) {
    if (ins[k] == null) continue
    moved.set(ins[k], r2(ins[k] + d))
    ins[k] = r2(ins[k] + d)
  }
  if (ins.kind === 'CommentCard') for (const it of ins.items ?? []) if (Number.isFinite(it[2])) { moved.set(it[2], r2(it[2] + d)); it[2] = r2(it[2] + d) }
  for (let k = c0; k < cues.length; k++) if (moved.has(cues[k][0])) cues[k][0] = moved.get(cues[k][0])
}

function wordTime(words, needle, from = 0) {
  const n = clean(needle).toLowerCase()
  const w = words.find((x) => x.s >= from - 0.01 && clean(x.w).toLowerCase().includes(n))
  return w ? w.s : null
}

/**
 * His proven inserts, few and strong (house rules): a hook in the first seconds (slot number when
 * an amount is said early, else a big title), then about one insert per 10-12 s chosen by what is
 * said, each with its sound cues from EFFEKTE.md. Returns { inserts, cues, hideCaps, impacts }.
 */
export function planInserts(sentences, words, dur, rand, { density = 1, lastOpen = null, faceY = null } = {}) {
  void faceY // the opening numbers sit in the middle now, whatever the face (user 2026-11-12)
  const inserts = []
  const cues = []
  const hideCaps = []
  const impacts = []
  let busyUntil = 0

  // hook
  // the first sentence counts as the hook wherever it starts (leading silence), the second only early
  // no number / title on the opening any more (user 2026-11-08: the green start number did not match what is
  // said and looked cheap); the video opens on footage and captions
  // his hook (reference videos 2026-11-08: "am Anfang sollen die Zahlen so hoch schießen"): when the voice says
  // an amount in the first ~2 s, the digits rattle from frame 0 and lock green within ~1.2 s, the amount that
  // is spoken (never another one); otherwise the video opens calm on footage and captions
  const HOOK_OFF = true // his stacked title for openings without an amount stays off
  let slot = null
  const first = sentences[0]
  // the voice is cut to start on its first sound, so the first sentence IS the opening; the transcript puts a
  // spoken amount up to ~2.5 s late ("18.732 Euro" said 0-2.8 s, stamped 2.6 s), so 2 s was too strict
  // only an amount that is really said as one, early: not "keine 10k" (user 2026-11-10 saw a balance count to
  // 10.000 € under "ich verspreche dir jetzt keine 10k"), and within the first 2.5 s so the number lands
  // while he says it
  const firstAmount = first && !negatedAmount(first.text) ? parseAmount(first.text) : null
  const firstSaid = firstAmount ? wordTime(first.words, firstAmount.display.replace(/[^\d.]/g, '').split('.')[0], 0) ?? first.s : Infinity
  const early = first && first.s < 4 && firstAmount && firstSaid <= 2.5 ? first : null
  busyUntil = 5
  // two openings for a spoken amount, so videos start differently: his account balance counting up from a
  // fraction with a "×10" badge (user 2026-11-10: "ganz am Anfang soll so ein Konto hochgehen ... mit mal 10"),
  // or the slot-machine number
  if (early && rand() < 0.6) {
    const a = parseAmount(early.text)
    const said = wordTime(early.words, a.display.replace(/[^\d.]/g, '').split('.')[0], 0) ?? early.s
    const factor = [10, 10, 5, 20][Math.floor(rand() * 4)]
    const tc = 0.25
    const te = r2(Math.min(Math.max(1.6, said + 0.9), 3.2))
    const t1 = r2(te + 1.4)
    // in the middle of the frame (user 2026-11-12: "die Zahlen, die am Anfang hochgehen, müssen mittig sein")
    inserts.push({ kind: 'BalanceCard', t0: 0, t1, v0: Math.round(a.value / factor), v1: a.value, t_count: tc, t_end: te, label0: 'KONTOSTAND', label1: rand() < 0.5 ? 'HEUTE' : 'KONTOSTAND', badge: `×${factor}`, y: 0.505 })
    hideCaps.push([0, t1])
    // the counting gets the slot ticks, one clack and the jingle when it lands
    slot = { locks: [te], tickFrom: tc }
    busyUntil = t1 + 2.5
  } else if (early) {
    const a = parseAmount(early.text)
    const said = wordTime(early.words, a.display.replace(/[^\d.]/g, '').split('.')[0], 0) ?? early.s
    const t1 = r2(Math.min(Math.max(2, said + 1.2), 3))
    const digits = a.display.replace(/\D/g, '').length
    const lock0 = r2(Math.max(0.35, Math.min(said + 0.1, t1 - 0.6 - 0.08 * digits)))
    inserts.push({ kind: 'SlotNumber', t0: 0, t1, text: a.display, lock0, lock_dt: 0.08, y: 0.5, size: 150, col_end: GREEN })
    hideCaps.push([0, t1])
    // slot-machine sound under the rolling digits (renderErik writes it: lib/slotsfx.mjs), instead of his
    // typing run, which the sound filter below drops anyway, and the punch
    slot = { locks: Array.from({ length: digits }, (_, k) => r2(lock0 + 0.08 * k)) }
    busyUntil = t1 + 3
  } else if (!HOOK_OFF && sentences[0]) {
    // no amount: a short first sentence becomes a stacked title; a long one gets no text (a lone word
    // out of context is no hook), just his camera hook (punch + flash)
    const s0 = sentences[0]
    const w0 = s0.words.map((w) => clean(w.w)).filter(Boolean)
    const t1 = r2(Math.min(2.4, Math.max(1.4, s0.e)))
    if (w0.length <= 5) {
      const half = Math.ceil(w0.length / 2)
      inserts.push({ kind: 'StackTitle', t0: -0.4, t1, lines: [w0.slice(0, half).join(' '), w0.slice(half).join(' ')].filter(Boolean).map((x) => x.toUpperCase()), y: 0.46, size: 96 })
      hideCaps.push([0, t1])
      cues.push([r2(t1 - 0.05), 'whoosh_fast_tight', -9])
      busyUntil = t1 + 4
    }

  }
  void density
  // every video opens with one of his animations in the first 5 s (user 2026-11-11: "jedes Video soll am
  // Anfang in den ersten 5 Sekunden ein sketchy Effekt haben"), built from the words said then and another
  // kind than the last video: a stacked title of the two strongest words, those words popping in one by one,
  // or one big title. High in the frame, so the face of the first shot stays visible; captions stay on.
  let openKind = slot ? (inserts[0]?.kind === 'BalanceCard' ? 'konto' : 'slot') : null
  if (!openKind) {
    const opening = words.filter((w) => w.s >= 0.15 && w.e <= 4.6)
    // never the first word of a sentence ("Alle", "Dieses"): capitalised there by grammar, not a noun
    const heads = new Set(sentences.map((x) => x.words[0]?.s))
    const OPEN_STOP = /^(weile|person|personen|alle|jemand|heute|morgen|jetzt|leben|zeit|art|weise|ahnung|lust|bock|recht|unrecht)$/i
    const nouns = opening
      .filter((w) => {
        const c = clean(w.w).replace(/[.,!?;:]+$/, '')
        return !heads.has(w.s) && /^\p{Lu}\p{Ll}{3,}/u.test(c) && !FILLER.test(c) && !STACK_STOP.test(c) && !OPEN_STOP.test(c)
      })
      .filter((w, k, a) => a.findIndex((x) => clean(x.w).toLowerCase().slice(0, 6) === clean(w.w).toLowerCase().slice(0, 6)) === k)
    const W = (w) => clean(w.w).replace(/[.,!?;:]+$/, '').toUpperCase()
    const fit = (ws) => Math.min(110, Math.floor(900 / (0.72 * Math.max(...ws.map((x) => x.length)))))
    const options = []
    // a number with its unit, said in the first seconds ("18 Jahre", "30 Tage")
    const ni = opening.findIndex((w, k) => /^\d{1,4}$/.test(clean(w.w).replace(/[.,]+$/, '')) && opening[k + 1] && /^(jahre?n?|tage?n?|monate?n?|wochen?|stunden?|minuten?|videos?|kunden|leute|prozent)[.,]?$/i.test(clean(opening[k + 1].w)))
    if (ni >= 0) {
      const t = r2(Math.max(0.1, opening[ni].s - 0.05))
      const text = `${clean(opening[ni].w).replace(/[.,]+$/, '')} ${W(opening[ni + 1])}`
      options.push({ kind: 'zahl', ins: { kind: 'BigTitle', t0: t, t1: r2(Math.min(5, t + 2)), text, y: 0.13, size: fit([text]), col: [255, 255, 255], punch: r2(t + 0.08) }, cue: [r2(t + 0.08), 'cut_hit_punch', -5] })
    }
    const best = [...nouns].sort((x, y) => clean(y.w).length - clean(x.w).length)
    if (best.length >= 2) {
      const two = best.slice(0, 2).sort((x, y) => x.s - y.s)
      const lines = two.map((w) => [W(w), r2(w.s)])
      options.push({ kind: 'stack', ins: { kind: 'StackTitle', t0: r2(Math.max(0.1, two[0].s - 0.1)), t1: r2(Math.min(5, two[1].s + 1.6)), lines, y: 0.16, size: Math.min(90, fit(lines.map((l) => l[0]))) }, cue: lines.map(([, t]) => [t, 'pro_pop_in_round', -7]) })
      const ws = best.slice(0, 3).sort((x, y) => x.s - y.s).map((w) => [W(w), r2(w.s)])
      options.push({ kind: 'pop', ins: { kind: 'WordPop', t0: r2(Math.max(0.1, ws[0][1] - 0.05)), t1: r2(Math.min(5, ws.at(-1)[1] + 1.1)), words: ws, y: 0.13, size: fit(ws.map((x) => x[0])) }, cue: ws.map(([, t]) => [t, 'tap_glass', -8]) })
    }
    if (best.length) {
      const w = best[0]
      const t = r2(Math.max(0.1, w.s - 0.05))
      options.push({ kind: 'title', ins: { kind: 'BigTitle', t0: t, t1: r2(Math.min(5, t + 1.9)), text: W(w), y: 0.13, size: fit([W(w)]), col: [255, 255, 255], punch: r2(t + 0.08) }, cue: [r2(t + 0.08), 'cut_hit_punch', -5] })
    }
    // the first short phrase as two stacked lines ("Dieses Video / ist kein Zufall", "Warte mal / ganz kurz")
    const s0 = sentences[0]
    if (s0) {
      const cut = s0.words.findIndex((w) => /[,.!?]$/.test(w.w))
      const phrase = s0.words.slice(0, cut >= 0 ? cut + 1 : s0.words.length)
      if (phrase.length >= 3 && phrase.length <= 6 && phrase.at(-1).e <= 4.2) {
        const half = Math.ceil(phrase.length / 2)
        const lines = [phrase.slice(0, half), phrase.slice(half)].map((ws) => [ws.map(W).join(' '), r2(ws[0].s)])
        options.push({ kind: 'satz', ins: { kind: 'StackTitle', t0: r2(Math.max(0.1, phrase[0].s - 0.1)), t1: r2(Math.min(5, phrase.at(-1).e + 1.2)), lines, y: 0.16, size: Math.min(90, fit(lines.map((l) => l[0]))) }, cue: lines.map(([, t]) => [t, 'pro_pop_in_round', -7]) })
      }
    }
    const fresh = options.filter((o) => o.kind !== lastOpen)
    const pool = fresh.length ? fresh : options
    const chosen = pool.length ? pool[Math.floor(rand() * pool.length)] : null
    const kind = chosen?.kind ?? null
    if (chosen) {
      inserts.push(chosen.ins)
      cues.push(...(Array.isArray(chosen.cue[0]) ? chosen.cue : [chosen.cue]))
    }
    if (kind) {
      openKind = kind
      busyUntil = Math.max(busyUntil, inserts.at(-1).t1 + 2)
    }
  }

  let lastAmount = early ? parseAmount(early.text).value : null
  let zeroUsed = false // red "0,00 €" at most once, and only for "earned nothing" (his rule)
  const usedKinds = new Set() // his rarer effects at most once per video
  let lastStack = -10
  let lastIns = 0 // end of the last insert (for the business-term titles)
  let stacks = 0 // at most three stacked titles per video
  for (const s of sentences) {
    if (s.s < busyUntil || s.e > dur - 1) continue
    // variation per video: not every candidate moment gets one of his effects
    if (lastAmount && rand() < 0.1) continue
    const text = s.text
    const amount = negatedAmount(text) ? null : parseAmount(text)
    const t0 = r2(s.s)
    let ins = null
    const c0 = cues.length
    // more of his effects (user 2026-11-08: "ein paar Motion Graphics von Erik waren sehr geil")
    const both = amountsIn(text)
    const dayAmount = /\b(am ersten tag|an einem tag|in einem tag|pro tag|am tag)\b/i.test(text) && amount
    const pct = text.match(/(\d{1,3})\s*(?:prozent|%)\s*(mehr|weniger)?\s*(\p{L}+)?/iu)
    const mins = text.match(/(\d{1,3})\s*(?:bis|-)\s*(\d{1,3})\s*minuten/i)
    const alarm = text.match(/\b(?:um\s+)?(\d{1,2})(?::(\d{2}))?\s*uhr\b/i)
    const range = text.match(/(\d{1,3})\s*(?:bis|-)\s*(\d{1,3}(?:\.\d{3})+|\d+)\s*(k|tausend)?\s*(?:€|euro)/i)
    if (!usedKinds.has('DigitalAlarm') && alarm && /(aufsteh|wecker|morgens|früh|wach)/i.test(text) && +alarm[1] <= 12) {
      // his alarm clock: one minute before the hour that is said, then it flips (05:59 -> 06:00)
      const h = +alarm[1]
      const m = alarm[2] ? +alarm[2] : 0
      const prev = m > 0 ? `${String(h).padStart(2, '0')}:${String(m - 1).padStart(2, '0')}` : `${String((h + 23) % 24).padStart(2, '0')}:59`
      const t = wordTime(s.words, alarm[1], s.s) ?? t0
      ins = { kind: 'DigitalAlarm', t0: r2(t - 0.4), t1: r2(t + 1.8), flip: r2(t + 0.3), y: 0.34, s0: prev, s1: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}` }
      cues.push([r2(t + 0.3), 'toggle_on', -8])
      usedKinds.add('DigitalAlarm')
    } else if (range && !usedKinds.has('Range')) {
      // "30 bis 40.000 Euro im Monat" -> his green "30–40.000 €" with JEDEN MONAT
      const t = wordTime(s.words, range[1], s.s) ?? t0
      const hi = range[2]
      ins = { kind: 'BigTitle', t0: r2(t - 0.05), t1: r2(t + 2.4), text: `${range[1]}–${hi}${range[3] ? 'k' : ''} €`, ...(/monat/i.test(text) ? { sub: 'JEDEN MONAT' } : {}), y: 0.46, size: 110, col: GREEN, punch: r2(t + 0.1) }
      cues.push([r2(t + 0.1), 'cut_hit_punch', -4], [r2(t + 0.12), 'shimmer_m2', -16])
      usedKinds.add('Range')
    } else if (!usedKinds.has('StampProblem') && /\bdas problem\b/i.test(text)) {
      const t = wordTime(s.words, 'Problem', s.s) ?? t0
      ins = { kind: 'Stamp', t0: r2(t - 0.1), t1: r2(t + 1.2), text: 'DAS PROBLEM', y: 0.48 }
      cues.push([r2(t - 0.1), 'cut_hit_punch', -3])
      usedKinds.add('StampProblem')
    } else if (pct && !usedKinds.has('Percent')) {
      const t = wordTime(s.words, pct[1], s.s) ?? t0
      const sub = [pct[2], pct[3]].filter(Boolean).join(' ').toUpperCase()
      ins = { kind: 'BigTitle', t0: r2(t - 0.05), t1: r2(t + 2.2), text: `${/mehr/i.test(pct[2] || '') ? '+' : ''}${pct[1]} %`, ...(sub ? { sub } : {}), y: 0.46, size: 130, col: [255, 255, 255], punch: r2(t + 0.05) }
      cues.push([r2(t + 0.05), 'cut_hit_punch', -4])
      usedKinds.add('Percent')
    } else if (mins && !usedKinds.has('Minutes')) {
      const t = wordTime(s.words, mins[1], s.s) ?? t0
      ins = { kind: 'BigTitle', t0: r2(t - 0.05), t1: r2(t + 2.2), text: `${mins[1]}–${mins[2]} MIN.`, y: 0.46, size: 120, col: [255, 255, 255], punch: r2(t + 0.05) }
      cues.push([r2(t + 0.05), 'cut_hit_punch', -4])
      usedKinds.add('Minutes')
    } else if (!usedKinds.has('PauseFreeze') && /^(warte|stopp|stop|halt|moment mal)\b/i.test(clean(text))) {
      ins = { kind: 'PauseFreeze', t0, t1: r2(Math.min(t0 + 1.6, s.e + 0.3)), label: 'WARTE MAL', y: 0.36 }
      cues.push([r2(t0 + 0.02), 'shutter_quick', -8])
    } else if (!usedKinds.has('SpinClock') && /\bzeit\b/i.test(text) && /\b(läuft|vergeht|rennt|verschwendet|weg)\b/i.test(text)) {
      ins = { kind: 'SpinClock', t0, t1: r2(Math.min(t0 + 2.2, s.e + 0.4)), y: 0.3, r: 120 }
      cues.push([r2(t0 + 0.05), 'whoosh_fast_tight', -9])
    } else if (both.length >= 2 && both[1].value > both[0].value * 1.5 && !usedKinds.has('BarCompare')) {
      // "von 500 auf 8.000 Euro": small bar before, tall bar now, each when it is said
      const ta = r2(wordTime(s.words, both[0].word, s.s) ?? t0 + 0.2)
      const tb = r2(Math.max(ta + 0.6, wordTime(s.words, both[1].word, ta) ?? ta + 1))
      ins = { kind: 'BarCompare', t0, t1: r2(Math.min(tb + 2, s.e + 1.4)), l0: 'VORHER', v0txt: both[0].display, t_a: ta, l1: 'HEUTE', v1txt: both[1].display, t_b: tb, ratio: Math.max(0.06, Math.min(0.6, both[0].value / both[1].value)), y: 0.3 }
      cues.push([ta, 'pro_pop_in_round', -6], [tb, 'cut_hit_punch', -4])
      lastAmount = both[1].value
    } else if (dayAmount && !usedKinds.has('DayCard')) {
      const tc = r2(t0 + 0.5)
      const te = r2(Math.min(s.e + 0.4, t0 + 2.6))
      ins = { kind: 'DayCard', t0, t1: r2(te + 1.4), day: '1', label: 'UMSATZ', v1: amount.value, t_count: tc, t_end: te, prefix: '', y: 0.29 }
      cues.push([te, 'cut_hit_punch', -4])
      lastAmount = amount.value
    } else if (!zeroUsed && ZERO.test(text)) {
      zeroUsed = true
      ins = { kind: 'BigTitle', t0, t1: r2(t0 + 2.4), text: '0,00 €', y: 0.48, size: 110, col: RED, punch: r2(t0 + 0.1) }
      cues.push([r2(t0 + 0.1), 'pro_impact_short', -6])
    } else if (amount && !lastAmount && !usedKinds.has('BalanceCard') && amount.value >= 100) {
      // the first amount counts up like his account balance (user 2026-11-08: "Kontostand, der hochgeht")
      const tc = r2(t0 + 0.35)
      const te = r2(Math.min(s.e + 0.4, t0 + 2.4))
      ins = { kind: 'BalanceCard', t0, t1: r2(te + 1.5), v0: 0, v1: amount.value, t_count: tc, t_end: te, label0: 'KONTOSTAND', label1: 'KONTOSTAND', badge: '', y: 0.28 }
      cues.push([tc, 'pro_typing_run_soft', -12], [te, 'cut_hit_punch', -3], [te, 'shimmer_m2', -16])
      lastAmount = amount.value
    } else if (amount && lastAmount && amount.value > lastAmount * 1.5) {
      const tc = r2(t0 + 0.8)
      const te = r2(Math.min(s.e + 0.6, t0 + 3.2))
      ins = { kind: 'BalanceCard', t0, t1: r2(te + 1.6), v0: lastAmount, v1: amount.value, t_count: tc, t_end: te, label0: 'KONTOSTAND', label1: 'HEUTE', badge: amount.value / lastAmount >= 5 ? `×${Math.round(amount.value / lastAmount)}` : '', y: 0.28 }
      cues.push([tc, 'pro_typing_run_soft', -11], [te, 'cut_hit_punch', -3], [te, 'shimmer_m2', -15])
      lastAmount = amount.value
    } else if (amount && rand() < 0.4 && amount.value >= 100) {
      // another counting balance instead of a static number (dopamine), from a tenth up
      const tc = r2(t0 + 0.35)
      const te = r2(Math.min(s.e + 0.4, t0 + 2.4))
      ins = { kind: 'BalanceCard', t0, t1: r2(te + 1.5), v0: Math.round(amount.value / 10), v1: amount.value, t_count: tc, t_end: te, label0: 'KONTOSTAND', label1: 'KONTOSTAND', badge: '×10', y: 0.28 }
      cues.push([tc, 'pro_typing_run_soft', -12], [te, 'cut_hit_punch', -3], [te, 'shimmer_m2', -16])
      lastAmount = amount.value
    } else if (amount) {
      ins = { kind: 'BigTitle', t0, t1: r2(t0 + 2.4), text: amount.display, sub: 'IM MONAT', y: 0.48, size: 110, col: GREEN, punch: r2(t0 + 0.1) }
      if (!/monat/i.test(text)) delete ins.sub
      cues.push([r2(t0 + 0.1), 'cut_hit_punch', -4])
      lastAmount = amount.value
    } else if (/\b(scam|betrug|abzocke|fake)\b/i.test(text)) {
      const t = wordTime(s.words, text.match(/\b(scam|betrug|abzocke|fake)\b/i)[1]) ?? t0
      ins = { kind: 'Stamp', t0: r2(t), t1: r2(t + 1.2), text: 'SCAM', y: 0.48 }
      cues.push([r2(t), 'cut_hit_punch', -3], [r2(t), 'pro_sub_drop_quick', -10])
    } else {
      // list items: "kein eigenes Produkt, kein Startkapital" -> PRODUKT ✗, STARTKAPITAL ✗ (filler dropped)
      const NEG = /^(?:.*\s)?(kein(?:e|en|er)?|ohne)\s+(?:eigene[ns]?\s+)?/i
      const raw = text.split(/,\s*|\s+und\s+|\s+oder\s+/).map((p) => clean(p).trim())
      // a real list is short items between commas ("Krypto, Trading, Dropshipping und Amazon"), not
      // a story joined by "und"; long parts mean it is no list
      const listy = (text.match(/,/g) || []).length >= 2 && raw.filter((p) => p.split(/\s+/).length <= 3).length >= 3
      const negative = raw.filter((p) => NEG.test(p)).length >= 2
      // each item is the noun of its part ("ohne Vorerfahrung gestartet" -> VORERFAHRUNG); parts
      // without a noun ("irgendwie sowas") are dropped, so no nonsense lands in the list
      const parts = [
        ...new Set(
          raw
            .filter((p) => !negative || NEG.test(p)) // "kein X, ohne Y": only the negated parts
            .map((p) => (negative ? p.replace(NEG, '') : p))
            .map((p) => p.split(/\s+/).filter((w, k) => /^\p{Lu}/u.test(w) && !FILLER.test(w) && w.length >= 3 && (k > 0 || !/^(Ich|Du|Wir|Er|Sie|Es|Und|Aber|Dann|Das|Die|Der)$/.test(w))))
            .filter((ns) => ns.length >= 1 && ns.length <= 2)
            .map((ns) => ns.join(' ')),
        ),
      ].filter((p) => !/^(sonstiges|usw|etc|alles|und so)$/i.test(p))
      // small chips and checklists are off (user, 2026-11-07: small graphics look unclean); negated
      // lists become the full-frame strike cards of the cinema layer instead
      // chips and checklists stay off: both render as small rounded boxes (user 2026-11-08: "diese kleinen
      // Boxen ... mag ich gar nicht"), and the checklist items picked from speech read as nonsense
      const SMALL_OFF = true
      const contrast = true ? null : text.match(/^(.*?\bnicht\b.*?)[,;]?\s*\bsondern\b\s*(.+)$/i)
      if (contrast) {
        // one strong word per side: the longest content word of the first clause after nicht / sondern
        const longest = (clause) => {
          const ws = content(clause.split(/[,;]/)[0]).filter((w) => w.length >= 3)
          const nouns = ws.filter((w) => /^\p{Lu}/u.test(w))
          return (nouns.length ? nouns : ws).sort((a, b) => b.length - a.length)[0] ?? ''
        }
        const wrong = longest(text.replace(/^.*?\bnicht\b/i, '')).toUpperCase()
        const right = longest(contrast[2]).toUpperCase()
        if (!wrong || !right) continue
        const ts = wordTime(s.words, 'sondern', s.s) ?? s.s + 1
        const tc = r2(Math.max(t0, ts - 2.2)) // the wrong word stands ~2 s before "sondern", never 7 s
        ins = { kind: 'Chips', t0: tc, t1: r2(ts + 1.8), items: [[wrong, r2(tc + 0.2)]], strike: r2(ts), label: right, label_col: GREEN, y: 0.48 }
        cues.push([r2(tc + 0.2), 'pro_pop_in_round', -5], [r2(ts), 'whoosh_fast_tight', -8])
      } else if ((listy && parts.length >= 3) || (negative && parts.length >= 2)) {
        // items that are said within ~4 s of the first one (a list graphic never stands for 10 s)
        const items = parts
          .slice(0, 4)
          .map((p) => [p.toUpperCase(), r2(wordTime(s.words, p.split(' ')[0], s.s) ?? s.s)])
          .filter((x, k, arr) => x[1] - arr[0][1] <= 4)
        if (items.length < 2) continue
        // his WordPop (one big word after another) for every list; the checklist renders as small
        // rounded boxes and stays off (SMALL_OFF)
        // like his reference video: "kein eigenes Produkt, kein Startkapital" -> checklist with crosses (left,
        // upper third); "Krypto, Trading, Dropshipping" -> chips one by one at the top, or his big word pop
        if (negative) {
          const rows = items.map((x) => [x[0], x[1], false])
          const yes = text.match(/(?:sondern|nur|mit meinem|nur mein(?:e|em)?)\s+(?:(?:mein|dein|sein)(?:e|em|en)?\s+)?(\p{Lu}\p{Ll}{2,})/u)
          if (yes) rows.push([yes[1].toUpperCase(), r2(wordTime(s.words, yes[1], s.s) ?? rows.at(-1)[1] + 0.6), true])
          ins = { kind: 'Checklist', t0, t1: r2(Math.max(...rows.map((x) => x[1])) + 1.6), items: rows, y: 0.3 }
          for (const [, t] of rows) cues.push([t, 'pro_pop_in_round', -6])
          if (yes) cues.push([rows.at(-1)[1], 'toggle_on', -8])
        } else if (raw.filter(Boolean).every((p) => p.split(/\s+/).length <= 3) && rand() < 0.35) {
          // "fester Job, festes Gehalt, nette Kollegen": all ticks, one by one (his reference)
          ins = { kind: 'Checklist', t0, t1: r2(Math.max(...items.map((x) => x[1])) + 1.6), items: items.map((x) => [x[0], x[1], true]), y: 0.3 }
          for (const [, t] of items) cues.push([t, 'toggle_on', -9])
        } else if (raw.filter(Boolean).every((p) => p.split(/\s+/).length <= 3) && rand() < 0.6) {
          // chips only for a real list: every part short ("Krypto, Trading, Dropshipping"), never words
          // pulled out of a long sentence ("SITZT JAHR LEUTE")
          ins = { kind: 'Chips', t0, t1: r2(Math.max(...items.map((x) => x[1])) + 1.6), items: items.map((x) => [x[0], x[1]]), y: 0.16 }
          for (const [, t] of items) cues.push([t, 'pro_pop_in_round', -6])
        } else if (raw.filter(Boolean).every((p) => p.split(/\s+/).length <= 3)) {
          ins = { kind: 'WordPop', t0, t1: r2(Math.max(...items.map((x) => x[1])) + 0.9), words: items, y: 0.3, size: 110 }
          for (const [, t] of items) cues.push([t, 'tap_glass', -8])
        }
      } else if (COMMENT.test(text)) {
        // only when comments/messages really are the topic; the card quotes what follows
        const after = clean(text.replace(new RegExp(`^.*?${COMMENT.source}`, 'i'), '')).trim().split(' ').filter(Boolean).slice(0, 5).join(' ')
        if (after.split(' ').length < 2) continue
        ins = { kind: 'CommentCard', t0, t1: r2(t0 + 2.6), items: [['Kommentar', after.charAt(0).toUpperCase() + after.slice(1) + '.', r2(t0 + 0.2)]], y: 0.45 }
        cues.push([r2(t0 + 0.2), 'notify_m2', -9])
      }
    }
    // nothing triggered: his stacked title from the two strongest nouns of the sentence ("MARKETING / VERTRIEB").
    // Off since 2026-11-08 (user: "kopiere das von Erik 1:1"): picked from any sentence it made "PUNKT / SCHNAUZE";
    // his rule is few strong inserts, so a sentence with no number, list or comment simply gets none.
    if (STACK_FALLBACK && !ins && s.s - lastStack >= 8 && stacks < 3) {
      const nouns = s.words
        .filter((w, k) => k > 0 && /^\p{Lu}\p{Ll}{3,}/u.test(clean(w.w)) && !FILLER.test(clean(w.w)) && !STACK_STOP.test(clean(w.w)))
        // one per word stem ("Gespräch" / "Gespräche" is one word)
        .filter((w, k, arr) => arr.findIndex((x) => clean(x.w).toLowerCase().slice(0, 6) === clean(w.w).toLowerCase().slice(0, 6)) === k)
        .sort((a, b) => clean(b.w).length - clean(a.w).length)
        .slice(0, 2)
        .sort((a, b) => a.s - b.s)
      if (nouns.length === 2 && nouns[1].s - nouns[0].s <= 2.5) {
        const lines = nouns.map((w) => [clean(w.w).toUpperCase(), r2(w.s)])
        ins = { kind: 'StackTitle', t0: r2(nouns[0].s - 0.1), t1: r2(nouns[1].s + 1.6), lines, y: 0.3, size: Math.min(110, Math.floor(900 / (0.72 * Math.max(...lines.map((l) => l[0].length))))) }
        for (const [, t] of lines) cues.push([t, 'pro_pop_in_round', -7])
        lastStack = s.s
        stacks++
      }
    }
    // more of his graphics (user 2026-11-10: "mach noch ein bisschen mehr von diesen Motion Graphics von Erik"):
    // after ~8 s without one, a long business term in the sentence ("High-Ticket-Sales", "Dropshipping-Jungs",
    // "Marketingvideos") pops in as his big title while it is said; plain nouns ("Punkt", "Schnauze") never
    if (!ins && s.s - lastIns >= 8) {
      const term = s.words.find((w, k) => {
        const c = clean(w.w)
        return k > 0 && /^\p{Lu}/u.test(c) && (c.includes('-') ? c.length >= 8 : c.length >= 11) && !STACK_STOP.test(c) && !FILLER.test(c)
      })
      if (term) {
        const c = clean(term.w)
        const t0b = r2(term.s - 0.05)
        ins = { kind: 'BigTitle', t0: t0b, t1: r2(t0b + 2.0), text: c.toUpperCase(), y: 0.46, size: Math.max(64, Math.min(120, Math.floor(900 / (0.72 * c.length)))), col: [255, 255, 255], punch: r2(t0b + 0.06) }
        cues.push([t0b, 'pro_pop_in_round', -9])
      }
    }
    // owner 2026-12-05: Dropshipping, Trading, Krypto ... are struck on the cinema card (lib/cinema.mjs), his own
    // insert stays off that sentence so the card has the room
    if (DEAD_MODELS.test(text)) continue
    if (!ins) continue
    anchorInsert(ins, s, cues, c0)
    ins.t1 = r2(Math.min(ins.t1, dur - 0.3))
    if (ins.t1 - ins.t0 < 0.8) continue
    inserts.push(ins)
    usedKinds.add(ins.kind)
    if (['BigTitle', 'Stamp', 'BarCompare', 'DayCard', 'PauseFreeze'].includes(ins.kind)) hideCaps.push([ins.t0, ins.t1])
    lastIns = ins.t1
    // one of his inserts every ~3.5-5 s (user 2026-11-08 and 2026-11-10: "mehr von Erik")
    busyUntil = ins.t1 + 1.5 + rand() * 1.5
  }
  // call to action near the end: the word to comment, big, while he says it
  const cta = [...sentences].reverse().find((s) => s.s > dur * 0.6 && CTA.test(s.text))
  if (cta) {
    const after = cta.text.slice(cta.text.search(CTA)).split(/\s+/).slice(1).map(clean)
    const word = after.find((w) => w.length >= 3 && !/^(das|dafür|einfach|mal|jetzt|mir|wort|bitte|unten|hier|gerne|doch|ruhig)$/i.test(w)) ?? cta.text.match(CTA)[2]
    const t0 = r2(wordTime(cta.words, word, cta.s) ?? cta.s)
    const t1 = r2(Math.min(t0 + 2.6, dur - 0.15))
    if (t1 - t0 >= 1) {
      for (let k = inserts.length - 1; k >= 0; k--) if (inserts[k].t1 > t0 - 0.2 && inserts[k].t0 < t1) inserts.splice(k, 1)
      // Montserrat Black is ~0.72 em per capital: keep the word inside ~900 px
      const size = Math.max(64, Math.min(130, Math.floor(900 / (0.72 * Math.max(1, word.length)))))
      inserts.push({ kind: 'BigTitle', t0, t1, text: word.toUpperCase(), sub: 'IN DIE KOMMENTARE', y: 0.46, size, col: GREEN, punch: r2(t0 + 0.08) })
      hideCaps.push([t0, t1])
      cues.push([r2(t0 + 0.08), 'cut_hit_punch', -4], [r2(t0 + 0.3), 'pro_notify_ding_2045', -12])
    }
  }
  return { inserts, cues, hideCaps, impacts, slot, openKind }
}

/**
 * Sound like the references (T1/T2): short, light UI sounds on the motion, never booming hits.
 * Heavy low-end hits and long tails are dropped or swapped for a pop; everything sits well under
 * the voice; never two sounds within 350 ms.
 */
const CUE_MAP = {
  // big moments (money hook, balance, zero) get the short 282 ms thump the references use (specs K1/K2,
  // SFX-LIBRARY: 'ok short thump'); the long booms below stay out
  cut_hit_punch: ['cut_hit_punch', -9],
  impact_punch: ['cut_hit_punch', -9],
  pro_impact_short: ['whoosh_fast_crisp', -16],
  whoosh_big_thump: ['whoosh_fast_crisp', -16],
  pro_sub_drop_quick: null,
  shimmer_m2: null,
  riser_build: null,
  pro_riser_roll: null,
  pro_whoosh_big_swell: ['whoosh_fast_crisp', -16],
  pro_typing_run_soft: ['pro_typing_run_soft', -21],
  whoosh_fast_tight: ['whoosh_fast_tight', -17],
  whoosh_fast_crisp: ['whoosh_fast_crisp', -17],
  pro_pop_in_round: ['pro_pop_in_round', -15],
  tap_glass: ['tap_glass', -17],
  toggle_on: ['toggle_on', -17],
  notify_m2: ['notify_m2', -17],
  pro_notify_ding_2045: ['pro_notify_ding_2045', -18],
  shutter_dslr: ['shutter_dslr', -13],
}
export function softenCues(cues) {
  const out = []
  for (const [t, name, db] of [...cues].sort((a, b) => a[0] - b[0])) {
    const m = name in CUE_MAP ? CUE_MAP[name] : [name, Math.min(db, -16)]
    if (!m) continue
    if (out.length && t - out.at(-1)[0] < 0.35) continue
    out.push([t, m[0], m[1]])
  }
  return out
}

const STACK_FALLBACK = false
const TEXT_FLY_SFX = false

/** The whole project.json for his tools. */
// Storytelling is Erik's video 1:1 (Benya 2026-11-14: "Kopier mal Erik Video komplett ... bei ihm war perfekt",
// "Storytelling ... muss einfach nur clean sein, nur Just cut braucht viel Variation"): his cuts, his inserts,
// his captions and his sounds, nothing of ours on top. Kept from ours: the word fixes (Business, not BIS), the
// inserts landing on their word, the pauses cut out. STORY_LAYER=nls brings back our layer.
export const ERIK_11 = (env = process.env) => env.STORY_LAYER !== 'nls'

export function buildProject({ words, chunks, clips, seed, history = {}, usage = {}, voice = 'voice.m4a', direction = null, erik11 = ERIK_11(), stacks = false, editStyle = null }) {
  // this video's own profile: cut rhythm, camera movement, sounds, graphics family (never like the last two)
  const profile = pickProfile(seed, history.profiles ?? [])
  const rand = rng(seed)
  const dur = r2(words.at(-1).e + 0.5)
  const lastStyles = (history.styles ?? []).slice(-2)
  const style = pick(STYLES.filter((s) => !lastStyles.includes(s)), rand)
  // the editing style's shot length (lib/editstyle.mjs) before the profile's: Puls cuts every 1.5-2 s, Erzählung 3-3.5 s
  const edl = planCuts(chunks, clips, dur, rand, usage, editStyle?.cut ?? PROFILE_AXES.cut[profile.cut], { avoidFace: (history.openers ?? []).slice(-8) })
  const sentences = sentencesOf(words)
  const { inserts, cues, hideCaps, impacts, slot, openKind } = planInserts(sentences, words, dur, rand, { lastOpen: (history.openKinds ?? []).at(-1) ?? null, faceY: clips.find((c) => c.id === edl[0]?.row[1])?.faceY ?? null })
  // camera shutter on every cut INTO an old-life block (his rule), not on every cut
  edl.forEach((e, j) => {
    if (e.past && !(edl[j - 1]?.past)) cues.push([Math.max(0, r2(e.row[0] - 0.03)), 'shutter_dslr', -6])
  })
  cues.sort((a, b) => a[0] - b[0])
  if (erik11) {
    // the stacked keyword collage (Benya 2026-11-23, TikTok reference): a few of his caption chunks become a script +
    // sans collage (his KeyStack insert, his caption blanked meanwhile), never over his inserts; white until the
    // footage is known (renderErik colours them from the cut base video)
    // his face clips (tag gesicht, faceY from clip-scenes.json) are kept free like the face track in Just cut
    const faces = []
    edl.forEach((e, j) => {
      const c = clips.find((x) => x.id === e.row[1])
      if (!(c?.tags ?? []).includes('gesicht')) return
      for (let t = e.row[0]; t < (edl[j + 1]?.row[0] ?? dur); t += 0.5) faces.push({ t: r2(t), cx: 0.5, cy: c.faceY ?? 0.38, w: 0.34 })
    })
    // designed motion graphics in storytelling (owner 2026-11-29: "nicht immer die gleichen Motion Graphics"): a share of
    // his insert moments becomes one of our designed graphics, by this video's structure template, theme and designs
    // (lib/storymg.mjs); they are laid over his render afterwards (worker renderStoryErik). STORY_MG=off: his inserts only
    const smg = process.env.STORY_MG === 'off' ? null : storyGraphics({ inserts, cues, hideCaps, words, dur, seed, history })
    // the camera rig over the designed graphics too (owner 2026-12-01: Storytelling graphics always looked the same)
    let camGrammars = []
    if (smg?.hf?.length && process.env.MG_CAM !== 'off') {
      if (editStyle?.gap) smg.hf = thinToGap(smg.hf, editStyle.gap)
      const cr = mixCamera(smg.hf, { seed, recent: history?.camRuns ?? [], share: editStyle?.camShare, prefer: editStyle?.grammars })
      smg.hf = cr.inserts
      camGrammars = cr.grammars
    }
    const ins0 = smg ? smg.inserts : inserts
    // owner 2026-11-30: the first second is always the picture, no card or graphic before 1 s (customer test: a quote card at 0.25 s)
    const after1 = (x, a = 'start', b = 'end') => {
      if (x[a] == null || x[a] >= 1) return
      const len = Math.max(0.6, (x[b] ?? x[a] + 1) - x[a])
      x[a] = 1
      if (x[b] != null) x[b] = Math.round((1 + len) * 100) / 100
    }
    for (const h of smg?.hf ?? []) after1(h)
    for (const i of ins0) after1(i, 't0', 't1')
    // the slot roll belongs to his opening number: gone when that moment became ours
    const slot0 = smg && slot && !ins0.some((i) => i.kind === 'SlotNumber' || (i.kind === 'BalanceCard' && i.t0 === 0)) ? null : slot
    const ks = stacks ? erikStacks(chunks, { inserts: ins0, dur, seed, faces }) : { inserts: [], hide: [] }
    return {
      cinema: { scenes: [], sfx: [], hide: [], erik11: true, openKind, ...(slot0 ? { slot: slot0 } : {}), ...(smg ? { hf: smg.hf, structure: smg.names.structure, storyDesign: smg.names.design, storyTheme: smg.names.theme, structureInfo: smg.structure, camGrammars } : {}) },
      project: {
        voice,
        voice_ss: 0.0,
        dur,
        style,
        hook: { end: 0.1, impacts: [], cuts: [], zoom: 0 },
        edl: edl.map((e) => e.row),
        inserts: [...ins0, ...ks.inserts],
        hide_caps: [...(smg ? smg.hideCaps : hideCaps), ...ks.hide],
        cues: softenCues(smg ? smg.cues : cues),
      },
      files: [...new Set(edl.map((e) => e.file))],
    }
  }
  const sents = sentences.map((x) => ({ start: x.s, end: x.e, text: x.text }))
  const ws = words.map((w) => ({ start: w.s, end: w.e, text: w.w }))
  const busyIns = inserts.map((i) => [i.t0, i.t1])
  let cinema
  if (direction) {
    // Claude director (Workflow 2): its scenes replace the rule planners (cards, K graphics, glass)
    const ds = storyAllowed(direction.scenes)
    cinema = { scenes: ds, sfx: directedSfx(ds, cues.map((c) => c[0])), hide: [...direction.hide] }
  } else {
    // cinema layer (references 2026-11-07): word cards, chapter cards between his inserts
    cinema = planCinema({
      sentences: sents,
      words: ws,
      duration: dur,
      orientation: 'portrait',
      seed,
      busy: busyIns,
      sfxTimes: cues.map((c) => c[0]),
      clusters: false, // the continuous captions below carry the keyword clusters
    })
    // trained K graphics (Workflow 1): giant words, scramble numbers, split cards, strike lists ...
    const kfx = planKfx({ sentences: sents, words: ws, duration: dur, orientation: 'portrait', seed, busy: [...busyIns, ...cinema.scenes.map((x) => [x.start, x.end])] })
    const kept = storyAllowed(kfx.scenes)
    cinema.scenes.push(...kept)
    // sounds of dropped graphics go with them
    cinema.sfx = [...cinema.sfx, ...kfx.sfx.filter((f) => kept.some((x) => f.t >= x.start - 0.3 && f.t <= x.end))]
    cinema.hide = [...cinema.hide, ...kept.map((x) => [x.start, x.end])]
  }
  // clean: only this video's graphics family, at least 7 s between graphics, Erik's inserts first
  cinema.scenes = thinGraphics(cinema.scenes, { family: direction ? null : profile.family, busy: busyIns, seed })
  cinema.hide = captionSkip(cinema.scenes)
  cinema.sfx = cinema.sfx.filter((f) => cinema.scenes.some((x) => !x.caption && f.t >= x.start - 0.35 && f.t <= x.end))
  placeGiants(cinema.scenes, 'portrait')
  // continuous kinetic captions like the references replace his caption chunks completely; they pause
  // under cards, graphics and big inserts (as in the references)
  const capWords = direction ? direction.words.map((w) => ({ start: w.start, end: w.end, text: w.text })) : ws
  // clean captions (user 2026-11-08): they pause only under graphics that show the words themselves
  // his effects in the upper third (balance card, chips, checklist, word pop, clock) leave the captions on,
  // as in his reference video; the big centred ones pause them
  const TOP = new Set(['BalanceCard', 'Chips', 'Checklist', 'WordPop', 'SpinClock', 'StackTitle'])
  // a top graphic moved to the middle of the frame (the opening balance card, user 2026-11-12) pauses the
  // captions like any centred one: they sat on top of its number
  const isTop = (i) => TOP.has(i.kind) && (i.y ?? 0.3) < 0.42
  const capBusy = inserts.filter((i) => !isTop(i)).map((i) => [i.t0, i.t1])
  const captions = planCaptions({ words: capWords, duration: dur, skip: [...capBusy, ...hideCaps.filter(([a]) => !inserts.some((i) => isTop(i) && Math.abs(i.t0 - a) < 0.01)), ...captionSkip(cinema.scenes)], clean: true })
  cinema.scenes = [...cinema.scenes, ...captions].sort((a, b) => a.start - b.start) // no intro bars (user 2026-11-08)
  const soft = softenCues(cues)
  const fontSet = direction?.fontSet ?? pickFontSet(seed, history.fontSets ?? [])
  // one font set, no strobes / block-outs / accent faces: calm and readable
  // a different caption look per video, never one of the last three (user 2026-11-08)
  // CAP_LOOK (env) forces one look by name, for re-rendering a video in the look it had
  const capLook0 = [...CAP_LOOKS, ...STORY_VARIANTS].find((l) => l.name === process.env.CAP_LOOK) ?? pickStoryLook(seed, history.capLooks ?? [])
  // one of the 10 caption entrances, another than the last two videos (user 2026-11-13)
  const capAnim = pickFresh(Object.keys(CAP_ANIMS), history.capAnims ?? [], seed ^ 0x3c1, 2, 'capAnim')
  // captions2: one generated storytelling variant (lib/capvariants.mjs, K1 layouts only); CAP_VARIANTS=off or a
  // forced CAP_LOOK keep the hand-made looks
  const cv = process.env.CAP_VARIANTS === 'off' || process.env.CAP_LOOK ? null : pickCapVariant(seed, history.capVariants ?? [], { story: true })
  const cvLook = cv ? capLookOf(cv) : null
  const capLook = cvLook ? { ...capLook0, ...cvLook.look, ...(cvLook.look.anim ? {} : CAP_ANIMS[capAnim]) } : { ...capLook0, ...CAP_ANIMS[capAnim] }
  cinema.capAnim = capAnim
  if (cv) cinema.capVariant = cv.id
  // nothing flickers (user 2026-11-10: "manchmal ist so Flackern da"): no strobe-in or shouting strobe on cards
  for (const x of cinema.scenes) {
    if (x.caption) continue
    x.strobe = false
    if (x.variant === 'shout') x.variant = 'blue'
    if (x.shout) x.shout = false
    delete x.blockOut
  }
  // the caption system (stack / box / serif / punch), another than the last two videos
  cinema.capSystem = process.env.CAP_SYSTEM || (cvLook ? cvLook.system : pickCapSystem(seed ^ 0x2b7, history.capSystems ?? []))
  const caps0 = applyCapLook((direction ? applyCaptionPlan(captions, direction, capWords) : captions).map((c) => ({ ...c, fontSet, strobe: undefined, blockOut: undefined, karaoke: undefined, accent: undefined })), capLook)
  const caps = capSystem(caps0, cinema.capSystem)
  cinema.capLook = capLook.name
  for (const x of cinema.scenes) if (x.type === 'colorCard') x.fontSet = fontSet
  cinema.fontSet = fontSet
  cinema.cuts = edl.map((e) => e.row[0])
  cinema.opener = edl[0]?.file
  cinema.openKind = openKind
  // framed stretches (frame overlays / K4) on clip cuts, away from inserts and cards
  // no frame boxes in storytelling any more (user 2026-11-08: "diese kleinen Boxen ... mag ich gar nicht")
  // punch splits captions into word beats, so the captions are replaced as a whole
  cinema.scenes = cinema.capSystem === 'punch' ? [...cinema.scenes.filter((x) => !x.caption), ...caps].sort((a, b) => a.start - b.start) : cinema.scenes.map((x) => (x.caption ? caps.find((c) => c.start === x.start && c.end === x.end) ?? x : x))
  // his cues go through the overlay mix too (150 Hz high-pass, measured levels); his mix keeps the voice only
  // sounds only on what is seen: a graphic coming in, his inserts, a cut into an old-life block
  // (no caption swishes, no fly-in whooshes, no typing: user 2026-11-08 "viel zu AI")
  const inIns = (t) => inserts.some((i) => t >= i.t0 - 0.3 && t <= i.t1)
  const anchors = [
    ...cinema.scenes.filter((x) => !x.caption && !['letterbox', 'frameWindow'].includes(x.type)).map((x) => x.start),
    ...soft.filter((c) => inIns(c[0])).map((c) => c[0]),
    ...edl.filter((e, j) => e.past && !edl[j - 1]?.past).map((e) => e.row[0]),
  ]
  // typing only while a balance counts up (his cue); no other typing / ticking
  const counting = (t) => inserts.some((i) => (i.kind === 'BalanceCard' || i.kind === 'DayCard') && t >= i.t0 - 0.1 && t <= (i.t_end ?? i.t1))
  cinema.sfx = visibleSfx([...cinema.sfx, ...cuesToSfx(soft)].filter((f) => !/typing|tick|clock/i.test(f.file) || counting(f.t)), anchors)
  // sounds when caption text flies in (Artlist reference). Off since 2026-11-08 (user: "die Audio ist verbuggt"
  // after "Erik 1:1"): a tap on every sentence over the voice reads as a mic bump, and his rule is sounds only
  // on big moments. His inserts keep theirs (hits, checklist ticks, shutter into the old life).
  if (TEXT_FLY_SFX) cinema.sfx = [...cinema.sfx, ...textFlySfx(caps, sents, cinema.sfx.map((f) => f.t), { palette: PROFILE_AXES.sound[profile.sound] })].sort((a, b) => a.t - b.t)
  if (slot) cinema.slot = slot
  cinema.profile = profileName(profile)
  // Erik's graphics in one of 6 designs, and one of 6 cut effects, each another than the last two videos
  const design = pickFresh(Object.keys(ERIK_DESIGNS), history.erikDesigns ?? [], seed ^ 0x5d2, 2, 'erikDesign')
  cinema.erikDesign = design
  cinema.cutFxName = pickFresh(CUT_FX, history.cutFx ?? [], seed ^ 0x7e3, 2, 'cutFx')
  cinema.cutFx = cutFxOptions(cinema.cutFxName, edl.map((e) => e.row[0]))
  cinema.fxScale = PROFILE_AXES.fx[profile.fx]
  // money moments (his BalanceCard / SlotNumber) become moneyShow scenes in one of ~72,000 looks, another
  // box / counter / entrance than the last two videos (user 2026-11-13: "Kontostand-Einblendungen ... Variation")
  // no opening flash any more (user 2026-11-14: "ganz am Anfang, dieser kleine Effekt" not liked); the first
  // seconds belong to a motion graphic instead (the balance counting up, below)
  cinema.openFlash = null
  const moneyLook = nextMoney(seed, history.moneyLooks ?? [])
  const money = moneyScenes(inserts, moneyLook)
  if (money.scenes.length) {
    cinema.scenes = [...cinema.scenes, ...money.scenes].sort((a, b) => a.start - b.start)
    cinema.moneyLook = moneyName(moneyLook)
  }
  // his stamp, comment call and big titles in many looks, his top graphics in the middle (user 2026-11-13)
  const vary = varyErik(money.inserts, { words, seed, look: { accent: moneyLook.accent, face: moneyLook.face }, recent: { verdicts: history.verdicts ?? [], ctas: history.ctas ?? [] } })
  const moved = money.inserts.filter((i) => (i.y ?? 0.5) < 0.42 && !['BigTitle', 'Stamp'].includes(i.kind)).map((i) => [i.t0, i.t1])
  // his own sounds on what became ours give way to sounds that fit the new motion
  const mine = (t) => vary.windows.some(([a]) => t >= a - 0.1 && t <= a + 0.6)
  cinema.sfx = [...cinema.sfx.filter((f) => f.t < 0.25 || !mine(f.t)), ...vary.sfx]
  cinema.scenes = [...cinema.scenes, ...vary.scenes].sort((a, b) => a.start - b.start)
  // the first 5 s: the balance counts up to the first amount said (user 2026-11-14: "in den ersten 5 Sekunden
  // so Kontostand hochgehen ... irgendwelche Motion Graphics"), in this video's money look
  const openWin = []
  if (!cinema.scenes.some((x) => x.type === 'moneyShow' && x.start < 5)) {
    // only an amount said in the first seconds, and the count lands on the word (Benya 2026-11-14: "Einblendung
    // macht er immer zu früh ... soll das währenddessen machen"; a 612 € card stood before the amount was said)
    const amounts = sentences.filter((x) => x.s < 4).map((x) => {
      const a = negatedAmount(x.text) ? null : openAmount(x.text, parseAmount)
      const at = a && x.words.find((w) => /\d|stellig/i.test(w.w))?.s
      return a && at != null && at <= 4.5 ? { ...a, at } : null
    }).filter(Boolean)
    const said = amounts.find((a) => a.value >= 1000) ?? amounts[0]
    const m0 = said ? r2(Math.max(0.3, said.at - 0.75)) : 0
    const m1 = said ? r2(said.at + 1.9) : 0
    const hisEarly = vary.inserts.some((i) => i.t0 < m1 && i.t1 > m0)
    if (said && !hisEarly) {
      const out = cinema.scenes.filter((x) => !x.caption && x.start < m1 && x.end > m0)
      cinema.scenes = cinema.scenes.filter((x) => !out.includes(x))
      cinema.sfx = cinema.sfx.filter((f) => !out.some((x) => f.t >= x.start - 0.05 && f.t <= x.start + 1.3))
      const v1 = said.value
      const te = r2(said.at + 0.15 - m0)
      cinema.scenes.push({ type: 'moneyShow', ...moneyLook, start: m0, end: m1, v0: Math.round(v1 * 0.04), v1, tc: 0.15, te, label: said.label, made: true, y: 0.5 })
      cinema.sfx.push(sfxAt(m0 + 0.2, 'pro_typing_run_soft.wav', 'typing', Math.max(0.3, te - 0.3)), sfxAt(m0 + te, 'cut_hit_punch.wav', 'hit', 0.35))
      cinema.scenes.sort((a, b) => a.start - b.start)
      openWin.push([m0, m1])
      cinema.moneyOpen = v1
    }
  }
  // the hook: the first graphic of ours lands by 0.3 s (Benya 2026-11-13: "erste 3 Sekunden direkt")
  const firstOurs = cinema.scenes.filter((x) => !x.caption && x.type !== 'openFlash').sort((a, b) => a.start - b.start)[0]
  const firstHis = Math.min(Infinity, ...vary.inserts.map((i) => i.t0))
  // off since 2026-11-14: pulling it to 0.3 s put the word on screen before it was said (Benya: "zu früh")
  if (false && firstOurs && firstOurs.start > 0.6 && firstOurs.start < 3 && firstOurs.start < firstHis) {
    const d = firstOurs.start - 0.3
    for (const f of cinema.sfx) if (f.t >= firstOurs.start - 0.05 && f.t <= firstOurs.start + 1.2) f.t = Math.max(0.3, Math.round((f.t - d) * 100) / 100)
    firstOurs.start = 0.3
  }
  // owner 2026-11-30: the first second is always the picture (his face / the clip), the first graphic comes after it
  for (const x of cinema.scenes) {
    if (x.caption || x.start >= 1) continue
    const len = Math.max(0.6, (x.end ?? x.start + 1) - x.start)
    x.start = 1
    if (x.end != null) x.end = Math.round((1 + len) * 100) / 100
  }
  cinema.verdict = vary.names.verdict
  cinema.cta = vary.names.cta
  // hook graphics between everything else, triggered by what is said (user 2026-11-13: "viel viel mehr ...
  // Motion Graphics"), in this video's money accent and face; one in the first seconds when nothing else is
  const hooks = planHooks({
    sentences,
    dur,
    busy: [...vary.inserts.map((i) => [i.t0, i.t1]), ...cinema.scenes.filter((x) => !x.caption && x.type !== 'openFlash').map((x) => [x.start, x.end])],
    seed,
    look: { accent: moneyLook.accent, face: moneyLook.face },
    recent: history.hookFams ?? [],
    opener: true,
  })
  if (hooks.scenes.length) cinema.scenes = [...cinema.scenes, ...hooks.scenes].sort((a, b) => a.start - b.start)
  // a sound file that is not there would make ffmpeg drop the whole graphics layer (video 2026-11-13)
  // one sound kit per video, another than the last two (user 2026-11-14: "3 verschiedenen Sounds")
  cinema.soundKit = pickKit(seed, history.soundKits ?? [])
  cinema.sfx = applySoundKit([...cinema.sfx, ...hooks.sfx], cinema.soundKit).filter((f) => existsSync(f.file)).sort((a, b) => a.t - b.t)
  cinema.hookFams = hooks.families[0] ?? null
  // camera effects in the first 3 s: a punch-in where the first graphic lands, a white flash on the first cut
  const g0 = cinema.scenes.filter((x) => !x.caption && x.type !== 'openFlash').map((x) => x.start).sort((a, b) => a - b)[0]
  const cut0 = (cinema.cuts ?? edl.map((e) => e.row[0])).find((t) => t > 0.8 && t < 3)
  if (cinema.cutFx) cinema.cutFx.events = [...cinema.cutFx.events, ...(g0 != null && g0 < 3 ? [{ t: Math.round((g0 + 0.05) * 100) / 100, kind: 'hit' }] : []), ...(cut0 != null ? [{ t: cut0, kind: 'section' }] : [])]
  // everything sits in the middle now, so the captions pause under it (as in the references)
  // never the same word twice within 8 s (the opener title and his converted title said 'LAGER' twice)
  cinema.scenes = cinema.scenes.filter((x, i, a) => x.caption || !(x.text ?? x.word) || !a.slice(0, i).some((y) => !y.caption && String(y.text ?? y.word ?? '').toUpperCase() === String(x.text ?? x.word).toUpperCase() && x.start - y.start < 8))
  spreadStyles(cinema.scenes, seed)
  // one design pack for all cards / pills / toasts of this video, another than the last two (user 2026-11-14:
  // "die Motion Graphics sind halt alle immer noch gleich")
  cinema.mgPack = pickFresh(MG_PACKS, history.mgPacks ?? [], seed ^ 0x9ac, 2, 'mgPack')
  // the pack brings its own type on the cards (big titles keep theirs: their widths are measured per face)
  const packFace = { block: 'anton', editorial: 'serif', tech: 'mono', capsule: 'round' }[cinema.mgPack]
  for (const x of cinema.scenes) {
    if (x.caption || !(HOOK_FAMILIES.includes(x.type) || x.type === 'ctaEnd')) continue
    x.pack = cinema.mgPack
    if (packFace && !['titleSlam', 'verdict', 'serifWord'].includes(x.type)) x.face = packFace
  }
  // his balance cards too (a caption ran over 'HEUTE 30.112 €' in the 2026-11-14 test)
  cinema.scenes = pauseCaptions(cinema.scenes, [...hooks.scenes.map((x) => [x.start, x.end]), ...money.scenes.map((x) => [x.start, x.end]), ...vary.windows, ...moved, ...openWin])
  // Storytelling is 9:16 only: no window / letterbox scene in the picture (owner 2026-12-01)
  cinema.scenes = dropFraming('storytelling', cinema.scenes).scenes
  return {
    cinema,
    project: {
      voice,
      voice_ss: 0.0,
      dur,
      style,
      hook: { end: 0.1, impacts: [], cuts: [], zoom: 0 }, // no zoom / punch on the first frames (user 2026-11-08)
      edl: edl.map((e) => e.row),
      inserts: designInserts(vary.inserts, ERIK_DESIGNS[design]),
      theme: toolTheme(ERIK_DESIGNS[design]),
      hide_caps: [[0, dur]],
      cues: [], // all sounds are mixed in the overlay pass (see cinema.sfx)
    },
    files: [...new Set(edl.map((e) => e.file))],
  }
}

// ---------------------------------------------------------------- runner

/** How many of his tools run side by side: ERIK_PAR, else the cores minus two (one cut or effects process
 *  keeps about one core busy: Python or x264 with one thread, ffmpeg decoding beside it), 3 to 12. */
export function parallelism(env = process.env, cores = cpuBudget(env)) {
  const n = Number(env.ERIK_PAR)
  return Number.isInteger(n) && n > 0 ? n : Math.max(3, Math.min(12, cores - 2))
}

/**
 * Frame ranges for his effects renderer, one per process, all at once. The hook's camera shake draws from
 * one random sequence frame by frame, so the whole hook stays in the first range (as with his 600-frame
 * pieces); the rest is split evenly. Ranges stay at least 2 s long.
 */
export function pieceRanges(frames, par, hookEnd = 0, fps = 60) {
  const hookFrames = Math.ceil(Math.max(0, hookEnd) * fps) + 1
  const size = Math.max(2 * fps, Math.ceil(frames / par))
  const out = []
  let k0 = 0
  while (k0 < frames) {
    const k1 = Math.min(frames, k0 + (k0 === 0 ? Math.max(size, hookFrames) : size))
    out.push([k0, k1])
    k0 = k1
  }
  return out
}

/**
 * Time windows [a, b) in which his renderer changes a frame (mirrors tools/render.py and overlay.py): the
 * hook's zoom until hook.end, its impact shake and flashes, its cut flashes (0.06 s), every insert's
 * [t0, t1) and every caption chunk unless a hide window covers it. Everything else passes through unchanged.
 */
export function busyWindows(project, chunks = []) {
  const w = []
  const h = project.hook ?? { end: 0.1, impacts: [], cuts: [] }
  if ((h.end ?? 0) > 0) w.push([0, h.end])
  for (const ip of h.impacts ?? []) w.push([ip, ip + 0.4])
  for (const c of h.cuts ?? []) w.push([c, c + 0.06])
  for (const i of project.inserts ?? []) w.push([i.t0, i.t1])
  const hide = project.hide_caps ?? []
  chunks.forEach((c, ci) => {
    const a = c[0].s - 0.05
    const next = ci + 1 < chunks.length ? chunks[ci + 1][0].s : c.at(-1).e + 0.8
    const b = Math.min(next, c.at(-1).e + 0.9)
    if (b > a && !hide.some(([x, y]) => x <= a && b <= y)) w.push([a, b])
  })
  return w
}

/**
 * Segments that must not be copied: any colour tag other than his renderer's (BT.709, TV range, SAR 1:1),
 * or codec header bytes that differ from the other segments' (the join keeps only one header). `heads` are
 * ffprobe stream objects (null when unreadable). Returns one boolean per segment.
 */
export function segmentMismatch(heads) {
  const ok = (h) => h && h.sample_aspect_ratio === '1:1' && h.color_range === 'tv' && h.color_space === 'bt709' && h.color_transfer === 'bt709' && h.color_primaries === 'bt709'
  const count = new Map()
  for (const h of heads) if (ok(h)) count.set(h.extradata_hash, (count.get(h.extradata_hash) ?? 0) + 1)
  const main = [...count].sort((a, b) => b[1] - a[1])[0]?.[0]
  return heads.map((h) => !ok(h) || h.extradata_hash !== main)
}

/**
 * Which cut segments go through his renderer. A segment without a busy frame (one frame of margin) is
 * used as it is; runs of busy segments become render ranges, split into about `par` pieces overall, the
 * hook kept whole in its first range. Returns { renders: [[k0, k1]], order: [{ seg } | { range }], copied }.
 * Renders everything (as before) when the segment frames do not add up to the video.
 */
export function passPlan({ segFrames, frames, busy, par, hookEnd = 0, fps = 60, forceRender = [] }) {
  const total = segFrames.reduce((a, b) => a + b, 0)
  if (!segFrames.length || total !== frames) {
    const renders = pieceRanges(frames, par, hookEnd, fps)
    return { renders, order: renders.map((range) => ({ range })), copied: 0 }
  }
  const isBusy = (k0, k1) => busy.some(([a, b]) => b * fps > k0 - 1 && a * fps < k1 + 1)
  const runs = []
  let k = 0
  segFrames.forEach((n, i) => {
    const hit = !!forceRender[i] || isBusy(k, k + n)
    const last = runs.at(-1)
    if (hit && last?.busy && last.k1 === k) last.k1 += n
    else runs.push(hit ? { busy: true, k0: k, k1: k + n } : { busy: false, seg: i })
    k += n
  })
  const busyFrames = runs.filter((r) => r.busy).reduce((a, r) => a + r.k1 - r.k0, 0)
  const size = Math.max(2 * fps, Math.ceil(busyFrames / Math.max(1, par)))
  const hookFrames = Math.ceil(Math.max(0, hookEnd) * fps) + 1
  const renders = []
  const order = []
  for (const r of runs) {
    if (!r.busy) {
      order.push({ seg: r.seg })
      continue
    }
    for (let a = r.k0; a < r.k1; ) {
      const b = Math.min(r.k1, a + (a === 0 ? Math.max(size, hookFrames) : size))
      renders.push([a, b])
      order.push({ range: [a, b] })
      a = b
    }
  }
  return { renders, order, copied: runs.filter((r) => !r.busy).length }
}

/** Every tool run of the current render as { label, t0, t1 } (ms), for the timing log. */
export const runSpans = []
/** Wall-clock seconds per step label (parallel runs of one label overlap, so their union counts). */
export function stepTimes(spans = runSpans) {
  const by = new Map()
  for (const x of spans) by.set(x.label, [...(by.get(x.label) ?? []), x])
  const out = []
  for (const [label, xs] of by) {
    xs.sort((p, q) => p.t0 - q.t0)
    let sum = 0
    let [a, b] = [xs[0].t0, xs[0].t1]
    for (const x of xs.slice(1)) {
      if (x.t0 > b) {
        sum += b - a
        ;[a, b] = [x.t0, x.t1]
      } else b = Math.max(b, x.t1)
    }
    out.push([label, Math.round((sum + b - a) / 100) / 10])
  }
  return out
}
function run(cmd, args, { env, cwd, log, label }) {
  const t0 = performance.now()
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { env: { ...process.env, ...env }, cwd, windowsHide: true })
    p.on('close', () => runSpans.push({ label, t0, t1: performance.now() }))
    let err = ''
    let out = ''
    p.stdout.on('data', (d) => (out = (out + d).slice(-4000)))
    p.stderr.on('data', (d) => (err = (err + d).slice(-4000)))
    p.on('error', reject)
    p.on('close', (code) => {
      if (code === 0) return resolve(out)
      log?.(`  ${label}: ${(err || out).trim().split('\n').slice(-3).join(' | ')}`)
      reject(new Error(`${label} fehlgeschlagen (${code})`))
    })
  })
}

/**
 * Runs the whole pipeline for one storytelling video. Returns the path of final.mp4.
 * @param o { root, projDir, voiceFile, library: [{ file (abs path), categories }], seed, history, usage, log, model }
 */
export async function renderErik(o) {
  const { root, projDir, voiceFile, library, seed, history = {}, usage = {}, log = () => {}, model = 'medium' } = o
  runSpans.length = 0
  const py = venvPython(root)
  const tools = path.join(root, 'tools')
  // NLS Local: the clip pool is the asset pack's Anonym folder, his clip database and the prepared clips live in the
  // customer's NLS folder (ERIK_CLIPS_DIR / ERIK_DATA_DIR / ERIK_MEZZ_DIR); unset = his editor folder as before
  const clipsDir = process.env.ERIK_CLIPS_DIR || path.join(root, 'clips-nls')
  const dataDir = process.env.ERIK_DATA_DIR || path.join(root, 'data-nls')
  mkdirSync(clipsDir, { recursive: true })
  mkdirSync(dataDir, { recursive: true })
  mkdirSync(projDir, { recursive: true })
  // never reuse pieces of an earlier, interrupted render of this job (they belong to another cut)
  for (const d of ['segs', 'pieces']) rmSync(path.join(projDir, d), { recursive: true, force: true })
  rmSync(path.join(projDir, 'base.mp4'), { force: true })
  const mezzDir = process.env.ERIK_MEZZ_DIR || path.join(root, 'clips-mezz')
  const env = { ...threadEnv(), CLIPS_DIR: clipsDir, DATA_DIR: dataDir, MEZZ_DIR: mezzDir, SFX_DIR: path.join(root, 'sounds'), PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8' }
  const opts = (label) => ({ env, cwd: root, log, label })

  // 1. clips as hard links in one folder (no copies), then his clip database (ids, brightness)
  for (const c of library) {
    const dst = path.join(clipsDir, path.basename(c.file))
    if (!existsSync(dst)) {
      try {
        linkSync(c.file, dst)
      } catch {
        copyFileSync(c.file, dst)
      }
    }
  }
  await run(py, [path.join(tools, 'clip_info.py'), clipsDir, path.join(dataDir, 'clipinfo.json'), path.join(dataDir, 'bright.json')], opts('Clip-Datenbank'))
  const info = JSON.parse(readFileSync(path.join(dataDir, 'clipinfo.json'), 'utf8'))
  const bright = JSON.parse(readFileSync(path.join(dataDir, 'bright.json'), 'utf8'))
  const cats = new Map(library.map((c) => [path.basename(c.file), c.categories]))
  const clips = Object.entries(info)
    .filter(([f, v]) => cats.has(f) && clipFits(v.w, v.h)) // 9:16 portrait only (his rule; owner 2026-12-01: no 3:4 / square)
    .map(([f, v]) => ({ id: v.id, file: f, dur: v.dur, w: v.w, h: v.h, bright: bright[String(v.id)], categories: cats.get(f), tags: sceneOf(f)?.tags, faceY: sceneOf(f)?.faceY, range: sceneOf(f)?.range, pastOnly: !!sceneOf(f)?.pastOnly, exclude: !!sceneOf(f)?.exclude }))

  // 2. voice + transcript with word timestamps (faster-whisper) + caption chunks
  const ext = path.extname(voiceFile) || '.m4a'
  const voice = `voice${ext}`
  copyFileSync(voiceFile, path.join(projDir, voice))
  // the transcript is cached per voice CONTENT: a re-render with another voiceover must never reuse
  // the old words (that gave wrong captions, graphics off the audio and a cut-off ending)
  const hash = createHash('sha1').update(readFileSync(path.join(projDir, voice))).digest('hex').slice(0, 12)
  const wordsFile = path.join(projDir, `words-${hash}.json`)
  for (const f of readdirSync(projDir)) if (/^voice\./.test(f) && f !== voice) rmSync(path.join(projDir, f), { force: true })
  // one transcript per voiceover content and model, shared by every job: the same 19 voiceovers come back
  // all day, and Whisper gives the same words for the same file
  // nls1: our transcriber with the niche's hotwords (Business, Dropshipping, FYP ...); the editor's one is the fallback
  const shared = path.join(dataDir, 'words', `${hash}-${model}-nls1.json`)
  if (!existsSync(wordsFile) && existsSync(shared)) copyFileSync(shared, wordsFile)
  if (!existsSync(wordsFile)) {
    const ours = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'tools', 'transcribe_nls.py')
    await run(py, [ours, path.join(projDir, voice), wordsFile, model], opts('Transkript')).catch((e) => {
      log(`  NLS-Transkript fehlgeschlagen (${String(e.message).slice(0, 80)}), Editor-Transkript`)
      return run(py, [path.join(tools, 'transcribe_whisper.py'), path.join(projDir, voice), wordsFile, model], opts('Transkript'))
    })
    mkdirSync(path.dirname(shared), { recursive: true })
    copyFileSync(wordsFile, shared)
  }
  let words = fixWords(normalizeWords(fixVoice(hash, JSON.parse(readFileSync(wordsFile, 'utf8')))))
  if (!words.length) throw new Error('Kein Text in der Audio erkannt')
  // pauses out of the voice (user 2026-11-08): words move to the tightened timeline
  let voiceUse = voice
  const tight = speechSpans(words, { energy: await loadEnergy(path.join(projDir, voice)).catch(() => null) })
  if (tight.removed >= 0.3) {
    await cutVoice(path.join(projDir, voice), path.join(projDir, 'voice-tight.wav'), tight.spans, projDir)
    words = tight.words
    voiceUse = 'voice-tight.wav'
    log(`  Pausen geschnitten: ${tight.removed.toFixed(1)} s Stille raus (${tight.spans.length} Stücke)`)
  }
  const cleanFile = path.join(projDir, 'words-clean.json')
  writeFileSync(cleanFile, JSON.stringify(words))
  writeFileSync(path.join(projDir, 'fixes.json'), JSON.stringify({ fix: {}, keys: keywordsOf(words) }))
  await run(py, [path.join(tools, 'captions.py'), cleanFile,path.join(projDir, 'fixes.json'), path.join(projDir, 'chunks.json'), '3', '17'], opts('Untertitel'))
  const chunks = JSON.parse(readFileSync(path.join(projDir, 'chunks.json'), 'utf8'))

  // 3. project.json
  // Claude director (when a key is stored): its busy windows are his inserts, so plan once without it
  let direction = null
  let costEur = null
  if (o.direct && !ERIK_11()) {
    const probe = buildProject({ words, chunks, clips, seed, history, usage, voice: voiceUse, editStyle: o.editStyle })
    const res = await o.direct({
      words: words.map((w) => ({ start: w.s, end: w.e, text: w.w })),
      sentences: sentencesOf(words).map((x) => ({ start: x.s, end: x.e, text: x.text })),
      duration: probe.project.dur,
      busy: probe.project.inserts.map((i) => [i.t0, i.t1]),
    })
    direction = res?.d ?? null
    costEur = res?.costEur ?? null
  }
  // the keyword collages need his overlay with the KeyStack insert (an older copy of his tools has none)
  const stacks = (process.env.KEYSTACK ?? 'off') !== 'off' && readFileSync(path.join(tools, 'overlay.py'), 'utf8').includes('class KeyStack')
  const { project, cinema } = buildProject({ words, chunks, clips, seed, history, usage, voice: voiceUse, direction, stacks, editStyle: o.editStyle })
  const keyIns = project.inserts.filter((i) => i.kind === 'KeyStack')
  if (keyIns.length) log(`  Schlagwort-Collage: ${keyIns.map((i) => `${i.items.find((x) => x[2] === 'script')?.[0] ?? '?'}@${i.t0}`).join(', ')}`)
  if (costEur != null) cinema.costEur = costEur
  if (cinema.slot && cinema.erik11) {
    // Erik 1:1: no overlay pass, so the slot roll goes straight into the final mix (below)
    cinema.slotFile = path.join(projDir, 'slot-roll.wav')
    writeSlotRoll(cinema.slotFile, { locks: cinema.slot.locks, tickFrom: cinema.slot.tickFrom, seed })
  } else if (cinema.slot) {
    const file = path.join(projDir, 'slot-roll.wav')
    const len = writeSlotRoll(file, { locks: cinema.slot.locks, tickFrom: cinema.slot.tickFrom, seed })
    cinema.sfx = [{ t: 0, file, gainDb: -2, maxDur: len }, ...cinema.sfx].sort((a, b) => a.t - b.t)
  }
  writeFileSync(path.join(projDir, 'project.json'), JSON.stringify(project, null, 1))
  log(`  Erik-Projekt: ${project.edl.length} Schnitte, ${project.inserts.map((i) => i.kind).join(', ') || 'keine Einblendungen'}, Stil ${project.style}, ${project.cues.length} Sounds`)

  // 4. his checks and render steps (bash scripts reimplemented here so Windows paths stay intact)
  await run(py, [path.join(tools, 'cutlist.py'), projDir], opts('Schnittliste'))
  // the clips of this cut as prepared 1080p copies (made once per clip, then reused by every video)
  const par = parallelism()
  const cutFiles = JSON.parse(readFileSync(path.join(projDir, 'cut.json'), 'utf8')).map((c) => c.file)
  const t0m = performance.now()
  const mz = await ensureMezz(cutFiles, { clipsDir, mezzDir, info, par, log })
  runSpans.push({ label: 'Clips vorbereiten', t0: t0m, t1: performance.now() })
  if (mz.made) log(`  ${mz.made} Clip(s) einmalig vorbereitet`)
  // his safe-zone check only reads the project, so it runs beside the cutting
  await Promise.all([
    run(py, [path.join(tools, 'safezone_check.py'), projDir], opts('Safe Zone')),
    ...Array.from({ length: par }, (_, k) => run(py, [path.join(tools, 'cut_segments.py'), projDir, String(k), String(par)], opts('Schneiden'))),
  ])
  const segs = readdirSync(path.join(projDir, 'segs')).filter((f) => /^s\d+\.mp4$/.test(f)).sort()
  writeFileSync(path.join(projDir, 'segs.txt'), segs.map((f) => `file '${path.join(projDir, 'segs', f).replace(/\\/g, '/')}'`).join('\n'))
  await run('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', path.join(projDir, 'segs.txt'), '-c', 'copy', path.join(projDir, 'base.mp4')], opts('Basisvideo'))
  // the collages take their colour from the cut picture: orange in some videos and on warm footage, white elsewhere
  if (keyIns.length) {
    const warmth = sampleWarmth(path.join(projDir, 'base.mp4'))
    const forced = ['white', 'adapt', 'orange'].includes(process.env.KEYSTACK) ? process.env.KEYSTACK : null
    const look = forced ?? pickStackLook(seed, history.stackLooks ?? [], warmShare(warmth, project.dur))
    const st = keyIns.map((i) => ({ start: i.t0, end: i.t1 }))
    cinema.stackLook = inkStacks(st, look, warmth)
    keyIns.forEach((i, k) => Object.assign(i, erikInk(st[k])))
    writeFileSync(path.join(projDir, 'project.json'), JSON.stringify(project, null, 1))
    log(`  Schlagwort-Collage: Look ${look} -> ${st.map((x) => x.ink).join(', ')}`)
  }
  const frames = Math.round(project.dur * 60)
  mkdirSync(path.join(projDir, 'pieces'), { recursive: true })
  // only stretches where his renderer draws something go through it; the cut segments in between already
  // are exactly those frames and are used as they are (same encoder settings, so the pieces join seamlessly)
  const segFiles = segs.map((f) => path.join(projDir, 'segs', f))
  const segFrames = JSON.parse(readFileSync(path.join(projDir, 'cut.json'), 'utf8')).map((c) => c.n)
  // a segment is only copied when its stream matches what his renderer writes (TV range, BT.709): a
  // full-range or untagged one would show with the wrong brightness after the join, so it is rendered
  // (the whole stream header is compared: the codec header bytes and every colour tag)
  const heads = await Promise.all(segFiles.map((f) => run('ffprobe', ['-v', 'error', '-show_data_hash', 'md5', '-select_streams', 'v:0', '-show_entries', 'stream=extradata_hash,sample_aspect_ratio,color_range,color_space,color_transfer,color_primaries', '-of', 'json', f], opts('Prüfen')).then((o) => JSON.parse(o).streams?.[0] ?? null).catch(() => null)))
  const odd = segmentMismatch(heads)
  const plan = passPlan({ segFrames: segFiles.length === segFrames.length ? segFrames : [], frames, busy: busyWindows(project, chunks), par, hookEnd: project.hook?.end ?? 0, forceRender: odd })
  const pieceOut = ([k0]) => path.join(projDir, 'pieces', `${String(k0).padStart(5, '0')}.mp4`)
  if (plan.copied) log(`  Effekte: ${plan.renders.length} Stück(e) gerendert, ${plan.copied} von ${segFrames.length} Schnitten ohne Einblendung direkt übernommen`)
  // the sound mix only needs the project and the voice, so it runs beside the effects
  await Promise.all([
    ...plan.renders.map((r) => (existsSync(pieceOut(r)) ? null : run(py, [path.join(tools, 'render.py'), projDir, String(r[0]), String(r[1]), pieceOut(r)], opts('Effekte')))),
    run(py, [path.join(tools, 'mix.py'), projDir], opts('Ton')),
  ])
  // last guard: a rendered piece must carry the very header the copied segments carry; if not (another
  // ffmpeg or x264 build), everything goes through his renderer as before
  let order = plan.order.map((x) => (x.seg != null ? segFiles[x.seg] : pieceOut(x.range)))
  if (plan.copied && plan.renders.length) {
    const probe = await run('ffprobe', ['-v', 'error', '-show_data_hash', 'md5', '-select_streams', 'v:0', '-show_entries', 'stream=extradata_hash,sample_aspect_ratio,color_range,color_space,color_transfer,color_primaries', '-of', 'json', pieceOut(plan.renders[0])], opts('Prüfen')).then((o) => JSON.parse(o).streams?.[0] ?? null).catch(() => null)
    const copiedHead = heads[plan.order.find((x) => x.seg != null).seg]
    if (segmentMismatch([probe, copiedHead]).some(Boolean)) {
      log('  Effekte: Kopf der Stücke passt nicht zu den Schnitten, alles wird gerendert')
      const all = pieceRanges(frames, par, project.hook?.end ?? 0)
      for (const d of ['pieces']) rmSync(path.join(projDir, d), { recursive: true, force: true })
      mkdirSync(path.join(projDir, 'pieces'), { recursive: true })
      await Promise.all(all.map((r) => run(py, [path.join(tools, 'render.py'), projDir, String(r[0]), String(r[1]), pieceOut(r)], opts('Effekte'))))
      order = all.map(pieceOut)
    }
  }
  writeFileSync(path.join(projDir, 'pieces.txt'), order.map((f) => `file '${f.replace(/\\/g, '/')}'`).join('\n'))
  const final = path.join(projDir, 'final.mp4')
  await run('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', path.join(projDir, 'pieces.txt'), '-i', path.join(projDir, 'audio_mix.m4a'), '-map', '0:v', '-map', '1:a', '-c', 'copy', '-shortest', '-movflags', '+faststart', final], opts('Fertig'))
  for (const d of ['segs', 'pieces']) rmSync(path.join(projDir, d), { recursive: true, force: true })
  rmSync(path.join(projDir, 'base.mp4'), { force: true })
  if (cinema.slotFile && existsSync(cinema.slotFile)) {
    const withSlot = path.join(projDir, 'final-slot.mp4')
    await run('ffmpeg', ['-v', 'error', '-y', '-i', final, '-i', cinema.slotFile, '-filter_complex', '[1:a]volume=-2dB,highpass=f=150[s];[0:a][s]amix=inputs=2:duration=first:normalize=0[a]', '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', withSlot], opts('Ton'))
    renameSync(withSlot, final)
  }
  return { final, project, cinema }
}
