// Claude plans the line graphics (user 2026-11-17: the labels taken mechanically from the transcript made no sense,
// "Dubai, Tage, TikTok" in an orbit, one lone gear "JAHR"). Like Joseph's editor brain: for every graphic window it reads
// what is said and picks the scene that shows it, with short German labels. Falls back to the rule plan on any error.
import Anthropic from '@anthropic-ai/sdk'
import { MODEL } from './director.mjs'
import { blankTexts, extendToClause, kineticTiming, locatePhrase } from './refedit.mjs'
import { MG_MAX } from './structure.mjs'

const COMPS = ['lstamp', 'lcounter', 'lgears', 'lorbit', 'lbars', 'lcurve', 'jkinetic', 'none']
const S = (x) => ({ type: 'string', description: x })
const schema = {
  type: 'object',
  additionalProperties: false,
  required: ['scenes'],
  properties: {
    scenes: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['i', 'comp', 'title', 'items', 'center', 'stamp', 'value', 'suffix', 'winner', 'phrase'],
        properties: {
          i: { type: 'integer' },
          comp: { type: 'string', enum: COMPS },
          title: S('kurze Überschrift, 1-3 Wörter, Deutsch, oder leer'),
          items: { type: 'array', items: S('Label, 1-2 Wörter'), description: 'lstamp: 1-3 falsche Annahmen (je 2-5 Wörter); lgears: 2-3 Schritte; lorbit: 3-5 Kanäle/Dinge; lbars: genau 2 Labels (vorher, nachher); lcurve: 2-3 Meilensteine; sonst leer' },
          center: S('lorbit: Wort in der Mitte (1 Wort), sonst leer'),
          stamp: S('lstamp: Urteil in 1 Wort (FALSCH, NEIN, 0 €), sonst leer'),
          value: { type: 'number', description: 'lcounter/lcurve: die genannte Zahl; lbars: Wert des zweiten Balkens; sonst 0' },
          suffix: S('Einheit, z. B. €, Kunden, %, oder leer'),
          winner: { type: 'number', description: 'lbars: Wert des ersten Balkens; sonst 0' },
          phrase: S('jkinetic: ein ganzer Teilsatz in 3-7 Wörtern, wörtlich und am Stück so gesagt, der am ANFANG des Fensters beginnt; sonst leer'),
        },
      },
    },
  },
}

const SYSTEM = `Du planst Motion Graphics für ein deutsches Talking-Head-Video im Stil von Erklärvideos (dunkle Bühne, dünne Linien).
Für jedes Grafik-Fenster bekommst du, was in diesem Moment gesagt wird. Wähle die Szene, die das Gesagte am besten ZEIGT:
- lstamp: er räumt mit Annahmen/Fehlern auf ("das bringt nichts", "nicht X") -> items = die falschen Annahmen kurz, stamp = Urteil.
- lcounter: er nennt eine konkrete Zahl/Summe -> value, suffix, title = worum es geht.
- lcurve: Wachstum über Zeit (Umsatz nach Monaten, steigt) -> value (Endwert), items = Meilensteine (z. B. "Monat 1", "Monat 6").
- lbars: Vergleich vorher/nachher oder A gegen B mit Zahlen -> items = 2 Labels, winner = erster Wert, value = zweiter Wert.
- lgears: ein Ablauf/System aus 2-3 Schritten, die ineinandergreifen -> items = Schritte.
- lorbit: mehrere Kanäle/Dinge um eine Mitte (3-5) -> center + items.
- jkinetic: eine starke Aussage ohne Bildidee -> phrase: ein ganzer Teilsatz, wörtlich und am Stück so gesagt, der am ANFANG
  des Fensters beginnt (aus "Teilsätze" nehmen). Ein Satz vom Ende des Fensters lässt die Bühne sekundenlang leer.
- none: nichts Sinnvolles zu zeigen.
Regeln: Alles, was im Bild steht, wird gesagt: Labels kurz, sinnvoll, korrekt geschrieben, nur aus dem Gesagten oder dem Thema
(nichts erfinden, keine Zahlen erfinden, keine Zusätze wie "nach 6 Monaten"). Jede Szene höchstens 2x pro Video, jkinetic
höchstens 3x; lieber "none" als eine Wiederholung oder ein sinnloses Bild. Nie zwei gleiche Szenen direkt nacheinander.`

