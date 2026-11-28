// What a spoken sentence is about, so Just Cut can cut to a matching clip.
// Order matters: the first matching topic wins (money is the strongest visual cue).
const TOPICS = [
  ['geld', [/\d[\d.,]*\s*(€|euro|k\b|tausend)/i, /\b(euro|€|geld|verdien\w*|umsatz|provision|konto|gehalt|cash|kohle|einnahmen|zahlung)\b/i]],
  ['vergangenheit', [/\b(früher|damals|vorher|früher mal|altes leben|war ich|hatte ich|ausbildung|azubi|schule|9 ?to ?5|nine to five|alter job)\b/i]],
  ['luxus', [/\b(auto|lambo|ferrari|mercedes|porsche|uhr|rolex|hotel|villa|dubai|luxus|jetski|yacht|pool)\b/i]],
  ['reisen', [/\b(reise\w*|urlaub|flug|flughafen|ortsunabhängig|weltweit|strand|meer|überall)\b/i]],
  ['arbeit', [/\b(laptop|call\w*|kunden?|setting|closing|closer|setter|termin\w*|arbeit\w*|business|vertrieb|sales)\b/i]],
  ['mindset', [/\b(disziplin|ziel\w*|zukunft|mindset|ehrlich|träum\w*|aufgeben|durchziehen|fokus|glaub\w*)\b/i]],
]

/** @returns {string|null} category name or null for a neutral sentence */
export function topicOf(sentence) {
  const s = String(sentence || '')
  for (const [topic, patterns] of TOPICS) if (patterns.some((p) => p.test(s))) return topic
  return null
}
