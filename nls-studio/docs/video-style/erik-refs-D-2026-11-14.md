# Erik storytelling refs D (2026-11-14, Benya: "sehr clean")

Two of Erik's own TikToks (SnapTik 7708075336033996064, 7707762355496570145), measured frame by frame.
Result: no virtual camera, graphics locked to the screen, hard cuts every 2-2.5 s, movement from the real camera.
Storytelling therefore renders Erik 1:1 (lib/erik.mjs ERIK_11). Just cut keeps its own camera (camera-refs-2026-11-14.md, refs A).

# camref-D: motion graphics and virtual camera in two references

Sources: A = SnapTik…6033996064 (112 s), B = SnapTik…2355496570145 (60 s). Both are 1080x1920 at 60 fps; B-roll plus VO; same creator and design kit.
Method: 2 fps sheets, then 60 fps crops per moment (st/*.jpg), red-ring centroid tracking (redtrack.py), ORB anchored scale curves (curA.txt, curB.txt, motA/B.csv), and 20 ms audio RMS envelopes (env.py) for word onsets.
Frame counts are given at 60 fps (f60). Divide by 2 for 30 fps.
Positions are % of frame (x of 1080, y of 1920).

Representative strips:
- st/A1_in60.jpg: card pop-in, with the caption hidden
- st/A6_in.jpg: SCAM stamp slam
- st/A9_in2.jpg: checklist row slide-in
- st/B6_in.jpg: CTA word pop
- extra: st/A5_sw.jpg (condensed word swap), st/A3_p4.jpg (strike-through)

## Global findings (both videos)
- Virtual camera on the graphics is locked. Graphics are screen-space, with no drift, scale, rotation or parallax while they hold. The A sticker was tracked over 2.5 s: centroid 810.7 to 811.6 px, size constant.
- No virtual camera on the footage either. There are no zoom punches, no added shake, no whip or zoom transitions and no blur. Every transition is a hard cut.
  - Static shots measure flat. B 12.2-15.5 talking head ranges 1.5%. B 50.4-55.3 ranges 2.0-3.6%. A 39.3-41.5 interview ranges 2.0%. A 76.3-79.3 is flat at 102.4% while the checklist holds.
  - All big scale changes are physical camera moves and show parallax: gimbal dolly-in A 94.95-98.03 +77% in 3.07 s (about 25%/s); A 79.25-82.0 phone pushed toward the lens +106%; A 19.5-21.0 +125%; B 7.13-8.82 +92%.
  - Fast handheld pans with motion blur sit at the start of many shots (A 15.0, 30.0; B 10.0, 15.5).
- Footage behind graphics is untouched: no darken, blur or scale, and no solid background. Cards carry their own dark fill.
- Shot length is about 2.0-2.5 s. Graphics often persist across 1-3 cuts (A 4.4-8.4, A 37.9-40.9, A 74-79, B 3.6-7.9, B 11.4-16.4, B 34-38.6, B 49.3-60.2).
- Speech sync: entrances start 0 to +4 f60 after the word onset (audio RMS rise), or land on it.
  - Start just after the onset: PLAN pill +4 f60; PRODUKT row +4; SCAM 0; NEUES AUTO +1; ANLEITUNG 0; STARTKAPITAL B about +2.
  - Land on the onset: 5-STELLIG starts 4 f60 early and lands on the onset.
  - Never ahead by more than 70 ms. Secondary lines follow 0.20-0.30 s later.
- Fonts: Montserrat ExtraBold/Black for all graphic text and for B captions. Anton-style condensed for the A one-word slams. Poppins SemiBold for A captions.
- Colours (sampled):
  - green #21C25D
  - red #ED4244 (X icons, "0,00 €", ring #ED2506, stamp #ED2B2B)
  - card or pill fill #111014 at about 90% opacity
  - row fill #F3F3F3
  - A keyword orange #EF9245
  - B highlight box #D91F4A

## A (story, 112 s)
1. **1.50-4.35, balance card.** "KONTOSTAND 0,00 €", then a counter to "DIESEN MONAT 18.732,00 €".
   - Entrance 1.500-1.667, 10 f60. Scale 0.20, 0.40, 0.54, 0.57, 0.63, 0.87, 0.92, 0.95, 0.99, 1.0, ease-out. Top edge fixed and x-centre fixed (top-centre origin). Opacity reaches 1 by about f4.
   - Counter starts 1.767 and runs 0.80 s with cubic ease-out. Fit 1-(1-x)^3: 0.12, 0.42, 0.645, 0.80, 0.904, 0.963, 0.991, 0.9994 at 0.1 s steps.
   - The label swaps instantly at counter start. The value turns green on the landing frame (about 2.57).
   - Hold is static. Exit is a fade 4.283-4.350 (4 f60), with the cut at 4.400.
   - Layout: card x 15-80%, y 41-58%, radius about 24 px. Label 26 px caps grey; value about 72 px white.
   - The caption is hidden for the card's whole life.
2. **4.52-8.40, bar card.** "18.732 € HEUTE" bar, then "< 1.873 € VOR 1 JAHR".
   - Card fades in at full size, 4.517-4.583 (5 f60). It starts 7 f60 after the cut.
   - Green bar grows scaleY from the bottom 4.600-4.733 (8 f60, near-linear, softening at the end). The value label hard-pops on the landing frame.
   - The second, grey bar is 1/10 of the height. Bar appears 7.40, label 7.50, value 7.55, on the keyword "Zehntel".
   - The card persists across the cut at 6.95. Exit is a fade 8.30-8.40 (about 6 f60); the cut is at 8.50.
   - Layout: card x 15-75%, y 42-62%. The caption stays visible below.
3. **9.07-12.48, word pills.** PLAN, PRODUKT, GELD, then a strike-through and "NUR EIN HANDY".
   - Each pill appears full-opacity and settles about 20 px up (1% H) with scale 1.04 to 1.0 over 4 f60.
   - Pills enter at 9.067, 10.0 and 10.8, each on its word onset. Each lands in its final slot of a pre-centred row.
   - Strike: red line wipes left to right 11.717-11.750 (3 f60), on all pills at once.
   - "NUR EIN HANDY" (white, no pill, about 46 px cap) drops 20 px down into place over 6 f60 from 11.850.
   - Persists across the cut at 10.4. Hard out with the cut at 12.50.
   - Layout: row centred at y 47.8%, pill height about 72 px, gap 17 px; near-black pill, white 34 px caps.
4. **12.50-14.98, meme sticker.** Red ring (#ED2506, about 14 px stroke) with a B/W image, plus a curved red arrow pointing at the subject.
   - Hard in and hard out with the shot cuts. Zero motion.
   - Bounding box x 56-94%, y 54-93.5%; ring diameter about 370 px.
5. **30.43-34.60, one-word slams.** KRYPTO, TRADING, DROPSHIPPING, MIETAUTOS, Anton-style condensed white, about 96 px cap, centred, y 50%, with a soft shadow.
   - Each word: scale 1.18-1.21 to 1.0 over 5 f60 (1.18, 1.10, 1.05, 1.02, 1.0), exponential ease-out, full opacity.
   - Swaps are hard: the old word vanishes on the frame the new one pops. Some swaps sit on cuts (31.3), others mid-shot (32.16, 34.0).
   - Exit is a fade 34.517-34.600 (5 f60). The caption is hidden throughout.
6. **35.52-36.6, SCAM stamp.** Red outline rounded rectangle with "SCAM", rotated about +8°. Size 342 px wide (32% W), centred x 47%, y 50%.
   - Slam: scale 1.80, 1.47, 1.29, 1.14, 1.07, 1.03, 1.01, 1.00 (8 f60, each step halves the remainder). Opacity 0.7 on f1, then 1. Rotation constant.
   - Lands exactly on the loud "Scam" onset (35.52). The caption hides from 35.45. Hard out on the cut.
7. **37.93-40.90, comment bubbles.** "Ich, früher / Fake." then "Alles gekauft." in white TikTok-reply style: avatar circle, grey 28 px line, black 34 px bold line.
   - Slide in from the left: offset -88 px (8% W), then -57, -31, -14, 0 over 8 f60, cubic ease-out, no fade.
   - Second bubble at 38.653 uses the same curve (-95 px, 5-8 f60).
   - Persists across the cuts at 38.3 and 39.3. Exit is a fade 40.80-40.90 (6 f60) while the shot continues.
   - Layout: x 14-43%, y 37.7-44.6%; second bubble directly below.
8. **38.3-39.25, "6" "7" stickers.** Orange numbers with black outline, flanking the face. Hard in and out with the shot.
9. **57.91-59.80, big red number.** "0,00 €" (#ED4244, about 107 px digits, 48% W, centred y 50%).
   - Pop 0.55 to 1.0 plus fade 0 to 1 over 5 f60 (57.913-57.98).
   - Sub-line "2 WOCHEN" (white about 45 px) fades in 2-3 f60 at 58.16, 0.25 s later.
   - Persists across the cut at 58.88. Exit is a fade 59.733-59.80 (4-5 f60). The caption stays.
10. **73.90-79.0, checklist.** Rows: X PRODUKT, X STARTKAPITAL, X VORERFAHRUNG.
    - Row: #F3F3F3 rounded rectangle about 90 px tall, radius about 20, left edge x 17.6%, about 640 px wide, row pitch 113 px; first row y 45%.
    - Red circle X icon about 40 px; black ExtraBold caps 38 px.
    - Each row slides in from x -82 px over 8 f60 with cubic ease-out (offsets -42, -42, -30, -19, -10, 0 in display units). Full opacity from frame 1.
    - Rows land on the onsets: 73.903, 74.503 and 76.4 (just after the cut at 76.25).
    - Persists across the cut. Exit is a fade 78.917-79.0 (6 f60); the cut is at 79.25.
11. **79.71-81.60, "5-STELLIG / IM MONAT".** Green Montserrat Black about 100 px cap, 75% W, centred y 50.6%; "IM MONAT" white 40 px below.
    - Pop 0.41, 0.57, 0.69, 0.78, 0.96, 1.0 with fade, 6 f60, landing on the word onset 79.78.
    - Sub-line fades 79.97-80.04 (5 f60), 0.25 s after.
    - Exit fade 81.533-81.60 (4 f60). The shot (phone pushed to the lens) continues.
12. **84.35-87.25, facecam bubble.** Circular talking-head picture-in-picture, about 475 px diameter, x 56-100%, y about 65-78%, over a screen-recording B-roll.
    - Hard in and out with the cuts; static.
    - The footage under it does a physical push into the monitor (+40% in 0.35 s at 84.75-85.08).

Not graphics:
- 60.3-61.35 is a phone screen recording with a real push banner.
- 22.0 and 64.5 are footage of the phone dashboard.

## B (story, 60 s)
1. **3.617-4.67, balance card.** "KONTOSTAND 0,00 €".
   - Pop-in 8 f60: scale 0.12, 0.24, 0.58, 0.71, 0.82, 0.90, 0.96, 0.98, 1.0, ease-out, top-centre origin. Opacity 0.3 to 1 over the first 4 f60.
   - Layout: card x 16-78%, y 39.5-55%, 636x292 px.
2. **4.675-7.90, counter on the same card.** Label hard-swaps to "30 TAGE · VOM HANDY" on the cut frame.
   - The value counts 0 to 80.000,00 € over 1.51 s with cubic ease-out. Check values: 4.80 = 0.27, 5.0 = 0.55, 5.4 = 0.88, 5.8 = 0.987.
   - Turns green on the landing frame 6.183.
   - The card persists across the cuts at 4.67 and 7.13. Exit fade 7.82-7.90 (5 f60) mid-shot.
3. **11.35-16.42, checklist.** X VORKENNTNISSE, X STARTKAPITAL (about 12.95, on onset 12.92), then a green check on ANGEFANGEN (15.53, on the cut).
   - Same component and slide as A item 10: left edge x 17%, y about 45%.
   - Persists across 3 cuts. Exit fade 16.30-16.42 (7 f60).
4. **21.733-22.82, "NEUES AUTO / FÜR MAMA".** Green Montserrat Black, 900 px wide (83% W), centred y 51%.
   - Pop 0.41, 0.59, 0.80, 0.88, 0.94, 1.0 over 6 f60, with opacity 0.3 to 1 in the first 3 f60. Starts on the onset 21.72.
   - Sub-line 0.1-0.2 s later. Crosses the cut at 22.42. Exit fade 22.72-22.82 (6 f60).
   - The caption is hidden for its duration.
5. **34.02-38.60, clock icon.** White line clock, ring about 240 px (22% W), centre x 47%, y 45%.
   - Hands spin continuously, fast enough to strobe (about 90-180° per 30 fps frame).
   - Fade-in on the cut 34.02-34.14 (7 f60), no scale. Persists across cuts at 36.3, 37.1 and 38.4.
   - Exit fade 38.517-38.60 (5 f60) mid-shot. The caption stays below.
6. **49.287-60.2, CTA "„ANLEITUNG“ / KOMMENTIEREN".** White Montserrat Black, 810 px wide (75% W), centred y 50.6%.
   - Pop 0.35, 0.54, 0.67, 0.81, 0.85, 0.94, 1.0 over 7 f60, with opacity 0.3 to 1 in 3 f60. Starts on the onset 49.28.
   - "KOMMENTIEREN" (white 40 px caps) fades in 49.52-49.59 (5 f60), with no move.
   - Holds to the end across 4 cuts with zero motion. The caption stays visible at y 68%.

## RECIPES (30 fps frames; f30)
R1. **Pop-in (hero number, word, card).**
- Scale from 0.40 (text) or 0.15 (card) to 1.00 over 4 f30. Ease-out cubic; text runs slightly more linear.
- Opacity 0 to 1 over the first 2 f30.
- Origin: centre for text, top-centre for cards. No overshoot, no blur, no rotation, no y-move.
- Start on the word onset (0 to +2 f60 after) or land on it.

R2. **Slam (single word or stamp).**
- Start scale 1.20 (word) or 1.80 (stamp), settling to 1.00 in 3-4 f30.
- Exponential ease-out where each f60 removes about half the remaining delta: s(n) = 1 + (s0 - 1)·0.55^n at 60 fps.
- Opacity is full by f60 #2. Stamp has a fixed +8° tilt.
- Word changes are hard swaps with a fresh slam each time. Hide the caption while slams are on screen.

R3. **Slide row (checklist rows, comment bubbles).**
- x offset -85 px (8% W) to 0 over 4 f30, cubic ease-out. Full opacity from frame 1 (no fade, no mask).
- Rows stack at a 113 px pitch, left edge x 17.5%, first row y 45%.
- Each row enters on its own keyword onset; the stack persists across cuts.

R4. **Secondary line.**
- Second line ("IM MONAT", "2 WOCHEN", "KOMMENTIEREN", "FÜR MAMA") is plain opacity 0 to 1 over 2-3 f30.
- No move, no scale. Delay 6-9 f30 (0.2-0.3 s) after the main line.

R5. **Counter.**
- Count with cubic ease-out over 24 f30 (0.8 s) for small sums or 45 f30 (1.5 s) for big ones, from 0 to the target in German format "18.732,00 €" with tabular figures.
- The label swaps instantly at count start (it can sit on a cut).
- The value flips white to green #21C25D on the landing frame, with no flash or pulse.

R6. **Bar card.**
- Card fades 0 to 1 at full size over 3 f30.
- Bar scaleY 0 to 1 from the bottom over 4 f30, ease-out. The value label hard-pops on the landing frame.
- A comparison bar is added later on its keyword, the same way.

R7. **Strike plus answer.**
- A red 5 px line wipes left to right over 2 f30 across all items at once.
- The answer line then drops from -20 px to 0 over 3 f30, ease-out.

R8. **Exit and camera.**
- Exit is opacity 1 to 0 over 2-3 f30 (67-100 ms), linear, with no scale or move. Otherwise it is a hard out on a shot cut.
- Graphics may cross 1-3 cuts; exits land at least 3 f30 before the next cut, or exactly on it.
- Virtual camera: none. Graphics are locked in screen space with zero drift. Footage gets no digital push, punch, shake or blur, behind graphics or otherwise.
- Motion comes from physical camera moves in the B-roll (dolly-ins of 20-30%/s and fast handheld pans) and hard cuts every 2-2.5 s.
- For Just cut talking heads, the references show no zoom punches either (static shots flat within 2%). The graphics and stickers carry the emphasis.

## CAPTIONS
- Position: a single line centred at y 68%. Phrase chunks of 2-4 words.
- Chunks swap hard on the first word's onset: no pop, fade or word-by-word reveal, and no karaoke progress. Chunks often swap on shot cuts.
- **A style.** Poppins SemiBold or Bold, sentence case with punctuation. White with a soft dark drop shadow, no stroke, no box.
  - Size about 40-42 px font (a chunk is about 29% W).
  - One keyword per chunk in orange #EF9245, coloured from the chunk's first frame.
- **B style.** Montserrat ExtraBold, ALL CAPS, white with a soft shadow, about 36 px font (a chunk is about 47% W).
  - The keyword sits on a solid #D91F4A box with radius about 4 px and padding about 6 px horizontal.
- Captions are hidden while a centred hero word or number graphic is on screen. Examples: A item 1 card, A item 5 slams, A item 6 SCAM, B item 4.
- Captions stay visible under the checklists, the red 0 €, the clock and the CTA.
