// Viral stories built from parts (owner 2026-12-03, six references of @elitecoreg: "so 'n Vorher-Nachher-Vergleich auf
// Beatdrop ... nicht 1:1 nachmachen, sondern so was Ähnliches ... für 100 Leute jeweils am Tag immer verschiedene
// Variationen"). A family is a story shape seen in the references (or one of ours); each slot draws from a pool, so one
// family gives hundreds of different texts. Before the drop: old clips of him (lib/viral.mjs OLD), on the drop: the
// life now. Texts short, small, like TikTok's own text tool; never a call to action (viral rule).
const rng = (seed) => {
  let s = (seed >>> 0) || 1
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
}

const r3 = (x) => Math.round(x * 1000) / 1000
const pick = (r, a) => a[Math.floor(r() * a.length)]
const pickN = (r, a, n) => {
  const bag = [...a]
  const out = []
  while (out.length < n && bag.length) out.push(bag.splice(Math.floor(r() * bag.length), 1)[0])
  return out
}

// ---- pools --------------------------------------------------------------------------------------------------------
const STARTS = ['Ausbildung angefangen', 'Studium angefangen', 'Im Büro angefangen', '9-to-5 Job angefangen', 'Schichtarbeit angefangen', 'Im Lager angefangen', 'Bei Papa in der Firma angefangen', 'Nebenjob angefangen']
const DOUBTS = ['Gemerkt, es ist nichts für mich', 'Jeden Tag dasselbe', 'Gemerkt, ich will mehr', 'Gemerkt, das ist nicht mein Leben', 'Jeden Monat aufs Gehalt gewartet', 'Montags schon aufs Wochenende gewartet']
const TURNS = ['Ich starte was Eigenes', 'Ich mach mein eigenes Ding', 'Ich hab High-Ticket Sales gelernt', 'Ich bau mir was Eigenes auf', 'Ich hab gekündigt']
const SPANS = ['2 Jahre', '1 Jahr', '18 Monate', '12 Monate', 'ein Jahr Fokus', '6 Monate', '3 Jahre', '500 Tage']
const GOALS = ['alles zu ändern', 'dein Leben zu ändern', 'alles umzudrehen', 'ein anderer Mensch zu sein', 'aus dem Kinderzimmer rauszukommen', 'dein ganzes Umfeld zu überholen']
const PAST = ['Wurde ausgelacht', 'Keiner hat an mich geglaubt', 'Kein Geld fürs Wochenende', 'Jeden Monat pleite', 'Hab mich versteckt', 'Wurde unterschätzt', 'Nur zugeschaut, wie andere es schaffen', 'Hab auf den richtigen Moment gewartet']
const NOW_LABEL = ['Heute:', 'Jetzt:', '2 Jahre später:', 'Ein Jahr später:']
const VOICES = ['„Mach was Sicheres“', '„Das ist zu riskant“', '„Such dir einen richtigen Job“', '„Das klappt eh nicht“', '„Sei mal realistisch“', '„Bleib lieber, wo du bist“', '„Wer soll das bezahlen?“', '„Du bist doch noch zu jung“']
const PAYOFF = ['Lass dir nie was einreden.', 'Hör nicht auf die Zweifler.', 'Hab trotzdem angefangen.', 'Ich hab nicht zugehört.', 'Hat sich gelohnt.']
const QUESTIONS = [['„Was mache ich nur aus mir?“', 'Das Beste.'], ['„Was soll aus dir mal werden?“', 'Das hier.'], ['„Wann wirst du endlich erwachsen?“', 'Bin ich.'], ['„Und wenn es nicht klappt?“', 'Es hat geklappt.'], ['„Wo siehst du dich in 2 Jahren?“', 'Genau hier.'], ['„Lohnt sich das überhaupt?“', 'Ja.'], ['„Was machst du eigentlich beruflich?“', 'Das hier.'], ['„Warum tust du dir das an?“', 'Darum.'], ['„Glaubst du wirklich, das klappt?“', 'Hat es.'], ['„Was, wenn alle lachen?“', 'Sollen sie.']]
const ANALOGIES = [['Geld verdienen ist wie Fortnite', 'Duos sind besser'], ['Business ist wie Gym', 'Am Anfang sieht keiner Ergebnisse'], ['Erfolg ist wie Schach', 'Denk drei Züge voraus'], ['Verkaufen ist wie Boxen', 'Wer sich vorbereitet, gewinnt'], ['Disziplin ist wie Zinsen', 'Am Anfang merkt es keiner'], ['Ziele sind wie Level', 'Jedes wird schwerer'], ['Selbstständig sein ist wie Surfen', 'Du musst die Welle selbst finden'], ['Freunde sind wie Aktien', 'Investier in die richtigen'], ['Motivation ist wie Duschen', 'Du brauchst sie jeden Tag']]
// our own families (owner: "bau so 3 eigene")
const ASKERS = ['Mama', 'Papa', 'Mein Chef', 'Mein Lehrer', 'Meine Ex', 'Mein Onkel']
const ASKS = ['„Wann suchst du dir endlich einen richtigen Job?“', '„Was ist eigentlich High-Ticket Sales?“', '„Von Handy-Arbeit kann man doch nicht leben.“', '„Du hast doch gar keinen Abschluss.“', '„Das ist doch nur eine Phase.“']
const LATER = ['Ich, 1 Jahr später:', 'Ich, 2 Jahre später:', 'Ich, heute:', 'Ich, 6 Monate später:']
const DAY_ONE = [['Tag 1:', 'Kein Plan, kein Geld'], ['Tag 1:', 'Erster Anruf, aufgelegt'], ['Tag 1:', 'Nur ein Handy und ein Ziel'], ['Monat 1:', '0 € verdient'], ['Woche 1:', 'Jeden Abend Videos geschaut'], ['Tag 1:', 'Alle haben gelacht']]
const DAY_LATER = ['Tag 365:', 'Tag 730:', 'Monat 12:', 'Monat 24:']
const PRICES = [['Was ich aufgegeben habe:', ['- Partys', '- Netflix', '- Ausreden']], ['Was es mich gekostet hat:', ['- Schlaf', '- Freunde', '- Bequemlichkeit']], ['Was ich nicht mehr mache:', ['- Ausreden', '- Warten', '- Zweifeln']]]
const PRICE_AFTER = ['Was ich bekommen habe:', 'Was ich dafür habe:', 'Und das hier:']

