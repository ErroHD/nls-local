// Reference edit 16.39.52 (user 2026-11-16: "1:1 exakt genau das gleiche Video"), measured in
// docs/video-style/refs-2026-11-16/16.39.52-visual.md and -sound.md:
//   - captions: clause groups of 4-8 words, a small white sans line over a big bold serif-italic line in red / blue /
//     white (green for money), each word there at once at 45 % and settling in 5 frames, the group cut out hard
//   - the camera on the person zooms three ways only: the open (116.7 -> 100 %, power2.inOut, 1.88 s), a landing
//     after every graphic (97.5 -> 100 %, 7 frames, power2.out) and one close-up re-entry (147.5 -> 98.2 -> 100 %)
//   - transitions: a warm film-burn flash into every graphic and on a few sentence changes, one invert into the
//     close-up; hard cuts out of the graphics; the end cuts to black for 8 frames
//   - graphics: a red counter pill that counts the amount linearly, a blue CTA pill
//   - sound: a riser into the first flash, ticks under every count, a ding on its landing, a click into the invert;
//     nothing on cuts, captions or the other flashes
// Everything here is pure except refZoom / refPost (ffmpeg).
import { execFile } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { promisify } from 'node:util'
import { gainFor } from './sfx-levels.mjs'
import { midEncode } from './cpu.mjs'
import { eigeneDesigns, KINDS as MG_KINDS } from './mgdesign.mjs'

const execFileP = promisify(execFile)
const r2 = (x) => Math.round(x * 100) / 100
const r3 = (x) => Math.round(x * 1000) / 1000
const clamp = (x, a, b) => Math.min(b, Math.max(a, x))

export const REF_INK = { red: '#FF262B', blue: '#5A48FF', green: '#0EFE02', white: '#FFFFFF' }
// line B colour rhythm of the reference: white about half, red and blue alternating for emphasis
const RHYTHM = ['blue', 'red', 'white', 'red', 'blue', 'white', 'white', 'red', 'white', 'blue']
const MONEY = /(\d[\d.,]*\s*(€|euro|k\b|tausend)|€|\beuro\b|\bumsatz\w*|\bumsätz\w*|\bdms?\b)/i
const END = /[,.;:!?…]$/

/**
 * Sentences from every heard word, split at the Studio's sentence ends. (Taking only the words inside each sentence's
 * range lost the first words of the video: "Warum ist am Anfang nix Untertitel", 2026-11-16.)
 */
export function refSentencesFromCards(cards) {
  // the heard words when there are enough of them: their times are what is really said (2026-11-16: captions off the sound)
  const heard = (cards.heard ?? []).filter((w) => String(w.text ?? '').trim())
  const src = heard.length >= 0.8 * (cards.words?.length ?? 0) && heard.length ? heard : cards.words ?? []
  let words = src.filter((w) => String(w.text ?? '').trim()).map((w) => ({ w: w.text, s: w.start, e: w.end })).sort((a, b) => a.s - b.s)
  // words heard before the Studio transcript starts (its keep ranges are padded, the transcript is not): captioned too
  const first = words[0]?.s ?? Infinity
  const lead = (src === heard ? [] : cards.heard ?? []).filter((h) => String(h.text ?? '').trim() && h.end <= first + 0.02 && h.start < first - 0.1).map((h) => ({ w: h.text, s: h.start, e: h.end }))
  words = joinSplitWords([...lead, ...words])
  const ends = (cards.sentences ?? []).map((x) => x.end).filter(Number.isFinite).sort((a, b) => a - b)
  const out = []
  let cur = []
  let k = 0
  for (const w of words) {
    while (k < ends.length && w.s >= ends[k] - 0.01) {
      if (cur.length) out.push(cur)
      cur = []
      k++
    }
    cur.push(w)
  }
  if (cur.length) out.push(cur)
  return out.map((ws) => ({ s: ws[0].s, e: ws.at(-1).e ?? ws.at(-1).s, text: ws.map((w) => w.w).join(' '), words: ws }))
}

/** The transcript splits numbers and compounds ("30 .000", "1 -stellig", "30 -60", "AI -Zug"): one word again, so a
 *  caption never starts with ".000 Euro" (Erik's examples 2026-12-07). */
export function joinSplitWords(words) {
  const out = []
  for (const w of words) {
    const prev = out.at(-1)
    const t = String(w.w ?? '')
    if (prev && (/^[.,]\d/.test(t) && /\d$/.test(String(prev.w)) || /^-[\p{L}\d]/u.test(t) && /[\p{L}\d]$/u.test(String(prev.w)))) {
      out[out.length - 1] = { ...prev, w: String(prev.w) + t, e: w.e ?? prev.e }
      continue
    }
    out.push(w)
  }
  return out
}

/** Clause groups: broken at punctuation, sentence ends and pauses, 3-8 words, short rests merged. */
export function refGroups(sentences) {
  const words = []
  for (const x of sentences) x.words.forEach((w, i) => words.push({ ...w, last: i === x.words.length - 1 }))
  // clauses first (punctuation, sentence ends, pauses), then a clause over eight words in even parts of 4-7
  const clauses = []
  let cur = []
  words.forEach((w, i) => {
    cur.push(w)
    const next = words[i + 1]
    const pause = next ? next.s - (w.e ?? w.s) > 0.55 : true
    if (END.test(w.w) || w.last || pause) {
      clauses.push(cur)
      cur = []
    }
  })
  if (cur.length) clauses.push(cur)
  const groups = []
  for (const c of clauses) {
    const k = Math.ceil(c.length / 7)
    const size = Math.ceil(c.length / k)
    for (let i = 0; i < c.length; i += size) groups.push(c.slice(i, i + size))
  }
  // a group of one or two words joins its neighbour when the two fit in eight words and follow each other
  for (let i = 0; i < groups.length; i++) {
    const g = groups[i]
    if (g.length > 2) continue
    const prev = groups[i - 1]
    const next = groups[i + 1]
    if (prev && prev.length + g.length <= 8 && g[0].s - (prev.at(-1).e ?? prev.at(-1).s) < 0.4) {
      prev.push(...g)
      groups.splice(i--, 1)
    } else if (next && next.length + g.length <= 8 && next[0].s - (g.at(-1).e ?? g.at(-1).s) < 0.4) {
      next.unshift(...g)
      groups.splice(i--, 1)
    }
  }
  return groups
}

const faceAt = (faces, t) => (faces?.length ? faces.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a)) : null)

/** Caption scenes in the reference look (wordCluster captions with a planned two-line layout). */
export function refCaptions(sentences, { landscape = true, faces = [], dur = Infinity, seed = 0, style = null } = {}) {
  const groups = refGroups(sentences)
  const sizeA = landscape ? 0.042 : 0.022
  const sizeB = landscape ? 0.078 : 0.046
  // line B holds what fits in about 18 letters (landscape), never more than four words
  const maxB = landscape ? 18 : 16
  return groups.map((g, gi) => {
    const n = g.length
    let nb = n <= 3 ? n : Math.min(4, Math.ceil(n * 0.45))
    while (nb > 1 && g.slice(n - nb).map((w) => w.w).join(' ').length > maxB) nb--
    const na = n - nb
    const text = g.map((w) => w.w).join(' ')
    const tone = MONEY.test(text) ? 'green' : RHYTHM[(gi + seed) % RHYTHM.length]
    const ink = tone === 'red' && style ? style.inks[0] : tone === 'blue' && style ? style.inks[1] : REF_INK[tone]
    const f = faceAt(faces, g[0].s)
    // negative space under the face, on the chest; centred on the face in landscape
    const x = landscape ? r3(clamp(f?.cx ?? 0.5, 0.32, 0.68)) : 0.5
    const bB = landscape ? r3(clamp((f?.cy ?? 0.42) + 0.3, 0.68, 0.88)) : r3(clamp((f?.cy ?? 0.42) + 0.2, 0.6, 0.74))
    const bA = r3(bB - (landscape ? 0.082 : 0.048))
    const next = groups[gi + 1]
    const lastE = g.at(-1).e ?? g.at(-1).s + 0.3
    const start = r2(Math.max(0, g[0].s - 0.05))
    // cut out hard, then 3-4 empty frames before the next group
    let end = r2(Math.min(dur - 0.05, lastE + 0.7, next ? next[0].s - 0.05 - 0.12 : Infinity))
    if (end < start + 0.3) end = r2(start + 0.3)
    const words = g.map((w, i) => [w.w, w.s, i < na ? { shadow: true } : { face: 'play', ink, ...(tone === 'white' ? { shadow: true } : { glow: true }) }])
    const lines = [
      na ? { w: g.slice(0, na).map((_, i) => i), size: sizeA, align: 'center', x, base: bA } : null,
      { w: g.slice(na).map((_, i) => na + i), size: sizeB, align: 'center', x, base: bB },
    ].filter(Boolean)
    return { type: 'wordCluster', caption: true, ref: true, start, end, key: -1, words, lines, anim: style?.capAnim ?? 'ref', motion: 'cut', full: true, lead: 0, leadAll: 0.05, weight: 560, track: -0.01, tone }
  })
}

const CTA = /^(link|bio|start|dms?|kommentar\w*|kommentier\w*)$/i
const ctaWord = (w) => {
  const b = String(w).replace(/[^\p{L}]/gu, '').toLowerCase()
  return b === 'bio' ? 'Link' : b.startsWith('dm') ? 'DM' : b.startsWith('komment') ? 'Kommentar' : b[0].toUpperCase() + b.slice(1)
}

/**
 * The money graphics become red counter pills over the speaker (the amount is counted while he says it); a CTA word
 * gets a blue pill. Returns the pills and the HyperFrames inserts that stay.
 */
export function refPills(inserts, sentences, { landscape = true, dur = Infinity, faces = [], width = 1920, height = 1080, lowLimit = 1 } = {}) {
  const geo = landscape ? { y: 0.2, w: 0.24, h: 0.1 } : { y: 0.3, w: 0.4, h: 0.064 }
  // never over the face (user 2026-11-16: the 438 € pill sat on his eyes): above the head when there is room, else low
  const yAt = (t) => {
    const f = faceAt(faces, t)
    if (!f) return geo.y
    const fh = (f.w * width) / height
    const top = f.cy - 0.75 * fh
    const bottom = f.cy + 0.75 * fh
    if (top - geo.h > 0.06) return r3(Math.max(geo.h / 2 + 0.03, Math.min(geo.y, top - geo.h / 2 - 0.03)))
    return r3(Math.min(0.92, Math.max(bottom + geo.h / 2 + 0.04, 0.84)))
  }
  // beside the head (at its height) when the low place belongs to the captions
  const placeAt = (t) => {
    const y = yAt(t)
    if (y <= lowLimit) return { y }
    const f = faceAt(faces, t)
    return { y: r3(clamp(f?.cy ?? 0.4, 0.15, 0.6)), x: (f?.cx ?? 0.5) < 0.5 ? 0.76 : 0.24 }
  }
  // while he shows the account or the screen the picture is the proof: no pill over it (user 2026-11-15)
  const SHOWN = /\b(account|konto\w*|dashboard|kontostand|seite|bildschirm|screen\w*|sieht man|siehst|seht)\b/i
  const said = (t) => sentences.find((x) => t >= x.words[0].s - 0.3 && t <= (x.words.at(-1).e ?? x.words.at(-1).s) + 0.3)
  const pills = []
  const keep = []
  for (const x of inserts) {
    const v = x.vars ?? {}
    const money = x.comp === 'umsatz' || (x.comp === 'number' && v.suffix === '€')
    // the face holds 1.77 s before the first flash (reference f53); no blue statement card (user 2026-11-15)
    if (x.comp === 'statement' || x.start < REF_RULES.firstGraphicFrom) continue
    if (!money) {
      keep.push(x)
      continue
    }
    const landAt = x.start + Number(x.land ?? v.land ?? 1)
    const start = r2(Math.max(0.1, landAt - 0.07 - 39 / 30))
    if (SHOWN.test(said(landAt)?.text ?? said(landAt)?.words?.map((w) => w.w).join(' ') ?? '')) continue
    // no face in the picture around the amount: the footage shows the screen or the phone, which is the proof itself
    // the face must be seen on every sample (2 per second) the pill stands on; one sample of a phone shot is enough to skip
    if (faces.length) {
      let seen = true
      for (let g = Math.ceil(start * 2) / 2; g <= landAt + 1.1; g += 0.5) if (!faces.some((f) => Math.abs(f.t - g) <= 0.26)) seen = false
      if (!seen) continue
    }
    pills.push({ type: 'refPill', kind: 'count', start, end: r2(Math.min(dur - 0.1, landAt + 1.1)), value: Number(v.amount ?? v.value ?? 0), suffix: '€', ...geo, ...placeAt(landAt) })
  }
  const busy = (a, b) => [...keep, ...pills].some((x) => a < x.end + 0.3 && b > x.start - 0.3)
  let last = -10
  for (const w of sentences.flatMap((x) => x.words)) {
    if (!CTA.test(String(w.w).replace(/[^\p{L}]/gu, '')) || w.s - last < 6 || w.s > dur - 1) continue
    const start = r2(Math.max(0, w.s - 0.03))
    const end = r2(Math.min(dur - 0.1, start + 2.2))
    if (busy(start, end) || pills.filter((p) => p.kind === 'label').length >= 2) continue
    pills.push({ type: 'refPill', kind: 'label', start, end, text: ctaWord(w.w), ...geo, ...placeAt(start) })
    last = w.s
  }
  return { pills: pills.sort((a, b) => a.start - b.start), keep }
}

/**
 * Where the transitions go: a film-burn flash on every graphic's entrance and on a few sentence changes (about one
 * every 9 s in all), one invert into the close-up re-entry in the last third.
 */
