// Words Whisper mishears in these voiceovers (user 2026-11-14: "bei Business sagst du BIS, das macht gar keinen
// Sinn"), found in the cached transcripts: "BIS-Modell" is "Business-Modell", "VU" is the "FYP". And phrases that
// must never be split over two captions ("von A bis Z" gave a lone "Z ERKLÄRT.").

const FIX = [
  [/^BIS(?=-Modell)/, 'Business'],
  [/^Biz(?=-Modell)/i, 'Business'],
  [/^VU([.,!?]?)$/, 'FYP$1'],
  // "kein totes Business-Modell" came out as one word in the Studio transcript
  [/^Todesbiss-?modell/i, 'totes Business-Modell'],
  [/^(Biss|Bis|Bisnes|Bissnes|Biznes)-?modell/i, 'Business-Modell'],
  // 2026-11-14 test renders: "Toten-Bistens-Modell" on a caption, "VORHERFAHRUNG" as a big title
  [/^Toten-?Bistens-?modell/i, 'totes Business-Modell'],
  [/^Tod(e)?s-?business(-?modell)?/i, 'totes Business-Modell'],
  [/^Vorherfahrung/i, 'Vorerfahrung'],
  // 1.7.2c (the 1.7.2b test take): "High-Ticket Sales" heard as "Heitige Sales"; never "heutige" (a real word)
  [/^(Heitige|Heitiket|Haitiket|Hightiget|Heiticket|Hai-?Ticket)(?=[.,!?]?$)/i, 'High-Ticket'],
]
// a word misheard only after a given word: "kommentiert das Wort gilt" is "das Wort Skill"
// 1.7.3 (take IMG_5048): "High-Ticket Sales" heard as "High-Ticket Zelt"
const AFTER = [[/^wort$/i, /^gilt([.,!?]?)$/i, 'Skill$1'], [/^highticket$/i, /^(Zelt|Zelts|Seltz|Selz|Sells)([.,!?]?)$/i, 'Sales$2']]
// several words that stay one caption unit
const KEEP = [[/^A$/, /^bis$/i, /^Z[.,!?]?$/]]

/** Fixed words ([{w, s, e}]), same timing; kept phrases become one word. */
export function fixWords(words) {
  const out = []
  for (let i = 0; i < words.length; i++) {
    const keep = KEEP.find((k) => k.every((re, j) => words[i + j] && re.test(words[i + j].w)))
    if (keep) {
      const part = words.slice(i, i + keep.length)
      out.push({ ...part[0], w: part.map((x) => x.w).join(' '), e: part.at(-1).e })
      i += keep.length - 1
      continue
    }
    let w = words[i].w
    for (const [re, to] of FIX) w = w.replace(re, to)
    for (const [prev, re, to] of AFTER) if (i > 0 && prev.test(String(words[i - 1].w).replace(/[^\p{L}]/gu, ''))) w = w.replace(re, to)
    out.push(w === words[i].w ? words[i] : { ...words[i], w })
  }
  return out
}

/** The same fixes on a sentence's text ("dieses BIS-Modell" -> "dieses Business-Modell"). */
export const fixText = (text) => {
  const parts = String(text).split(/(\s+)/)
  let prev = ''
  return parts
    .map((t) => {
      if (/^\s+$/.test(t) || !t) return t
      let x = FIX.reduce((y, [re, to]) => y.replace(re, to), t)
      for (const [p, re, to] of AFTER) if (p.test(prev)) x = x.replace(re, to)
      prev = t.replace(/[^\p{L}]/gu, '')
      return x
    })
    .join('')
}

