// The doubter slideshow ("Zweifler"), from Benya's reference "Bei slideshows" and his voice note (2026-11-23):
// "Ganz simpel", 3 or 4 slides with very short lines, a workplace scene, a viral sound, hard cuts.
//   1. 🗣️ a colleague / the boss / a friend at work: „Bro komm, die Pause ist vorbei …“  (the catchiest photo)
//   2. the answer, the flex: „Nein Bro, ich verdiene in der Woche, was ihr im Jahr verdient.“
//   3. the proof: a money photo (dashboard, sale, revenue on the phone) with no words, at most •••
//   4. the CTA with START
// The short form (every third story) leaves out slide 3 and puts the answer itself on the money photo.
// Customer rules: working people only, never pupils, students or trainees (no Schule, Uni, Ausbildung, Azubi,
// Prüfung), the business is always "High-Ticket Sales", every slide centred (only a face pushes the text), big text,
// no "Folg für Part 2". No earnings figures in the text: the photo shows the money.
import { readFileSync } from 'node:fs'
import { rng } from './broll.mjs'
import { othersOf } from './unique.mjs'
import { overlayStamp, withOverlay } from './data-overlay.mjs'
const SLIDE_PHOTOS = new URL('../data/slide-photos.json', import.meta.url)

export const FAMILY = 'doubter'
/** The proof slide: the money photo speaks, no words (sometimes the reference's •••). */
export const BEATS = ['', '•••']
/** Font size / width: bigger than the bank slideshows (0.047), customer: "die Schrift muss groß sein". */
export const DOUBTER_SIZE = 0.056
/** Every slideshow order is a doubter slideshow (Benya: "alle unsere Slideshows sind so aufgebaut"; owner 2026-12-05:
 *  the other texts were "kacke"). The bank only when the folder has no money photo. */
export const DOUBTER_EVERY = 1

// group: who is talking, so the answer fits them (peer: "Bro … ihr", boss: "Sie")
export const QUOTES = [
  { id: 'pause-vorbei', who: 'Kollege', group: 'peer', text: 'Bro komm, die Pause ist vorbei,\nwir müssen weiterarbeiten.' },
  { id: 'pause-handy', who: 'Kollege', group: 'peer', text: 'Bro, leg das Handy weg,\ndie Pause ist um.' },
  { id: 'schicht', who: 'Kollege', group: 'peer', text: 'Bro, die Schicht fängt an,\nkomm jetzt.' },
  { id: 'feierabend', who: 'Kollege', group: 'peer', text: 'Bro, nur noch sechs Stunden\nbis Feierabend.' },
  { id: 'montag', who: 'Kollege', group: 'peer', text: 'Bro, schon wieder Montag.\nNoch 40 Jahre so.' },
  { id: 'pausenraum', who: 'Kollegen', group: 'peer', text: 'Was machst du da die ganze Pause\nam Handy, Bro?' },
  { id: 'scam', who: 'Kumpel', group: 'peer', text: 'Bro, High-Ticket Sales\nist doch Scam.' },
  { id: 'online-zeug', who: 'Kollege', group: 'peer', text: 'Bro, das Online-Zeug\nklappt doch eh nie.' },
  { id: 'ueberstunden', who: 'Chef', group: 'boss', text: 'Heute machst du\nwieder Überstunden.' },
  { id: 'samstag', who: 'Chef', group: 'boss', text: 'Am Samstag kommst du\nauch, oder?' },
  { id: 'sei-froh', who: 'Chef', group: 'boss', text: 'Sei froh, dass du\nüberhaupt einen Job hast.' },
  { id: 'urlaub', who: 'Chef', group: 'boss', text: 'Urlaub?\nVielleicht nächstes Jahr.' },
  { id: 'gehalt', who: 'Chef', group: 'boss', text: 'Mehr Gehalt?\nDa muss ich erst nachfragen.' },
  { id: 'pause-zu-lang', who: 'Chef', group: 'boss', text: 'Deine Pause war\nfünf Minuten zu lang.' },
  // 2026-12-05: more lines in the same workplace shape, so hundreds of installs don't post the same ones
  { id: 'handy-schon-wieder', who: 'Kollege', group: 'peer', text: 'Bro, wieso hängst du\nschon wieder am Handy?' },
  { id: 'grinsen', who: 'Kollege', group: 'peer', text: 'Bro, warum grinst du\ndie ganze Zeit aufs Handy?' },
  { id: 'chef-sucht', who: 'Kollege', group: 'peer', text: 'Bro, der Chef sucht dich.\nDu warst zu lange weg.' },
  { id: 'traeumen', who: 'Kollege', group: 'peer', text: 'Bro, hör auf zu träumen\nund pack mit an.' },
  { id: 'sicher', who: 'Kollege', group: 'peer', text: 'Bro, bleib lieber hier.\nDas ist wenigstens sicher.' },
  { id: 'rente', who: 'Kollege', group: 'peer', text: 'Bro, nur noch 35 Jahre\nbis zur Rente.' },
  { id: 'fake', who: 'Kumpel', group: 'peer', text: 'Bro, das mit dem Online-Geld\nist doch alles Fake.' },
  { id: 'wer-schreibt', who: 'Kollege', group: 'peer', text: 'Bro, wer schreibt dir\ndie ganze Zeit?' },
  { id: 'fruehschicht', who: 'Kollege', group: 'peer', text: 'Bro, morgen wieder\nFrühschicht um 6.' },
  { id: 'handy-chef', who: 'Chef', group: 'boss', text: 'Handy weg.\nHier wird gearbeitet.' },
  { id: 'einspringen', who: 'Chef', group: 'boss', text: 'Kannst du am Sonntag\neinspringen?' },
  { id: 'leistung', who: 'Chef', group: 'boss', text: 'Wir müssen mal über\ndeine Leistung reden.' },
  { id: 'abgelehnt', who: 'Chef', group: 'boss', text: 'Dein Urlaubsantrag\nist abgelehnt.' },
  { id: 'gut-gelaunt', who: 'Chef', group: 'boss', text: 'Warum bist du in letzter Zeit\nso gut gelaunt?' },
]

