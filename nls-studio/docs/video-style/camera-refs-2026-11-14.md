# Camera and motion recipes from the references (2026-11-14)

User 2026-11-14: "die Motion Graphics sind extrem langweilig, keine Kamerafahrten". Three measurements of the references (frame strips at 10-30 fps, pixel tracking). A: the 5 Just cut references of 2026-11-12 + Benya's TikTok of 2026-11-13 (camera on the speaker). B and C: the 16 motion references of 2026-11-13 (camera through graphics). Built from it: worker/motion/scenes/cam.js (graphics camera), worker/lib/speakercam.mjs (speaker camera), fullBack in hooks.js.


---

## Measurement A

# Camera-move / motion-graphics reference analysis (camref-A)

Date: 2026-11-14. Sources: 6 WhatsApp reference videos in C:/Users/ErroHD/Downloads (10.30.04, .08, .12, .14, .18, 21.33.01).
Abbreviations: V1=10.30.04 (688x480 30fps), V2=10.30.08 (848x480 30), V3=10.30.12 (480x848 30), V4=10.30.14 (480x848 25),
V5=10.30.18 (688x480 30), V6=21.33.01 (384x848 60). S = camera scale (1.00 = widest framing of that source).

## Method
- 2 fps contact sheets with timestamps: vN_sheet_*.png
- Per-frame global motion (ORB + RANSAC similarity): vN_motion.csv, shot-anchored curves vN_curves.txt
  (tools in ../tools-camref/: motion.py, curves.py, summarize.py, bgtrack.py, face.py, v4land.py, rows.py, strip.sh)
- Face-size tracking (Haar) as zoom proxy: vN_face.csv, vN_faceevents.txt (noisy +-7 %, false hits in V2)
- Background-only tracking (side strips) for talking heads: bgtrack.py; V4 exact landmark track (left neon bar x) v4_land.txt
- 10-30 fps strips of key moments: v1_r_*.png, v2_r_*.png, v3_r_a.png, v3_cmp.png, v4_s_*.png, v4_r_pop.png, v4_grid_a.png, v5_r_a.png, v6_s_*.png
Reliability: ORB on full frame is biased by the moving speaker/hands; trust the V4 landmark numbers, the V3 shoulder-width
comparison, the V5 background jump steps, and the strips. Rotation values from ORB are noise (no real rotation seen anywhere).

## V4 (portrait, Claude/video explainer, dark studio, 25 fps) - the clearest "camera breathing"
Landmark track (left neon bar x, zoom about frame centre), S relative to widest:
- 0.00-0.96 open: starts S~1.39 (ORB) / 1.28 at 0.16 s, settles to 1.05 by 0.88 s; expo ease-out (50 % of move in first 0.12 s, 90 % by 0.6 s). Headline text sits on the footage layer and shrinks with it; frame 0.08 s has motion blur.
- 0.96 hard cut to cream title card "VIDEOS": same settle zoom-out ~1.37 -> 1.0 in 0.65 s; script word "schauen" blur-writes on at 1.28.
- 1.64 cut back: push-in 1.10 -> 1.28 over ~1.0 s (ease-out), hold to 3.44, pull-out 1.28 -> 1.10 over 0.8 s (3.44-4.24), hold.
- 4.88 cut to screen recording: content starts ~1.65x and pulls back to ~1.05 in 0.6 s (expo-out), then keeps drifting out ~-2 %/s linear to 7.48.
- 7.48 cut: 1.245 -> 1.06 in ~0.9 s ease-out; 8.8-9.3 push 1.085 -> 1.23 in 0.5 s.
- 9.68-15.7 (one continuous take): 1.00 hold to 10.1 -> push to 1.20 by 12.0 (ease-out, half in 0.4 s) -> hold 1 s -> 12.96-14.2 pull back to 1.02 (~1.2 s) -> hold 1.00 -> 15.9-16.6 push to 1.20 (0.7 s) -> 17.2-17.4 jump to 1.28.
- 18.72 after cut: 1.23 -> 1.00 over ~1.5 s ease-in-out. 22.08-22.64: 1.01 -> 1.18 (90 % in 0.55 s), hold to 23.36, 23.36-25.1 back to 1.01 (~1.7 s, near linear then eased), hold. 29.04-29.84 push 1.02 -> 1.144, hold 0.8 s, 30.64-31.7 back to 1.01.
=> Zoom oscillates between WIDE 1.00 and CLOSE 1.15-1.28 every 2-4 s, in-moves 0.5-1.0 s fast ease-out, out-moves 1.0-1.7 s softer.
   Small horizontal reframe accompanies the push (face cx 48 -> 60-67 % at 2.4-3.0 and 22.3-22.8 s; +-, partly speaker motion).
Graphics (centre-lower third, chest height, under one-word caption):
- One-word captions, white heavy sans, centred at ~y 38 %, hard swap per word (no tween), ~3-4 words/s.
- Orange rounded-square icons: pop scale 0.8 -> 1.0 + opacity 0.4 -> 1 in 2 frames (80 ms) (2.32 s).
- White hand-drawn line art (browser window, frames, arrows, graphs) with stroke draw-on ~0.2-0.4 s; shapes morph into each other (window -> orange square -> Claude glyph whose rays draw on over ~6 frames, 10.84-11.24; wide rect -> small play-icon rect in 2 frames, 13.0-13.08).
- Hard cuts to full-screen cream title card and to screen recordings (4.9-7.5).

