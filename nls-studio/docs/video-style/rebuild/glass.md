# Liquid glass scenes (storytelling)

Apple-style liquid glass over the B-roll: a frosted plate whose blur is the real video behind it.

| File | Role |
| --- | --- |
| `worker/motion/scenes/glass.js` | overlay scenes `glassCard`, `glassPill`, `glassNotification`, `glassList`, `glassStat`, plus the shared core `NLS_GLASS` (geometry, motion, squircle) |
| `worker/lib/glass.mjs` | `planGlass` (planner), `glassBlurFilter` / `glassBlur` (frosted blur in ffmpeg), `glassSfx`, `glassHide` |
| `worker/lib/glass.test.mjs` | planner, readers, geometry/spring/mask sync with the overlay, filter string, a real ffmpeg run |
| `worker/motion/fixtures-glass.js` | fixtures `glass` (all five types) and `glassMore` (coin / user banners, icon pill, 4-item list, percent card) |

## How the glass is made

The overlay cannot see video pixels, so the work is split:

- **ffmpeg (baseFilter, under the graphics):** per plate, the video is cropped around the plate (+3 sigma),
  `gblur` sigma 22 at a 1080 short side, toned with `lutyuv` (luma `16 + lift*219 + (Y-16)*gain`, default lift 0.10,
  gain 0.56: milky lifted shadows; `glassTone` lowers gain and lift per plate on bright footage, see below; chroma
  x1.4 for vibrancy), cropped to the plate,
  masked with a squircle alpha (`geq`, continuous corners, superellipse n = 4) and faded in with the plate.
  The layer follows the plate's spring on y (`overlay y='expr(t)'`, crop y too), only inside the scene window;
  the heavy filters are timeline-enabled only there. y is rounded to an EVEN row (`2*floor((Y+dy)/2+0.5)`), and
  every expression runs at `t + lead`, the time the overlay frame on screen was drawn at (see review fixes).
- **overlay (Chrome, on top):** white tint 17 % at the top to 8 % at the bottom, labels 88 % white, a top sheen, a 1.3 px rim
  (95 % white at the top, 12 % at the sides, 50 % at the bottom), a soft inner edge light (thickness), a layered
  three-step drop shadow drawn only outside the shape, one specular sweep on entrance, and crisp white Inter text
  with a soft halo.
- **One geometry:** `glass.mjs` evaluates `glass.js` in a vm and reads `NLS_GLASS`, so `geom`, `motion`, `dy`,
  the spring and the corner curve are the same code in both places. Tests check the ffmpeg y expression against
  `NLS_GLASS.dy` (to 0.01 px) and the geq mask against `NLS_GLASS.points` (the boundary is alpha 0.5).

Motion: entrance spring (w 18, zeta 0.72: ~4 % overshoot, settled ~420 ms), scale 0.9 -> 1, y +30 -> 0 px, plate
opacity linear over 160 ms, frosted layer from +50 ms over 200 ms; contents stagger in (rise 16 px + blur 6 -> 0,
entrance only); exit 220 ms (ease-in: y +14, scale 0.97, fade). The banner slides down from above the frame
(w 17, zeta 0.78) and slides back up on exit, opaque the whole time. Numbers count up (expo-out, 0.9 s).

Placement (stage px, short side 1080): portrait plates at the focus point y 0.46 with the axis at x 495 (right edge
<= 898 below y 803, TikTok UI), banners at y 300 (x 110-970); landscape centred inside title safe, banners at y 108,
`band: 'left' | 'right'` puts them in a third. Corners: cards nominal 34 px (squircle extent 1.8x), pills 0.34 of the
height (extent clamps to h/2), banners 46 px.

## Scene fields (overlay, `cards.scenes[]`)

All scenes: `type`, `start`, `end` (output seconds), optional `band` (`'top' | 'center' | 'lower' | 'left' | 'right'`;
default `top` for banners, `center` otherwise).

