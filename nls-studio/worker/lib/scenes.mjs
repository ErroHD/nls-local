// Scene planner: reads what is said (cards.json sentences + words from the Studio) and picks
// motion-graphic scenes and their sound effects, following docs/video-style/REFERENZEN.md
// (timings §6, SFX offsets §7, variety §8) and the contract in docs/video-style/SCENES-API.md.
// The team's house rules (REFERENZEN §0b, from their own viral videos) win where they differ:
// few strong graphics, proven effects first, graphics at y 0.45-0.50 above the captions,
// sound only on big moments, no film/VHS looks.
// Pure: same input + seed = same plan.
import { rng } from './broll.mjs'
import { DELTA, gainFor } from './sfx-levels.mjs'
import { topicOf } from './topics.mjs'
import { TIKTOK_DIR } from './paths.mjs'

export const PALETTES = ['navy-mint', 'black-orange', 'white-navy', 'lime', 'night-ember', 'paper-vermillion', 'cream-red']
const FONTS = ['A', 'B', 'C']
const TRANSITIONS = ['iris', 'whip', 'flash']

/** SFX file per role with its measured start offset (seconds, negative = earlier) and cut length. */
export const SFX = {
  click: [{ file: 'Mouse Click.WAV', off: -0.04, dur: 0.2 }, { file: 'Single Camera Click.MP3', off: -0.03, dur: 0.2 }, { file: 'DSLR Camera Click.MP3', off: -0.03, dur: 0.15 }],
  // Woosh.WAV measured boomy (specs/SFX-LIBRARY.md); short light whooshes only, starting ~45 ms before the visual
  whoosh: [
    { file: `${TIKTOK_DIR}/erik-editor/sounds/whoosh_fast_tight.wav`, off: -0.045, dur: 0.25 },
    { file: 'Shutter X Woosh.MP3', off: -0.17, dur: 0.3 },
  ],
  impact: [{ file: 'Cinematic Impact.WAV', off: -0.01, dur: 2.2 }],
  riser: [{ file: 'Punch Stop Riser.WAV', off: -0.7, dur: 0.78 }],
  ding: [{ file: 'Ding.WAV', off: -0.03, dur: 0.5 }],
  message: [{ file: 'Message Tone.WAV', off: -0.05, dur: 0.65 }],
  typing: [{ file: 'Mac Typing.WAV', off: -0.04, dur: 1.1 }],
  tick: [{ file: 'Timer.WAV', off: -0.04, dur: 1.85 }],
  knife: [{ file: 'Knife Draw.WAV', off: -0.02, dur: 0.66 }],
  gear: [{ file: 'Gear.WAV', off: 0, dur: 0.65 }],
  shutter: [{ file: 'Camera Clicks.WAV', off: -0.025, dur: 0.34 }, { file: 'Camera Burst.MP3', off: -0.025, dur: 0.4 }],
}

// only a dot separates thousands: "500 600 €" was read as 500.600 € (owner 2026-12-01: the speaker meant 500 to 600)
const AMOUNT = /(\d{1,3}(?:\.\d{3})+|\d+(?:,\d+)?)\s*(k\b|tausend|€|euro)/i
// a range ("500-600 €", "500 bis 600 Euro", "500 600 Euro") is never one number on a counter
const RANGE2 = /\d+(?:\.\d{3})*\s*(?:-|–|bis\b)\s*\d|\d+(?:\.\d{3})*\s+\d+(?:\.\d{3})*\s*(?:k\b|tausend|€|euro)/i
/** "5000 Euro" -> { value: 5000, display: "5.000 €" }; "12k" -> 12000. null without a money amount or for a range. */
export function parseAmount(text) {
  if (RANGE2.test(String(text || ''))) return null
  const m = String(text || '').match(AMOUNT)
  if (!m) return null
  let n = Number(m[1].replace(/[.\s]/g, '').replace(',', '.'))
  if (/k|tausend/i.test(m[2])) n *= 1000
  if (!Number.isFinite(n) || n <= 0) return null
  return { value: Math.round(n), display: `${Math.round(n).toLocaleString('de-DE')} €` }
}