// owner 2026-12-04 references (@performancelarper's hits, @shalva.ecom, @derhighticketmaster): ONE short line the whole
// video (white, upper third, no box), under it the proof (revenue screens, the car, the laptop) and the life; or the
// doubter's question before the drop and the answer with the revenue after it. Own lines, never the references' words.
// proof and life mixed (first test 2026-12-04: money tags only gave eleven screens in a row and his face once)
const MONEY = ['dashboard', 'auto', 'umsatz', 'luxus', 'laptop', 'hotel', 'geld', 'dubai', 'verkauf', 'meer', 'fuenfstellig']
// owner 2026-12-05 ("die Texte passen nicht dazu"): in his references the picture always shows what the line says
// (the bank-account line over revenue screens, "Lieblingssatz? Umsatz" over pools and views, "neidisch" over luxury):
// every line carries the clip theme it needs, and only clips with one of those tags come in
const PROOF = ['fuenfstellig', 'dashboard', 'umsatz', 'verkauf', 'benachrichtigung', 'geld', 'bargeld', 'scheine', 'app', 'handy', 'laptop', 'luxus']
const TRAVEL = ['meer', 'pool', 'strand', 'sonnenuntergang', 'aussicht', 'urlaub', 'terrasse', 'whirlpool', 'jetski', 'berge', 'dubai', 'hochhaus']
const ANYWHERE = ['laptop', 'meer', 'pool', 'terrasse', 'aussicht', 'arbeit-ueberall', 'hotel', 'handy', 'strand']
const LUX = ['luxus', 'auto', 'dubai', 'hotel', 'restaurant', 'hochhaus', 'champagner', 'lounge', 'flugzeug', 'fuenfstellig']
const NIGHT_WORK = ['laptop', 'handy', 'dashboard', 'nacht', 'abend', 'umsatz', 'fuenfstellig']
const PUNCH = [['Mein Lieblingswort?', 'Provision.', PROOF], ['Mein Lieblingstag?', 'Zahltag.', PROOF], ['Mein Hobby?', 'Abschlüsse machen.', PROOF], ['Mein Lieblingsgeräusch?', 'Neue Zahlung eingegangen.', PROOF],
  ['Ich und neidisch?', 'Ich lebe, was andere sich nur speichern.', LUX], ['Urlaub?', 'Ich arbeite einfach von hier.', ANYWHERE], ['Feierabend?', 'Gibt es bei mir nicht. Brauch ich auch nicht.', NIGHT_WORK], ['Montag?', 'Für mich ein Tag wie jeder andere.', TRAVEL],
  ['Mein Chef?', 'Bin ich selbst.', LUX], ['Mein Startkapital?', 'Ein Handy und Disziplin.', PROOF], ['Mein Plan B?', 'Plan A durchziehen.', LUX], ['Mein Arbeitsweg?', 'Vom Bett zum Laptop.', ['laptop', 'hotel', 'zimmer', 'handy', 'dashboard']],
  // owner 2026-12-05: "Lieblingssatz? Umsatz" is the kind that works, more of these
  ['Meine Lieblingszahl?', 'Fünf Stellen.', PROOF], ['Meine Lieblingsapp?', 'Die mit den Zahlungen.', PROOF], ['Mein Lieblingsgefühl?', 'Wenn die Zahlung eingeht.', PROOF], ['Meine Lieblingsfarbe?', 'Grün. Wie mein Konto.', PROOF],
  ['Mein Lieblingsmonat?', 'Immer der nächste.', PROOF], ['Mein Lieblingssport?', 'Abschlüsse jagen.', PROOF], ['Mein Lieblingsort?', 'Überall, wo WLAN ist.', ANYWHERE], ['Mein Lieblingsgeräusch?', 'Die Verkaufs-Benachrichtigung.', PROOF],
  ['Mein Feierabend?', 'Wenn ich will.', TRAVEL], ['Mein Lieblingswort?', 'Abschluss.', PROOF], ['Mein Lieblingstermin?', 'Das Closing-Gespräch.', PROOF], ['Mein Ruhetag?', 'Gibt keinen. Will keinen.', NIGHT_WORK],
  ['Mein Büro heute?', 'Das hier.', ANYWHERE], ['Homeoffice?', 'Eher Pool-Office.', ['pool', 'meer', 'laptop', 'whirlpool', 'terrasse', 'strand']], ['Mein Lieblingsausblick?', 'Der auf mein Konto.', PROOF], ['Mein Wecker?', 'Brauch ich nicht mehr.', TRAVEL]]
