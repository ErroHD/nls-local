// The camera rig (owner 2026-12-01: "Videos sind immer gleich, die Motion Graphics hast du nur kopiert, 1-2 Sachen und
// die Farbe geändert ... es soll KOMPLETT was anderes sein, mit Kamerafahrten, Keyframes, Kamerabewegungen").
// Every graphic picked here becomes a 3D world with a keyframed camera (scene mograph/compositions/mgcam.html, runtime
// mograph/library/camrig.js). Seven grammars that MOVE differently, not colour variants of one card:
//   tunnel  forward flight through planes in depth        track   sideways tracking shot along a rail
//   crane   crane down a tilted sheet, tilt up, pull back orbit   the world turns on a ring, items swing to the front
//   reveal  extreme close-up pulled out to the whole      iso     isometric stage, blocks rise, camera orbits to front
//   portal  flight through a hole into the next statement
// Rules: inside a video never the same grammar twice in a row and at least 3 different ones (when 3 graphics fit);
// across videos the grammars of the customer's last video come last. Texts are the insert's own slots (said words).
import { rng } from './broll.mjs'
import { contentKind, moneyRisk, openEnd, slotsOf } from './mglib.mjs'

const short = (t, n) => String(t ?? '').trim().length > 0 && String(t).trim().length <= n
const nWords = (t) => String(t ?? '').split(/\s+/).filter(Boolean).length
const items = (s) => (Array.isArray(s?.items) ? s.items.filter(Boolean) : [])
const hasNum = (s) => s?.value != null && Number.isFinite(Number(s.value)) && String(s.unit ?? '').trim() !== ''
// key words only now (see keyWords): one word is enough for every grammar
const phraseOk = (s, min = 1, max = 12) => { const n = nWords(s?.phrase || s?.word); return n >= 1 && n <= max }

