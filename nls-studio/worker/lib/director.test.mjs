import Anthropic from '@anthropic-ai/sdk'
import { beforeEach, describe, expect, test } from 'vitest'
import { planCaptions } from './cinema.mjs'
import {
  directorMode,
  applyCaptionPlan,
  applyFixes,
  buildRequest,
  costOf,
  countValue,
  directorScenes,
  directVideo,
  EFFECTS,
  EFFORT,
  fixRefusal,
  koelner,
  MODEL,
  planSchema,
  spokenIn,
  spokenNumbers,
  systemPrompt,
  userPrompt,
  validatePlan,
  wordNumber,
} from './director.mjs'
import { forgetAnthropicKey, getAnthropicKey } from './secrets.mjs'

// A realistic storytelling transcript (Whisper style: punctuation on the words, one hearing error
// "Bisnes", numbers as words), ~33 s.
const SENTENCES = [
  [1.0, 4.2, 'Vor drei Jahren hatte ich nichts außer einem Laptop.'],
  [4.4, 7.6, 'Kein Kurs, kein Mentor, kein Startkapital.'],
  [7.8, 10.4, 'Fehler Nummer eins: ich habe alles allein gemacht.'],
  [10.6, 13.2, 'Aber dann kam der erste Kunde.'],
  [13.4, 16.0, 'Heute machen wir über drei Millionen Umsatz.'],
  [16.2, 18.8, 'Das bedeutet absolute Freiheit für mich.'],
  [19.0, 22.0, 'Bisnes ist kein Hobby, sondern ein System.'],
  [22.2, 25.4, 'Du brauchst ein Angebot, einen Kanal und Geduld.'],
  [25.6, 28.4, 'Ein Kunde hat mir gestern geschrieben.'],
  [28.6, 31.8, 'Folg mir, wenn du das auch willst.'],
]
function transcript() {
  const words = []
  const sentences = SENTENCES.map(([start, end, text]) => {
    const ws = text.split(/\s+/)
    const step = (end - start - 0.2) / ws.length
    ws.forEach((w, i) => words.push({ start: +(start + i * step).toFixed(3), end: +(start + (i + 1) * step - 0.03).toFixed(3), text: w }))
    return { start, end, text }
  })
  return { words, sentences, duration: 33 }
}
const T = transcript()
const idx = (text, from = 0) => {
  const i = T.words.findIndex((w, k) => k >= from && w.text.replace(/[.,:!?]$/, '').toLowerCase() === text.toLowerCase())
  if (i < 0) throw new Error(`word ${text}?`)
  return i
}
const W = (i) => T.words[i]
const none = { until: -1, variant: '', text: '', label: '', n: -1, icon: '', strike: [], items: [] }
const fx = (type, anchor, extra = {}) => ({ type, anchor, ...none, ...extra })

function goodPlan() {
  const kein = idx('kein')
  return {
    fixes: [{ i: idx('bisnes'), text: 'Business' }, { i: idx('drei', idx('über')), text: '3' }],
    keys: [idx('jahren'), idx('laptop'), idx('kurs'), idx('nummer'), idx('kunde'), idx('millionen'), idx('freiheit'), idx('system')],
    emphasis: [idx('freiheit'), idx('system')],
    effects: [
      fx('colorCard', kein, { until: idx('startkapital'), variant: 'blue', strike: [idx('kurs'), idx('mentor'), idx('startkapital')] }),
      fx('chapterCard', idx('nummer'), { n: 1, label: 'Fehler' }),
      fx('giantWord', idx('aber'), { text: 'Aber', variant: 'right' }),
      fx('scrambleWord', idx('über'), { until: idx('umsatz'), text: '3.000.000' }),
      fx('glassList', idx('angebot'), { items: [{ text: 'ein Angebot,', at: idx('ein', idx('brauchst')) }, { text: 'einen Kanal', at: idx('einen', idx('angebot')) }, { text: 'Geduld.', at: idx('geduld') }] }),
    ],
    broll: SENTENCES.map((_, i) => ({ sentence: i, query: ['empty desk laptop night', 'man alone city night', 'tired entrepreneur desk', 'phone notification smile', 'team office celebration', 'man walking beach sunrise', 'business planning whiteboard', 'creator filming setup', 'phone message close up', 'sunset rooftop city'][i] })),
    fontSet: 'C',
    sections: [{ at: 0, title: 'Hook' }, { at: idx('fehler'), title: 'Fehler eins' }, { at: idx('aber'), title: 'Wende' }, { at: idx('folg'), title: 'Aufruf' }],
  }
}

function fakeClient(msg, calls = []) {
  return {
    calls,
    beta: {
      messages: {
        stream(params) {
          calls.push(params)
          return { finalMessage: async () => (typeof msg === 'function' ? msg(params) : msg) }
        },
      },
    },
  }
}
const message = (plan, extra = {}) => ({
  id: 'msg_1',
  model: MODEL,
  stop_reason: 'end_turn',
  stop_details: null,
  content: [{ type: 'thinking', thinking: '', signature: 's' }, { type: 'text', text: typeof plan === 'string' ? plan : JSON.stringify(plan) }],
  usage: { input_tokens: 3000, cache_creation_input_tokens: 4000, cache_read_input_tokens: 0, output_tokens: 6000, iterations: null },
  ...extra,
})

