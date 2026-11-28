# Rebuild L1-L3 (launch template), 1:1 training pass

Scene types in `worker/motion/scenes/ref-l.js`, fixtures in `worker/motion/fixtures-l.js` (`l1`, `l2`, `l3`,
plus `lpatch` for the colour check). Specs: `specs/L1.md`, `L2.md`, `L3.md`. References:
`Downloads/preview-1 (1).mp4` (L1), `preview-2 (1).mp4` (L2), `preview-3 (1).mp4` (L3), all 1920x1080 at 30 fps.

Method: every effect was measured per native frame with numeric tools (scratchpad `rebuild/l/tools/`):
`blobs.py` (each coloured bubble: centroid, area diameter, ellipse axes/angle, colour), `blurfit.py` and
`wordfit.py` (per frame: Gaussian blur sigma + opacity of a word against its own sharp frame), `textstat.py`
(lit bbox, colour, brightness, sharpness), `sweep.py` (colour per column), `core.py` (glyph core colour and halo
ring), `fit2d.py` / `camtrack.py` (2D layout + per-frame camera), `fitease.py` (cubic-bezier fit with start
and duration). Curves in the fixtures are those fits, not guesses. Our renders (`render-fixture.mjs --fps 60`)
were measured with the same tools at the reference frame times.

## Scene types

| Type | Effect | Fields (all data, so L2/L3 are just fixtures) |
| --- | --- | --- |
| `lBubbles` | bubble row pop-in (L1 row A with labels, row B without) | `items[{color,label,x,y,d,shape,face,rot,phase,dr}]`, `t0`, `stagger`, `popDur`, `popEase`, `fadeDur`, `cam{x,y,z}`, `fan`, `wob`, `label{...}`, `vignette` |
| `lPlane` | app screen on a 3D-tilted plane, moving camera, spotlight vignette, depth blur, typewriter, word wheel, two-wave statement with strike, dissolve, fade to black | `plane`, `blocks[]` (`rect`, `text`, `win`, `avatar`, `typing`, `wheel`, `words`), `view{rx,rz,P}`, `cam{fx,fy,s}`, `vignette{x,y,stops}`, `dof{blur,mask}`, `fadeIn`, `fadeOut{at,dur}` |
| `lEnd` | end card: name blur-in with tint, warm sweep band and glow, claim word by word, line re-centres, exit, icon | `name`, `claim`, `size`, `font`, `tint`, `white`, `sweep`, `glow`, `claimAt`, `stagger`, `word*`, `move*`, `out*`, `icon{kind: mascot/slash/vbox}` |

## 1. Bubble row A (L1 0.00-4.60) - matches

Measured (blobs per frame, 30 fps) and rebuilt:

- **Pop**: bubble i starts at `0.36 + 0.2007 i` s. Scale is not a 233 ms expo-out: it rises to 1.0 in about
  0.18 s, **overshoots to 1.11 at ~0.29 s and settles at 0.58 s**. Fit: `cubic-bezier(0.25,1.679,0.818,0.918)`
  over 0.577 s (rms 0.008 of the final size over 5 bubbles). Scale origin is the **bubble bottom** (the centre
  rises ~100 px during the pop). Opacity is linear 0 -> 1 in 0.20 s from the same start.
- **Layout** (screen at 2.5 s, camera identity): teal (73.5, 590.6, d 256), orange (433.7, 496.8, 241.5),
  indigo ghost (774.4, 439.6, 240 wide), violet (1107.6, 389.3, 231.2), blue (1437.3, 363.8, 229.3), rust
  (1769.0, 356.4, 228.5). A 2D layout + per-frame pan/zoom explains all centres with **rms 3.6 px** (rotation
  stays under 1 deg), so the camera is pan + zoom about the frame centre:
  `x 361.7 -> -248.4` from 0.663 s over 4.00 s `bez(0.441,0.531,0.69,1.013)`, `y -30.9 -> 30.6` from 0.769 s
  over 2.93 s, `zoom 1.08 -> 0.95` from 0.636 s over 3.64 s.
