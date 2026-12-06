// Plans the cinema layer from the 2026-11-07 references (docs/video-style/REFERENZEN.md §0c): between
// the house inserts, a graphic every ~2.5-4 s, each 0.7-1.5 s long and built from the words Benya
// says right then (their own timestamps), so nothing is invented and nothing lags the voice:
//   chapterCard  numbered points ("Fehler Nummer 2", "der dritte Schritt") -> paper note "#2"
//   colorCard    huge  "100 Prozent", "mit 17" -> one huge word on a white/blue card
//                blue  "kein Kurs, kein Coaching" -> words land one by one, the items get struck red
//                light/blue short sentences (<= 6 words) word by word
//   wordCluster  everything else (when allowed): connector words small, the noun big, beside him
// Returns { scenes, sfx, hide } for renderMotion; hide = caption windows to blank (cards and clusters
// replace the captions while they are on).
import { rng } from './broll.mjs'
import { SFX } from './scenes.mjs'
import { DELTA, gainFor } from './sfx-levels.mjs'
import { TIKTOK_DIR } from './paths.mjs'

// Measured in the references (specs/K1, K2, SFX-LIBRARY): a short bright whoosh starting 30-60 ms
// BEFORE a card cut, only on about every second card; a short low thump 0-50 ms AFTER a chapter card
// or giant word. The pack's Woosh.WAV is boomy, so Erik's crisp whoosh and short punch are used.
const ERIK_SOUNDS = process.env.ERIK_ROOT ? `${process.env.ERIK_ROOT}/sounds` : `${TIKTOK_DIR}/erik-editor/sounds`
// onset-matched starts and measured levels (SPEC-1zu1.md §4.2): card whoosh starts 81 ms before the cut
const CARD_WHOOSH = { file: `${ERIK_SOUNDS}/whoosh_fast_crisp.wav`, off: -0.081, dur: 0.3 }
const STROBE_SWISH = 'Shutter X Woosh.MP3'
const THUMP = { file: `${ERIK_SOUNDS}/cut_hit_punch.wav`, off: 0.03, dur: 0.3 }

