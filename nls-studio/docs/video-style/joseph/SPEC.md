# Joseph | Video Editing — complete style spec (rebuild target)

Status: measured 2026-11-16 from three videos via in-browser frame grabs (1080p30 source, canvas pixel sampling).
Audio could NOT be measured (WebAudio returned silence in the embedded player), so section 8 is built from what he
says, not from measurement. Everything else marked **[measured]**, **[stated]** (he says it on camera / shows it in his
written guide) or **[guess]** (my best estimate, verify before treating as exact).

Sources

| ID | Video | Length | Finished edit inside it |
|---|---|---|---|
| V1 | "I Trained Claude to Edit Like Iman Gadzhi! (Complete Guide)" — UH4l4QjHDOQ | 20:03 | 0:00–0:07 teaser, 17:50–19:01 (AI-generated Iman edit, landscape) |
| V2 | "How to Edit VIRAL Instagram Reels Using Opus 5.5! (New Style in 2026)" — 5UnK3c-nlIs | 17:16 | 13:42–14:31 (his own reel, portrait 9:16) |
| V3 | "How to Edit VIRAL Talking Head Videos Using ONLY Claude! (New Minimal Style)" — g9xoKm5DEeU | 20:57 | 17:53–18:52 (Arthur Brooks reel, portrait 9:16) |

Full transcripts: `transcript-v1-iman.txt`, `transcript-v2-reels.txt`, `transcript-v3-minimal.txt` (this folder).
Frame sheets used for every number below: `frames/` (file names = video + section, timestamps burned into each cell).

Important framing: Joseph shows **three related looks**. They share one grammar (word-by-word blur-pop captions,
sans + italic-serif accent, one accent colour, blur transitions, reframed A-roll, lower-half UI over a darkened/blurred
background, half-screen and full-screen scenes). Pick one look per video:

- **Look A "Minimal talking head" (landscape)** — how his own V3 is edited. Dark A-roll, Inter + Playfair Italic in sky blue
  `#35B5FD`, small lower captions, side layouts, slate 3D-grid chapter boards. Best fit for German landscape talking heads.
- **Look B "Viral reel" (portrait)** — his V2 reel. Blue-graded A-roll, cobalt accent `#3472EB`, Playfair-style bold italic
  accent words, lower-half UI, half-screen (top white paper / bottom A-roll), full-screen white-paper scenes.
- **Look C "Arthur Brooks minimal" (portrait)** — V3 reel. Mixed-size centered caption stacks, paper textures, cobalt
  `#1B4CE9` backgrounds, paintings, line+text, graph with blue ball.
- (Look D "Iman" — V1's own intro: chapter numbers 01/02/03, glowing chapter bar, star chapter card. Use its chapter
  devices inside Look A for long landscape videos.)

---

## 1. Every rule he states (numbered)

### 1.1 Planning
1. **[stated V1]** Intro and body are planned completely differently. The intro carries **2–5× the animations**: on average
   **4–10 visuals per minute** in the intro, **~2 animations per minute** in the body (Iman long-form).
2. **[stated V1]** Animations are never placed randomly. In the **intro** five statement types always get animated:
   (a) claims and concepts, (b) numbers, (c) chapter transitions, (d) promises and open loops, (e) autobiographical proof.
3. **[stated V1]** In the **body** four statement types get animated: (a) new information, (b) numbers,
   (c) right after long, dry explanations "to re-stimulate the viewer", (d) proof.
4. **[stated V1]** Every time a chapter is mentioned, **the same chapter animation is reused** so the viewer can follow the storyline.
5. **[stated V1]** Planning workflow: for each script line extract the main subject, decide "animation yes/no", decide what it shows.
   His AI plan for a ~70 s Iman segment = 10 animations: 1 chapter reveal, 4 chapter references, 3 illustrations, 2 dynamic designs.
6. **[stated V3]** Open on A-roll **with captions** first "so the viewer connects with the speaker before anything happens on screen".
7. **[stated V3]** "Whenever the speaker **announces** a new item we stay on his face. Whenever he **describes** it, we **show** it."
8. **[stated V3]** First visual must be strong enough to hook (his pick: a graph that climbs one step per spoken "up").
9. **[stated V3]** When a new type/point starts, go back to A-roll with captions ("the viewer needs to see his face again").
10. **[stated V3]** Long claim → keep A-roll for the first half, switch to the graphic midway through.
11. **[stated V3]** Describing a person → "character callout" animation. Telling a personal story → object callout with photos of him.
    Story/feeling → B-roll. Final big point → line-and-text through the key words. Ending → text-centric quote scene.
12. **[stated V3]** Balance: "every scene is balanced and the video flows" — alternate A-roll / graphic, never stack two
    similar scene types in a row. **[measured]** In both reels no two full-screen scenes are adjacent; A-roll sits between.
13. **[stated V2]** Four scene types for every script line: **Captions** (speaker + text), **Captions + UI** (text + small
    animation in the lower half), **Half screen** (animation top half, speaker bottom half), **Full screen** (animation takes over).
14. **[stated V2]** Planning page: pick accent colour, two fonts, font colours at the top; script lines left, plan box right.
15. **[stated V2/V3]** Cutting: word-level transcript, remove every silence and every bad take (repeated sentence → keep last).
    Padding around cuts: **20 ms (V2)**, **30 ms (V3)**.
16. **[stated V3]** First draft is "60–70 % of the way"; always do a revision pass (his 6 revisions: text design of first scene,
    a rough cut between two animations, paint texture too heavy / not moving with the animation, a bad cut, a scene that needed
    to stay longer, missing quotation marks).

### 1.2 Hook rules **[stated V2, his written guide "Hook — how are hooks edited in the Viral Talking Head Style"]**
17. The speaker is **always on screen** in the hook ("so the viewer can decide if they know / want to watch the speaker").
18. Subtitles sit in the **lower half**.
19. A sans font for regular text; **a bolder font + colour + glow** for the special word; sometimes a script font for it.
20. "Hook messaging": the editor asks "what is the one thing that makes the viewer want to watch?" and **highlights that one word**
    (examples on his board: a scary term "Gap Between", the topic "social media", the audience desire "growth", an
    attractive number "$100,000", a negative term "steal").
