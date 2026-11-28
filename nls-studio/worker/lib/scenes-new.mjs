// The new designed line scenes of Just cut (2026-11-25, owner: "mehr Variation", but every graphic a designed idea in
// the approved look of JustCut-mix2-take5, never text on a coloured card). Each entry is one scene file in
// mograph/compositions/ (built from mograph/kit/scenes/ by tools/build-nscenes.mjs) with one distinct visual idea.
//
// Entry format (read by the planner / scenepick.mjs):
//   comp     scene name = file mograph/compositions/<comp>.html = HyperFrames composition id
//   kind     what the scene shows; one of KINDS (the same words scenepick.mjs uses, plus comparison / duration / proof)
//   also     other kinds the same scene can carry with the same variables (optional)
//   idea     the visual idea in one line (for the director prompt and for humans)
//   vars     every variable the scene reads: name -> type and meaning. All text and numbers on screen come from these;
//            nothing is hard-coded. A `?` after the type = optional.
//   minDur / maxDur   scene length in seconds (one-beat scenes 1.6-2.4, step scenes as long as their spoken steps)
//   example  variables of a typical use (German, as he says it), `dur` included; the test and the sheet render it
//
// Common variables of EVERY scene (not repeated per entry):
//   dur      number   scene length in seconds (else the host's data-duration)
//   bg, bg2, ink, dim, accent, accent2   '#rrggbb'   the footage palette of lib/palette.mjs (black + gold without it);
//            the scenes lift any text colour to at least 4.5:1 on the stage themselves
//   cam      0-3      camera path (as in the l* scenes), mir: 1 mirrors it
//   label    string?  kicker in tracked caps ("Letzte", "pro Monat")
//   word     string?  the feeling word in serif italic under the kicker ("30 Tage", "der Unterschied")
// Times (at..., landAt, the t of list items) are seconds from the scene start: put them on the spoken word. Numbers are
// plain numbers (5000, not "5.000"); the scene formats them German and counts them up.
// Every number shown must be one he says (QA gate checkVoice): the scenes never derive a number of their own.
//
// Render: like every other scene, via lib/hfinsert.mjs renderHf (comp + vars). Portrait and landscape are both laid
// out by the scene; text is measured with the real fonts and kept inside 10-90 % of the width (wrap, then shrink).
export const KINDS = ['number', 'negation', 'list', 'steps', 'statement', 'call', 'brand', 'comparison', 'duration', 'proof']

// a footage palette like lib/palette.mjs gives, for sheets and tests
export const SHEET_PALETTE = { bg: '#0B0F12', bg2: '#141A1F', ink: '#F2F2EE', accent: '#E8C27A', accent2: '#7FB8A4', dim: '#5B6670' }

// line icons the scenes can draw (ngleichung badges)
export const SCENE_ICONS = ['euro', 'phone', 'user', 'chat', 'check', 'cross', 'video', 'clock', 'doc', 'bolt', 'star', 'chart', 'laptop', 'pin', 'bag', 'home']

// the palette of the approved video JustCut-mix2-take5 (sampled from its graphics), for the comparison sheet
export const APPROVED_PALETTE = { bg: '#14100B', bg2: '#172623', ink: '#EDF3EE', accent: '#D9A688', accent2: '#8FE0CC', dim: '#8A9A94' }