const words = (s) => String(s || '').replace(/[„“"]/g, '').split(/\s+/).filter(Boolean)
const clean = (w) => w.replace(/[.,!?;:]+$/g, '')

/** What kind of graphic a sentence asks for. First match wins, the planner may still fall back. */
export function classify(text, index, total) {
  const t = String(text || '').trim()
  const n = words(t).length
  const amount = parseAmount(t)
  if (amount) return { kind: 'count', amount }
  const contrast = t.match(/^(.*?\bnicht\b.*?)[,;]?\s*\b(sondern|aber)\b\s*(.+)$/i)
  if (contrast) return { kind: 'strike', wrong: shortPhrase(contrast[1]), right: shortPhrase(contrast[3]) }
  if (/\b(schritt|tag|woche|monat)\s*\d+\b/i.test(t)) return { kind: 'progress' }
  if (/\b(schreibt|schrieb|nachricht|dm|kommentar|kunde hat|meinte)\b/i.test(t)) return { kind: 'message' }
  const listParts = t.split(/,\s*|\s+und\s+/).filter((p) => words(p).length <= 3 && words(p).length >= 1)
  if (listParts.length >= 3 && n <= 16) return { kind: 'list', items: listParts.slice(0, 5).map((p) => clean(p.trim())) }
  if (/\?\s*$/.test(t)) return { kind: 'question' }
  if (n <= 3) return { kind: 'slam' }
  if (index === 0) return { kind: 'hook' }
  if (index >= total - 1) return { kind: 'close' }
  return { kind: 'statement' }
}

/** At most `max` words, keeping the end of the phrase (where the point usually is). */
function shortPhrase(s, max = 4) {
  const w = words(s).map(clean).filter(Boolean)
  return w.slice(Math.max(0, w.length - max)).join(' ')
}

/** Keyword of a sentence: longest content word (ties: later), for slams and the scene start. */
export function keyword(text) {
  const stop = /^(und|oder|aber|dass|weil|wenn|dann|denn|nicht|eine?[mnrs]?|der|die|das|den|dem|des|ich|du|wir|ihr|sie|es|mit|von|für|auf|im|in|zu|zum|zur|ist|sind|war|hab\w*|bin|mal|so|auch|noch|schon|nur|sehr|einfach)$/i
  const w = words(text).map(clean).filter((x) => x && !stop.test(x))
  return w.reduce((best, x) => (x.length >= best.length ? x : best), '') || clean(words(text)[0] || '')
}

/** On-screen time for a text: entrance + reading hold + exit, clamped to the owner's 0.7-1.5 s. */
export function sceneLength(chars) {
  const hold = Math.max(0.35, 0.15 + 0.045 * chars)
  return Math.min(1.5, Math.max(0.7, 0.25 + hold + 0.12))
}

function wordAt(wordsList, from, to, key) {
  const inSentence = wordsList.filter((w) => w.start >= from - 0.05 && w.start < to)
  const hit = key ? inSentence.find((w) => clean(w.text).toLowerCase() === key.toLowerCase()) : null
  return { hit, inSentence }
}

const pick = (arr, rand) => arr[Math.floor(rand() * arr.length)]

/**
 * @param cards Studio cards.json: { duration, width, height, orientation, sentences, words, sfx }
 * @param opts { seed, format: 'justcut'|'storytelling', history?: { palettes, fonts, transitions, hooks } , cta? }
 * @returns { look, scenes, sfx }
 */
export function planScenes(cards, { seed = 1, format = 'justcut', history = {}, cta = 'Folg für Teil 2' } = {}) {
  const rand = rng(seed)
  const duration = Number(cards.duration) || 0
  const orientation = cards.orientation === 'landscape' || (cards.width > cards.height) ? 'landscape' : 'portrait'
  const sentences = (cards.sentences || []).filter((s) => s.end > s.start)
  // Benya's own call to action ("Kommentiere dafür mal Skill …") beats the generic one
  const ctaSentence = [...sentences].reverse().find((s) => /\b(kommentier\w*|schreib\w*)\b/i.test(s.text))
  if (ctaSentence) {
    const after = ctaSentence.text.slice(ctaSentence.text.search(/\b(kommentier\w*|schreib\w*)\b/i)).split(/\s+/).slice(1).map((w) => w.replace(/[.,!?„“"]/g, ''))
    const word = after.find((w) => w.length >= 3 && !/^(das|dafür|einfach|mal|jetzt|mir|wort|bitte|unten|hier|gerne|doch|ruhig|uns|euch)$/i.test(w))
    if (word) cta = `Kommentiere ${word.toUpperCase()}`
  }
  const wordList = cards.words || []
  const avoid = (list, used = []) => {
    const fresh = list.filter((x) => !used.slice(-2).includes(x))
    return pick(fresh.length ? fresh : list, rand)
  }
  const look = {
    palette: avoid(PALETTES.filter((p) => !['paper-vermillion', 'cream-red'].includes(p) || format === 'storytelling'), history.palettes),
    fonts: avoid(FONTS, history.fonts?.slice(-1)),
    transition: avoid(TRANSITIONS, history.transitions?.slice(-1)),
    frame: 'none',
  }

  const scenes = []
  const sfx = []
  const studioSfx = (cards.sfx || []).map((s) => s.t)
  const typeCount = {}
  let lastEnd = -10
  let lastType = ''
  let bandFlip = rand() < 0.5
  let signatureUsed = false
  const endCardStart = duration > 8 ? duration - 2.6 : Infinity
  const gap = () => 2.2 + rand() * 2 // dense like the references (user, 2026-11-07); the cinema layer fills the rest

  const addSfx = (role, t, gainDb = -14) => {
    const opts = SFX[role]
    if (!opts) return
    const s = pick(opts, rand)
    // a kind name ('whoosh', 'click', ...) means the measured level for the chosen file (SPEC §4)
    if (typeof gainDb === 'string') gainDb = gainFor(s.file, DELTA[gainDb] ?? 12)
    const at = Math.max(0, t + s.off)
    const clash = [...studioSfx, ...sfx.map((x) => x.t)].some((u) => Math.abs(u - at) < 0.25)
    if (clash) return
    sfx.push({ t: Number(at.toFixed(3)), file: s.file, gainDb, maxDur: s.dur, role })
  }

  sentences.forEach((s, i) => {
    if (s.start >= endCardStart - 0.4) return
    const c = classify(s.text, i, sentences.length)
    // money always gets its number effect (only a short breath after the previous graphic)
    if (s.start < lastEnd + (i === 0 ? 0 : c.kind === 'count' ? 0.8 : gap())) return
    let type
    let scene = {}
    const key = keyword(s.text)
    const { hit } = wordAt(wordList, s.start, s.end, key)
    const past = topicOf(s.text) === 'vergangenheit'

    switch (c.kind) {
      case 'count':
        if (/\b(nichts|null|0,00|kein(en)? (euro|cent|geld))\b/i.test(s.text)) {
          type = 'bigTitle'
          scene = { text: '0,00 €', sub: shortPhrase(s.text, 2).toUpperCase(), tone: 'red' }
        } else {
          type = i <= 1 ? 'slotNumber' : pick(['balanceCard', 'bigTitle', 'slotNumber'], rand)
          scene = type === 'balanceCard'
            ? // house balanceCard reads v0 -> v1 (it showed 0,00 € with only value/from)
              { value: c.amount.value, display: c.amount.display, from: Math.round(c.amount.value / 10), v0: Math.round(c.amount.value / 10), v1: c.amount.value, label0: 'KONTOSTAND', label1: 'HEUTE', badge: rand() < 0.5 ? '×10' : '' }
            : { value: c.amount.value, display: c.amount.display, text: c.amount.display, tone: 'green' }
        }
        break
      case 'strike':
        type = rand() < 0.5 ? 'chips' : 'strike'
        scene = type === 'chips' ? { items: [c.wrong], strikeAt: 0.55, label: c.right.toUpperCase() } : { wrong: c.wrong, right: c.right }
        break
      case 'progress':
        type = 'progress'
        scene = { text: shortPhrase(s.text, 4), progress: { from: 0, to: Math.min(1, 0.3 + rand() * 0.6) } }
        break
      case 'message':
        type = 'commentCard'
        scene = { items: [{ author: 'Kommentar', text: shortPhrase(s.text, 5) }] }
        break
      case 'list':
        type = pick(['wordPop', 'checklist', 'chips'], rand)
        scene = type === 'checklist' ? { items: c.items.slice(0, 3).map((x, k, a) => ({ text: x, ok: k === a.length - 1 })) } : { items: c.items.slice(0, 4).map((x) => x.toUpperCase()) }
        break
      case 'question':
        type = rand() < 0.6 ? 'typing' : 'wordTicker'
        scene = type === 'typing' ? { text: shortPhrase(s.text, 4).slice(0, 18) } : {}
        break
      case 'slam':
        type = 'slam'
        scene = { text: clean(key).toUpperCase() + '.', variant: pick(['cut', 'rise', 'slam'], rand) }
        break
      case 'hook':
        type = pick(['wordPop', 'slam', 'typing', 'bigTitle'], rand)
        if (history.hooks?.slice(-1)[0] === type) type = 'wordTicker'
        scene = type === 'slam' ? { text: clean(key).toUpperCase() + '.', variant: 'slam' } : type === 'typing' ? { text: shortPhrase(s.text, 4).slice(0, 18) } : type === 'bigTitle' ? { text: clean(key).toUpperCase(), sub: shortPhrase(s.text, 2).toUpperCase() } : { items: shortPhrase(s.text, 3).toUpperCase().split(' ') }
        break
      default:
        if (past) {
          type = 'splitLabels'
          scene = { top: 'FRÜHER', bottom: 'HEUTE' }
          break
        }
        // ordinary statements: mostly leave Benya alone (few strong graphics); sometimes a pill
        if (rand() < 0.3) return
        type = pick(['twoLine', 'pill', 'wordPop'], rand)
        if (type === 'wordPop') scene = { items: shortPhrase(s.text, 2).toUpperCase().split(' ') }
        if (type === 'pill') scene = { text: shortPhrase(s.text, 3) }
        if (type === 'slam') scene = { text: clean(key).toUpperCase() + '.', variant: 'rise' }
        if (type === 'titleLine') scene = { text: shortPhrase(s.text, 4) }
        if (type === 'twoLine') {
          const w = words(s.text).map(clean)
          const half = Math.ceil(Math.min(w.length, 8) / 2)
          scene = { lines: [w.slice(0, half).join(' '), w.slice(half, Math.min(w.length, 8)).join(' ')].filter(Boolean) }
        }
    }
    // variety: never the same type twice in a row, at most 3 per minute
    if (type === lastType || (typeCount[type] || 0) >= Math.max(3, Math.ceil(duration / 20))) {
      if (type === 'wordTicker') return
      type = 'wordTicker'
      scene = {}
    }

    const ws = wordList.filter((w) => w.start >= s.start - 0.05 && w.start < s.end).slice(0, 8)
    if (type === 'wordTicker' || type === 'twoLine') scene.words = ws.map((w) => ({ t: w.start, text: clean(w.text) })).slice(0, 5)
    const textLen = (scene.text || scene.display || (scene.lines || []).join(' ') || scene.right || (scene.items || []).join(' ') || ws.map((w) => w.text).join(' ')).length
    // the hook lands in the first second (house rule: strong hook in 1-3 s); later scenes on their keyword
    let start = Math.max(0, (i === 0 || !hit ? s.start : hit.start) - 0.08)
    let len = sceneLength(textLen)
    if (type === 'list' && scene.variant !== 'flash') len = Math.min(1.5, Math.max(len, 0.25 * scene.items.length + 0.6))
    if (type === 'count') len = Math.max(len, 1.3)
    const end = Math.min(start + len, endCardStart - 0.3, duration - 0.1)
    if (end - start < 0.7) return

    // portrait: middle above the captions (house rule); in Just Cut Benya's face is there, so lower band
    const band = orientation === 'portrait' ? (format === 'justcut' ? 'lower' : 'center') : bandFlip ? 'left' : 'right'
    bandFlip = !bandFlip
    const over = type === 'slam' && scene.variant === 'cut' ? 'fullbleed' : type === 'slam' ? 'dim' : 'footage'
    const big = ['slotNumber', 'bigTitle', 'balanceCard', 'slam', 'stamp'].includes(type)
    scenes.push({ type, start: +start.toFixed(3), end: +end.toFixed(3), band, over, past: past || undefined, hideCaptions: big || undefined, ...scene })
    typeCount[type] = (typeCount[type] || 0) + 1
    lastType = type
    lastEnd = end

    // sound only on big moments (house rule): signature hit, money reveal, proven-effect cues
    const signature = !signatureUsed && ['slam', 'slotNumber', 'bigTitle', 'stamp'].includes(type)
    if (signature) {
      signatureUsed = true
      addSfx('whoosh', start, 'whoosh') // no booming hits (user, 2026-11-07)
    }
    if (['balanceCard', 'slotNumber'].includes(type)) {
      addSfx('tick', start + 0.2, -22)
      addSfx('ding', end - 0.35, 'chime')
    } else if (type === 'strike' || type === 'chips') addSfx('click', start + (end - start) * 0.55, 'click')
    else if (type === 'commentCard') addSfx('message', start, 'chime')
    else if (type === 'typing') addSfx('typing', start + 0.2, 'typing')
    else if (type === 'checklist') addSfx('click', end - 0.3, 'click')
    else if (type === 'splitLabels') addSfx('shutter', start, 'click')
  })

  // end card with call to action, silence before it (no other SFX in the 300 ms before)
  if (Number.isFinite(endCardStart)) {
    const start = endCardStart
    for (let k = sfx.length - 1; k >= 0; k--) if (sfx[k].t > start - 0.3 && sfx[k].t < start) sfx.splice(k, 1)
    scenes.push({ type: 'endCard', start: +start.toFixed(3), end: +(duration - 0.05).toFixed(3), text: 'NLS', sub: cta, band: 'center', over: 'dim', words: words(cta).map((w, i) => ({ t: start + 0.3 + i * 0.15, text: w })) })
    addSfx('ding', start + 0.3 + words(cta).length * 0.15, 'chime')
  }

  scenes.sort((a, b) => a.start - b.start)
  sfx.sort((a, b) => a.t - b.t)
  return { look, scenes, sfx, hook: scenes[0]?.type }
}