const r3 = (x) => Math.round(x * 1000) / 1000
const bare = (w) =>
  String(w || '')
    .replace(/[„“"«»]/g, '')
    .replace(/^[^\p{L}\p{N}%€]+|[^\p{L}\p{N}%€]+$/gu, '')
const FILLER =
  /^(und|oder|aber|dann|denn|weil|dass|das|der|die|den|dem|des|ein|eine|einen|einem|ich|du|er|sie|es|wir|ihr|mir|mich|dir|dich|mal|halt|einfach|eigentlich|also|so|ja|nein|nicht|kein|keine|keinen|auch|noch|schon|nur|sehr|ganz|hier|da|wie|was|wenn|mit|von|zu|zum|zur|auf|in|im|an|am|für|bei|nach|vor|aus|ist|sind|war|hat|habe|hatte|wird|werden|kann|muss|will|sollst|bist|bin|sein|haben|hab|hast|könnte|würde|wurde|irgendwie|irgendein|irgendeine|irgendeinen|irgendwas|irgendwelche|sowas|etwas|etc|gerade|wirklich|vielleicht|immer|wieder|mehr|viel|viele|jetzt|heute|diese|dieser|dieses|diesen|dein|deine|mein|meine|sein|seine|uns|euch|man|machen|mache|macht|gemacht|tun|tust|lassen|lass|gehen|geht|kommen|kommt|sagen|sage|sagt|weiß|denke|glaube|meinst|zu|um|über|unter|durch|ohne|wo|wer|wieso|warum|weshalb|oder|sonst|sondern|dafür|damit|davon|dazu|darauf|innerhalb|außerhalb|meiner|meinem|meinen|deiner|deinem|deinen|seiner|seinem|mittlerweile|komplett|möchte|möchtest|kannst|könnt|nimm|gib|guck|schau|beim|vom|ins|am|bis|ab)$/i
const NUMWORD = {
  eins: 1,
  erste: 1,
  ersten: 1,
  erstens: 1,
  zwei: 2,
  zweite: 2,
  zweiten: 2,
  zweitens: 2,
  drei: 3,
  dritte: 3,
  dritten: 3,
  drittens: 3,
  vier: 4,
  vierte: 4,
  vierten: 4,
  viertens: 4,
  fünf: 5,
  fünfte: 5,
  fünften: 5,
  fünftens: 5,
}
const CHAPTER =
  /\b(?:(nummer|punkt|schritt|fehler|tipp|regel|grund|lektion)\s+(\d|eins|zwei|drei|vier|fünf)|(?:der|die|das|mein|meine)\s+(erste|zweite|dritte|vierte|fünfte)n?\s+(fehler|schritt|tipp|regel|grund|punkt|lektion|geheimnis|trick|gewohnheit)|(erstens|zweitens|drittens|viertens|fünftens))\b/iu
const HUGE = /\b(\d{1,3})\s?(%|prozent)|\bmit\s(1[4-9]|2\d)\b(?!\s*(euro|€|k\b|tausend))/i
const NEG = /\b(kein\w*|ohne)\s+(?:eigene\w*\s+)?(\S+)/gi

/** Words of a sentence with their times, from the flat word list. */
function wordsOf(s, all) {
  return all.filter((w) => w.start >= s.start - 0.05 && w.start < s.end - 0.01 && bare(w.text))
}

/** keyword: a mid-sentence capitalised word (German noun), else the longest content word */
function keyIndex(ws) {
  let best = -1
  let score = -1
  ws.forEach((w, k) => {
    const t = bare(w.text)
    if (!t || FILLER.test(t)) return
    const sc = t.length + (k > 0 && /^\p{Lu}/u.test(t) ? 6 : 0) + (/\d/.test(t) ? 8 : 0)
    if (sc > score) [best, score] = [k, sc]
  })
  return best
}

/** a run of words starting at index i that fits into `span` seconds (and max n words) */
function run(ws, i, span = 1.3, n = 6) {
  const out = []
  for (let k = i; k < ws.length && out.length < n; k++) {
    if (ws[k].start - ws[i].start > span) break
    out.push(ws[k])
  }
  return out
}

/**
 * @param o { sentences:[{start,end,text}], words:[{start,end,text}], duration, orientation, seed,
 *            busy:[[t0,t1]], sfxTimes:[t], clusters:boolean, tail:number (seconds kept free at the end) }
 */
export function planCinema(o) {
  const rand = rng((o.seed ?? 1) ^ 0x5eed)
  const dur = Number(o.duration) || 0
  const portrait = o.orientation !== 'landscape'
  const all = (o.words || [])
    .map((w) => ({
      start: Number(w.start),
      end: Number(w.end),
      text: String(w.text),
    }))
    .filter((w) => Number.isFinite(w.start))
  const busy = [...(o.busy || [])].sort((a, b) => a[0] - b[0])
  const isBusy = (a, b, m = 0.35) => busy.some(([x, y]) => a < y + m && b > x - m)
  const scenes = []
  const sfx = []
  const hide = []
  const taken = [...(o.sfxTimes || [])]
  const addSfx = (role, t, gainDb) => {
    const opts = typeof role === 'object' ? [role] : SFX[role]
    if (!opts) return
    const s = opts[Math.floor(rand() * opts.length)]
    const at = r3(Math.max(0, t + s.off))
    if (taken.some((u) => Math.abs(u - at) < 0.25)) return
    taken.push(at)
    sfx.push({ t: at, file: s.file, gainDb, maxDur: s.dur })
  }
  const lastFree = dur - (o.tail ?? 2.8)
  let next = 1.4 // the first seconds belong to the hook
  let lastKind = ''
  let lastVariant = rand() < 0.5 ? 'light' : 'blue'
  let cardTime = 0
  let lastCardEnd = -10

  const push = (scene, sounds) => {
    scene.start = r3(scene.start)
    scene.end = r3(Math.min(Math.max(scene.start + 0.7, scene.end), scene.start + 1.5))
    // every word must be on screen for at least 0.3 s before the card goes; drop the rest, and
    // never end on a dangling "kein" / filler word
    if (Array.isArray(scene.words) && scene.variant !== 'huge') {
      let n = scene.words.filter(([, t]) => t <= scene.end - 0.3).length
      while (n > 1 && (FILLER.test(bare(scene.words[n - 1][0])) || /^(kein\w*|ohne|eigene\w*)$/i.test(bare(scene.words[n - 1][0])))) n--
      if (n < (scene.type === 'colorCard' ? 2 : 1)) return false
      scene.words = scene.words.slice(0, n)
      if (scene.strike) scene.strike = scene.strike.filter((k) => k < n)
      if (scene.strike && !scene.strike.length) return false
      if (Number.isInteger(scene.key) && scene.key >= n) return false
    }
    if (scene.start < 1.3 || scene.end > lastFree || isBusy(scene.start, scene.end, mode === 'fill' ? 1.1 : scene.type === 'chapterCard' ? 0.6 : 0.9)) return false
    scenes.push(scene)
    hide.push([scene.start, scene.end])
    if (scene.type !== 'wordCluster') cardTime += scene.end - scene.start
    if (scene.type !== 'wordCluster') lastCardEnd = scene.end
    for (const [role, t, g] of sounds) addSfx(role, t, g)
    lastKind = scene.type + (scene.variant || '')
    next = scene.end + 1.1 + rand() * 1.3
    busy.push([scene.start, scene.end])
    return true
  }
  const wordsArr = (ws) => ws.map((w) => [w.text.replace(/[„“"]/g, ''), r3(w.start)])
  const cardsOk = () => cardTime < dur * (o.cardShare ?? 0.22) // the speaker stays the main picture

  let mode = 'content'
  for (const pass of ['content', 'cards', 'fill']) {
    mode = pass
    next = 1.4
    for (const s of o.sentences || []) {
      if (s.end < next || s.start > lastFree) continue
      const sw = wordsOf(s, all)
      const ws = sw.filter((w) => w.start >= next - 0.05)
      if (!ws.length) continue
      const text = sw.map((w) => w.text).join(' ')
      const free = (t) => mode !== 'fill' || t >= next - 0.12

      if (mode === 'content') {
        // 1. numbered point -> chapter card on the number word
        const ch = text.match(CHAPTER)
        if (ch && lastKind !== 'chapterCard') {
          const n = Number(ch[2]) || NUMWORD[(ch[2] || ch[3] || ch[5] || '').toLowerCase()] || 1
          let label = ch[1] ? ch[1][0].toUpperCase() + ch[1].slice(1).toLowerCase() : ch[4] ? bare(ch[4]) : ''
          // "Fehler Nummer zwei": the noun before Nummer / Punkt is the label
          const before = /^(nummer|punkt)$/i.test(ch[1] || '') ? text.slice(0, ch.index).trim().split(/\s+/).pop() : ''
          if (before && /^\p{Lu}/u.test(bare(before))) label = bare(before)
          const hit = sw.find((w) => /\d|eins|zwei|drei|vier|fünf|erst|zweit|dritt|viert|fünft/i.test(w.text)) ?? sw[0]
          // the card leads the word "Nummer" / the ordinal by ~100 ms and holds ~0.72 s (K1)
          const lead = sw.find((w) => /^(nummer|punkt|erste\w*|zweite\w*|dritte\w*|vierte\w*|fünfte\w*|erstens|zweitens|drittens|viertens|fünftens)$/i.test(bare(w.text))) ?? hit
          const t0 = Math.min(lead.start, hit.start) - 0.1
          if (free(t0) && push({ type: 'chapterCard', start: t0, end: t0 + 0.72, n, label }, [[THUMP, t0, gainFor(THUMP.file, DELTA.hit)]])) continue
        }

        // 2. a percentage or an age -> one huge word
        const hg = text.match(HUGE)
        if (hg && cardsOk() && lastKind !== 'colorCardhuge') {
          const big = hg[2] ? `${hg[1]}%` : hg[3]
          const w = sw.find((x) => x.text.includes(hg[1] || hg[3])) ?? sw[0]
          const t0 = w.start - 0.05
          const dark = rand() < 0.5
          if (
            free(t0) &&
            push(
              {
                type: 'colorCard',
                variant: 'huge',
                dark,
                start: t0,
                end: w.end + 0.7,
                words: [[big, r3(w.start)]],
              },
              [[THUMP, t0, gainFor(THUMP.file, DELTA.hit)]],
            )
          )
            continue
        }

        // owner 2026-12-05 ("wenn er über Dropshipping, Trading und so redet ... so hinmachen wie Dropshipping und dann
        // durchstreichen, als Motion Graphic"): the business models he left behind land on a blue card and get struck
        const DEAD = /^(krypto|crypto|kryptos|trading|daytrading|forex|dropshipping|ecom|e-?commerce|amazon|fba|nfts?|sportwetten|gambling|lotto|print-on-demand)$/i
        const deadAt = sw.map((w, k) => (DEAD.test(bare(w.text)) ? k : -1)).filter((k) => k >= 0)
        if (deadAt.length && cardsOk()) {
          const r = run(sw, deadAt[0], 2.4, 6)
          const strike = r.map((w, k) => (DEAD.test(bare(w.text)) ? k : -1)).filter((k) => k >= 0)
          while (r.length > strike.at(-1) + 1 && FILLER.test(bare(r.at(-1).text))) r.pop()
          if (strike.length && free(r[0].start - 0.06)) {
            const t0 = r[0].start - 0.06
            if (push({ type: 'colorCard', variant: 'blue', start: t0, end: r.at(-1).end + 0.5, words: wordsArr(r), strike }, [[CARD_WHOOSH, t0, gainFor(CARD_WHOOSH.file, DELTA.whoosh)]])) {
              lastVariant = 'blue'
              continue
            }
          }
        }

        // 3. "kein X, kein Y" -> blue card, items struck
        const negs = [...text.matchAll(NEG)]
        if (negs.length >= 2 && cardsOk()) {
          const i0 = sw.findIndex((w) => /^(kein\w*|ohne)$/i.test(bare(w.text)))
          const r = i0 >= 0 ? run(sw, i0, 1.35, 6) : []
          // never end on a dangling "kein" / filler word
          while (r.length > 2 && (FILLER.test(bare(r.at(-1).text)) || /^(kein\w*|ohne|eigene\w*)$/i.test(bare(r.at(-1).text)))) r.pop()
          const strike = []
          // after each "kein" / "ohne": strike the first real word (skip ein / eigenes / filler)
          r.forEach((w, k) => {
            if (!/^(kein\w*|ohne)$/i.test(bare(w.text))) return
            for (let j = k + 1; j < r.length && j <= k + 3; j++) {
              const x = bare(r[j].text)
              if (/^(kein\w*|ohne)$/i.test(x)) break
              if (FILLER.test(x) || /^(ein\w*|eigene\w*|richtige\w*|große\w*)$/i.test(x)) continue
              strike.push(j)
              break
            }
          })
          // the card ends with the clause of the last struck item (", kein Startkapital," not "... ich bin")
          if (strike.length) {
            const endAt = r.findIndex((w, j) => j >= Math.max(...strike) && /[,.;:!?…]$/.test(w.text))
            if (endAt >= 0) r.length = endAt + 1
          }
          if (strike.length && free(r[0].start - 0.06)) {
            const t0 = r[0].start - 0.06
            const sounds = scenes.filter((x) => x.type === 'colorCard').length % 2 ? [] : [[CARD_WHOOSH, t0, gainFor(CARD_WHOOSH.file, DELTA.whoosh)]]
            if (
              push(
                {
                  type: 'colorCard',
                  variant: 'blue',
                  start: t0,
                  end: r.at(-1).end + 0.35,
                  words: wordsArr(r),
                  strike,
                },
                sounds,
              )
            ) {
              lastVariant = 'blue'
              continue
            }
          }
        }

        continue
      }
      if (mode === 'cards') {
        // 4. a short sentence or clause -> word-by-word card, alternating white / blue. Whisper sets
        // few full stops in Benya's speech, so clauses between commas count too; one card at most
        // every ~7 s so the speaker stays the main picture
        const clauses = []
        let cl = []
        for (const w of sw) {
          cl.push(w)
          if (/[,;:.!?…]$/.test(w.text)) {
            clauses.push(cl)
            cl = []
          }
        }
        if (cl.length) clauses.push(cl)
        let placed = false
        for (const [ci, c] of clauses.entries()) {
          if (placed || c.length < 2 || c.length > 6) continue
          if (ci === 0 && !/^\p{Lu}/u.test(bare(c[0].text))) continue // a sentence fragment
          if (!c.some((w) => bare(w.text).length >= 4 && !FILLER.test(bare(w.text)))) continue
          if (/^(und|oder|aber|weil|dass|denn)$/i.test(bare(c[0].text)) && c.length < 3) continue
          if (c.at(-1).start - c[0].start > 1.3 || c[0].start - lastCardEnd < 7 || !cardsOk()) continue
          const variant = lastVariant === 'light' ? 'blue' : 'light'
          const k = keyIndex(c)
          const t0 = c[0].start - 0.06
          const scene = { type: 'colorCard', variant, start: t0, end: c.at(-1).end + 0.35, words: wordsArr(c) }
          if (variant === 'blue' && k > 0) scene.key = k
          if (push(scene, scenes.filter((x) => x.type === 'colorCard').length % 2 ? [] : [[CARD_WHOOSH, t0, gainFor(CARD_WHOOSH.file, DELTA.whoosh)]])) {
            lastVariant = variant
            placed = true
          }
        }
        if (placed) continue

        continue
      }
      // 5. kinetic cluster around the strongest word
      if (o.clusters) {
        const k = keyIndex(ws)
        if (k < 0) continue
        const i0 = Math.max(0, k - (k >= 2 && ws[k].start - ws[k - 2].start < 0.8 ? 2 : 1))
        const r = run(ws, i0, 1.2, 5).filter((w, j) => j < 2 + (k - i0) + 1)
        const key = k - i0
        if (key >= r.length) continue
        const band = portrait ? 'center' : scenes.filter((x) => x.type === 'wordCluster').length % 2 ? 'left' : 'right'
        const t0 = r[0].start - 0.05
        push(
          {
            type: 'wordCluster',
            band,
            start: t0,
            end: r.at(-1).end + 0.45,
            words: wordsArr(r),
            key,
          },
          [],
        )
      }
    }
  }
  scenes.sort((a, b) => a.start - b.start)
  hide.sort((a, b) => a[0] - b[0])
  sfx.sort((a, b) => a.t - b.t)
  return { scenes, sfx, hide }
}

/**
 * Continuous kinetic captions like the references: the whole voice as short phrases (max 4 words,
 * broken at punctuation, pauses and 1.6 s), each phrase replaced hard by the next, the words land
 * on their own timestamps, one keyword big. Skips the windows in `skip` (full-frame cards, big
 * inserts). Returns wordCluster scenes with caption: true.
 */
export function planCaptions({ words, duration, skip = [], band = 'center', style = 'k1', clean = false, keyless = false, maxWords = 4 }) {
  // 1:1 rebuild of the K1 / K2 caption system, measured frame by frame (docs/video-style/rebuild/kcap.md).
  // Every word cuts in at its own time and eases into place until the phrase ends (the scene does the
  // motion); the planner picks per phrase: key word, lone big word, karaoke line, strobe, block-out.
  //   style 'k1' (default): motion 'slide' (line before the key slides in from the right, key and the
  //     rest rise), key word 100 ms early, every third plain line of 3+ words as karaoke, white block-out
  //     (solid 100 ms / strobing 133 ms, alternating) on about every 5th phrase
  //   style 'k2': motion 'rise' (key word on top, small line under it), words at their onset, plain lines
  //     cut in and grow centred (landscape line centre x 0.70, y 0.43), three white bars (the block-out of
  //     the outgoing line) flash for 100 ms before a big word
  // strobe words get a short high swish 50 ms before (K1); see captionSfx()
  const k2 = style === 'k2'
  const ws = (words || []).map((w) => ({ start: Number(w.start), end: Number(w.end), text: String(w.text).replace(/[„“"]/g, '') })).filter((w) => bare(w.text))
  const phrases = []
  let cur = []
  ws.forEach((w, i) => {
    const prev = cur.at(-1)
    const brk = prev && (/[.,!?;:…]$/.test(prev.text) || cur.length >= maxWords || w.start - prev.end > 0.45 || w.start - cur[0].start > 1.6)
    if (brk) {
      phrases.push(cur)
      cur = []
    }
    cur.push(w)
    if (i === ws.length - 1) phrases.push(cur)
  })
  // clean (storytelling, user 2026-11-08 "die Untertitel sind verbuggt"): a lone short word ("und", "ich")
  // never stands on its own; it joins the following phrase, or the previous one at the end
  if (clean) {
    for (let i = 0; i < phrases.length; i++) {
      const p = phrases[i]
      const lone = p.length === 1 && bare(p[0].text).length <= 4 && !/\d/.test(p[0].text)
      if (!lone) continue
      const nx = phrases[i + 1]
      const pv = phrases[i - 1]
      const toPrev = () => pv && pv.length < 5 && p[0].start - pv.at(-1).end < 0.7
      const toNext = () => nx && nx[0].start - p[0].end < 0.7 && nx.length < 5
      // "gut," / "auch." close the phrase before; "und" / "ich" open the next one
      const closing = /[.,!?;:]$/.test(p[0].text)
      if (closing ? toPrev() : toNext()) {
        if (closing) pv.push(...p)
        else phrases[i + 1] = [...p, ...nx]
        phrases.splice(i--, 1)
      } else if (closing ? toNext() : toPrev()) {
        if (closing) phrases[i + 1] = [...p, ...nx]
        else pv.push(...p)
        phrases.splice(i--, 1)
      }
    }
  }
  const hidden = (a, b) => skip.some(([x, y]) => a < y && b > x)
  // key word per phrase: a mid-sentence noun, a number or a long word (K1: one per phrase of 1-4 words)
  // clean (storytelling): every phrase gets a key word, so the look never drops to a plain line in the
  // middle of a video (user 2026-11-10: "mitten im Video hast du auf einmal die Untertitel gewechselt" =
  // "Und ich bin gerade" had only filler words and came out as a plain white line); then the longest word
  const longest = (p) => p.reduce((b, w, k) => (bare(w.text).length > bare(p[b].text).length ? k : b), 0)
  const keyOf = (p) => {
    const k = keyIndex(p)
    if (k >= 0 && (bare(p[k].text).length >= 3 || /\d/.test(p[k].text))) return k
    // keyless (landscape Just cut, references 2026-11-12): a phrase without a strong word stays a plain small
    // line; the longest word of a filler phrase ("solcher", "deswegen") is never blown up
    return clean && p.length && !keyless ? longest(p) : -1
  }
  const keys = phrases.map(keyOf)
  const out = []
  let plain = 0
  let blocks = 0
  phrases.forEach((p, i) => {
    let start = r3(Math.max(0, p[0].start - 0.04))
    const next = phrases[i + 1]?.[0]?.start
    // hard swap: the phrase ends 5 ms before the next one starts (never two phrases in one frame)
    const nextStart = next != null ? r3(Math.max(0, next - 0.04)) - 0.005 : duration
    let end = r3(Math.min(nextStart, p.at(-1).end + 0.9))
    if (end - start < 0.25) end = r3(Math.min(start + 0.25, Math.max(end, nextStart)))
    // a phrase that collides with a card or big insert: keep only the part before it
    let block = skip.find(([x, y]) => start < y && end > x)
    if (clean && block && block[0] <= start + 0.05) {
      // starts under a card: the card shows these words; keep the words said after it
      const rest = p.filter((w) => w.start >= block[1] - 0.05)
      if (!rest.length) return
      p = rest
      keys[i] = keyOf(p)
      start = r3(Math.max(block[1] + 0.02, p[0].start - 0.04))
      if (end - start < 0.3) return
      block = skip.find(([x, y]) => start < y && end > x)
    }
    if (block) {
      if (block[0] - start < 0.35) return
      end = r3(block[0] - 0.02)
    }
    if (hidden(start, Math.min(end, start + 0.1))) return
    const k = keys[i]
    const kw = k >= 0 ? bare(p[k].text) : ''
    const scene = { type: 'wordCluster', caption: true, band, start, end, words: p.map((w) => [w.text, r3(w.start)]), motion: k2 ? 'rise' : 'slide' }
    if (k >= 0) scene.key = k
    if (k2) {
      // K2: words land on their onset; the opening line sits centred in the window right of the speaker
      scene.lead = 0
      if (band === 'right') Object.assign(scene, { align: 'center', x: 0.7, y: 0.43 })
      if (k < 0) Object.assign(scene, { motion: 'cut', grow: 'center' })
    } else if (!clean && k < 0 && p.length >= 3 && plain++ % 3 === 2) scene.karaoke = true // K1 "in your 20s,"
    // K1 / K2: an emphasis strobe (on/off 33 ms twice) on a strong key word, about every 5-10 s
    const lastStrobe = out.findLast?.((x) => x.strobe)?.start ?? -10
    if (!clean && k >= 0 && kw.length >= 6 && start - lastStrobe >= 9) scene.strobe = true
    // phrase exit, only when the next phrase follows directly: K1 turns every word into a white block for
    // the last 100 ms (or strobes the blocks for 133 ms), about every 5th phrase; K2 flashes the blocks
    // ("3 white bars") for 100 ms right before a big word
    const direct = next != null && next - p.at(-1).end < 0.6 && end - start > 0.6 && !block
    if (k2 && direct && keys[i + 1] >= 0 && k < 0) scene.bars = true
    else if (!clean && !k2 && direct && out.length % 5 === 3) scene.blockOut = blocks++ % 2 ? 'strobe' : true
    if (clean) scene.clean = true

    out.push(scene)
  })
  return out
}

/** Sounds for the caption layer: a short bright swish 50 ms before every strobed key word (K1). */
export function captionSfx(captions) {
  return captions
    .filter((c) => c.strobe && Number.isInteger(c.key))
    .map((c) => ({ t: r3(Math.max(0, Math.max(c.start, c.words[c.key][1] - (c.lead ?? 0.1)) - 0.077)), file: STROBE_SWISH, gainDb: gainFor(STROBE_SWISH, DELTA.click), maxDur: 0.2 })) // K1: 5-16 kHz swish, onset -50
}
