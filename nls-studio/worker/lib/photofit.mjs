// Does the text fit the photo? (Benya 2026-11-30: "POV: die 3 Uhr nachts Business-Idee mit Bro" on a selfie of him
// alone, "da ist nicht mal eine zweite Person zu sehen"). The text asks for things (a second person, night, work,
// travel); a photo fits when its tags (worker/data/slide-photos.json, overlay of new photos) and the faces found in it
// (worker/tools/face_boxes.py) give what the text needs. Hard needs exclude, soft ones rank.

export const DEEP = /\b(träum\w*|traum|träume|schlaf\w*|allein\w*|einsam\w*|niemand|schmerz\w*|opfer\w*|verzicht\w*|kämpf\w*|kampf|stille|zweifel\w*|aufgeben|aufgegeben|verlier\w*|verloren|leid\w*|nachts|dunkel\w*|tränen|vermiss\w*)\b/i
const RULES = [
  // a second person: the bro, friends, "wir"
  { re: /\b(bro|brudi|kumpel|freunde?n?|wir|uns|zusammen)\b/i, minFaces: 2, need: ['bro'], never: ['alone', 'selfie'] },
  { re: /\b(nachts?|uhr nachts|schlaf\w*|abends?|3 uhr)\b/i, prefer: ['night', 'desk', 'laptop', 'calm'] },
  { re: /\b(business|geld|million|chef|connections|outperform\w*|hustle|arbeit\w*|ziele?)\b/i, prefer: ['business', 'laptop', 'desk', 'call', 'phone', 'lifestyle', 'discipline'] },
  { re: /\b(dubai|urlaub|reisen|freiheit|fliegen)\b/i, prefer: ['dubai', 'travel', 'sea', 'hotel', 'pool', 'sunset'] },
  { re: /\b(jung|25)\b/i, prefer: ['young', 'selfie', 'lifestyle'] },
  // a deep line (owner 2026-12-02: "Lieber keinen Schlaf für meine Ziele, anstatt nur von ihnen zu träumen" stood on
  // a bright bathtub photo; "da musst du so ein dunkles Bild von ihm nehmen, damit der Vibe zum Text passt"): a dark,
  // night photo of him, never a bright fun one; viralPicture also measures the photo (needs.dark)
  { re: DEEP, dark: true, need: ['night'], never: ['fun', 'golf', 'pool', 'sea', 'sunrise', 'sunset', 'gift', 'travel'], prefer: ['night', 'calm', 'alone', 'back', 'desk'] },
  { re: /\b(familie)\b/i, prefer: ['family'] },
]
// photos that never carry a viral quote: screenshots and money shots belong to the doubter slideshow
const NEVER_VIRAL = ['screenshot', 'geld', 'dashboard', 'app', 'fuenfstellig', 'verkauf', 'payoff']
// tags that mean he is in the picture even when no face is found (from behind, far away)
const PERSON = ['selfie', 'back', 'alone', 'bro', 'young', 'discipline', 'family']

/** What a text asks of its photo: { minFaces, need (any of), never, prefer }. */
export function photoNeeds(text) {
  const t = String(text ?? '')
  const out = { minFaces: 1, need: [], never: [], prefer: [], dark: false }
  for (const r of RULES) {
    if (!r.re.test(t)) continue
    out.minFaces = Math.max(out.minFaces, r.minFaces ?? 1)
    if (r.dark) out.dark = true
    out.need.push(...(r.need ?? []))
    out.never.push(...(r.never ?? []))
    out.prefer.push(...(r.prefer ?? []))
  }
  return out
}

/** Before the download, from the tags alone: false when the photo surely does not fit. meta may be undefined. */
export function tagsAllow(needs, meta) {
  const tags = meta?.tags ?? []
  if (meta?.skip || meta?.money) return false
  if (tags.some((x) => NEVER_VIRAL.includes(x))) return false
  if (tags.some((x) => needs.never.includes(x))) return false
  return true
}

/** After the face search: the photo fits when it shows enough people (faces, or a tag that says so). */
export function photoFits(needs, meta, faces = []) {
  if (!tagsAllow(needs, meta)) return false
  const tags = meta?.tags ?? []
  const n = faces.length
  // two faces really found: a "bro" tag alone let through a photo with only a hand at the edge (customer test 2026-11-30)
  if (needs.minFaces >= 2) return n >= 2
  return n >= 1 || tags.some((x) => PERSON.includes(x))
}

/** Ranking bonus for soft wishes (0..n). */
export function fitScore(needs, meta) {
  const tags = meta?.tags ?? []
  return needs.prefer.filter((x) => tags.includes(x)).length + needs.need.filter((x) => tags.includes(x)).length * 2
}
