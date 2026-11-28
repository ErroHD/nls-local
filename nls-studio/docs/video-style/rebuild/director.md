# Claude director (storytelling)

`worker/lib/director.mjs`, `worker/lib/secrets.mjs`, tests next to them (30 tests, no network).

## Switching it on

1. In the app: Settings, paste the Anthropic API key (admins only). It is stored in
   `public.studio_secrets` (name `anthropic_api_key`, column `value`; `supabase/schema-v8.sql`). The app can
   only set it; nobody reads it back except the worker, which uses the service-role key.
2. The worker reads it with `getAnthropicKey(db | { supabaseUrl, secret })`. An `ANTHROPIC_API_KEY` in the
   environment wins. The key is cached for 5 minutes ("no key" for 1 minute), so a key pasted in Settings is
   used within 5 minutes. A 401 from the API drops the cache at once. The key is never logged.
3. No key: `directVideo` returns `null` without any call, and the rule-based planners (`cinema.mjs`,
   `glass.mjs`) run as before.

Checked on 2026-11-07 against the live Supabase project: the read works (HTTP 200) and no key is set yet.

## What it decides (one call per video)

| Field | Content | How it is used |
| --- | --- | --- |
| `fixes` | word index -> corrected text: hearing/spelling errors ("Bisnes" -> "Business"), numbers as digits | `fixRefusal` checks every fix in `validatePlan` and again in `applyFixes`. Same word count and timing, no spaces (never merge or split), the word's trailing punctuation is kept, at most 15 % of the words. Refused fixes are logged in one line and listed in `rejectedFixes` |
| `keys` | the key word of each caption phrase | `applyCaptionPlan` sets `key` on the `planCaptions` phrases (matched by word time) |
| `emphasis` | strobe words | at most one per 9 s, never under a graphic that blanks the captions; replaces the rule-based strobes |
| `effects` | `{ type, anchor, until, variant, text, label, n, icon, strike, items }` from `EFFECTS` | `directorScenes` builds the scenes |
| `broll` | one English Pexels query per sentence | returned with the sentence's start and end |
| `fontSet` | A-E (`scenes/fontsets.js`) | set on the captions that have a key word |
| `sections` | first word and title of each story part | returned as `{ t, title }`, at least 5 s apart |

Effect catalog: one exported constant, `EFFECTS`. Every entry has its rule text for the model, the field
mapping, its timing (`lead`, `tail`, `dur`, `perItem`), its budget group, and whether it blanks the
captions. To add a type, add one entry. The JSON schema enum, the system prompt and the validation are all
generated from it. The current types are colorCard (light/blue/huge, strike), chapterCard (n, label),
giantWord, scrambleWord, strikeList, framedSerif, iconTile, flashBurst (flash/white/word), glassCard,
glassPill, glassNotification, glassList and glassStat. The glass fields follow `scenes/glass.js` as it exists
now: card text/display/label/value/band, pill text/icon, notification title/text/time/icon, list
items/title, stat before/after.

### Rules applied in code (so the model cannot overdo it)

- **Only spoken text:** every text on screen must be words Benya says near the anchor (`spokenMatch` /
  `spokenIn`). Words match without case or punctuation. Numbers are parsed, not guessed: the spoken German
  numerals in the window are turned into values (`spokenNumbers`). That covers eins to neunzehn, the -zig
  tens, "einundzwanzig", hundert, tausend, Million(en), Milliarde(n), "komma", years like
  "zweitausendneunzehn" or "neunzehnhundertneunzig", and digit tokens with "." as the thousands separator
  and "," as the decimal. A digit on screen passes only when its value equals one of those values, so
  "drei Millionen" allows "3", "3 Millionen" and "3.000.000", while "drei Kunden" allows "3" only. "%",
  "€" and "$" need "Prozent", "Euro" or "Dollar" (or the sign) in the window. A number word passes only
  when it was said or its value was said. Whole-word parsing means "witzig", "Leipzig", "Jahrzehnt" and
  "Jahrhundert" are not numbers. Anything invented is rejected.