- **Shape**: each disc is squashed toward a point below the frame (950, 1500) like a disc tilted in 3D,
  ratio `0.98 - 0.27 |x-950|/960`, area kept; the bubbles rock +-11 deg with a 1.3 s period (left and right
  bubbles turn opposite ways, as measured); per-bubble offsets `rot` from the mean residuals. Ghost silhouette
  traced from the reference (1.5 s, where it is nearly undistorted). Colours flat (blue `#3c80f6`, violet
  `#895bf5`, indigo `#6463ee`, orange `#f19d37`, rust `#eb702e`, teal `#55b9a8`); the darker edges in the
  reference are a vignette (alpha 0.25 at 90 % of the half-frame ellipse), measured from the same bubble's
  brightness at different screen positions.
- **Labels**: Inter Medium 30 px (widths match to 1-3 %), `#f2f2f2`, linear fade 0.4 s starting
  **0.37 s after the bubble** (spec: 367 ms, confirmed), 0.71 d below the centre, spread 5.5 % (parallax),
  forward italic left of x 1175 (`skewX(-atan((1175-x)/4610))`, from the measured lean of the labels).
- **Result vs reference** (all settled frames 0.9-4.57 s): centre error mean 3-7 px, **max 18 px = 0.9 % W**;
  size error +0..2 %; ellipse angle residual sd 5-7 deg; pop frames within one frame.

## 2. Bubble row B (L1 19.80-23.40) - matches

- Hard cut to black, first pop at **19.908 s** (108 ms lead, spec said 167 ms: the magenta bubble is half off
  frame, its first frames are tiny), **stagger 0.090 s** for 8 bubbles. Same pop curve as row A (normalised
  sizes identical: 0.29, 0.49, 0.64, 0.75 ... peak 1.12) - the spec's "183 ms" was the rise only.
- Camera: zoom 1.10 -> 0.98 from 20.946 s over 2.46 s `bez(0.053,-0.253,0.484,0.892)`, pan +5 -> -5 px. Row
  descends to the right because the near end is on the right (sizes grow 175 -> 193 to the right).
- Result: centres within 16 px after the pop, sizes +-2 %; first pop frames within one frame.

## 3. End card (L1 28.40-34.80, L2 33.20-39.20, L3 27.40-33.80) - matches

All three use the **same template timing**, measured independently in each video: name first visible at
scene start + 0.333 s (L1 28.733, L2 33.533, L3 27.733), same blur/opacity curves, claim starts 1.32 s after the
name, stagger 0.12 s, re-centre 1.21-1.24 s after the name. Only text, size, colours, hold and icon differ.

- **Type**: Inter, optical size 14 (text cut, not Display), name SemiBold 600, claim Regular 400, 68 px (L1,
  L3) / 73.5 px (L2), word spacing -0.034 em. Word boxes in the final line: L1 within 1-3 px of the reference
  (266-1653 vs 266-1652), L3 318-1598 vs 318-1599.
- **Name entrance**: opacity 0 -> 1 over 0.40 s `bez(0.542,0.845,0.995,1.086)`; blur **22.6 px -> 0 over 0.80 s**
  `bez(0,0.06,0.344,0.91)` (spec said 300 ms; per-frame sigma fit: 20.5 at the first frame, 8.5 at +0.27 s,
  2 at +0.57 s, 0 at +0.73 s). No scale, no movement.
- **Glow**: blurred copy of the name behind it, sigma 9.5 px (ring profile fit), L1 `#f09a3c` alpha 0.88,
  L2 `#d2784e`, L3 `#d8ab5c`; fades from +1.08 s after the name over 1.06 s.
- **Sweep band**: plateau +-7 %, ramps 25 % of the name width, centre at the name's left edge 0.78 s after the
  name starts, crossing 1.3-1.38 name widths per second (L1 orange `#f2a141`, L2 coral `#ea987a`, L3 gold
  `#ebcd8a`). Then the name whitens (L1 30.49 -> 31.02, ease-in) to `#f5f4f6`.