| type | fields |
| --- | --- |
| `glassCard` | `display` (string, e.g. `"80.000 €"`), `value?` (number, counts up when set; `count: false` to stop), `label?` (`"im Monat"`, shown uppercase) |
| `glassPill` | `text`, `icon?` (`true` = check, or `'check' \| 'spark' \| 'arrow' \| 'coin' \| 'clock' \| ...`) |
| `glassNotification` | `title`, `text` (one line, shrinks then ellipsis), `icon?` (`'chat' \| 'coin' \| 'user' \| 'bag' \| 'bell'`), `time?` (default `'jetzt'`) |
| `glassList` | `items`: 2-4 of `{ text, t? }` or strings (`t` = absolute second the item checks in), `title?` |
| `glassStat` | `before: { display, value?, label?, t? }`, `after: { display, value?, label?, t?, count? }` (after counts from before.value to after.value) |

## Node API (`worker/lib/glass.mjs`)

```js
import { planGlass, glassPrepare, glassBlur, glassBlurFilter, glassSfx, glassHide, glassGeom } from './glass.mjs'

// 1. plan (about one per 10 s, >= 7 s apart, never within 0.3 s of a busy window, not before 1.2 s)
const glass = planGlass({ sentences, words, duration, orientation, busy: [[t0, t1], ...], seed })
//    options: every = 10, minGap = 7, head = 1.2

// 2. render: the overlay draws the plates, the baseFilter frosts the video under them
const scenes = [...otherScenes, ...glass] // the FULL list renderMotion gets
const frost = await glassPrepare(scenes, { video }) // probes size/fps/duration, writes scene.tone per plate
await renderMotion({
  cards: { ...cards, scenes },
  video, out, tmpDir,
  sfx: [...otherSfx, ...glassSfx(glass, { taken: otherSfx.map((e) => e.t) })],
  ...frost, // -> { baseFilter, extraInputs: [] }
})
// synchronous alternative when size and fps are known and no per-plate tone is wanted:
//   glassBlur(scenes, { width, height, fps, duration })
```