describe('request', () => {
  test('Haiku 5.5 only, adaptive thinking, JSON schema, no fallbacks (Haiku has none), cached system prompt', () => {
    const r = buildRequest({ ...T, orientation: 'landscape', seed: 7 })
    expect(r.model).toBe('claude-haiku-5-5')
    expect(r.thinking).toEqual({ type: 'adaptive' })
    expect(r.output_config.effort).toBe(EFFORT)
    expect(['low', 'medium']).toContain(EFFORT)
    expect(r.output_config.format.type).toBe('json_schema')
    expect(r.fallbacks).toBeUndefined()
    expect(r.betas).toBeUndefined()
    expect(r.system).toHaveLength(1)
    expect(r.system[0].cache_control).toEqual({ type: 'ephemeral' })
    expect(r.max_tokens).toBeGreaterThanOrEqual(16000)
    // the cached prefix is identical for every video; only the user message changes
    const r2 = buildRequest({ ...T, words: T.words.slice(0, 5), orientation: 'portrait', seed: 1, history: ['A'] })
    expect(r2.system).toEqual(r.system)
    expect(r2.output_config).toEqual(r.output_config)
    expect(r2.messages[0].content).not.toEqual(r.messages[0].content)
  })

  test('schema: every object closed and fully required, no unsupported constraints, catalog types as enum', () => {
    const s = planSchema()
    const walk = (node, path) => {
      if (!node || typeof node !== 'object') return
      for (const bad of ['minimum', 'maximum', 'minLength', 'maxLength', 'minItems', 'maxItems', 'pattern', '$ref'])
        expect(node[bad], `${path}.${bad}`).toBeUndefined()
      if (node.type === 'object') {
        expect(node.additionalProperties, path).toBe(false)
        expect([...node.required].sort(), path).toEqual(Object.keys(node.properties).sort())
        for (const [k, v] of Object.entries(node.properties)) walk(v, `${path}.${k}`)
      }
      if (node.type === 'array') walk(node.items, `${path}[]`)
    }
    walk(s, 'plan')
    expect(s.properties.effects.items.properties.type.enum).toEqual(Object.keys(EFFECTS))
    for (const t of ['colorCard', 'chapterCard', 'giantWord', 'scrambleWord', 'strikeList', 'framedSerif', 'iconTile', 'flashBurst', 'glassCard', 'glassPill', 'glassNotification', 'glassList', 'glassStat'])
      expect(EFFECTS[t], t).toBeTruthy()
  })

  test('system prompt names every effect and the user wishes; the transcript lists indices and times', () => {
    const sp = systemPrompt()
    for (const t of Object.keys(EFFECTS)) expect(sp).toContain(`- ${t} (`)
    expect(sp).toMatch(/No background music, no film looks/)
    expect(sp).toBe(systemPrompt()) // deterministic -> cacheable
    const up = userPrompt({ ...T, orientation: 'portrait', seed: 3, history: { fontSets: ['A', 'B'] } })
    expect(up).toContain('S2 7.80-10.40: [')
    expect(up).toContain(`[${idx('nummer')}]Nummer@${W(idx('nummer')).start.toFixed(2)}`)
    expect(up).toContain('Recently used font sets: A, B.')
    expect(up).toContain('portrait 9:16')
  })
})