export const NEW_SCENES = [
  {
    comp: 'nwaage', kind: 'comparison',
    idea: 'balance scale: the first amount lands on its pan, the second swings the beam over to the heavier side',
    vars: { left: '[name: string, value: number] the first amount said', right: '[name, value] the second amount', suffix: "string? unit after both values ('€')", atA: 'number? time the first amount is said', atB: 'number? time the second amount is said' },
    minDur: 2.0, maxDur: 3.0,
    example: { dur: 2.4, left: ['Mini-Job', 520], right: ['High-Ticket Sales', 5000], suffix: '€', label: 'pro Monat', word: 'der Unterschied', atA: 0.5, atB: 1.2 },
  },
  {
    comp: 'nuhr', kind: 'duration',
    idea: 'stopwatch: the pointer runs to the spoken duration, a hatched band fills behind it, the crown clicks',
    vars: { to: 'number the duration (60)', from: 'number? start of a range ("30-60 Minuten" -> from 30, to 60)', unit: "string? unit inside the dial ('Minuten', 'Sekunden', 'Stunden')", scale: 'number? full circle of the dial (default 60; 12 or 24 for Stunden)', landAt: 'number? time the duration is said' },
    minDur: 1.6, maxDur: 2.6,
    example: { dur: 2.2, from: 30, to: 60, unit: 'Minuten', label: 'am Tag', word: 'mehr nicht', landAt: 1.2 },
  },
  {
    comp: 'nkalender', kind: 'duration', also: ['number'],
    idea: 'calendar sheet: the days tick off one by one, the last one lands in the accent; an amount can count beside it',
    vars: { days: 'number 2-100, the span ("letzte 30 Tage" -> 30)', unit: "string? word in the sheet's header ('Tage')", mark: "'check' | 'cross'? how a day is marked", value: 'number? amount earned in that span, counts up after the days', suffix: "string? unit of value ('€')", landAt: 'number? time the span is said', valueAt: 'number? time the amount is said' },
    minDur: 1.8, maxDur: 3.0,
    example: { dur: 2.6, days: 30, unit: 'Tage', label: 'Letzte', word: '30 Tage', value: 50000, suffix: '€', landAt: 1.2, valueAt: 1.8 },
  },
  {
    comp: 'nteil', kind: 'number', also: ['duration'],
    idea: 'share of a whole: a ring of segments, the spoken share fills in the accent and lifts out ("eine von 24 Stunden", "20 %")',
    vars: { total: 'number the whole (24; 100 for a percentage)', part: 'number the share (1; the percentage itself with unit "%")', unit: "string? what is counted ('Stunden'); '%' shows the share as a percentage", sub: 'string? line under a percentage', landAt: 'number? time the share is said' },
    minDur: 1.6, maxDur: 2.6,
    example: { dur: 2.2, total: 24, part: 1, unit: 'Stunden', label: 'Du brauchst', word: 'eine Stunde', landAt: 1.15 },
  },
  {
    comp: 'ncheck', kind: 'list', also: ['negation'],
    idea: 'clipboard checklist: each line arrives on its word and is ticked (needed) or crossed out and dimmed (not needed)',
    vars: { items: '[[text: string, t: number?, ok: 0 | 1], ...] 2-4 lines; ok 1 = tick, 0 = cross', title: 'string? header of the clipboard' },
    minDur: 2.0, maxDur: 4.4,
    example: { dur: 3.2, items: [['Startkapital', 0.6, 0], ['eigenes Produkt', 1.25, 0], ['nur dein Handy', 2.0, 1]], title: 'Was du brauchst', label: 'Kein Risiko', word: 'nur das' },
  },
  {
    comp: 'ntrichter', kind: 'steps', also: ['number'],
    idea: 'funnel: dots rain through tiers that narrow, each tier lights on its word with its number, the last in the accent',
    vars: { items: '[[name: string, value: number?, t: number?], ...] 2-4 stages from wide to narrow', suffix: 'string? unit after every value' },
    minDur: 2.2, maxDur: 4.6,
    example: { dur: 3.4, items: [['Leads', 100, 0.6], ['Gespräche', 20, 1.35], ['Abschlüsse', 5, 2.1]], label: 'So läuft', word: 'der Vertrieb' },
  },
  {
    comp: 'nmuenzen', kind: 'number',
    idea: 'coin stacks: coins drop onto a row of rising stacks while the amount counts, the last coin lands in the accent',
    vars: { value: 'number the amount', suffix: "string? unit ('€')", stacks: 'number? 3-6 stacks (5)', sub: 'string? tracked caps under the amount ("pro Monat")', landAt: 'number? time the amount is said' },
    minDur: 1.6, maxDur: 2.8,
    example: { dur: 2.4, value: 10000, suffix: '€', label: 'Deine ersten', word: 'im Monat', landAt: 1.35 },
  },
  {
    comp: 'nchat', kind: 'call', also: ['statement'],
    idea: 'chat on a line-art phone: the other side types, the message pops, the answer goes out in the accent with its ticks',
    vars: { messages: "[[text: string, t: number?, side: 'in' | 'out'], ...] 1-3 messages, as they are said", name: 'string? name in the chat header' },
    minDur: 2.0, maxDur: 4.0,
    example: { dur: 3.0, messages: [['Bro, wie machst du das?', 0.75, 'in'], ['Schreib mir SKILL', 1.7, 'out']], name: 'Erik', label: 'Schreib mir', word: 'das Wort Skill' },
  },
  {
    comp: 'nnotif', kind: 'proof', also: ['number'],
    idea: 'notification feed: a bell rings, a sale drops in on every ping and the earlier ones step down and dim, the total counts along',
    vars: { title: "string? line of each notification ('Neuer Verkauf')", count: 'number? 2-5 notifications (3)', amount: 'number? amount on each notification', items: '[[title, amount?, t?], ...]? instead of title/count/amount', total: 'number? the sum he says, counts up with the pings', suffix: "string? unit ('€')" },
    minDur: 2.0, maxDur: 3.8,
    example: { dur: 3.0, title: 'Neuer Verkauf', count: 3, amount: 2500, total: 7500, suffix: '€', label: 'Allein', word: 'heute' },
  },
  {
    comp: 'ngleichung', kind: 'statement',
    idea: 'equation: two badges and a drawn plus, an equals sign, the result badge slams in larger in the accent ("Handy + Skill = Einkommen")',
    vars: { a: '[name: string, icon: string?] first part; icon is one of SCENE_ICONS, without one the initial is shown', b: '[name, icon?] second part', c: '[name, icon?] the result', op: "'+' | 'x'? operator between a and b", atA: 'number? time a is said', atB: 'number? time b is said', atC: 'number? time the result is said' },
    minDur: 2.2, maxDur: 3.6,
    example: { dur: 2.8, a: ['Handy', 'phone'], b: ['Skill', 'bolt'], c: ['Einkommen', 'euro'], atA: 0.45, atB: 1.0, atC: 1.7, label: 'Mehr brauchst', word: 'du nicht' },
  },
  {
    comp: 'nlupe', kind: 'proof', also: ['number'],
    idea: 'magnifier: a glass glides over a statement sheet and stops on the one amount, large and sharp under the lens',
    vars: { value: 'number the amount on the sheet', suffix: "string? unit ('€')", row: "string? name of that line ('Auszahlung')", title: "string? header of the sheet ('Kontoauszug')", landAt: 'number? time the amount is said' },
    minDur: 1.8, maxDur: 3.0,
    example: { dur: 2.4, value: 50000, suffix: '€', row: 'Auszahlung', title: 'Kontoauszug', label: 'Schau', word: 'genau hin', landAt: 1.35 },
  },
  {
    comp: 'nprovision', kind: 'number', also: ['comparison'],
    idea: 'commission split: a bar is the deal, a dashed cut frees your share, the piece lifts out and its amount counts',
    vars: { deal: 'number value of the deal', share: 'number your part of it', percent: 'number? the percentage, only when he says it', suffix: "string? unit ('€')", dealLabel: "string? name of the deal ('Deal')", shareLabel: "string? name of the share ('Deine Provision')", atDeal: 'number? time the deal value is said', atShare: 'number? time the share is said' },
    minDur: 2.2, maxDur: 3.6,
    example: { dur: 2.8, deal: 5000, share: 1000, percent: 20, suffix: '€', dealLabel: 'Ein Abschluss', shareLabel: 'Deine Provision', label: 'Pro Deal', word: 'dein Anteil', atDeal: 0.9, atShare: 1.75 },
  },
  {
    comp: 'nroute', kind: 'statement',
    idea: 'route on a turning wireframe globe: a dashed arc with a plane on its tip, the destination pin drops in the accent',
    vars: { from: 'string place he starts from', to: 'string destination', atFrom: 'number? time the start is said', atTo: 'number? time the destination is said' },
    minDur: 2.0, maxDur: 3.2,
    example: { dur: 2.4, from: 'Deutschland', to: 'Dubai', label: 'Mit 18', word: 'ausgewandert', atFrom: 0.4, atTo: 1.4 },
  },
]