export function refTransitions({ sentences, inserts = [], pills = [], dur }) {
  const burns = inserts.map((x) => r3(x.start))
  const inIns = (t) => inserts.some((x) => t > x.start - 0.4 && t < x.end + 0.4)
  const cap = Math.max(burns.length, Math.ceil(dur / 9))
  const starts = sentences.slice(1).map((x, i) => ({ t: x.words[0].s, gap: x.words[0].s - (sentences[i].words.at(-1).e ?? sentences[i].words.at(-1).s) }))
  for (const s of starts) {
    if (burns.length >= cap) break
    if (s.t < 3 || s.t > dur - 3 || s.gap < 0.12 || inIns(s.t)) continue
    if (burns.some((b) => Math.abs(b - s.t) < 7)) continue
    burns.push(r3(s.t))
  }
  burns.sort((a, b) => a - b)
  // the close-up: a sentence start late in the video with 2.4 s free of graphics, pills and flashes
  const free = (t) => !inserts.some((x) => t > x.start - 0.5 && t < x.end + 0.3) && !pills.some((p) => t + 2.4 > p.start && t < p.end) && !burns.some((b) => Math.abs(b - t) < 1.5) && t + 2.4 < dur - 0.5
  const pick = (a, b) => sentences.map((x) => x.words[0].s).find((t) => t >= a * dur && t <= b * dur && free(t))
  const closeAt = pick(0.55, 0.82) ?? pick(0.35, 0.9) ?? null
  return { burns, closeAt: closeAt == null ? null : r3(closeAt) }
}

const n4 = (x) => Number(x).toFixed(4)

// ------------------------------------------------------------------ rules (always, every video)
// Benya 2026-11-16: "Animationen zu langsam bzw. langweilig", "erste 3 Sekunden muss eine Animation immer sein";
// the user: always different animations and motion graphics, more variation, faster. Checked in refedit.test.mjs.
export const REF_RULES = {
  firstGraphicFrom: 1.2, // the face is seen first ...
  firstGraphicBy: 3.0, // ... but a graphic (or pill) has started by 3 s, always
  minGraphic: 1.4,
  maxGraphic: 2.4, // graphics are short and punchy (reference G1-G4: 0.6-1.5 s); step graphics get their steps
  cameraGap: 3.0, // the speaker never stands longer than this without a zoom, pan, punch, flash or graphic
  punchEvery: 0.9, // every clause on the speaker gets a camera move (user 2026-11-16: "mehr Kamerabewegungen")
  introUntil: 15, // the intro carries 2-5x the graphics of the body (Iman Gadzhi breakdown)
  introGap: 3.5, // at most this long without a graphic in the intro ...
  bodyGap: 6, // ... and in the body
  introBlockUntil: 7, // AE breakdown: a camera event every 0.78 s in the first 7 s -> graphics back to back until here
  styleMemory: 2, // a video's style differs from the last two videos in opening, palette and caption entrance
}
const OPENS = ['out', 'snap', 'double']
const PALETTES = { ref: ['#FF262B', '#5A48FF'], gold: ['#FF262B', '#FFC531'], pink: ['#5A48FF', '#FF3DA5'] }
const CAP_ANIMS = ['ref', 'zoom', 'rise']
export const TRANSITION_KINDS = ['burn', 'leak', 'split', 'white']

const rng = (seed) => {
  let x = (seed >>> 0) || 1
  return () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296)
}

/** One style per video: opening zoom, caption palette, caption entrance, transition order; never like the last two. */
export function pickRefStyle(seed = 1, history = []) {
  const last = history.slice(-REF_RULES.styleMemory).map((k) => String(k).split('/'))
  const combos = []
  for (const o of OPENS) for (const pal of Object.keys(PALETTES)) for (const an of CAP_ANIMS) for (let r = 0; r < 4; r++) combos.push([o, pal, an, r])
  const ok = (c) => last.every((h) => h[0] !== c[0] && h[1] !== c[1] && h[2] !== c[2])
  const start = Math.abs(seed) % combos.length
  let c = combos[start]
  for (let i = 0; i < combos.length; i++) {
    const x = combos[(start + i * 7) % combos.length]
    if (ok(x)) {
      c = x
      break
    }
  }
  const [open, palette, capAnim, rot] = c
  const order = [...TRANSITION_KINDS.slice(rot), ...TRANSITION_KINDS.slice(0, rot)]
  return { key: c.join('/'), open, palette, inks: PALETTES[palette], capAnim, order }
}

/** Graphics short and fast; every graphic another camera path; two same scenes in a row get opposite tones. */
export function refPace(inserts, seed = 1) {
  const r = rng(seed ^ 0x5eed)
  const cams = [0, 1, 2, 3, 4, 5].sort(() => r() - 0.5)
  let prev = null
  return inserts.map((x, i) => {
    let y = { ...x, vars: { ...(x.vars ?? {}) } }
    if (x.comp !== 'kommentar' && x.comp !== 'sidehead') {
      const land = Number(x.land ?? x.vars?.land ?? x.vars?.keyAt ?? 0.5)
      const steps = x.comp === 'ablauf' || x.comp === 'nodes'
      const want = steps ? Math.max(1.6, land + 0.8) : clamp(land + 0.9, REF_RULES.minGraphic, REF_RULES.maxGraphic)
      const end = r2(Math.min(x.end, x.start + want))
      if (end - x.start >= 1.2) y.end = end
    }
    y.vars.cam = cams[i % cams.length]
    if (prev && prev.comp === y.comp) y.vars.tone = prev.vars.tone === 'dark' ? 'light' : 'dark'
    prev = y
    return y
  })
}

/**
 * Never the same scene twice in a row, at most two of a kind per video (user 2026-11-16: "immer unterschiedliche
 * Motion Graphics"): a repeated icon scene becomes a flip (several icons said in the clause) or a serif pair (the
 * clause in two lines, the key word starting the second one).
 */
export function refVary(inserts, sentences, { iconOf = () => null, seed = 1, look = 'ref', faces = [] } = {}) {
  const words = sentences.flatMap((x) => x.words)
  const bare = (w) => String(w).replace(/[^\p{L}\p{N}]/gu, '')
  const count = {}
  let prev = null
  const varied = inserts.map((x) => {
    let y = x
    const repeat = x.comp === 'iconword' && (prev === 'iconword' || (count.iconword ?? 0) >= 2)
    if (repeat) {
      const win = words.filter((w) => w.s >= x.start - 0.1 && w.s <= x.end)
      const icons = win.filter((w) => iconOf(w.w)).filter((w, i, a) => a.findIndex((v) => iconOf(v.w) === iconOf(w.w)) === i).slice(0, 3)
      const rel = (w) => r2(Math.max(0.05, w.s - x.start))
      if (icons.length >= 2 && prev !== 'flip') {
        y = { ...x, comp: 'flip', land: rel(icons[0]), vars: { ...x.vars, items: icons.map((w) => [bare(w.w).toLowerCase(), rel(w), iconOf(w.w)]) } }
      } else if (win.length >= 3 && prev !== 'serifpair') {
        const k = Math.max(1, win.findIndex((w) => bare(w.w).toLowerCase() === String(x.vars?.key ?? '').toLowerCase()))
        const a = win.slice(Math.max(0, k - 4), k)
        const b = win.slice(k, k + 4)
        if (a.length && b.length) y = { ...x, comp: 'serifpair', land: rel(b[0]), vars: { ...x.vars, a: a.map((w) => [w.w, rel(w)]), b: b.map((w) => [w.w, rel(w)]) } }
      }
    }
    count[y.comp] = (count[y.comp] ?? 0) + 1
    prev = y.comp
    return y
  })
  return refSplits(varied, sentences, seed, iconOf, look, faces)
}

const SPLIT_FROM = new Set(['iconword', 'serifpair', 'flip', 'statement'])
const SPLIT_TAGS = ['Fokus', 'Fakt', 'Wichtig', 'Schritt', 'Merke']
/**
 * Graphic families take turns (user 2026-11-16: "sehen immer noch gleich aus, mach was komplett anderes"): every other
 * word scene becomes a split screen (the speaker stays in a window, an editorial column beside him), never two splits
 * in a row; the window side alternates and the tone turns black / red / cream.
 */
export function refSplits(inserts, sentences, seed = 1, iconOfFn = () => null, look = 'ref', faces = []) {
  const words = sentences.flatMap((x) => x.words)
  const bare = (w) => String(w).replace(/[^\p{L}\p{N}]/gu, '')
  let k = 0
  let n = 0
  let ns = 0
  return inserts.map((x, i) => {
    if (!SPLIT_FROM.has(x.comp)) return x
    const fam = k++ % 3
    if (fam === 2 || inserts[i - 1]?.comp === 'splitword' || inserts[i - 1]?.comp === 'uicard') return x
    const win = words.filter((w) => w.s >= x.start - 0.1 && w.s <= x.end)
    let kw = x.vars?.key ? win.find((w) => bare(w.w).toLowerCase() === String(x.vars.key).toLowerCase()) : null
    kw = kw ?? [...win].sort((a, b) => bare(b.w).length - bare(a.w).length)[0]
    if (!kw) return x
    const j = win.indexOf(kw)
    const lead = win.slice(Math.max(0, j - 3), j).map((w) => bare(w.w)).join(' ').toLowerCase()
    n++
    const tone = ['black', 'red', 'cream'][(seed + ns) % 3]
    const side = (seed + ns) % 2 ? 'right' : 'left'
    const keyAt = r2(Math.max(0.15, kw.s - x.start))
    const seen = faceAll(faces, x.start, x.end + (look === 'joseph' ? 1 : 0))
    if (fam === 1) return !iconOfFn(kw.w) || !seen ? x : { ...x, comp: 'uicard', land: keyAt, vars: { ...x.vars, mode: 'word', key: bare(kw.w), icon: iconOfFn(kw.w), keyAt, title: lead || SPLIT_TAGS[(seed + n) % SPLIT_TAGS.length], n: String(n).padStart(2, '0') } }
    ns++
    // his look has no window split: without his face in the picture the scene stays full-screen
    if (look === 'joseph' && !seen) return x
    if (look === 'joseph' && seen) {
      // side layout: the clause as a headline (accent = its payoff word), icon tiles for the words that have one
      const g = words.filter((w) => w.s >= x.start - 0.15 && w.s <= x.start + 3.2).slice(0, 7)
      const acc = josephAccent(g)
      const icons = g.filter((w) => iconOfFn(w.w)).slice(0, 2)
      const end = r2(Math.min(x.start + 3.4, Math.max(x.end, (g.at(-1)?.e ?? x.end) + 0.3)))
      return { ...x, comp: 'sidehead', end, land: keyAt, vars: { ...x.vars, words: g.map((w, i) => [w.w, r2(Math.max(0.05, w.s - x.start)), i === acc ? 1 : 0]), tiles: icons.map((w) => [bare(w.w), r2(Math.max(0.3, w.s - x.start + 0.1)), iconOfFn(w.w)]), side: 'left' } }
    }
    return { ...x, comp: 'splitword', land: keyAt, vars: { ...x.vars, key: bare(kw.w), lead, keyAt, tone, side, n: String(n).padStart(2, '0'), label: SPLIT_TAGS[(seed + n) % SPLIT_TAGS.length] } }
  })
}

/**
 * More graphics (user 2026-11-16: "mehr Motion Graphics"): wherever the intro has gone REF_RULES.introGap (body:
 * bodyGap) without a graphic, the next strong word gets an on-screen UI card over the speaker. Never over shown proof
 * or the close-up.
 */
export function refFill({ sentences, inserts = [], pills = [], dur, closeAt = null, shown = [], iconOf = () => null, seed = 1, faces = [] }) {
  const bare = (w) => String(w).replace(/[^\p{L}\p{N}]/gu, '')
  const words = sentences.flatMap((x) => x.words)
  const out = []
  const all = () => [...inserts, ...pills, ...out]
  const occupied = (a, b) => all().some((x) => a < x.end + 0.4 && b > x.start - 0.4) || shown.some(([s0, s1]) => a < s1 + 0.2 && b > s0 - 0.2) || (closeAt != null && a < closeAt + 2.3 && b > closeAt - 0.4)
  let n = 0
  words.forEach((w, i) => {
    if (w.s < REF_RULES.firstGraphicFrom || w.s > dur - 2.6) return
    // only words that have a picture (user 2026-11-16: "nicht irgendwelche Sachen")
    const strong = iconOf(w.w)
    if (!strong) return
    const gapMax = w.s < REF_RULES.introUntil ? REF_RULES.introGap : REF_RULES.bodyGap
    const lastEnd = Math.max(0, ...all().filter((x) => x.start <= w.s).map((x) => x.end))
    if (w.s - lastEnd < gapMax) return
    const start = r2(Math.max(0.2, w.s - 0.25))
    const end = r2(Math.min(dur - 0.6, start + 2.0))
    if (end - start < 1.4 || occupied(start, end) || !faceAll(faces, start, end)) return
    const lead = words.slice(Math.max(0, i - 3), i).map((y) => bare(y.w)).join(' ').toLowerCase()
    n++
    out.push({ type: 'hfInsert', comp: 'uicard', start, end, land: 0.25, vars: { mode: 'word', key: bare(w.w), icon: iconOf(w.w) || 'target', keyAt: 0.25, title: lead || 'Fokus', n: String(n + seed % 3).padStart(2, '0') } })
  })
  return out
}

/** His face is seen on every sample (2 per second) of [a, b]; no face = the picture is the screen / phone / proof. */
export function faceAll(faces, a, b) {
  if (!faces?.length) return true
  for (let g = Math.ceil(a * 2) / 2; g <= b; g += 0.5) if (!faces.some((f) => Math.abs(f.t - g) <= 0.26)) return false
  return true
}

// counting words: "erstens", "Schritt 2", "Nummer drei", "der dritte", "Punkt eins", "Tipp 1", "Fehler zwei"
const ORD = { erstens: 1, zweitens: 2, drittens: 3, viertens: 4, fünftens: 5, erste: 1, ersten: 1, erster: 1, erstes: 1, zweite: 2, zweiten: 2, zweiter: 2, dritte: 3, dritten: 3, dritter: 3, vierte: 4, vierten: 4, fünfte: 5 }
const NUM = { eins: 1, zwei: 2, drei: 3, vier: 4, fünf: 5, '1': 1, '2': 2, '3': 3, '4': 4, '5': 5 }
const COUNTER = /^(schritt|punkt|nummer|tipp|fehler|lektion|regel|teil|kapitel|stufe|phase)$/i
const FILL_W = /^(ist|du|ich|das|die|der|den|und|mal|also|halt|jetzt|einfach|musst|solltest|wir|es|ein|eine|einen|so|dann|hier|man|auch)$/i
/**
 * Chapters (Joseph / Iman rule: every chapter mention reuses the same chapter animation): every time he counts, the
 * "01 02 03" chapter scene comes with that number active; only when at least two numbers are said.
 */