// groups: whose line this answers; '*' answers anyone
export const FLEXES = [
  { id: 'woche-jahr', groups: ['peer'], text: 'Nein Bro, ich verdiene in der Woche,\nwas ihr im Jahr verdient.' },
  { id: 'monat-jahr', groups: ['peer'], text: 'Nein Bro, ich mache im Monat,\nwas ihr im Jahr macht.' },
  { id: 'tag-monat', groups: ['peer'], text: 'Nein Bro, ich verdiene am Tag,\nwas ihr im Monat verdient.' },
  { id: 'woche-die-jahr', groups: ['peer'], text: 'Nein Bro, ich mache in der Woche mehr\nals die hier im Jahr.' },
  { id: 'hts-woche-jahr', groups: ['peer'], text: 'Nein Bro. High-Ticket Sales bringt mir\nin der Woche, was ihr im Jahr verdient.' },
  { id: 'chef-woche-monat', groups: ['boss'], text: 'Nein, ich verdiene in der Woche,\nwas Sie mir im Monat zahlen.' },
  { id: 'chef-monat-jahr', groups: ['boss'], text: 'Nein, ich mache im Monat,\nwas Sie mir im Jahr zahlen.' },
  { id: 'chef-tag-woche', groups: ['boss'], text: 'Nein, ich verdiene am Tag,\nwas Sie mir in der Woche zahlen.' },
  { id: 'kuendige', groups: ['*'], text: 'Ich kündige.\nIch mache in der Woche,\nwas ich hier im Jahr bekomme.' },
  { id: 'nicht-mehr-lange', groups: ['*'], text: 'Nicht mehr lange.\nIch verdiene im Monat,\nwas ich hier im Jahr bekomme.' },
  { id: 'abschluss', groups: ['peer'], text: 'Lass mich kurz, Bro.\nIch hab gerade einen Kunden\nabgeschlossen.' },
  { id: 'letzter-monat', groups: ['peer'], text: 'Genieß es, Bro.\nDas ist mein letzter Monat hier.' },
  { id: 'handy-zahlt', groups: ['peer'], text: 'Bro, mein Handy zahlt mir mehr\nals diese ganze Schicht.' },
  { id: 'ein-call', groups: ['peer'], text: 'Bro, ein Call am Handy bringt mir\nmehr als die ganze Woche hier.' },
  { id: 'kuendigungsfrist', groups: ['peer'], text: 'Bro, ich bin nur noch hier,\nbis meine Kündigungsfrist um ist.' },
  { id: 'chef-kuendigung', groups: ['boss'], text: 'Kein Problem.\nMeine Kündigung liegt eh schon\nauf Ihrem Tisch.' },
  { id: 'chef-ein-abschluss', groups: ['boss'], text: 'Ein Abschluss am Handy bringt mir\nmehr, als Sie mir im Monat zahlen.' },
  { id: 'hts-nebenbei', groups: ['*'], text: 'Ich mache nebenbei High-Ticket Sales.\nBald nicht mehr nebenbei.' },
  { id: 'laecheln', groups: ['*'], text: 'Ich lächle nur.\nDie wissen noch nichts davon.' },
]
/** Apple emoji after the answer now and then (owner 2026-12-05: Apple's artwork, not the font's). */
export const FLEX_EMOJI = ['', '', '', ' 🤫', ' 😂']

