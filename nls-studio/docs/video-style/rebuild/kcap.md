# K captions + word cards: 1:1 rebuild (K1, K2, K4)

Measured 2026-11-07 frame by frame on the native 60 fps references (K4: 30 fps), rebuilt in
`worker/motion/scenes/cinema.js` (scene types `wordCluster` with `caption: true`, `colorCard`, `letterbox`),
planned by `planCaptions` / `captionSfx` in `worker/lib/cinema.mjs`, fixtures in
`worker/motion/fixtures-kcap.js`.

References: K1 = `SnapTik.Net_7703759827226430728_hd.mp4`, K2 = `SnapTik.Net_7685482107677723922_hd.mp4`,
K4 = `SnapTik.Net_7650887429414571285_hd.mp4` (all in `C:/Users/ErroHD/Downloads`).

## 1. The model (what the references actually do)

One engine drives captions and card text in all three videos.

- **Cut-in, then ease into place.** Every word appears by hard cut at its time, already opaque, offset from
  its final place, and eases into that place along
  `F(u) = (1 - e^(-3u)) / (1 - e^(-3))`, where `u` runs from the word's own cut-in to the phrase's
  **settle time** (about 40 ms before the phrase is replaced). All words of a phrase settle together, so
  late words travel faster. Fit on 33 words of K1/K2 (17 caption words, 16 card words): rms 0.4-0.8 px at 1080.
  This one rule is the "rise", the "slide-in from +9 % W", the K2 "settle drift + creep" and the "stepped
  pair" of the specs.
- **Offsets** (fraction of the frame, or of the 16:9 band in portrait): rise from below 0.085-0.10 H
  (K1 0.096, K2 0.083), drop from above 0.068-0.076 H (K2 "free.", "revealing"), slide in from the right
  0.079-0.086 W (K1), from the left 0.081 W (K1 white card 2). K4 (band): small words 0.024-0.031, key 0.058,
  lone number 0.095.
- **Direction pattern** (K1, K4): the small line above the key word slides in from the right, the key word
  and the line below rise, a lone key word slides (with strobe it rises). K2: every word rises, a key word
  placed above its small line drops in from above ("revealing" over "why I'm").
- **Strobe-in** of the key word: visible 33 ms, hidden 33, visible 33, hidden 33, then steady (frame-exact
  on "serious", "SUCCESSFUL", "revealing", "EVERYTHING", "Seriously,"). The rise continues underneath.
- **Block-out exit**: every word becomes a white box of its own size (ink width, from 0.84 em above to
  0.215 em below the baseline): solid for the last 100 ms (K1 "Here are six", K2 "Everyone keeps asking") or
  strobing 2 frames on / 2 off twice, 133 ms (K1 "that you need to quit"). **The K2 "3 white bars" are this
  block-out** (one bar per word of the outgoing line, x 0.526-0.666 / 0.672-0.760 / 0.767-0.864), not a
  placeholder.