describe('directVideo', () => {
  beforeEach(() => forgetAnthropicKey())

  test('returns the validated plan, usage and EUR cost; logs one line without the key', async () => {
    const lines = []
    const client = fakeClient(message(goodPlan()))
    const r = await directVideo({ apiKey: 'sk-ant-SECRET', client, ...T, orientation: 'landscape', seed: 5, log: (l) => lines.push(l) })
    expect(r).not.toBeNull()
    expect(r.plan.fontSet).toBe('C')
    expect(r.plan.effects).toHaveLength(5)
    expect(r.plan.fixes).toEqual([{ i: idx('bisnes'), text: 'Business' }, { i: idx('drei', idx('über')), text: '3' }])
    // Haiku: 3000 x 0.1 + 4000 x 0.125 + 6000 x 0.5 = 3800 micro-USD -> 0.0038 USD -> 0.003496 EUR
    expect(r.costEur).toBeCloseTo(0.0035, 4)
    expect(lines).toHaveLength(1)
    expect(lines[0]).toMatch(/0\.003 EUR/)
    expect(lines[0]).not.toContain('SECRET')
    expect(client.calls[0].messages[0].content).toContain('Bisnes')
  })

  test('batch mode: one Message Batch without beta fields, half price, effort low from the Settings choice', async () => {
    const created = []
    const msg = message(goodPlan())
    const client = {
      messages: {
        batches: {
          create: async (body) => (created.push(body), { id: 'msgbatch_1', processing_status: 'in_progress' }),
          retrieve: async () => ({ id: 'msgbatch_1', processing_status: 'ended' }),
          results: async () => (async function* () { yield { custom_id: 'video', result: { type: 'succeeded', message: msg } } })(),
          cancel: async () => ({}),
        },
      },
      beta: { messages: { stream: () => { throw new Error('no live call in batch mode') } } },
    }
    // every Settings choice now runs Haiku live; the batch path stays available when asked for explicitly
    expect(directorMode('opus-low-batch')).toEqual({ model: 'claude-haiku-5-5', effort: 'low', batch: false })
    const mode = { model: 'claude-haiku-5-5', effort: 'low', batch: true }
    const lines = []
    const r = await directVideo({ apiKey: 'k', client, ...T, ...mode, batchPoll: 1, orientation: 'portrait', seed: 1, log: (l) => lines.push(l) })
    expect(r).not.toBeNull()
    const params = created[0].requests[0].params
    expect(params.betas).toBeUndefined()
    expect(params.fallbacks).toBeUndefined()
    expect(params.output_config.effort).toBe('low')
    expect(r.costEur).toBeCloseTo(0.003496 / 2, 4)
    expect(lines.join(' ')).toMatch(/Sammelauftrag/)
  })

  test('blank or untimed words keep their index, so the plan lines up with the words the caller passes on (reviewer probe)', async () => {
    const words = 'Hallo _ ich bin Benya und heute zeige ich dir drei Fehler'.split(' ').map((text, i) => ({ text: text === '_' ? ' ' : text, start: 1 + i * 0.35, end: 1.3 + i * 0.35 }))
    words.splice(5, 0, { text: 'äh', start: NaN, end: NaN })
    const drei = words.findIndex((w) => w.text === 'drei')
    expect(drei).toBe(11)
    const client = fakeClient((params) => {
      const up = params.messages[0].content
      expect(up).toContain('[1]…@1.35')
      expect(up).toContain('[5]äh@?')
      expect(up).toContain(`[${drei}]drei@`)
      return message({ ...goodPlan(), effects: [], sections: [], broll: [], keys: [drei], emphasis: [], fixes: [{ i: drei, text: '3' }] })
    })
    const res = await directVideo({ client, words, sentences: [{ start: 0, end: 6, text: '' }], duration: 6, orientation: 'portrait', log: () => {} })
    expect(res.plan.fixes).toEqual([{ i: drei, text: '3' }])
    const d = directorScenes(res.plan, words, { orientation: 'portrait', duration: 6, sentences: [{ start: 0, end: 6 }] })
    expect(d.words).toHaveLength(words.length)
    expect(d.words.map((w) => w.text).join('|')).toBe('Hallo| |ich|bin|Benya|äh|und|heute|zeige|ich|dir|3|Fehler')
    expect(d.keys).toEqual([drei])
    // an effect anchored on the blank word is refused instead of producing NaN timings
    const e = directorScenes({ ...res.plan, effects: [fx('glassPill', 1, { text: 'ich bin Benya' })] }, words, { duration: 6 })
    expect(e.scenes).toEqual([])
    expect(e.rejected[0].reason).toMatch(/blank/)
  })

  test('no key and no client -> null without a call', async () => {
    expect(await directVideo({ ...T, orientation: 'portrait', log: () => {} })).toBeNull()
  })

  test('refusal, truncation and invalid output fall back to null', async () => {
    const log = () => {}
    const base = { apiKey: 'k', ...T, orientation: 'portrait', log }
    expect(await directVideo({ ...base, client: fakeClient(message('', { stop_reason: 'refusal', stop_details: { type: 'refusal', category: null }, content: [] })) })).toBeNull()
    expect(await directVideo({ ...base, client: fakeClient(message('{"fixes":[', { stop_reason: 'max_tokens' })) })).toBeNull()
    expect(await directVideo({ ...base, client: fakeClient(message('not json')) })).toBeNull()
    expect(await directVideo({ ...base, client: fakeClient(message({ hello: 1 })) })).toBeNull()
  })

  test('API errors -> null; a 401 drops the cached key so a new one from Settings is read', async () => {
    let now = 0
    let value = 'old-key'
    const src = { getSecret: async () => value }
    expect(await getAnthropicKey(src, { env: {}, now: () => now })).toBe('old-key')
    value = 'new-key'
    const failing = (err) => ({ beta: { messages: { stream: () => ({ finalMessage: async () => { throw err } }) } } })
    const lines = []
    const r = await directVideo({ apiKey: 'old-key', client: failing(new Anthropic.AuthenticationError(401, { type: 'error' }, 'invalid x-api-key', new Headers())), ...T, orientation: 'portrait', log: (l) => lines.push(l) })
    expect(r).toBeNull()
    expect(lines[0]).toMatch(/401/)
    expect(await getAnthropicKey(src, { env: {}, now: () => now })).toBe('new-key')
    expect(await directVideo({ apiKey: 'k', client: failing(new Anthropic.InternalServerError(500, undefined, 'x', new Headers())), ...T, log: (l) => lines.push(l) })).toBeNull()
    expect(await directVideo({ apiKey: 'k', client: failing(new Anthropic.APIConnectionError({ message: 'down' })), ...T, log: (l) => lines.push(l) })).toBeNull()
    expect(lines.join('\n')).not.toMatch(/old-key|new-key/)
  })
})

