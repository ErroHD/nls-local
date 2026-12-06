// Hook graphics between Erik's inserts (user 2026-11-13: "viel viel mehr und noch geilere Motion Graphics").
// Each graphic is triggered by what is said at that moment (docs/video-style/motion-refs-2026-11-13.md, §3):
// a rate -> live ticker, a percentage -> ring, growth -> curve, "drei Schritte" -> numbered badges, a message /
// appointment / done -> chat, calendar or toast, views / viral -> post card, ChatGPT / googeln -> prompt bar,
// a week -> week grid, a value word (Freiheit, Disziplin) -> serif word. Gaps longer than GAP_FILL s without
// any graphic get the strongest noun as a serif word, so a video never runs long on footage alone.
// One skin per video (surface, accent, face from the money look); every family at most twice per video.

import { sfx } from './erikvary.mjs'

export const HOOK_FAMILIES = ['liveKpi', 'ringGauge', 'lineSpike', 'badges', 'chatToast', 'postMetric', 'promptBar', 'weekGrid', 'serifWord', 'versusCard', 'noList', 'followCard', 'keyPill', 'titleSlam', 'verdict', 'statCard', 'blueType']
const SURFACES = ['dark', 'glass', 'paper', 'bare']
const ENTERS = ['pop', 'rise', 'drop', 'slide', 'flip', 'zoom']
const GAP = 2.2 // s between two of ours
const GAP_FILL = 4.5
const MARGIN = 0.35

