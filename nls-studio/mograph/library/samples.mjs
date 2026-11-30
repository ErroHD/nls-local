// The sample content each archetype is rendered with for the index, the sheets and the previews (German, the kind
// of sentence the planner hands it). Never shipped into a customer video: there the sentence fills the slots.
// 1.7.2: the check runs with REAL short content as the planner hands it (1-4 word labels, short numbers), so a card
// that only looks full with long sample text never passes
const NUM = { value: 3000, unit: '€', label: 'im Monat' }
const PCT = { value: 80, unit: '%', label: 'Abschluss' }
const STEPS = { items: ['Posten', 'Gespräche', 'Abschluss'], label: 'System' }
const NEG = { items: ['Crypto', 'Dropshipping'], stamp: 'NEIN', neg: true, label: '' }
const CMP = { a: { t: 'Job', v: 2000 }, b: { t: 'Sales', v: 5000 }, unit: '€', label: 'Monat', word: 'Skill' }
const SAY = { phrase: 'Skill statt Glück', word: 'Skill' }
export const SAMPLE = {
  counter: NUM, gauge: PCT, ring: PCT, bars: { ...NUM, items: ['Start', 'Heute'] }, line: NUM, area: NUM, versus: CMP, checklist: STEPS, timeline: STEPS,
  funnel: { items: ['Views', 'Gespräche', 'Kunden'] }, pyramid: STEPS, receipt: { value: 4500, unit: '€', label: 'Provision', items: ['Kunde 1', 'Kunde 2'] },
  pricetag: { value: 2000, unit: '€', label: 'Coaching' }, notif: { value: 3000, unit: '€', label: 'Provision', phrase: '' }, chat: { phrase: 'Was verdienst du damit?' },
  calendar: { value: 30, unit: 'Tage', label: 'Ein Monat' }, search: { phrase: 'Sales lernen' }, terminal: STEPS, mappin: { word: 'Dubai', label: 'Ziel' },
  ticker: { phrase: 'Skill statt Glück', word: 'Skill' }, cards: STEPS, headline: { phrase: 'Niemand bringt dir das bei', label: '' },
  polaroid: { word: 'Freiheit' }, sticky: { items: ['Kein Chef', 'Mehr Zeit'] }, stamp: NEG, flow: STEPS, venn: CMP, quote: SAY,
  rank: { items: ['Sales', 'Crypto', 'Trading'], vals: [5000, 900, 300] }, beforeafter: CMP, statgrid: { items: ['Laptop', 'Handy', 'Kunden'] },
  wordstack: SAY, question: { phrase: 'Was hält dich auf?' }, slider: { phrase: 'Wie sicher bist du?' },
  toggle: { phrase: 'Nicht der Typ dafür', label: '', neg: true }, profile: { word: 'Du 2.0', phrase: '' },
  pill: { phrase: 'Limit erreicht' }, browser: { value: 320, unit: 'Kunden', label: '' }, loader: { phrase: 'Dein Plan lädt' },
  dotmatrix: { value: 50, unit: 'Plätze', label: '' }, mosaic: { phrase: 'Mehr Möglichkeiten' }, bignum: { value: 1000, unit: 'Mal', label: '' },
  photoline: { items: ['Damals', 'Heute'] },
}
// More sentences of the same shapes, so the previews show the range (not the same "87 %" everywhere)
export const ALT = {
  counter: [{ value: 12500, unit: '€', label: 'Diese Woche' }, { value: 30, unit: 'Tage', label: 'bis zum ersten Abschluss' }, { value: 1200, unit: 'Follower', label: 'in einer Woche' }],
  gauge: [{ value: 64, unit: '%', label: 'Antwortquote' }, { value: 92, unit: '%', label: 'Zufriedene Kunden' }],
  ring: [{ value: 40, unit: '%', label: 'deiner Zeit' }, { value: 75, unit: '%', label: 'Abschlussquote' }],
  bignum: [{ value: 2013, unit: '', label: 'seit' }, { value: 40, unit: 'Jahre', label: 'mit deinem Leben' }],
  browser: [{ value: 320, unit: 'Anfragen', label: 'diesen Monat' }, { word: 'Bewerbung', label: 'Neue Nachricht' }],
  profile: [{ word: 'Du 2.0', phrase: 'Fertig eingerichtet' }, { word: 'Neues Ich', phrase: 'Wird eingerichtet' }],
  pill: [{ phrase: 'Keine Zeit mehr' }, { phrase: 'Limit erreicht' }],
  toggle: [{ phrase: 'Einfach sein Ding machen', label: 'Was du willst' }, { phrase: 'Jeden Tag posten', label: 'Dein neuer Alltag' }],
  slider: [{ phrase: 'Wie viel davon willst du heute noch?' }, { value: 70, unit: '%', label: 'Wie sicher bist du dir?' }],
  loader: [{ phrase: 'Wird repariert' }, { phrase: 'Dein Plan entsteht' }],
  dotmatrix: [{ value: 50, unit: 'Plätze', label: 'Testphase' }, { value: 2026, unit: '', label: 'Dein Jahr' }],
  checklist: [{ items: ['Unterkunft', 'Flüge', 'Aktivitäten'], label: 'Dein Trip' }, { items: ['Dropshipping', 'Crypto'], label: '', neg: true }],
  calendar: [{ value: 14, unit: 'Tage', label: 'Zwei Wochen' }, { value: 7, unit: 'Tage', label: 'Eine Woche' }],
  notif: [{ phrase: 'Digga, Feierabend', label: 'Mailanbieter' }, { value: 4800, unit: '€', label: 'Neue Zahlung' }],
  search: [{ phrase: 'Was macht mir Spaß?' }, { phrase: 'Berufe ohne Studium' }],
  mosaic: [{ phrase: 'Mehr Möglichkeiten als du denkst' }, { phrase: 'Deine Interessen vor fünf Jahren' }],
  photoline: [{ items: ['Du mit 15', 'Du heute', 'Du in 10 Jahren'] }, { items: ['Erster Kunde', 'Zehn Kunden'] }],
  wordstack: [{ phrase: 'Skill statt Glück', word: 'Skill' }, { phrase: 'Dein Leben deine Spur', word: 'Spur' }],
  quote: [{ phrase: 'Niemand kommt und rettet dich', word: 'rettet' }],
  headline: [{ phrase: 'Der Job ist nicht der Deal', label: 'Heute' }],
  timeline: [{ items: ['Marketing', 'Vertrieb'], label: 'Zwei Skills' }, { items: ['Lernen', 'Posten', 'Verkaufen', 'Skalieren'], label: '' }],
  funnel: [{ items: ['Views', 'Profilbesuche', 'Nachrichten', 'Kunden'] }],
  versus: [{ a: { t: 'Startkapital', v: null }, b: { t: 'Eigenes Produkt', v: null }, unit: '', label: 'Brauchst du nicht', word: '' }],
}
/** The sample of an archetype for preview number k. */
export const sampleFor = (a, k = 0) => { const all = [SAMPLE[a], ...(ALT[a] ?? [])]; return all[k % all.length] }