export function refChapters(sentences, { dur = Infinity } = {}) {
  const words = sentences.flatMap((x) => x.words)
  const low = (w) => String(w).replace(/[^\p{L}\p{N}]/gu, '').toLowerCase()
  const hits = []
  words.forEach((w, i) => {
    let idx = ORD[low(w.w)] ?? null
    let after = i + 1
    if (idx == null && COUNTER.test(low(w.w)) && NUM[low(words[i + 1]?.w ?? '')]) {
      idx = NUM[low(words[i + 1].w)]
      after = i + 2
    }
    // "der erste" only when it starts something ("der erste Schritt", "das erste, was"), not "zum ersten Mal"
    if (idx != null && ORD[low(w.w)] && !/ens$/.test(low(w.w)) && /^mal$/.test(low(words[i + 1]?.w ?? ''))) idx = null
    if (idx == null || hits.some((h) => h.idx === idx)) return
    const tail = words.slice(after, after + 6)
    const stop = tail.findIndex((x) => /[.!?,;:]$/.test(String(x.w)))
    const lab = (stop >= 0 ? tail.slice(0, stop + 1) : tail).map((x) => String(x.w).replace(/[^\p{L}\p{N}-]/gu, '')).filter((x) => x && !FILL_W.test(x)).slice(0, 2).join(' ')
    hits.push({ idx, t: w.s, label: lab || `Schritt ${idx}` })
  })
  if (new Set(hits.map((h) => h.idx)).size < 2) return []
  const max = Math.min(4, Math.max(...hits.map((h) => h.idx)))
  const items = Array.from({ length: max }, (_, k) => [hits.find((h) => h.idx === k + 1)?.label ?? `Schritt ${k + 1}`])
  return hits.filter((h) => h.idx <= max && h.t < dur - 2).map((h) => {
    const start = r2(Math.max(0.2, h.t - 0.25))
    return { type: 'hfInsert', comp: 'chapters', start, end: r2(start + 1.8), land: 0.3, vars: { items, active: h.idx - 1, activeAt: 0.3 } }
  })
}

/**
 * The intro block (reference 16.39.52: face, then "direkt ins Edit": four graphics back to back until 7 s): after the
 * first graphic, more graphics follow without A-roll between them until REF_RULES.introBlockUntil.
 */
export function refIntroBlock(sentences, inserts = [], { dur = Infinity, iconOf = () => null } = {}) {
  const bare = (w) => String(w).replace(/[^\p{L}\p{N}]/gu, '')
  const words = sentences.flatMap((x) => x.words)
  const first = [...inserts].sort((a, b) => a.start - b.start).find((x) => x.start <= REF_RULES.firstGraphicBy)
  if (!first) return []
  const out = []
  let last = first
  while (last.end < REF_RULES.introBlockUntil - 0.8 && out.length < 3) {
    const start = last.end
    const end = r2(Math.min(start + 1.8, dur - 1))
    if (end - start < 1.2 || inserts.some((x) => x !== first && start < x.end && end > x.start)) break
    const win = words.filter((w) => w.s >= start - 0.1 && w.s <= end)
    const used = new Set([...inserts, ...out].map((y) => String(y.vars?.key ?? '').toLowerCase()))
    const fresh = win.filter((w) => !used.has(bare(w.w).toLowerCase()))
    const kw = fresh.find((w) => iconOf(w.w)) ?? fresh.filter((w, k) => k > 0 && /^\p{Lu}/u.test(bare(w.w)) && bare(w.w).length >= 5).sort((a, b) => bare(b.w).length - bare(a.w).length)[0]
    if (!kw) break
    const i = words.indexOf(kw)
    const x = { type: 'hfInsert', comp: 'iconword', start: r2(start), end, land: r2(Math.max(0.25, kw.s - start)), vars: { icon: iconOf(kw.w) || 'target', key: bare(kw.w), lead: words.slice(Math.max(0, i - 3), i).map((w) => bare(w.w)).join(' ').toLowerCase(), keyAt: r2(Math.max(0.25, kw.s - start)), tone: out.length % 2 ? 'light' : 'dark' } }
    out.push(x)
    last = x
  }
  return out
}

/** A graphic within the first three seconds, always: the first strong word after 1.2 s as an icon scene. */
export function refOpener(sentences, inserts = [], pills = [], { dur = Infinity, iconOf = () => null } = {}) {
  const early = (x) => x.start <= REF_RULES.firstGraphicBy && x.start >= REF_RULES.firstGraphicFrom - 0.05
  if (inserts.some(early) || pills.some(early)) return null
  const bare = (w) => String(w).replace(/[^\p{L}\p{N}]/gu, '')
  const ws = sentences.flatMap((x) => x.words).filter((w) => w.s >= REF_RULES.firstGraphicFrom + 0.2 && w.s <= REF_RULES.firstGraphicBy + 0.5)
  const kw = ws.find((w) => iconOf(w.w)) ?? ws.filter((w, k) => k > 0 && /^\p{Lu}/u.test(bare(w.w)) && bare(w.w).length >= 5).sort((x, y) => bare(y.w).length - bare(x.w).length)[0] ?? [...ws].sort((x, y) => bare(y.w).length - bare(x.w).length)[0]
  const start = r2(clamp((kw?.s ?? 1.6) - 0.4, REF_RULES.firstGraphicFrom, REF_RULES.firstGraphicBy - 0.2))
  const next = [...inserts, ...pills].map((x) => x.start).filter((t) => t > start).sort((a, b) => a - b)[0] ?? dur
  const end = r2(Math.min(start + 1.8, next - 0.3, dur - 1))
  if (end - start < 1.2) return null
  const all = sentences.flatMap((x) => x.words)
  const i = kw ? all.indexOf(kw) : -1
  const key = kw ? bare(kw.w) : 'Achtung'
  return { type: 'hfInsert', comp: 'iconword', start, end, land: r2((kw?.s ?? start + 0.4) - start), vars: { icon: (kw && iconOf(kw.w)) || 'target', key, lead: i > 0 ? all.slice(Math.max(0, i - 3), i).map((w) => bare(w.w)).join(' ').toLowerCase() : '', keyAt: r2(Math.max(0.25, (kw?.s ?? start + 0.4) - start)), tone: 'light' } }
}

/** Transition kinds along the video: the style's order, never the same kind twice in a row. */
export function refTransitionKinds(times, style) {
  const order = style?.order ?? TRANSITION_KINDS
  return times.map((t, i) => ({ t, kind: order[i % order.length] }))
}

/**
 * Zoom punches on the speaker between the graphics (user: "zu langsam", "Variation"): wherever the A-roll has gone
 * REF_RULES.punchEvery without a camera event, the next clause starts with a punch-in (108 % in 3 frames), a slow
 * push (106 % over the clause) or a pull (108 % -> 100 % in 0.5 s), in turn; each one cuts back to 100 % hard.
 */
export function refPunches({ sentences, inserts = [], trans = [], closeAt = null, dur, seed = 1, open = 1.9 }) {
  const starts = refGroups(sentences).map((g) => g[0].s).filter((t) => t >= 2.2 && t < dur - 1.2)
  const busy = (a, b) => inserts.some((x) => a < x.end + 0.25 && b > x.start - 0.25) || (closeAt != null && a < closeAt + 2.2 && b > closeAt - 0.3)
  const events = [open, ...trans.map((x) => x.t), ...inserts.flatMap((x) => [x.start, x.end]), ...(closeAt != null ? [closeAt, closeAt + 2.1] : [])]
  const KINDS = ['punch', 'panL', 'push', 'pull', 'panR']
  const out = []
  let n = seed % 5
  starts.forEach((c, i) => {
    if (busy(c, c + 0.8)) return
    const lastEv = Math.max(0, ...events.filter((t) => t <= c + 1e-6))
    if (c - lastEv < REF_RULES.punchEvery) return
    const nextBusy = Math.min(...inserts.map((x) => x.start - 0.3).filter((t) => t > c), closeAt != null && closeAt > c ? closeAt - 0.3 : Infinity, dur - 0.5)
    const end = r2(Math.min(starts[i + 1] ? starts[i + 1] - 0.02 : Infinity, c + 1.9, nextBusy))
    if (end - c < 0.6) return
    const kind = KINDS[n++ % KINDS.length]
    out.push({ a: r3(c), b: end, kind, amp: kind === 'push' ? 0.06 : kind.startsWith('pan') ? 0.07 : 0.08 })
    events.push(c, end)
  })
  return out
}

/**
 * The track as touching, non-overlapping segments in time order: a gap would make the summed zoom 0 (an endless crop)
 * and an overlap would add two zooms up (a 2x crop for a frame). A gap holds the value before it, an overlap is cut at
 * the later segment's start.
 */
export function seamlessTrack(track = []) {
  const segs = [...track].filter((g) => g && g.b > g.a).sort((x, y) => x.a - y.a)
  const out = []
  for (const g of segs) {
    const prev = out.at(-1)
    if (prev && g.a < prev.b) prev.b = g.a
    if (prev && prev.b <= prev.a) out.pop()
    const last = out.at(-1)
    if (last && g.a > last.b) out.push({ a: last.b, b: g.a, z0: last.z1, z1: last.z1, ax0: last.ax1, ax1: last.ax1, ay0: last.ay1, ay1: last.ay1, ease: 'sine.inOut' })
    out.push({ ...g })
  }
  if (out.length && out[0].a > 0) out.unshift({ a: 0, b: out[0].a, z0: out[0].z0, z1: out[0].z0, ax0: out[0].ax0, ax1: out[0].ax0, ay0: out[0].ay0, ay1: out[0].ay0, ease: 'sine.inOut' })
  return out
}

/** ffmpeg expression: a <= t < b (exactly one of two touching windows holds at their shared edge). */
export const halfOpen = (t, a, b) => `gte(${t},${n4(a)})*lt(${t},${n4(b)})`

/** perspective corner expressions for the zooms on the person (source coordinates, sub-pixel). */
export function refZoomExpr({ fps, landings = [], closeAt = null, base = 1.03, open = 'out', punches = [], frames = [], track: track0 = [] }) {
  const track = seamlessTrack(track0)
  const T = `st(0,(in-1)/${fps})`
  const t = 'ld(0)'
  const io2 = (u) => `if(lt(${u},0.5),2*${u}*${u},1-2*(1-${u})*(1-${u}))`
  const sine = (u) => `(0.5-0.5*cos(PI*${u}))`
  // open: 'out' = reference (116.7 % -> 100 % over 56.5 frames, power2.inOut); 'snap' = 122 % -> 100 % in 0.6 s
  // (expo-like out); 'double' = 120 % -> 106 % in 0.35 s, a beat, then -> 100 % in 0.3 s
  let O
  // 'blur': the blur-in only, no scale (rule 29, Benya 2026-11-25 "er zoomt zu krass")
  if (open === 'blur' || open === 'none') O = '1'
  else if (open === 'blurin') O = `(1+0.06*(1-clip(${t}/0.1,0,1)))`
  else if (open === 'snap') O = `(1+0.22*pow(1-clip(${t}/0.6,0,1),4))`
  else if (open === 'double') O = `if(lt(${t},0.35),1.06+0.14*pow(1-${t}/0.35,3),if(lt(${t},0.9),1.06,if(lt(${t},1.2),1+0.06*pow(1-(${t}-0.9)/0.3,3),1)))`
  else O = `(1+0.167*(1-${io2(`clip(${t}/1.883,0,1)`)}))`
  // landing after a graphic: 97.5 % -> 100 % in 7 frames (power2.out), or every other one a punch landing 104.5 % -> 100 %
  const L = landings.map((l, i) => {
    const at = typeof l === 'number' ? l : l.t
    const amp = (typeof l === 'number' ? i % 2 : l.kind === 'out') ? 0.045 : -0.025
    const d = 9 / fps // AE breakdown: 97.4 % -> 100 % in 9 frames (power2.out)
    const u = `((${t}-${n4(at)})/${n4(d)})`
    return `if(between(${t},${n4(at)},${n4(at + d)}),1${amp < 0 ? '-' : '+'}${Math.abs(amp)}*(1-${u})*(1-${u}),1)`
  })
  const P = punches.map((p) => {
    const u = `((${t}-${n4(p.a)})`
    if (p.kind === 'panL' || p.kind === 'panR') return `if(between(${t},${n4(p.a)},${n4(p.b)}),${n4(1 + p.amp)},1)`
    if (p.kind === 'push') return `if(between(${t},${n4(p.a)},${n4(p.b)}),1+${n4(p.amp)}*${u}/${n4(p.b - p.a)}),1)`
    if (p.kind === 'pull') return `if(between(${t},${n4(p.a)},${n4(Math.min(p.b, p.a + 0.5))}),1+${n4(p.amp)}*pow(1-${u}/0.5),2),1)`
    return `if(between(${t},${n4(p.a)},${n4(p.b)}),1+${n4(p.amp)}*(1-pow(1-clip(${u}/${n4(3 / fps)}),0,1),2)),1)`
  })
  let C = '1'
  if (closeAt != null) {
    const a = closeAt, d1 = 46 / fps, d2 = 17 / fps // AE breakdown S6
    const u1 = `((${t}-${n4(a)})/${n4(d1)})`
    const u2 = `((${t}-${n4(a + d1)})/${n4(d2)})`
    C = `if(between(${t},${n4(a)},${n4(a + d1)}),1.486-0.511*sin(PI/2*${u1}),if(between(${t},${n4(a + d1)},${n4(a + d1 + d2)}),0.975+0.025*sqrt(1-pow(1-${u2},2)),1))`
  }
  // reframing (Joseph): a framing per window, +push over the window
  const F = frames.map((f) => `if(${halfOpen(t, f.a, f.b)},${n4(f.z)}*(1+${n4(f.ramp ?? 0)}*(1-pow(2,-10*clip((${t}-${n4(f.a)})/0.6,0,1))))*(1+${n4(f.push ?? 0)}*(${t}-${n4(f.a)})/${n4(Math.max(0.01, f.b - f.a))}),1)`)
  const FX = frames.map((f) => `if(${halfOpen(t, f.a, f.b)},${n4(f.ax - 0.5)},0)`)
  const FY = frames.map((f) => `if(${halfOpen(t, f.a, f.b)},${n4(f.ay - 0.5)},0)`)
  // the smooth track: one segment active at any time; value = v0 + (v1 - v0) * ease(u). Each segment is half open,
  // [a, b): between(t, a, b - 0.00001) printed with 4 decimals was between(t, a, b), so on a frame that falls exactly on
  // a segment edge (2.00 s, 63.80 s ...) two segments were active, their zooms added up (about 2.2x) and one frame showed
  // a huge crop of the picture: the single-frame flashes of the cloud Just Cut (2026-11-28)
  const seg = (k) => track.map((g) => { const u = `clip((${t}-${n4(g.a)})/${n4(g.b - g.a)},0,1)`; return `if(${halfOpen(t, g.a, g.b)},${n4(g[k + '0'])}+${n4(g[k + '1'] - g[k + '0'])}*${(EASES[g.ease] ?? EASES['sine.inOut'])(u)},0)` }).join('+')
  if (track.length) {
    F.push(`(${seg('z')})`)
    FX.push(`(${seg('ax')})-0.5`)
    FY.push(`(${seg('ay')})-0.5`)
  }
  const prod = [...L, ...P, ...F]
  // pan offset of the anchor: -0.3 -> +0.3 of the frame (panR) or the other way, power3.out over the clause
  const PAN = punches.filter((p) => p.kind === 'panL' || p.kind === 'panR').map((p) => {
    const u = `clip((${t}-${n4(p.a)})/${n4(p.b - p.a)},0,1)`
    return `if(between(${t},${n4(p.a)},${n4(p.b)}),${p.kind === 'panR' ? 1 : -1}*(0.6*(1-pow(1-${u},3))-0.3),0)`
  })
  // st(4) close factor, st(5) its weight (the anchor moves from the centre to above-right of the face), st(1) zoom
  const pre = `${T};st(4,${C});st(5,clip((ld(4)-1)/0.486,0,1));st(1,${n4(base)}*${O}*${prod.length ? prod.join('*') : '1'}*ld(4));st(2,0.5+0.05*ld(5)+${PAN.length ? PAN.join('+') : '0'}+${FX.length ? FX.join('+') : '0'});st(3,0.5-0.09*ld(5)${frames.length || track.length ? '' : `-0.04*clip((ld(1)/${n4(base)}-1)/0.1,0,1)*(1-ld(5))`}+${FY.length ? FY.join('+') : '0'});`
  const left = 'ld(2)*W*(1-1/ld(1))'
  const top = 'ld(3)*H*(1-1/ld(1))'
  return { x0: pre + left, y0: pre + top, x1: `${pre}${left}+W/ld(1)`, y1: pre + top, x2: pre + left, y2: `${pre}${top}+H/ld(1)`, x3: `${pre}${left}+W/ld(1)`, y3: `${pre}${top}+H/ld(1)` }
}