/** The whole clauses (to a , . ; : ! ?) whose first word is said from `a` to `b`, at most 7 words each, with their times. */
export function clausesIn(words, a, b, maxWords = 7) {
  const out = []
  for (let i = 0; i < words.length; i++) {
    const w = words[i]
    if (w.s < a || w.s > b) continue
    if (i > 0 && !/[,.;:!?…]$/.test(String(words[i - 1].w)) && w.s - words[i - 1].s < 1.2) continue
    let j = i
    while (j < words.length - 1 && j - i + 1 < maxWords && !/[,.;:!?…]$/.test(String(words[j].w))) j++
    const run = words.slice(i, j + 1)
    out.push({ text: run.map((v) => String(v.w).replace(/^[-–]+/, '').replace(/[,;:.]+$/, '')).join(' '), start: Math.round(w.s * 100) / 100, end: Math.round((run.at(-1).e ?? run.at(-1).s + 0.3) * 100) / 100, whole: /[,.;:!?…]$/.test(String(run.at(-1).w)) })
  }
  return out
}

/** plan: [{ start, end }] graphic windows; sentences: [{ words: [{ w, s, e }] }]. Returns [{ i, comp, ...vars }] or null. */
export async function planLineScenes({ plan, sentences, apiKey, client, topic = '', log = () => {} }) {
  if (!client && !apiKey) return null
  const words = sentences.flatMap((x) => x.words)
  const said = (a, b) => words.filter((w) => w.s >= a && w.s <= b).map((w) => w.w).join(' ')
  const lines = plan.map((x, i) => `[${i}] ${x.start.toFixed(1)}-${x.end.toFixed(1)} s: vorher: "${said(x.start - 4, x.start - 0.01)}" | jetzt: "${said(x.start - 0.3, x.end + 0.5)}" | Teilsätze ab Fensterbeginn: ${clausesIn(words, x.start - 0.3, x.start + 1.5).map((c) => `"${c.text}"`).join(', ') || '-'}`)
  const c = client ?? new Anthropic({ apiKey, maxRetries: 2, timeout: 180_000 })
  try {
    const msg = await c.beta.messages.stream({
      model: MODEL,
      max_tokens: 6000,
      thinking: { type: 'adaptive' },
      output_config: { effort: 'low', format: { type: 'json_schema', schema } },
      system: SYSTEM,
      messages: [{ role: 'user', content: `${topic ? `Thema des Videos (vom Kunden): "${topic}"\n` : ''}Ganzes Video (Kontext): "${words.map((w) => w.w).join(' ')}"\n\nGrafik-Fenster:\n${lines.join('\n')}` }],
    }).finalMessage()
    if (msg.stop_reason === 'refusal' || msg.stop_reason === 'max_tokens') return null
    const text = msg.content.find((b) => b.type === 'text')?.text ?? ''
    const out = JSON.parse(text).scenes
    log(`  Grafik-Planung (Claude): ${out.map((s) => `${s.i}:${s.comp}`).join(' ')}`)
    return Array.isArray(out) ? out : null
  } catch (e) {
    log(`  Grafik-Planung (Claude) nicht möglich (${String(e?.status ?? e?.name ?? 'Fehler')}), Regel-Planung`)
    return null
  }
}

/**
 * Turns Claude's choices into scene inserts (timed on the windows), enforcing the variety rules again.
 * jkinetic: its phrase must be said, as one run, from the window on; the scene moves onto those words (first word within
 * 0.3 s of the scene start) and ends after the last one, before the next window (refedit kineticTiming). A phrase that is
 * not said there, or does not fit, is left out and reported in `skipped` (with `onSkip`), never shown made up or cut.
 */