## V6 (portrait, music-edit tips, 60 fps) - fastest, most aggressive
- 0.00 opens on orange/red light-leak flash frame, then heavy motion blur and zoom-out settle (face width 51 -> 42 % = ~1.2 -> 1.0) within 0.25 s.
- Jump-cut punch-ins on stressed words: 4.70 cut to ~1.30-1.35x (face 36 -> 48-53 %), held 0.5 s, 5.23 back to 1.0; 5.70 again with motion-smear frame; 6.5-6.75 ~1.18x ("Drop"); 9.75-10.3 ~1.2x. Every cut carries 1-2 frames (17-33 ms) of directional motion blur = whip-feel.
- Layout switch full -> split (6.83-7.03 and 0.80-0.95): speaker layer slides down ~35 % of height with motion blur in 3-4 frames (~60 ms), DAW screen panel + round face-cam bubble revealed at top.
- Captions: per word, each word blur-in in 2-3 frames (~40 ms) (blur ~6 px -> 0, opacity 0 -> 1); normal words white bold ~6 % height, stressed words orange (#ff7a1a-ish) ~1.6-2x size on second line ("your videos", "Drop", "Sound like").
- Glowing orange waveform blocks enter as horizontal whip slides: 1-2 frames with long horizontal streak blur, then hard settle (4.63, 5.63).
- Numbered badges 1/2/3 pop around the head one per word (~67-100 ms apart), large orange "3" in hand.
- 9.4 end: profile card pops in lower third.

## V1 (landscape, money-motivation, niklas, 30 fps) - cut-driven, graphics-heavy
- Speaker shots: camera essentially static (bg track S 99-101 %); possible slow vertical drift 1-2 %/s (+-, could be tracking bias). Speaker on-screen only ~35 % of runtime.
- Full-screen graphic/B-roll inserts every 1.5-2.5 s; each gets a slow push-in of +3 to +6 % over its 1.5-2.5 s life (shots 6.9-8.7 +5.6 %, 13.1-15.4 +5 %, 16.1-18.5 +6 %, 37.5-38.9 +10 %).
- Graphic shot entrances: settle zoom-out (0.93 "10.000 EUR" 3D: 5 %/frame first 3 frames, then ~-12 % over 1.8 s); fast push into abstract bg 10.5-11.0 (+30-40 % in 0.5 s, +-, may be the stock clip itself).
- Transitions: 6.73 text blur-out (horizontal/zoom blur, 2 frames) -> grey/white wash 2 frames -> new shot = ~100 ms flash; 37.43-37.53 fade-from-white (washed frame) 3 frames.
- 30.47-30.53: speaker shot enters 1.4x and snaps to 1.0 in 3-4 frames (~120 ms) (face 22 -> 32 -> 21 %).
- Text: per-word typewriter (each word fades in ~2-3 frames), keyword on new line 2-2.5x size bold; full-screen solid/gradient backgrounds (blue, white, light-blue).
- "Schritt 3" (28.6) flicker-in: visible/invisible alternating frames 3x (~200 ms), no scale.
- Diagram (33.0-37.4, white): icon pop 0.4 -> 1.0 in 3 frames (100 ms); arrows/price pills appear per word; 10 step-circles fill left-to-right.
- 18.5-21: 2x2 b-roll grid, tiles appear one per spoken word (~0.5-1 s apart), labels [AGENTUR] etc.

## V5 (landscape, same creator style as V1, 30 fps)
- Speaker jump cuts alternate two framings 1.00 / ~1.06 (bg-track steps s=0.942 at 12.30, 0.945 at 31.00, 1.041 at 32.10). Slow drift Y ~1.5 %/s (+-).
- B-roll/graphics shots 0.5-2.5 s each, almost all with slow push-in: +2-5 % per shot = ~3-8 %/s (shots 13.7 +5.4 %/0.67 s, 15.6-17.3 +4.6 %/0.7-1 s, 33.2-37.6 +6-7.6 %/2.2 s, 46.3-49.3 +4-5 %/1.5 s).
- One-word full-screen statements on white with vignette ("verdienen.", "editing,", "komplett"): word rises from ~y+8-10 % to rest with fade, ease-out ~6 frames (200 ms); a large faint grey 3D icon sits behind the word (clapper, chain, box, pen, chart).
- Icon grid (9.3-10.5): icons fade/scale in left-to-right, ~2 frames stagger.
- Node diagram (41.0-44.4): node fade+scale in, connector path draws ~150 ms, next node; diagram reframes left when the 4th node is added (KI node x 31 % -> 11 %).
- Redaction bars -> words (24.3): white boxes replaced by text, then text drifts up slowly.

## V3 (portrait, crypto "rug check", 30 fps) - calm, UI-card driven
- Two framings by hard jump cut, zoom origin at the face (eye line ~42 % height): WIDE 1.00 (intro/outro) and CLOSE ~1.13x (shoulder width 143 -> 163 px) for every "Signal" chapter start and full-frame stretch.
- Layout switch full <-> split: speaker layer translates down ~34 % of height in ~4 frames (~130 ms), ease-out, with blur; white UI card (top half) cross-fades in with slight blur; reverse identical (22.87-23.0, 26.63-26.77, 52.07-52.2).
- Card internals: rows/boxes fade in (opacity over ~4 frames), red outline highlight, orange CTA bar, mini chart grows bar-by-bar per word.
- Captions: one short line, words greyed then darkened as spoken (karaoke), keyword = italic serif on orange box (full-frame) or orange italic (split).
- Chapter pill at top (Signal 1/2/3 dots) updates; end: pill buttons Speichern/Like/Folgen pop in ~0.2-0.3 s apart.

## V2 (landscape, motivational, 30 fps)
- 0.0-0.33 opening: letterbox/mask opens vertically from a thin band to full frame in ~10 frames, ease-out.
- Kinetic type: full-screen condensed caps words ("WAS ICH / DIR JETZT / SAGE, / KOENNTE ..."), 1 phrase per 0.2-0.3 s, alternating white and blue backgrounds, 1-2 frame blank flash between; hard cuts on syllable beats.
- Texts exit with blur-fade (8.90).
- Footage shrinks into a rounded card on white and a second card slides in from the right (12.4-12.7) = collage.
- Google search card pop: scale ~0.15 -> 1.05 -> 1.0 in 6 frames (200 ms), ease-out with ~3-5 % overshoot (39.40-39.60), then typing.
- Phone mockup: enters from bottom-right rotated ~60-70 deg, rotates upright while rising, ~10 frames (330 ms) ease-out (42.53-42.86).
- B-roll mostly carries its own motion (corridor dolly +27 %/1 s); speaker shots static.

## Cross-video regularities
1. Something changes every 0.3-0.7 s (word, icon, cut, zoom), and the frame is never untransformed for more than ~2-3 s.
2. Every new shot/insert enters with motion: settle zoom-out (1.2-1.6x -> 1.0, expo-out 0.3-0.8 s) or slow push-in (+3-6 % over the shot).
3. Talking-head shots use two or three framing presets (1.00 / 1.06-1.15 / 1.2-1.35) switched by jump cuts or eased pushes, anchored on the face.
4. Graphics enter in 2-6 frames (pop/scale + opacity, blur-in, whip-slide with streak blur), never slower than ~330 ms; they hold until replaced.
5. No real rotation, no 3D tilt on the camera layer, no parallax rigs; rotation only on object entrances (phone). Shake only as 1-2 frame motion blur on cuts (V6).

---

## Measurement B

# Camera / motion reference analysis (camref-B)

Sources: 7 videos in C:/Users/ErroHD/Downloads. All landscape or square (1920x1080@60 x4, 1440x1440@60, 1280x720@30, 1920x1080@24 live-action).
Frames: `<key>/sheetNN.jpg` (2 fps contact sheets), `<key>/st_<start>.jpg` (10-15 fps strips; timestamps inside a strip are RELATIVE to <start>).
Measurements: `meas/*` + `../bbox.py` (per-frame bounding box of dark/bright pixels).
Frame counts below are given at 30 fps ("f") unless marked @60. "±" = eyeballed from strips.

Keys: r1 = robj3d3-2103875898349088830 (SuperX "Post. Hope."), r2 = robj3d3-2104649947610239253 (SuperX "Make it move"),
sn = shneural, so = shownotover (XFastest), tc = twoclipping ("develop."), hf = higgsfield promo, ds = danielsmidstrup (ClimbX).

---------------------------------------------------------------------
## A) Per video

### r1 — SuperX "Post. Hope. Refresh. Repeat." (15 s, dark red, 60 fps)
- 0.0-1.7 s: one word per beat, swap every 0.417 s (12.5 f). Incoming word: scale ~1.15→1 + blur ~8px→0 in 2-3 f, 1-frame chroma/brightness flash on swap. Tweet card enters at 0.08 s from lower-right, slightly 3D-tilted, settled in ~3 f. Heart count 1→2→3 pops on beat (scale pop ±1.3→1).
- 1.75 s: "TV-off" collapse: whole frame scaleY→~0.01 (line) in 2 f, then line→dot 2 f, then lens-flare burst + orange ring expanding (ring scale 0.5→1.5, 6-8 f) → fire logo.
- 3.5-3.8 s: logo whip-zoom: scale 1→~3 with horizontal motion blur over 4 f (ease-in), 1 frame solid yellow flash, then IRIS opens from centre (circle r 15%→100% in ~6 f, red glowing rim) revealing a 3D WALL of tweet cards (rotateY ±15°, DOF blur on wall ~6px).
- 4.1-4.3 s: hero card flies forward out of the wall: from small + tilted (rotateY ~25°, rotateX ~10° ±) to front-flat in ~7 f ease-out; red glow outline. Caption "Find what's already going viral." word-by-word rise + blur, stagger ~2 f/word, accent word serif italic.
- 5.6-5.95 s: card swap = diagonal whip: outgoing card smeared (directional blur ~20px) + translate, incoming card de-smears; ~10 f total. Caption words blur out in reverse order (last word first).
- 7.5-7.9 s: PULL-BACK REVEAL: starts on one red pill at ~2.5x, camera pulls to 1x in ~6-8 f ease-out → week calendar; slots pop in staggered (2-3 per frame-pair, ~10 f total), clock icon scale pop.
- 9.3-10.2 s: 2D→3D: calendar rotates into a floor plane (rotateX 0→~55°, slight rotateZ) over ~8 f ease-in-out; slots become 3D bars that grow (scaleY 0→1) one by one, stagger ~2 f, plus slow orbit/dolly right. Avatar bubbles pop with ripple rings; trend line drawn over bar tops.
- 10.9-11.3 s: ZOOM-THROUGH: push into top bar scale 1→~1.6+ with blur over 4 f, 1-2 f cream flash, then stat "11,294+ creators" with SLOT-MACHINE digits (each digit = vertical blur strip), digits settle left→right over ~8 f, expanding lens ring behind. Rows 2 and 3 follow at +10 f each. Exit: all text rotate ~-60° + sweep with motion blur (2 f) → logo at scale ~1.3 → 1 in 3 f with ring sweep; tagline words reveal, last italic word scrambles.

### r2 — SuperX "Make it move" (15 s, same template)
- 0.0-0.25 s MEASURED: "Make" slams from scale 2.4→1.0 in 5 frames@60 (≈2.5 f @30), shrink increments accelerate (ease-IN to impact), blur on first frames. "it" slams 0.33 s later from above. Outline "move." ghost pre-placed at ~15% opacity; at 0.58 s "move." slams from ~5x screen-filling scale with echo trails (3-4 ghost copies) and lands in ~5 f; warm glow bloom under it.
- 3.8-5.5 s: iris from yellow into a 3D TUNNEL of concentric rounded rectangles; words at successive depths: TIMING → WEIGHT → DEPTH → feel. Every ~0.5 s (15 f) camera dollies one layer: front word scales up + blurs + fades past camera (3-5 f), next word comes into focus; next-next word visible ghosted/blurred behind (rack focus). End: camera flies through the "feel" ring (scale up + blur) = zoom-through.
- 6.2-6.9 s: tweet text types word-by-word (~2 f/word); like = heart burst (ring + ~12 spark lines, 6-8 f). Card clones fan into a 3D ARC/carousel (cylinder, ~12 cards) while camera pulls back + orbits, ~6 f. 7.5 s: cards collapse/morph into bar chart, bars grow staggered; 8.0-8.5 bars → line with travelling comet head.
- 9.0-9.6 s: dial "128" → zoom-through into its centre (ring expands past camera + flash, 3 f) → 4x2 tile grid flies in from depth with 3D tilt (rotateY ~-15°, rotateX ~10° ±) that eases flat over ~1 s. Tiles light up red one by one (stagger ~3 f); each label performs its own verb (SCALE, SLIDE, SPIN, STRETCH, DROP letters, BLUR, SPLIT).
- 11-12.5 s numbers roll as r1; 13 s logo end card.

### sn — shneural "Opus 5.5 Max vs GPT 6" motion reel (32 s)
- 2.2-2.7 s: ball bounce with squash/stretch (squash ~2.2:1 on contact, stretch ~1:1.3 on rebound); ball flies at camera (scale up + blur) and its colour FILLS the frame (4 f) = colour-fill transition.
- 2.8-3.0 s: "EVERY" letters rise from a baseline mask (underline), left→right stagger ~1 f/letter, 6 f total. Hard cuts with bounding-box UI overlay on next word.
- 5.0-7.0 s: flat dot grid morphs (+ → ◇ → □) with a rotation wave travelling across; at 6.7-7.1 s CAMERA TILT: top-down grid becomes 3D extruded cubes, rotateX 0→~50° over ~12 f with DOF, red ball bounces on the cubes.
- 8.3-10 s: MOTION marquee: rows slam in horizontally with heavy motion blur (5 f), alternate direction per row, then continuous scroll (~150 px/s ±) in alternating directions; colours invert/swap on beats; type style switches (bold/thin/italic) per beat.
- 11.6-13.7 s: particle galaxy rotating; radial zoom-blur flash (3 f) → split-screen MONTAGE grid of earlier scenes (tiles popping in, 2x2 → 3x3), then RGB-split glitch cut (2-3 f).
- 18.6-29 s: second half = poster layouts: hard solid-colour PANEL WIPE (lime/black panel crosses the frame L→R in ~3 f, reveals next layout). 3D chrome object rotates continuously (≈20-30°/s). Headlines brighten in from 30% opacity (4 f). "BOLD./PRECISE./ALIVE." = vertical slot words with ghost copies above/below at ~10% opacity; background colour changes per word, ~27 f per word.

### so — shownotover "XFastest" (30 s, warm beige, 60 fps)
- Text in: words rise from a mask line MEASURED: height 4→39 px over ~8 f, stagger ~2 f per word, slight overshoot upward then 2-3 f settle; final orange period pops last (scale 0→1.2→1, ±4 f). Titles hold STATIC (measured: no push during 0.6 s hold).
- 1.5-2.0 s: title pushes toward camera and blurs out (passes camera) while the UI card arrives from depth behind it (scale ~0.85→1, blur→0, slight tilt), ~10 f; camera then drifts/pushes slowly on the card.
- 4.8-5.0 s: card exit = defocus dissolve (blur 0→~20px + slight scale-up, ~6 f).
- 7.0-8.6 s: LINE CHART with CAMERA FOLLOW: drawing head (dot) stays at a fixed screen x (~62%), the line extends and the chart scrolls left; at the spike the line shoots up (4 f), ring burst at peak, "12.4x" pill pops (scale 0→1.1→1, 4 f); then the chart collapses into the label which morphs into the next card (match).
- 11.2-11.7 s: card rises from below with 3D tilt rotateX ~25°→0 (±) over ~10 f while title recedes up, then camera PUSH-IN on card ~1.0→1.5 over ~6 f ease-in-out to read UI detail.
- 19.0-19.3 s: whip-zoom into the green checkmark (scale ~1→3 with radial blur, 3 f) → green circle expands from the check to fill screen (3 f) = match-shape wipe. Follower chart: head + counter label riding the line (0→486 followers, exponential ease-in over ~1.5 s).
- 22.7 s: soft circle wipe (cream circle from lower right, blurred edge, 4 f). 24.3-26 s: long doc card enters tilted (rotateX ~30°, rotateZ ~-6°) and the camera scrolls/pans down it while tilt slowly relaxes; highlights wipe on key lines.

### tc — twoclipping "develop. from screen to wall" (29 s, 1:1, 60 fps) — morph continuity, everything is one object
- 0.6-0.9 s: word shrinks horizontally INTO its own period (scaleX collapse with motion blur, 9 f); dot moves to centre.
- 1.2-1.5 s MEASURED: dot→pill stretch, width 26→270 px in 15 frames@60 (0.25 s, ease-out), overshoot +4% then settles over 0.3 s; label slides up into pill (3 f).
- 2.5-3.3 s MEASURED: click → camera-aperture iris opens inside the pill (shutter blades, 6 f) → circle grows to rounded square: 199→358 px in 11 frames@60 (0.18 s), overshoot +12.5%, settles to 318 over 0.32 s. Then shrinks with squash/stretch (w 0.82 / h 1.15) and springs back.
- 3.7-4.1 s: tiles spawn out from behind the centre tile, stagger ~2 f; 5.0-5.3 grid reflow with spring; 5.7-5.9 ZOOM INTO TILE (scale ~1→3.5, blur, 6 f) to fullscreen; slow push continues.
- 10.3-11.1 s: glass LENS/portal bubble travels across the image showing the next scene inside it, then grows to fill frame (4 f).
- 13.1-13.6 s: PULL-BACK: fullscreen image shrinks into an iPhone (scale 1→~0.3, radius grows, ~9 f ease-out) on a soft-gradient desk; pill appears and stretches into a laptop window.
- 16.1-16.5 s: camera DOLLY right + in (scale ~1→1.6, translateX, ~12 f ease-in-out) from phone to browser; phone exits left.
- 21.7-21.9 s: check button expands as black circle to fill screen (4 f); black frame becomes a rounded rect that shrinks into a picture frame on a wall (4 f, blur), shutter iris reveals print. 25.6 s push-through frame into the image, then reverse morph chain back to "develop." (loop bookend).

### hf — higgsfield promo (72 s live action; graphics only)
- 2.1-2.4 s: title whip-zooms at camera (scale 1→~3, zoom blur, 4-5 f) into FPV footage that keeps pushing through foliage.
- Chat bubbles / prompt bars slide up with soft shadow; pixel mascot bobs continuously.
- 33-34 s: screen-recorded After Effects comps shown with virtual camera: horizontal whip-pans between panels (2-3 f smear), slow push between whips.
- 46.5-47.8 s: map with slow push (≈1.0→1.08 over 1.4 s ±); dashed placeholder frames draw, photos fill with scale pop.
- 55.0-55.9 s: placeholder frame draws → glow burst at centre → image revealed by expanding circular mask with glowing ragged edge (~15 f), masked to frame; badge pops at corner with overshoot; label pill wipes in from left.

### ds — danielsmidstrup "ClimbX" (30 s, 30 fps)
- 0.0-1.8 s: dot pulse → stretches up into a pole (scaleY, 3 f) → flag unfurls (scaleX from pole with spring, 4 f) → mountain line-draws then fills (4 f) → camera rams into mountain with motion blur (2 f) → orange.
- 2.0-3.9 s: PARALLAX 3D NOTE FIELD: ~25 note cards at 3+ depths drift at different speeds while the camera dollies forward; words slam in one by one (scale ~1.6→1 + blur, 3 f) synced to VO (~8 f apart). 3.5-3.9 camera pushes through the cards (near cards scale up and blur past). Exit: radial collapse to a dot (3 f).
- 4.0-4.9 s: white burst (radial lines) → logo: letters rise with per-letter rotation (±20°) and y offset, stagger ~1 f/letter, whole lockup rotated ~-5° settling to 0 over ~25 f; particle drift.
- 7.8-9.3 s: UI page whips out (horizontal smear 3 f); counter 1→10 (one step per ~3 f, each digit slides up with vertical blur); a stack of post cards slides in from right, rotateY ~-30° in perspective, floating; "ready posts" letters drop in wave.
- 19.0-20.3 s: camera PULLS BACK from week view to month grid (scale 1→~0.3, 10 f), cards fill grid staggered; grid then spins (rotateZ ~+25°) and recedes to a point with motion blur (6 f) → dot → hyperspace radial lines on orange → headline slams from camera (scale ~2→1, blur), 2nd line slides in horizontally with blur (3 f).
- 23.4-23.9 s: growth line draws with glowing comet head (~12 f ease-out); notification pills slide out sideways with blur. 24.0 s white burst → logo reassembles (same as 4.0 s) → end card with count-up stats "0→10K".

---------------------------------------------------------------------
## B) Recipes (see final report; same list)
See the report returned to the caller; recipes are reproduced here:

1. Mask-rise word reveal — translateY(110%)→0 in overflow:hidden line, 8 f, cubic-bezier(.16,1,.3,1), stagger 2 f/word, optional blur 6px→0 and 2 px overshoot; accent period/word pops last (scale 0→1.2→1, 4 f).
2. Slam word — scale 2.4→1 in 3 f ease-in (cubic-bezier(.55,0,1,.45)), blur 12→0, opacity 0→1 in 1 f; 1 f flash; then hold drift scale 1→1.03.
3. Card from depth w/ 3D tilt — perspective 1400px; from translateZ(-500) rotateX(28°) rotateZ(-5°) blur 8 → flat in 10-12 f expo-out; background DOF blur 6-10px; then slow rotateZ drift.
4. Zoom-through transition — scale 1→4 on target-origin in 5 f ease-in + blur 0→16; flash/colour frame 1-2 f; new scene 1.25→1 in 8 f ease-out, blur 10→0.
5. Pull-back reveal — start 2.5x on the hero item, 1x in 8 f ease-out, siblings stagger in 2 f.
6. 2D→3D tilt for charts — rotateX 0→55°, rotateZ -8° in 8 f ease-in-out; bars scaleY 0→1 stagger 2 f, overshoot 6%.
7. Slot-machine numbers — digit columns translateY with blur, settle L→R stagger 2 f, 8-10 f total; rows +10 f.
8. Shape-expand / iris wipe — clip-path circle from the trigger element 0→150% in 4 f ease-in.
9. Morph continuity with overshoot — width/radius morphs 6-8 f ease-out, overshoot 4-12%, settle 9 f.
10. Z-stack fly-through — layers at z = 0/-900/-1800, camera steps every 15 f, each step 5 f ease-in-out; passing layer blur→20px, opacity→0.
11. Whip slide — 3 f out with blur 20px + scaleX 1.1, 4 f in.
12. Burst accent — ring 0.3→1.6 scale, 8 f, + 10 sparks 60px.
13. Camera-follow chart — head fixed at 62% x, world scrolls; label rides head; spike + burst.
14. Ambient life — 2-4% scale drift per hold, parallax layers 1/0.6/0.3, rotating props.
15. Collapse-to-line outro — scaleY→0.02 2 f, scaleX→0 2 f, flare 6 f.

---

## Measurement C

# Camera / motion reference analysis (camref-C)

All 9 sources are 16:9 (1920x1080, kaolti 1920x1136), 30-60 fps. Frames: contact sheets `<name>/sheetNN.jpg` (2 fps), strips `<name>/s_<start>.jpg` (10-30 fps, timestamps in strips are RELATIVE to <start>). Measurements via `meas.py` on frames in `meas/`.
"f" = frames at 30 fps. ± = estimated by eye.

## Measured numbers (pixel bbox)
- lexnlin 0.00-0.50 s, red dot "zoom-out": diameter per 30fps frame 1918,1906,1584,1234,910,636,428,280,180,116,76,50,36,28,26 then 34,30. Frame-to-frame ratio 0.83→0.64 (middle)→0.93: constant-ratio = interpolate log(scale), ease-in-out. ~74x → 1x in 13 f, then 1.3x overshoot pop (2 f up, 2 f settle).
- lexnlin 4.2-5.2 s, "doesn't fit." hold: text width 1498→1576 px = +5.2 % over 1.0 s, ease-in-out (fastest 4.5-4.8), then frozen 0.4 s before exit. = slow camera push.
- lexnlin 7.0-8.6 s logo hold: width 666→734 px over 1.4 s = +10 % (~7 %/s, near-linear).
- deedydas 9.3-12.4 s counter: 0,7,75,277,687,1376,2419,3889,5858,7994,9622,10799,11598,12093,12356,12461,12480 (every 0.2 s) → normalized curve matches easeInOutCubic over 3.1 s. Latency metric counts the other way (980 ms → 38 ms).

## Per video

### stephanlivera (15 s, "CLAUDE motion designer" reel)
- 1.80-1.95: dot expands to full-frame circle (iris), 2 nested discs (cream then orange) 1-2 f apart, soft edge ±20 px + chromatic fringe; 4-5 f total.
- 1.95-2.10: CLAUDE letters rise from a baseline mask, stagger ~1 f, each 3-4 f, easeOutExpo.
- 2.40-2.95: word keeps morphing (variable-width: extended → condensed, taller ~1.3x ±) – never static on hold.
- 3.20-3.50: letters shrink to dots one by one (scale 1→0 staggered 1 f), dots become chart dots; diagonal (~15°) panel wipe 2 f.
- 11.2-12.5: one word per 6-8 f with hard cuts between flat colour backgrounds (EASE / IN. / EASE / OUT. / NEVER / LINEAR.); each enters with 2-3 f horizontal motion blur slam; NEVER letters drop in with random rotation ±15°, 1-2 f stagger, then outlined NEVER marquee rows scroll in alternating directions.
- 12.8-13.0: LINEAR. drifts linearly right (~3 %/s) – the "linear" joke.
- 13.0-13.1: zoom-through on the word (scale 1→~3 in 2 f, heavy horizontal blur), the period dot becomes red iris (4 f), ring shockwave (stroke circle scale 1→3, opacity 1→0, 8 f), asterisk spins in (rotate −90°→0, overshoot), particles.
- 13.6-13.95: asterisk slides left, CLAUDE letters pop in from right with tracking collapsing (wide → tight) over 10 f.

### cherry-mx-reds (15 s)
- 1.80-1.93: bouncing ball scales up to fill frame (becomes the background), blur grows with scale, 4 f.
- 2.0-2.2: MAKE rises from mask, stagger 1 f; small serif "I" above. Word swap MAKE→THINGS: old up/out, new up/in, simultaneous, 4 f.
- 3.13-3.60: MOVE letters drop from top individually, motion-blurred, 1-2 f stagger; the O is the white ball bouncing in; letters get a stepped extrusion trail (3-4 offset copies down-right, darker).
- 5.6-5.87: mosaic tiles scale to 0 from outside in (radial stagger), leaving one centre circle = anchor for next scene (8 f).
- 6.0-7.8: glass orb refracting outlined FORM marquee rows (alternating directions).
- 9.67-9.93: whip pan left, horizontal smear, cream panel slides in (5 f).
- 10.0-10.4: dashboard build: counter (ease-out), donut 0→60 % ease-out, bars grow left→right stagger ~1 f, area chart draws.
- 11.53-12.33: glitch recap: RGB split + horizontal slice offsets, a previous scene every 2 f.

### lexnlin (33 s, "tessel" SaaS promo – the most camera-heavy, most relevant)
- 0.0-0.5: log-zoom out from full-frame red to a 26 px dot (measured above), +30 % overshoot pop.
- 0.8-1.0: line draws out from the dot both sides (scaleX 0→1, 6 f, ease-out); faint calendar grid fades in behind.
- 1.4-3.9: calendar cards pop in scattered, each with 2-3 f motion-blur smear, overlapping stagger ~3 f; "Your week" appears; dark cards slide in.
- 4.0-4.1: "doesn't fit." slams with 2-3 f horizontal blur; 4.2-5.2 camera push +5.2 % ease-in-out; cards keep drifting (parallax).
- 5.70-5.83: IMPLODE exit: whole scene scales ~1→0.15, rotates ~−5°, radial blur, collapsing into the red dot (5 f); 4 f white hold with dot.
- 6.0-6.07: black iris expands from the dot (soft edge ±15 px), 3 f. Dot grows 1→1.6x and drifts.
- 6.2-6.37: logo bars fly in from left/top, rotated ±10°, motion-blurred, 5 f, snap; then logo holds with +10 % slow push (7.0-8.4).
- 9.2-9.5: MATCH CUT: logo's white square morphs (scale ~1→8) into the app window; red dot stays and becomes the send button. Settles easeOutExpo by 9.6.
- 9.6-10.6: window slow push +3 %. 10.6-10.8: fast push into window (~1→1.4), background defocuses (rack focus), input bar comes forward sharp and slides to centre.
- 11.0-13.5: typing in input bar, background blurred calendar drifts.
- 13.6-13.9: send button grows into a full-frame red circle (scale ~1→10, blur grows); 14.0 red becomes a diagonal band that sweeps and collapses into the "now" line.
- 14.0-17.0: calendar in 3D: rotateX ~50° ±, rotateZ ~−15° ±, perspective view; camera trucks diagonally across; event blocks drop in from above (z) with blur + shadow, stagger 3-4 f; 17.0-17.5 untilt to flat.
- 18-23.5: split layout: text left ("Meetings move over." etc.), right column = UI cropped tight (camera zoomed ~2x into the calendar), elements reflow with ease.
- 24.1-24.6: pull-back scale 1→0.45 ease-in-out; 24.8-27.0 tiles multiply into an infinite grid, camera keeps pulling out (~0.45→0.2) and rotates −10°; 27.3-27.5 vertical whip blur; "Everything fits." Final logo.

### darel023 (15 s, dark, white/red)
- 1.6-1.9: bezier curve; its red end handle becomes the i-dot of "motion" (object continuity).
- 1.93-2.0: "motion" rises from mask, 2-3 f; word drifts left ~4 %/s on hold.
- 2.47-2.6: word swap motion→timing→feeling: vertical slot roll (old up, new up from below), 4 f; red i-dot stays fixed (anchor).
- 4.0-5.6: dot → toggle → notification pill "Render complete" (shape morph: circle → pill width grow, 8-10 f, overshoot).
- 7.0-7.4: 2D bar chart pans right (camera trucks).
- 7.45-8.0: 2D→3D: camera tilts from front to ~55° top-down + rotateZ ~−20°, bars extrude into a cube grid; 8.0-9.2 continuous orbit rotateZ ~+25° over 1.2 s, wave ripple in heights.
- 9.2-9.8: cubes → particle strokes → spiral galaxy; galaxy untilts to top-down, rotates continuously (~25°/s ±); 12.0-12.6 push-in + drift right/down, collapses into logo.

### himanshutwtxs (15 s, light grey, annotated with handwriting)
- 0-1.5: bouncing ball with onion-skin trail and annotations ("squash!", "stretch").
- 1.87-2.4: MOVE letters drop from above, vertical blur, annotated "stagger: 45ms"; "I MAKE THINGS" letters fall rotated ±10-15° and settle with overshoot (~0.5 s); blue ball lands as the period; underline draws L→R 4 f.
- 3.8-4.2: BOUNCE letters fall from top, 1 f stagger, vertical blur, overshoot ~8 %.
- 4.27-4.67: STRETCH: scaleX 0.2 → 1.4 → 0.9 → 1.0 (elastic) over 12 f, with horizontal blur on fast frames.
- 4.73-5.0: SPIN: per-letter rotateY (annotated 450°), stagger ~1 f.
- 6-8: linear vs ease-in-out graph demo; 8.5-10.5 dot field with follow-through trail; 11-12.5 loading ring 33→100 %.

### ajith-io (15 s)
- 1.87-2.0: dot ring → badge "E" → red full frame; 1 f brightness flash on cut.
- 2.4-2.6: camera pulls back (scale ~1→0.7 ±) and shifts left while FRAME letters arrive on a sine arc (per-letter y + rotation), viewfinder corner brackets scale in around the word (6 f).
- 2.87-2.93 & 3.33-3.47: camera REFRAMES per new word: 2 f motion-blurred jumps (push to newest word, then pull out to reveal the 2-line sentence EVERY FRAME / ON PURPOSE.), PURPOSE letters rise from mask stagger 1 f.
- 3.53-3.67: zoom-through into the period (scale 1→~4 in 2 f) → cut to black, period becomes red dot, dot scales 1→2.5 (ease-out 3 f); design-tool bounding box with handles draws around it.
- 4-5.3: shape morphs circle→squircle→blob with bounding-box rotate (overlay UI).
- 7.2-7.6: dot-grid wave; camera tilts to grazing angle (~70°) and flies along it (streaks).
- 7.8-9.2: particles morph sphere → torus → cube (≈0.4 s each) while orbiting; 9.4 camera flies into cube edge → cut.
- 11.3-11.9: text rows slam in with horizontal blur, alternate-direction marquee; 11.9-12.3 rows bend into concentric rings (text on circles), rings rotate; red dot pops at centre.

### deedydas (26 s, white/indigo, data story)
- 0-2.8: prompt typing, "Thinking..." with live stopwatch (tabular nums).
- 3.0-3.5 hold WAITING; 3.53 strikethrough draws L→R in 1-2 f; 3.9 1 f glitch; hard cut to indigo full frame "WASTE." (static hold 0.5 s).
- 4.5-7.5: utilisation grid; % counter 31 → 37 → 94 %; cell colours flood.
- 8.7-8.9: grid cells shrink to dots and fade (6 f); token wall (coloured chips) fills; counter card centred, counts with easeInOutCubic 0→12,480 over 3.1 s.
- 13-17: "muda" dictionary card, ensō circle draws (stroke), huge faint kanji behind.
- 17-20: line-by-line word reveal: words appear one by one (~4-5 f each) synced to VO, second line in indigo.
- 20.27-20.47: glitch exit (line duplicates with horizontal jitter, 4-6 f). 20.53 skewed gradient band (~−8°) wipes in from right; "muda" letters enter one per 2 f, each from +15 % y, opacity .3→1.
- 23-25: comparison 26.000 s vs 0.038 s, end logo. No camera moves at all – motion comes from counters and type.

### kaolti (28 s, 3D web app screen capture)
- Robot head in a WebGL viewer: continuous yaw oscillation ±35° (±), parts explode outward ~10-15 % and re-assemble, rim light sweeps; 8.5-9.5 horizontal slice glitch on the model. UI panel static, sliders animate. Least relevant (real 3D, not CSS).

### brivael (first 60 s of 175 s, documentary essay, parchment)
- 0-0.5 fade from black; title focus-pull (blur→sharp) + settle upward ~5 % H over 0.6 s ease-out.
- 1.2-1.4 subtitle fades in; 2.0-2.2 blood splat scales in with overshoot.
- 3.5-3.9: whole title block scales ~1→0.75 and moves up (reframe to make room), ease-in-out ~12 f.
- Throughout: bottom caption with karaoke highlight (current word red/dark, upcoming grey).
- 19.0 / 20.0 / 21.0: portrait cards appear in pre-set layout slots, opacity 0→1 + scale ~1.04→1 + slight blur, 4-6 f, drop shadow. One card per spoken name.
- 24.1-24.3: cross-dissolve to engraving background (6 f), cards return over a dimmed bg.
- 35.5: red condensed headline "THE IDEOLOGICAL WEAPON" cuts in.
- 39.4: single card fades in from blur (3 f).
- 43-50: "Truth" struck through (red line draw); POWER slams; KNOWLEDGE label stamps on top (scale ~0.5→1, rotate ~−3°, 4 f) – "disguised".
- 50-58: roman-numeral list, one item per spoken word, fade + small x offset; engraving plate slides in from right.
- Camera: none. All motion = word-synced reveals and dissolves.

## Recipes (ranked for vertical talking-head business videos, 30 fps)
Structure: `.stage{perspective:1600px}` > `.cam` (gets all camera transforms, transform-origin = focus point) > layers. Everything a pure function of t.

1. Hold drift / slow push. Trigger: every graphic hold over 15 f. .cam scale 1.00→1.05 over 30 f easeInOutSine, then freeze ~12 f before exit (lexnlin measured +5.2 %/1.0 s; logo +10 %/1.4 s). Optional translateX 2-4 %/s. Frequency: always.
2. Log-zoom dot reveal / iris. Trigger: scene open, logo, "the one number". Scale 70→1 in 13 f with s = exp(lerp(ln70, 0, easeInOutCubic(u))); edge blur ≈ 0.6 % of diameter; then pop 1→1.3→1 in 4 f. Reverse = clip-path:circle(r) from the dot 0→150 % in 4-5 f, soft edge via mask radial-gradient. Freq: 1-2 per video.
3. Masked word rise + slot swap. Line wrapper overflow:hidden; letters translateY(105 %)→0, 4-6 f each, stagger 1-1.5 f (33-45 ms), cubic-bezier(.2,.9,.25,1.15) (~6 % overshoot). Swap: old word -105 %, new from +105 %, same 4 f. Keep one anchor glyph (dot) fixed. Freq: every keyword.
4. Motion-blur slam. Word/card enters translateX 40 %→0 (or Y) in 3 f; CSS has no directional blur → render 4 ghost copies at −8/−16/−24/−32 % of travel, opacity .5/.3/.15/.08, plus scaleX 1.15→1, filter blur(4px)→0. Freq: 1 per sentence max.
5. Implode → dot → next scene (match cut). .cam scale 1→0.15 + rotate −5° + blur 0→8 px in 5 f easeInCubic toward the anchor element; hold 3-4 f on the anchor; next scene grows out of it. Freq: section changes.
6. Shared-element morph. Logo square → app window, button → wipe, dot → notification pill. FLIP: element scale/translate from old rect to new rect in 8-10 f easeInOutExpo, border-radius interpolated; red accent persists. Freq: 1-2 per video.
7. 2D → 3D tilt reveal. On a UI/list/chart: .cam rotateX 0→50°, rotateZ 0→−15°, scale 1→0.85 in 15 f easeInOutCubic; truck translateX/Y 5-8 % over 60 f linear while in 3D; items drop in (translateZ 200 px→0, blur 6→0, shadow grows) stagger 3-4 f; untilt 15 f. Freq: 1 per video.
8. Rack focus push. Background layer: scale 1→1.15, blur 0→8 px; foreground card translateY 40 px→0, scale 0.96→1, stays sharp; 8 f easeOutCubic. Freq: when a notification/card appears over context.
9. Counter + data build. Number: easeInOutCubic over 60-90 f, tabular-nums, inverse metric counts opposite; donut stroke-dashoffset easeOutCubic 30 f; bars scaleY from bottom, stagger 1-2 f; line chart stroke-dash draw 20 f. Freq: every number.
10. Camera reframe per word. Sentence built word by word; .cam pushes to newest word (scale 1.2-1.3, translate to its centre) in 4 f, holds ~10 f, pulls out to show whole line in 6 f; 2 f ghost-blur on fast moves. Freq: hook sentence.
11. Strike → hard-cut colour slam. Strike line scaleX 0→1 (origin left) in 2 f, hold 10 f, 1 f glitch (2 offset RGB copies ±8 px), hard cut to flat brand-colour frame with one word, static 12-15 f. Freq: 1 per video (the "problem" beat).
12. Infinite-grid pull-out finale. Duplicate the UI tile in a grid; .cam scale 1→0.45 (15 f easeInOut), then 0.45→0.2 + rotateZ 0→−10° over 60 f, end with vertical whip (translateY + blur 12 px, 3 f) into end line. Freq: outro.
13. Card stack entrance + karaoke caption. Card: opacity 0→1, scale 1.04→1, blur 4→0, 5 f; slots pre-laid out; one per spoken name. Caption: word colour flips on its timestamp. Stamp: scale 1.6→1, rotate −3°, 3 f + 2 f 1 % shake. Freq: lists.
14. Elastic letter drop. Letters from −120 % Y, 1 f stagger, overshoot 8 %; or scaleX 0.2→1.4→0.9→1 over 12 f for "stretch" words. Freq: rare, emphasis only.
15. Glitch slice transition. 4-6 f: 3-5 horizontal clip-path bands offset ±40 px, RGB-split copies (mix-blend-mode:screen) ±8 px, flash of previous scenes 2 f each. Freq: max 1.
16. Skewed gradient band wipe. Parallelogram skewY(−8°) with drifting radial gradient enters from right in 4 f; letters stagger 2 f, each from +15 % y, opacity .3→1. Freq: title cards.

## Why it feels alive
- The camera never stops: every hold has a 3-10 % push or drift; static frames exist only as deliberate 10-15 f "beats".
- Continuity anchors: one dot/accent survives every transition (end-handle → i-dot → button → wipe → now-line). Transitions come out of an element, not out of a fade.
- Extreme speed contrast: entrances 2-5 f with smear, then long eased holds; scale moves done in log space.
- Fake depth: perspective tilt, parallax drift, background defocus while foreground is sharp, layered shadows.
- Rhythm: a new word/beat every 6-8 f in hype sections, one per spoken word in documentary sections; type itself keeps moving (width axis, tracking, marquee).