21. His reel hook: normal captions, the key phrase ("three mistakes") in accent blue, plus a UI of three numbered circles.

### 1.3 Design rules
22. **[stated V1] Colour 60-30-10**: accent colour is taken **from the recording** (whatever accent colour is in the set).
    From it derive a **darker variant** and a **lighter variant** (red → deep dark red-grey + light warm white).
    Scene = **60 % dark variant, 30 % light variant, 10 % vibrant accent**. Same combination in every scene.
23. **[stated V2 guide] 3-tone palette**: black, white and one special colour.
24. **[stated V2 guide] Text colour**: "simple white for the modern sans text **(F3F3F3)**, not white all the way, just slightly warm";
    a **vibrant accent colour** for the script/special words.
25. **[stated V2 guide] Texts**: use gradients with a **very light difference** for the main text colour.
26. **[stated V2 guide] Objects**: casted shadows + textures on objects.
27. **[stated V2 guide] Backgrounds**: gradients + textures + casted shadows. Minimal-animation background =
    "generally white colour (warm or cold), light thin grid (grey), casted shadow overlay (light)".
28. **[stated V2] Three object rules**: (1) **one main object in the centre** ("main zone"), (2) **supporting elements on the edges**,
    (3) **depth elements around the outside**. Board shows the main zone as the middle third of a 3×3 grid; "Person is the main
    focus → person in main zone"; "Object is main focus → object in main zone + text on top"; "Text is main focus → text in main
    zone + object on the right for emphasis".
29. **[stated V2] Four animation types**: text-centric, person-centric, object-centric, graphic-centric (charts, UIs).
30. **[stated V2] On-screen animation rules**: (1) the background behind it **darkens and blurs**, (2) the animation sits in the
    **lower half** of the screen.