/** The new scenes that can show `kind`, the ones made for it first. */
export const newScenesFor = (kind) => [...NEW_SCENES.filter((s) => s.kind === kind), ...NEW_SCENES.filter((s) => s.kind !== kind && s.also?.includes(kind))]

// ---- adapter for lib/scenepick.mjs --------------------------------------------------------------------------------
// The same scenes in the shape the picker works with: what the planner already knows about a moment (its content:
// items, title, value, suffix, label, word, words, landAt) is mapped onto a scene's variables.
//   comp     scene name
//   kind     the picker's own kinds: number | curve | compare | negation | list | steps | statement | call | brand
//   needs    what the content must hold for this scene: items / words = minimum count, value = minimum value,
//            suffix / label / word = regular expression (source, case-insensitive) the field must match
//   palette  true: the scene takes the footage palette (bg, bg2, ink, accent, accent2, dim)
//   vars     scene variable -> content field. A string that names a content field (or 'items.0' for one element) is
//            that field; anything else is a literal. Enough for most scenes;
//   make     (content) => scene variables or null, where a field has to be reshaped (ok flags, days out of
//            "Letzte 30 Tage"). When present it is what pickVars uses; `vars` then only documents the mapping.
// Only scenes whose meaning follows from the content alone are listed here. DIRECTED_ONLY names the ones that
// claim more than a list or a number says (an equation, a route, a commission, a feed of sales): they are for the
// director (lib/mgdirector.mjs), who fills their variables from NEW_SCENES[...].vars, never for a rule.
const CONTENT_FIELDS = ['items', 'title', 'value', 'suffix', 'label', 'word', 'words', 'landAt']
const EUR = '^€$'
const str = (v) => String(v ?? '').trim()
const timed = (c) => (Number.isFinite(Number(c.landAt)) ? { landAt: Number(c.landAt) } : {})

