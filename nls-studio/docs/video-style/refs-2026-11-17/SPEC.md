# Refs 2026-11-17: buildable spec ("line explainer" look)

Status: written 2026-11-17 from the four frame-by-frame analyses in this folder:

| Tag | File | Format | What it is |
|---|---|---|---|
| [32] | `19.05.32.md` | 848x480, 29.5 s | "The first $10,000": monochrome white line art on black, 13 graphics, echo whips |
| [36] | `19.05.36.md` | 480x848, 49.5 s | "School Rules #2": one continuous violet 2.5D world strip, whip-pan camera, karaoke captions |
| [40] | `19.05.40.md` | 848x480, 59.6 s | "The loop": one world, zero cuts, a ring that is the story, gold accent arrives late |
| [44] | `19.05.44.md` | 832x464, 61.8 s | "The kid who never shows up": pictogram stage, spotlights, cyan hero, stamps, flashes |

Marks carried over from the sources: **[m]** measured, **[e]** estimated from frames, **[g]** guess.
New mark for this file: **[d]** derived for our pipeline (not in the references, a decision to verify on a render).

**Important framing.** None of the four references has a talking head or any footage. They are faceless vector explainers
with a virtual 2D camera. Our videos are German talking heads (landscape and portrait). So this spec maps:
- their *graphics* to our HyperFrames inserts (full-screen) and overlays (transparent, over the speaker);
- their *virtual camera* grammar to the ffmpeg camera on the footage (section 4);
- their *in-graphic keyword type* and caption modes to our captions engine (section 5).

Units used everywhere below:
- **S** = short side of the output (1080 px in both 1920x1080 and 1080x1920). Sizes are in **% S** so an element has the
  same physical size in both orientations. Positions are in % of W (x) and % of H (y) of the orientation in question.
- **f** = frames at 30 fps. Eases are GSAP names.
- Reference pixel values were converted with the reference's own short side (480 / 464 px).

Where this belongs: **Just cut** (the format that wants variation). Storytelling stays "Erik 1:1, clean" with no camera
moves (memory `nls-storytelling-look`). Everything here is added as **new options in the rotation**, not as a fixed look
(memory `nls-justcut-rules`). The existing `REF_RULES` in `worker/lib/refedit.mjs` stay in force; section 7 adds rules on top.

---

## 1. The style in 10 lines

1. **A black stage and white hairlines.** Background #000 to #030303, white vector line art (strokes 0.3 to 0.45 % S, round
   caps, almost no fills), and **one accent hue per video**. Meaning is carried by luminance (100 / 60 / 25 / 10 %), not by colour.
2. **Three type voices.** Heavy grotesk caps for facts (Montserrat 800 to 900 / Inter Black), Playfair Display Italic for the
   feeling word, and tiny tracked grey caps (+0.25 to 0.45 em) for system labels. Stacked as label / italic / heavy.
3. **Everything arrives out of blur in 3 to 4 f.** Only verdicts *slam* (scale 1.6 to 1.0 in 2 to 4 f, no overshoot) and only
   heroes *pop* (back.out, overshoot up to +14 %). Nothing slides in from off-screen except via the camera.
4. **Lines are drawn, numbers count.** Stroke draw-ons (5 to 30 f) instead of fades; every number counts with a named curve
   and lands on the spoken word.
5. **The camera never stands still.** Linear drift 1.5 to 4 % per second on every hold, a +2 to 3.8 % punch on accent beats,
   and big zooms (2.9 to 5.2x) only when the zoom itself is the punchline.
6. **Transitions are camera moves with motion blur or echo trails** (4 to 29 f): exit ease-in, enter ease-out, swap at peak
   velocity, direction alternating. Hard cuts are essentially absent ([40] and [44] have zero, [36] one).
7. **Density:** a new visual event every 0.33 s ([32]) to 2.0 s ([40]); a **new layout or metaphor for each graphic**; repeats
   happen only as deliberate callbacks with a changed state.
8. **Depth without 3D:** money particles, out-of-focus foreground pieces, dim world layers, glow only on the hero.
9. **Impact devices are rare and each one is unique:** flash, RGB split, colour switch, stamp; 3 to 8 per minute.
10. **Where they differ:** [32] is cut-based monochrome at 26 graphics/min with echo whips and no captions; [36] is one
    travelling world strip in violet + coral with karaoke captions and graphic-only punches; [40] is one slow world with zero
    cuts, a word-by-word blur caption and gold arriving at 40 s; [44] is a spotlit pictogram stage with a cyan hero, stamps,
    bubbles, 8 flashes and a two-tier caption at 18 scenes/min.

---

## 2. Scene library

### 2.0 Shared atoms (build once, used by every scene below and by the overlays)

Every scene in 2.1 to 2.7 is assembled from these. They belong in one shared script (section 9, P0-1).

**A1 Soft entrance (blur-in)** [44 m, 40 m, 36 e]
- Element: `from {opacity:0, filter:blur(1.2 % S), scale:1.12}` to `{1, 0, 1}`, **4 f, power2.out** ([44]: f1076 scale 1.12 / 30 %,
  f1078 1.05, f1080 1.0 sharp).
- Card variant [36]: `opacity 0, blur 8 px, y +10 px` (1080 values), 4 f, stagger 4 f.
- Caption-word variant [40]: starts at 40 to 50 % opacity and 1.0 % S blur, sharp in 2 to 3 f, **no position offset**.

**A2 Slam (verdicts: stamps, red tags)** [44 m, 36 m]
- `from {scale:1.6, opacity:0.5, blur:1.2 % S, rotation:-8°}` to `{scale:1, opacity:1, blur:0, rotation:-5°}`, **3 to 4 f,
  power3.in** (measured 1.55, 1.18, 1.05, 1.00). **No overshoot.**
- Same frame: camera punch (A16) on the graphic layer. Optional beat flash (A6) 2 f *before* the landing ([44] "x2").
- After landing: rotation creeps a further -1° over 30 f, linear (never frozen).
- Optional ring [36]: a dashed ring draws on clockwise around the glyph, **9 f, power2.out**, dash 0.6 % S, stroke 0.4 % S, glow.

**A3 Pop with overshoot (hero word, badges, cards)** [32 m, 44 m]
- Hero word: scale per frame **0.14, 0.53, 0.81, 0.99, 1.10, 1.14, 1.11, 1.06, 1.02, 1.00** = `back.out(2.6)`, **10 f**, origin
  **bottom-centre**, blur 1.7 % S to 0 over the first 5 f.
- Badges / gears / icons: scale 0 to 1, 6 f, `back.out(1.7)` [e], blur during growth.
- Cards: 4 f, `back.out(1.4)`, peak 1.03 with a glow ([44] achievement card).

**A4 Draw-on** (stroke-dashoffset) [32 e/m, 36 e, 40 m]

| Stroke | Duration | Ease | Note |
|---|---|---|---|
| X strike (two lines from the centre outward) | 5 f | power2.out | struck items dim afterwards (A14) |
| Ring / orbit | 6 f (orbit) to 9 f (stamp ring) | power2.out | clockwise from 12 o'clock |
| Strike-through | 7 f | power2.inOut | left to right, lands with a punch |
| Hill / zig-zag line | 12 f | none | left to right |
| Divider line | 12 f | power2.out | bottom to top ([36] f1034 to 1045) |
| Dotted path / hop arc | 10 to 15 f | power2.inOut | dots 0.4 % S, gap 0.8 % S |
| Growth curve | 23 to 30 f | none along the exponential | visible speed accelerates |
| Path as a trail behind a fixed hero | 130 f | none | [40] 4.5 % to 49 % W in 4.3 s |

- Stroke weights: hairline 0.25 to 0.3 % S, standard **0.42 % S** ([32] 2 px at 480), accent path 0.42 % S + glow 0.7 % S.
- **Head dot** on curves and paths: white or accent core 0.8 % S, halo 2.5 % S at 35 %.

**A5 Counters** (all `font-variant-numeric: tabular-nums`, German format `10.000 €`) [32 m, 40 m, 44 m]

| ID | Curve | Duration | Use |
|---|---|---|---|
| c1 | expo.out (remaining distance halves every 2 f) | 20 to 24 f | dial reaching a goal |
| c2 | power3.out (+637 per f falling to +404 per f on $10,000) | 50 f | progress bar |
| c3 | power2.inOut, flash at the midpoint | 34 f | huge value ($0 to $1T) |
| c4 | expo.in, about +27 % per frame | 23 f | something piling up (days missed) |
| c5 | integer ticks, 4 f each | n x 4 f | small counts (years +0 to +5) |
| c6 | integer, accelerating 2 to 6 per s then 4 per s, hard digit swap | 150 f | time running (YEAR 6 to 27) |

- The number blur-ins (A1, 3 f) **before** it starts counting. It lands **on the spoken number** (existing rule).
- Two counters in one video never use the same curve.