/** The zoom pass on the speaker footage (before captions and graphics are laid on). */
/** The zoom pass as one filter (a pass of its own in refZoom, or the base of the one-pass finish, lib/onepass.mjs). */
export function refZoomFilter({ fps = 30, landings = [], closeAt = null, open = 'out', punches = [], frames = [], track = [] }) {
  const c = refZoomExpr({ fps, landings, closeAt, open, punches, frames, track })
  return `perspective=${Object.entries(c).map(([k, v]) => `${k}='${v}'`).join(':')}:interpolation=cubic:eval=frame`
}

export async function refZoom({ video, out, fps = 30, landings, closeAt, open = 'out', punches = [], frames = [], track = [] }) {
  const vf = refZoomFilter({ fps, landings, closeAt, open, punches, frames, track })
  const vfFile = out.replace(/\.mp4$/, '-vf.txt')
  writeFileSync(vfFile, vf)
  await execFileP('ffmpeg', ['-v', 'error', '-y', '-i', video, '-/vf', vfFile, ...midEncode('fast', 14), '-pix_fmt', 'yuv420p', '-c:a', 'copy', out], { maxBuffer: 64 * 1024 * 1024 })
  return out
}

// transition frames around the cut: [offset of the first frame, frames of boxes [hex, alpha, x, w]]
// burn = reference T1 (f53-60); split = reference T4 (f345-360, shortened); leak = warm leak from the right; white
const TRANS = {
  burn: [-5, [[['8A1F12', 0.5, 0, 0.6], ['8A1F12', 0.18, 0, 1]], [['CA6302', 0.62, 0, 1]], [['FCF3B7', 0.92, 0, 1]], [['FCF3B7', 0.95, 0, 1]], [['FCF3B7', 0.93, 0, 1]], [['CA6302', 0.55, 0, 1]], [['A4382A', 0.3, 0, 1]]]],
  leak: [-3, [[['FF9A3C', 0.5, 0.45, 0.55], ['FF9A3C', 0.15, 0, 1]], [['FFD9A0', 0.82, 0, 1]], [['FFF1D6', 0.92, 0, 1]], [['F08A4B', 0.5, 0, 1]], [['C8452E', 0.25, 0, 1]]]],
  split: [-4, [[['FCEEC3', 0.75, 0, 1]], [['E0307A', 0.8, 0, 0.5], ['F7BB48', 0.8, 0.5, 0.5]], [['B7D3F4', 0.75, 0, 1]], [['9DFEF7', 0.6, 0, 1]], [['FDFDF8', 0.95, 0, 1]], [['BB5C2C', 0.4, 0, 1]], [['672126', 0.2, 0, 1]]]],
  white: [-2, [[['FFFFFF', 0.5, 0, 1]], [['FFFFFF', 0.95, 0, 1]], [['FFFFFF', 0.7, 0, 1]], [['FFFFFF', 0.35, 0, 1]]]],
}

/** The finishing filter: the transitions, the invert into the close-up, 8 black frames at the end. */
export function refPostFilter({ fps = 30, burns = [], trans = null, closeAt = null, blurs = [], blurIn = false }) {
  const f = 1 / fps
  const at = (n) => `between(t,${n4((n - 0.5) * f)},${n4((n + 0.5) * f)})`
  const parts = []
  for (const tr of trans ?? burns.map((t) => ({ t, kind: 'burn' }))) {
    const c = Math.round(tr.t * fps)
    const [off, frames] = TRANS[tr.kind] ?? TRANS.burn
    frames.forEach((boxes, k) => {
      const n = c + off + k
      if (n < 0) return
      for (const [hex, a, x, w] of boxes) parts.push(`drawbox=x=${x ? `iw*${x}` : 0}:y=0:w=${w === 1 ? 'iw' : `iw*${w}`}:h=ih:color=0x${hex}@${a}:t=fill:enable='${at(n)}'`)
    })
  }
  if (closeAt != null) {
    // T2: negative, negative + light beam, beam, the incoming close-up negative, clean
    const c = Math.round(closeAt * fps)
    parts.push(`negate=enable='${[c - 3, c - 2, c].map(at).join('+')}'`)
    parts.push(`drawbox=x=iw*0.47:y=0:w=iw*0.06:h=ih:color=0xFFFFFF@0.85:t=fill:enable='${at(c - 2)}+${at(c - 1)}'`)
    parts.push(`drawbox=x=0:y=0:w=iw:h=ih:color=0xE8F6F2@0.35:t=fill:enable='${at(c - 1)}'`)
  }
  // blur cuts (Joseph): out over 4 frames to sigma 10 (~20 px), hard cut, in over 8 frames from 10 (power3.out)
  const SIG = { '-4': 2.5, '-3': 5, '-2': 7.5, '-1': 10, '0': 10, '1': 7, '2': 5, '3': 3.4, '4': 2.2, '5': 1.4, '6': 0.8, '7': 0.4 }
  for (const b of blurs) {
    const c = Math.round(b.t * fps)
    for (const [k, sg] of Object.entries(SIG)) if (c + Number(k) >= 0) parts.push(`gblur=sigma=${sg}:enable='${at(c + Number(k))}'`)
  }
  if (blurIn) [12, 6, 2].forEach((sg, n) => parts.push(`gblur=sigma=${sg}:enable='${at(n)}'`))
  // no black frames at the end any more (owner 2026-11-24: "manchmal wird es schwarz"; the QA gate finds black); null
  // keeps the chain valid
  return parts.length ? parts.join(',') : 'null'
}

export async function refPost({ video, out, fps = 30, burns, trans, closeAt, blurs = [], blurIn = false }) {
  const vf = refPostFilter({ fps, burns, trans, closeAt, blurs, blurIn })
  const vfFile = out.replace(/\.mp4$/, '-vf.txt')
  writeFileSync(vfFile, vf)
  await execFileP('ffmpeg', ['-v', 'error', '-y', '-i', video, '-/vf', vfFile, ...midEncode('medium', 16), '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', out], { maxBuffer: 64 * 1024 * 1024 })
  return out
}

/** The four sounds of the reference, at its measured levels under the voice. */
export function refSfx({ dir, burns = [], pills = [], closeAt = null }) {
  const out = []
  const RISER = `${dir}/Metallic Riser.WAV`
  const TICK = `${dir}/digital_counting.mp3`
  const DING = `${dir}/ding_g5.wav`
  const CLICK = `${dir}/swish_click.wav`
  // the riser ends ~70 ms after the first flash's white-out (1.65 s long, ~14 dB under the voice)
  if (burns.length) out.push({ t: r3(Math.max(0, burns[0] - 0.07 - 1.58)), file: RISER, gainDb: gainFor(RISER, 14), maxDur: 1.7 })
  for (const p of pills.filter((x) => x.kind === 'count')) {
    const t0 = p.start + 0.07
    out.push({ t: r3(t0), file: TICK, gainDb: gainFor(TICK, 22), maxDur: r2(39 / 30) })
    out.push({ t: r3(t0 + 39 / 30), file: DING, gainDb: gainFor(DING, 3), maxDur: 0.5 })
  }
  if (closeAt != null) out.push({ t: r3(Math.max(0, closeAt - 0.12)), file: CLICK, gainDb: gainFor(CLICK, 12), maxDur: 0.25 })
  return out.sort((a, b) => a.t - b.t)
}

// ================================================================== Joseph look (docs/video-style/joseph/SPEC.md)
// Look A (his landscape talking head): one caption line low in the frame, the payoff word in Playfair Italic sky blue;
// jump-cut reframing on every clause; blur cuts; side layouts; white icon tiles over the blurred speaker; three sound
// families. The user 2026-11-16: "Das will ich genauso haben."
export const JOSEPH = { accent: '#35B5FD', capSize: 0.034, accentScale: 1.18, base: 0.86, maxChars: 50, presets: [{ s: 1, p: 0.5 }, { s: 1.1, p: 0.45 }, { s: 1.15, p: 0.55 }, { s: 1.2, p: 0.5 }, { s: 1.1, p: 0.4 }, { s: 1.1, p: 0.6 }], side: { s: 1.32, p: 0.68 }, emphasis: { s: 1.9, p: 0.5, q: 0.42 }, emphasisEvery: 30 }
const JO_FILL = /^(ist|du|ich|das|die|der|den|dem|und|mal|also|halt|jetzt|einfach|wir|es|ein|eine|einen|so|dann|hier|man|auch|nicht|mit|von|zu|auf|für|in|im|am|an|bei|aus|oder|aber|wenn|weil|dass|was|wie|noch|schon|sehr|ganz|nur|immer|wirklich)$/i

/** The payoff word of a caption group: from the end, the first word that carries content. */
export function josephAccent(g) {
  const bare = (w) => String(w).replace(/[^\p{L}\p{N}]/gu, '')
  for (let k = g.length - 1; k >= Math.max(0, g.length - 3); k--) if (bare(g[k].w).length >= 4 && !JO_FILL.test(bare(g[k].w))) return k
  return g.length - 1
}

/**
 * The payoff word's look, one per video (owner 2026-11-29: every customer's feed must not look the same): the face of
 * the accent word, its glow, weight, case and size. The layout, sizes of the line and the reveal stay Joseph's.
 * `serif` is the approved one (2026-11-17).
 */
export const JC_CAP_STYLES = {
  serif: { face: 'play', glow: true, weight: 500, scale: 1 },
  serifflat: { face: 'serif', glow: false, weight: 400, scale: 1.04 },
  italicbold: { face: 'montI', glow: false, weight: 800, scale: 0.98 },
  condensed: { face: 'anton', glow: false, weight: 400, scale: 1.1, upper: true },
  boldglow: { face: 'mont', glow: true, weight: 800, scale: 0.96 },
}

/**
 * Luxury captions for Just Cut (Erik 2026-12-07: "wirklich cleane Untertitel ... luxuriös ... seriös ... sehr viele
 * unterschiedliche"): calm sentence-case lines in a light weight, the key word set apart by an elegant face (Playfair
 * italic, Instrument italic, Imbue Didone, spaced capitals or only a lighter colour), never a glow, box or edge.
 * Generated from the axes below (ids lux-<base>-<track>-<accent>-<ink>-<scale>); each video takes one the last ones
 * did not show. JC_CAP_LUX=off brings back the five old looks above.
 */