export const PICK_SCENES = [
  { comp: 'nwaage', kind: 'compare', needs: { items: 2 }, palette: true, vars: { left: 'items.0', right: 'items.1', suffix: 'suffix', label: 'title', word: 'word' } },
  { comp: 'nmuenzen', kind: 'number', needs: { value: 1000, suffix: EUR }, palette: true, vars: { value: 'value', suffix: 'suffix', label: 'label', word: 'word', landAt: 'landAt' } },
  {
    comp: 'nlupe', kind: 'number', needs: { value: 1000, suffix: EUR, label: '\\S' }, palette: true, vars: { value: 'value', suffix: 'suffix', row: 'label', word: 'word', landAt: 'landAt' },
    // the label names the line on the sheet (no sheet title, no kicker label: nothing he did not say)
    make: (c) => ({ value: Number(c.value), suffix: str(c.suffix), row: str(c.label), title: '', label: '', word: str(c.word), ...timed(c) }),
  },
  {
    comp: 'nkalender', kind: 'number', needs: { value: 1, suffix: EUR, label: '\\d+\\s*Tag' }, palette: true, vars: { value: 'value', suffix: 'suffix', days: 'label', landAt: 'landAt' },
    // "Letzte 30 Tage" + 50.000 €: the days tick off, then the amount counts and lands on his time
    make: (c) => {
      const m = str(c.label).match(/(\d+)\s*Tag\w*/i), days = Number(m?.[1]), t = Number(c.landAt)
      if (!(days >= 2 && days <= 100)) return null
      return { days, unit: 'Tage', value: Number(c.value), suffix: str(c.suffix), label: str(c.label).replace(m[0], '').trim(), word: m[0], ...(Number.isFinite(t) ? { valueAt: t, landAt: Math.round(Math.max(0.95, t - 0.55) * 100) / 100 } : {}) }
    },
  },
  { comp: 'nuhr', kind: 'number', needs: { value: 1, suffix: '^(min|sek|std|stunde)' }, palette: true, vars: { to: 'value', unit: 'suffix', label: 'label', word: 'word', landAt: 'landAt' } },
  {
    comp: 'nteil', kind: 'number', needs: { value: 1, suffix: '^%$' }, palette: true, vars: { part: 'value', unit: 'suffix', total: 100, label: 'label', word: 'word', landAt: 'landAt' },
    make: (c) => (Number(c.value) <= 100 ? { total: 100, part: Number(c.value), unit: '%', label: str(c.label), word: str(c.word), ...timed(c) } : null),
  },
  {
    comp: 'ncheck', kind: 'list', needs: { items: 2 }, palette: true, vars: { items: 'items', title: 'title', label: 'label', word: 'word' },
    make: (c) => ({ items: c.items.slice(0, 4).map((x) => [str(x[0]), x[1], 1]), title: str(c.title), label: str(c.label), word: str(c.word) }),
  },
  {
    comp: 'ncheck', kind: 'negation', needs: { items: 2 }, palette: true, vars: { items: 'items', title: 'title', label: 'label', word: 'word' },
    make: (c) => ({ items: c.items.slice(0, 4).map((x) => [str(x[0]), x[1], 0]), title: str(c.title), label: str(c.label), word: str(c.word) }),
  },
  {
    comp: 'ntrichter', kind: 'steps', needs: { items: 2 }, palette: true, vars: { items: 'items', label: 'title', word: 'word' },
    make: (c) => ({ items: c.items.slice(0, 4).map((x) => [str(x[0]), null, x[1]]), label: str(c.title), word: str(c.word) }),
  },
  {
    comp: 'nchat', kind: 'call', needs: { word: '\\S' }, palette: true, vars: { messages: 'word', label: 'title' },
    // the word he asks for goes out as a message on his time
    make: (c) => ({ messages: [[str(c.word), Number.isFinite(Number(c.landAt)) ? Number(c.landAt) : 1.0, 'out']], label: str(c.title), word: '' }),
  },
]

/** Scenes only the director may choose (their variables say more than a rule can know). */
export const DIRECTED_ONLY = ['ngleichung', 'nroute', 'nprovision', 'nnotif']

/** Does the content of a moment hold what this scene needs? */
export function pickFits(entry, content = {}) {
  const n = entry.needs ?? {}
  if (n.items && !(Array.isArray(content.items) && content.items.length >= n.items)) return false
  if (n.words && !(Array.isArray(content.words) && content.words.length >= n.words)) return false
  if (n.value != null && !(Number(content.value) >= n.value)) return false
  for (const k of ['suffix', 'label', 'word']) if (n[k] && !new RegExp(n[k], 'i').test(str(content[k]))) return false
  return true
}

/** The scene's variables for this content (without the palette), or null when the content does not fit. */
export function pickVars(entry, content = {}) {
  if (!pickFits(entry, content)) return null
  if (entry.make) return entry.make(content)
  const out = {}
  for (const [k, src] of Object.entries(entry.vars)) {
    const [field, idx] = typeof src === 'string' ? src.split('.') : []
    const v = CONTENT_FIELDS.includes(field) ? (idx != null ? content[field]?.[Number(idx)] : content[field]) : src
    if (v != null && v !== '') out[k] = v
  }
  return out
}