**A6 Light accents** [44 m, 40 m]
- **Beat flash:** full-frame screen-blend layer, radial gradient accent-tinted (cyan videos `#9FB6D0`, mono and gold videos
  `#A9ABAB`) from 0 % to transparent at 70 %, hotspot off-centre (upper right of the hero). Opacity **0 to 0.35 in 2 f, then
  expo.out to 0 over 18 f** (half-life 5 to 6 f). Measured frame mean 22, 22, 38, 63, 62, 57, 51 ... 28 [44].
- **Impact glow** ("NO." [40]): ellipse 77 % W x 75 % H centred (50, 48), peak `#A9ABAB` (66 % white), **0 f attack**,
  opacity 100 / 70 / 45 / 20 / 5 / 0 % at +0 / 2 / 4 / 6 / 8 / 10 f.
- **Spotlight power-on** [44]: haze `0 to 0.6 to 0` (in 2 f, out 6 f expo.out), cone opacity 0 to 1 in 3 f power4.out, cone
  scaleX 1.8 to 1 in 8 f expo.out. Slow variant before a reveal: cone fades in over 10 f linear, then switches grey-blue to
  saturated accent on the payoff flash.

**A7 RGB-split hit** [40 m]
- Word enters at 40 % opacity, blur 1.0 % S, scale 1.04. Red and cyan copies offset **0.7 % S** left/right, decaying to 0 over
  **5 f**; settled at **7 to 8 f**. The **whole caption layer** gets the same split plus a ±0.3 % S shake [g] on f+1 to f+4.

**A8 Echo trail** [32 e, 44 e]
- N ghost copies of a fast-moving group: **6 to 10** copies decaying x0.7 each ([32]: 8 copies, offset 1 f) or **3 to 5** copies at
  **70 / 45 / 25 / 10 %** ([44]), spaced **1.2 to 2.4 % W** in the motion direction, plus directional blur of about velocity x 1 f.
- In HyperFrames: render the copies as clones sampled at t - k f (seek-safe, no ticker).
- On footage (ffmpeg) [d]: `tmix=frames=6:weights='1 0.7 0.49 0.34 0.24 0.17'` only during the 4 to 7 f of the move, plus
  `dblur=angle=<motion dir>:radius=<1 to 2 % W>`.

**A9 Particles** [32 e, 44 e]
- **Bills / notes:** outline rectangle about 3.2 x 1.6 % S [g], tumbling (rotateX/Y 360° per 20 to 30 f [g]) with motion blur.
  Radial burst of **16 to 20** from a centre (power2.out outward, then drift down 0.2 % S per f, lifetime 40 to 60 f); a third
  of them scaled 1.3 to 1.6 and blurred 4 to 8 px as an out-of-focus foreground layer.
- **Coins:** accent discs 2.6 to 3.4 % S with a darker € glyph. **8 to 12 spawn on a flash**, scatter radially, then float
  0.07 to 0.13 % S per f with a sine bob of ±0.3 % S over 60 to 90 f [g]; half in front of, half behind the hero.
- **Arc emitter:** about 10 dots on a parabola, size 0.9 to 1.9 % S along the arc, opacity fading to the tail, continuous.
- **Burst behind a card:** about 15 discs 1.7 to 3 % S, power2.out over 45 f.
- **God rays:** 24 rays, dark accent at 50 %, rotating 3 to 5° per s, fading outward.
- **Dust field:** 40 to 80 specks 0.2 to 0.4 % S at 10 to 25 %, drifting with the camera at 0.5x (parallax).

**A10 Pills, chips, tags, bubbles** [44 m, 36 e]
- **Data pill:** height 3.0 to 3.4 % S, radius = height / 2, stroke 0.3 % S accent, fill dark at 80 %, caps label tracked 0.2 em.
- **Highlight pill:** filled accent, dark text.
- **Neutral chip** [36]: light lavender-grey fill `#CFC8DD`, dark mono text; pop 4 to 6 f, scale 0.6 to 1, `back.out(1.4)`.
- **Judgement tag** [36]: coral pill, white mono caps, rotation -8°, A2 slam.
- **Speech bubble** [44]: rounded rect radius 0.9 % S, stroke 0.2 % S white, black fill, tail 1.3 % S centred at the bottom,
  bold caps; entrance `scale 1.15 to 1 + blur`, **4 f, power2.out, y does not move**. Stagger follows the words (measured 8 / 12 / 6 f).
- **Squash-in** variant [44]: `from {scaleX:1.35, scaleY:0.8, blur, opacity:0}` 4 f power3.out (under a flash).
- **Text-size floor [d]:** the references set pill and label text at 1.1 to 1.5 % S, too small on a phone. Ours: **at least
  2.2 % S** for any label, 2.6 % S for italic labels.

**A11 Spotlight cone** [44 e]
- Trapezoid from above the frame: top 13 % W, floor 24 % W, vertical gradient `#2A5276` to `#224771` at 60 to 85 % alpha, floor
  pool ellipse `#3A6EA8`, optional tilt ±5°. Colours are the cyan family; other accents use the accent's dark tones.

**A12 Pictogram person** [44 m, 36 e, 40 e]
- Circle head + rounded-shoulder body, height **15 % S** on a stage, 6 % S in a diagram.
- Crowd: `#ECEDEE` with an outer glow 2.5 % S at 40 %. Inactive: 45 % (`#8A8496`-ish). **Hero: accent** core + strong bloom +
  elliptical floor pedestal.
- Pose states (point, type, pack, raise, profile head) swapped with a 4 to 6 f tween; walk = translate + bob ±0.5 % S at 2 steps
  per s [g]; figures passed by the hero dim to 45 %.

**A13 Ticks and checks** [40 e, 44 m]
- Box tick: box fills white, black check appears, **2 to 3 f hard pop**, on the word.
- Check cascade: accent circle checks 3 % S, blur-pop 2 f each, **stagger exactly 2 f**, left to right.

**A14 Negation** [32 m]
- After an X or strike: struck items dim to `#262626` (about 15 %) over 6 f [g]. Camera punch +2.1 % on the X, and a pull-back
  -2.9 % in 3 f about 12 f later to make room for the replacement.

**A15 Three-tier type stack** [32 m]
- Label: Montserrat 600 caps, **2.2 % S**, tracking +0.35 to 0.45 em, `#8A8A88`.
- Feeling word: Playfair Display Italic 400 to 500, **about 10 % S**, white. Enters with **horizontal motion blur in 2 to 4 f**
  (x +3 % W to 0 + directional blur).
- Fact word: Montserrat 900, **9.6 % S cap height**, `#F6F6F6`, tracked slightly. Enters by A1 in 3 f or by A3 pop.
- The stack moves to a **different zone in every graphic** (top-right, bottom-centre, top-centre, above the object, top-left,
  centre, bottom).

**A16 Camera rig (inside every scene)** [32 m, 36 m, 40 m, 44 m]
- One `cam` group per scene; transforms: scale, x, y, rotation.
- **Drift:** scale x(1 + 0.0006 per f) linear, i.e. **+1.5 to 2 % per s**, or a truck of **0.06 to 0.14 % W per f** (2 to 4 %
  W/s); `ease:none`; reset at each transition.
- **Punch:** `+1.8 to 3.8 %` in **1 f**, then decay over **3 to 12 f, expo.out**, no overshoot. Pivot = centre of the graphic band
  ([36]: 45 % x, 46 % y). **Text layers are not scaled.**
  `tl.set(cam,{scale:"+=0.035"},t).to(cam,{scale:"-=0.035",duration:0.37,ease:"expo.out"},t+1/30)`
- **Pull-back:** -2.9 % in 3 f to make room, then the drift resumes.
- **Zoom moves:** interpolate scale in log space, `Math.exp(lerp(Math.log(a), Math.log(b), ease(t)))`.
- **Follow-cam:** hero locked at (41 to 46 % W, 49 % H), the world moves and may counter-roll slowly.

**A17 Stage grounds**
- **K1 black** [32, 40]: `#000000` flat, no grain, no vignette.
- **K2 violet vignette** [36]: centre `#191522` to edges `#07040A`, brightest band `#322940` at y 35 to 60 % behind the graphic.
- **K3 blueprint stage** [44]: `#030303`, radial lift to `#0B0E11` to `#171C21` at the centre, dot grid every 3.1 % W in
  `#1C1F22` (dots 0.2 % S), dashed floor line `#5A5F66` at **y 82 to 83 %** (dash 1.2 % W, gap 0.7 % W), labels 1.4 % S
  under objects at +2.6 % S below the floor.

**Portrait layout for every full-screen scene [36 m, d]:** keyword or caption zone at y 15 to 28 %, graphic band **y 30 to 65 %**,
nothing important below y 80 % (platform UI). Landscape: the reference layouts below apply directly.

**Scene card fields:** Source, Use (F = full-screen insert, O = transparent overlay over the speaker), Trigger (what is said;
the existing finders in `worker/lib/hfinsert.mjs` are named where they fit), Length, Layout, Build (frame offsets from the
scene start), Camera, Depth, SFX [d], Closest existing scene and what it lacks.

---

### 2.1 Numbers and progress