export const LUX_AXES = {
  base: ['inter4', 'inter5', 'mont5', 'onest5', 'imbue5', 'serif4'],
  track: ['t', 'w'], // tight -0.01 em / wide +0.025 em
  accent: ['play', 'serif', 'imbue', 'caps', 'plain'],
  ink: ['champ', 'gold', 'match', 'white'],
  scale: ['s', 'l'],
}
const LUX_BASE = { inter4: ['inter', 400], inter5: ['inter', 500], mont5: ['mont', 500], onest5: ['onest', 500], imbue5: ['imbue', 450], serif4: ['serifUp', 400] }
// the faces that read smaller than Inter at the same size get a step up
const LUX_FIT = { inter: 1, mont: 0.96, onest: 1, imbue: 1.16, serifUp: 1.12, play: 1.02, serif: 1.12 }
export const LUX_INKS = { champ: '#E9D9B6', gold: '#D8B46A', white: '#FFFFFF' }
const luxValid = (b, a) => !(LUX_BASE[b][0] === 'imbue' && a === 'imbue') && !(LUX_BASE[b][0] === 'serifUp' && a === 'serif')
export const LUX_STYLES = Object.fromEntries(
  LUX_AXES.base.flatMap((b) => LUX_AXES.track.flatMap((t) => LUX_AXES.accent.filter((a) => luxValid(b, a)).flatMap((a) => LUX_AXES.ink.flatMap((k) => LUX_AXES.scale.map((sc) => {
    const [bf, bw] = LUX_BASE[b]
    const face = a === 'caps' || a === 'plain' ? bf : a === 'imbue' ? 'imbue' : a
    const scale = (sc === 'l' ? 1.16 : 1.0) * (LUX_FIT[face] ?? 1) * (a === 'caps' ? 0.82 : 1)
    return [`lux-${b}-${t}-${a}-${k}-${sc}`, {
      lux: true, face, glow: false, weight: a === 'caps' ? Math.min(600, bw + 100) : a === 'plain' ? Math.min(650, bw + 150) : face === 'imbue' ? 500 : 400,
      scale: Math.round(scale * 1000) / 1000, upper: a === 'caps', keyTrack: a === 'caps' ? 0.12 : -0.005,
      base: { face: bf, weight: bw, track: t === 'w' ? 0.025 : -0.01, fit: LUX_FIT[bf] ?? 1 }, ink: k,
    }]
  }))))))
/**
 * Typed captions after Erik's reference (2026-12-08, TikTok ZGd4yRpva: "so sieht ein gutes Beispiel aus"): a small
 * clean white line, left-aligned under the chin, a thin bar in front, the words arriving one by one as they are said
 * while the next one already shows faintly. Variation from the axes (ids type-<face>-<accent>-<bar>-<scale>): the
 * face, the key word plain or in Playfair italic, the bar white / champagne / the video's colour, two sizes.
 */
export const TYPE_AXES = {
  face: ['inter6', 'inter5', 'onest6', 'mont6'],
  accent: ['none', 'play'],
  bar: ['white', 'champ', 'match'],
  scale: ['s', 'l'],
}
const TYPE_FACE = { inter6: ['inter', 600], inter5: ['inter', 500], onest6: ['onest', 600], mont6: ['mont', 600] }
export const TYPE_STYLES = Object.fromEntries(
  TYPE_AXES.face.flatMap((f) => TYPE_AXES.accent.flatMap((a) => TYPE_AXES.bar.flatMap((b) => TYPE_AXES.scale.map((sc) => {
    const [face, weight] = TYPE_FACE[f]
    return [`type-${f}-${a}-${b}-${sc}`, { typed: true, face, weight, accent: a, bar: b, size: sc === 'l' ? 0.029 : 0.025, ghost: 0.28, fit: LUX_FIT[face] ?? 1 }]
  })))))
/**
 * The caption looks a Just Cut may take: the typed reference look (JC_CAP_LOOK=lux: the luxury set, JC_CAP_LUX=off
 * with it: the five old looks).
 */
/**
 * Erik 2026-12-09 ("die Untertitel sind immer gleich ... Variationen reinbringen"): the typed styles alone differ only
 * in details, so every video takes another caption FAMILY than the last two: typed (the reference), luxury (elegant
 * key word), classic (glow serif, bold italic, condensed capitals). JC_CAP_LOOK=type|lux|classic forces one.
 */
export const CAP_FAMILIES = { type: TYPE_STYLES, lux: LUX_STYLES, classic: JC_CAP_STYLES }
export const capFamily = (name) => (String(name).startsWith('type-') ? 'type' : String(name).startsWith('lux-') ? 'lux' : 'classic')
export function jcCapFamily(env = process.env, recent = []) {
  if (env.JC_CAP_LOOK === 'lux') return env.JC_CAP_LUX === 'off' ? 'classic' : 'lux'
  if (CAP_FAMILIES[env.JC_CAP_LOOK]) return env.JC_CAP_LOOK
  const last = recent.slice(-2).map(capFamily)
  const fresh = Object.keys(CAP_FAMILIES).filter((f) => !last.includes(f))
  // the family the last videos showed least long ago: with three families every one comes in turn
  return fresh[0] ?? Object.keys(CAP_FAMILIES).find((f) => f !== last.at(-1)) ?? 'type'
}
export const jcCapRotation = (env = process.env, recent = []) => Object.keys(CAP_FAMILIES[jcCapFamily(env, recent)])
export const jcCapStyle = (name) => TYPE_STYLES[name] ?? LUX_STYLES[name] ?? JC_CAP_STYLES[name] ?? null

/** The typed captions (TYPE_STYLES): short chunks, left-aligned, bar in front, the next word faint. */
export function typedCaptions(sentences, { landscape = false, dur = Infinity, accent, st, faces = [], frames = [] }) {
  const groups = landscape ? refGroups(sentences) : refGroups(sentences).flatMap((g) => captionChunks(g, { maxWords: 4, maxChars: 24 }))
  const size = landscape ? st.size * 1.1 : st.size
  const barInk = st.bar === 'match' ? luxInk('match', accent) : st.bar === 'champ' ? LUX_INKS.champ : '#FFFFFF'
  const keyInk = st.bar === 'white' ? LUX_INKS.champ : barInk
  return groups.map((g, gi) => {
    const acc = st.accent === 'play' ? josephAccent(g) : -1
    const next = groups[gi + 1]
    const start = r2(Math.max(0, g[0].s - 0.033))
    let end = r2(Math.min(dur - 0.05, (g.at(-1).e ?? g.at(-1).s + 0.3) + 0.7, next ? next[0].s - 0.05 : Infinity))
    if (end < start + 0.3) end = r2(start + 0.3)
    const words = g.map((w, i) => [w.w, w.s, i === acc
      ? { face: 'play', weight: 500, ink: keyInk, shadow: true, track: -0.005, size: r3(size * 1.1 * (LUX_FIT.play ?? 1)) }
      : { face: st.face, weight: st.weight, ink: '#FFFFFF', shadow: true, track: -0.01, size: r3(size * st.fit) }])
    const base = landscape ? 0.86 : captionBase(g[0].s, { faces, frames })
    const lines = [{ w: g.map((_, i) => i), size, align: 'left', x: landscape ? 0.06 : 0.09, base }]
    return { type: 'wordCluster', caption: true, ref: true, typed: true, start, end, key: -1, words, lines, anim: 'jo', motion: 'cut', full: true, lead: 0, leadAll: 0.033, weight: st.weight, track: -0.01, bar: barInk, ghost: st.ghost }
  })
}
/** The key word's colour: champagne / gold, the video's accent toned towards ivory (match), or white. */
export function luxInk(ink, accent) {
  if (ink !== 'match') return LUX_INKS[ink] ?? LUX_INKS.champ
  const m = /^#?([0-9a-f]{6})$/i.exec(String(accent ?? ''))
  if (!m) return LUX_INKS.champ
  const n = parseInt(m[1], 16)
  const mix = (c, i) => Math.round(c * 0.55 + i * 0.45)
  const [r, g, b] = [mix((n >> 16) & 255, 0xf4), mix((n >> 8) & 255, 0xee), mix(n & 255, 0xe2)]
  return '#' + [r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase()
}

/** Captions, Look A (landscape) / B-like (portrait): laid out first, revealed word by word in place. */
/**
 * Portrait caption chunks (owner 2026-12-05, reference @poehmerers): one to three words on one line, never two
 * staggered lines that run into the left edge.
 */
export function captionChunks(group, { maxWords = 3, maxChars = 18, minDur = 1.0 } = {}) {
  const out = []
  let cur = []
  for (const w of group) {
    const len = [...cur, w].map((x) => x.w).join(' ').length
    // fast speech: a chunk stays at least minDur on screen, so it may take one more word (owner 2026-12-05: "geht viel zu schnell weg")
    const short = cur.length && w.s - cur[0].s < minDur && cur.length < maxWords + 1 && len <= maxChars + 6
    if (cur.length && (cur.length >= maxWords || len > maxChars) && !short) {
      out.push(cur)
      cur = []
    }
    cur.push(w)
  }
  if (cur.length) out.push(cur)
  return out
}

/**
 * Where a portrait caption sits (0-1 of the height, baseline): just under his chin at time t (owner 2026-12-05:
 * "die Untertitel nicht genau im Gesicht ... ein bisschen darunter"), through the framing of that moment (zoom z,
 * anchor ay); never below 0.72 (TikTok's description) nor above 0.5. Without a face 0.62.
 */
export function captionBase(t, { faces = [], frames = [] } = {}) {
  const f = faceNear(faces, t)
  if (!f) return 0.62
  const fr = frames.find((x) => t >= x.a - 1e-6 && t < x.b) ?? { z: 1, ay: 0.5 }
  const z = fr.z ?? 1
  const ay = z > 1.0001 ? fr.ay ?? 0.5 : 0
  const cy = (f.cy - ay * (1 - 1 / z)) * z
  const faceH = (f.w ?? 0.3) * (1080 / 1920) * 1.35 * z
  return r3(clamp(cy + faceH / 2 + 0.065, 0.5, 0.72))
}

export function josephCaptions(sentences, { landscape = true, dur = Infinity, accent = JOSEPH.accent, style = 'serif', faces = [], frames = [] } = {}) {
  const st = jcCapStyle(style) ?? JC_CAP_STYLES.serif
  if (st.typed) return typedCaptions(sentences, { landscape, dur, accent, st, faces, frames })
  const keyInk = st.lux ? luxInk(st.ink, accent) : accent
  const baseInk = st.lux ? '#F4F1EA' : '#F3F3F3'
  // portrait: short one-line chunks under the chin; landscape keeps its clauses in the band
  const groups = landscape ? refGroups(sentences) : refGroups(sentences).flatMap((g) => captionChunks(g))
  // portrait smaller (owner 2026-12-05: "Schrift zu groß")
  const size = landscape ? JOSEPH.capSize : 0.027
  const maxChars = landscape ? JOSEPH.maxChars : 40
  return groups.map((g, gi) => {
    const acc = josephAccent(g)
    const text = g.map((w) => w.w).join(' ')
    const two = text.length > maxChars
    const cut = two ? Math.ceil(g.length / 2) : g.length
    // portrait: out of TikTok's description zone at the bottom (owner 2026-12-03: middle at ~58-65 %, not 70-79 %)
    const bases = landscape ? (two ? [0.815, 0.875] : [JOSEPH.base]) : [captionBase(g[0].s, { faces, frames })]
    const next = groups[gi + 1]
    const start = r2(Math.max(0, g[0].s - 0.033))
    let end = r2(Math.min(dur - 0.05, (g.at(-1).e ?? g.at(-1).s + 0.3) + (landscape ? 0.6 : 0.9), next ? next[0].s - 0.05 : Infinity))
    if (end < start + 0.3) end = r2(start + 0.3)
    // luxury: the key word only a touch bigger than the line (the old looks: JOSEPH.accentScale), the line in its own face
    const words = g.map((w, i) => [i === acc && st.upper ? String(w.w).toUpperCase() : w.w, w.s, i === acc
      ? { face: st.face, ink: keyInk, glow: st.glow, wipe: true, weight: st.weight, size: r3(size * (st.lux ? 1.12 : JOSEPH.accentScale) * st.scale), ...(st.lux ? { shadow: true, track: st.keyTrack } : {}) }
      : st.lux ? { shadow: true, ink: baseInk, face: st.base.face, weight: st.base.weight, track: st.base.track, size: r3(size * st.base.fit) } : { shadow: true, ink: baseInk }])
    const lines = (two ? [g.slice(0, cut), g.slice(cut)] : [g]).map((ln, li) => ({ w: ln.map((_, i) => (li ? cut : 0) + i), size, align: 'center', x: 0.5, base: bases[li] }))
    return { type: 'wordCluster', caption: true, ref: true, start, end, key: -1, words, lines, anim: 'jo', motion: 'cut', full: true, lead: 0, leadAll: 0.033, weight: landscape ? 500 : 700, track: -0.01 }
  })
}

const faceNear = (faces, t) => (faces?.length ? faces.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a)) : null)
/** Anchor (0-1) that puts a subject at `p` of the frame at zoom `s` (perspective crop: left = ax * W * (1 - 1/s)). */
export const anchorFor = (c, p, s) => (s <= 1.0001 ? 0.5 : r3(clamp((c - p / s) / (1 - 1 / s), 0, 1)))

/**
 * Jump-cut reframing: a new framing on every clause (intro >= 1.3 s apart, body >= 2 s), from his presets, never the
 * same twice in a row, +4 % push inside each shot; one 1.9x emphasis close-up per 30 s on a strong clause; side
 * layouts move him to 68 % at 1.32x. Returns [{ a, b, z, push, ax, ay }].
 */