- **Word caps:** every type without items has `maxWords` (giantWord 2, framedSerif 2, flashBurst 2,
  scrambleWord 4, glassPill 5, colorCard 6, glassCard 6, iconTile 8, glassNotification 10), and `until` is
  clamped to it for every type. A text said many seconds later cannot be pulled forward to the anchor.
- **Said while it is up:** after the timing is set, each text word's own start must fall inside
  `[scene.start, scene.end - 0.3]`. This covers the big text or number, `scramble.t`,
  `framedSerif.wordAt`, `giantWord.lines[].t`, the huge colour-card word, the flash word, the glass card
  and the pill text, plus the card words, list items and the stat's second value as before. Otherwise the
  effect is rejected ("text not said while the graphic is up"). Scramble labels said after that point are
  dropped. Small labels and titles may echo a word said up to 3 s before ("absolute" Freiheit, "früher")
  and must be said before the graphic is gone ("der dritte Schritt"). One deliberate exception: a
  glassNotification banner shows its whole message at once like a real notification, so its message
  words may run up to 1.5 s past the banner while Benya reads it out.
- **Chapter numbers:** `n` must be said within anchor-2 .. anchor+3, as a digit, a number word or an
  ordinal (erstens, zweite, dritten, siebte, ...). It must also be announced at the anchor or next to it:
  "Nummer", the ordinal, or "<label> <n>" ("Tipp drei", "Schritt 2"). Otherwise the effect is rejected
  ("chapter number not spoken" / "not announced").
- **Glass count-up value:** `glassCard.value` is set only when glass.js would end on the text itself. The
  text must hold exactly one number (`/\d[\d.,]*/`), with no "/", ":" or "-" joining digits. The number
  must not be a bare year (1900-2099), and its de-DE formatting must equal the text ("80.000 €" -> 80000,
  "3,5 %" -> 3.5). "2019", "24/7", "5.000-10.000 €", "1:1" and "1000" get no value, so they show
  unchanged and do not count up.
- **Word fixes (`fixRefusal`):** a fix is accepted only in two cases. (a) It is a number conversion whose
  value equals the spoken word's value ("drei" -> "3", "zweitausendneunzehn" -> "2019"; "fünfzig" -> "15"
  is refused). (b) It reads or sounds like the original: normalised Levenshtein distance <= 0.5, or the
  same Kölner Phonetik code. A fix is never accepted on a negation or a short function word (nicht, kein*,
  nie, ja, nein, und, oder, aber, doch, nur, ohne, mit, viel, wenig, mehr, ...). A fix that adds or
  removes a negation ("mich" -> "nicht") or touches a word of 2 letters or fewer is also refused. Example:
  "Ich verdiene nicht viel" stays as said; "nicht" -> "richtig" is refused, and a pill built on
  "richtig" is then rejected as not spoken. Limit: a two-token mishearing like "Bruce Wayne" for
  "Business" stays in the captions. "Bruce" does not read or sound like "Business", and words are never
  merged.
- **Word indices:** `directVideo` never drops words. Blank or untimed Whisper tokens keep their index and
  appear to the model as `[i]…@?`, so the plan's indices match the `words` the caller passes to
  `directorScenes`. Effects anchored on such a word are rejected, and emphasis or sections on it are
  skipped.
- **Timing:** each effect starts at its anchor word's start minus the type's lead (cards 0.12 s, chapter
  0.1 s, serif 0.1 s, glass 0.07-0.1 s). It holds to the last word plus the type's tail, clamped to the
  type's range: cards 0.57-1.5 s (chapter fixed at 0.72 s), inserts 0.7-1.5 s, lists up to 1.13 s per item.
  Every word stays on screen at least 0.3 s, so late words are dropped. Nothing starts before 0.9 s (the
  letterbox intro).