// owner 2026-12-03 (reference "schick das an Claude"): a graphic never mirrors the sentence 1:1, "kein halben Roman",
// "nur Stichpunkte": a statement / question shows its key words only (nouns, numbers; at most 3), a graphic whose
// sentence has none is left out (the picture carries that moment)
const NOT_KEY = /^(ich|du|er|sie|es|wir|ihr|man|der|die|das|den|dem|des|ein|eine|einen|einem|einer|und|oder|aber|sondern|denn|doch|nur|einfach|alles|ganze|ganzen|wirklich|immer|halt|mal|so|ja|nein|nicht|kein|keine|auch|noch|schon|dann|wenn|weil|dass|mit|von|zu|zum|zur|für|auf|in|im|an|am|bei|aus|nach|über|unter|vor|wie|was|wer|hier|da|jetzt|heute|Leute|Dinge|Sachen|Mal|Zeit|schau|guck|stell|lass|mach|geh|komm|ganze|glaub|weißt|denk)$/i
// Key words are one piece of what he said, in his order (owner 2026-12-03: "Umfeld Leuten" made no sense): the noun
// (or number) with the words that describe it right before it ("großes Umfeld", "80.000 €"), never words picked from
// all over the sentence. The first word of a sentence is capitalised anyway, so it counts as a noun only with a number.
const DET = /^(irgendwie|eigentlich|ohne|null|nie|manche|viele|alle|jeder|jede|jedes|dieser|diese|dieses|deswegen|deshalb|also|heutzutage|früher|damals|irgendwann|mittlerweile|sehr|so|zu|mehr|weniger|meine|mein|meinen|deine|dein|seine|sein|unsere|eure)$/i
export function keyWords(text, max = 3) {
  const toks = String(text ?? '').split(/\s+/).map((raw) => raw.replace(/^[„"'(]+|[.,!?;:“"')]+$/g, '')).filter(Boolean)
  const isHead = (w, i) => /\d/.test(w) || (/^\p{Lu}/u.test(w) && i > 0 && !NOT_KEY.test(w) && !DET.test(w))
  // a describing word before the noun is inflected ("großes", "kostenlose", "erfolgreichen"); helper verbs and
  // participles are no description ("habe Videos", "gepostet")
  const VERB = /^(habe|hab|hat|haben|hatte|hatten|bin|bist|ist|sind|war|waren|wird|werde|werden|kann|kannst|muss|musst|will|willst|soll|gibt|geht|mache|macht|gehe|sage|liege|stelle|zeige|schicke|bekomme|nehme|brauche)$/i
  const isMod = (w) => /\d/.test(w) || (/^\p{Ll}/u.test(w) && !NOT_KEY.test(w) && !DET.test(w) && !VERB.test(w) && !/^ge\p{Ll}+(t|en)$/u.test(w) && /(e|en|er|es|em)$/.test(w) && w.length > 3) || w === '€' || w === '%'
  let best = null
  toks.forEach((w, i) => {
    if (!isHead(w, i)) return
    let a = i
    while (a > 0 && i - a + 1 < max && isMod(toks[a - 1])) a--
    let e = i
    if (toks[e + 1] && /^(€|%|euro|eur|k)$/i.test(toks[e + 1])) e++
    const span = toks.slice(a, e + 1)
    // "kein Startkapital" never loses its "kein" (that would say the opposite); a filler in between goes
    const NEG = /^(kein|keine|keinen|keiner|keinem|ohne|nie|null|nicht)$/i
    const neg = NEG.test(toks[a - 1] ?? '') ? toks[a - 1] : /^(irgendwie|wirklich|eigentlich|so|mal|einfach)$/i.test(toks[a - 1] ?? '') && NEG.test(toks[a - 2] ?? '') ? toks[a - 2] : null
    if (neg) span.unshift(neg)
    const score = span.length + (/\d.*(€|%|k\b|euro)|\d{3,}/i.test(span.join(' ')) ? 2 : 0) // an amount, not a bare age
    if (!best || score > best.score) best = { score, text: span.join(' ') }
  })
  return best ? best.text : ''
}
const keyed = (k, s) => {
  if (!s) return s
  const t = { ...s }
  if (t.phrase && (k === 'statement' || k === 'question')) t.phrase = keyWords(t.phrase)
  // an item is its key words, or the whole short item; a long item without key words goes (no cut-off "haben dann")
  if (Array.isArray(t.items)) t.items = t.items.map((x) => keyWords(x) || (String(x).trim().split(/\s+/).length <= 4 ? String(x).trim() : '')).filter(Boolean)
  return t
}

/** Each grammar: the content kinds it can show and whether the slots suffice. */
export const GRAMMARS = {
  tunnel: { kinds: ['statement', 'question', 'steps', 'negation', 'number', 'growth', 'call'], ok: (k, s) => (k === 'number' || k === 'growth' ? hasNum(s) : k === 'steps' || k === 'negation' ? items(s).length >= 2 : k === 'call' ? short(s.word || s.phrase, 30) : phraseOk(s, 2, 12)) },
  track: { kinds: ['steps', 'negation', 'statement', 'question', 'comparison', 'number', 'growth'], ok: (k, s) => (k === 'number' || k === 'growth' ? hasNum(s) : k === 'comparison' ? !!(s.a && s.b) : k === 'steps' || k === 'negation' ? items(s).length >= 2 : phraseOk(s, 3, 12)) },
  crane: { kinds: ['steps', 'negation', 'statement', 'comparison'], ok: (k, s) => (k === 'comparison' ? !!(s.a && s.b) : k === 'statement' ? phraseOk(s, 4, 12) : items(s).length >= 2) },
  orbit: { kinds: ['comparison', 'steps', 'statement', 'question', 'number', 'growth'], ok: (k, s) => (k === 'number' || k === 'growth' ? hasNum(s) && short(s.label || s.word, 24) : k === 'comparison' ? !!(s.a && s.b) && short(s.a.t, 22) && short(s.b.t, 22) : k === 'steps' ? items(s).length >= 2 && items(s).length <= 4 && items(s).every((t) => short(t, 22)) : phraseOk(s, 2, 8)) },
  reveal: { kinds: ['number', 'growth', 'statement', 'question', 'call'], ok: (k, s) => (k === 'number' || k === 'growth' ? hasNum(s) : k === 'call' ? short(s.word || s.phrase, 24) : phraseOk(s, 2, 9)) },
  iso: { kinds: ['steps', 'comparison'], ok: (k, s) => (k === 'comparison' ? !!(s.a && s.b) && short(s.a.t, 14) && short(s.b.t, 14) : items(s).length >= 2 && items(s).length <= 4 && items(s).every((t) => short(t, 14))) },
  portal: { kinds: ['comparison', 'statement', 'question', 'number', 'call'], ok: (k, s) => (k === 'number' ? hasNum(s) && short(s.label || s.word, 24) : k === 'comparison' ? !!(s.a && s.b) : k === 'call' ? short(s.word, 24) && short(s.label, 30) && s.label.toLowerCase() !== s.word.toLowerCase() : phraseOk(s, 3, 10)) },
}
export const GRAMMAR_NAMES = Object.keys(GRAMMARS)
export const SCENE = 'mgcam'

/** The grammars that can show this insert. */
export function fitting(kind, slots) {
  if (!kind || !slots) return []
  return GRAMMAR_NAMES.filter((g) => GRAMMARS[g].kinds.includes(kind) && GRAMMARS[g].ok(kind, slots))
}

const THEME_KEYS = ['bg', 'bg2', 'ink', 'dim', 'accent', 'accent2', 'mgDisplay', 'mgBody', 'mgStroke', 'mgGlow', 'mgTheme', 'hues']
// scenes that keep their own design: the comment end card, the money card, the reference templates and sequences
const KEEP = new Set(['kommentar', 'search', 'number', 'mgtpl', 'mgseq', SCENE])

/**
 * Turns a share of a video's graphics into camera-rig graphics. `recent` = the grammar lists of the customer's last
 * videos (oldest first). Returns { inserts, grammars (in order), log }.
 */
export function mixCamera(inserts, { seed = 1, recent = [], share = null, palette = null, prefer = null } = {}) {
  const r = rng((seed >>> 0) ^ 0x7c4a1)
  const shareV = share ?? (Number(process.env.MG_CAM_SHARE) || 1) // Benya 2026-12-01: every graphic that fits is a camera world
  const lastVideo = new Set(recent.at(-1) ?? [])
  const older = new Set((recent.slice(-3, -1) ?? []).flat())
  const used = []
  const out = []
  const log = []
  let prev = null
  // the order the grammars are offered in this video: a seeded shuffle, last video's grammars at the end
  const order = [...GRAMMAR_NAMES].map((g) => ({ g, k: r() + (lastVideo.has(g) ? 2 : 0) + (older.has(g) ? 0.6 : 0) })).sort((a, b) => a.k - b.k).map((x) => x.g)
  inserts.forEach((x, i) => {
    // planner windows carry no type (only the rule-made ones say hfInsert): every scene with a comp counts
    const kind = x.comp && (x.type == null || x.type === 'hfInsert') && !KEEP.has(x.comp) && !x.fixedComp ? contentKind(x) : null
    const raw = kind ? slotsOf(x) : null
    const slots = kind ? keyed(kind, raw) : null
    // a statement without a single key word: no graphic at all (never the sentence again as text)
    // the opening graphic stays (customer rule: a graphic in the first 2.75 s), as the short spoken clause it is
    if (slots && (kind === 'statement' || kind === 'question') && !slots.phrase) {
      if (x.start <= 2.75) { out.push(x); log.push(`Einstieg ohne Stichwort bleibt@${x.start}`) } else log.push(`ohne Stichwort weg@${x.start}`)
      prev = null
      return
    }
    // nothing that reads wrong: a broken number in a phrase ("von 10.20"), a small or hourly amount as income
    const broken = raw && /(^|[^\d.])\d+\.\d{1,2}(?![\d.])/.test(`${raw.phrase ?? ''} ${(raw.items ?? []).join(' ')}`)
    // a text that stops mid-clause never becomes a camera graphic (Benya 2026-12-01)
    const cut = raw && [raw.phrase, ...(raw.items ?? [])].filter(Boolean).some(openEnd)
    const fit = broken || cut || (slots && moneyRisk(slots)) ? [] : fitting(kind, slots).filter((g) => g !== prev)
    if (!fit.length || x.end - x.start < 2 || r() > shareV) { out.push(x); prev = null; return }
    const inVideo = new Set(used)
    // the editing style's grammars first (lib/editstyle.mjs), the others only to keep 3 different ones
    const pref = (g) => (!prefer?.length ? 0 : prefer.includes(g) ? prefer.indexOf(g) * 0.25 : 1.6)
    const score = (g) => (inVideo.has(g) ? 3 : 0) + order.indexOf(g) * 0.35 + pref(g) + r() * 0.5
    const g = fit.sort((a, b) => score(a) - score(b))[0]
    used.push(g)
    prev = g
    const v = Math.floor(r() * 28)
    const vars = { ...(palette ?? {}), ...Object.fromEntries(THEME_KEYS.filter((k) => x.vars?.[k] != null).map((k) => [k, x.vars[k]])), dur: Math.round((x.end - x.start) * 100) / 100, camrig: { g, k: kind, s: (seed + i * 7919) >>> 0, v }, slots }
    out.push({ ...x, base: x.base ?? x.comp, comp: SCENE, lib: undefined, vars })
    log.push(`${g}@${x.start}`)
  })
  return { inserts: out, grammars: used, log }
}