const TITLE = ['Leben eines 18-Jährigen btw.', 'Ein normaler Dienstag mit 18.', 'Alltag mit 18 btw.', 'Mein Montag mit 18.', 'So sieht 18 bei mir aus.', 'Woche eines 18-Jährigen btw.']
const SUB = ['(Hab einfach angefangen)', '(Nur mit High-Ticket Sales)', '(Ohne Startkapital)', '(Ohne Abschluss)', '(Vor einem Jahr noch pleite)', '(Nur mit dem Handy)']
const BRO = ['„Bro, du bist doch erst 18. Wie kannst du dir das alles leisten?“', '„Wie machst du mit 18 so viel Geld?“', '„Woher hast du das ganze Geld, du bist doch erst 18?“', '„Was arbeitest du eigentlich, dass du dir das leisten kannst?“']
// the present: him today, not his old clips (owner 2026-12-05: old clips only when the text is about the past)
const NOW_TAGS = ['gehen', 'hotel', 'luxus', 'auto', 'dubai', 'aussicht', 'hochhaus', 'nacht']
const BRO_ANSWER = ['Mit High-Ticket Sales ;)', 'High-Ticket Sales ;)', 'Nur mit High-Ticket Sales.', 'Mit dem Handy und High-Ticket Sales ;)']
const DARE = ['Beschreib dein Konto mit einem Wort.', 'Zeig mir, was du heute verdient hast.', 'Versuch mal, deinen Kontostand in 3 Wörtern zu beschreiben.', 'Sag mir dein Gehalt, ich sag dir meinen Tagesumsatz.']