// START is the keyword (Benya: „Schreib START für meine kostenlose Anleitung“)
export const CTAS = [
  { id: 'anleitung', w: 3, text: 'Schreib „START“ für meine\nkostenlose Anleitung.' },
  { id: 'schick', w: 1, text: 'Schreib „START“ und ich schick dir\nmeine kostenlose Anleitung.' },
  { id: 'funktioniert', w: 1, text: 'Schreib „START“ und ich zeige dir,\nwie das Ganze funktioniert.' },
  { id: 'hts', w: 1, text: 'Schreib „START“ und ich zeige dir,\nwie du mit High-Ticket Sales anfängst.' },
  { id: 'raus', w: 1, text: 'Schreib „START“, wenn du auch\nraus aus dem 9-to-5 willst.' },
  { id: 'weg', w: 1, text: 'Schreib „START“ und ich zeige dir\nmeinen Weg raus aus dem Job.' },
  { id: 'kommentier', w: 1, text: 'Kommentier „START“\nfür meine kostenlose Anleitung 👇' },
]

const CAPTIONS = ['Lass sie reden.', 'Pause vorbei.', 'Nicht mehr lange.', 'Leise arbeiten, laut liefern.', 'Danke fürs Zweifeln.']
const HASHTAGS = ['#highticketsales', '#vollzeitjob', '#nebenberuflich', '#mindset', '#business', '#arbeit']

/** Words that put pupils, students or trainees in front of the camera (not our audience, Benya 2026-11-18). */
export const NOT_ICP = /\b(schul\w*|schüler\w*|lehrer\w*|klausur\w*|uni|unis|universität\w*|studium|studier\w*|student\w*|studi|abi|abitur|hausaufgabe\w*|semester|hörsaal|vorlesung\w*|mensa|ausbildung\w*|azubi\w*|ausbilder\w*|prüfung\w*|berufsschule\w*)\b/iu
/** "Sales" only ever as "High-Ticket Sales". */
export const badSales = (text) => /sales/i.test(text.replace(/High-Ticket Sales/g, ''))

const flexFits = (f, q) => f.groups.includes('*') || f.groups.includes(q.group)
export const storyId = (q, f, c, short) => `${FAMILY}:${q.id}+${f.id}+${c.id}${short ? '+kurz' : ''}`
const weighted = (r, list) => {
  let x = r() * list.reduce((n, it) => n + (it.w ?? 1), 0)
  for (const it of list) if ((x -= it.w ?? 1) < 0) return it
  return list[list.length - 1]
}

/** How often this customer had a part (0 quote / 1 flex / 2 CTA) in any doubter slideshow. */
function partUse(counts, slot, partId) {
  let n = 0
  for (const [id, k] of counts?.mine ?? []) {
    if (!String(id).startsWith(`${FAMILY}:`)) continue
    if (String(id).slice(FAMILY.length + 1).split('+')[slot] === partId) n += k
  }
  return n
}

/**
 * One doubter slideshow. Candidates are random line/answer/CTA triples (the answer always fits who is talking);
 * nothing another person got comes first, then what this customer had least, then the line and answer this customer
 * saw least. skip > 0 gives the next one (the worker's "this combination is taken, next").
 * roles name each slide; 'proof' (or 'flex' in the short form) is the slide that gets the money photo.
 */