- **Claim words**: blur + fade, opacity `bez(0.375,0.801,0.639,0.869)` over 0.431 s, blur
  `10.5 px * (1-q)^0.75`; per-word fits on our render match the reference within 0.03 opacity per frame. The
  period after the name arrives with the first word and turns to the name colour 0.2 s later.
- **Re-centre**: the whole line slides as one (name 818 -> 265 px in L1); one in-out curve, not per word:
  L1 `bez(0.618,-0.031,0.415,1)` 0.835 s (rms 0.7 px over 26 frames), L2 `bez(0.606,0,0.421,0.969)` 0.793 s,
  L3 `bez(0.617,-0.038,0.412,1)` 0.843 s.
- **Exit**: L1 opacity only, 32.40 -> 32.94 `bez(0.325,-0.021,0.622,1.066)`; L2 36.83 + 0.40 s; L3 31.42 + 0.45 s.
- **Icon**: overlapping blur-in, no scale. L1 mascot (white disc 106 px, two dark capsules) opacity from
  32.66 s over 0.75 s, blur 10.3 -> 0 over 0.58 s; L2 coral slash (134 px, 13 px stroke, 31 deg, 23 px below
  centre) from 37.20 s; L3 pixel V box (96 px, notched corners) from 31.78 s.

## 4. Tilted UI plane, typewriter, dissolve, fade (L1 shots 2-6 and 8, L2/L3 UI shots) - motion matches, screen content is a mock

- Typing (L1): shot 3 "Overnight pipeline generation and outbound." 43 chars, first char 8.45 s, **19.5 chars/s**
  (counts read at 8.6/9.0/9.4/9.8/10.2/10.6 s: 3/11/18/28/35/42); shot 8 "The top 10 look good. Send it. Run this
  every week." 51 chars from 23.65 s at **20 chars/s**, field clears at 26.9 s (sent), dark pill appears.
  Both start 0.25 s after the cut. L2 terminal: 51 chars from 3.47 s at 17.8 chars/s; L3: bursts of 2-4
  characters 3.90 -> 5.70 s (explicit per-character times), cleared on Enter at 6.20 s.
- Dissolve 13.300 -> 13.633 linear (shot 5 `fadeIn: 0.333`), fade to black 28.0 -> 28.4 linear then black.
- L3 terminal lines blur in (6 px, 120 ms) at 6.80 s; L2 word wheel (New + Taste/Library/Install/Agents/Free,
  two steps in 0.23 s ease-out at 31.17 s), L2 statement card (wave 1 grey `#c3bdb5` ~90 ms/word, wave 2 to
  `#141414` from +0.40 s at 100 ms/word, coral strike over "slop" at +1.50 s in 0.30 s).
- Why not 1:1 here: the reference planes carry the product's own screenshots and screen recordings (chat app,
  desktop wallpaper with a Salesforce window, terminals, a filmed person at a desk in L2 26.77-31.17). Those are
  pixels, not motion graphics; the template takes them as content. The fixtures use DOM mocks with the same
  layout idea and text, so positions of individual UI elements differ by up to ~10 % of the frame, and the L2
  footage shot is a stand-in gradient with the tracked text.

## 5. Render pipeline findings (not changed, outside this family's files)

- `renderMotion` starts each overlay segment at `start - 0.02 s`, which is usually off the frame grid; ffmpeg's
  overlay then uses the overlay frame after the main frame, so an overlay that is its own segment runs up to one
  frame early (13.3 ms for a scene at 28.4 s at 60 fps). Contiguous full-frame fixtures (one segment from 0 s)
  are not affected. Fix: snap `from` down to the frame grid in `segmentsOf` / `renderMotion`.
- Colour fidelity measured with the `lpatch` fixture: flat colours come back within 3 levels (green +1..+3).