const rng = (seed) => {
  let s = (Number(seed) >>> 0) || 1
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
}
const clean = (w) => String(w ?? '').replace(/[„“"»«()]/g, '').trim()
const bare = (w) => clean(w).replace(/[.,!?;:]+$/, '')
const r2 = (x) => Math.round(x * 100) / 100
const NUMW = { zwei: 2, drei: 3, vier: 4, fünf: 5, fuenf: 5 }
const num = (txt) => {
  const m = String(txt).match(/\d[\d.]*(?:,\d+)?/)
  return m ? Number(m[0].replace(/\./g, '').replace(',', '.')) : null
}
const short = (txt, n) => {
  const t = String(txt).replace(/\s+/g, ' ').trim()
  if (t.length <= n) return t
  const cut = t.slice(0, n)
  return cut.slice(0, cut.lastIndexOf(' ') > n * 0.5 ? cut.lastIndexOf(' ') : n).replace(/[,;:]$/, '') + ' …'
}
const VALUE = /^(freiheit|disziplin|geduld|angst|mut|wahrheit|fokus|ruhe|stolz|familie|vertrauen|respekt|erfolg|glück|traum|ziel|ehrgeiz|hunger|konsequenz|leidenschaft|kontrolle|verantwortung|zukunft|unabhängigkeit|selbstvertrauen|motivation|ausreden|komfortzone)$/i
const STOP = /^(dass|weil|aber|oder|wenn|dann|also|leute|sache|sachen|dinge|ding|mal|jahr|jahre|tag|tage|woche|monat|monate|euro|video|videos|frage|mensch|menschen|teil|ende|anfang|beispiel|prozent|tiktok|instagram|youtube|heute|morgen|jetzt|zeit|leben|alle|person|weise|ahnung|lust|bock|problem|grund)$/i

/** Families a sentence asks for, with the descriptor built from its words. */
function triggers(sent, r) {
  const t = sent.text
  const ws = sent.words
  const at = (re) => ws.find((w) => re.test(bare(w.w)))?.s ?? sent.s
  const out = []
  const rate = t.match(/(pro|jeden|jede|am)\s+(Tag|Monat|Woche|Stunde)|täglich|monatlich/i)
  const n = num(t)
  if (rate && n && n >= 10 && /€|euro|verdien|umsatz|gewinn|einnahm|tausend|\d\s*k\b/i.test(t)) {
    const per = /monat/i.test(rate[0]) ? 'Monat' : /woche/i.test(rate[0]) ? 'Woche' : /stunde/i.test(rate[0]) ? 'Stunde' : 'Tag'
    out.push({ type: 'liveKpi', t: at(/\d/), v: n, unit: `€ / ${per}`, label: /verdien|mach|bekomm/i.test(t) ? 'Verdient' : 'Live', shape: ['plain', 'pill', 'spark'][Math.floor(r() * 3)], curve: r() < 0.7 ? 'fast' : 'slow', dur: 2.8 })
  }
  const pct = t.match(/(?<![\d,])(\d{1,3})\s*(%|Prozent)/i)
  if (pct && Number(pct[1]) > 0 && Number(pct[1]) < 100) {
    const after = ws.findIndex((w) => /prozent|%/i.test(w.w))
    const label = after >= 0 ? short(ws.slice(after + 1, after + 4).map((w) => bare(w.w)).join(' '), 22) : ''
    out.push({ type: 'ringGauge', t: at(/\d/), pct: Number(pct[1]), label, ring: ['thin', 'thick', 'ticks'][Math.floor(r() * 3)], fill: r() < 0.5 ? 'ioc' : 'spring', dur: 2.6 })
  }
  const grow = t.match(/explodier\w*|gewachsen|wächst|wachstum|verdoppel\w*|verdreifach\w*|verzehnfach\w*|durch die decke|skalier\w*|steil/i)
  if (grow) {
    const g = grow[0].toLowerCase()
    const tag = g.startsWith('verdoppel') ? '2×' : g.startsWith('verdreifach') ? '3×' : g.startsWith('verzehnfach') ? '10×' : pct ? `+${pct[1]} %` : grow[0].charAt(0).toUpperCase() + grow[0].slice(1)
    const what = t.match(/Umsatz|Gewinn|Follower|Reichweite|Kunden|Views|Einnahmen|Business|Konto/i)
    out.push({ type: 'lineSpike', t: at(/explodier|gewachsen|wächst|wachstum|verdoppel|verdreifach|verzehnfach|decke|skalier|steil/i), tag, label: what ? what[0] : '', curve: ['spike', 'exp', 'step'][Math.floor(r() * 3)], fill: r() < 0.5 ? 'area' : 'line', dur: 2.8 })
  }
  const list = t.match(/\b(\d|zwei|drei|vier|fünf)\s+(Schritte|Dinge|Tipps|Fehler|Regeln|Gründe|Wege|Sachen|Punkte|Stufen|Phasen)/i)
  if (list) {
    const k = Number(list[1]) || NUMW[list[1].toLowerCase()] || 3
    if (k >= 2 && k <= 5) out.push({ type: 'badges', t: at(/^(\d|zwei|drei|vier|fünf)$/i), n: k, shape: ['circle', 'square'][Math.floor(r() * 2)], layout: ['row', 'arc', 'column'][Math.floor(r() * 3)], pop: r() < 0.5 ? 'back' : 'spring', dur: 2.4 })
  }
  if (/schreib\w*|schrieb\w*|nachricht|\bDM\b|fragt mich|anfrage|meldet sich|gemeldet/i.test(t) && !/chatgpt|\bKI\b/i.test(t)) {
    out.push({ type: 'chatToast', kind: 'chat', t: at(/schreib|schrieb|nachricht|DM|fragt|anfrage|meldet|gemeldet/i), title: /kunde/i.test(t) ? 'Kunde' : /mama|mutter/i.test(t) ? 'Mama' : /papa|vater/i.test(t) ? 'Papa' : /chef/i.test(t) ? 'Chef' : 'Neue Nachricht', text: short(t, 44), time: `${String(19 + Math.floor(r() * 5)).padStart(2, '0')}:${String(Math.floor(r() * 60)).padStart(2, '0')}`, dur: 3.0 })
  } else if (/termin|meeting|\bcall\b|erstgespräch|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag/i.test(t)) {
    const day = t.match(/montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag/i)
    out.push({ type: 'chatToast', kind: 'calendar', t: at(/termin|meeting|call|gespräch|tag$/i), title: /call|meeting|gespräch/i.test(t) ? (t.match(/call|meeting|erstgespräch|gespräch/i)[0].replace(/^./, (x) => x.toUpperCase())) : 'Termin', text: day ? `${day[0].charAt(0).toUpperCase() + day[0].slice(1, 2)}, ${10 + Math.floor(r() * 8)}:00` : 'Heute', day: 3 + Math.floor(r() * 25), month: ['JAN', 'FEB', 'MÄR', 'APR', 'MAI', 'JUN', 'JUL', 'AUG', 'SEP', 'OKT', 'NOV', 'DEZ'][Math.floor(r() * 12)], dur: 2.6 })
  // never on a denied one ("Ich werde jetzt nicht meinen Kurs verkaufen" showed a 'Verkauft' toast)
  } else if (/geschafft|erledigt|bestätigt|gebucht|verkauft|unterschrieben|zugesagt|angenommen/i.test(t) && !/\b(nicht|kein\w*|nie|niemals)\b/i.test(t)) {
    const w = t.match(/geschafft|erledigt|bestätigt|gebucht|verkauft|unterschrieben|zugesagt|angenommen/i)[0]
    out.push({ type: 'chatToast', kind: 'toast', t: at(/geschafft|erledigt|bestätigt|gebucht|verkauft|unterschrieben|zugesagt|angenommen/i), title: w.charAt(0).toUpperCase() + w.slice(1), text: 'gerade eben', dur: 2.4 })
  }
  if (/viral|views|aufrufe|likes|follower|reichweite|klicks/i.test(t)) {
    const m = t.match(/views|aufrufe|likes|follower|klicks/i)
    out.push({ type: 'postMetric', t: at(/viral|views|aufrufe|likes|follower|reichweite|klicks/i), metric: /kommentar/i.test(t) ? 'comments' : 'likes', handle: '@' + ['nls.studio', 'dein.business', 'erfolg.daily'][Math.floor(r() * 3)], text: short(t, 60), v: n && n > 99 ? n : 12000 + Math.floor(r() * 90) * 1000, tag: /viral/i.test(t) ? 'viral' : m ? null : null, dur: 2.8 })
  }
  if (/chatgpt|\bKI\b|\bAI\b|googel\w*|google\w*/i.test(t)) {
    out.push({ type: 'promptBar', t: at(/chatgpt|KI|AI|google|eingeb|eingetippt|gesucht|such/i), text: short(t.replace(/^(und|also|dann|ich hab|ich habe)\s+/i, ''), 34), submit: r() < 0.5 ? 'dots' : 'result', result: 'Antwort gefunden', dur: 0 })
  }
  if (/diese woche|jede woche|pro woche|letzte woche|in einer woche/i.test(t)) {
    const base = 60 + Math.floor(r() * 300)
    out.push({ type: 'weekGrid', t: at(/woche/i), values: Array.from({ length: 7 }, (_, i) => Math.round(base * (0.5 + r() * 0.6 + i * 0.12))), label: /letzte/i.test(t) ? 'Letzte Woche' : 'Diese Woche', dur: 2.8 })
  }
  // "Zeit gegen Geld" / "nicht X, sondern Y": the loser struck, the winner in the accent
  const vs = t.match(/(\p{Lu}\p{Ll}{2,})\s+gegen\s+(?:\p{Ll}+\s+)?(\p{Lu}\p{Ll}{2,})/u)
  const so = t.match(/nicht\s+(?:mal\s+|nur\s+|an\s+)?(?:die|der|das|dem|den|dein\w*|mein\w*|ein\w*)?\s*(\p{Lu}\p{Ll}{2,})[^.?!]{0,60}?sondern\s+(?:\p{Ll}+\s+){0,3}?(\p{Lu}\p{Ll}{2,})/u)
  if (vs && vs[1] !== vs[2]) out.push({ type: 'versusCard', t: at(/^gegen$/i), a: vs[1], b: vs[2], layout: r() < 0.5 ? 'stack' : 'side', dur: 2.4 })
  else if (so && so[1] !== so[2]) out.push({ type: 'versusCard', t: at(/^sondern$/i), a: so[1], b: so[2], layout: r() < 0.5 ? 'stack' : 'side', kicker: 'nicht – sondern', dur: 2.4 })
  // "kein Startkapital, kein eigenes Produkt" / "ohne X, ohne Y": a list of crosses
  const nos = [...t.matchAll(/\b(?:kein\w*|ohne)\s+(?:eigene\w*\s+|großes?\s+|richtige\w*\s+)?(\p{Lu}\p{Ll}{2,})/gu)].map((m) => m[1])
  if (nos.length >= 2) out.push({ type: 'noList', t: at(/^(kein\w*|ohne)$/i), items: [...new Set(nos)].slice(0, 4), dur: 2.2 + 0.28 * Math.min(4, nos.length) })
  // three or more short comma chunks ("im Lager, auf dem Bau, im Büro"): numbered pills with those words
  // only noun lists ("Crypto, Trading, Dropshipping"): the first chunk keeps its last noun, every other chunk
  // is at most three words with a noun in it
  const chunks = t.replace(/[.!?]+$/, '').split(/,\s*|\s+und\s+|\s+oder\s+/).map((x) => x.trim()).filter(Boolean)
  const isNoun = (w) => /^\p{Lu}[\p{L}-]{2,}$/u.test(w) && !/^(Ja|Ey|Oh|Nein|Okay|Das|Die|Der|Ich|Du|Er|Sie|Es|Wir|Ihr|Und|Aber|Wenn|Dass|Was|Wie|Wer)$/.test(w) && !STOP.test(w) && !EMPTY.test(w) && !WEAK.test(w)
  const items = chunks.map((x, i) => {
    const ws2 = x.split(/\s+/).map(bare)
    if (i === 0) return isNoun(ws2.at(-1)) ? ws2.at(-1) : null
    // trailing / leading verbs and particles go ("Dropshipping probiert" -> "Dropshipping")
    while (ws2.length && (!/^\p{Lu}/u.test(ws2.at(-1)) || ws2.at(-1).length < 3)) ws2.pop()
    while (ws2.length && !/^\p{Lu}/u.test(ws2[0])) ws2.shift()
    return ws2.length && ws2.length <= 3 && ws2.some(isNoun) ? ws2.join(' ') : null
  })
  // each item once ("Minute / Scrolling / Minute" read as a bug)
  const run = items.filter(Boolean).filter((x, i, a) => a.findIndex((y) => y.toLowerCase() === x.toLowerCase()) === i)
  if (run.length >= 3 && items.slice(1).every(Boolean)) out.push({ type: 'badges', t: sent.s, items: run.slice(0, 4).map((x) => x.charAt(0).toUpperCase() + x.slice(1)), shape: 'pill', layout: 'row', pop: r() < 0.5 ? 'back' : 'spring', gap: 0.22, dur: 2.6 })
  // "kommentiere Skill": the comment arriving
  const com = t.match(/kommentier\w*\s+(?:(?:dafür|einfach|mal|unten|jetzt|hier|das|wort|mir)\s+)*["„]?(\p{L}{2,})/iu)
  if (com && com[1].length >= 4 && !FUNC.test(com[1]) && !STOP.test(com[1]) && !EMPTY.test(com[1])) out.push({ type: 'chatToast', kind: 'chat', t: at(/^kommentier/i), title: 'Neuer Kommentar', text: com[1].toUpperCase(), time: 'jetzt', typing: 0.5, dur: 2.6 })
  if (/folg\w*\s+mir|folgt\s+mir/i.test(t)) out.push({ type: 'followCard', t: at(/^folg/i), handle: '@' + ['nls.studio', 'dein.business', 'erfolg.daily'][Math.floor(r() * 3)], sub: /teil\s*2/i.test(t) ? 'Teil 2 kommt' : 'Mehr davon jeden Tag', dur: 2.4 })
  const date = t.match(/\b(?:am|der|den|zum)\s+(\d{1,2})\.(?!\d)/i)
  if (date && Number(date[1]) <= 31) out.push({ type: 'chatToast', kind: 'calendar', t: at(/^\d/), title: /gehalt|lohn/i.test(t) ? 'Gehalt da' : 'Stichtag', text: /weg|leer|aufgebraucht/i.test(t) ? 'und schon wieder weg' : '', day: Number(date[1]), month: ['JAN', 'FEB', 'MÄR', 'APR', 'MAI', 'JUN', 'JUL', 'AUG', 'SEP', 'OKT', 'NOV', 'DEZ'][Math.floor(r() * 12)], dur: 2.4 })
  // "10 Stunden", "drei Monate", "200 Kunden" (Erik 2026-12-06, TikTok ZGd4yRpva): the figure huge on a light card
  const stat = t.match(/(?<![\d,.-])(\d{1,4}|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn|zwölf|zwanzig|dreißig|hundert)\s+(Stunden|Minuten|Tage|Tagen|Wochen|Monate|Monaten|Jahre|Jahren|Kunden|Videos|Follower|Leute|Mitarbeiter|Calls)\b(?![\s-]*(€|euro))/i)
  if (stat) {
    const WORDN = { zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, zwölf: 12, zwanzig: 20, dreißig: 30, hundert: 100 }
    const k = Number(stat[1]) || WORDN[stat[1].toLowerCase()]
    const unit = (stat[2].charAt(0).toUpperCase() + stat[2].slice(1)).replace(/(Tagen|Monaten|Jahren)$/i, (x) => x.slice(0, -1))
    const time = /stunden|minuten|tage|wochen|monate|jahre/i.test(unit)
    if (k >= 2) out.push({ type: 'statCard', t: at(new RegExp('^' + stat[1] + '$', 'i')), n: k, unit, kicker: time ? 'Zeit' : '', dur: 2.0 })
  }
  // a punchline said in one breath (Erik 2026-12-06, TikTok ZGd4yRpva: "ihr werdet nicht von heute auf morgen /
  // reichen,"): the sentence types in on a blue screen, its last word lands big
  const lastW = bare(ws.at(-1)?.w ?? '')
  if (/von heute auf morgen|über nacht|die wahrheit ist|das geheimnis|der unterschied ist|merk dir|niemand wird|keiner wird|das ist der grund|ohne ausnahme/i.test(t) && ws.length >= 4 && ws.length <= 11 && sent.e - sent.s <= 4.6 && lastW.length >= 4 && !FUNC.test(lastW)) {
    out.push({ type: 'blueType', t: sent.s, words: ws.map((w) => [clean(w.w), r2(Math.max(0, w.s - sent.s + 0.12))]), dur: r2(Math.min(5, sent.e - sent.s + 0.9)) })
  }
  const val = ws.find((w) => VALUE.test(bare(w.w)))
  if (val) out.push({ type: 'serifWord', t: val.s, word: bare(val.w).charAt(0).toUpperCase() + bare(val.w).slice(1), frame: ['rects', 'ring', 'none'][Math.floor(r() * 3)], dur: 2.2 })
  return out
}

// words that say nothing alone (EINZIGE / INPUT on a badge row)
const EMPTY = /^(ziemlich|genau|genauer|eigentlich|natürlich|vielleicht|irgendwie|wahrscheinlich|komplett|absolut|wirklich|sogar|nämlich|übrigens|trotzdem|deswegen|deshalb|halt|eben|fuck\w*|scheiß\w*|scheiss\w*|shit\w*|kacke|arsch\w*|bitch\w*|wichser|hurensohn|verdammt\w*|einzige[nrs]?|erste[nrs]?|letzte[nrs]?|beste[nrs]?|ganze[nrs]?|andere[nrs]?|gleiche[nrs]?|nächste[nrs]?|input|output|sache|zeug)$/i
const WEAK = /^(minuten?|stunden?|sekunden?|wochen|tagen|monaten?|monats|jahren|jahres|moment|stelle|hause|toilette|junge|punkt|nacht|kaufen|schnauze|leuten|sachen|dingen|seite|mittel|fall|weg|art|stück|anfang|nähe|richtung|mitte)$/i
/** Sounds that fit a hook graphic's motion (one or two, never on every badge). */
export function hookSounds(x, r = Math.random) {
  const t = x.start
  const pick = (a) => a[Math.floor(r() * a.length)]
  switch (x.type) {
    case 'liveKpi': return [sfx(t, pick(['pro_pop_in_round.wav', 'toggle_on.wav']), 'pop', 0.4)]
    case 'ringGauge': return [sfx(t + 0.2, 'whoosh_fast_tight.wav', 'whoosh', 0.5), sfx(t + 1.3, 'ui_pop_blip.wav', 'tick', 0.25)]
    case 'lineSpike': return [sfx(t + 0.2, 'pro_whoosh_big_swell.wav', 'whoosh', 0.45), sfx(t + 1.2, 'pro_pop_in_round.wav', 'pop', 0.4)]
    case 'badges': return [sfx(t + 0.1, 'ui_pop_blip.wav', 'tick', 0.25), sfx(t + 0.1 + 2 * (x.gap ?? 0.16), 'ui_pop_blip.wav', 'tick', 0.25)]
    case 'chatToast': return x.kind === 'chat' ? [sfx(t + 0.3 + (x.typing ?? 0.7), 'pro_notify_ding_2045.wav', 'chime', 0.8)] : x.kind === 'calendar' ? [sfx(t, 'tap_glass.wav', 'tick', 0.4)] : [sfx(t, 'toggle_on.wav', 'pop', 0.4)]
    case 'postMetric': return [sfx(t, 'swipe_flick.wav', 'swish', 0.4), sfx(t + 0.5, 'pro_tap_finger.wav', 'tick', 0.3)]
    case 'promptBar': return [sfx(t + 0.3, 'pro_typing_run_soft.wav', 'typing', Math.min(1.2, String(x.text).length / 26)), sfx(t + 0.4 + String(x.text).length / 26, 'click_snap.wav', 'click', 0.3)]
    case 'weekGrid': return [sfx(t + 0.25, 'swipe_flick.wav', 'swish', 0.5)]
    case 'serifWord': return [sfx(t, pick(['whoosh_fast_crisp.wav', 'swipe_flick.wav']), 'swish', 0.45)]
    case 'versusCard': return [sfx(t + 0.45, 'click_snap.wav', 'click', 0.3), sfx(t + 0.75, 'cut_hit_punch.wav', 'hit', 0.35)]
    case 'noList': return [sfx(t + 0.45, 'click_snap.wav', 'click', 0.3)]
    case 'followCard': return [sfx(t, 'pro_pop_in_round.wav', 'pop', 0.4), sfx(t + 0.9, 'click_snap.wav', 'click', 0.3)]
    case 'verdict': return [sfx(t + 0.25, x.style === 'tape' ? 'whoosh_fast_crisp.wav' : 'swipe_flick.wav', 'swish', 0.4)]
    case 'titleSlam': return [sfx(t + 0.12, x.style === 'slam' || x.style === 'stretch' ? 'cut_hit_punch.wav' : 'whoosh_fast_crisp.wav', x.style === 'slam' || x.style === 'stretch' ? 'hit' : 'whoosh', 0.4)]
    case 'statCard': return [sfx(t, 'whoosh_fast_crisp.wav', 'whoosh', 0.4), sfx(t + 0.6, 'ui_pop_blip.wav', 'tick', 0.25)]
    case 'blueType': return [sfx(t, 'swipe_flick.wav', 'swish', 0.4)]
    case 'keyPill': return [sfx(t, pick(['pro_tap_finger.wav', 'ui_pop_blip.wav', 'toggle_on.wav']), 'pop', 0.35)]
    default: return []
  }
}

const FUNC = /^(und|oder|aber|weil|dass|wenn|dann|also|auch|noch|schon|nur|mal|einfach|wirklich|genau|gerade|jetzt|heute|immer|nicht|nichts|kein\w*|ich|du|er|sie|es|wir|ihr|mich|dich|mir|dir|uns|euch|mein\w*|dein\w*|sein\w*|unser\w*|euer\w*|der|die|das|den|dem|des|ein\w*|diese\w*|jede\w*|solche\w*|welche\w*|haben|habe|hast|hat|hatte|sein|bin|bist|ist|sind|war|waren|wird|werden|wurde|kann|kannst|können|will|willst|wollen|muss|musst|müssen|soll|sollst|würde|wäre|hätte|gemacht|gesagt|gehabt|gewesen|gesehen|gedacht|eigentlich|bisschen|irgendwie|irgendwas|irgendwann|komplett|selber|selbst|damit|dafür|darauf|deswegen|trotzdem|mittlerweile|zwischen|während|wieder|weiter|vielleicht|natürlich|überhaupt|sowieso|zumindest|außerdem|danach|davor|dabei|darüber|wenigstens|sketchy|finde|findest|circa|beziehungsweise|warte|wartet|sagen|sage|sagt|weiß|weißt|machen|mache|macht|denken|denke|denkst|glaube|glaubst|kommen|komme|gehen|gehe|lass|lasst|weile|dies|diese|irgendwo|anderen|bester|zeigt|zeigen|eben|halt|ganz|viele|vielen|mehr|krass|unter|über|rede|redest|komm|kommt|komme|bitte|okay|leute|ganze|ganzen|ganzes|ganzer|schau|schaut|schauen|guck|guckt|gucken|hört|hör|hören|genauso|sogar|solcher|solche|wirklich|einfach|echte|echtes|echten|einmal|jemand|leute|wirst|würdest)$/i
/** The strongest content word of a sentence (7+ letters, no function word), or null. */
function content(sent) {
  // nouns only when the transcript has capitals (a verb like ZUSPRICHT made a weak pill, 2026-11-14)
  const caps = sent.words.slice(1).some((w) => /^\p{Lu}/u.test(bare(w.w)))
  const c = sent.words.map((w) => bare(w.w)).filter((w) => w.length >= 7 && /^\p{L}+$/u.test(w) && (!caps || /^\p{Lu}/u.test(w)) && !FUNC.test(w) && !EMPTY.test(w) && !STOP.test(w) && !WEAK.test(w) && !EMPTY.test(w))
  return c.sort((a, b) => b.length - a.length)[0] ?? null
}

/** The strongest noun of a sentence (longest capitalised content word, not its first word), or null. */
function noun(sent) {
  const c = sent.words.slice(1).map((w) => bare(w.w)).filter((w) => /^\p{Lu}\p{Ll}{4,}$/u.test(w) && !STOP.test(w) && !WEAK.test(w) && !EMPTY.test(w))
  return c.sort((a, b) => b.length - a.length)[0] ?? null
}

/**
 * Hook scenes for a video. sentences: [{ s, e, text, words: [{ w, s, e }] }]; busy: [[t0, t1]] of every other
 * graphic; look: { accent, face }; recent: families of the last videos (the first graphic avoids their first).
 */
export function planHooks({ sentences, dur, busy = [], seed = 1, look = {}, recent = [], opener = false }) {
  const r = rng(seed ^ 0x40c)
  const surface = SURFACES[Math.floor(r() * SURFACES.length)]
  const skin = { surface, accent: look.accent || '#9CC9F5', face: look.face || 'inter' }
  const taken = busy.map(([a, b]) => [a, b])
  const free = (a, b) => a >= 0.5 && b <= dur - 0.6 && !taken.some(([x, y]) => a < y + 1.2 && b > x - MARGIN)
  const count = {}
  const scenes = []
  const place = (d) => {
    const len = d.type === 'promptBar' ? Math.min(4.2, 0.3 + d.text.length / 26 + 1.7) : d.dur
    if ((count[d.type] ?? 0) >= (['serifWord', 'keyPill', 'titleSlam', 'verdict'].includes(d.type) ? 4 : d.type === 'blueType' ? 1 : 2)) return false
    // where it is said, or up to 1.2 s later when a neighbour still holds that moment
    const ok = (a, b) => free(a, b) && !scenes.some((x) => a < x.end + GAP && b > x.start - GAP)
    // never ahead of the word (Benya 2026-11-14: "der soll das währenddessen machen"); a little late is fine
    const shift = [0, 0.3, 0.6].find((k) => ok(r2(Math.max(0.5, d.t - 0.12) + k), r2(Math.max(0.5, d.t - 0.12) + k + len)))
    if (shift == null) return false
    const t0 = r2(Math.max(0.5, d.t - 0.12) + shift)
    const t1 = r2(t0 + len)
    const { t, dur: _d, ...rest } = d
    void t
    void _d
    scenes.push({ ...skin, enter: ENTERS[Math.floor(r() * ENTERS.length)], y: r2(0.45 + r() * 0.03), ...rest, start: t0, end: t1 })
    taken.push([t0, t1])
    count[d.type] = (count[d.type] ?? 0) + 1
    return true
  }
  // triggered graphics first, rarer families before the serif word
  const cands = sentences.flatMap((s) => triggers(s, r).map((d) => ({ ...d, s })))
  const rank = (d) => (d.type === 'serifWord' ? 1 : 0) + (recent.slice(-2).includes(d.type) ? 0.5 : 0)
  for (const d of cands.sort((a, b) => rank(a) - rank(b) || a.t - b.t)) place(d)
  // gaps without any graphic: the strongest noun of a sentence in the gap as a serif word
  const all = () => [...taken].sort((a, b) => a[0] - b[0])
  for (const s of sentences) {
    const prev = all().filter(([, b]) => b <= s.s).at(-1)?.[1] ?? 0
    const next = all().find(([a]) => a >= s.s)?.[0] ?? dur
    if (s.s - prev < GAP_FILL / 2 && next - s.s < GAP_FILL / 2) continue
    if (next - prev < GAP_FILL) continue
    // the strongest noun, else the strongest content word ("verkaufen", "scammen") in caps
    const nw = noun(s)
    const w = nw ?? content(s)
    if (!w) continue
    const said = s.words.find((x) => bare(x.w).toLowerCase() === w.toLowerCase())?.s
    // only where it is said: pulled ahead to fit the gap it stood up to 6 s early (Benya 2026-11-14)
    const lo = prev + 1.25
    const hi = next - GAP - 1.6
    if (said == null || said < lo || said > hi) continue
    const at = said
    // the filler alternates: serif word, key pill (icon by meaning)
    const icon = /geld|euro|gehalt|lohn|umsatz|gewinn|kapital|preis|kosten|konto|einkommen/i.test(w) ? 'coin' : /zeit|stunde|minute|uhr|tag|abend|morgen|jahr/i.test(w) ? 'clock' : /nachricht|chat|gespräch|kunde/i.test(w) ? 'chat' : 'spark'
    // the least used of three filler looks; a title slam in one of its styles counts as one
    const order = ['serifWord', 'keyPill', 'titleSlam', 'verdict'].sort((a, b) => (count[a] ?? 0) - (count[b] ?? 0) || r() - 0.5)
    const make = (f) => f === 'verdict' ? { type: 'verdict', t: at, text: w.toUpperCase(), style: r() < 0.5 ? 'circle' : 'tape', color: skin.accent, face: skin.face === 'anton' ? 'anton' : 'inter', dur: 1.8 } : !nw && f === 'serifWord' ? { type: 'titleSlam', t: at, text: w.toUpperCase(), style: ['slam', 'mask', 'split', 'box', 'outline', 'stretch', 'blur'][Math.floor(r() * 7)], hot: r() < 0.4, dur: 1.7 } : f === 'keyPill' ? { type: 'keyPill', t: at, word: nw ? w : w.toUpperCase(), icon, dur: 2.0 } : f === 'titleSlam' ? { type: 'titleSlam', t: at, text: w.toUpperCase(), style: ['slam', 'mask', 'split', 'box', 'outline', 'stretch', 'blur'][Math.floor(r() * 7)], hot: r() < 0.4, dur: 1.7 } : { type: 'serifWord', t: at, word: w, frame: ['rects', 'ring', 'none'][Math.floor(r() * 3)], kicker: '', dur: 2.0 }
    for (const f of order) if (place(make(f))) break
  }
  // the hook (Benya 2026-11-13: "die Effekte müssen immer am Anfang als Hook sein, erste 3 Sekunden direkt"):
  // a title lands at 0.3 s when nothing else is there by 0.6 s, then a second quick beat before 3 s
  if (opener) {
    const starts = () => [...taken, ...scenes.map((x) => [x.start, x.end])].sort((a, b) => a[0] - b[0])
    const early = sentences.filter((x) => x.s < 3.2).flatMap((x) => x.words)
    // an amount said early is the best hook ("497 Euro" -> 497 €); else the strongest word. Each lands when
    // it is said (Benya 2026-11-14: the words stood seconds before he said them), so only words of the first
    // ~2.4 s qualify.
    const amt = early.findIndex((w, i) => /^\d[\d.,]*$/.test(bare(w.w)) && Number(bare(w.w).replace(/[.,]/g, '')) >= 10 && /^(euro|€|k|tausend)/i.test(bare(early[i + 1]?.w ?? '')))
    const strong = [...(amt >= 0 ? [{ w: `${bare(early[amt].w)} €`, s: early[amt].s }] : []), ...early.map((w) => ({ w: bare(w.w), s: w.s })).filter(({ w }) => w.length >= 4 && /^[\p{L}-]+$/u.test(w) && !FUNC.test(w) && !STOP.test(w) && !WEAK.test(w))].filter((x) => x.s <= 2.4)
    const shown = new Set(scenes.map((x) => String(x.text ?? x.word ?? '').toUpperCase()))
    const ranked = strong.filter((x, i, a) => a.findIndex((y) => y.w === x.w) === i && !shown.has(x.w.toUpperCase())).sort((a, b) => Number(/€$/.test(b.w)) - Number(/€$/.test(a.w)) || Number(/^\p{Lu}/u.test(b.w)) - Number(/^\p{Lu}/u.test(a.w)) || b.w.length - a.w.length)
    const clash = (a, b) => starts().some(([x, y]) => a < y + 0.1 && b > x - 0.1)
    const top = ranked[0]
    let after = 0
    if (top) {
      const t0 = r2(Math.max(0.3, top.s - 0.12))
      const end = r2(Math.min(t0 + 1.6, (starts().find(([x]) => x > t0)?.[0] ?? Infinity) - 0.15))
      if (end - t0 >= 0.8 && !clash(t0, end)) {
        const styles = ['slam', 'mask', 'split', 'box', 'stretch', 'blur']
        scenes.push({ ...skin, type: 'titleSlam', start: t0, end, text: top.w.toUpperCase(), style: styles[Math.floor(r() * styles.length)], hot: r() < 0.5, y: 0.46 })
        taken.push([t0, end])
        after = end + 0.12
      }
    }
    // second beat: a pill with the next strong word, when it is said, if the first 3 s still have room
    const nxt = ranked.find((x) => x.s - 0.12 >= after && !scenes.some((y) => (y.text ?? y.word ?? '').toUpperCase() === x.w.toUpperCase()))
    if (nxt) {
      const t0 = r2(Math.max(0.3, nxt.s - 0.12))
      const t1 = r2(t0 + 1.3)
      if (t0 <= 2.4 && !clash(t0, t1)) {
        scenes.push({ ...skin, type: 'keyPill', start: t0, end: t1, word: /^\p{Lu}/u.test(nxt.w) ? nxt.w : nxt.w.toUpperCase(), icon: 'spark', enter: ['pop', 'zoom', 'slide'][Math.floor(r() * 3)], y: 0.47 })
        taken.push([t0, t1])
      }
    }
  }
  scenes.sort((a, b) => a.start - b.start)
  const sounds = scenes.flatMap((x) => hookSounds(x, r))
  return { scenes, sfx: sounds, families: [...new Set(scenes.map((x) => x.type))], surface }
}