- **Karaoke line** (K1 "in your 20s,", K2 "I'M ALREADY RICH.", title card): all words from the first frame,
  the word spoken last at full ink, every other one at 27 % (white on footage) / 25 % (#0044B4 on white).
- **Shot zoom**: the captions sit inside the zoomed composite. K1 "that you need to quit" zooms out 1.091 to
  0.990 about the frame centre (the footage does exactly the same), the inset shot zooms in ease-out
  (0.872 to 1.008, power 2.5), the pink shot +2.7 %/s. The overlay cannot see the footage, so the scene
  takes the zoom as a field (`zoom`).
- **Centre-anchored growth** (K2 opening line): words cut in without motion and the whole line jumps to stay
  centred on x 0.6985.
- **Layout** (K1 / K4 cluster): small line above, indented 0.25 % W; key word; small line below, flush with
  the key word's right edge. Baselines: small-above = key x-height top minus 0.4 small em; small-below = key
  baseline plus 0.84 small em. Sizes (font size / frame H): small 0.051-0.074, key 0.136-0.168, lone word
  0.14-0.16, plain line 0.058-0.074. K4 uses the same fractions of the 16:9 band (y 654-1266 of 1920).
- **Type**: Inter, weight 790, opsz 20, letter-spacing -0.05 em, word gap 0.13 em (K1) / 0.21-0.25 em
  (K2), proportional figures, typographic apostrophe. Matches the reference's Helvetica-Now-like Bold: stem
  0.24 of cap height, width/height of "Here", "habits", "serious", "SUCCESSFUL" within 2 %.
- **Cards**: K1 / K2 plates fitted from the references (text masked, 2D fit, residual < 1 level) as a
  17 x 10 grid; ink white on blue, #6391CE on the K1 white plate, #0044B4 on the K2 white plate; K1 card
  text 0.166-0.181 H, baseline 0.570-0.578; **exit whip**: the text moves at 0.57 frame/s for the last
  69-92 ms (left, up, right), hard cut. K2 shout: UPPERCASE, cap 0.135 H, strobe-in, rise 0.082 H, shrink
  1.7-2.6 % over the card. K2 title: small UPPERCASE (cap 0.044 H) karaoke, static, zoom +3.7 %/s, ease-in
  drift 0.023 W left over the last 233 ms.
- **K1 intro letterbox**: 32.9 % H bars at frame 0 retracting to 0 at 1.017 s along
  cubic-bezier(.09,.23,.40,.76) (fit on 62 frames, rms 0.5 px).

## 2. Fixtures and how they were compared

| fixture | content | render |
| --- | --- | --- |
| `kcap-k1` | K1 0.0-12.0 s: letterbox, 9 caption phrases (A "Here are six" ... H "your"), chapter card #1, 4 cards | landscape, 60 fps |
| `kcap-k2` | K2 0.0-6.4 s and 12.0-13.0 s: opening line + bars, "me", "why I'm revealing", EVERYTHING, "for free.", 5 b-roll words, title card, "making over", "I'M ALREADY RICH.", "Seriously,", "I don't" | landscape, 60 fps |
| `kcap-k4` | K4 0-2 s: "If you're / between / the age of", "16" in the band | portrait, 30 fps |
| `kcap-auto`, `kcap-auto-k2` | planner path: `planCaptions` output (styles k1 / k2) plus planner-style cards | both |

```
node worker/motion/render-fixture.mjs kcap-k1 kcap-k2 --o landscape --scale 0.5 --fps 60 --out <dir> [--bg <plain.png | reference.mp4>]
node worker/motion/render-fixture.mjs kcap-k4 --o portrait --scale 1 --fps 30 --out <dir>
python -I docs/video-style/tools/compare_strip.py <reference.mp4> <render.mp4> <out.jpg> --times ...
```

Every scene and word time in the fixtures is a native frame (n/60, ends at (n + 0.5)/60). `kcap-k2`
carries one non-scene entry (`kcapGap`) so 6.4-12.0 s stays inside one render segment (see 4.6).

Numbers: every word was tracked in both videos with the same detector (white / ink-colour components per
frame, crops per word) and the edges compared frame by frame; plus visual strips with compare_strip.py.

## 3. Results (render vs reference, px at 1920 x 1080)

| effect | timing | position (mean edge error) | size | colour |
| --- | --- | --- | --- | --- |
| K1 word cut-ins (31 words) | 0 frames, all | 0-3 px (y), 0-7 px (x) | cap height within 1-4 px | #FFFFFF |
| K1 rise / slide curves | same frames | <= 3 px through the motion | | |
| K1 block-out solid / strobe | frame-exact (f39-44; f140-141, f144-145) | 0-3 px; strobe line +5 px wider | box 0.84 / 0.215 em | #FFFFFF |
| K1 strobe "serious", "SUCCESSFUL" | frame-exact (on f222-223, off 224-225, on 226-227, off 228-229) | 0-4 px | | |
| K1 karaoke "in your 20s," | switch frames f157, f167 exact | 1-7 px | | dim 27 % |
| K1 cards (4) | cuts, word cut-ins, whip start exact | 1-7 px, white card 2: line 24 px (1.9 %) wider | within 1-5 px | plates within 3-7 levels |
| K1 letterbox | exact curve | rms 0.5 px | | #000 |
| K2 opening line + bars | f0, f27, f41, bars f53-58 exact | 1-10 px (line 0.5 % narrower) | | |
| K2 "me", "why I'm revealing" | exact, strobe exact | 2-6 px | "me" 5 % lower x-height | |
| K2 EVERYTHING, Seriously, | exact, strobe exact | 3-4 px | cap within 2-6 px | plate within 3-7 levels |
| K2 "for free." stepped | exact | for -12 px, free. +7 px | within 1-4 px | #0044B4 |
| K2 b-roll words | exact | 1-4 px | | |
| K2 title karaoke | all 8 highlight switches exact | 2-3 px mean | cap within 1 px | dim 25 % |
| K4 band cluster + "16" | exact (30 fps) | 1-5 px; "between" 8 px wider | "16" 5 % wider | |

Acceptance (timing <= 1 frame, position <= 2 % of the frame, size <= 8 %, same colours, same easing, same
layout): met by every effect above. Largest residuals: right-aligned "about becoming" starts 17 px (0.9 % W)
right of the reference, K1 white card 2 line 1.9 % wider, "16" 5 % wider.

Strips (scratchpad `rebuild/kcap/cmp/`): `strip_k1_a.jpg`, `strip_k1_BCDEFG.jpg`, `strip_k1_strobe.jpg`
(every frame 3.667-3.85 s), `strip_k1_cards.jpg`, `strip_k2.jpg`, `k4_sbs.jpg`; tables `final_k1.txt`,
`final_k2.txt`.

## 4. Residual differences and why

1. **Glyph shapes.** Inter is not the reference face (Helvetica-Now-Display-like). Proportions are matched
   (weight, tracking), but single words still vary +-2-5 % in width at equal height ("upbringing,",
   "EVERYTHING", "Seriously,", "16"); the fixtures correct cards per scene with `size` / `track`. Letterforms
   (a, t, R, G, digits) differ visibly on close inspection.
2. **Footage zoom.** The captions follow the shot's zoom only when the planner passes `zoom` (the overlay
   cannot measure the footage). The fixtures use the zoom measured on the reference footage.
