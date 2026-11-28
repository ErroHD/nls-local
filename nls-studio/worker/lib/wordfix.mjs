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
]
// a word misheard only after a given word: "kommentiert das Wort gilt" is "das Wort Skill"
const AFTER = [[/^wort$/i, /^gilt([.,!?]?)$/i, 'Skill$1']]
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