export function applyLineScenes(plan, choices, { palette = {}, sentences = [], dur = Infinity, onSkip = () => {} } = {}) {
  const words = sentences.flatMap((x) => x.words)
  const count = {}
  const out = []
  // the latest end of a scene in window i: the next window's start (0.3 s gap), the video's end for the last
  const maxEndOf = (x) => {
    const nx = plan.find((y) => y.start > x.start + 0.01)
    return nx ? nx.start - 0.3 : Math.min(dur - 0.6, Math.max(x.end, x.start + 3.2) + 1.5)
  }
  for (const ch of choices) {
    let x = ch.start != null ? { start: ch.start, end: ch.end } : plan[ch.i]
    if (!x || ch.comp === 'none') continue
    // no graphic longer than MG_MAX (owner 2026-12-14: "Motion Graphics sind oft zu lang"); its landing stays inside
    if (x.end - x.start > MG_MAX) x = { ...x, end: Math.round((x.start + MG_MAX) * 100) / 100 }
    // any scene with its variables given as they are (3D and Joseph scenes; times already on the spoken words)
    if (ch.vars) {
      count[ch.comp] = (count[ch.comp] ?? 0) + 1
      out.push({ ...x, type: 'hfInsert', land: Math.min(ch.land ?? 0.3, Math.max(0.1, x.end - x.start - 0.5)), comp: ch.comp, family: 'full', ...(ch.design ? { design: String(ch.design) } : {}), vars: { ...blankTexts(ch.comp, ch.vars), ...(String(ch.comp).startsWith('l') || ch.comp === 'jkinetic' ? palette : {}), cam: ch.vars.cam ?? out.length % 4 } })
      continue
    }
    // jkinetic up to 4 (every one gets another statement design, lib/mgdesign.mjs rankDesigns), the rest 2
    const cap = ch.comp === 'jkinetic' ? 4 : 2
    if ((count[ch.comp] ?? 0) >= cap || out.at(-1)?.comp === ch.comp) continue
    const d = x.end - x.start
    const its = (ch.items ?? []).filter(Boolean)
    const at = (k, n) => Math.round((0.2 + (k * Math.max(0.3, d - 1.4)) / Math.max(1, n)) * 100) / 100
    let vars
    if (ch.comp === 'lstamp' && its.length) vars = { items: its.slice(0, 3).map((t, k) => [t, at(k, 3)]), stamp: ch.stamp || 'FALSCH', stampAt: Math.max(1, d - 1), title: ch.title || '', word: '' }
    else if (ch.comp === 'lcounter' && ch.value > 0) vars = { value: ch.value, suffix: ch.suffix || '', label: ch.title || '', word: '', landAt: Math.min(d - 0.8, 1.5) }
    // milestones sit along the curve (positions 0.3 .. 0.8, not seconds); without plan items they stay unlabelled
    else if (ch.comp === 'lcurve' && ch.value > 0) vars = { points: (its.length >= 2 ? its.slice(0, 3) : ['', '']).map((t, k, a) => [t, Math.round((0.3 + (k * 0.5) / Math.max(1, a.length - 1)) * 100) / 100]), value: ch.value, suffix: ch.suffix || '', label: '', word: ch.title || '' }
    else if (ch.comp === 'lbars' && its.length >= 2 && ch.value > 0) vars = { items: [[its[0], ch.winner || 0], [its[1], ch.value]], suffix: ch.suffix || '', winner: 1, title: ch.title || '' }
    else if (ch.comp === 'lgears' && its.length >= 2) vars = { items: its.slice(0, 3).map((t, k) => [t, at(k, 3)]), title: ch.title || '', label: '' }
    else if (ch.comp === 'lorbit' && its.length >= 3) vars = { center: ch.center || 'Du', items: its.slice(0, 5).map((t, k) => [t, at(k, 5)]), highlight: Math.min(4, its.length - 1), label: '', title: ch.title || '' }
    // the call to action: the spoken verb (title) and the word to comment (phrase or first item)
    else if (ch.comp === 'kommentar' && (ch.phrase || its[0])) vars = { word: String(ch.phrase || its[0]).toUpperCase().slice(0, 14), title: ch.title || 'Kommentiere' }
    else if (ch.comp === 'jkinetic' && ch.phrase) {
      const maxEnd = maxEndOf(x)
      const hit = locatePhrase(ch.phrase, words, { from: x.start - 0.4, to: maxEnd - 1 })
      const kOpt = { minStart: Math.max(0, x.start - 0.45, (out.at(-1)?.end ?? -1) + 0.3), maxEnd }
      // the whole clause when it ends within three more words and still fits, else the phrase as planned
      const ext = hit && extendToClause(hit)
      const kx = ext && ext !== hit ? kineticTiming(ext, kOpt) : null
      let k = kx?.words.length === ext?.words.length ? kx : hit && kineticTiming(hit, kOpt)
      // a long phrase would stand longer than MG_MAX: time it again ending at start + MG_MAX (that shortens the phrase)
      if (k && k.end - k.start > MG_MAX) k = kineticTiming(hit, { ...kOpt, maxEnd: Math.min(kOpt.maxEnd, k.start + MG_MAX) })
      if (!k) {
        onSkip({ i: ch.i, comp: ch.comp, phrase: ch.phrase, reason: hit ? 'passt nicht vor die nächste Grafik' : 'so nicht gesagt' })
        continue
      }
      x = { start: k.start, end: k.end }
      vars = { phrases: [[k.text, 0.02]], words: k.words }
    }
    if (!vars) continue
    count[ch.comp] = (count[ch.comp] ?? 0) + 1
    // `design`: the plan may name the design of this graphic (lib/mgdesign.mjs applyDesigns takes it when it fits the kind)
    out.push({ ...x, type: 'hfInsert', land: 0.3, comp: ch.comp, family: 'full', ...(ch.design ? { design: String(ch.design) } : {}), vars: { ...blankTexts(ch.comp, vars), ...palette, cam: out.length % 4 } })
  }
  return out
}
