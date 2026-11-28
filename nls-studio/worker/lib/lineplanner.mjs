// Claude plans the line graphics (user 2026-11-17: the labels taken mechanically from the transcript made no sense,
// "Dubai, Tage, TikTok" in an orbit, one lone gear "JAHR"). Like Joseph's editor brain: for every graphic window it reads
// what is said and picks the scene that shows it, with short German labels. Falls back to the rule plan on any error.
import Anthropic from '@anthropic-ai/sdk'
import { MODEL } from './director.mjs'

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
          phrase: S('jkinetic: der Kernsatz in 3-7 Wörtern, wörtlich aus dem Gesagten; sonst leer'),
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
- jkinetic: eine starke Aussage ohne Bildidee -> phrase wörtlich.
- none: nichts Sinnvolles zu zeigen.
Regeln: Labels kurz, sinnvoll, korrekt geschrieben, nur aus dem Gesagten (nichts erfinden, keine Zahlen erfinden). Jede Szene
höchstens 2x pro Video, jkinetic höchstens 3x; lieber "none" als eine Wiederholung oder ein sinnloses Bild. Nie zwei gleiche
Szenen direkt nacheinander.`

/** plan: [{ start, end }] graphic windows; sentences: [{ words: [{ w, s, e }] }]. Returns [{ i, comp, ...vars }] or null. */
export async function planLineScenes({ plan, sentences, apiKey, client, log = () => {} }) {
  if (!client && !apiKey) return null
  const words = sentences.flatMap((x) => x.words)
  const said = (a, b) => words.filter((w) => w.s >= a && w.s <= b).map((w) => w.w).join(' ')
  const lines = plan.map((x, i) => `[${i}] ${x.start.toFixed(1)}-${x.end.toFixed(1)} s: vorher: "${said(x.start - 4, x.start - 0.01)}" | jetzt: "${said(x.start - 0.3, x.end + 0.5)}"`)
  const c = client ?? new Anthropic({ apiKey, maxRetries: 2, timeout: 180_000 })
  try {
    const msg = await c.beta.messages.stream({
      model: MODEL,
      max_tokens: 6000,
      thinking: { type: 'adaptive' },
      output_config: { effort: 'low', format: { type: 'json_schema', schema } },
      system: SYSTEM,
      messages: [{ role: 'user', content: `Ganzes Video (Kontext): "${words.map((w) => w.w).join(' ')}"\n\nGrafik-Fenster:\n${lines.join('\n')}` }],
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

/** Turns Claude's choices into scene inserts (timed on the windows), enforcing the variety rules again. */
export function applyLineScenes(plan, choices, { palette = {}, sentences = [] } = {}) {
  const words = sentences.flatMap((x) => x.words)
  const count = {}
  const out = []
  for (const ch of choices) {
    const x = ch.start != null ? { start: ch.start, end: ch.end } : plan[ch.i]
    if (!x || ch.comp === 'none') continue
    // any scene with its variables given as they are (3D and Joseph scenes; times already on the spoken words)
    if (ch.vars) {
      count[ch.comp] = (count[ch.comp] ?? 0) + 1
      out.push({ ...x, type: 'hfInsert', land: ch.land ?? 0.3, comp: ch.comp, family: 'full', vars: { ...ch.vars, ...(String(ch.comp).startsWith('l') || ch.comp === 'jkinetic' ? palette : {}), cam: ch.vars.cam ?? out.length % 4 } })
      continue
    }
    const cap = ch.comp === 'jkinetic' ? 3 : 2
    if ((count[ch.comp] ?? 0) >= cap || out.at(-1)?.comp === ch.comp) continue
    const d = x.end - x.start
    const its = (ch.items ?? []).filter(Boolean)
    const at = (k, n) => Math.round((0.2 + (k * Math.max(0.3, d - 1.4)) / Math.max(1, n)) * 100) / 100
    let vars
    if (ch.comp === 'lstamp' && its.length) vars = { items: its.slice(0, 3).map((t, k) => [t, at(k, 3)]), stamp: ch.stamp || 'FALSCH', stampAt: Math.max(1, d - 1), title: ch.title || '', word: '' }
    else if (ch.comp === 'lcounter' && ch.value > 0) vars = { value: ch.value, suffix: ch.suffix || '', label: ch.title || '', word: '', landAt: Math.min(d - 0.8, 1.5) }
    else if (ch.comp === 'lcurve' && ch.value > 0) vars = { points: (its.length ? its : ['Start', 'Heute']).slice(0, 3).map((t, k) => [t, at(k, 3)]), value: ch.value, suffix: ch.suffix || '', word: ch.title || '' }
    else if (ch.comp === 'lbars' && its.length >= 2 && ch.value > 0) vars = { items: [[its[0], ch.winner || 0], [its[1], ch.value]], suffix: ch.suffix || '', winner: 1, title: ch.title || '' }
    else if (ch.comp === 'lgears' && its.length >= 2) vars = { items: its.slice(0, 3).map((t, k) => [t, at(k, 3)]), title: ch.title || '' }
    else if (ch.comp === 'lorbit' && its.length >= 3) vars = { center: ch.center || 'Du', items: its.slice(0, 5).map((t, k) => [t, at(k, 5)]), highlight: Math.min(4, its.length - 1), label: '', title: ch.title || '' }
    else if (ch.comp === 'jkinetic' && ch.phrase) {
      const ws = String(ch.phrase).split(/\s+/).filter(Boolean)
      // each word on its spoken time when it is found in the window, else spread
      const win = words.filter((w) => w.s >= x.start - 0.3 && w.s <= x.end + 0.5)
      vars = { phrases: [[ws.join(' '), 0.02]], words: ws.map((w, k) => { const hit = win.find((v) => v.w.replace(/[^\p{L}\p{N}]/gu, '').toLowerCase() === w.replace(/[^\p{L}\p{N}]/gu, '').toLowerCase()); return [w, Math.round(Math.max(0.02 + k * 0.03, hit ? hit.s - x.start : 0.15 + k * 0.3) * 100) / 100, 0] }) }
    }
    if (!vars) continue
    count[ch.comp] = (count[ch.comp] ?? 0) + 1
    out.push({ ...x, type: 'hfInsert', land: 0.3, comp: ch.comp, family: 'full', vars: { ...vars, ...palette, cam: out.length % 4 } })
  }
  return out
}