#### S01 Goal dial (radial counter + sunburst) [32 G1]
- **Use:** F. **Trigger:** a round goal or milestone ("die ersten 10.000 €", "100 Kunden", "nach einem Jahr"); `findAmount`.
  Best as the cold open (graphic by 1.2 to 3.0 s). **Length:** 1.8 to 2.4 s.
- **Layout:** ring centred (50, 50) landscape, (50, 45) portrait; final radius **20.8 % S**; 60 tick marks outside the ring
  (every fifth long) [d]; label "DIE ERSTEN" above, number inside (Montserrat 900, 9.6 % S), label below (A15 tiers).
- **Build:**
  - f0: sunburst of about 40 rays filling the frame; rays shorten and fade by f16.
  - f0 to 22: counter c1 (expo.out), progress arc with a dot at its tip runs clockwise in sync.
  - f45 to 50: four small circles snap onto the ring at 45 / 135 / 225 / 315° (A3 badge pop, 4 f).
  - Ticks shimmer (opacity 0.7 to 1.0, random per tick, 6 Hz) [e]. Dust field (A9) on the black.
- **Camera:** **pull-out scale 1.62 to 1.00 over 28 f, power2.inOut** (log space) [m], then drift +1.5 %/s [d] (the reference
  holds static here; our rule 8 forbids it).
- **Depth:** dust (back) / rays / ring + ticks / number (front).
- **Exit:** T05 match-move: the number flies to the next scene's number slot (12 f, power2.inOut) when the next scene has one.
- **SFX:** riser into the landing, tick per 2 f of counting at -20 dB, hit on landing.
- **Closest:** `gauge.html` (60 ticks, arc fill with a riding dot; **not wired** into the worker) and `stat.html` (count + flash +
  ring burst; **not wired**). Lacks: 1.62 pull-out, sunburst, snapping circles, 3-tier labels, the flat mono line look (gauge is
  a tilted 3D camera), the match-move exit.

#### S02 Progress bar with synced counter [32 G5]
- **Use:** F (or O in the lower half over a blurred, darkened speaker as in `uicard`). **Trigger:** progress toward an amount
  ("von 0 auf 10.000", "bis zum ersten Kunden"); `findAmount`, `findSpans`. **Length:** 2.0 to 2.5 s.
- **Layout:** pill bar x 13.7 to 87.5 % W, y 52 %, hatched fill (diagonal 45°, 0.42 % S lines); 5 tick dots under it with labels
  (`0 €`, `2.500 €` ... `10.000 €`); stack above at y 37 %: "DEIN" label / "erstes" italic / amount heavy (10 % S).
- **Build:** f0 to 4 bar outline draws; f4 to 54 counter c2 + fill in sync; each tick dot ring-highlights (scale 1 to 1.4 to 1,
  6 f) as the fill passes it; at full: a flag pops at the bar end (A3) with a small sunburst (12 rays, 10 f) and 6 tumbling
  bills (A9).
- **Camera:** push +1.5 %/s; **punch +2.4 % (1 f attack, 3 f decay) about 6 f before full** [m f279].
- **Depth:** bills in front (blurred), bar mid, hatch and dots behind.
- **SFX:** soft fill whoosh under the count, click per tick dot, pop on the flag.
- **Closest:** `jslider.html` (track + fill) and `number.html` (count landing). Lacks: counter-synced fill, tick-dot highlights,
  flag payoff, hatch, the black line look.

#### S03 Bar chart with hop arcs [32 G10]
- **Use:** F. **Trigger:** growth over periods ("jedes Jahr mehr", "Woche für Woche"); `findWeek`. **Length:** 2.0 s.
- **Layout:** baseline y 83 %, 6 bars between x 20 and 90 %, tallest bar top at about y 24.5 %; labels "JAHR 1 ... JAHR 6" under
  the baseline; "RENDITE AUF" label top-left, "Rendite" italic beside it.
- **Build:** per bar: a **hop arc** draws from the previous bar's top to the new slot (A4, 6 f), then the bar grows from the
  baseline in **4 f power3.out**, then an off-white `#E7E7E8` "gain" cap is added on top (3 f). **Stagger 10, 10, 8, 9 f**
  (slight acceleration). The italic word blurs in (2 to 3 f) on its word.