describe('cost', () => {
  test('input, cache write (1.25x), cache read, output incl. thinking at Haiku 5.5 prices, EUR at 0.92', () => {
    const c = costOf({ input_tokens: 1_000_000, cache_creation_input_tokens: 1_000_000, cache_read_input_tokens: 1_000_000, output_tokens: 1_000_000 })
    expect(c.usd).toBeCloseTo(0.1 + 0.125 + 0.01 + 0.5, 6)
    expect(c.eur).toBeCloseTo(0.735 * 0.92, 6)
    expect(costOf({ input_tokens: 1_000_000, output_tokens: 0 }, MODEL, 1).eur).toBeCloseTo(0.1, 6)
  })

  test('a server-side fallback is billed per iteration at the serving model', () => {
    const c = costOf({
      input_tokens: 0,
      output_tokens: 0,
      iterations: [
        { type: 'message', model: 'claude-opus-5-5', input_tokens: 1_000_000, output_tokens: 0, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 },
        { type: 'fallback_message', model: 'claude-opus-4-8', input_tokens: 1_000_000, output_tokens: 1_000_000, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 },
      ],
    }, MODEL, 1)
    expect(c.usd).toBeCloseTo(4 + 5 + 25, 6)
  })
})

describe('validation and fixes', () => {
  test('fixes keep count and timing, never split, keep punctuation; out-of-range entries are dropped', () => {
    const lines = []
    const plan = validatePlan({ ...goodPlan(), fixes: [{ i: idx('bisnes'), text: 'Business' }, { i: idx('kurs'), text: 'Kurs Coaching' }, { i: 999, text: 'x' }, { i: idx('mentor'), text: 'Mentoor' }, { i: idx('kurs'), text: 'Coach' }] }, T.words, T.sentences.length, (l) => lines.push(l))
    expect(plan.fixes.map((f) => f.text)).toEqual(['Business', 'Mentoor'])
    // "Kurs" -> "Coach" is not a hearing error: refused and logged in one line
    expect(lines).toHaveLength(1)
    expect(lines[0]).toMatch(/1 Wortkorrektur.*"Kurs"->"Coach" \(not a hearing error\)/)
    const fixed = applyFixes(T.words, plan)
    expect(fixed).toHaveLength(T.words.length)
    expect(fixed.map((w) => [w.start, w.end])).toEqual(T.words.map((w) => [w.start, w.end]))
    expect(fixed[idx('mentor')].text).toBe('Mentoor,') // the comma of "Mentor," survives (phrase break)
    expect(fixed[idx('bisnes')].text).toBe('Business')
  })

  test('fixes may only correct hearing errors or write the same number as digits', () => {
    const say = (s) => s.split(' ').map((text, i) => ({ text, start: 1 + i * 0.35, end: 1.3 + i * 0.35 }))
    const w = say('Ich verdiene nicht viel Geld mit Bisnes seit zweitausendneunzehn und drei Kunden mich')
    const plan = validatePlan({ ...goodPlan(), effects: [], fixes: [
      { i: 2, text: 'richtig' }, // negation -> meaning flips
      { i: 3, text: 'wenig' }, // protected quantity word
      { i: 6, text: 'Business' }, // hearing error: accepted
      { i: 8, text: '2019' }, // same value: accepted
      { i: 10, text: '4' }, // other value
      { i: 11, text: 'Coaches' }, // not similar
      { i: 12, text: 'nicht' }, // adds a negation
      { i: 9, text: 'oder' }, // function word
    ] }, w, 1, () => {})
    expect(plan.fixes).toEqual([{ i: 6, text: 'Business' }, { i: 8, text: '2019' }])
    // applyFixes checks again (a plan validated with only a word count, or built by hand)
    const refused = []
    const out = applyFixes(w, { fixes: [{ i: 2, text: 'richtig' }, { i: 10, text: '3' }, { i: 7, text: 'zeit' }] }, refused)
    expect(out.map((x) => x.text).join(' ')).toBe('Ich verdiene nicht viel Geld mit Bisnes zeit zweitausendneunzehn und 3 Kunden mich')
    expect(refused).toEqual([{ i: 2, text: 'richtig', reason: 'function word' }])
    // "Bruce Wayne" for "Business" is two tokens that neither read nor sound alike: it stays (words are never merged anyway)
    expect(fixRefusal('Bruce', 'Business')).toBe('not a hearing error')
    expect(fixRefusal('Bisnes', 'Business')).toBeNull()
    expect(fixRefusal('dreißig', '30')).toBeNull()
    expect(fixRefusal('fünfzig', '15')).toBe('number changed')
    expect(fixRefusal('Meier', 'Maier')).toBeNull()
    expect(koelner('Müller')).toBe(koelner('Mueller'))
    // reviewer probe 6: "nicht" -> "richtig" never reaches the captions or a pill
    const d = directorScenes(validatePlan({ ...goodPlan(), effects: [fx('glassPill', 1, { until: 3, text: 'verdiene richtig viel' })], fixes: [{ i: 2, text: 'richtig' }] }, 200, 1), w, { duration: 20 })
    expect(d.words.map((x) => x.text).slice(0, 4).join(' ')).toBe('Ich verdiene nicht viel')
    expect(d.scenes).toEqual([])
    expect(d.rejectedFixes).toHaveLength(1)
  })

  test('spokenIn accepts spoken words and digits for spoken numbers, rejects invented text', () => {
    const span = T.words.slice(idx('über'), idx('umsatz') + 1)
    expect(spokenIn('3.000.000', span)).toBe(true)
    expect(spokenIn('3 Millionen', span)).toBe(true)
    expect(spokenIn('Millionen Umsatz', span)).toBe(true)
    expect(spokenIn('Milliarden Gewinn', span)).toBe(false)
    expect(spokenIn('4.000.000', span)).toBe(false)
  })

  test('spokenIn: a digit must equal a spoken number; no substring or number-word leniency (reviewer probe)', () => {
    const say = (s) => s.split(' ').map((text, i) => ({ text, start: 1 + i * 0.35, end: 1.3 + i * 0.35 }))
    expect(spokenIn('3.000.000', say('drei Kunden'))).toBe(false)
    expect(spokenIn('3 Millionen', say('drei Kunden'))).toBe(false)
    expect(spokenIn('80.000 €', say('es war witzig'))).toBe(false)
    expect(spokenIn('100%', say('im Jahrzehnt danach'))).toBe(false)
    expect(spokenIn('3', say('in Leipzig'))).toBe(false)
    expect(spokenIn('Euro', say('drei Kunden'))).toBe(false)
    // what Benya really says passes
    expect(spokenIn('80.000 €', say('achtzigtausend Euro im Monat'))).toBe(true)
    expect(spokenIn('80.000 €', say('achtzigtausend im Monat'))).toBe(false) // the € was not said
    expect(spokenIn('100%', say('hundert Prozent'))).toBe(true)
    expect(spokenIn('3,5 Millionen', say('drei komma fünf Millionen'))).toBe(true)
    expect(spokenIn('3.500.000', say('drei Millionen fünfhunderttausend'))).toBe(true)
    expect(spokenIn('2019', say('seit zweitausendneunzehn'))).toBe(true)
    expect(spokenIn('1990', say('neunzehnhundertneunzig'))).toBe(true)
    expect(spokenIn('21', say('einundzwanzig Jahre'))).toBe(true)
    expect(spokenIn('3.000', say('drei tausend'))).toBe(true)
    expect(spokenIn('24/7', say('24/7 erreichbar'))).toBe(true)
    expect(spokenIn('5.000 €', say('5.000 Euro'))).toBe(true)
    expect(spokenIn('drei', say('3 Kunden'))).toBe(true)
    expect(spokenNumbers(say('über drei Millionen Umsatz')).map((x) => x.v)).toEqual([3, 3e6])
    expect(wordNumber('witzig')).toBeNull()
    expect(wordNumber('jahrzehnt')).toBeNull()
    expect(wordNumber('dreihundertfünfzigtausend')).toBe(350000)
  })

  test('glassCard value: only when glass.js would end on the text itself', () => {
    // glass.js fmt(), verbatim: rewrites the first number with the counted value
    const fmt = (display, v) => {
      const m = String(display || '').match(/\d[\d.,]*/)
      if (!m) return display
      const dec = /,\d{1,2}$/.test(m[0]) ? m[0].split(',')[1].length : 0
      return display.replace(m[0], Number(v).toLocaleString('de-DE', { minimumFractionDigits: dec, maximumFractionDigits: dec }))
    }
    for (const t of ['2019', '24/7', '5.000-10.000 €', '1:1', '1000', '3 von 10']) expect(countValue(t), t).toBeNull()
    for (const [t, v] of [['80.000 €', 80000], ['3,5 %', 3.5], ['30 Kunden', 30], ['3.000.000', 3e6]]) {
      expect(countValue(t), t).toBe(v)
      expect(fmt(t, countValue(t))).toBe(t)
    }
    const say = (s) => s.split(' ').map((text, i) => ({ text, start: 1 + i * 0.35, end: 1.3 + i * 0.35 }))
    const scene = (text, said) => {
      const w = say(said)
      const at = w.findIndex((x) => x.text === text.split(' ')[0])
      return directorScenes(validatePlan({ ...goodPlan(), fixes: [], effects: [fx('glassCard', at, { text })] }, w, 1), w, { duration: 20 }).scenes[0]
    }
    const year = scene('2019', 'Im Jahr 2019 ging es los')
    expect(year.display).toBe('2019')
    expect(year.value).toBeUndefined()
    expect(scene('24/7', 'Ich war 24/7 erreichbar').value).toBeUndefined()
    expect(scene('80.000 €', 'Wir machen 80.000 Euro im Monat').value).toBe(80000)
  })
})