export function josephFrames({ sentences, inserts = [], sides = [], overs = [], dur, faces = [], seed = 1, iconOf = () => null }) {
  const groups = refGroups(sentences)
  const busy = (a, b) => inserts.some((x) => a < x.end && b > x.start) || sides.some((x) => a < x.end && b > x.start)
  const cuts = []
  for (const g of groups) {
    const t = g[0].s
    const last = cuts.at(-1) ?? -10
    if (t - last >= (t < REF_RULES.introUntil ? 1.3 : 2.0)) cuts.push(t)
  }
  const bounds = [...new Set([0, ...cuts, ...inserts.flatMap((x) => [x.start, x.end]), ...sides.flatMap((x) => [x.start, x.end]), ...overs.flatMap((x) => [x.start, x.end]), dur])].filter((t) => t >= 0 && t <= dur).sort((a, b) => a - b)
  const out = []
  let prev = -1
  let lastEmph = -100
  const strong = (a, b) => groups.find((g) => g[0].s >= a - 0.05 && g[0].s < b && g.some((w) => iconOf(w.w) || /\d/.test(w.w)))
  for (let i = 0; i + 1 < bounds.length; i++) {
    const a = bounds[i]
    const b = bounds[i + 1]
    if (b - a < 0.25) continue
    const side = sides.find((x) => a >= x.start - 1e-6 && b <= x.end + 1e-6)
    if (busy(a, b) && !side) continue
    const f = faceNear(faces, (a + b) / 2)
    const cx = f?.cx ?? 0.5
    const cy = f?.cy ?? 0.42
    const over = overs.find((x) => a >= x.start - 1e-6 && b <= x.end + 1e-6)
    if (over) {
      // speed ramp into the UI: 100 % -> 116 % fast, then slow (expo.out), face kept in the upper half
      out.push({ a: r3(a), b: r3(b), z: 1, ramp: 0.16, push: 0.03, ax: anchorFor(cx, 0.5, 1.16), ay: anchorFor(cy, 0.36, 1.16) })
      continue
    }
    if (side) {
      const p = side.vars?.side === 'right' ? 1 - JOSEPH.side.p : JOSEPH.side.p
      out.push({ a: r3(a), b: r3(b), z: JOSEPH.side.s, push: 0.02, ax: anchorFor(cx, p, JOSEPH.side.s), ay: anchorFor(cy, cy, JOSEPH.side.s) })
      continue
    }
    if (a > 5 && a - lastEmph >= JOSEPH.emphasisEvery && b - a <= 3.2 && strong(a, b)) {
      const E = JOSEPH.emphasis
      out.push({ a: r3(a), b: r3(b), z: E.s, push: 0.02, ax: anchorFor(cx, E.p, E.s), ay: anchorFor(cy, E.q, E.s), emph: true })
      lastEmph = a
      continue
    }
    let k = (seed + i) % JOSEPH.presets.length
    if (k === prev) k = (k + 1) % JOSEPH.presets.length
    prev = k
    const P = JOSEPH.presets[k]
    out.push({ a: r3(a), b: r3(b), z: P.s, push: 0.04, ax: anchorFor(cx, P.p, P.s), ay: anchorFor(cy, cy, P.s) })
  }
  return out
}

/** Blur cuts at every change between the speaker and a graphic (out 4 f to ~20 px, in 8 f from ~20 px). */
export function josephBlurs(scenes) {
  const ts = [...new Set(scenes.flatMap((x) => [r3(x.start), r3(x.end)]))].sort((a, b) => a - b)
  return ts.map((t) => ({ t }))
}

/**
 * His three sound families (SPEC section 8.7): a short whoosh on every blur cut (peak on the cut, -12), a long whoosh
 * into every full-screen scene (-10), a pop per tile / icon (-16), click + hit on chapters (-12 / -10), a riser into
 * the first graphic ending on it with a hit (-14 / -10). Ticks + ding stay on the counter pills.
 */
export function josephSfx({ erik, nls, blurs = [], full = [], tiles = [], chapters = [], first = null, pills = [] }) {
  const out = []
  const add = (t, file, delta, maxDur) => t >= 0 && out.push({ t: r3(t), file, gainDb: gainFor(file, delta), maxDur })
  const fullStarts = new Set(full.map((x) => r3(x.start)))
  for (const b of blurs) if (fullStarts.has(b.t)) add(b.t - 0.12, `${erik}/whoosh_fast_tight.wav`, 15, 0.4)
  for (const t of tiles) add(t, `${erik}/ui_pop_blip.wav`, 19, 0.25)
  for (const c of chapters) {
    add(c.start, `${erik}/click_snap.wav`, 12, 0.3)
    add(c.start + Number(c.vars?.activeAt ?? 0.3), `${erik}/impact_punch.wav`, 10, 0.5)
  }
  if (first) {
    add(Math.max(0, first.start - 1.6), `${erik}/riser_build.wav`, 14, 1.6)
    add(first.start, `${nls}/Cinematic Impact.WAV`, 10, 0.8)
  }
  for (const p of pills.filter((x) => x.kind === 'count')) {
    out.push({ t: r3(p.start + 0.07), file: `${nls}/digital_counting.mp3`, gainDb: gainFor(`${nls}/digital_counting.mp3`, 22), maxDur: r2(39 / 30) })
    out.push({ t: r3(p.start + 0.07 + 39 / 30), file: `${nls}/ding_g5.wav`, gainDb: gainFor(`${nls}/ding_g5.wav`, 3), maxDur: 0.5 })
  }
  // never two within 0.15 s (the louder family wins: listed first)
  return out.sort((a, b) => a.t - b.t).filter((f, i, a) => !a.slice(0, i).some((g) => Math.abs(g.t - f.t) < 0.5))
}

// ------------------------------------------------------------------ Joseph planner (SPEC 1.1, 1.2, 2, 5)
// His four scene types per line (captions / captions + UI / half / full), his statement types (claims, numbers, chapters,
// proof, new information), his balance rules (no two similar scenes in a row, A-roll between full scenes) and his pacing
// (6-10 visuals per minute in the intro). Only his scenes: jpaper, jkinetic, jgraph, jlogo, chapters, jstar (full);
// jpills, jcircles, jslider, jtitle, uicard (tiles), sidehead (over the speaker).
export const JOSEPH_FULL = new Set(['jpaper', 'jkinetic', 'jgraph', 'jlogo', 'chapters', 'jstar'])
export const JOSEPH_OVER = new Set(['jpills', 'jcircles', 'jslider', 'jtitle', 'uicard', 'sidehead'])
export const JOSEPH_NOBLUR = new Set(['sidehead', 'jtitle'])
const BRAND = /^(tiktok|instagram|insta|youtube|digistore\w*|shopify|claude|chatgpt|whatsapp|google|amazon|canva|capcut|facebook|snapchat|stripe|paypal|etsy|ebay|fiverr|upwork|linkedin|notion|excel|apple|iphone|netflix|spotify)$/i
const BRAND_NAME = { tiktok: 'TikTok', instagram: 'Instagram', insta: 'Instagram', youtube: 'YouTube', shopify: 'Shopify', claude: 'Claude', chatgpt: 'ChatGPT', whatsapp: 'WhatsApp', google: 'Google', amazon: 'Amazon', canva: 'Canva', capcut: 'CapCut', facebook: 'Facebook', snapchat: 'Snapchat', stripe: 'Stripe', paypal: 'PayPal', etsy: 'Etsy', ebay: 'eBay', fiverr: 'Fiverr', upwork: 'Upwork', linkedin: 'LinkedIn', notion: 'Notion', excel: 'Excel', apple: 'Apple', iphone: 'iPhone', netflix: 'Netflix', spotify: 'Spotify' }
const CONTRAST = [[/anfänger/i, /profi\w*/i, 'Anfänger', 'Profi'], [/vorher/i, /nachher/i, 'Vorher', 'Nachher'], [/\barm\b/i, /\breich\b/i, 'Arm', 'Reich'], [/\bklein\w*/i, /\bgroß\w*/i, 'Klein', 'Groß'], [/\bnull\b/i, /\b\d[\d.]*\b/i, 'Null', 'Ergebnis'], [/\bnicht\b/i, /\bsondern\b/i, 'Falsch', 'Richtig']]
const MISTAKE = /\b(fehler|mistakes?)\b/i

export function josephPlan({ sentences, dur, faces = [], seed = 1, shown = [], iconOf = () => null, parseAmount = null, chapters = [], landscape = true }) {
  const bare = (w) => String(w).replace(/[^\p{L}\p{N}]/gu, '')
  const groups = refGroups(sentences)
  const rel = (w, t0) => r2(Math.max(0.05, w.s - t0))
  const cands = []
  groups.forEach((g, gi) => {
    const text = g.map((w) => w.w).join(' ')
    const t0 = g[0].s
    const tEnd = g.at(-1).e ?? g.at(-1).s + 0.3
    const mid = r2(t0 + Math.min(0.9, (tEnd - t0) * 0.35)) // long claims: A-roll first, graphic midway (rule 10)
    const icons = g.filter((w) => iconOf(w.w))
    const acc = josephAccent(g)
    const brand = g.find((w) => BRAND.test(bare(w.w)))
    if (brand) cands.push({ prio: 4.5, kind: 'full', comp: 'jlogo', start: r2(Math.max(0.2, brand.s - 0.2)), len: 2.8, vars: { name: BRAND_NAME[bare(brand.w).toLowerCase()] ?? bare(brand.w), sub: g.slice(g.indexOf(brand) + 1, g.indexOf(brand) + 4).map((w) => bare(w.w)).join(' ') } })
    const amount = parseAmount ? parseAmount(text) : null
    const dig = g.find((w) => /\d/.test(w.w))
    if (dig && amount?.value >= 10) {
      const start = r2(Math.max(0.2, t0 - 0.1))
      const steps = g.filter((w) => w.s >= start).slice(0, 3).map((w) => rel(w, start))
      cands.push({ prio: 5.5, kind: 'full', comp: 'jgraph', start, len: 3.4, vars: { steps, small: g.slice(0, g.indexOf(dig)).slice(-4).map((w) => w.w).join(' '), big: g.slice(g.indexOf(dig), g.indexOf(dig) + 3).map((w) => w.w).join(' '), value: amount.value, suffix: /€|euro/i.test(text) ? '€' : '' } })
    }
    for (const [a, b, la, lb] of CONTRAST) if (a.test(text) && b.test(text)) { cands.push({ prio: 4, kind: 'over', comp: 'jslider', start: r2(Math.max(0.2, t0)), len: 2.6, vars: { left: la, right: lb, at: 0.5 } }); break }
    if (MISTAKE.test(text)) {
      const n = Number((text.match(/\b(\d|zwei|drei|vier|fünf)\b/i) ?? [])[1]?.replace(/zwei/i, '2').replace(/drei/i, '3').replace(/vier/i, '4').replace(/fünf/i, '5')) || 3
      cands.push({ prio: 4, kind: 'over', comp: 'jcircles', start: r2(Math.max(0.2, t0)), len: 3, vars: { count: Math.min(4, Math.max(2, n)), tone: 'red', active: -1 } })
    }
    const nouns = g.filter((w, k) => (iconOf(w.w) || (k > 0 && /^\p{Lu}/u.test(bare(w.w)) && bare(w.w).length >= 4)))
    const uniq = nouns.filter((w, i, a) => a.findIndex((v) => bare(v.w).toLowerCase() === bare(w.w).toLowerCase()) === i)
    if (uniq.length >= 3) cands.push({ prio: 3, kind: 'over', comp: 'jpills', start: r2(Math.max(0.2, uniq[0].s - 0.15)), len: Math.min(3.4, uniq[2].s - uniq[0].s + 1.4), vars: { items: uniq.slice(0, 4).map((w) => [bare(w.w), rel(w, Math.max(0.2, uniq[0].s - 0.15))]) } })
    // claims and new information: his text-centric and object-centric scenes, in turn
    // the whole clause this group belongs to (groups split long clauses into fragments)
    const all = groups.flat()
    let c0 = all.indexOf(g[0])
    while (c0 > 0 && !/[,.;:!?]$/.test(String(all[c0 - 1].w)) && g[0].s - all[c0 - 1].s < 2.5) c0--
    let c1 = all.indexOf(g.at(-1))
    while (c1 < all.length - 1 && !/[,.;:!?]$/.test(String(all[c1].w)) && all[c1 + 1].s - g.at(-1).s < 2.5) c1++
    const clause = all.slice(c0, c1 + 1).slice(0, 9)
    const NOTKEY = /^(dieser|diese|dieses|diesen|das|der|die|den|dem|ich|du|er|sie|wir|ihr|und|aber|also|dann|wenn|weil|so|ja|nein|bro|digga|alles|nichts)$/i
    const keyI = (() => { const ic = clause.findIndex((w) => iconOf(w.w)); if (ic >= 0) return ic; let best = -1; clause.forEach((w, k) => { if (k > 0 && !NOTKEY.test(bare(w.w)) && /^\p{Lu}/u.test(bare(w.w)) && bare(w.w).length >= 4 && (best < 0 || bare(w.w).length > bare(clause[best].w).length)) best = k }); return best })()
    if (keyI >= 0 && clause.length >= 3 && (icons.length || bare(clause[keyI].w).length >= 5)) {
      const start = mid
      const small = clause.filter((_, k) => k !== keyI).map((w) => w.w).join(' ').replace(/[,.;:!?]+$/, '')
      const big = bare(clause[keyI].w)
      cands.push({ prio: 2, kind: 'claim', start, len: 3, g, vars: { small, big, icon: icons[0] ? iconOf(icons[0].w) : 'target', chips: icons.slice(1, 4).map((w) => [bare(w.w), iconOf(w.w)]), textAt: rel(clause[keyI], start), words: clause, single: icons[0] ?? (iconOf(clause[keyI].w) ? clause[keyI] : null) } })
    }
  })
  // chapters: the first counting moment shows the 01 02 03 scene, later ones the grey circles with that number active
  chapters.forEach((c, i) => cands.push(i === 0 ? { prio: 6, kind: 'full', comp: 'chapters', start: c.start, len: 2.4, vars: { ...c.vars, accent: '#FCAC36' } } : { prio: 6, kind: 'over', comp: 'jcircles', start: c.start, len: 2.6, vars: { count: c.vars.items.length, tone: 'grey', active: c.vars.active, activeAt: 0.3, title: c.vars.items[c.vars.active][0], label: 'Nummer' } }))
  // choose: priority first, then fill claims up to the pacing target; balance rules on the way
  const target = Math.max(3, Math.round((dur / 60) * 8))
  const out = []
  const blocked = (a, b) => shown.some(([s0, s1]) => a < s1 + 0.2 && b > s0 - 0.2) || b > dur - 0.6
  const fits = (x) => {
    const a = x.start, b = x.start + x.len
    if (a < REF_RULES.firstGraphicFrom || blocked(a, b)) return false
    // hook rule 17: the speaker is always on screen in the hook, no full-screen graphic before 3.5 s
    if (JOSEPH_FULL.has(x.comp) && a < REF_RULES.firstGraphicBy + 0.5) return false
    for (const y of out) {
      if (a < y.end + 0.3 && b > y.start - 0.3) return false
      // A-roll between two full-screen scenes (>= 1.5 s), never the same scene type back to back
      const fullPair = JOSEPH_FULL.has(y.comp) && JOSEPH_FULL.has(x.comp)
      if (fullPair && (a < y.end + 1.5 && b > y.start - 1.5)) return false
    }
    return true
  }
  const place = (x) => {
    const y = { type: 'hfInsert', comp: x.comp, start: r2(x.start), end: r2(Math.min(dur - 0.6, x.start + x.len)), land: 0.3, vars: { ...x.vars } }
    if (y.end - y.start < 1.2) return false
    out.push(y)
    out.sort((a, b) => a.start - b.start)
    return true
  }
  for (const x of cands.filter((c) => c.kind !== 'claim').sort((a, b) => b.prio - a.prio || a.start - b.start)) if (fits(x) && (x.kind !== 'over' || faceAll(faces, x.start, x.start + x.len))) place(x)
  // claims rotate through his claim scenes; overlays need his face in the picture
  // no side layout (user 2026-11-16: "gefällt mir gar nicht")
  const ROT = ['jpaper', 'uicard', 'jkinetic', 'jtitle', 'jpills']
  let r = seed % ROT.length
  for (const x of cands.filter((c) => c.kind === 'claim').sort((a, b) => a.start - b.start)) {
    if (out.length >= target) break
    for (let k = 0; k < ROT.length; k++) {
      const comp = ROT[(r + k) % ROT.length]
      const seen = faceAll(faces, x.start, x.start + x.len)
      if (JOSEPH_OVER.has(comp) && !seen) continue
      if (out.filter((y) => y.comp === comp).length >= 2) continue
      if (comp === 'jpills' && x.vars.words.filter((w) => iconOf(w.w) || /^\p{Lu}/u.test(bare(w.w))).length < 2) continue
      if (comp === 'jstar' && out.some((y) => y.comp === 'jstar' || y.comp === 'chapters')) continue
      if (comp === 'uicard' && !x.vars.single) continue
      const prev = out.filter((y) => y.start < x.start).at(-1)
      if (prev?.comp === comp) continue
      const vars = comp === 'jpaper' ? { small: x.vars.small, big: x.vars.big, icon: x.vars.icon, chips: x.vars.chips, textAt: x.vars.textAt }
        : comp === 'jkinetic' ? (() => { const ws = x.vars.words.slice(0, 8); return { phrases: [[ws.map((w) => w.w).join(' '), 0.02]], words: ws.map((w, k) => [w.w, r2(Math.max(0.02 + k * 0.03, w.s - x.start)), 0]) } })()
        : comp === 'jtitle' ? { title: x.vars.big, sub: x.vars.small.split(' ').slice(-5).join(' ') }
        : comp === 'jpills' ? (() => { const ws = x.vars.words.filter((w) => iconOf(w.w) || /^\p{Lu}/u.test(bare(w.w))).filter((w, i, a) => a.findIndex((v) => bare(v.w) === bare(w.w)) === i).slice(0, 3); return { items: ws.map((w) => [bare(w.w), r2(Math.max(0.1, w.s - x.start))]) } })()
        : comp === 'jstar' ? { n: 1, word: 'KAPITEL', sub: [x.vars.small, x.vars.big].join(' ').split(' ').slice(-6).join(' ') }
        : comp === 'uicard' ? { mode: 'word', key: bare(x.vars.single.w), icon: iconOf(x.vars.single.w), keyAt: r2(Math.max(0.15, x.vars.single.s - x.start)), skin: 'joseph' }
        : (() => { const g = x.vars.words; const acc = josephAccent(g); return { words: g.map((w, i) => [w.w, r2(Math.max(0.05, w.s - x.start)), i === acc ? 1 : 0]), tiles: g.filter((w) => iconOf(w.w)).slice(0, 2).map((w) => [bare(w.w), r2(Math.max(0.3, w.s - x.start + 0.1)), iconOf(w.w)]), side: 'left' } })()
      const len = comp === 'uicard' ? 2.2 : comp === 'jtitle' ? 3 : comp === 'jstar' ? 2.2 : comp === 'jpills' ? 2.6 : comp === 'sidehead' ? 3.2 : x.len
      if (fits({ ...x, comp, len }) && place({ ...x, comp, len, vars })) { r = (r + k + 1) % ROT.length; break }
    }
  }
  // the first visual comes while he is still on screen (hook rules 17-21): a lower-half UI between 1.5 and 3 s
  if (!out.some((y) => y.start <= REF_RULES.firstGraphicBy)) {
    const ws = groups.flat().filter((w) => w.s >= 1.4 && w.s <= 4.5 && (iconOf(w.w) || (/^\p{Lu}/u.test(bare(w.w)) && bare(w.w).length >= 4)))
    const uniq = ws.filter((w, i, a) => a.findIndex((v) => bare(v.w).toLowerCase() === bare(w.w).toLowerCase()) === i).slice(0, 3)
    const start = r2(clamp((uniq[0]?.s ?? 1.6) - 0.15, 1.5, REF_RULES.firstGraphicBy - 0.2))
    const hook = uniq.length >= 2 ? { comp: 'jpills', start, len: 2.6, vars: { items: uniq.map((w) => [bare(w.w), r2(Math.max(0.1, w.s - start))]) } } : uniq.length ? { comp: 'uicard', start, len: 2.2, vars: { mode: 'word', key: bare(uniq[0].w), icon: iconOf(uniq[0].w) || 'target', keyAt: r2(Math.max(0.15, uniq[0].s - start)), skin: 'joseph' } } : null
    // he is not in the picture in the hook (b-roll): then the first graphic may take the whole frame (rule: an animation in the first 3 s, always)
    if (hook && !faceAll(faces, hook.start, hook.start + hook.len)) {
      const ws = groups.flat().filter((w) => w.s >= hook.start - 0.2).slice(0, 6)
      hook.comp = out.filter((y) => y.comp === 'jkinetic').length >= 2 ? 'jpaper' : 'jkinetic'
      hook.vars = { phrases: [[ws.map((w) => w.w).join(' '), 0.02]], words: ws.map((w, k) => [w.w, r2(Math.max(0.02 + k * 0.03, w.s - hook.start)), 0]) }
    }
    if (hook) {
      // shorten it to end before the next scene rather than lose it
      const next = out.map((y) => y.start).filter((t) => t > hook.start).sort((a, b) => a - b)[0] ?? Infinity
      hook.len = Math.min(hook.len, next - 0.3 - hook.start)
      if (hook.len >= 1.2 && !out.some((y) => hook.start < y.end + 0.3 && hook.start + hook.len > y.start)) place(hook)
    }
  }
  return out.map((y) => ({ ...y, family: JOSEPH_FULL.has(y.comp) ? 'full' : 'over' }))
}