export function makeDoubter(seed, counts = null, skip = 0) {
  const r = rng((seed ^ 0x0d0b7e5) >>> 0)
  const seen = new Map()
  for (let i = 0; i < 120 && seen.size < 48; i++) {
    const q = QUOTES[Math.floor(r() * QUOTES.length)]
    // the speaker's own answer twice as often as a general one
    const f = weighted(r, FLEXES.filter((x) => flexFits(x, q)).map((x) => ({ ...x, w: x.groups.includes('*') ? 1 : 2 })))
    const c = weighted(r, CTAS)
    const short = r() < 1 / 3
    const id = storyId(q, f, c, short)
    if (!seen.has(id)) seen.set(id, { q, f, c, short, id, k: i * 1e-3 })
  }
  const score = (s) =>
    othersOf(counts, s.id) * 1e9 + (counts?.mine?.get(s.id) ?? 0) * 1e6 + partUse(counts, 0, s.q.id) * 1000 + partUse(counts, 1, s.f.id) * 10 + s.k
  const list = [...seen.values()].sort((a, b) => score(a) - score(b))
  const { q, f, c, short, id } = list[Math.min(skip, list.length - 1)]
  // the reference's speech emoji, drawn as Apple's artwork (lib/slideshow.mjs appleEmojiImages; the font's 🗣️ was a
  // blue dot, owner test 2026-11-30)
  const quote = `🗣️ „${q.text}“`
  const emo = FLEX_EMOJI[Math.floor(r() * FLEX_EMOJI.length)]
  const flex = f.text + (f.text.split('\n').at(-1).length <= 34 ? emo : '') // never on a line that is already long
  const hashtags = [...HASHTAGS].map((h) => [r(), h]).sort((a, b) => a[0] - b[0]).slice(0, 2).map((x) => x[1])
  const caption = [CAPTIONS[Math.floor(r() * CAPTIONS.length)], '#fyp', ...hashtags].join(' ')
  const beat = BEATS[Math.floor(r() * BEATS.length)]
  return {
    id,
    family: FAMILY,
    kind: 'viral',
    who: q.who,
    roles: short ? ['quote', 'flex', 'cta'] : ['quote', 'flex', 'proof', 'cta'],
    slides: short ? [quote, flex, c.text] : [quote, flex, beat, c.text],
    caption,
    size: DOUBTER_SIZE,
  }
}

/** Doubter or a text from the bank: every DOUBTER_EVERY-th order (by the job's seed), always when the bank is empty. */
export const wantsDoubter = (seed, bankHasViral) => !bankHasViral || (seed >>> 0) % DOUBTER_EVERY === 0

/** The slide that carries the money photo. */
export const moneySlide = (story) => (story.roles.includes('proof') ? story.roles.indexOf('proof') : story.roles.indexOf('flex'))

// ---------- sound ------------------------------------------------------------------------------

/**
 * A viral sound (music only, worker/data/viral-sounds.json, the catalogue of the viral videos): Benya, "mit einem
 * viralen Sound geht das voll ab". The zip carries it as sound.txt (name + TikTok link); the sound is added in TikTok.
 * Sounds at least as long as the slideshow, the more viewed ones more often.
 */
export function pickDoubterSound(seed, sounds, slides = 4) {
  const music = (sounds ?? []).filter((s) => s && !s.speech && s.id && (s.dur ?? 0) >= slides * 3)
  if (!music.length) return null
  const r = rng((seed ^ 0x50a1d) >>> 0)
  const top = [...music].sort((a, b) => (b.views ?? 0) - (a.views ?? 0)).slice(0, 20)
  return weighted(r, top.map((s, i) => ({ ...s, w: 20 - i })))
}
const slug = (t) => String(t || 'sound').normalize('NFKD').replace(/[^\w\s-]/g, '').trim().toLowerCase().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 60) || 'sound'
/** The sound's TikTok page (the slug is cosmetic, TikTok resolves the id). */
export const tiktokSoundLink = (s) => `https://www.tiktok.com/music/${slug(s.name)}-${s.id}`
/** sound.txt of a slideshow: name and link while the catalogue names the sound (team), else the hint. NLS Local never
 *  ships other creators' sounds: there it is the hint alone. */