// ------------------------------------------------------------------ clean words for graphics (1.7.2c)
// A graphic shows only real words of a whole spoken clause (owner 2026-11-29: "Heitige", "Boah", "Traum" stood alone in
// the templates). There is no dictionary in the program: an odd word is what Whisper leaves when it hears a word wrong
// (letters and digits in one token "4U", a split-off part "-Click", a stretch of consonants), the known mishearings
// above are fixed before, interjections are no content.
export const INTERJECTION = /^(boah|boa|digga|diggah|digger|ey|eh|äh|ähm|hm|hmm|okay|ok|oh|wow|krass|alter|bruder|bro|na|naja|nee|hey|yo|uff|ach|achso|ja|so|leute|tja|jo)$/i
const bareW = (w) => String(w ?? '').replace(/[^\p{L}\p{N}-]/gu, '')
/** True for a token no graphic may show on its own or inside an item. */
export function oddWord(w) {
  const raw = String(w ?? '').trim()
  const b = bareW(raw)
  if (!b) return true
  if (/^-/.test(raw) || /^-/.test(b)) return true // a part split off its word ("-Click", "-500€")
  if (/\p{L}/u.test(b) && /\d/.test(b) && !/^\d+(er|x|k|h)$/i.test(b)) return true // "4U"
  if (/[bcdfghjklmnpqrstvwxzß]{5,}/i.test(b.replace(/sch/gi, 's'))) return true // no German word stacks 5 consonants
  if (/^(heitige|heitiket|haitiket|hightiget)$/i.test(b)) return true
  return false
}
/** Whisper splits amounts: "50" ".000€." and "4" "-500€" are one amount each ([{w, s, e}] -> joined words). */
export function joinNumbers(words) {
  const out = []
  for (const w of words) {
    const prev = out.at(-1)
    if (prev && /\d$/.test(String(prev.w)) && /^[.,-]\d/.test(String(w.w))) out[out.length - 1] = { ...prev, w: prev.w + w.w, e: w.e ?? prev.e }
    else out.push(w)
  }
  return out
}
/** True when the text names a small amount of money (under 1000 €, a range like "4-500 €") or an hourly one: never a
 * graphic, it reads as income (owner 1.7.2). */
export function smallMoney(text) {
  const t = String(text ?? '').replace(/(\d)\s+([.,]\d{3})/g, '$1$2').replace(/(\d)\s*-\s*(\d)/g, '$1-$2')
  if (/(\d|euro|€).{0,12}(pro|die|je|in der)\s+stunde|stundenlohn|€\s*\/\s*h\b/i.test(t)) return true
  // an amount said in words: "ein paar Hundert Euro", "zweihundert Euro" (1.7.3 at 5 fps)
  if (/hundert\s*(euro|€)/i.test(t)) return true
  for (const m of t.matchAll(/(\d[\d.,]*)(?:-(\d[\d.,]*))?\s*(k\b)?\s*(€|euro\b)/gi)) {
    const v = Number(String(m[2] ?? m[1]).replace(/[.,](?=\d{3}\b)/g, '').replace(',', '.')) * (m[3] ? 1000 : 1)
    if (Number.isFinite(v) && v < 1000) return true
  }
  return false
}

/** A clause as a graphic may show it: fixed words, leading interjections dropped, trailing punctuation off; null when an
 * odd word is in it or fewer than `min` words remain. */
export function cleanClause(text, { min = 1, max = 7 } = {}) {
  let ws = joinNumbers(fixWords(String(text ?? '').split(/\s+/).filter(Boolean).map((w) => ({ w })))).map((x) => x.w)
  while (ws.length && INTERJECTION.test(bareW(ws[0]).replace(/-/g, ''))) ws = ws.slice(1)
  ws = ws.map((w) => w.replace(/^[„“"'(]+|[.,!?;:…„“"')]+$/g, '')).filter(Boolean)
  if (ws.length < min || ws.length > max || ws.some(oddWord) || smallMoney(ws.join(' '))) return null
  if (ws.every((w) => INTERJECTION.test(bareW(w)))) return null
  // a question keeps its mark (the question template reads it)
  return ws.join(' ') + (/\?["“']?\s*$/.test(String(text)) ? '?' : '')
}