describe('directorScenes', () => {
  const run = (plan = goodPlan(), o = {}) => directorScenes(validatePlan(plan, T.words.length, T.sentences.length), T.words, { orientation: 'landscape', duration: T.duration, sentences: T.sentences, ...o })

  test('every effect starts at its anchor word, with type-specific leads and durations', () => {
    const r = run()
    const by = (t) => r.scenes.find((s) => s.type === t)
    expect(r.scenes.map((s) => s.type)).toEqual(['colorCard', 'chapterCard', 'giantWord', 'scrambleWord', 'glassList'])
    const ch = by('chapterCard')
    expect(ch.start).toBeCloseTo(W(idx('nummer')).start - 0.1, 3)
    expect(ch.end - ch.start).toBeCloseTo(0.72, 3)
    expect(ch).toMatchObject({ n: 1, label: 'Fehler' })
    const cc = by('colorCard')
    expect(cc.start).toBeCloseTo(W(idx('kein')).start - 0.12, 3)
    expect(cc.variant).toBe('blue')
    expect(cc.words[0]).toEqual(['Kein', W(idx('kein')).start])
    expect(cc.strike.map((k) => cc.words[k][0])).toEqual(['Kurs,', 'Mentor,', 'Startkapital.'].slice(0, cc.strike.length))
    expect(cc.end - cc.start).toBeGreaterThanOrEqual(0.57)
    expect(cc.end - cc.start).toBeLessThanOrEqual(1.5)
    expect(by('giantWord')).toMatchObject({ text: 'Aber', side: 'right' })
    const sc = by('scrambleWord')
    expect(sc.text).toBe('3.000.000')
    expect(sc.t).toBeCloseTo(W(idx('drei', idx('über'))).start + 0.04, 3)
    expect(sc.labels.map((l) => l[0])).toContain('MILLIONEN')
    const gl = by('glassList')
    expect(gl.items.map((i) => i.text)).toEqual(['ein Angebot,', 'einen Kanal', 'Geduld.'].filter((_, k) => k < gl.items.length))
    expect(gl.items.length).toBeGreaterThanOrEqual(2)
    for (const s of r.scenes) {
      const d = EFFECTS[s.type]
      expect(s.end - s.start, s.type).toBeGreaterThanOrEqual(d.kind === 'flash' ? 0.05 : d.dur[0] - 1e-9)
      expect(s.end - s.start, s.type).toBeLessThanOrEqual(d.dur[1] + 1e-9)
      if (d.kind !== 'flash') expect(s.end - s.start, s.type).toBeGreaterThanOrEqual(0.57)
    }
    expect(r.hide).toHaveLength(5)
    expect(r.rejected).toEqual([])
  })

  test('no overlaps, captions hidden under cards, emphasis strobes spaced and never under a card', () => {
    const r = run()
    for (let i = 1; i < r.scenes.length; i++) expect(r.scenes[i].start).toBeGreaterThanOrEqual(r.scenes[i - 1].end + 0.3 - 1e-9)
    // "System." is only 4 s after "Freiheit" -> one strobe per 9 s
    expect(r.emphasis).toEqual([idx('freiheit')])
    expect(r.fontSet).toBe('C')
    // "Wende" starts 2.8 s after "Fehler eins": sections are at least 5 s long
    expect(r.sections.map((s) => s.title)).toEqual(['Hook', 'Fehler eins', 'Aufruf'])
    expect(r.broll[2]).toMatchObject({ sentence: 2, start: 7.8, end: 10.4, query: 'tired entrepreneur desk' })
    expect(r.words[idx('bisnes')].text).toBe('Business')
  })

  test('invented text, overlaps, budgets, the intro and once-per-video types are rejected', () => {
    const p = goodPlan()
    p.effects.push(
      fx('giantWord', idx('heute'), { text: 'REICH' }), // not spoken
      fx('glassPill', idx('fehler'), { text: 'Fehler' }), // overlaps the chapter card
      fx('scrambleWord', idx('kunde', idx('geduld')), { text: 'Kunde' }), // once per video
      fx('colorCard', idx('vor'), { until: idx('jahren'), variant: 'light' }), // starts 1.0 - 0.12 < 0.9 s intro
      fx('framedSerif', idx('freiheit'), { text: 'Freiheit', label: 'absolute' }), // too close to the scramble (special gap)
      fx('framedSerif', idx('folg'), { text: 'Folg' }), // second framedSerif
    )
    const r = run(p)
    const reasons = Object.fromEntries(r.rejected.map((x) => [`${x.type}@${x.anchor}`, x.reason]))
    expect(reasons[`giantWord@${idx('heute')}`]).toMatch(/not spoken/)
    expect(reasons[`glassPill@${idx('fehler')}`]).toMatch(/overlap/)
    expect(reasons[`framedSerif@${idx('freiheit')}`]).toMatch(/too close to another special/)
    expect(reasons[`scrambleWord@${idx('kunde', idx('geduld'))}`]).toMatch(/once per video/)
    expect(reasons[`colorCard@${idx('vor')}`]).toMatch(/intro/)
    expect(r.scenes.filter((s) => s.type === 'scrambleWord')).toHaveLength(1)
    expect(r.scenes.filter((s) => s.type === 'framedSerif').length).toBeLessThanOrEqual(1)
    expect(r.scenes.filter((s) => s.type === 'giantWord')).toHaveLength(1)
  })

  test('effect spans are capped; a word said after the graphic is gone is never shown (reviewer probe)', () => {
    const say = (s) => s.split(' ').map((text, i) => ({ text, start: +(1 + i * 0.35).toFixed(3), end: +(1.3 + i * 0.35).toFixed(3) }))
    const w = say('Ich bin damals los ohne Plan und ohne Geld und am Ende war ich in Dubai übrig außer einem Moment der Ruhe')
    expect(w).toHaveLength(22)
    const go = (effects) => directorScenes(validatePlan({ ...goodPlan(), fixes: [], effects }, w, 1), w, { duration: 20 })
    let r = go([fx('giantWord', 2, { until: 21, text: 'Dubai' })])
    expect(r.scenes).toEqual([])
    expect(r.rejected[0].reason).toMatch(/not spoken/)
    r = go([fx('scrambleWord', 8, { until: 21, text: 'MOMENT' })])
    expect(r.scenes).toEqual([])
    r = go([fx('framedSerif', 3, { until: 21, text: 'Ruhe' })])
    expect(r.scenes).toEqual([])
    r = go([fx('flashBurst', 3, { until: 21, variant: 'word', text: 'Dubai' })])
    expect(r.scenes).toEqual([])
    // still fine when the word is said at the anchor
    r = go([fx('giantWord', 15, { until: 21, text: 'Dubai' })])
    expect(r.scenes).toHaveLength(1)
    expect(r.scenes[0]).toMatchObject({ type: 'giantWord', text: 'Dubai' })
    // the lock time of a scramble must fall inside the card: a 4-word phrase whose number comes last
    const v = say('Wir hatten am Ende wirklich ganz genau drei Millionen')
    const s = directorScenes(validatePlan({ ...goodPlan(), fixes: [], effects: [fx('scrambleWord', 5, { until: 8, text: '3.000.000' })] }, v, 1), v, { duration: 20 })
    expect(s.scenes).toHaveLength(1)
    expect(s.scenes[0].t).toBeLessThanOrEqual(s.scenes[0].end - 0.3)
    for (const [, t] of s.scenes[0].labels) expect(t).toBeLessThanOrEqual(s.scenes[0].end - 0.3)
    // every catalog type without items has a word cap
    for (const [t, d] of Object.entries(EFFECTS)) if (!d.perItem && t !== 'chapterCard') expect(d.maxWords, t).toBeGreaterThan(0)
  })

  test('chapterCard needs its number said and announced (reviewer probe)', () => {
    const say = (s) => s.split(' ').map((text, i) => ({ text, start: +(1 + i * 0.35).toFixed(3), end: +(1.3 + i * 0.35).toFixed(3) }))
    const go = (said, anchor, n, label = '') => {
      const w = say(said)
      return directorScenes(validatePlan({ ...goodPlan(), fixes: [], effects: [fx('chapterCard', anchor, { n, label })] }, w, 1), w, { duration: 20 })
    }
    expect(go('Und dann habe ich einfach angefangen und nie wieder aufgehört', 4, 7).rejected[0].reason).toBe('chapter number not spoken')
    expect(go('Und dann kam Fehler Nummer zwei und der war teuer', 5, 3).rejected[0].reason).toBe('chapter number not spoken')
    expect(go('Ich hatte drei Kunden und dann kam der Moment', 3, 3).rejected[0].reason).toMatch(/not announced/)
    expect(go('Und dann kam Fehler Nummer zwei und der war teuer', 5, 2, 'Fehler').scenes[0]).toMatchObject({ n: 2, label: 'Fehler' })
    expect(go('Und jetzt der dritte Schritt der alles ändert', 3, 3, 'Schritt').scenes[0]).toMatchObject({ n: 3, label: 'Schritt' })
    expect(go('Gut also erstens hör auf zu warten', 2, 1).scenes[0]).toMatchObject({ n: 1 })
    expect(go('Und dann kommt Tipp drei für dich', 3, 3, 'Tipp').scenes[0]).toMatchObject({ n: 3, label: 'Tipp' })
    expect(go('Und dann kommt Tipp 4 für dich', 4, 4, 'Tipp').scenes[0]).toMatchObject({ n: 4 })
  })

  test('framedSerif and glassNotification carry their spoken fields', () => {
    const p = goodPlan()
    p.effects = [
      fx('framedSerif', idx('freiheit'), { text: 'Freiheit', label: 'absolute' }),
      fx('glassNotification', idx('ein', idx('geduld')), { until: idx('geschrieben'), text: 'Ein Kunde hat mir gestern geschrieben', label: 'NLS', icon: 'chat' }),
    ]
    const r = run(p)
    const [fs, gn] = r.scenes
    expect(fs).toMatchObject({ type: 'framedSerif', text: 'Freiheit', label: { text: 'absolute', t: W(idx('freiheit')).start } }) // spoken before the value word: shown with it
    expect(fs.wordAt).toBeCloseTo(W(idx('freiheit')).start - 0.07, 3)
    // "NLS" is not spoken -> the banner falls back to the neutral title
    expect(gn).toMatchObject({ type: 'glassNotification', title: 'Neue Nachricht', text: 'Ein Kunde hat mir gestern geschrieben', time: 'jetzt', icon: 'chat' })
    expect(gn.end - gn.start).toBeLessThanOrEqual(1.5)
    expect(r.hide).toEqual([[fs.start, fs.end], [gn.start, gn.end]]) // one focus point: glass blanks the captions too
  })

  test('glass fields match worker/motion/scenes/glass.js (card, pill, stat)', () => {
    const p = goodPlan()
    p.effects = [
      fx('glassCard', idx('millionen'), { text: 'Millionen Umsatz', label: '', variant: 'right' }),
      fx('glassPill', idx('folg'), { text: 'Folg mir', icon: 'check' }),
      fx('glassStat', idx('ein', idx('brauchst')), { items: [{ text: '1', at: idx('ein', idx('brauchst')) }, { text: '3', at: idx('drei') }] }),
    ]
    const r = run(p)
    const card = r.scenes.find((s) => s.type === 'glassCard')
    expect(card).toMatchObject({ text: 'Millionen Umsatz', display: 'Millionen Umsatz', label: '', band: 'right' })
    expect(r.scenes.find((s) => s.type === 'glassPill')).toMatchObject({ text: 'Folg mir', icon: 'check' })
    // the stat's second value is not near its anchor -> rejected, never shown late
    expect(r.rejected.map((x) => x.type)).toContain('glassStat')
    const schema = planSchema()
    const vEnum = schema.properties.effects.items.properties.variant.enum
    expect(new Set(vEnum).size).toBe(vEnum.length)
  })

  test('full-frame cards stay under 22 % of the runtime', () => {
    const p = goodPlan()
    // a card on every sentence start
    p.effects = SENTENCES.map((_, si) => {
      const a = T.words.findIndex((w) => w.start >= SENTENCES[si][0] - 0.01)
      return fx('colorCard', a, { until: Math.min(a + 3, T.words.length - 1), variant: si % 2 ? 'blue' : 'light' })
    }).filter((e) => e.anchor > 0)
    const r = run(p)
    const share = r.scenes.filter((s) => EFFECTS[s.type].kind === 'card').reduce((a, s) => a + s.end - s.start, 0) / T.duration
    expect(share).toBeLessThanOrEqual(0.22)
    expect(r.rejected.some((x) => x.reason === 'card share')).toBe(true)
  })

  test('busy windows (Erik inserts) are respected', () => {
    const ch = W(idx('nummer')).start
    const r = run(goodPlan(), { busy: [[ch - 0.5, ch + 0.5]] })
    expect(r.scenes.some((s) => s.type === 'chapterCard')).toBe(false)
  })

  test('applyCaptionPlan puts director keys, strobes and the font set on planCaptions phrases', () => {
    const p = goodPlan()
    p.emphasis = [idx('system')]
    const r = run(p)
    expect(r.emphasis).toEqual([idx('system')])
    const caps = planCaptions({ words: r.words, duration: T.duration, skip: r.hide })
    const out = applyCaptionPlan(caps, r, r.words)
    const sys = out.find((c) => c.words.some(([t]) => t === 'System.'))
    expect(sys.strobe).toBe(true)
    expect(sys.words[sys.key][0]).toBe('System.')
    expect(sys.fontSet).toBe('C')
    const laptop = out.find((c) => c.words.some(([t]) => t === 'Laptop.'))
    expect(laptop.words[laptop.key][0]).toBe('Laptop.')
    expect(out.filter((c) => c.strobe)).toHaveLength(1) // the rule-based strobes are replaced
    // the fixed word reaches the captions
    expect(out.some((c) => c.words.some(([t]) => t === 'Business'))).toBe(true)
  })
})