export const SOUND_TXT_HINT = 'Sound in TikTok beim Posten hinzufügen.'
export const soundNote = (s, local = process.env.NLS_LOCAL === '1') =>
  local ? `${SOUND_TXT_HINT}\n` : s ? `${s.name ? `Sound: ${s.name}${s.artist ? ` – ${s.artist}` : ''}` : SOUND_TXT_HINT}\n${tiktokSoundLink(s)}\n` : ''

// ---------- photos -----------------------------------------------------------------------------

export const MONEY_TAGS = ['geld', 'dashboard', 'fuenfstellig', 'verkauf', 'app']
const HIM_WANT = ['selfie', 'discipline', 'bro', 'lifestyle', 'hotel', 'calm']
const CTA_WANT = ['lifestyle', 'city', 'hotel', 'dubai', 'travel', 'sea', 'sunset', 'car']

let photoMeta = null
/** worker/data/slide-photos.json (built by worker/tools/slide-photos.mjs): Drive id -> { tags, catchy, money?, skip? }. */
let photoStamp = 0
export function loadSlidePhotos(file = SLIDE_PHOTOS) {
  const stamp = file === SLIDE_PHOTOS ? overlayStamp('slide-photos.json') : 0
  if (!photoMeta || stamp !== photoStamp) {
    const base = JSON.parse(readFileSync(file, 'utf8'))
    photoMeta = file === SLIDE_PHOTOS ? withOverlay('slide-photos.json', base) : base
    photoStamp = stamp
  }
  return photoMeta
}

export const isMoney = (info) => !!info && (info.money === true || (info.tags ?? []).some((t) => MONEY_TAGS.includes(t)))

/**
 * One photo per slide, aligned with story.roles. The first slide gets the catchiest fresh photo (the lab's catchy()),
 * the money slide always a money photo, the others fit their slide; money photos never anywhere else. Fresh first:
 * nothing another person got, then least used by this customer. null when the library has no usable money photo or
 * too few others.
 */
export function pickDoubterPhotos(library, counts, seed, story, meta = loadSlidePhotos()) {
  const r = rng((seed ^ 0x51de5) >>> 0)
  const info = (it) => meta[it.id] ?? { tags: [], catchy: 0 }
  const usable = (library ?? []).filter((it) => it.kind === 'image' && !info(it).skip)
  const money = usable.filter((it) => isMoney(info(it)))
  const plain = usable.filter((it) => !isMoney(info(it)))
  if (!money.length || plain.length < story.roles.length - 1) return null
  const base = (it) => othersOf(counts, it.id) * 1e6 + (counts?.mine?.get(it.id) ?? 0) * 40 + Math.min(counts?.all?.get(it.id) ?? 0, 20) * 0.5
  const fit = (it, want) => want.reduce((n, t, i) => n + ((info(it).tags ?? []).includes(t) ? Math.max(1, 6 - i) : 0), 0)
  const catchy = (it) => info(it).catchy ?? 0
  const used = new Set()
  const choose = (list, key, among) => {
    const ranked = list.filter((it) => !used.has(it.id)).map((it) => ({ it, k: key(it) })).sort((a, b) => a.k - b.k)
    const top = ranked.slice(0, among)
    const it = top[Math.floor(r() * top.length)].it
    used.add(it.id)
    return it.id
  }
  // the first photo only ever comes from the catchiest quarter (at least 6), the least used of those first
  const hookPool = [...plain].sort((a, b) => catchy(b) - catchy(a)).slice(0, Math.max(6, Math.ceil(plain.length / 4)))
  const at = moneySlide(story)
  const ids = new Array(story.roles.length)
  ids[0] = choose(hookPool, (it) => base(it) - catchy(it) * 0.5 - r() * 2, 3)
  // a screenshot has its own text: only under a slide without words (the proof beat), never under the answer
  const words = /[\p{L}\p{N}]/u.test(story.slides[at] ?? '')
  const clean = money.filter((it) => !(info(it).tags ?? []).includes('screenshot'))
  ids[at] = choose(words && clean.length ? clean : money, (it) => base(it) - r() * 3, 2)
  story.roles.forEach((role, i) => {
    if (ids[i]) return
    const want = role === 'cta' ? CTA_WANT : HIM_WANT
    ids[i] = choose(plain, (it) => base(it) - fit(it, want) * 2 - catchy(it) * (role === 'cta' ? 0.3 : 0) - r() * 4, 4)
  })
  return ids
}