// ------------------------------------------------------------------ smooth zoom track (user 2026-11-16: "zu viele Cuts ...
// ich möchte so ein Reinzoomen und Rauszoomen ... mit Geschwindigkeiten, Keyframes, Kurven und Graphen")
// Keyframed zoom-ins on his face and zoom-outs, each with its own speed curve (GSAP names); between the moves the frame keeps a
// slow drift so it never stands still. Graphics on the footage get a speed-ramp zoom-in, full-screen graphics a zoom-out landing.
export const EASES = {
  'expo.out': (u) => `(1-pow(2,-10*${u}))`,
  'power2.inOut': (u) => `if(lt(${u},0.5),2*${u}*${u},1-2*(1-${u})*(1-${u}))`,
  'power3.out': (u) => `(1-pow(1-${u},3))`,
  'back.out': (u) => `(1+2.4*pow(${u}-1,3)+1.4*pow(${u}-1,2))`,
  'sine.inOut': (u) => `(0.5-0.5*cos(PI*${u}))`,
  'circ.out': (u) => `sqrt(1-pow(1-${u},2))`,
}
const IN_MOVES = [{ ease: 'expo.out', d: 0.7 }, { ease: 'power2.inOut', d: 1.3 }, { ease: 'back.out', d: 0.85 }, { ease: 'sine.inOut', d: 2.0 }]
const OUT_MOVES = [{ ease: 'power3.out', d: 0.9 }, { ease: 'expo.out', d: 0.8 }, { ease: 'power2.inOut', d: 1.2 }, { ease: 'circ.out', d: 1.0 }]
const IN_Z = [1.14, 1.2, 1.12, 1.24]

/** Segments [{ a, b, z0, z1, ax0, ax1, ay0, ay1, ease }] covering 0..dur without gaps. */
export function josephTrack({ sentences, full = [], overs = [], dur, faces = [], seed = 1, iconOf = () => null }) {
  const groups = refGroups(sentences)
  const inFull = (t) => full.some((x) => t > x.start - 0.05 && t < x.end)
  const beats = []
  for (const g of groups) {
    const t = g[0].s
    const last = beats.at(-1)?.t ?? -10
    if (!inFull(t) && t - last >= (t < REF_RULES.introUntil ? 2.2 : 2.8)) beats.push({ t, strong: g.some((w) => iconOf(w.w) || /\d/.test(w.w)) })
  }
  for (const x of overs) beats.push({ t: x.start, over: 'in' }, { t: x.end, over: 'out' })
  for (const x of full) beats.push({ t: x.end, land: true })
  beats.sort((a, b) => a.t - b.t)
  const merged = []
  for (const b of beats) {
    const prev = merged.at(-1)
    if (prev && b.t - prev.t < 0.6) { if (b.over || b.land) merged[merged.length - 1] = b; continue }
    merged.push(b)
  }
  const segs = []
  let st = { t: 0, z: 1, ax: 0.5, ay: 0.5 }
  let ni = seed % 4, no = seed % 4, zi = seed % 4
  const push = (a, b, z1, ax1, ay1, ease) => { if (b - a > 0.01) segs.push({ a: r3(a), b: r3(b), z0: st.z, z1: r3(z1), ax0: st.ax, ax1: r3(ax1), ay0: st.ay, ay1: r3(ay1), ease }); st = { t: b, z: r3(z1), ax: r3(ax1), ay: r3(ay1) } }
  merged.forEach((bt, i) => {
    const next = merged[i + 1]?.t ?? dur + 1
    if (bt.t > st.t) push(st.t, bt.t, st.z * (st.z > 1.05 ? 1.012 : 1.02), st.ax, st.ay, 'sine.inOut') // drift (never still)
    const f = faceNear(faces, bt.t + 0.5)
    const cx = f?.cx ?? 0.5
    const cy = f?.cy ?? 0.42
    let z1, mv
    if (bt.land) { st = { ...st, z: 1.15 }; z1 = 1; mv = { ease: 'expo.out', d: 0.75 } } // zoom-out landing after a full-screen scene
    else if (bt.over === 'in') { z1 = 1.16; mv = { ease: 'expo.out', d: 0.6 } } // speed ramp into the UI
    else if (bt.over === 'out') { z1 = 1; mv = { ease: 'power2.inOut', d: 0.8 } }
    else if (st.z < 1.06) { z1 = bt.strong ? 1.32 : IN_Z[zi++ % IN_Z.length]; mv = IN_MOVES[ni++ % IN_MOVES.length] }
    else { z1 = 1; mv = OUT_MOVES[no++ % OUT_MOVES.length] }
    const b = Math.min(bt.t + mv.d, next - 0.05)
    const ax1 = anchorFor(cx, 0.5, Math.max(1.0001, z1))
    const ay1 = anchorFor(cy, bt.over === 'in' ? 0.36 : 0.42, Math.max(1.0001, z1))
    push(bt.t, b, z1, z1 <= 1.0001 ? 0.5 : ax1, z1 <= 1.0001 ? 0.5 : ay1, mv.ease)
  })
  if (st.t < dur + 1) push(st.t, dur + 1, st.z * 1.015, st.ax, st.ay, 'sine.inOut')
  return segs
}


// ------------------------------------------------------------------ kinetic text on the spoken words (customer test 2026-11-28:
// jkinetic scenes opened with 2.5-3 s of empty stage at 19.2, 32.9 and 64.9 s and lost their last words: the scene sat on the
// window start while its phrase was said near the window's end and ran past it). Now the scene starts on its first word, lasts
// until its last word is said, and its text is only what is said there.
const normWord = (w) => String(w ?? '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')
const CLAUSE_END = /[,.;:!?…]$/
const r2k = (x) => Math.round(x * 100) / 100

/**
 * Finds `phrase` in the spoken words [{ w, s, e }] as one run whose first word is said in [from, to]. Splits differ between
 * Whisper and a written phrase ("Business -Modell." / "Business-Modell"), so the letters and digits are matched as one stream,
 * aligned to whole spoken words. Returns { words: [{ show, s, e, tok }], run } (show = the phrase's own spelling, tok = index
 * into run) or null when it is not said there: such a phrase is never shown (no invented text).
 */
export function locatePhrase(phrase, words, { from = -Infinity, to = Infinity } = {}) {
  const want = String(phrase ?? '').split(/\s+/).filter((w) => normWord(w))
  const P = want.map(normWord).join('')
  if (!P) return null
  const toks = words.filter((w) => normWord(w.w)).map((w) => ({ ...w, n: normWord(w.w) }))
  for (let i = 0; i < toks.length; i++) {
    if (toks[i].s < from || toks[i].s > to || !P.startsWith(toks[i].n)) continue
    let acc = ''
    let j = i
    while (j < toks.length && acc.length < P.length) acc += toks[j++].n
    if (acc !== P) continue
    const run = toks.slice(i, j)
    const at = []
    let pos = 0
    for (const t of run) {
      at.push(pos)
      pos += t.n.length
    }
    let c = 0
    const out = want.map((show) => {
      const k = at.findLastIndex((p) => p <= c)
      c += normWord(show).length
      return { show, s: run[k].s, e: run[k].e ?? run[k].s + 0.3, tok: k }
    })
    return { words: out, run, after: toks.slice(j, j + 4) }
  }
  return null
}

/**
 * The phrase made a whole clause when its clause ends within `maxExtra` more spoken words ("das einzige was ich gemacht" +
 * "habe." when that ends it); the extra words are shown as said. Unchanged when it ends a clause already or no end is near.
 */