- **Camera:** push +1.8 %/s + lateral pan -0.3 % W per s [m].
- **In / out:** T05 (the previous grid collapses into the baseline); out by T05 (bars smear left into the next curve's origin dot).
- **SFX:** rising pitch blips per bar.
- **Closest:** `woche.html` (week bars, worm's-eye 3D camera, count lands on the highest bar). Lacks: hop arcs, gain caps,
  accelerating stagger, baseline handover, flat line look.

#### S04 Growth curve vs straight line [32 G11, 36 S10]
- **Use:** F. **Trigger:** compounding, "exponentiell", "mit der Zeit", a comparison of a straight vs a curved path;
  `findContrast`. **Length:** 1.4 to 2.0 s.
- **Layout:** axes origin (13 %, 84 %); a **dashed straight line** ("NUR SPAREN") already present; the curve ends in a ring
  marker at (86 %, 17 %). Type: "Zinseszins" italic + "WACHSTUM" heavy.
- **Build:** curve draws on **23 f** along the exponential behind a glowing head dot (A4); bills shed from the head and tumble up-left
  (A9, one per 3 f); italic word slides in with horizontal motion blur 4 f; heavy word blur-in 2 f; ring marker pops at the end.
- **Variant "+1" [36]:** dotted curve on a dark card (30 f), "+1" in white mono with a **1-frame bloom** of the whole card that
  settles in 6 f, plus a punch.
- **Camera:** follow the head dot up-right (pan 4 % W over the draw) [d] + drift.
- **Closest:** `jgraph.html` (white line behind a glowing ball, camera follows; Joseph look). Lacks: dashed comparison line,
  exponential timing, shedding particles, ring marker, mono palette, 3-tier type. `umsatz.html` has a sparkline but is a phone UI.

#### S05 Share wedge (24-hour pie) [40 H2]
- **Use:** F or O (right third beside the speaker in landscape). **Trigger:** "eine Stunde am Tag", "10 % deiner Zeit", a part
  of a whole. **Length:** 2.5 to 5 s.
- **Layout:** centre (82 %, 57 %) as an overlay, (50, 48) as an insert; radius **13 % S** (overlay) / 22 % S (insert); 24 wedges
  fill `#191B1B` with separators 1 px darker; "24 STUNDEN" tracked caps under it at y 76 %.
- **Build:** f0 to 12 fade + scale 0.96 to 1; on the keyword: **one wedge fills accent over 6 f** (radial wipe from the centre)
  and the italic label "eine gehört dir" fades in with it; exit 8 f fade, accent wedge last.
- **Camera:** drift; punch +2.5 % on the wedge fill [d].
- **Closest:** none.

#### S06 Comparison bars and drain meter [44 S14, S15]
- **Use:** O (lower half over blurred speaker) or F. **Trigger:** "mehr als ihr Gehalt", "doppelt so viel", "es wird still";
  `findContrast`, `findAmounts` with two amounts. **Length:** 1.8 to 2.5 s.
- **Bars:** two outlined rounded bars 11.4 % W x 1.3 % S (overlay: 28 % W) with labels above; accent fill grows left to right
  **12 to 15 f power2.out**; the hero bar reaches 100 %, the other stops at its ratio (25 % in the reference); bars blur-in (A1)
  first, stagger 8 f.
- **Meter:** 10 square segments (1.7 % S, gap 0.4 % S), "LAUTSTÄRKE" label; segments drain right to left, **4 f per segment**,
  white to dark grey; then a white "STILLE" pill blur-ins.
- **Closest:** `uicard.html` stat mode (lower-half UI). Lacks: bar pair and meter.

### 2.2 Type

#### S07 Type card: label / pop word / struck italic [32 G12]
- **Use:** F. **Trigger:** a "nicht X, sondern Y" or "es geht nicht um X" sentence; `findNegation`. **Length:** 2.0 s.
- **Layout:** centred. Label "DAS ZIEL IST NICHT" `#8A8A88` at y 29 %; hero words (Montserrat 900, cap height **9.6 % S**, width
  up to 35 % W landscape / 80 % W portrait, `#F6F6F6`); italic word under it.
- **Build:** f2 to 4 label fade; f5 to 14 hero words **A3 pop** (0.14 to 1.14 at f+5 to 1.00 at f+10, bottom-centre origin,
  blur 8 px to 0 over 5 f); f26 to 28 italic word in with horizontal motion blur (3 f); f35 to 42 **strike-through draws left
  to right (7 f)**, landing with a **punch +2.9 % held 4 f** then 6 f decay.
- **Anticipation before exit:** f54 to 60: the type drifts down 1.7 % S and scales up 2 % [m], then exit by T06 (radial zoom
  through into the next scene's centre object).
- **SFX:** pop on the hero word, pen-scratch on the strike, low hit on the strike landing.
- **Closest:** `stack.html` (label / body / key lines rising out of a mask) and `produkt.html` (strike through PRODUKT in a
  corridor). Lacks: the back.out(2.6) pop curve, italic motion-blur entry, strike + held punch, anticipation dip, zoom-through exit.

### 2.3 Systems and diagrams

#### S08 Flow with negation / icon equation [32 G7, 40 D]
- **Use:** F. **Trigger:** "statt für Geld zu arbeiten", "das kostet dich, das bringt dir", any A vs B with a verdict;
  `findContrast`, `findNegation`. **Length:** 3.0 to 4.6 s (the longest scene type; about 12 beats).
- **Layout:** centre target icon (wallet / you) with label at y 85 %; left group (bad items + label) at x 15 to 35 %; right slot
  (good item) at x 70 %; 1 px connector lines; bills flow along the connectors.
- **Build (beats ≈ 8 to 12 f apart, word-synced):**
  1. target icon + label (A1); 2. left items one by one (A3, 8 f stagger) + label; 3. connectors draw (A4, 6 f);
  4. bills flow left to target (A9, one per 4 f); 5. **X strike (A14, 5 f)** + punch +2.1 %; 6. left group dims to `#262626`;
  7. **pull-back -2.9 % in 3 f**; 8. right item pops (A3) + italic label; 9. connector draws; 10. bills now flow **into** the
  target and stack.
- **Two-stage variant [40 D]:** the right group fades in **only to 25 %** together with the left one, and **lifts to 100 % in
  accent on its keyword** (6 f); a red tracked label ("NIE GELERNT") appears once.
- **Camera:** push 1.2 to 2.1 %/s + the punch and pull-back above.
- **Closest:** `nodes.html` (hairline circle nodes, connector with a riding dot, value pill, pans as it grows) and `serifpair.html`
  (not X but Y on two cards). Lacks: negation (X + dim), pull-back reveal, particle flow and its reversal, the two-stage reveal.

#### S09 Spotlight row with reflow [32 G8]
- **Use:** F or O (lower third). **Trigger:** an enumeration ("Aktien, Immobilien, ein Business"); `findSteps`. **Length:**
  1.8 to 2.6 s.
- **Build:** each new item enters **inside a thin grey ring** (0.2 % S, `#555`), icon scale 0.8 to 1 + blur + grey to white
  (5 f); the ring fades out 12 f later; **existing items slide sideways to re-centre** (1 item at 50 %, 2 at 37 / 63 %, 3 at 25 / 50 /
  75 %), 8 f power2.inOut. Small inner details move (chart candles grow, arrow draws). Bills drift down in the back.
- **Camera:** drift; **punch +1.8 % when the last item lands** [m].
- **Closest:** `jpills.html` (pill row, active pill scales) and `iconword.html` (one self-drawing icon + word). Lacks: spotlight
  ring, reflow, per-item inner motion.

#### S10 Grid: build and multiply [32 G9, 40 C]
- **Use:** F. **Trigger (build):** "das Einkommen kauft mehr ..." (items accumulate). **Trigger (multiply):** "alle", "jeder",
  "Millionen Menschen machen das" (you are one of many). **Length:** 1.9 s (build) / 2.5 to 3.5 s (multiply).
- **Build mode:** 2x2 grid at x 35 / 65 %, y 27 / 72 %; first item lands with a vertical smear (A8), the rest at 15 f steps;
  bills rise from each item; punch +1.9 % on the second landing.
- **Multiply mode:** the hero object is one cell of a grid of about 40 identical cells already in the world (pitch 2.35 x the
  object radius); **zoom-out 3.48x over 24 f power3.inOut** (log space); neighbours fade in from f+10 (10 f) at `#2E2E2E` to
  `#393939`, each with its own small dot at a random phase (perpetual); the hero stays white; hold 45 f; **zoom back in 22 f
  power2.inOut**, neighbours fade out by f+15.
- **Closest:** none.

#### S11 Meshed gears [32 G6]
- **Use:** F. **Trigger:** "dein Geld arbeitet mit", "System", "Automatisierung", two things working together. **Length:** 2.3 s.
- **Layout:** big gear (person icon) at (37.7, 51.7), radius **16.5 % S**; mid gear (€ icon) at (52, 51) with radius = big / 1.45;
  small gear at (59, 38); title top (y 8 to 14 %), "DU + DEIN GELD" tracked at y 86 %.
- **Build:** big gear f0; mid gear scales out of a point with blur, f6 to 10; small gear pops f14 to 18 (6 f stagger).
- **Rotation:** big **3.43° per f**, mid **-4.97° per f** (ratio 1.45 = radius ratio, teeth mesh) [m]; spin-up 3.0 to 3.5° per f
  over the first 7 f (ease-in). Bills drift past at the right edge, blurred.
- **Camera:** push 1.2 %/s.
- **Closest:** none.

#### S12 Orbit with badges [32 G13]
- **Use:** F. **Trigger:** "Assets besitzen", "mehrere Einkommensquellen", a centre with satellites. **Length:** 2.7 s.
- **Layout:** centre (50, 45); orbit radius **28 % S**; centre coin = € inside a double ring; badges = black-filled circles
  10.4 % S with a grey rim that **masks the orbit line**; label + italic at y 88.6 %.
- **Build:** ring draws clockwise from 12 o'clock (6 f); badges pop (A3) at f8, f14, f20; italic word blur-in on its word.
- **Rotation:** **1.0° per f linear**, entering with a spin-in that decelerates from 3 to 1° per f over 10 f [m].
- **Burst:** at about f46, 16 to 20 bills explode radially from the coin (A9), tumble and fall off-frame, some out of focus.
- **Exit:** dim to 40 % luminance over 8 f linear, then the next transition.
- **Closest:** none (Joseph's luxury-logo orbit in `jpaper.html` is a different, paper look).

#### S13 The loop (rail, ring, break-off path) [40 A to I]
- **Use:** F, best as a **recurring world** across 2 to 3 inserts in one video (section 3, W mode). **Trigger:** a routine or
  "Hamsterrad" story, a list of life milestones, "alle machen dasselbe", "es gibt einen anderen Weg". **Length:** 3 to 6 s per insert.
- **Rail mode:** a circle of radius **2.4 x H** whose top 56° are visible (apex at 41 % W, 61 % H) reads as a horizon. A
  pictogram (A12, 6 % S) stands on the apex and **does not move**; the world rotates under him in **steps of 6 to 8°, 32 to 73 f
  each, sine.inOut, holds of 2 to 7 f**; step length follows the speech (fast lists = 32 f). Milestone boxes 1.7 % S (radius 0.4 %
  S) sit on the line with labels **rotated to the tangent**; future boxes fade with distance to 25 %; each box **ticks** (A13) as
  it reaches his feet, on its word. Stagnation = drift at 0.068 then 0.055° per f.
- **Ring reveal:** on an impact word, **zoom-out 5.16x in 20 f, power4.inOut in log space**, with **39° roll**; the horizon becomes
  a closed ring (radius 45.7 % S, centred).
- **Orbit mode:** the man rides the ring, **0.9 to 3.3 to 2.8° per f** (power2.in then gentle slow-down); "JAHR n" counter c6 under it.
- **Break-off:** a dotted tangent (`#414141`, dots 0.2 % S, gap 0.8 % S) is planted early; later the line next to him **breaks
  open** (gap 3 % S each side, 6 f), he **turns accent in 4 f** with a halo 6.25 % S at 20 %, and an accent path (A4 trail) grows
  out of him while a follow-cam keeps him locked and the white ring falls away down-left (to 20 %); italic accent labels pop on
  the path on their words. Final pull-back about 0.6x in 30 f shows the path leaving the loop.
- **Closest:** `ablauf.html` (dot runs a path, cards stand up, camera follows and cranes back). Lacks: fixed-hero/moving-world
  rotation, stepped sine rhythm, ticks, the ring reveal zoom with roll, orbit counter, break-off.

### 2.4 Story stage (pictograms)

#### S14 Spotlight stage: crowd vs hero [44 S1 to S19]
- **Use:** F. **Trigger:** stories about "die anderen" vs "er/ich/du", school, colleagues, family, "alle dachten ..."
  (a new finder: crowd words `alle|jeder|die anderen|Kollegen|Familie|Lehrer` [d]). **Length:** 2.0 to 4.0 s.
- **Ground:** K3 blueprint stage (floor y 82 %). Content lives in **y 55 to 85 %** (landscape); top 20 % for the type.
- **Cast:** 3 to 7 crowd pictograms (A12) in white; one **accent hero** with bloom and pedestal; props as outline icons (desk,
  door, laptop, car, key) standing on the floor; labels under objects.
- **Build:** spotlight power-on on the hero (A6, 8 f); crowd blur-ins left to right **2 to 3 f apart**; bubbles / "?" / "HA" glyphs
  pop above heads word-synced (A10, 3 to 12 f apart); a stamp slams (A2) on the verdict word; counters as data pills (A10 + A5).
- **Mode "hero alone":** hero in a spotlight + big counter (c3, 34 f) + **flash at the counter midpoint** + 8 to 12 coins spawning
  at the flash (A9) + stamp.
- **Mode "door":** door at the centre between 2 + 2 figures; cone fades in over 10 f; door panel `scaleX` 1 to 0.3 toward the hinge
  + skew over 6 f; **flash mid-swing**; cone turns from grey-blue to saturated accent.
- **Mode "walk past":** hero walks left to right past a row of 6 to 7 figures (cx +32 % W over 5.6 s), each figure dims as he passes.
- **Camera:** **never still**: truck 0.06 to 0.14 % W per f, direction alternating per scene, plus zoom-out 1 to 4 %/s (S1: 0.921
  over 1.9 s); a slight Dutch drift of 0.2 to 0.4° allowed [m].
- **SFX:** spotlight "clunk", pop per bubble, stamp thud, coin shimmer on the flash.
- **Closest:** none. This is the largest new build and the biggest look change.

#### S15 Split stage with a divider [44 S6, 36 S8]
- **Use:** F. **Trigger:** "während sie ..., macht er ...", "die Methode kopieren, nie die Arbeit"; `findContrast`.
  **Length:** 3.0 to 4.0 s.
- **Layout:** a dashed (or glowing 2 px) vertical divider at x 50 %; left side dim crowd + counter ("IM UNTERRICHT 0 bis 8 STD"),
  right side hero in a spotlight + counter; or left card ✓ / right card ✗.
- **Build:** left half builds first; **divider grows bottom to top, 12 f power2.out**; right half spotlight power-on on its word;
  ✓ and ✗ pop (A13) 15 f apart; a stamp slams on the verdict; optional card tilt -8° over 20 f sine.inOut toward a figure.
- **Camera:** truck toward the active half (0.7 px per f equivalent, 0.08 % W per f) + zoom-out 0.935 over the scene.
- **Closest:** `splitword.html` (speaker window + editorial column, zoom 112 to 100 % with -2° tilt). Lacks: symmetric comparison,
  divider grow, side-by-side counters, verdict marks.

#### S16 Uphill chart with a pusher [32 G2]
- **Use:** F. **Trigger:** "das Schwerste", "am Anfang ist es hart", a struggle before a payoff. **Length:** 1.8 s.
- **Layout:** zig-zag line from (0, 95) to a peak at (85, 22) and down to the right edge (portrait: (0, 70) to (80, 38)); a
  pictogram pushes a € coin up the slope; italic "das schwerste" at (77, 55) 10 % S, heavy word under it.
- **Build:** line draws **12 f linear**; figure fades grey 40 % to white f4 to 10; italic blur-in from the right f2 to 8; heavy word
  blur-in with horizontal smear f13 to 15; push loop (lean, step, coin +0.5 % of path) every 20 f [g].
- **Entrance:** T05 match-move when the previous scene ends on the number.
- **Closest:** none.

#### S17 Effort loop into a container [32 G4]
- **Use:** F. **Trigger:** "Euro für Euro", "jeden Tag", "arbeiten und sparen", repetition building up. **Length:** 2.4 s.
- **Layout:** ground y 88 %; worker + object left (12 to 30 % W), "ARBEIT" under it; jar right (60 to 80 % W), "SPAREN" under it;
  tracked title top-centre (y 6 %).
- **Build:** hammer loop with a 6 to 8 copy smear (A8); impact = 6 to 8 short radial spark strokes + crack; **impact interval 16,
  14, 12 f** (accelerating); a bill pops off each strike and arcs into the jar, tumbling; jar fill visibly grows.
- **Camera:** continuous push **+1.6 %/s linear** [m].
- **Closest:** none.

#### S18 Document: inspect and write-on [32 G3, 40 E]
- **Use:** F. **Trigger:** "warum?", "Regeln", "Vertrag", "wer hat das geschrieben", "schau genau hin". **Length:** 1.6 to 4.8 s.
- **Inspect mode:** document outline centred (50, 45), 25 % W; text lines inside blurred on purpose; a magnifier with horizontal
  scan-line stripes moves top-left to centre to bottom-left (sine.inOut, 30 f per leg); 5 to 6 grey "?" marks drifting; italic
  "warum?" at (50, 88).
- **Write-on mode:** card fades 15 % to 100 % over 8 f (two brightness steps); "REGELN" tracked at the top; 5 to 6 lines **draw
  on left to right, 2 f stagger**, two lines overhang the right edge (hand-made feel); an accent italic "?" pops (scale 0.8 to 1,
  3 f) **on the word "wer"**.
- **Camera:** push 1 %/s; one reframe jump of +3.8 % S y when the magnifier relocates [m].
- **Closest:** none (`search.html` is a typing card).

### 2.5 UI cards

#### S19 Profile cards to "DEINS" assembly [36 S6, S7]
- **Use:** F. **Trigger:** "finde drei, die schon gewinnen", "was haben alle gemeinsam", then "ändere eine Sache".
  **Length:** 3.5 to 6 s (two beats).
- **Layout:** 3 cards (dark fill at 85 %, 1.5 px lavender-type accent stroke + glow, avatar glyph, 4 pill rows in mono caps);
  later a bigger "DEINS" card on the right with 3 pills (PREIS / ZIELGRUPPE / FORMAT).
- **Build:** cards blur-in (A1 card variant) **4 f stagger**; shared rows glow and **dashed connectors** link the 3 cards
  (10 f); then an **in-graphic zoom-out to 0.55x over 16 f power2.inOut** while the shared rows **fly** into the DEINS card;
  punch on "ändern"; each pill lights on its word; the changed row is circled by a red dashed ellipse (A4); grade stamp (A2 + ring).
- **Closest:** none.

#### S20 Board: rules, checklist, flip [36 S3, S9]
- **Use:** F. **Trigger:** rules being listed ("sei original, mach es allein"), a how-to checklist, "dann drehen sich die Regeln um".
  **Length:** 2.5 to 6 s.
- **Rules mode:** chalkboard (`#2C3A35`-ish, accent frame) writes one line per spoken rule (line draw 10 f + text blur-in).
- **Flip mode:** board **collapses scaleY 1 to 0.02 over 8 f power2.in**, then the new object (button "KOPIER, WAS FUNKTIONIERT")
  **expands 0.02 to 1 in 4 f power3.out** with a glow bloom; punch on the "flip" word.
- **Checklist mode:** a white sheet slams onto the board (scale 1.15 to 1, 6 f); sticky notes #1 #2 #3 pop around it 3 f apart;
  boxes tick (A13) on each spoken item; at the end the old verdict gets a red strike (A4, 6 f).
- **Closest:** `uicard.html` list mode (lower-half list). Lacks: board, morph, sheet slam, ticks on words.

#### S21 Achievement card [44 S18]
- **Use:** F (payoff near the end). **Trigger:** the result or transformation ("heute verdient er ...", "geschafft").
  **Length:** 2.0 s.
- **Layout:** centred card (navy fill `#0E1A2B` for cyan, the accent's darkest tone otherwise; 1.5 px accent stroke), round avatar,
  title white bold, accent caps sub-label, small "LEGENDÄR" capsule top-right; 24 god rays behind (A9).
- **Build:** card **4 f back.out(1.4) with blur** (blob, 0.9, 1.03 + glow, 1.0); **flash at f12** + burst of about 15 discs;
  rays rotate 3 to 5° per s; bottom pill "DAS GELD SPRICHT" blur-ins about f40.
- **Closest:** none (`stat.html` has a flash + ring burst on a number).

### 2.6 End

#### S22 CTA end [36 S11, 40 J, 44 S19]
- **Use:** F. **Trigger:** the CTA sentence (existing `findCall`). **Length:** 2.0 to 4.5 s.
- **Inversion card [36]:** after **4 f fade to black + 6 f pure black + hard cut**, a full-bright light gradient of the accent
  (lavender reference `#D5BCFB` to `#C6A6F6` to `#AC85EB`, top to bottom); headline left-aligned at x 8.75 %, y 28 to 46 %, 3 lines,
  cap height 7.7 % S, near-black `#0C090F`, Inter ExtraBold -2 % tracking; a giant tonal watermark word (1.05:1) cropped at the right;
  black CTA pill fades in over 4 f at +8 f; handle in mono at 45 %. **No motion apart from the pill** [m].
- **Follow flip [44]:** white "+ FOLGEN" pill blur-scales in (2 f); at +8 f a press (flash + 1.0 to 0.92 to 1.0 pulse) and a
  2-frame swap to an accent "FOLGST DU ✓"; the hero turns his head; then a **linear fade to black over 17 f**.
- **Path reveal [40]:** pull-back 0.6x over 30 f, accent outline pill at (50, 92) fades in over 6 f, the hold keeps drifting
  (+0.03 % per f).
- **Closest:** the worker's CTA end card from "kommentier X" and `kommentar.html` (typed comment). Lacks: inversion, button flip.

### 2.7 Overlays on the speaker (transparent, rendered with alpha)

| ID | What | Parameters | Trigger | Closest existing |
|---|---|---|---|---|
| O1 | **Stamp slam** beside the face (ABGELEHNT, x2, 0, A+) | A2 + optional dashed ring; outline rectangle 0.4 % S white (or accent), bold caps 5 % S, rotation -5°; placed in the free third, never over the mouth | a verdict word, a grade, a multiplier | none |
| O2 | **Chip counter** (JAHR 1 to 12, TAGE: 174, 10.000 €) | A10 neutral chip or data pill + A5 (c4 / c5 / c6); blur-in 3 f, then counts; exits 4 f | durations and counts said in passing; `findSpans`, `findAmounts` | `refPill` count pill in `refedit.mjs` (counts only €, no year/day chip) |
| O3 | **Tag / bubble cluster** | A10 bubbles word-synced (8 / 12 / 6 f gaps), max 4, in the free side | quoted speech, lists of complaints ("9 to 5, Chef, Überstunden, Miete") | none |
| O4 | **Persistent step tracker** | 3 to 8 capsules (2.4 % S x 0.8 % S, gap 0.6 % S) at y 10 % under the caption; inactive `#2A3440`, past + active accent; **survives across inserts**; at each step it slides about 20 % W in 6 f with an echo (A8) | "in der ersten Stunde ... in der vierten ... in der achten", step lists; `findSteps` | `jcircles.html` (numbered circles, active index) lacks persistence and the slide |
| O5 | **Impact light** | A6 beat flash (≤ 1 per 7.5 s) or impact glow (once per video) | reveal words, the counter midpoint, "NEIN." | the worker's full-frame white flash in `justcutfx.mjs` (hard white, not a tinted exponential bloom) |
| O6 | **Money burst** | A9 coins or bills, 8 to 20, from a point near (not on) the face | an amount landing, "Gewinn", "verdient" | `umsatz.html` coins (inside the phone scene only) |

---

## 3. Transitions catalogue

Rule for all: **exit ease-in, enter ease-out, swap at peak velocity** [44]; the caption swaps *inside* the transition
(old out 4 f, blank 3 to 4 f, new in 2 f [36], or a 2 to 3 f blur overlap [40, 44]).

| ID | Name | Source | Frames | Parameters | Where it fits |
|---|---|---|---|---|---|
| T01 | Echo whip, horizontal | [32] T3, T6, T7 | 5 | displacement up to 56 % W in 5 f (11 % W per f average); 6 to 10 ghosts decaying x0.7 (A8); directional blur | insert ↔ insert, speaker → insert |
| T02 | Echo whip, vertical up / down | [32] T4, T8, T11 | 4 to 5 | about 28 % H in 4 f; vertical line streaks; down variant may add 2 near-black frames | insert ↔ insert |
| T03 | Diagonal echo push | [32] T2 | 6 to 7 | old exits up-left, new arrives from bottom-right with scale 1.10 and dy +9.6 % H | speaker → insert |
| T04 | Scale shudder + vertical echo | [32] T5 | 7 | old shakes ±1.7 % H for 2 cycles and collapses (scale to 0.9) [e], new object spins in at the centre | into rotating scenes (S11, S12) |
| T05 | Match-move handover | [32] T1, T9, T10 | 12 (object travel) or 4 to 5 (collapse) | a number / line / dot of scene A becomes the anchor of scene B; travel power2.inOut with motion blur; collapse = whip into the anchor | insert → insert with a shared shape |
| T06 | Radial zoom-blur through | [32] T12 | 5 | scale 1 to 3 + radial blur on the old content; the next scene's centre object is born at the centre | out of type cards (S07) |
| T07 | Zoom-echo push | [44] A | 10 to 12 | scale 1.0 to 1.12, **power2.in** over 8 f; 3 to 5 ghosts at 70 / 45 / 25 / 10 %, 1.2 to 2.4 % W apart; last 3 to 4 f cross-blur out 0 to 10 px, new in from 10 px to 0; heavy variant: scale 1.10 in 15 f + beat flash on the swap | speaker → insert (default), insert → insert |
| T08 | Whip-slide with echo | [44] B | 8 to 10 | exit **power3.in**, velocity 0.5 to 2.2 to 4.7 % W per f; 2 to 3 ghosts; the new content is already arriving blurred and **settles power3.out** while its elements stagger in 2 to 3 f apart | insert → speaker (footage settles), insert ↔ insert |
| T09 | Soft defocus dissolve | [44] C | 5 to 6 | cross-blur 0 to 1.2 % S with opacity, no movement | quiet beats only (before a reveal, "es wird still") |
| T10 | World travel | [36] T1 to T8 | 19 to 29 | pan 1 to 3 frame widths, **power3.inOut** (velocity profile 2, 5, 11, 17, 19, 33, 44, 56, 90, 89, 74, 58, 47, 36, 27, 21, 10, 5, 2 px per f on 480 W), peak 17 to 32 % W per f, optional zoom 0.73 to 0.90 at the middle, motion blur; forward = content slides left; **callbacks travel backward** | between inserts of the same world (W mode) |
| T11 | Camera reveal zoom | [40] X2, C1, C3, G1, I | 20 to 30 | log-space scale; **power4.inOut** for a shock reveal (5.16x out, 20 f, optional 39° roll), **power3.inOut** for multiply (3.48x, 24 f), **power2.inOut** for return and push-in (22 to 29 f), pull-back 0.6x 30 f; starts on the impact word, lands before the next key word | inside W mode; S10, S13 |
| T12 | In-frame morph | [36] board | 12 | collapse scaleY 1 to 0.02 in 8 f power2.in, expand 0.02 to 1 in 4 f power3.out + glow bloom | S20, "the rules flip" |
| T13 | Stage dim + overlay crossfade | [40] D, E | 4 to 6 | stage to 25 % over 4 to 6 f; panels crossfade with a 4 f overlap | changing panels on a held world |
| T14 | Fade gap + hard cut | [36] T9, [32] T13, [44] end | 10 to 17 | 4 f fade + 6 f black + hard cut to the inverted end card; or dim to 40 % over 8 f linear then cut; or linear fade to black 17 f | only into the end card / video end |

**W mode (one world per video) [36, 40] [d]:** a video may declare one world (S13 loop, S14 stage, a S19 card strip). All
inserts of that world are camera positions in one large SVG; consecutive inserts connect by T10 or T11, a callback travels
**back** to an earlier station and shows it **changed** (board became a button, the 0 is crossed out). Between those inserts the
speaker plays as usual; the world keeps its state.

**On the footage (ffmpeg) [d]:** speaker → insert: the footage gets the exit half (T01 to T03 or T07: move + `tmix` echo + `dblur`
over the last 3 to 5 f), the insert brings the enter half. Insert → speaker (T08): the footage starts offset 6 % W in the move
direction at scale 1.06 with directional blur and settles in 8 f power3.out.

**SFX map [d]** (no reference audio was analysed; levels from the Joseph spec §8, voice at -14 LUFS):
T01 to T03, T07, T08: short whoosh, peak on the swap frame, -12 dB. T10, T11: long whoosh, -10 dB. T04, T06: whoosh + low hit.
T12: click + small riser. T09: no sound or a soft air swell at -20 dB. T14: none (silence before the end card).

---

## 4. Camera on the speaker (rules and numbers)

The references have no speaker; these rules carry their **virtual camera grammar** onto the footage. Today
`worker/lib/speakercam.mjs` uses breath pushes to 1.14 to 1.20 and snaps to 1.22 to 1.32, and `REF_RULES.punchEvery = 0.9 s`.
The references move **5 to 10 times less per move, but continuously**. Add this as a new camera profile **"drift"** in the
rotation; do not replace the existing profiles.

1. **Drift on every shot.** Each A-roll shot (between cuts) carries one linear move: push-in **+1.5 to 2 %/s** [32], pull-out
   **-1 to -2 %/s** [44], or truck **2 to 4 % W/s** left or right [44] (needs base scale ≥ 1.06 for crop room). `ease:none`.
   **Never the same move or direction as the previous shot.** Cap the accumulated drift at +8 % before a cut resets it.
2. **Accent punch.** On an accent word (the same word the caption accents), a stamp landing, a strike or a counter landing:
   **+2.5 to 3.5 % in 1 f, decay 10 to 12 f expo.out** [36 m], or the short form **+2 to 2.9 %, 1 f attack, 3 to 4 f decay** [32 m].
   Pivot at the eye line. **Captions and overlays are not scaled** (graphic-layer-only punch, [36] measured scale 1.0000 on the
   caption band). Spacing **≥ 60 f**; **6 to 10 per minute**.
3. **Pull-back for room.** When an overlay (O1 to O6) enters beside the face: **-2.9 % in 3 f**, then the drift resumes [32].
4. **Emphasis close-up.** 1.8 to 2.0x on the face for the one key sentence (Joseph), **max once per 30 s**, entered under a 3 f
   blur, interpolated in log space.
5. **Settle after an insert.** T08 enter half: offset 6 % W in the whip direction, scale 1.06, directional blur, settle in 8 f
   power3.out.
6. **No roll** on the footage; an optional Dutch drift ≤ 0.4° during a truck [44].
7. **Beat flash on the speaker** (A6): at most 1 per 7.5 s, only on reveal beats, hotspot beside the face (not on it).
8. **Never static.** No range of more than 45 f with zero camera velocity; the discrete-event rule `cameraGap` (3.0 s) stays
   (drift turns, punches, pull-backs and inserts count as events).
9. **Zooms in log space** everywhere (`exp(lerp(ln a, ln b, e))`), so 1.00 to 1.08 feels as even as 1.08 to 1.16.
10. **Sub-pixel smoothness [d, verify]:** a drift of 0.06 % per frame is under one pixel per frame. Do the transform on a 2x
    supersampled frame (`scale` with `eval=frame` to 2W, crop at 2x, scale back down) or in the Chrome layer where transforms
    are sub-pixel; check a 3 s slow drift for stair-stepping before shipping.

---

## 5. Captions

Four modes from the references, added to the caption system rotation (`CAP_SYSTEMS` / `CAPTION_LOOKS` in
`worker/lib/caption-fx.mjs`). Shared rules first.

**Shared rules**
- One or two **story words** per line get the accent (nouns and verbs that carry the claim), never filler words.
- Captions are a locked layer: no punch, no drift, no shake (except A7 on an impact word).
- German: uppercase via `text-transform` (ß becomes SS), long compounds shrink the line up to 15 % to fit, then the phrase
  breaks; never hyphenate. Numbers in tabular figures, German separators.
- **Placement depends on what is underneath:** on full-screen inserts use the reference positions below; on the speaker keep
  the existing safe zone (portrait block around y 55 to 70 %, below the chin, never over the mouth).
- On full-screen inserts that carry their own keyword type (A15), the caption track pauses (existing behaviour).

**C1 Karaoke fill [36 m]**
- Whole phrase laid out from the start in dim grey (`#67646F` to `#4F4D52` on dark grounds; on footage white at 45 % + soft
  shadow [d]); words turn **white one by one as spoken and stay white** (progressive fill), a hard switch or ≤ 2 f fade.
- Inter ExtraBold / Black caps, **font 6.4 % S** (68 to 70 px at 1080 W), line height 1.15, centred, max width 68 % W, 1 to 3 lines.
- Accent words in **Instrument Serif Italic** (fallback Playfair Display Italic), accent colour (lavender reference `#BAB2DE`, dim
  state `#A49CBA`), no box, no stroke.
- Phrase length mean **1.6 s** (0.3 to 4.2 s); between phrases: out 4 f, blank 3 to 4 f, next in 2 f. Hook caption (first 2.7 s)
  **1.45x** size.
- Difference to our existing `karaoke-*` looks: ours use loud key colours (yellow, lime, pink, orange) and a dim of 0.55; the
  reference fills to white and puts the accent in a muted serif italic.

**C2 Word-by-word blur build with impact words [40 m]**
- Each word appears at 40 to 50 % opacity with 1.0 % S blur, sharp in **2 to 3 f**, no movement; words accumulate into a sentence
  (max 75 % W, 2 lines).
- Inter Bold, **4.2 % S**, `#FEFFFC`; emphasis words in Playfair Display Italic at +10 % size, same white (irony and feeling words).
- Sentence change: old sentence fades over **4 to 6 f** while the first new word fades in on top (2 to 4 f overlap).
- **Impact words:** Inter Black caps at **2x** size on their own line, **max 3 per 60 s**, each with a **different** effect: impact
  glow (A6), RGB split (A7), or accent colour with a 3 f blur-in.
- Position on inserts: y 15 % (one line) or 9 % (two lines or an impact word below).

**C3 Two-tier kicker [44 m]**
- Kicker = the setup half of the sentence: grey `#9AA0A6`, caps, tracking 0.2 em, **2.2 % S** (the reference is 1.1 %, raised for
  phones [d]), at y 10 %.
- Main = the payoff half: bold caps **4.1 % S**, `#ECEDEE`, tracking 0.02 em, y 13 to 16 % (5 to 6 % when there is no kicker);
  **1 to 2 keywords in accent** (cyan reference `#5FA5D4`).
- Blur-fade in **3 f** (1.3 % S to 0); soft dark shadow + 4 px glow; a caption state lasts about **2.6 s**; swaps inside transitions.
- Setup lines end in "...", punchlines in a full stop, quoted speech in quotation marks.

**C4 In-graphic keywords only [32 m]**
- No subtitle track on inserts at all; 2 to 5 keywords per graphic in the A15 three-tier stack, each on its spoken word, the stack
  in a new zone every graphic. Use on fast insert-heavy stretches (intro) where a caption bar would compete.

---

## 6. Colours

**Neutral ladder (every video)**

| Token [d] | Hex | Source | Role | Contrast on #000 |
|---|---|---|---|---|
| `ground` | `#000000` / `#030303` | [32, 40] / [44] | stage | |
| `ground-violet` | `#191522` centre → `#07040A` edge, band `#322940` | [36] | K2 stage | |
| `ground-stage` | `#0B0E11` to `#171C21` centre, dots `#1C1F22`, floor `#5A5F66` | [44] | K3 stage | |
| `ink` | `#F8F8F7` to `#FFFFFF` | [40, 32] | strokes, active items | 20:1 |
| `ink-hero` | `#F6F6F6` | [32] | hero type | 19:1 |
| `ink-gain` | `#E7E7E8` | [32] | filled caps on bars | |
| `ink-context` | `#8A8A88` | [32] | labels, context text | **6.1:1** |
| `ink-secondary` | `#5E5E5E` to `#6B6B6B` | [32] | **non-text only** (ticks, rings, dim icons) | 3.0 to 3.9:1 |
| `ink-future` | `#61615F` to `#41413F` | [40] | future items, **non-text** | 3.4:1 to 2.0:1 |
| `ink-dim` | `#2E2E2E` to `#414141` | [40] | dim world, dotted setup lines | |
| `ink-negated` | `#262626` | [32] | struck items after an X | |
| `fill-dark` | `#191B1B` | [40] | pie wedges, panels | |

Text contract [d]: any text smaller than 4.5 % S uses `ink-context` or brighter (≥ 4.5:1). The karaoke "unspoken" grey
(`#67646F` on `#191522`, about 3.1:1) is allowed only because those words are large (≥ 4.5 % S) and only as a temporary state.

**Accent families (exactly one per video)** [m unless noted]

| Family | Core | Highlight / text | Glow / dark | Use |
|---|---|---|---|---|
| Gold [40] | `#D6C070` (11.6:1) | `#DED09F` to `#E0D4A7`, muted labels `#C0B79B` | halo `#302814` (gold at 20 %) | "your way", payoff; NLS default when the footage gives no accent |
| Cyan [44] | hero `#64E0F8` / `#74FFFA` | captions `#5FA5D4` (7.8:1), UI `#4FA8E8`, highlight pill `#6FE0FF` | cone `#224771` to `#2A5276`, coins `#3D7FD6`, card `#0E1A2B`, rays `#2A5A9A`, flash `#9FB6D0` | hero, attention, light |
| Lavender [36] | italic `#BAB2DE` (10.5:1) | UI stroke `#ADA2C9`, button `#B5A6D3`, glow `#9D8FB8` | purple `#9D5ED3` / `#B676E3`, navy `#475682` | system, "good" |
| Mono [32] | none | `#FFFFFF` | glow white | the whole video in white on black |

**Judgement red (not an accent, a meaning):** coral `#DD756A` / `#EB897D` / `#ED918B`, shadow `#8A474A` [36]; red `#C0525F`
[40, est. true colour]. `#AF5663` measures only 4.3:1 on black, so red **text** must be ≥ 3.5 % S or use `#C0525F` (4.6:1).
Red marks verdicts only (zero, cheating, never taught, strike lines), **≤ 4 uses per video** [d] ([40] uses it once, [36] four times).

**Colour script rules**
- The accent covers **≤ 10 % of the frame area** in any frame [d]; the rest is the neutral ladder.
- Optional late arrival [40]: monochrome for the first 40 to 60 % of the video, the accent teased dim once (25 %), then full
  from the turning point on.
- Saturation rhythm [44]: crowd / problem scenes near-grey (mean saturation 1 to 13), hero / payoff scenes saturated (100 to 118).
- One colour inversion per video at most (the end card, [36]).
- **Conflict to resolve:** `refedit.mjs` `PALETTES` (`#FF262B` red with `#5A48FF` violet / `#FFC531` gold / `#FF3DA5` pink) and the
  karaoke key colours are loud, two-hue palettes. These references use one desaturated accent on a neutral ladder. Add the four
  families above as new palette options; the existing NLS rule "one accent per video from the footage, gold without one" already
  matches them.

---

## 7. Variety and pacing rules (checkable)

Measured base: [32] 26.5 graphics/min, one change every 10 f; [36] 12 stations/min, one change every 0.8 s, 7 punches in 49.5 s;
[40] 10 sections/min, one beat every 2.0 s, 3 impact words; [44] 18.4 scenes/min, one change every 0.8 s, 8 flashes in 62 s.
Talking-head versions below are **[d]** and are meant as test assertions in `worker/lib/refedit.test.mjs` on the edit plan.

| ID | Rule | Check |
|---|---|---|
| P1 | First graphic or overlay starts between 1.2 and 3.0 s (existing `REF_RULES`). | first insert/overlay start ∈ [1.2, 3.0] |
| P2 | **Visual events ≥ 30 per minute** on average (insert in/out, overlay element in, punch, pull-back, flash, counter start, drift turn; caption word steps do not count). | count / duration x 60 ≥ 30 |
| P3 | **Inside an insert, a new element or state change at least every 45 f**; the first element lands within 4 f of the transition. | max gap between build events in a scene ≤ 45 f; first ≤ 4 f |
| P4 | Inserts + overlays per minute: portrait **10 to 16**, landscape **6 to 10** in the first 60 s and **3 to 6** after. | per-minute counts |
| P5 | **Distinct scene types:** ≥ 70 % of the inserts in a video have a type not used before in that video; one type at most **2x** per video and **never back to back**, except W-mode callbacks that show a changed state. | type histogram, adjacency |
| P6 | Same type of insert in the last two videos: at most 1 overlap per video (history key like `refStyles`). | compare with history |
| P7 | **Transitions:** never the same ID twice in a row; never the same direction twice in a row; no family above 50 % of a video's transitions; never 3 of one family in a row. | sequence check |
| P8 | **Keyword / caption zone on inserts changes every insert** (top-left, top-right, top-centre, centre, bottom, beside object). | zone[i] ≠ zone[i-1] |
| P9 | **Punches:** 6 to 10 per minute, ≥ 60 f apart, each on an accent word or a landing. | timestamps vs word list |
| P10 | **Beat flashes ≤ 1 per 7.5 s**, only on reveal beats or a counter midpoint; impact glow at most once per video. | count, spacing ≥ 225 f |
| P11 | **Impact words ≤ 3 per 60 s, each with a different effect** (glow / RGB split / accent colour / stamp). | effect list has no duplicates per minute |
| P12 | **Counters:** two counters in a video never share a curve (c1 to c6). | curve ids unique |
| P13 | **Insert length** = build beats x (6 to 10 f) + 15 f hold, between 1.4 and 4.6 s; step scenes last as long as their spoken steps (the existing 2.4 s cap applies to non-step scenes). | length vs beats |
| P14 | **One breath per 45 to 60 s:** one stretch of 30 to 45 f with no new element (drift only) right before a turning point [36 S5, 40 A3]. | exists per 60 s window |
| P15 | **Callbacks:** a repeated element (stamp, world, tracker) must come back with a changed state (crossed out, grade changed, step advanced). | state field differs |
| P16 | A list of ≥ 3 steps spread over ≥ 2 inserts uses the persistent tracker O4 [44]. | steps → tracker present |

---

## 8. "Alive" techniques (rules every scene must pass)

Each rule is a per-scene check on the HyperFrames timeline or on rendered frames.

| ID | Rule | Number |
|---|---|---|
| L1 | **The camera never stands still** inside a scene: a drift on `cam` the whole time. | scale ≥ +1.5 %/s or truck ≥ 2 % W/s, `ease:none`, no 45 f window with zero velocity |
| L2 | **Build in beats**, not all at once. | ≥ 3 entrance events per scene; siblings 6 to 10 f apart or word-synced; first within 4 f |
| L3 | **At least one perpetual motion element** (rotation, orbit, loop, particle drift, counting, walking, shimmer). | ≥ 1 element animating on every frame of the hold |
| L4 | **Entrances from blur.** No hard pop-ins and no off-screen slide-ins except via the camera. | every entrance has blur > 0 at its first frame, duration 2 to 10 f |
| L5 | **Two entrance registers per scene** out of soft (A1), slam (A2), pop (A3). | ≥ 2 distinct registers |
| L6 | **Lines draw, they do not fade.** | every stroke element uses a dash reveal (durations from the A4 table) |
| L7 | **Numbers move**, with a named curve, and land on the spoken word. | counter present when a number is said; landing within ±2 f of the word |
| L8 | **A punch on the key action** of the scene, graphic layer only. | ≥ 1 punch of +1.8 to 3.8 %, 1 f attack, text layers unscaled |
| L9 | **Three depth layers**: dim world or particles behind, content, and an out-of-focus or particle layer in front. | ≥ 3 layers; opacity ladder 100 / 60 / 25 / 10 % present |
| L10 | **Glow only on the hero / accent element.** | at most 1 glowing element group per scene; glow 2 to 3 % S |
| L11 | **Motion blur or echo on every fast move.** | any element moving > 2 % W per f carries A8 or a directional blur |
| L12 | **Two-stage reveal** for the payoff element when the scene has a setup and a payoff. | payoff element visible at ≤ 25 % before its keyword, 100 % on it |
| L13 | **Exit with anticipation**: a 4 to 6 f dip or drift (down 1.7 % S and up-scale 2 %) before a zoom-through exit. | present when the exit is T05 or T06 |
| L14 | **Text is never the only moving thing.** | at least one non-text element changes during every text entrance |
| L15 | **Sound per motion [d]**: every entrance, slam, landing and transition has an SFX slot (pop / click / thud / whoosh), at most one per 4 f, accent word only for type. | SFX events aligned within ±1 f of their visual |

---

## 9. Build list (priority order)

**P0: grammar first (affects every video, cheapest win)**
1. **`mograph/lib/linekit.js`**: the atoms A1 to A17 as seek-safe GSAP helpers (`blurIn`, `slam`, `pop`, `drawOn`, `count(curve)`,
   `beatFlash`, `impactGlow`, `rgbSplit`, `echo(group, n, decay)`, `particles(kind)`, `pill/chip/tag/bubble`, `spot`, `figure(pose)`,
   `stack3`, `camRig` with drift / punch / pull-back / log zoom / follow), and the grounds K1 to K3. Fonts: Montserrat 600/900,
   Inter 700/800/900, Playfair Display Italic, Instrument Serif Italic, JetBrains Mono (already used in compositions; only the
   Instrument Serif files are self-hosted in `mograph/assets/fonts`, so self-host the rest for render stability [d]).
   Add it as a new MG design pack **"line"** next to `MG_PACKS` (soft / block / editorial / tech / capsule).
2. **Camera profile "drift"** in `speakercam.mjs` + `videofx.mjs`: section 4 rules 1 to 9, punch on caption accent words with the
   caption layer excluded, supersampled transform (rule 10). Tests: drift alternation, punch spacing ≥ 60 f, max static 45 f.
3. **Transitions T01, T02, T03, T07, T08, T09** on the footage (tmix echo + dblur) and in HF, plus the rotation rule P7; add them
   to `TRANSITION_KINDS` / `CUT_FX`.
4. **Overlays O1 stamp, O2 chip counter, O5 tinted beat flash** (fastest visible change on a talking head).
5. **Caption modes C1 (karaoke to white + serif accent), C2 (blur build + impact words), C3 (two-tier kicker)** as new entries
   in the caption rotation; impact effects A6 / A7 for C2.
6. **Rules P1 to P16 and L1 to L15** as tests (plan-level in `refedit.test.mjs`; scene-level as a timeline lint that seeks each
   composition and checks drift, blur entrances, beat gaps).

**P1: upgrade the closest existing scenes**
7. S07 type card (from `stack.html` + the strike of `produkt.html`).
8. S01 goal dial (wire and restyle `gauge.html`; reuse the flash / ring burst of `stat.html`).
9. S08 flow with negation (from `nodes.html` + `serifpair.html`), wired to `findNegation` / `findContrast`.
10. S09 spotlight row (from `jpills.html` / `iconword.html`), wired to `findSteps`.
11. S04 growth curve (from `jgraph.html`) and S03 bar chart with hop arcs (from `woche.html`).
12. S02 progress bar (from `jslider.html` + `number.html`).

**P2: new scenes with the biggest look change**
13. S14 spotlight stage (K3 ground, pictograms, cones, bubbles, door, walk) + a crowd-word finder.
14. S12 orbit, S11 gears, S10 grid build / multiply.
15. S15 split stage, S06 bars and meter, S05 share wedge.
16. O4 persistent tracker, O3 bubbles, O6 money burst.
17. S21 achievement card, S22 CTA end (inversion + follow flip).
18. T05 match-move handover between consecutive inserts (shared number / line / dot slots in the scene API), T06, T04.

**P3: world mode and story pieces**
19. W mode (one SVG world per video, T10 travel, T11 reveal zooms, callbacks with changed state) starting with S13 the loop.
20. S19 card assembly, S20 board (rules / flip / checklist), T12 morph, T13 dim + crossfade.
21. S16 uphill pusher, S17 effort loop, S18 document.

Definition of done for each scene: renders seek-safe in both 1920x1080 and 1080x1920, passes L1 to L15 in the lint, one test
render of a real NLS clip checked frame by frame (first 3 s densely), and it enters the rotation as an option, not a fixed look.