// ---- families -----------------------------------------------------------------------------------------------------
// before: stacked lines (each new shot shows one more line), after: the line on the drop ('' = text goes on the drop)
export const FAMILIES = {
  // reference 1: a CV in three lines, the turn on the drop
  lebenslauf: (r) => ({ before: [pick(r, STARTS), pick(r, DOUBTS)], after: pick(r, TURNS), clips: [8, 6], y: [0.24, 0.24] }),
  // reference 2: the proof sentence over the old self, the life now without words
  beweis: (r) => ({ before: [`Das ist der Beweis, dass es nur ${pick(r, SPANS)} braucht, um ${pick(r, GOALS)}`], after: '', clips: [8, 6], y: [0.22, 0.22] }),
  // reference 4: "Früher:" with what it was like, "Heute:" on the drop
  frueher: (r) => ({ before: ['Früher:', ...pickN(r, PAST, 1 + Math.floor(r() * 2))], after: pick(r, NOW_LABEL), clips: [8, 6], y: [0.2, 0.2] }),
  // reference 6: what people said, stacking, the answer on the drop
  stimmen: (r) => ({ before: pickN(r, VOICES, 2 + Math.floor(r() * 2)), after: pick(r, PAYOFF), clips: [8, 6], y: [0.22, 0.24] }),
  // reference 5: a question to himself, a short answer on the drop
  frage: (r) => { const [q, a] = pick(r, QUESTIONS); return { before: [q], after: a, clips: [8, 6], y: [0.25, 0.25] } },
  // reference 3 as a drop: the comparison before, the punch line with the life now
  vergleich: (r) => { const [a, b] = pick(r, ANALOGIES); return { before: [a], after: b, clips: [3, 6], y: [0.45, 0.45], beforeTags: NOW_TAGS } },
  // own 1: someone's doubt in quotes, "Ich, 1 Jahr später:" on the drop
  ansage: (r) => ({ before: [`${pick(r, ASKERS)}: ${pick(r, ASKS)}`], after: pick(r, LATER), clips: [8, 6], y: [0.24, 0.24] }),
  // own 2: day one against a day much later
  tage: (r) => { const [d, l] = pick(r, DAY_ONE); return { before: [d, l], after: pick(r, DAY_LATER), clips: [8, 6], y: [0.22, 0.22] } },
  // own 3: what it cost (a short list) before, what came of it on the drop
  preis: (r) => { const [h, list] = pick(r, PRICES); return { before: [h, ...pickN(r, list, 2 + Math.floor(r() * 2))], after: pick(r, PRICE_AFTER), clips: [8, 6], y: [0.2, 0.22] } },
  // references 2026-12-04 (in the file names "neu-"): a question and its punch the whole video over the proof
  'neu-spruch': (r) => { const [q, a, tags] = pick(r, PUNCH); return { mode: 'cuts', text: `${q}\n${a}`, tags, y: 0.3 } },
  // a title line with a small aside in brackets the whole video
  'neu-titel': (r) => ({ mode: 'cuts', text: `${pick(r, TITLE)}\n${pick(r, SUB)}`, tags: MONEY, y: 0.3 }),
  // the doubter's question before the drop, the answer with the revenue on the drop
  'neu-bro': (r) => ({ before: [pick(r, BRO)], after: pick(r, BRO_ANSWER), clips: [3, 6], y: [0.3, 0.3], tags: PROOF, beforeTags: LUX }),
  // a dare to the viewer the whole video, the revenue under it
  'neu-konto': (r) => ({ mode: 'cuts', text: pick(r, DARE), tags: ['fuenfstellig', 'dashboard', 'umsatz', 'verkauf', 'benachrichtigung', 'geld', 'app', 'laptop', 'auto'], y: 0.3 }),
}
export const FAMILY_NAMES = Object.keys(FAMILIES)
const WEIGHT = { 'neu-spruch': 4, 'neu-titel': 2, 'neu-konto': 2, 'neu-bro': 2 }
export const NEW_FAMILIES = FAMILY_NAMES.filter((f) => f.startsWith('neu-'))
export const REFERENCE_FAMILIES = ['lebenslauf', 'beweis', 'frueher', 'stimmen', 'frage', 'vergleich']
export const OWN_FAMILIES = ['ansage', 'tage', 'preis']