export function extendToClause(hit, maxExtra = 3) {
  if (!hit?.run?.length || CLAUSE_END.test(String(hit.run.at(-1).w))) return hit
  const k = (hit.after ?? []).slice(0, maxExtra).findIndex((t) => CLAUSE_END.test(String(t.w)))
  if (k < 0) return hit
  const extra = hit.after.slice(0, k + 1)
  return {
    run: [...hit.run, ...extra],
    after: hit.after.slice(k + 1),
    words: [...hit.words, ...extra.map((t, i) => ({ show: String(t.w).replace(/^[-–]+/, '').replace(/[,;:.]+$/, ''), s: t.s, e: t.e ?? t.s + 0.3, tok: hit.run.length + i }))],
  }
}

/**
 * Times a located phrase as a kinetic scene: it starts `lead` before the first word (the first word lands within 0.3 s of the
 * scene start), every word on its spoken time, and it ends `hold` after the last word is said. When that runs past `maxEnd`
 * (the next scene), the phrase is cut back to the last clause end that still fits; without one the scene is dropped (null),
 * never shown with its last words missing. Returns { start, end, text, words: [[word, at, 0]] }.
 */
export function kineticTiming(hit, { minStart = 0, maxEnd = Infinity, lead = 0.05, hold = 0.45, minLen = 1.2, minWords = 2 } = {}) {
  if (!hit?.words?.length) return null
  const W = hit.words
  // the last spoken word that belongs to phrase word k (one written word may be several spoken ones)
  const lastTok = (k) => (k < W.length - 1 ? Math.max(W[k].tok, W[k + 1].tok - 1) : hit.run.length - 1)
  const endOf = (k) => hit.run[lastTok(k)]?.e ?? W[k].s + 0.3
  let n = W.length
  if (endOf(n - 1) + hold > maxEnd) {
    // the last word of the phrase that ends a clause and is said early enough
    n = 0
    for (let k = W.length - 2; k >= minWords - 1; k--) {
      if (CLAUSE_END.test(String(hit.run[lastTok(k)]?.w ?? '')) && endOf(k) + hold <= maxEnd) {
        n = k + 1
        break
      }
    }
    if (!n) return null
  }
  const ws = W.slice(0, n)
  const start = r2k(Math.max(minStart, ws[0].s - lead))
  const end = r2k(Math.min(maxEnd, Math.max(start + minLen, endOf(n - 1) + hold)))
  if (end - start < minLen || ws[0].s - start > 0.3) return null
  return { start, end, text: ws.map((w) => w.show).join(' '), words: ws.map((w) => [w.show, r2k(Math.max(0.02, w.s - start)), 0]) }
}

/**
 * The rule planner's kinetic phrase for a window: the clause that starts at the window (its first word said from
 * `x.start - 0.35` on, like the dump's "now"), whole when it has at most `maxWords` words, timed by kineticTiming.
 */
export function kineticFromWindow(words, x, { minStart = 0, maxEnd = Infinity, maxWords = 7 } = {}) {
  const toks = words.filter((w) => normWord(w.w))
  let i = toks.findIndex((w) => w.s >= x.start - 0.35)
  if (i < 0 || toks[i].s > (x.end ?? Infinity)) return null
  // a one- or two-word clause ("okay,") is no statement: the next clause, when it starts within 1.2 s of the window
  for (let k = i; k < Math.min(i + 2, toks.length - 1); k++) {
    if (!CLAUSE_END.test(String(toks[k].w))) break
    if (toks[k + 1].s <= x.start + 1.2) i = k + 1
  }
  let j = i
  while (j < toks.length - 1 && j - i + 1 < maxWords && !CLAUSE_END.test(String(toks[j].w))) j++
  // up to two words more when that ends the clause (a whole clause reads better than a cut one)
  if (!CLAUSE_END.test(String(toks[j].w))) {
    const k = toks.slice(j + 1, j + 3).findIndex((w) => CLAUSE_END.test(String(w.w)))
    if (k >= 0) j += k + 1
  }
  const run = toks.slice(i, j + 1)
  const text = run.map((w) => String(w.w).replace(/^[-–]+/, '').replace(/[,;:.]+$/, '')).join(' ')
  return kineticTiming(locatePhrase(text, run), { minStart, maxEnd })
}

// ------------------------------------------------------------------ line pack (refs 2026-11-17, user: "das sieht sehr geil aus")
// The Joseph plan's timing and statement types, drawn with the line-art scenes in the footage's own colours.
export const LINE_FULL = new Set(['lstamp', 'lcounter', 'lgears', 'lorbit', 'lbars', 'lcurve', 'jkinetic'])
for (const c of LINE_FULL) JOSEPH_FULL.add(c)
// the design variants (lib/mgdesign.mjs) belong to the family of the scene they replace
// (the customer's own designs too: eigene-<kind>-<name>.html, lib/mgdesign.mjs)
for (const [k, v] of Object.entries(MG_KINDS)) for (const set of [JOSEPH_FULL, JOSEPH_OVER]) if (set.has(v.base)) for (const c of [...v.designs, ...(eigeneDesigns()[k] ?? [])]) set.add(c)
const TIMEWORD = /\b(monat\w*|jahr\w*|woche\w*|tag\w*|nach\b)/i
export function toLinePack(plan, sentences, { iconOf = () => null, palette = {}, dur = Infinity, kineticCap = 4 } = {}) {
  const words = sentences.flatMap((x) => x.words)
  const bare = (w) => String(w).replace(/[^\p{L}\p{N}]/gu, '')
  const inWin = (x, pad = 0.4) => words.filter((w) => w.s >= x.start - pad && w.s <= x.end + 0.2)
  const nouns = (ws) => ws.filter((w, k) => iconOf(w.w) || (k > 0 && /^\p{Lu}/u.test(bare(w.w)) && bare(w.w).length >= 4)).filter((w, i, a) => a.findIndex((v) => bare(v.w) === bare(w.w)) === i)
  const rel = (x, w) => Math.round(Math.max(0.15, w.s - x.start) * 100) / 100
  // the clause said at the window, on its spoken words: the scene moves onto it (kineticFromWindow), or is left out
  const maxEndOf = (x) => { const nx = plan.find((y) => y.start > x.start); return nx ? nx.start - 0.3 : Math.min(dur - 0.6, x.end + 1.5) }
  const kinetic = (x) => {
    const k = kineticFromWindow(words, x, { minStart: Math.max(0, x.start - 0.4), maxEnd: maxEndOf(x) })
    return k ? { comp: 'jkinetic', start: k.start, end: k.end, vars: { phrases: [[k.text, 0.02]], words: k.words } } : null
  }
  const out = plan.map((x) => {
    const ws = inWin(x)
    const text = ws.map((w) => w.w).join(' ')
    const ns = nouns(ws)
    let y
    // windows of a structure template (lib/structure.mjs) carry a hint: a statement opening / ending is said as kinetic
    // text; the call to action becomes the comment call with the spoken verb and the word after it
    const callAt = x.hint === 'call' ? ws.findIndex((w) => /^(kommentier\w*|schreib\w*)$/i.test(bare(w.w))) : -1
    const callWord = callAt >= 0 ? ws.slice(callAt + 1).map((w) => bare(w.w)).find((w) => w.length >= 3 && !/^(mir|mal|einfach|unten|jetzt|bitte|das|dein\w*|hier|gerne|doch|ruhig|in|die|den|kommentare?n?)$/i.test(w)) : null
    if (callWord) y = { comp: 'kommentar', vars: { word: callWord.toUpperCase(), title: bare(ws[callAt].w).replace(/^./, (c) => c.toUpperCase()) } }
    else if (x.hint === 'statement' && x.role && x.role !== 'plan') y = kinetic(x)
    if (y) { /* chosen by the hint */ } else if (x.comp === 'jgraph') y = TIMEWORD.test(text)
      ? { comp: 'lcurve', vars: { points: [['', 0.3], ['', 0.62]], value: x.vars.value, suffix: x.vars.suffix ?? '', label: '', word: String(x.vars.small ?? '').split(' ').slice(-2).join(' ') } }
      : { comp: 'lcounter', vars: { value: x.vars.value, suffix: x.vars.suffix ?? '', label: String(x.vars.small ?? '').split(' ').slice(-3).join(' '), word: '', landAt: Math.max(1, (x.vars.steps ?? [1]).at(-1) + 0.2) } }
    else if (x.comp === 'chapters' || (x.comp === 'jcircles' && x.vars.tone === 'grey')) y = { comp: 'lgears', vars: { items: (x.vars.items ?? []).slice(0, 3).map((it, i) => [it[0], 0.15 + i * 0.35]), title: '' } }
    else if (x.comp === 'jcircles' || x.comp === 'jslider') {
      const its = ns.slice(0, 3).map((w) => [ws.slice(ws.indexOf(w), ws.indexOf(w) + 3).map((v) => v.w).join(' ').replace(/[,.;:!?]+$/, ''), rel(x, w)])
      y = its.length ? { comp: 'lstamp', vars: { items: its, stamp: x.comp === 'jslider' ? String(x.vars.right ?? 'RICHTIG') : 'FALSCH', stampAt: Math.min((x.end - x.start) - 1, (its.at(-1)?.[1] ?? 0.8) + 0.6), title: '', word: '' } } : kinetic(x)
    }
    else if (x.comp === 'jpills' || (ns.length >= 3 && x.comp !== 'jkinetic')) y = ns.length >= 3 ? { comp: 'lorbit', vars: { center: 'Du', items: ns.slice(0, 5).map((w) => [bare(w.w), rel(x, w)]), highlight: Math.min(4, ns.length - 1), label: '', title: '' } } : kinetic(x)
    else {
      // claims by content (user 2026-11-17: never the same graphic over and over)
      const its = (k) => ns.slice(0, k).map((w) => [bare(w.w), rel(x, w)])
      const dig = ws.find((w) => /\d/.test(w.w))
      if (dig && Number(String(dig.w).replace(/\D/g, '')) >= 2) y = { comp: 'lcounter', vars: { value: Number(String(dig.w).replace(/\D/g, '')), suffix: /€|euro/i.test(text) ? '€' : '', label: ws.slice(Math.max(0, ws.indexOf(dig) - 3), ws.indexOf(dig)).map((w) => w.w).join(' '), word: bare(ws[ws.indexOf(dig) + 1]?.w ?? ''), landAt: Math.max(1, rel(x, dig) + 0.2) } }
      else if (/\b(nicht|kein\w*|nie|ohne|falsch|bringt nichts)\b/i.test(text) && ns.length) y = { comp: 'lstamp', vars: { items: ns.slice(0, 3).map((w) => [ws.slice(ws.indexOf(w), ws.indexOf(w) + 3).map((v) => v.w).join(' ').replace(/[,.;:!?]+$/, ''), rel(x, w)]), stamp: /nicht|kein|nie/i.test(text) ? 'NEIN' : 'FALSCH', stampAt: Math.min(x.end - x.start - 1, rel(x, ns.at(-1)) + 0.6), title: '', word: '' } }
      else if (/\b(erst\w*|dann|danach|schritt\w*|zuerst|am ende)\b/i.test(text) && ns.length >= 2) y = { comp: 'lgears', vars: { items: its(3), title: '' } }
      else if (ns.length >= 3) y = { comp: 'lorbit', vars: { center: 'Du', items: its(5), highlight: Math.min(4, ns.length - 1), label: '', title: '' } }
      else y = kinetic(x)
    }
    if (!y) return null
    // a kinetic scene keeps the times of its spoken words (it never runs into the next window: kineticTiming)
    if (y.comp === 'jkinetic') return { ...x, comp: y.comp, start: y.start, end: y.end, vars: y.vars }
    // a structure template's window keeps its length (snappy 2.4 s ...); the old plan stretched every scene to 3.2 s
    return { ...x, comp: y.comp, end: x.fixed ? x.end : Math.max(x.end, x.start + 3.2), vars: y.vars }
  }).filter(Boolean)
  // longer scenes never run into the next one
  out.forEach((x, i) => { const nx = out[i + 1]; if (nx) x.end = Math.min(x.end, nx.start - 0.3) })
  // never more than two of a kind, four kinetic (each one gets another statement design: lib/mgdesign.mjs rankDesigns);
  // a scene over the limit becomes another kind that fits, or is left out
  const count = {}
  const kept = []
  for (const x of out) {
    let y = x
    // kineticCap: with the library on (1.7.2c) every statement becomes another design or a library graphic, no cap
    const cap = (c) => (count[c] ?? 0) >= (c === 'jkinetic' ? kineticCap : 2)
    if (cap(y.comp)) {
      const ns = nouns(inWin(x))
      const alt = [ns.length >= 3 && !cap('lorbit') && { comp: 'lorbit', vars: { center: 'Du', items: ns.slice(0, 5).map((w) => [bare(w.w), rel(x, w)]), highlight: Math.min(4, ns.length - 1), label: '', title: '' } }, ns.length >= 2 && !cap('lgears') && { comp: 'lgears', vars: { items: ns.slice(0, 3).map((w) => [bare(w.w), rel(x, w)]), title: '' } }, !cap('jkinetic') && kinetic({ ...x, end: x.start + 3.2 })].find(Boolean)
      if (!alt) continue
      y = { ...x, ...alt }
    }
    count[y.comp] = (count[y.comp] ?? 0) + 1
    kept.push(y)
  }
  return kept.map((y, i) => ({ ...y, family: 'full', vars: { ...blankTexts(y.comp, y.vars), ...palette, cam: i % 4 } }))
}

/** Text variables of the line scenes whose composition has a made-up default ("Nach 6 Monaten", "Dein System", "Mythen"). */
export const LINE_TEXTS = { lcounter: ['label', 'word'], lstamp: ['title', 'word'], lgears: ['label', 'title'], lorbit: ['label', 'title'], lbars: ['title'], lcurve: ['label', 'word'] }

/** Every text variable a plan does not fill is set empty: a scene shows only spoken words or plan fields, never a default. */
export function blankTexts(comp, vars = {}) {
  const out = { ...vars }
  for (const k of LINE_TEXTS[comp] ?? []) if (out[k] == null) out[k] = ''
  return out
}