- `planGlass({ sentences, words, duration, orientation, busy, seed, every?, minGap?, head? }) -> Scene[]`
  money -> `glassCard` (label from "im Monat / im Jahr / pro Woche / am Tag / erster Monat / Umsatz / Gewinn" or the
  sentence's noun), two amounts or a then/now pair across two sentences -> `glassStat`, message / sale / customer
  event -> `glassNotification` (sender name as title, `Neuer Verkauf · 2.000 €`, `Zahlung erhalten`, `Neue Buchung`,
  `Neuer Kunde`; only for something that happened: never questions, negated sentences, calls to action, advice or
  infinitives, or the speaker's own payments and purchases),
  3-4 short items -> `glassList` (item times = their spoken words), 1-5 word statement -> `glassPill`
  (numbered points and calls to action excluded: chapter and end cards own them). Priority stat > card >
  notification > list > pill; one per sentence.
- `glassPrepare(scenes, { video, ...glassBlurFilter options }) -> Promise<{ baseFilter, extraInputs }>` the one call:
  `probeVideo`, `glassTone`, then `glassBlur` with `fps` and `duration`. Call it BEFORE `renderMotion` (it writes
  `scene.tone`).
- `glassTone(scenes, video, { width?, height? }) -> Promise<scenes>` measures the footage under every plate at rest
  (start + 0.3 s and mid-scene; `crop` + `signalstats`, full-range luma, brightness = (mean + 90th percentile) / 2,
  the max of both samples) and sets `scene.tone = { gain, lift, luma, frost }` via `toneFor(luma)`.
- `toneFor(luma, max = FROST_MAX) -> { gain, lift, luma, frost }` the default TONE when `lift*255 + gain*luma <=
  FROST_MAX` (76, sRGB), else gain down to 0.36, then gain and lift scaled together, so the frosted mean is <= 76.
- `glassBlurFilter(scenes, { width, height, fps?, duration?, segments?, sigma?, lift?, gain?, sat?, from = '0:v', to = 'base' }) -> (extraIndex) => string`
  `scenes` = the full list renderMotion gets (non-glass scenes make no layer but decide the overlay segments);
  `fps` turns on the overlay lead (without it the lead is 0, the old behaviour); a scene's `tone` wins over TONE
  and the options. With no glass scene it returns `[from]null[to]`. `from` / `to` let it chain with
  another base filter (e.g. a zoom punch writes `[zp]`, glass reads `from: 'zp'` and writes `[base]`).
- `glassBlur(scenes, opts) -> { baseFilter, extraInputs }` (masks are built in the graph, `extraInputs` is `[]`).
- `glassSfx(scenes, { taken = [] }) -> { t, file, gainDb, maxDur }[]` glass tap on plates, `ui_pop_blip` on pills,
  `pro_notify_ding_2045` on banners, `click_snap` per further list item; levels via `gainFor` / `DELTA`, never
  within 250 ms of `taken`.
- `glassHide(scenes) -> [start, end][]` windows to blank the captions (one focus point while glass is on).
- `glassGeom(scene, stageW, stageH)` / `GLASS` (the raw `NLS_GLASS`), `amounts`, `moneyLabel`, `notificationFor`,
  `listItems`, `pillText`, `springExpr`, `dyExpr`, `yExpr` (even-rounded layer row), `maskSource`, `plateBox`,
  `boxLuma`, `overlayLead(from, fps)`, `glassLeads(scenes, { fps, duration?, segments? })`, `TONE`, `FROST_MAX`.

## Review fixes (2026-11-07)

| Finding | Fix | Proof |
| --- | --- | --- |
| Frosted layer jumped 2 px up and back at rest (overlay and crop do `(int)y & ~1`; the spring tail made Y + dy = 727.9996 -> 726) | `yExpr`: `2*floor((Y+dy)/2+0.5)` for the overlay y and both crop y | test: every rest frame at 30 and 60 fps, 1080x1920, 540x960 and 1920x1080 lands on Y after trunc-even (and the raw sum misses on some, asserted); ffmpeg on black with lift 0.6: one row range over all rest frames. Scratch `glass-fix/lead/rest.mjs`: old graph rows `364-518` x34 and `362-516` x31, new `364-518` x65 |
| Frosted layer trailed the sliding banner (overlay PNGs run `frac(from x fps)/fps`, 13.3 ms, ahead: setpts truncates `from/TB`) | `overlayLead(from, fps)` mirrors ffmpeg's arithmetic; `glassLeads` finds each scene's renderMotion segment (`segmentsOf(..., { all: true })`); the filter evaluates every scene at `t + lead` (window, fades, spring, exit) | PNG-index harness test: numbered PNGs through `compositeArgs` and ffmpeg for from = 6.18, 0.28, 1.513, 2: the PNG shown at t was rendered at t + overlayLead (to 1e-6). Render: banner frames 188-191 in `glass-fix/banner-cmp.png` (top, old: a frosted band above the rim and sharp video inside; bottom, new: layer = plate) |
| White text below 3:1 on bright footage (sky plate 137-181 sRGB) | per-plate tone (`glassTone` / `toneFor`, frosted mean <= 76), labels 74 % -> 88 % white, glassStat's before value 74 % -> 84 % | test on a white source: measured luma > 250, frosted mean <= 82, white >= 4.5:1 at tint 8, 10 and 17 %, the 88 % label >= 4.5:1 at 8 and 10 % (>= 4.2 at the 17 % top, where only the list title sits). Render over 29654482 (sky): plate next to KOSTENLOS (64,89,87): white 7.5:1, label 6.3:1; next to the banner body 4.4-4.9:1 for the label (measured with text pixels in the box) |
| Banners stated false events ("besser verkaufen" -> Neuer Verkauf, "ich habe 3000 Euro bezahlt" -> Zahlung erhalten, "Schreib mir ..." -> Neue Nachricht, "keine Kunden" -> Neuer Kunde) | event forms only: `verkauft` (any subject); `gekauft / bestellt / gebucht / bezahlt / überwiesen` only with a third-person subject and no "ich / wir habe"; sale nouns only with an arrival verb; messages need a written or received verb; negation (nicht, kein*, null, nie, niemand, nichts) and calls to action (sentence-initial schreib / schick / send / kommentier / folg / abonnier, shared with the pill filter) reject; letter lookarounds instead of `\b`, which never matched before "ü" | test: the reviewer's sentences plus "Ich habe 3000 Euro überwiesen", "Ich habe eine Reise gebucht", "Lisa hat mir nie geschrieben" are null; planGlass on "Nicht mehr arbeiten, sondern besser verkaufen." plans nothing; "Gestern hat mir ein Kunde 3000 Euro überwiesen" -> Zahlung erhalten · 3.000 € |
| `amounts` started inside numbers ("2023 500 Euro" -> 23.500 €) and grouped across spaces ("25 500 Euro" -> 25.500 €) | number anchored `(?<![\d.,])...(?![\d])`, only a dot groups thousands | test: both sentences -> 500 €, plus "2023 Euro", "80.000 €", "2,5 Millionen Euro", and "Version 1.2.500 Euro" -> [] |

Note for the owner of motion.mjs: snapping the segment starts to the frame grid in renderMotion would make the lead
0 for every overlay, not only glass. `overlayLead` mirrors the arithmetic, so the glass filter stays right either way.

## Proof

- `npx vitest run lib/glass.test.mjs` (24 tests): readers, planner spacing / busy / determinism, safe zones in both
  orientations, ffmpeg y expression == overlay spring, geq mask == overlay squircle, filter string, and a real
  ffmpeg run over `testsrc2` where the squared gradient inside the plate drops below 10 % during the scene; plus the
  review tests above (rest row, PNG-index lead harness, lead in the filter, tone on a white source, false events,
  anchored amounts). `lib/director.test.mjs` and `lib/motion.test.mjs` still pass with it (60 tests together).
- Re-rendered after the review with `glassPrepare` (script `scratchpad/maxed/glass-fix/render-glass.mjs`): `glass`
  over 34432438 and `glassMore` over 29654482, portrait and landscape, 0.5x. Measured tones: city plates luma
  109-139 -> gain 0.36-0.46; sky plates luma 193-214 -> gain 0.27-0.29, lift 0.074-0.08. Card rim at t = 1.2 / 1.43 /
  1.47 s (`glass-fix/card-rim.png`): no band above the rim.
- Renders through `renderMotion` with the blur (script `scratchpad/maxed/glass/render-glass.mjs`), over Pexels
  clips: aerial city (34432438, busy), money on a line against a bright sky (29654482, worst case for white text),
  aerial plaza (13314111, planned from the sample transcript), phone close-up (32590038); portrait and landscape,
  0.5x and full size. The plates read as frosted glass, the blur sits exactly under each plate at rest (no halo),
  follows the banner's slide, and appears with the plate on entrance.
- Cost (measured, 1080 x 1920, 600 frames, one plate on for the whole clip): decode alone 0.48 s, with the glass
  filter 1.07 s, so about 1 ms per frame per visible plate; outside the windows only the crops run.

## Limits

- The frosted layer does not scale with the plate's 0.9 -> 1 spring: it fades in from +50 ms, when the plate is
  already at 0.96-0.99, so the mismatch is under 4 px at low opacity.
- The tone is measured on the source video at two moments; footage that turns bright mid-scene (a flash, a pan
  into the sun) is not re-measured. It reads the video BEFORE any other base filter chained ahead of the glass.
- Bright plates now read as darker glass (like iOS dark material) rather than milky: the price of 4.5:1 white text.
- `glassBlur` without `fps` keeps the old timing (lead 0); use `glassPrepare` or pass `fps`.