3. **Settle time.** Default `end - 0.04` (fits: K1 -0.04 to -0.19 s, K2 -0.04 to -0.08 s). K4 settles
   0.1-0.35 s after the phrase is replaced; the fixtures pass the fitted `settle`.
4. **K1 white card 2, first 2 frames (11.100-11.117 s)**: the reference shows a motion-blurred transition
   frame (word 7 % wider, then a jump back). Not rebuilt: it is a cut transition, not part of the caption.
5. **Not in this family** (left to the base picture in the fixtures): K1 inset frame, BUT giant word, money
   strobe cuts, the photographed chapter-card desk (our `chapterCard` is a drawn paper note), K4 band-open mask.
6. **Renderer frame grid** (`worker/lib/motion.mjs`, not changed here): an overlay segment starts at
   `scene.start - 0.02`, so its frames are posed at `from + n/fps`, off the video's frame grid; a hard cut can
   land 1 frame late. Fix there: `from = Math.floor((start - 0.02) * fps) / fps`. The fixtures start at 0 and
   stay one segment (`kcapGap`), so their frames are exact.
7. **Colour pipeline**: our renders come out ~3 levels darker than the overlay draws them (base video and
   output both BT.601 limited range; the references are full-range BT.709). Plates and inks are exact in
   the overlay itself.
8. **Portrait size floor**: K4-faithful small words are 31-32 px on a 1920 px frame, under the 34 px floor
   the house tests apply to the contract scenes (not applied to these types).

## 5. Fields for the planner

`wordCluster` with `caption: true` (all optional except `start`, `end`, `words`):

| field | meaning |
| --- | --- |
| `words` | `[text, t]`, `[text, t, dir]` or `[text, t, { dir, by, size, strobe, weight, ink }]`; `t` = spoken onset |
| `key` | index of the big word (layout: small line above, key, small line below) |
| `motion` | `'slide'` (K1 pattern, default), `'rise'` (K2 pattern: key on top, all rise / key drops), `'cut'` (no motion) |
| `dir`, `keyDir` | force one entrance for all words / the key: `up`, `down`, `left` (from the right), `right`, `none` |
| `by` | offset, number or `[horizontal W, vertical H]`; defaults 0.081 W / 0.09 H |
| `lead`, `leadAll` | seconds the key word / every word shows before `t` (K1 key 0.1 default, K2 0, K4 0.06) |
| `settle` | absolute time all words reach their place (default `end - 0.04`, minus the block-out) |
| `strobe` | strobe-in on the key word (or per word `strobe: true`) |
| `blockOut` | `true` (solid 100 ms) or `'strobe'` (133 ms); `bars: true` = K2 name for the solid one; `blockBox: [above, below]` em |
| `karaoke`, `dim`, `upper` | karaoke line, unsaid opacity (0.27), UPPERCASE |
| `grow: 'center'` | K2 centre-anchored growth |
| `zoom`, `zoomAt` | `[from, to]` or `[from, to, easeOutPower]` over the scene, about the frame centre / `[x, y]` |
| `x`, `y`, `align` | auto layout anchor (fractions; `y` = block centre); `band`: `right` -> left-aligned at x 0.52, `left` -> 0.06, `center` -> centred |
| `size`, `keySize`, `gap`, `track`, `weight`, `ink` | font size fractions (small 0.051 / plain 0.062, key 0.165, lone 0.147), word gap em, tracking em, weight, colour |
| `lines` | explicit layout: `[{ w: [indexes], size, align, x, base, dx, gap }]` (fixtures) |
| `full` | portrait: use the whole 9:16 frame instead of the 16:9 band |

`colorCard` (existing fields `variant` light / blue / huge, `words`, `key`, `strike`, `icon`, `dark` keep
working): `plate` (`'k1'` default, `'k2'`), `ink`, `size` (0.178), `base`, `x`, `track`, `gap`, `dir`
(default rise), `by` (0.094), `settle`, `stepped` (2nd, 4th ... word drops from above), `shout` (UPPERCASE,
strobe, size 0.18, shrink 2 %), `title` (karaoke line, size 0.066, zoom +3.7 %/s, drift exit), `strobe`,
`zoom`, `exit` (`'left'` or `{ dir, dur, by, pow }`; K1 whip `{ dir, dur: 0.1, by: 0.057 }`), `lines`, `upper`.

`letterbox`: `start`, `end` (bars 32.9 % H at `start`, 0 at `end`; K1: 1.017 s).

`planCaptions({ words, duration, skip, band, style })`: `style: 'k1'` (default) or `'k2'`. K1: motion
`slide`, key word per phrase where a strong word exists (numbers count), every third plain line of 3+ words
as karaoke, strobe on a key of 6+ letters at most every 9 s, block-out (alternating solid / strobe) on about
every 5th phrase that is followed directly. K2: motion `rise`, `lead: 0`, plain lines `cut` + `grow`, band
`right` -> line centre x 0.70 / y 0.43, `bars` on a plain line followed directly by a key word. Phrases end
5 ms before the next starts (no frame shows two phrases). `captionSfx` uses the scene's `lead`.