const hash = (s) => {
  let h = 2166136261
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0
  return h.toString(36)
}

/**
 * One generated drop story; the family is not one of the customer's last two (history.stories carries gen:<family>:..).
 * `family` forces one (tests, VIRAL_FAMILY). Returns a story in the shape of lib/viral.mjs STORIES.
 */
export function genStory(seed, history = {}, { family = process.env.VIRAL_FAMILY || null } = {}) {
  const r = rng((seed >>> 0) ^ 0x3c6ef372)
  const lastFams = (history.stories ?? []).filter((id) => String(id).startsWith('gen:')).slice(-2).map((id) => id.split(':')[1])
  // owner 2026-12-05: the one-liners ("Lieblingssatz? Umsatz") are the good viral shape: they come up more often
  const fams = family && FAMILIES[family] ? [family] : FAMILY_NAMES.filter((f) => !lastFams.includes(f)).flatMap((f) => Array(WEIGHT[f] ?? 1).fill(f))
  const fam = pick(r, fams.length ? fams : FAMILY_NAMES)
  const t = FAMILIES[fam](r)
  // one line the whole video (2026-12-04 references): a cut story with the line from the first frame
  // owner 2026-12-05: "nicht immer an der gleichen Stelle ... mittig ... oder manchmal so wie jetzt, ein bisschen kleiner"
  const mid = r() < 0.65
  const yAt = (y) => (mid ? 0.47 + r() * 0.04 : y)
  if (t.mode === 'cuts') { const y = r3(yAt(t.y)); return { id: `gen:${fam}:${hash(t.text)}`, family: fam, mode: 'cuts', sound: 'auto', texts: [t.text], y: [y, y], size: [36, 36], text_w: 0.62, max_len: 13, tags: t.tags, clips: [0, 6] } }
  const texts = { before: t.before, after: t.after }
  const words = [...t.before, t.after].join(' ')
  return {
    id: `gen:${fam}:${hash(JSON.stringify(texts))}`,
    family: fam,
    mode: 'drop',
    sound: 'auto',
    texts,
    y: mid ? [r3(yAt(0)), r3(yAt(0))] : t.y,
    size: [38, 42],
    max_len: Math.min(18, 11 + words.length / 25),
    // his old clips are 1-3 s (owner: "Früher" always over old clips, several in a row): an early drop, short shots
    // before it; the worker fits shot length and drop to the old clips it found (up to 8)
    drop_window: t.before.length > 1 ? [3.5, 6.5] : [2.5, 5.5],
    pre_shot: [1.0, 1.9],
    clips: t.clips,
    ...(t.tags ? { tags: t.tags } : {}),
    ...(t.beforeTags ? { before_tags: t.beforeTags } : {}),
  }
}

/** How many different texts a family can give (for the owner: "für 100 Leute am Tag"). */
export function variety(fam, tries = 4000) {
  const seen = new Set()
  for (let i = 0; i < tries; i++) seen.add(JSON.stringify(FAMILIES[fam](rng(i * 2654435761 + 17))))
  return seen.size
}
