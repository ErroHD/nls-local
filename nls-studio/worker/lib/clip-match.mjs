// Clip choice by what is said (user 2026-11-08: "die Clips passen nicht"). Every library clip has content
// tags from looking at it (data/clip-scenes.json); clips where he talks into the camera, Snapchat clips with
// burned-in text and black clips are excluded from storytelling: lips that do not match the voiceover and
// foreign text under our captions read as broken.
import { readFileSync } from 'node:fs'
import { overlayStamp, withOverlay } from './data-overlay.mjs'
import { aboutOthers } from './topics.mjs'

const FILE = new URL('../data/clip-scenes.json', import.meta.url)
let cache = null
let cacheStamp = 0
export function loadScenes(file = FILE) {
  // material updates add entries for new clips (data-overlay.mjs); only the shipped file when one is passed
  const stamp = file === FILE ? overlayStamp('clip-scenes.json') : 0
  if (!cache || stamp !== cacheStamp) {
    const base = JSON.parse(readFileSync(file, 'utf8'))
    cache = file === FILE ? withOverlay('clip-scenes.json', base) : base
    cacheStamp = stamp
  }
  return cache
}

/** basename -> { tags } | { exclude }. Keys are the clips-nls basenames ("<driveId>__<name>"); the bare
 *  name after "__" and the drive id also resolve. */
// Erik's rule (docs/STIL.md): nothing with partying (club, drinks, cigar), the persona is a disciplined businessman
const PARTY = new Set(['feiern', 'champagner', 'shisha', 'club', 'party', 'zigarre'])
export const isParty = (tags) => (tags || []).some((t) => PARTY.has(t))

export function sceneOf(name, scenes = loadScenes()) {
  if (scenes[name]) return scenes[name]
  for (const [k, v] of Object.entries(scenes)) {
    const [id, bare] = k.split('__')
    if (bare === name || id === name || name.endsWith('__' + bare) || name.startsWith(id + '__')) return v
  }
  return null
}

// what the words ask for, strongest first
const WANT = [
  // money said as a size ("fünfstellig im Monat", "10.000 Euro"): the dashboard / app that shows it (Erik)
  [/(fünfstellig|sechsstellig|vierstellig|[4-7]-stellig|\d{1,3}\.\d{3}|\d+ ?k\b|tausend|umsatz|im monat verdien|verdiene .* im monat)/i, ['fuenfstellig', 'dashboard', 'umsatz', 'verkauf', 'geld']],
  // the old self: young clips, never the luxury ones (Erik: "alte Clips nur, wo die Audio über das frühere Leben spricht")
  [/(alte[sn]? ich|früher|damals|als ich angefangen|vor (einem|zwei|drei) jahren|mein altes leben|schule|minijob|ausbildung|keine ahnung hatte)/i, ['vergangenheit', 'jung', 'frust']],
  [/\b(kein(en)? geld|pleite|schulden|früher|damals|als ich \d+|schule|ausbildung|chef|9 ?to ?5|job|eltern|zocken|keine ahnung|verzweifel|depress|allein)/i, ['vergangenheit', 'frust', 'jung', 'nachdenken']],
  [/(scam|betrug|fake|gurus?|typen|kurse?|trading|krypto|bitcoin|youtube|tiktok|insta|scroll|videos?)/i, ['handy', 'scrollen', 'nacht', 'bildschirm']],
  [/(verkauf|verkäufe|provision|kunde|kunden|abschluss|sales|closing|high ticket)/i, ['verkauf', 'benachrichtigung', 'geld', 'handy', 'business']],
  // money said as lack ("kein Geld", "nichts verdient") is the old life, never a sales screen
  [/(€|euro|(?<!kein(en)? )geld|(?<!nichts )verdien|umsatz|einnahm|\d+ ?k\b|tausend|million|reich|monat)/i, ['geld', 'umsatz', 'dashboard', 'bargeld', 'verkauf', 'luxus']],
  [/(laptop|computer|online|internet|business|arbeit|arbeite|gespräch|call|marketing|skill|system|anleitung|lernen|gelernt)/i, ['business', 'laptop', 'dashboard', 'bildschirm', 'arbeit-ueberall']],
  [/(handy|nachricht|whatsapp|kommentier|link|schreib)/i, ['handy', 'app']],
  [/(auto|fahr|ferrari|lambo|mercedes|porsche)/i, ['auto', 'fahren', 'traum']],
  [/(dubai|reise|urlaub|welt|flug|land|meer|strand)/i, ['dubai', 'reisen', 'urlaub', 'meer', 'aussicht']],
  [/(frei|freiheit|zeit|traum|leben|ortsunabhängig|überall)/i, ['freiheit', 'meer', 'sonnenuntergang', 'traum', 'luxus', 'aussicht']],
  [/(familie|mama|mutter|papa|vater|bruder|schwester)/i, ['familie']],
  [/(feier|party|freunde|jungs)/i, ['feiern', 'freunde']],
  [/(gym|disziplin|training|hart|durchziehen|aufgeben)/i, ['gym', 'disziplin']],
  [/(denk|frag|überleg|warum|ehrlich|wirklich|glaub|zweifel)/i, ['nachdenken', 'aussicht', 'abend']],
]
const CALM = ['aussicht', 'gehen', 'abend', 'luxus', 'dubai', 'hotel']

// his success on screen: never while he talks about scammers and gurus (topics.mjs aboutOthers)
export const FLEX = new Set(['luxus', 'auto', 'fahren', 'ferrari', 'cockpit', 'geld', 'bargeld', 'scheine', 'fuenfstellig', 'dashboard', 'umsatz', 'verkauf', 'benachrichtigung', 'app', 'sperrbildschirm', 'erfolg', 'traum', 'lifestyle', 'dubai', 'hotel', 'pool', 'whirlpool', 'jetski', 'boot', 'golf', 'shopping', 'mall', 'flugzeug', 'urlaub', 'reisen', 'lounge', 'strand', 'meer', 'restaurant', 'quad', 'abenteuer'])
const OTHERS_WANT = [['handy', 3], ['scrollen', 2.85], ['bildschirm', 2.7], ['nacht', 2.4], ['nachdenken', 2.2], ['gehen', 1.5], ['strasse', 1.2]]
/** True when a clip may not stand under the text (his lifestyle under talk about scammers). */
export const clashes = (tags, text) => aboutOthers(text) && (tags || []).some((t) => FLEX.has(t))

/** Tags the text asks for, weighted (first rule that matches weighs most). */
export function wantedTags(text) {
  if (aboutOthers(text)) return new Map(OTHERS_WANT)
  const w = new Map()
  let rank = 0
  for (const [re, tags] of WANT) {
    if (!re.test(text)) continue
    const weight = Math.max(1, 4 - rank++)
    tags.forEach((t, i) => w.set(t, Math.max(w.get(t) ?? 0, weight - i * 0.15)))
  }
  if (!w.size) CALM.forEach((t) => w.set(t, 0.6))
  return w
}

/** True when the text names something a clip can show (not just the calm fallback). */
export const hasTopic = (text) => WANT.some(([re]) => re.test(text))

/** How well a clip's tags fit the wanted tags (0 = nothing in common). */
export function fitScore(tags, want) {
  let s = 0
  for (const t of tags || []) s += want.get(t) ?? 0
  return s
}