31. **[stated V2 reel content]** Make every element **25 % smaller** than your first instinct ("huge icons and huge shape layers
    scream beginner"). Less is more: reserve effects for what must grab attention. Use dull colours (dull blues, dull greens),
    avoid harsh black `#000`, harsh white `#FFF`, bright red.
32. **[stated V1] Four Iman design types**: on-screen animations (bottom-of-screen text + icon, side-by-side objects, UI/graph with
    text at bottom, graphic on one side / speaker on the other, lower-thirds UI); UI animations (full screen: text-focus scene with
    one word highlighted or underlined, two-object comparison, one object + text, complex shape geometry); illustrated scenes
    (single character, environment, characters + text, "mysterious" concept art); 3D scenes (rare, only for maximum focus).

### 1.4 Caption rules
33. **[stated V3]** Two fonts: a simple sans (Inter) for main text, a script/serif (Playfair Display Italic) for special words.
34. **[stated V3]** A caption line is **usually 5 words or less** (portrait look C). Pick the most important word(s), make them
    **bold** (bold sans or bold serif) and **centred**; place the other words **smaller in the gaps above or below**.
35. **[stated V2 guide]** The sans font must have many weights (thin / medium / black) so you can vary them. The script font is
    **always the opposite weight** of the sans (bold script if sans is light and vice versa).
    For that edit: sans **Creato Display**, script **Apple Garamond** (free substitutes: Creato Display is free; Garamond →
    EB Garamond Italic / Cormorant Garamond Italic).
36. **[stated V2 guide]** Placement: lower third, **centre aligned** unless a special text design is intended.
37. **[stated V2 guide]** Keep text **smaller than normal** ("makes the design look higher quality"); scale a word up only to drag
    attention to it.
38. **[stated V2 guide]** Effects: **glow** on the special (script) words; **light drop shadow** on normal words.
39. **[stated V2 guide]** Animation: **word-by-word pop-up** — each word rises from slightly under its position, fades in, with a
    very light blur — "the trick is to smoothly animate" — **total text animation never longer than 1.5 s**.
40. **[stated V1]** Iman text: word-by-word pop-up + blur + fade-in, sequential.

### 1.5 Animation rules **[stated V1]**
41. Text: word-by-word pop-up blur fade-in, sequential.
42. Icons: simple pop-up fade-in, quick and smooth.
43. UI: pop-up fade-in that **starts fast and ends slow** (ease-out); elements animate in **sequentially, certain elements always first**.
44. Camera: illustrated scenes always have a **slow zoom-in or pan** "that keeps the scene active"; characters interact with the
    environment. Illustrated pan "starts quick and zooms out". UI scenes: "cinematic zoom-in".
45. **[stated V3]** Paintings get a **quick camera slide-in** reveal. Line scenes: **camera tracks the line**. Graph scenes: camera
    follows the blue ball. Zig-zag line: camera pans to reveal objects on both sides.

### 1.6 Sound rules — see section 8.

---

## 2. Pacing of his finished edits

| Edit | Window | Scene changes | Graphic scenes | Graphics / min | Avg graphic length | A-roll share |
|---|---|---|---|---|---|---|
| V2 reel (Look B) **[measured]** | 822.5–872.0 s (49.5 s) | 12 hard scene changes + A-roll reframes | 3 full-screen (4.8 / 3.8 / 6.6 s), 3 half-screen (7.0 / 2.8 / 3.8 s), 6 lower-half UIs on A-roll (hook circles 3.5 s, slider 2.7 s, chapter UI ×4: 2.0 / 3.4 / 2.6 / 5.7 s) | ≈14.5 incl. UIs, ≈7.3 full+half only | full/half 4.8 s, UI ≈3.3 s | ≈50 % (always with captions + often UI) |
| V3 reel (Look C) **[measured]** | 1073–1133 s (60 s) | ≈22 | ≈13 graphic scenes (graph 4 s, paintings 1–2 s each, line 2 s, centre illustration 5 s, spiral 3+ s, B-roll 3 s, photo callouts 2–3 s, blue illustration 4 s, quote 3 s, line-and-text 4 s) | ≈13 | ≈2.8 s | ≈40 % |
| V1 own intro (Look D) **[measured]** | 0–60 s | ≈30 (incl. A-roll reframes every 1.3–2.5 s) | 5 sequences: card-on-floor montage 3.4 s, strike-through list 3.4 s, 01/02/03 chapters 6.2 s, chapter-overview montage 16.4 s (b-roll cut every 0.4–0.7 s under a persistent chapter bar), star chapter card 2.2 s | 5 sequences (≈30 % of the minute is A-roll only) | 6.3 s per sequence | ≈55 % |
| V3 own (Look A) **[measured]** | 72–135 s explainer part | 22 hard cuts in 63 s | – | – | – | – |
| V3 own (Look A) talking-head stretch **[measured]** | 340–400 s | visual event every ≈4–5 s (cut/reframe/caption/UI) | 2 lower-half UI sets, 2 side layouts, captions on ~50 % of sentences | ≈4–6 | 3–7 s | ≈75 % |

Rules to implement:
- Landscape long-form (Look A/D): intro (first 60–90 s) **6–10 visuals/min**, body **2–4 visuals/min** (Iman rule: 2/min).
- Portrait reels (Look B/C): **12–15 visual events per minute**, never more than ~5 s of plain A-roll without a caption change,
  UI or reframe; full/half screens **3–7 s**; UIs **2–4 s**.
- A-roll jump-cut reframes every **1.5–4 s** (see section 4).
- Total text animation per caption group ≤ **1.5 s** (45 frames).

---

## 3. Captions

### 3.1 Look A — landscape minimal (his V3 own talking head) **[measured]**
- Font: **Inter Medium/SemiBold** (500–600), sentence case. Accent word: **Playfair Display Italic** (400–500), ≈1.15–1.2× the sans size.
- Size: font-size ≈ **3.4 % of frame height** (≈37 px at 1080p; measured text block 896–939 px incl. descenders).
- Colour: `#FFFFFF`-ish (use `#F3F3F3` per his guide) + soft drop shadow (0 2px 8px rgba(0,0,0,.45)) **[guess on shadow values]**.
  Accent: sky blue **`#35B5FD`** (measured median `#31B9FE` on large text, `#53AEE1` on thin caption strokes) with faint glow.
- Position: centred horizontally (line centre ≈ 49.6 % x), **baseline ≈ 86 % of frame height**. One line, up to ≈12 words
  (≈52 % of frame width); two centred lines when longer (seen at 369–372 s, line 2 at ≈ 88 %).
- Layout: the **whole line is laid out first**, words are revealed in place (left edge never moves).
- Word in: each word starts at ≈50 % opacity, slightly blurred and greyed, and resolves to full white in **3–5 frames
  (0.10–0.15 s)**; trigger = word start time from the transcript. Ease: `power2.out`. y offset ≤ 4 % of text height **[guess]**.
- Accent word in: **left-to-right soft mask wipe with blur** over **10–12 frames (0.35–0.4 s)** (e.g. "scratch" 13.0→13.4 s).
- Exit: caption disappears with a hard cut or a blur dissolve together with the A-roll transition (4–6 frames) **[measured 14.4→14.5]**.
- Which word is accent: **the payoff noun/verb at the end of the line** ("scratch", "minutes", "making", "stunning", "good content", "14 days").
  One accent per line, never two.
- Not every sentence is captioned in Look A: ≈50 % of talking-head sentences carry captions; captions disappear while a
  side-layout headline or lower-half UI is up.

### 3.2 Look A — headline text in side layouts **[measured]**
- "You *won't* need" style: Inter SemiBold ≈ **8.8 % of frame height** (block 337–415 px), accent word Playfair Italic `#31B9FE`.
- Positioned centre of the free half: text centre at x ≈ 28 % (speaker moved right) or ≈ 72 % (speaker moved left); y ≈ 32–38 %.
- Word-by-word: each word opacity 0→1 + blur ≈8 px→0 over **5–6 frames**, words follow speech (≈0.1–0.2 s apart).
- When elements are added below (icons), the whole text block **slides up ≈ 4 % of frame height in 9 frames**, `power2.inOut`.

### 3.3 Look B — portrait reel (V2) **[measured]**
- Sans: small white (Inter / Creato Display Medium) ≈ **1.7 % of frame height** (≈18 px at 1080 tall source, i.e. ≈33 px at 1920 tall).
- Accent phrase: **bold italic high-contrast serif** (closest free: **Playfair Display SemiBold/Bold Italic**) in **`#3472EB`**
  (measured median, highlights `#397DEE`), ≈ **4.5 % of frame height**, with soft blue glow.
- Layout: small sans words sit **left of / above / below** the big accent phrase, e.g. `These` small + `three mistakes` big on one
  baseline, `make your edits look like an amateur.` small on the next line, centred block.
- Position: block centre at y ≈ **52–58 %** of the reel (just below the face, over the chest/mic) on A-roll; on half-screen
  scenes the caption block sits **on the seam** (y ≈ 50–57 %).
- Word in: small words 3–4 frames fade/blur; accent phrase **left-to-right blur wipe over ≈12 frames** ("three mistakes"
  822.5→822.9 s).
- Groups: 2–8 words; a group stays until the next group starts (hard swap), total group in-animation ≤ 1.5 s.

### 3.4 Look C — Arthur Brooks portrait (V3 reel) **[measured]**
- Centered stack at y ≈ **55–62 %** of the reel, max 3 lines. Main word: **Inter ExtraBold/Black** (800–900), lowercase/sentence
  case, ≈ **6 % of frame height**; helper words Inter Regular ≈ **1.8 %**; special word **Playfair Display Bold Italic** ≈ 4 %
  ("psychologically", "San Diego.", "steady.", "life").
- Words in: blur ≈10 px→0 + opacity 0→1 + scale 1.08→1.0 over **6 frames** ("four" 1075.6→1075.8 s).
- When a new line is added the whole stack re-centres vertically (slides up ≈3 % in 4–5 frames).
- Accent colour on dark/A-roll: white; on white paper: cobalt `#0545F0`–`#0068DF`; on blue: white.

---

## 4. Camera on the talking head **[measured]**

- **Jump-cut reframing is the main camera language.** Every cut (sentence/clause boundary) changes framing:
  scale **1.00 / 1.10 / 1.15 / 1.20** and horizontal subject position **≈40 % / 50 % / 60 %** of frame width
  (V3 359.3 s left-third, 360.8 s centre, 362.3 s right, 362.7 s left-wide, 364.5 s centre 1.1×, 366.5 s centre-right 1.15×).
  Never the same framing twice in a row.
- Frequency: landscape every **1.3–2.5 s** in intros (V1 45–56 s), **2–5 s** in body; portrait every **2–4 s**.
- **Emphasis punch-in**: ≈ **1.8–2.0×** close-up on the face (V2 152.5 s, V3 reel 1107–1108 s) for a key sentence, 1–3 s, then back.
- **Within a shot**: slow push-in, ≈ **+3–5 % scale over the shot**, `none`/`sine.inOut` **[guess — visible on V3 0.3→0.6 s
  and V1 50→53 s, not frame-measured]**.
- **Side layout reframe** (Look A): speaker moved to **x ≈ 68 %** with scale **≈1.30–1.35×** when text/icons sit left
  (V3 6–11 s), or to **x ≈ 35 %** when windows/cards sit right (V3 373.5–378 s). The move happens **under a blur**:
  frame enters blurred (≈20 px) and resolves in **5–6 frames** while settling the last ≈2 % of position (`power3.out`).
  Left half gets a **black gradient** (measured pure `#000000` at x 0–600 px, ramping to the set by x ≈ 1000 px).
- **Lower-half UI**: A-roll stays in place but gets **blurred (≈6–10 px) and darkened** (bottom gradient to ≈ `#000` at 85 % alpha)
  while the UI is up (V2 14.4 s, V3 384–387 s).
- **Opening**: first frame blurred + slightly zoomed (scale 1.06, blur ≈25 px) → sharp in **3 frames** (V1 0.00→0.10 s).
  V2 opening: **white silhouette matte** of the speaker on frame 0, fading to 50 % white at 3–6 frames, clear at 9 frames.
- Shakes: none observed. Whip pans: none observed on A-roll.

---

## 5. Motion-graphics catalogue

Times = source video timestamps. Durations in frames @30 fps. Easing names = GSAP.

### 5.1 Chapter numbers "01 02 03" with active column (V1 14.3–20.5 s) **[measured]**
- Trigger: chapter roadmap sentence in the intro ("First … then … finally …").
- Background: near-black `#020B10` at edges with a warm radial lift to `#131217` around the active column; vignette.
- Three numerals centred at 25 % / 50 % / 75 % x, y-centre ≈ 50 %, height ≈ **38 % of frame** (cap height). Font: condensed
  high-contrast Didone (closest free: **Bodoni Moda 700**, horizontally scaled 0.82, or Playfair Display 900 condensed) **[guess]**.
- Inactive numerals: `#CDD7D9` with white outer glow (≈20 px, 40 %).
- Active column: full-height rectangle **`#FCAC36`**, width ≈ **27 % of frame** (x 700–1220 px), soft orange glow outside;
  active numeral dark brown **`#61301E`**.
- Labels under numerals: "UNDERSTANDING / TEACHING / CREATING", bold sans caps, tracking ≈ 0.15 em, ≈ 1.8 % height, white with glow, y ≈ 92 %.
- Two thin vertical white light lines on the column edges (2 px, glow).
- Animation: cut from black. Whole composition rises from below with motion blur and the camera pushes in (scene y +25 %→0, scale
  0.85→1.0, blur 12 px→0, **18 frames**, `expo.out`). Staggered: "01" at f0, column + "02" at f+9 (02 fades 0→1 in 9 frames inside the
  column), "03" at f+21 (opacity 0→1 + blur, 6 frames). Edge light lines **draw top→bottom in 6 frames** at f+21.
  Labels fade with their numeral. After settle: **slow camera drift** (scale −2 %, x drift ≈1 % over 5 s, `none`).
- Exit: hard cut to A-roll.

### 5.2 Chapter bar "CHAPTER 1" with glowing progress line (V1 28.1–44.5 s) **[measured]**
- Persistent overlay while a rapid montage of the chapter's content runs underneath (cuts every **12–20 frames**).
- Underlying footage: **desaturated / greyscale**, darkened, vignette; on light scenes a white-grey frame (`#E8E8E8` paper).
- Overlay (centred): "CHAPTER 1" bold sans caps, tracking ≈ 0.4 em, **orange `#FCAC36`**, ≈ 2.4 % height, at y ≈ **75 %**;
  a horizontal line ≈ **45 % of frame width** at y ≈ **80 %** — white 2 px with glow, a bright lens-flare node in the centre and
  two small dots each side (progress markers); subtitle "UNDERSTANDING THE IMAN GADZHI EDITING STYLE" white caps ≈ 1.5 % at y ≈ 87 %.
- In: text present at f0 with flare node; **line scales X 0→1 from centre in 3–4 frames** (`expo.out`), subtitle fades in over 6 frames.
- Chapter change (34.6 s): line collapses to the centre (scaleX 1→0, 3 frames) + text blurs out; then new line expands and
  "CHAPTER 2" blurs in (≈9 frames total). Background footage blurs in from ≈20 px with a slight scale-down.
- Trigger: the intro roadmap; one bar per chapter promise.

### 5.3 Star chapter card "CHAPTER 1" (V1 56.0–58.2 s) **[measured]**
- Trigger: actual chapter start in the body.
- Background: warm paper **`#E7E3D8`** (subtle texture).
- 4-point star, radial gradient **`#5ECEE6` (core glow) → `#2DA4D2` → `#006091` (edges)**, thin light-blue grid texture inside,
  soft inner glow. Starts small and blurred at centre (≈18 % of frame width) and **scales to cover the frame in 3 frames**
  (`expo.out`), then keeps a **slow push-in** (+6 % over 2 s).
- "CHAPTER" heavy grotesk caps (closest: **Archivo Black / Inter Black**), white→pale-cyan vertical gradient, cyan outer glow,
  ≈ **11 % of frame height**, centred y ≈ 47 %. Letters **rise out of a mask line** (y +60 %→0, blur, 9 frames), number "1" follows
  at +12 frames.
- Subtitle lowercase light rounded sans (closest: **Poppins Light**), white with glow, ≈ 3 %, revealed **word by word**
  (≈4 frames apart, 6 frames each).
- Out: hard cut to A-roll.

### 5.4 Grey numbered tiles 1-2-3 (V1 40 s, 3:10–4:20) **[measured]**
- White/light-grey background (`#F2F2F2`→`#FFFFFF`), tiles = rounded squares `#D9D9D9`, numerals `#A6A6A6` heavy sans.
- Vertical stack variant (40 s): three small tiles centre-left, the chapter bar persists below.
- Big variant (3:10+): very large grey numeral tile (≈45 % height) left, content card right (video card with **2 px blue stroke
  `#1E90FF`**, 4 px radius). A **thick red swoosh band** (`#D90000`-ish) sweeps across the row of tiles "1 2 3 4" for the overview.
- In: tiles pop (scale 0.9→1, opacity, 6 frames, stagger 4 frames) **[guess on timing]**.

### 5.5 Card-on-a-3D-floor montage (V1 4.1–7.4 s) **[measured]**
- Sky/cloud texture floor with thin white grid lines, seen in steep perspective (rotateX ≈ 55°).
- Image card with **white border (≈3 % of card width)** lying on the floor; camera dollies forward/rotates; cards swap
  every **0.5–1.0 s** with hard cuts. Enters from a blur (A-roll blurs out in 3–4 frames, scene sharpens over 9 frames while the
  camera settles, `power3.out`).
- Same floor reused with a card + handwritten list on the right whose items get **red strike-through lines drawn left→right**
  one after another (≈8 frames each) — "no After Effects, no animating frame by frame, no editing software" (V1 10.8–14.2 s).

### 5.6 Explainer white scenes (V1 body) **[measured]**
- Pure white `#FFFFFF`, left card (video/image) with 2 px blue stroke `#1E90FF`, right label in thin geometric sans
  (closest **Poppins Light**), ≈ 3 % height; a black hairline connector curve from the card to a colour swatch.
- 60-30-10 demo: three squares (≈4 % height) — `#7A0000` dark, `#FF0000` accent, `#F7B7BA` light — labels "60 %"/"30 %" above.

### 5.7 Chapter board on a tilted grid plane (V3 14.5–20 s; Look A chapter device) **[measured]**
- Background: vertical gradient **`#2F3E4C` (top) → `#222124` (bottom)**, subtle noise.
- Title "Chapter 1" **Inter SemiBold**, white, ≈ **4.5 % height**, top-centre y ≈ 11 %. Subtitle "The full *minimal* style breakdown"
  Inter Regular ≈ 2 % at y ≈ 19 %, accent word Playfair Italic `#35B5FD`; subtitle words reveal one per ≈3 frames (blur-pop).
- A large panel plane (fill ≈ `#5A5860` at 60 %, thin grid lines) tilted **rotateX ≈ 25°**, holding a zig-zag path of **rounded-square
  thumbnails** (≈12 % height, radius ≈ 18 %), each numbered (small circle badge top-left) with a label under it, connected by
  thin white lines.
- Active item: brighter, **blue outer glow `#35B5FD`**, scale 1.05; inactive items dimmed to ≈40 % brightness.
- Camera: continuous **pan right along the path** (≈8 % of width per second) **[guess on speed]**; highlight steps to the next item
  in sync with each spoken item.
- In: hard cut; title + subtitle word-by-word.

### 5.8 Lower-left "Chapter Two" title over A-roll (V3 468.1–475 s; Look A) **[measured]**
- **Playfair Display Italic** (SemiBold), white, ≈ **7.4 % of frame height**, left x ≈ 5.5 %, cap top y ≈ 75 %.
- In: **outline stroke draw-on** (1.5 px white stroke, letters drawn left→right) over **9 frames**, outline hold 9 frames,
  then **fill white** over 6 frames. A hand-drawn, slightly curved **underline in `#3CA7E8`** draws left→right (≈ 9 frames) at y ≈ 83 %.
- Subtitle ("How to Train Claude") **Inter Medium**, white, ≈ 3.1 %, y ≈ 89 %, fades/blur-pops in 6 frames after the fill.
- Coincides with a **punch-in reframe cut** on the A-roll. Holds ≈5 s. Out: fade 6 frames **[guess]**.

### 5.9 Side layout: headline + icons (V3 5.6–11.5 s; Look A) **[measured]**
- Speaker reframed right (5.3 §4). Left half: headline (§3.2), then **app-icon tiles** (rounded squares ≈ **14 % of frame height**,
  radius ≈ 22 %, real app icons) with **labels** in Inter Medium ≈ 2.3 %, light grey `#D8D8D8`, 2 tiles side by side, gap ≈ 4 % width.
- Icon in: opacity 0→1 + blur 8→0 + scale 0.92→1 **[scale guess]** in **3–4 frames**, stagger **3–4 frames**, `power2.out`.
- When icons arrive the headline block slides up (§3.2).
- Next beat ("The *only* thing you need is"): previous icons shrink/dim to small grey tiles at the top (≈8 % height, 50 % opacity),
  new text + one new icon appear below (V3 10–11 s).

### 5.10 Lower-half icon row over blurred A-roll (V3 381.9–388 s; Look A "Captions + UI") **[measured]**
- White rounded-square tiles (≈ 9 % height, radius 20 %, `#FFFFFF`, soft shadow) with **blue line icons `#2E9BF0`**,
  labels white Inter Medium ≈ 2.4 % below. Row centred, y ≈ 74 % (tiles), labels ≈ 85 %.
- Each tile pops when its word is spoken: **2–3 frames** opacity/blur in (very fast), stagger = speech.
- A-roll behind: blur ≈ 6 px + darken (bottom gradient).

### 5.11 Floating app windows (V3 373.4–379.5 s) **[measured]**
- Speaker reframed left (x ≈ 35 %). Right half: 3–4 **macOS-style windows** (title bar with red/yellow/green dots, white bar)
  containing greyscale video thumbnails, overlapping at different depths; far ones blurred (depth of field), ≈ 22 % height each.
- In: first window already there when the blurred A-roll resolves (5 frames); others fade/blur in **staggered ≈ 6–9 frames**,
  slight upward drift **[guess]**. Out: whole frame blurs (4 frames) back to normal A-roll.

### 5.12 Pills "Faster · Cheaper · Better" (V2 14.4–17 s) **[measured]**
- Lower third (y ≈ 85 %), centred row. Pill: dark fill `#0B1A2A` ≈ 80 %, **2 px stroke `#3A8FE8`**, small blue dot left, white Inter
  SemiBold ≈ 3 % height. A-roll lower half blurred + darkened.
- Active pill **scale 1.15**, previous pills scale back to 1.0 and dim (≈ 70 %). New pill enters blurred at scale 1.25 → 1.15 in
  **5–6 frames**, `power3.out`.

### 5.13 Full-screen kinetic word scene (V2 7.5–11 s) **[measured]**
- Background: dark navy with **blue light glow** from top and sides (`#000820` → `#0A2AA0` edges), vignette.
- Text: rounded heavy sans, light-grey/blue-white `#C8D2F0`, centred, ≈ 6 % height; words blur in sequentially; previous phrase
  blurs out. **[font guess: "Inter Display"/"Creato Display" Bold]**

### 5.14 Logo card with bottom glow (V2 12–14 s) **[measured]**
- Dark card (`#141414`, ≈ 45 % width, 16:9) centred on the navy glow background, **blue light leak along the bottom edge**
  (cyan `#57C8FF` haze, grain). Logo/wordmark centred, white, small (≈ 3 % height).

### 5.15 Phone-wall showcase (V3 0.7–5.5 s, V2 18–23 s) **[measured]**
- Wall of dimmed (≈30 %) greyscale thumbnails as background, 3 portrait cards in front (centre card larger, ≈ 70 % height,
  sides ≈ 55 %), radius ≈ 6 %, soft shadow. Side cards enter blurred and sharpen in 3 frames. Exit: blur-out + slight scale-down
  (4 frames) into the next blurred A-roll.

### 5.16 Hook UI: numbered circles (V2 reel 822.5–826 s; Look B) **[measured]**
- Dark translucent pill panel (`#1A1A1A` ≈ 70 %, radius full, ≈ 46 % reel width, ≈ 5 % height) at y ≈ 63 %.
- Three circles (≈ 3.5 % reel width) with **red outline `#E0605C`** (measured antialiased `#D0605C`) and red numerals, connected by
  thin red lines. Appear **left→right, 6 frames apart**, each 4 frames (opacity + scale 0.8→1), connecting line draws 4 frames.
- Chapter variant (828.8 s+): same panel, circles grey outline `#8A8A8A`; on "Number 1" the circle **fills white with dark numeral**
  (scale pulse 1→1.15→1 over 6 frames, `back.out(2)`); below: "Number 1:" white small + chapter title in the accent italic
  (`#3472EB`). Reused for every chapter and at the end all three fill (recap).

### 5.17 Slider beginner → professional (V2 826–828.7 s) **[measured]**
- Dark panel like 5.16 at y ≈ 63 %, labels "Beginner" left / "Professional" right (Inter ≈ 1.2 %), track grey, knob white circle.
- A cursor drags the knob left→right over **≈ 1.0 s** (`power2.inOut`), filled track turns accent blue `#3472EB`.
- A-roll is punched in on the face during this beat.

### 5.18 Half-screen (V2 835.6–842.6 s; Look B) **[measured]**
- Transition: the A-roll **slides down from 0 % to 50 % of the frame in 8 frames** (`expo.out`), revealing a white-paper top half.
  The A-roll inside its half is reframed so the face is centred in the lower half.
- Top half: warm paper `#F8F4F0` (centre) → `#DDE0E2` (corners) with thin grey grid (`#E5E5E5`, ≈ 4 % cell) and soft
  casted-shadow overlay; one main object (e.g. white rounded tile ≈ 40 % width with blue gradient play icon `#1E6BFF`→`#3D8BFF`,
  soft long shadow). Object pops at **scale 1.25 → 1.0** with overshoot when the beat demands ("make it 25 % smaller").
- Caption block sits on the seam (y ≈ 50–57 %).
- Variants seen: loading bar with one lit segment (846–849 s), colour swatches "harsh black / harsh white / bright red"
  (856–859 s; rounded squares ≈ 22 % width, labels tiny caps).

### 5.19 Full-screen white-paper scenes (V2 830.8–835.6, 849–852.8, 859.2–865.8 s) **[measured]**
- Same paper background as 5.18 full-frame, grid + soft vignette shadow.
- Text: small Inter + big accent italic `#3472EB` (≈ 5 % height) top or middle.
- Objects: photo cards with white border and soft drop shadow, tilted slightly (≈ 3–6°), placed by the three object rules
  (main object centre, supporting cards on edges, depth/blurred elements outside).
- Camera **tracks the text being written** (first top-left, then bottom-right) — slow pan + push (≈ 6 % over 4 s, `sine.inOut`) **[guess on values]**.
- Eyeball scene (849–852.8): photoreal eye centre (≈ 45 % width), UI cards (timeline, waveform "SOUND FX") orbiting / sliding in
  at the edges, thin circular ring around the eye, text top ("Reserve your *visual effects*").
- Luxury-logo scene (859–865.8): small white logo chips (Tiffany, Rolex, Chanel, Dior, Cartier, Prada, LV…) **orbiting in a circle**
  around centre text ("Luxurious brands always use *dull colors*"), then fade out while new text writes ("Duller colors always look
  *more high-end.*").

### 5.20 Look C scenes (V3 reel) **[measured]**
- **Graph** (1078–1081): flat dark textured bg `#101010`–`#1E1E1E` with faint horizontal lines; thin white axes; line drawn as a
  white stroke led by a **blue glowing ball** (`#1E6BFF`, ≈ 2 % width); the line **steps up once per spoken "up"**; camera follows
  the ball (pans up-right). Text top-right stack ("there's *linears* who just kind of").
- **Line + text** (1091–1092, 1127–1130): accent line (black bg: white line with blue ball; white bg: thick cobalt arc `#0068DF`,
  ≈ 2.5 % stroke) that runs into the text, is interrupted by it, and continues; camera tracks the line end.
- **Paintings** (1087–1089, 1093–1094): full-bleed classical painting with paper/paint texture, darkened edges; small sans + big
  Playfair Italic text placed beside the main subject; quick camera slide-in (≈ 6 % in 9 frames, `power3.out`) then slow drift.
- **Centre illustration** (1095–1099): white paper `#F4F1F4` (vignette `#C3BFCB`), figure in rough painted **cobalt** texture
  occupying lower half, bleeding up; text stacked around.
- **Spiral** (1101–1103): cobalt spiral line drawn from centre outwards, text top + bottom.
- **Blue background scenes** (1119–1126): cobalt `#1B4CE9` centre → `#061981` edges (vignette), halftone/noisy texture;
  duotone portrait illustration with a thin circle halo; text-centric quote with “ ” marks, Inter ExtraBold + Playfair Italic.
- **Photo callouts** (1109–1114): old photos with white border, slight tilt, on white paper; text above/below.

### 5.21 Card swap / montage rules (all looks)
- Under persistent overlays, b-roll cuts every 12–20 frames.
- Cards/elements never all appear at once: main element first, supporting elements +4–9 frames, depth elements last.

---

## 6. Transitions **[measured]**

| Transition | Where | Recipe |
|---|---|---|
| **Blur-dissolve cut** (default A-roll ↔ graphic) | V1 3.95–4.4 s, V3 5.5–5.8 s, 373.3–373.5 s | Outgoing: gaussian blur 0→20 px + scale +3–5 % over **3–4 frames** (`power2.in`). Hard cut. Incoming: starts at blur ≈20 px (+ scale +5 % or offset) and sharpens over **5–9 frames** (`power3.out`). No crossfade of the two images. |
| **Hard cut** | chapter cards, chapter numbers, half→A-roll, most portrait scene changes | plain cut on a word boundary. |
| **Slide split** | A-roll → half-screen (V2 835.6 s) | A-roll panel translateY 0→50 % in 8 frames `expo.out`, top half revealed underneath. |
| **Overlay collapse/expand** | chapter bar change (V1 34.6 s) | line scaleX 1→0 (3 f) → content blur swap → scaleX 0→1 (3–4 f). |
| **Zoom-scale-in** | star chapter card | shape scales from 0.35→1.0 in 3 frames, then slow push. |
| **White silhouette flash** | V2 0.0–0.3 s (video open) | speaker matte filled white 100 % → 50 % → 0 over 9 frames. |
| Whip / flash / glitch | – | **not used**. |

---

## 7. Colour and look **[measured unless noted]**

- **A-roll grade (his set, V1/V3)**: dark, low-key; black slatted wall with **teal/cyan accent light** (`#0A3A4A`–`#1FA8D8` stripes),
  warm skin, crushed blacks (`#020B10`–`#0B0F14`), soft contrast; vignette. V2 reel grade: **blue backdrop** (`#0A182A` top →
  `#072E5B` mid) with warm skin, **heavy bottom-to-black gradient** over the lower 45 % for caption legibility.
- **Accent colours**: Look A sky blue `#35B5FD`; Look B cobalt `#3472EB`; Look C cobalt `#1B4CE9` / line `#0068DF`;
  Look D orange `#FCAC36` (chapters) and cyan star `#2DA4D2`. Red `#E0605C` only for "mistakes" UI.
- **Backgrounds**: dark slate gradient `#2F3E4C → #222124` (Look A boards); navy glow (Look B dark scenes); warm paper
  `#F8F4F0` → `#DDE0E2` with grid `#E5E5E5` (Look B light scenes); paper `#F4F1F4` / black `#101010` / cobalt `#1B4CE9` (Look C);
  cream `#E7E3D8` (V1 star card); near-black `#020B10` (V1 numerals).
- **Text white**: `#F3F3F3` (stated) — measured pure `#FFFFFF` on captions; use `#F3F3F3`→`#FFFFFF` light vertical gradient (rule 25).
- **Glows**: accent words get a soft same-colour glow (≈ 12–20 px, 35–50 %); chapter numerals/lines white glow; active UI items
  accent outer glow.
- **Shadows**: objects on paper get soft long casted shadows (down-right, large blur, ≈ 15–20 % black) **[values guess]**.
- **Textures**: paper grain, light grid, halftone on blue scenes, painted/rough cloth textures on illustrations (Look C).

---

## 8. Sound design (as he describes it — audio not measured)

1. **[stated V2]** Philosophy: "it's all about the **motion**" — every visible movement gets a sound.
2. **[stated V2]** Three families, each with a library list:
   - **Whooshes** — for zooms, movements, transitions. Library: **5 whooshes** (long, short, textured).
   - **Textures** — clicks, pops, UI sounds for **things appearing**. Library: **2–3 mechanical clicks** (short, metallic, retro),
     **2–3 sci-fi** (impacts, clicks, shots), **2–3 UI** (UI click, UI success, UI fail).
   - **Risers & hits** — to **build up and drop anticipation**. Library: **2 risers** (bass riser, metallic riser) + **2 hits**
     (bass hit, heavy hit).
3. **[stated V2]** His guide also defines "how loud they should be and where to place them" (exact dB not shown on screen).
4. **[stated V2]** Music: one track under the whole edit at **−20 dB** (relative to full scale; voice normalised on top).
5. **[stated V3]** Look C sound: cinematic music track, **clicks for text**, **"highlighter" sounds for graphs**, **whooshes for transitions**.
6. **[stated V1]** For the AI-illustrated Iman scenes: "no music, just sound effects" inside the generated clips.
7. Mapping to implement **[derived from 1–5, levels are guesses to verify by ear]**:
   | Visual event | Sound | Level vs voice (voice ≈ −14 LUFS short-term) |
   |---|---|---|
   | blur-dissolve cut, slide split, camera move | short whoosh (aligned so the peak lands on the cut frame) | −12 dB |
   | full-screen scene entrance / big scale-in | long or textured whoosh | −10 dB |
   | each word of an accent phrase / headline word | none (too dense) — one soft click on the accent word only | −18 dB |
   | icon / tile / pill / window pop | UI click or pop (one per element, follow the stagger) | −16 dB |
   | chapter circle fill / chapter card | mechanical click + bass hit | −12 / −10 dB |
   | graph line steps, slider drag | metallic tick per step / UI swipe | −16 dB |
   | hook build (≤ 2 s before the payoff word) | riser ending exactly on the payoff word, then hit | −14 dB → hit −10 dB |
   | music | one bed, ducked under voice | −20 dB (stated) |

---

## 9. Build list (priority order, exact parameters)

P0 — needed for every video
1. **Caption engine `josephCaptions`** (Look A default, Look B/C variants):
   - Layout full line first; words revealed in place. Sans Inter 500 `#F3F3F3`, size 3.4 % H (landscape) / 1.7 % H + 4.5 % accent (portrait B).
   - Word in: `from {opacity:0.0, filter:'blur(6px)', y: '0.25em'}` → `{opacity:1, blur 0, y 0}`, **duration 4 f (0.133 s)**,
     `power2.out`, start = word start (−1 f lead). Group in-animation capped at **45 f** (1.5 s): if speech is faster, compress stagger.
   - Accent word: Playfair Display Italic 500 (A) / 700 (B, C), colour per look, glow `0 0 14px accent@45%`; reveal = mask wipe L→R
     with 10 px feathered edge + blur 8→0, **12 f**, `power2.out`.
   - Position: landscape centre x 50 %, baseline 86 % H, max width 55 % W, 1–2 lines. Portrait B: block centre 55 % H; on half-screen 52 %.
   - Accent choice: highest-information word of the group, one per group; for hooks the "why-watch" word (rule 20).
   - Group swap: hard swap on next group start; at scene transitions the caption rides the blur-dissolve.
2. **A-roll reframer**: per cut choose from presets `{s:1.00,x:50}`, `{s:1.10,x:45}`, `{s:1.15,x:55}`, `{s:1.20,x:50}`, `{s:1.10,x:40}`,
   `{s:1.10,x:60}`; never repeat the previous; emphasis preset `{s:1.9, face-centred}` max once per 30 s; within-shot push +4 %
   linear. Cut cadence: intro 1.3–2.5 s, body 2–5 s, at clause boundaries from the word transcript. Silence cut padding 20–30 ms.
3. **Blur-dissolve transition** (section 6 row 1): out 4 f blur 0→20 px + scale 1→1.04 `power2.in`; in 8 f blur 20→0 + scale 1.05→1
   `power3.out`. Default for every A-roll ↔ graphic change in Look A/D.
4. **Lower-half UI mode** ("Captions + UI"): A-roll blur 8 px + bottom gradient `linear-gradient(to top, rgba(0,0,0,.85) 0%, rgba(0,0,0,0) 55%)`,
   ramp 6 f; UI row at y 74 % (tiles) / labels 85 %; captions hidden while UI is up.
5. **Side layout** (Look A): A-roll → `{s:1.32, x:68 %}` (text left) or `{s:1.25, x:35 %}` (cards right) under a blur-dissolve;
   left/right black gradient covering the free 45 % of the frame; headline Inter 600 8.8 % H + accent Playfair Italic; icons 14 % H.

P1 — chapter system
6. **Lower-left chapter title** (5.8): Playfair Display Italic 600, 7.4 % H, stroke draw-on 9 f → hold 9 f → fill 6 f; underline
   `#3CA7E8` 3 px draw 9 f; subtitle Inter 500 3.1 % H; paired with a punch-in reframe.
7. **Chapter board** (5.7) for long landscape: slate gradient `#2F3E4C→#222124`, tilted grid plane rotateX 25°, numbered thumbnails,
   active glow `#35B5FD`, camera pan along path, title + word-by-word subtitle.
8. **Chapter numbers 01/02/03** (5.1) for roadmap sentences: params as listed (column `#FCAC36`, active numeral `#61301E`, numerals
   `#CDD7D9`, bg `#020B10`), entrance 18 f `expo.out`, stagger 9/21 f, edge light lines 6 f.
9. **Chapter circles UI** (5.16) for portrait: panel at y 63 %, circles fill with `back.out(2)` pulse 6 f; recap fills all three.

P2 — scene library
10. **Half-screen split** (5.18): translateY 0→50 % 8 f `expo.out`; paper `#F8F4F0`→`#DDE0E2`, grid 4 % cell `#E5E5E5`, shadow overlay.
11. **Full-screen paper scene** (5.19) obeying the three object rules; camera push 6 % / 4 s `sine.inOut`; text = small Inter + big accent italic.
12. **Pills row** (5.12), **icon row** (5.10), **floating windows** (5.11), **slider** (5.17), **hook circles** (5.16 red variant).
13. **Graph with blue ball** (5.20) — line steps synced to spoken keywords; camera follows ball.
14. **Line + text** (5.20) — accent line interrupted by text, camera tracks line end.
15. **Star chapter card** (5.3) and **chapter bar** (5.2) for Iman-style intros.
16. **Phone-wall showcase** (5.15) for "here is the result" moments.
17. **Opening**: either 3-frame blur-in (V1) or white silhouette flash 9 f (V2; needs a person matte, e.g. rembg/MediaPipe).

P3 — sound
18. SFX library per rule 2 (5 whooshes, 3 clicks, 3 sci-fi, 3 UI, 2 risers, 2 hits); auto-placement: one sound per visual motion event
    from the scene timeline (table §8.7); music bed −20 dB with ducking.

German adaptation notes **[guess]**: German words are longer — keep landscape caption lines ≤ 9 words / ≤ 55 % width; portrait
groups ≤ 4 words; accent word = the noun carrying the claim (German nouns are capitalised, Playfair Italic handles umlauts).