- **Density (SPEC-1zu1 §5.1 / §5.5):** effects never overlap and keep at least 0.3 s apart (flashes may
  touch). Effects also avoid the `busy` windows passed in (for example Erik's inserts). Budgets per 60 s:
  cards 7, giant 2 (20 s apart), special 2 (15 s apart), flash 3 (12 s apart), glass 6 (7 s apart, like
  `planGlass`). scrambleWord and framedSerif appear once per video, strikeList at most twice. Full-frame
  cards cover at most 22 % of the runtime. When an effect has to be dropped, the higher-priority effect is
  kept: chapter, strike list, scramble, serif, icon tile, giant word, colour card, then glass. Every dropped
  effect is listed in `rejected` with the reason.

## The call

- Model `claude-opus-5-5` with adaptive thinking. Effort is **`medium`**. One call plans every word of the
  video: the fixes, the keys, 15-30 effects and the queries. Medium thinks a few thousand tokens more than
  low, which costs about 0.02-0.05 EUR. A weak plan costs a full re-render, so medium is worth it. To compare,
  pass `effort: 'low'`.
- Structured output: `output_config.format = { type: 'json_schema', schema: planSchema() }`. Every object
  is closed and fully required, and the schema uses no unsupported constraints. Unused fields are `""`,
  `-1` or `[]`.
- Refusals: server-side fallback through `fallbacks: 'default'` with beta `server-side-fallback-2026-07-01`.
  If the whole chain refuses, the result is `null`.
- Prompt caching: the system prompt (role, the client's taste, rules, catalog; about 2.3k tokens) carries
  `cache_control: ephemeral` and is identical for every video. Only the user message (numbered transcript
  with times, format, recent font sets) changes.
- Streaming: `client.beta.messages.stream(...)` and then `finalMessage()`, with `max_tokens` 32000.
- `null` in all of these cases: no key, API error (401 drops the cached key, 429, 5xx, network), refusal,
  `max_tokens`, output that is not JSON, or output that is not a plan.

## Cost per video

`costOf(usage)` computes the cost from `response.usage`: input, cache write (1.25 x input), cache read and
output including thinking. The prices are those of `claude-opus-5-5`: $4 / $20 per MTok, cache read $0.20,
cache write $5. When a fallback ran, each iteration is billed at its own model's rate (Opus 5 / 4.8: $5 /
$25). An iteration of type `message` that names no model is the primary attempt, billed at
`claude-opus-5-5`. The rate is USD -> EUR 0.92 (`DIRECTOR_USD_EUR` overrides it). Every call logs one line:
`director: claude-opus-5-5 2900 in + 4100 cache-write + 0 cache-read + 7000 out = 0.158 EUR (end_turn)`.

Estimate. This is not measured, because `ANTHROPIC_API_KEY` is not set. The counts come from the actual
prompt `buildRequest` produces for a synthetic transcript at Benya's pace (2.6 words/s), at about 4
characters per token. The numbered transcript is digit-heavy, so it may tokenize up to 1.6x denser. The
thinking at medium effort is an assumption of 3-8k tokens.

| Video | System (cached) | User | Plan out | Thinking | EUR first video | EUR within 5 min of another |
| --- | --- | --- | --- | --- | --- | --- |
| 60 s (153 words) | ~2.3k | ~0.7-1.2k | ~0.8k | 3-8k | 0.08-0.17 | 0.07-0.16 |
| 120 s (293 words) | ~2.3k | ~1.4-2.3k | ~1.5k | 3-8k | 0.10-0.19 | 0.09-0.18 |

Output (thinking + plan) is about 90 % of the cost. Expect about 0.10-0.20 EUR per video, so 3-6 EUR for 30
videos. Replace the estimate with the first real log lines.

## API for the integrator

```js
import { getAnthropicKey } from './lib/secrets.mjs'
import { directVideo, directorScenes, applyCaptionPlan, applyFixes } from './lib/director.mjs'

const apiKey = await getAnthropicKey({ supabaseUrl: env.supabaseUrl, secret: env.secret }, { log })
const res = apiKey && (await directVideo({ apiKey, words, sentences, duration, orientation, seed, history: { fontSets }, log }))
if (res) {
  const d = directorScenes(res.plan, words, { orientation, duration, sentences, busy: inserts })
  // d.words = fixed transcript (same timing) -> planCaptions({ words: d.words, skip: d.hide, ... })
  const captions = applyCaptionPlan(planCaptions({ words: d.words, duration, skip: d.hide }), d, d.words)
  // scenes: [...d.scenes, ...captions]; glass scenes also go to glass.mjs glassBlurFilter (frosted video)
  // d.broll -> Pexels queries per sentence; d.fontSet; d.sections; res.costEur for the job row
}
```

Not done here, because the files belong to other agents: wiring into `worker.mjs` / `erik.mjs`, SFX for the
directed scenes (use `cinema.mjs` / `glass.mjs` sound rules), and the ffmpeg blur under the glass plates.

## Proof

- `npx vitest run lib/director.test.mjs lib/secrets.test.mjs`: 30 passed. The tests cover the request shape
  (model, adaptive thinking, effort, schema, fallbacks, cache), the schema rules, the fake client path,
  refusal, max_tokens, bad JSON, 401 / 500 / network, cost including fallback iterations, fixes, spoken-text
  checks, timings, overlaps, budgets, card share, busy windows, the glass fields and the captions.
  Fixes after the review (2026-11-07), each with a test that replays the reviewer's probe:
  - Number parsing. `spokenIn('3.000.000', 'drei Kunden')`, `('3 Millionen', 'drei Kunden')`,
    `('80.000 €', 'es war witzig')` and `('100%', 'im Jahrzehnt danach')` are all false now. The
    positive cases pass (hundert Prozent, drei komma fünf Millionen, drei Millionen fünfhunderttausend,
    2019, 1990, einundzwanzig, drei tausend).
  - Spans. giantWord "Dubai" anchored 13 words early, scrambleWord "MOMENT", framedSerif and flash word
    with `until` 21 are all rejected. A scramble's lock time and its labels lie inside the card.
  - chapterCard. `n` 7 on "einfach" is rejected, and so is `n` 3 on "Nummer zwei". "Nummer zwei",
    "der dritte Schritt", "erstens", "Tipp drei" and "Tipp 4" pass.
  - glassCard value. "2019", "24/7", "5.000-10.000 €", "1:1" and "1000" get no value. "80.000 €",
    "3,5 %", "30 Kunden" and "3.000.000" end on the text itself (checked with glass.js fmt() verbatim).
  - Indices. A blank word and an untimed word in the middle keep their index, and the fix for `[11]drei`
    lands on "drei".
  - Fixes. "nicht" -> "richtig" (and "viel" -> "wenig", "drei" -> "4", "Kunden" -> "Coaches", "mich" ->
    "nicht", "und" -> "oder") are refused. "Bisnes" -> "Business" and "zweitausendneunzehn" -> "2019" pass.
  - Probe script `scratchpad/director-probe.mjs` (reviewer's): every case is refused now. Case 3 prints
    "NaN" only because the probe calls fmt() even when no value is set; glass.js then skips the count-up.
- Render through the real pipeline (`renderMotion`, both formats) of a plan returned by a fake client,
  re-run after the fixes. The scenes were colorCard blue with strike, chapterCard #1, giantWord,
  scrambleWord (locks at 15.2-15.7 s, inside the card that ends at 16.18 s), glassCard, flashBurst and
  glassNotification, plus directed captions. Nothing was rejected. Contact sheets:
  `scratchpad/maxed/director-fix/directed-{landscape,portrait}-sheet.jpg`.
