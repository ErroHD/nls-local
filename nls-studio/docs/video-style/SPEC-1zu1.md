# SPEC-1zu1: one build spec for the 1:1 rebuilds

Merged 2026-11-07 from `specs/K1-K4, P1-P4, L1-L3, T1, T2, SFX-LIBRARY.md`, `REFERENZEN.md`, `TRAINING-GOAL.md`
and the engine as it stands (`worker/motion/scenes/*.js`, `worker/lib/scenes.mjs`, `cinema.mjs`, `erik.mjs`,
`motion.mjs`). Goal (TRAINING-GOAL): graphics, speeds, captions and sounds of the references rebuilt so that a
side-by-side strip cannot tell them apart, then 2 Storytelling + 2 Just Cut (2x 9:16, 2x 16:9) for Benya (German).

Where the per-reference specs disagree with their own samples, this file follows the samples (fits in §2.5).
Where a reference disagrees with a house rule, the house rule wins and the deviation is listed in §0.2.

## 0. Conventions

### 0.1 Units and tags

- `W`, `H` = output frame width, height. `S` = short side (1080 in both formats). Positions are fractions,
  (0, 0) = top left. "x % H" for a font means font-size unless it says cap height or x-height.
- `t_w` = spoken onset of a word (faster-whisper, about +-50-100 ms). `t_v` = first frame of a visual event.
- SFX offsets are **sound onset minus `t_v`** (negative = sound first), as the references were measured.
- Tags: **[M]** measured in a spec file. **[F]** fitted in this merge from the measured samples (scripts in the
  session scratchpad `spec1zu1/fit*.py`, `sfx_hpf.py`). **[H]** house rule (REFERENZEN §0b, user decisions).
  **[D]** decision of this merge where nothing was measured. **[U]** label from a spec without samples:
  re-measure before tuning to it.
- Status of a scene type: `exists` (1:1 already), `fix` (exists, deviations listed), `building` (in the current
  build list), `proposed` (name proposed here, not yet in a build list), `base` (needs the base video, not the
  transparent overlay), `banned` (house rule).

### 0.2 Deliberate deviations from 1:1 (house rules win)

| Reference does | We do | Why |
| --- | --- | --- |
| Music bed under the voice (K1 about -11 dB, K3 about -14 dB, K4 -10..-15 dB, all P/L) | No music. K2 (no bed) is the audio model | [H] owner: no background music |
| Low booms with energy under 150 Hz, peaking at voice level (K1 +9..+14 dB over voice median RMS) | Same events, same onsets, short `cut_hit_punch` with a 150 Hz high-pass, 8 LU under the voice | [H] TRAINING-GOAL: quiet under the voice, no bass hits |
| Face grids (K1 32.8 s, K2 59.4 s), 2x2 travel grid (K4 27.6 s) | Single-image flash montage at the same cut rate | [H] "Raster" came across badly (REFERENZEN §0b.9) |
| White-card ink `#6C96D3` (K4) | `#5D85C1` (K1) | K4 ink is 2.85:1 on its card, under the 3:1 large-text floor |
| B/W past montage (K4) | Kept, but plain desaturation only: no grain, scratches, flicker, vignette | [H] bans the B/W *film look* and film strips; REFERENZEN §0c adopted "past desaturated" |
| Logos of real apps (P icon cyclers, K2 WIX card) | Only Benya's own logo or logos with permission | [R] no traced third-party logos |
| Emoji (T2 hand) | Stroke icons from `M.IC` | [H] no emoji |
| All-lowercase captions (K2-K4) | German orthography kept by default (nouns capitalised, K1 style); lowercase is a per-video variant | [D] lowercased German nouns read as errors |

---

## 1. Acceptance criteria (side-by-side)

### 1.1 Procedure per effect

1. One fixture per effect, named `ref-<ref>-<effect>` (for example `ref-k1-cards`), in
   `worker/motion/fixtures-ref-<family>.js` (picked up automatically by `worker/lib/overlay-fixtures.mjs`).
   Word times come from the reference's own transcript, so overlay time = reference time.
2. Render at the reference's fps and size:
   `node worker/motion/render-fixture.mjs ref-k1-cards --o landscape --fps 60 --scale 1 --bg "<reference.mp4>" --out <dir>`
   (`--o portrait` for K4; `--fps 30` for K3, K4, L1-L3, T1, T2). Full-frame effects cover the reference completely,
   so any reference pixel that shows through is a geometry error. Overlays on footage (captions, giant words) are
   rendered over a clean plate (`--bg` a still of the same shot before the graphic appears) to avoid double text.
3. Strip: `python -I docs/video-style/tools/compare_strip.py REF.mp4 OURS.mp4 OUT.jpg --from <t_v-0.05> --to <t_v+dur> --every <1/fps> --width 480`
   (one row per frame across the entrance and exit, every 100 ms across the hold).
4. Numbers: sample the same points as the spec (PIL `getpixel` on full-res frames; bbox of pixels with luma > 200
   inside the effect's region; audio onsets by spectral flux on 10 ms hops). Compare with §1.2.
5. Repeat until every row passes. A pass is recorded in `TRAINING-GOAL.md` with the strip path.

### 1.2 Pass thresholds

| ID | Check | Pass |
| --- | --- | --- |
| T1 | First frame, settle frame, last frame, every strobe on/off frame | within +-1 frame at the reference fps (16.7 ms at 60, 33.3 ms at 30) |
| T2 | Hard cuts | no intermediate frame (opacity 0 or 1, never a blend) wherever the reference cuts |
| T3 | Word sync | first frame of each word within +-1 frame of the anchor rule in §2.3, from the same transcript |
| G1 | Position | bbox edges and centre within +-1 % W and +-1 % H (9:16: +-10 px) |
| G2 | Size | cap height, x-height or ink height within +-5 % relative, or +-0.5 % H, whichever is larger |
| G3 | Motion curve | at every sampled frame of an entrance the position is within +-1 % of W or H of the measured series in §3 (the fitted curves in §2.5 stay within 0.2-0.8 %) |
| C1 | Colour | flat fills and text cores dE2000 <= 3 against the measured hex; gradient sample points dE2000 <= 4 |
| C2 | Contrast floor [H] | card and giant text (all large): >= 3:1 and APCA Lc >= 45; small text over footage: >= 4.5:1 and Lc >= 60 with the layered shadow |
| A1 | SFX onset | within +-30 ms of `t_v` + offset in §4 |
| A2 | SFX kind | the mapped file of §4 (bright vs low, short vs long); never a file from the "do not use under voice" list |
| A3 | Levels | each SFX at Mmax = voice - delta (§4.1) +-2 LU; nothing under 150 Hz; master -14 LUFS +-0.5 LU, true peak <= -1 dBTP; no music |
| P1 | Pacing (whole video) | shot changes, card share, SFX density and caption coverage inside the ranges of §5.1 |
| S1 | Safety [H] | no text over the face box; 9:16 text inside x 92-987 / y 279-1531, right edge <= 898 below y 803 and <= 868 below y 1149 |

Determinism: the same fixture and seed render byte-identical frames twice (no `Math.random` at render time).

---

## 2. Global measured rules

### 2.1 Frame grid

- K1, K2, P1-P4 run at 60 fps; K3, K4, L1-L3, T1, T2 at 30 fps (T1 29.97). The overlay renders at the base
  video's fps. All frame-level patterns below are written in 33 ms units, so they read the same at 30 and 60 fps.
  At 25 fps a 33 ms unit becomes one 40 ms frame; prefer 30 or 60 fps footage. [D]
- Every hard cut and every word cut-on is snapped to the frame grid (floor to the frame that contains the time).

### 2.2 Pacing [M]

| Measure | K1 | K2 | K3 | K4 | Rule |
| --- | --- | --- | --- | --- | --- |
| Real shot changes per 10 s | 7.4 | 5.9 | 5.9 | 6.5 | 5.9-7.4; B-roll shot 1.0-1.7 s (past montage about 0.6 s) |
| Mean shot | 1.33 s | 1.7 s | 1.7 s | 1.5 s | Erik's 2-3 s is slower than every reference; the user chose reference density |
| Full-frame cards, share of runtime | 20 % (incl. chapters) | about 15-20 % | about 17 % | 15 % | 14-20 %, cap 22 % (`cardShare` in `cinema.mjs`) |
| Speaker on screen without any insert | - | <= 4 s | - | - | Just Cut: <= 4 s |
| Caption coverage | every frame | every word | every word | every word | 100 % of spoken words, no gap |
| Cuts vs phrases | phrase changes with the cut | - | - | cut on a word onset +-130 ms | B-roll cuts snap to a phrase's first `t_w` |

### 2.3 Caption behaviour (the main layer, every shot) [M]

Common to K1-K4: word by word, each word appears when it is said and stays until the whole phrase is replaced;
1-4 words per phrase (K4 up to 6); one key word per phrase; no box, white ink; phrase exit is a hard replace
(often on the next cut) or the redaction block-out. Three entrance styles exist; pick one per video (seeded) and
keep it for the whole video:

| Style | From | Small word | Key word | Cluster motion | Sizes 16:9 (font-size) |
| --- | --- | --- | --- | --- | --- |
| `slide` | K1 | hard cut-on at `t_w` (0..+40 ms) | at `t_w - 100 ms`, opaque, slides in from +0.09 W, 370 ms `EO25` | optional drift y -0.03 H over 330 ms | small 5.5 % H, key 15 % H (x-height 8 % H) |
| `rise` | K2 | hard cut-on at `t_w` (+0..70 ms) | hard cut-on, same rule | each new cluster rises +0.06 H -> 0 in 250 ms (`EOC` [U]), then creeps up 1 % H per 150 ms until replaced; line stays centre-anchored | small 5 % H, key 13-15 % H |
| `static` | K4, K3 | hard cut-in at `t_w - 60 ms` (K4 mean, range -150..+13) | same | none | K4: small 1.8 % / key 4 % of 1920 (= 5.6 % / 12.5 % of the 612 px band); K3 cine: small 2.4 % H, key 6.5-7 % H with soft dark shadow |

- Layout [M]: K1 small line above, key, optional small line below, left-aligned, small lines indented 0.03 W,
  line-height 0.85-0.9, lines almost touching. K4: small above left-aligned, key, small below **right-aligned to the
  key's right edge**. K3: small words accumulate on one line, then the key word appears big under them.
- Type [M]: heavy neo-grotesk (Neue Haas / Helvetica Now Display look) -> `NInter` opsz 32, weight 800-900,
  tracking -0.04 em, `#FFFFFF`. K4 sets some key words Regular 400 ("because", "million"): allowed per phrase.
  ALL CAPS only for a shouted word (K1 "SUCCESSFUL").
- Emphasis strobe [M] (K1 "serious", "CHASING"): key word visible 33 / hidden 33 / visible 33 / hidden 33 ms, then
  steady, starting `t_w - 120 ms`; measured 2 in 75 s, cap one per 9 s.
- Redaction block-out [M] (K1 0.65, 21.0, 22.5, 55.5 s): every word of the current phrase becomes a solid
  `#FFFFFF` rectangle of its own word box (gap 0.15 em) for 100 ms, then the next phrase appears in place.
- Placeholder bars [M] (K2 0.90 s): before a big word, 3 white bars, each 0.11 W x 0.04 H, gap 0.005 W, row centred
  y 0.43 spanning x 0.53-0.86, visible 100 ms, then the word replaces them. Once per video, in the hook.
- Card words lead their spoken word more than caption words: K1 card words -110..-145 ms, K3 cards -55 ms mean
  (0..-130), chapter cards -80..-150 ms. Rule: **card cut and card words at `t_w - 120 ms`**, chapter card at
  "Nummer" `- 100 ms`, giant words up to -300 ms. [M/D]

### 2.4 Entrances, holds, exits [M]

| Element | Entrance | Hold | Exit |
| --- | --- | --- | --- |
| Caption small word | 1 frame cut-on | until the phrase is replaced | hard replace or 100 ms block-out |
| Caption key word | K1 slide 370 ms / K2 rise 250 ms / strobe 133 ms | phrase length | same |
| Blue/white word card | hard cut; words opaque on their first frame and rise (first +0.08 H in 600 ms, later +0.04 H in 400 ms, `EOQ`) | 570-820 ms (K1), 450-1800 ms (K2), 430-1430 ms (K4) | hard cut, no exit animation |
| Shout word on blue (K2) | hard cut + strobe 4 x 33 ms + rise 0.57 -> 0.50 H in 600 ms `EOC` | 600 ms | hard cut |
| Huge split word (K3) | hard cut + scale 1.12 -> 1.0 in about 300 ms (`EOC` [U]); stressed word flicker 167 ms | 233-333 ms (stressed up to 767 ms) | hard cut to the next card |
| Strike list item (K3) | slide 15-25 % of the frame, `EOC` over about 1.0 s (85 % of the travel in 400-470 ms) | 0.87-1.13 s per item | hard cut |
| Chapter card | hard cut | 634-733 ms | hard cut |
| Giant background word | strobe 133 ms | 1.07-1.2 s | hard cut with the shot |
| Scramble number | letters scramble, locked by 530 ms | about 1.0 s after lock | hard cut |
| Letterbox intro (K1) | bars 13 % H, static to 0.35 s [U before 0.35], retract by 0.80 s with `EI145` | - | - |
| Band intro (K4) | band 184 -> 612 px in 2.0 s with `BAND` | - | - |
| P slam (BUT) | scale 3-4x -> 1.0 in 233-300 ms, expo-out [U] | 330-400 ms | glitch 83-200 ms |
| L end-card name | blur + opacity 300 ms (L1) / 560 ms (L2) / 800 ms (L3), ease-out | 0.9 s alone, 1.3-1.7 s full line | fade 330-360 ms `EIQ` (L3) or blur-out 350 ms (L2) |
| T1 glow word | blur 10-14 px -> 0 in 200 ms, red -> ink done at 300-330 ms | >= 450 ms for a lone last word | hard swap |
| T1 rising word | +8 % H -> rest with overshoot, `RISE_OS` 400 ms | phrase period 634 ms | hard swap |

Rule of the family: the K family never fades and never blurs; every in and out is a cut, motion lives only in the
first 250-600 ms after the cut. Blur and glow appear only in L and T entrances (130-800 ms), never in a hold.

### 2.5 Easing library [F]

The engine's default entrance `M.ein` (expo.out, `cubic-bezier(0.16, 1, 0.3, 1)`) is **too front-loaded** for the
K and L references: on the K1 key slide it runs up to 51 px (2.7 % W) ahead around 100 ms. Use these curves; build each
with `M.bez(...)`. Errors are against the measured samples of the named reference.

| Name | Curve | Fits | Error |
| --- | --- | --- | --- |
| `EO25` | `1 - (1 - x)^2.5` = `cubic-bezier(0.38, 0.94, 0.72, 1.00)` | K1 key slide 0.09 W in 370 ms | max 14 px at 1920 (0.7 % W); easeOutCubic 22 px, expo 51 px |
| `EOC` | easeOutCubic `cubic-bezier(0.33, 1, 0.68, 1)` | K2 shout rise 600 ms (half the travel at 130 ms), K3 strike slides about 1.0 s, L3 icon blur-in 530 ms (rms 0.018) | within the stated checkpoints |
| `EOQ` | easeOutQuad `cubic-bezier(0.5, 1, 0.89, 1)` | K1 card word rise (600 ms for the first word), L1 bubble pop 233 ms (max 0.038), T1 ticker slide 200 ms (70 % at half time) | card rise max 6 px at 1080 |
| `BAND` | `cubic-bezier(0.02, 0.28, 0.35, 0.92)` | K4 band height 184 -> 612 px over 2.0 s | max 3 px (the spec's own `1-(1-x)^2.5` is off by up to 37 px early) |
| `EI145` | `x^1.45` = `cubic-bezier(0.39, 0.08, 1.00, 1.00)` | K1 letterbox retract 0.35 -> 0.80 s (13 -> 9 -> 2 -> 0 % H) | exact on the 3 samples; the spec's "ease-out" label contradicts its samples |
| `RECENTER` | `cubic-bezier(0.56, 0.09, 0.41, 0.97)` over 733 ms (L3); L2 variant `cubic-bezier(0.60, 0.04, 0.43, 0.98)` over 750 ms | end-card line re-centring | max 0.3 % of the travel each (one shared curve would miss by 3.5 %, 17 px) |
| `EIQ` | easeInQuad `cubic-bezier(0.11, 0, 0.5, 0)` | L3 end-card fade-out, 360 ms | max 0.031 |
| `RISE_OS` | `cubic-bezier(0.50, 1.91, 0.66, 1.40)` over 400 ms | T1 rising word: crosses rest at 133 ms, peak 37 % overshoot at 233 ms, rest at 400 ms | exact on 4 samples; spring alternative `M.spring` `[15.5, 0.33]` rms 7 %; the spec's `[11, 0.36]` is too slow (reaches only 66 % at 133 ms) |
| `EXPO` | `cubic-bezier(0.16, 1, 0.3, 1)` (`M.ein`) | only where a spec says expo-out without samples: P slam, T2 glow fly-in 100 ms, L2 name blur-in [U] | - |
| `IOC` | easeInOutCubic (`M.ioc`) | counters (REFERENZEN deedy) | - |

### 2.6 Stagger and rates [M]

| What | Value |
| --- | --- |
| K captions and cards | no fixed stagger: each word at its own `t_w` (rule §2.3) |
| K3 one-word card bursts | 233-333 ms per card, 5-6 cards per burst |
| K4 photo stack | one photo every 167-200 ms |
| K1/K2 strobe bursts | 4 single-frame flashes in 133 ms; 5 cuts x 33 ms; grid montage re-cut every 83 ms for 1.7-1.8 s |
| K3 block-grid transition | about 10 frames at 30 fps (333 ms), tiles live 1-2 frames |
| L claim words | 113 ms (L1), 120 ms (L3), 150 ms (L2) |
| L2 grey -> black card | wave 1: 90 ms/word; wave 2: 100 ms/word, starting 400 ms after wave 1 |
| L bubbles | row A 200 ms, row B 83-100 ms |
| T1 ticker | 133-267 ms per word (speech); phrase period 634 ms, second word +100 ms (+133 for long words) |
| T2 chain pop | 145 ms; list cycler period 733 ms |
| Typewriter | P1/P2/P4 60-67 ms/char, P3 50 ms/char, T2 labels 67-75 ms/char, L1 50 ms/char, L3 58 ms/char average in groups of 2-4 |
| Fast typing | P prompt bar 30 ms/char (P1), P3 caption 11 ms/char, P3 end line 21 ms/char, P burst 3 chars per 60 fps frame |
| Swaps | icon cycler 83-167 ms (median 100-117), logo carousel 233 ms, post montage 100-250 ms, P prompt backdrop about 117 ms |

### 2.7 Palettes [M/F]

Blue / white cards (K family). Gradients fitted to the 9 + 7 full-res K1 samples, CSS radial, sRGB interpolation:

| Card | CSS (16:9 and 9:16, % of the box) | dE2000 at the K1 samples | Ink |
| --- | --- | --- | --- |
| Blue | `radial-gradient(98% 108% at 27% 120%, #5D8DCC 32%, #004AAE 100%)` | max 1.2 | `#FFFFFF` (8.3:1 on the deep blue, 3.4:1 / Lc 67 on the light corner) |
| White | `radial-gradient(68% 122% at 35% 69%, #FFFFFF 44%, #B9CEE8 100%)` | max 3.3, mean 2.3 | `#5D85C1` (3.6:1, Lc 62 on `#F9FAFC`) |

- The current `CARD` gradients in `cinema.js` miss by dE 15.0 (blue, bottom centre) and 8.9 (white, top centre).
- K2-K4 blue cards have a lighter top-left corner than K1 (`#2C6AC3`, `#507FBD`, `#547EB9`); K1 is canonical
  (TRAINING-GOAL compares against K1). Other measured corners stay within dE 2.5 of the K1 fit.
- Other K inks: K2 white-card ink `#0346B6` (8.1:1, a darker variant), K3 `#638FCC` (3.1:1, Lc 56, allowed),
  K4 `#6C96D3` (2.85:1, not allowed). Text on blue: `#FDFDFD`-`#FFFFFF`.
- Strike bar `#F72A26` (K3 median of 22k pixels): 3.95:1 on white, 2.09:1 on blue (decorative bar, kept 1:1).
- Chapter card plate: ink `#121212`, lit paper `#DFC2A5`, deep shadow `#040201`. Black text card `#000000` / `#FDFDFD`.
- K4 photo-stack card: centre `#F4F4F4`-`#FDFDFD`, neutral grey vignette `#6B6B6B`-`#727272`, text black Regular.
- K3 screen card: white `#FDFDFD` centre, corner vignette to `#7C7C7C`.
- P: light ground centre `#E0E0E0`-`#EEEEEE`, corners `#C3C3C3`-`#D2D2D2`, ink `#111111`-`#141414`, reel digits
  `#9A9A9A`-`#A0A0A0`; black `#000000` with ink `#F1F1F1`-`#FFFFFF`; HUD boxes `#C0202A` / `#7A1A1A`; dot fills
  `#C8C8C8`-`#E2E2E2`; glitch blocks magenta `#E0408A`, violet `#6A3CD0`-`#7040E0`, white `#F0F0F0`; neon pink
  `#FF5FB4`, violet `#7A5CFF`-`#8A6CF0`; dark grounds `#110F18`, `#1F1716`, `#191110`; logo light `#F8F8F8`-`#F9F9F9`
  (corners `#DADADA`-`#E4E4E4`) with ink `#0B0B0B`-`#0C0C0C`.
- L: black `#020202`/`#050505`; UI paper `#F6F6F4`; bubbles teal `#49A192`/`#408B7E`, orange `#F19D37`, indigo
  `#6463EE`, violet `#895BF5`, blue `#3C80F6`/`#3878E5`, rust `#C25C26`/`#91451C`, magenta `#A7316D`, red `#EA3F44`,
  green `#5BC479`; end card cream `#F8E7DA` with warm band `#F9BE82`, final `#F8F3F1`, claim `#D3D2D5` (13.5:1);
  L2 peach `#E19C82` -> `#F4E5E1` -> `#F5F3F5`, coral slash `#DB7757`, wheel ground `#0E1114`, "New" `#EBA383`,
  card `#F5F2EB` / vignette `#D6D3CD`, grey word `#C3BDB5`, strike `#E0876A` (word turns `#DEB099`); L3 gold
  `#DFD1B6`/`#FAF4EC` cooling to `#FAF8FA` in 1.5 s.
- T1: ground `#FDFDFD`, ink `#040404`, red `#F30019` (pill `#F30117`, white label 4.35:1). T2: ground `#FFFFFF`, word
  `#0394FF` (3.1:1, large only), glow start `#13FFEF` / halo `#B8F8F8`; icons blue `#1EABF0`/`#2489CD`, orange
  `#F68207`, orange-red `#F44408`, petrol `#0B9ECA`, yellow `#FA9705`/`#FCA311`.

### 2.8 Type scale [M]

16:9 values are % of H (1080). 9:16 full frame uses the same pixel sizes (S-relative, REFERENZEN §6) except where
the house caption rule caps them; 9:16 band layout (K4) uses % of the 612 px band.

| Role | 16:9 | 9:16 full frame | 9:16 band (K4) |
| --- | --- | --- | --- |
| Caption small word | 5-5.5 % H (55-60 px) | 50 px [H cap 34-50 px] | 1.8 % H (34 px) |
| Caption key word | 13-15 % H (140-165 px) | 150 px, fitted to the box, min 64 px | 3.5-4.5 % H (67-86 px); giant number 5 % H |
| K3 cine caption | small 2.4 % H, key 6.5-7 % H | - | - |
| Card phrase (K1) | 17-18 % H (190 px), phrase centre y 0.545 | 150 px | white-card phrase 66 px glyph height |
| Card phrase (K2, lowercase) | 10-12 % H | 110-130 px | - |
| Shout word on card (K2, caps) | cap 17 % H, 60 % W | cap 17 % S | "WELL," cap 3.6 % H (11.4 % band) |
| Scramble word | cap 22-24 % H, 59 % W; labels caps 3 % H | same px | - |
| Chapter "#N" | about 25 % H | same px | - |
| Giant background word | caps 30-35 % H, 85-90 % opacity | caps <= 0.8 S wide | place word 30-35 % of band, 90 % band width |
| Huge split word (K3) | cap 63-70 % H, 85-95 % W, condensed | cap fitted to 0.9 W | - |
| Strike list item | 6 % H, 40-43 % W wide | 65 px | - |
| Serif accent (K3) | 7 % H; label above 2.4 % H | 76 px | - |
| P typewriter | cap 18-21 % H | - | - |
| P slam | cap 60-62 % H, 92-97 % W | - | - |
| P dot-matrix word | x-height 30-42 % H (or ink 50-66 % H) | - | - |
| P small lines | cap 2-5 %, line 6-6.5 % H | - | - |
| L end card | font 5.2-8 % H, line 52-72 % W | - | - |
| L word wheel | font 15 % H, pitch 17.5 % H | - | - |
| T1 word / pill | font 7.5 % H / pill 12 % H x 29 % W | - | - |
| T2 words | 10-14 % H | - | - |

Fonts available in `overlay.html`: `NInter` (variable, opsz), `NAnton` (condensed caps for K3, giant caps),
`NSerif` (Instrument Serif italic for K3 "Absolute", no swash capital). Missing for 1:1: a handwriting face for
the chapter-card title (Mea Culpa or Caveat, OFL), a dot-matrix face for P (Doto, OFL), a rounded heavy face for T2
(Nunito Black, OFL). Self-host them like the others before building those effects.

### 2.9 Positions and safe zones

| Context | Placement [M] |
| --- | --- |
| 16:9, speaker left | cluster centre (0.62-0.70 W, 0.43-0.45 H); K1 cluster box x 0.486-0.788, y 0.344-0.619; K2 line centre (0.70, 0.43) |
| 16:9, speaker right | mirrored: centre (0.30-0.38 W, 0.43-0.45 H) |
| 16:9, centred speaker [D] | side with more free space, box <= 0.26 W wide, or K3 cine style |
| 16:9 on B-roll | the empty part: K1 bottom centre y 0.85 under a back-view subject, left x 0.03-0.35 / y 0.40-0.55; K3 centred x 0.50, y 0.25-0.55 over sky or wall |
| 16:9 full-frame cards | centred; K1 phrase centre (0.50, 0.545); K2 shout word (0.50, 0.50) |
| 9:16 full frame (Benya portrait) [H] | cluster box x 110-868 (758 px), anchor x 489, y 0.62-0.68; one focus point; nothing at y < 279 or > 1531 |
| 9:16 band (K4) | band x 0-1079, y 654-1265 (612 px, centre 960); A-roll cluster right edge x 995, block centre y 900-930; B-roll cluster centred, y 960-1010 |

The current portrait cluster (`cinema.js`, anchor 510, width 820-860 at y 0.66) reaches x 920-940 below y 1149 and
breaks the 868 px limit.

---

## 3. Effects: recipes and scene types

### 3.1 Map

| Effect | Ref | Scene type | File | Status |
| --- | --- | --- | --- | --- |
| Kinetic caption cluster, 3 styles | K1-K4 | `wordCluster` (`caption: true`, `style`) | cinema.js | fix |
| Redaction block-out | K1 | `wordCluster.blockOut` | cinema.js | fix (frequency) |
| Emphasis strobe | K1 | `wordCluster.strobe` | cinema.js | exists |
| Placeholder bars | K2 | `wordCluster.bars` | cinema.js | proposed |
| Blue / white word card | K1, K2, K4 | `colorCard` `blue` / `light` | cinema.js | fix |
| Stepped word pair ("for / free.") | K2 | `colorCard.step` | cinema.js | proposed |
| Karaoke title card | K2 | `colorCard.karaoke` | cinema.js | proposed |
| Black text card | K4 | `colorCard` `black` | cinema.js | proposed |
| Logo card | K2 | `colorCard.logo` | cinema.js | proposed (own logo only) |
| Chapter card "#N" | K1 | `chapterCard` | cinema.js | fix |
| Letterbox intro | K1 | `letterbox` | cinema.js | fix |
| Band layout + band opening | K4 | `letterbox` `variant: 'band'` + base pad | cinema.js + base | proposed |
| Giant background word / place word | K1, K4 | `giantWord` | ref-k.js | building |
| Scramble number | K2 | `scrambleWord` | ref-k.js | building |
| Icon / cut-out tile + phrase | K2 | `iconTile` | ref-k.js | building |
| Shout word card, condensed full card | K2, K4 | `giantCard` | ref-k.js | building |
| Huge split-word burst | K3 | `splitHuge` | ref-k.js | building |
| Red strike list | K3 | `strikeList` | ref-k.js | building |
| Serif word in thin frame + thirds | K3 | `framedSerif` | ref-k.js | building |
| Strobe / flash bursts, block-grid transition | K1, K2, K3 | `flashBurst` (`flash`, `cuts`, `blocks`) | ref-k.js | building |
| Photo stack | K4 | `photoStack` | ref-k.js | proposed |
| Inset frame, retro TV, screen card, guru split | K1, K2, K3, K4 | - | Studio / ffmpeg | base, low priority |
| B/W past montage | K4 | clip grading | erik.mjs | base |
| Face grids, 2x2 grid | K1, K2, K4 | - | - | banned -> `flashBurst cuts` |
| Typewriter + digit reel | P1-P4 | `typeRoll` | ref-p.js | proposed |
| Arc text with HUD boxes | P | `arcHud` | ref-p.js | proposed |
| Pixel-grid / colour-mosaic glitch | P | `pixelGlitch` (`grid`, `mosaic`) | ref-p.js | proposed (`whip` is the old approximation) |
| 3D prompt bar typing | P | `promptBar` | ref-p.js | proposed (`typing` is the flat S9) |
| Burst-typed line | P | `burstType` | ref-p.js | proposed |
| Hatch -> dot-matrix slam | P | `hatchSlam` | ref-p.js | proposed (`slam` is the old S3) |
| Dot-matrix word + inversion strobe | P | `dotWord` | ref-p.js | proposed |
| Icon cycler, post montage | P | `iconCycler`, `cardMontage` | ref-p.js | proposed (own icons only) |
| Logo sting dark -> light | P | `logoFlip` | ref-p.js | proposed |
| Particle tunnel / torus, neon word | P | - | - | skip (low value for Benya) |
| Bubble row pop-in | L1, L3 | `bubbleRow` | ref-l.js | proposed |
| 3D-tilted UI plane + camera | L1-L3 | `tiltPlane` | ref-l.js | proposed |
| Composer typing (+ Enter) | L1, L3 | `composerType` | ref-l.js | proposed |
| Word wheel | L2 | `wordWheel` | ref-l.js | proposed |
| Grey -> black two-wave card + strike | L2 | `waveCard` | ref-l.js | proposed |
| End card: name, claim, re-centre, icon | L1-L3 | `launchEnd` | ref-l.js | proposed (`endCard` stays the house CTA) |
| Glow word, ticker | T1 | `glowTicker` | ref-t.js | proposed (`wordTicker` is the old S1) |
| Rising glow word / phrase flashes | T1 | `glowRise` | ref-t.js | proposed |
| Dot -> logo -> red disc -> iris | T1 | `dotIris` | ref-t.js | proposed (`iris` is the old S10) |
| Line -> pill morph | T1 | `linePill` | ref-t.js | proposed (`pill` is the old S6) |
| Glow fly-in + offset second word | T2 | `glowPair` | ref-t.js | proposed |
| Icon pop with overshoot, chain pop | T2 | `iconPop` (`chain`) | ref-t.js | proposed |
| List cycler with typed label | T2 | `typeCycler` | ref-t.js | proposed (`list cycle` is the old S8) |
| White flash scene change | T2 | `flashBurst` `variant: 'white'` | ref-k.js | proposed |
| Camera push-in / zoom punch | T1, S12 | - | Studio | base |

### 3.2 K family (cinema storytelling; primary for Benya)

#### wordCluster (captions), K1-K4 · fix
- Timing: small words at `t_w` (K1/K2) or `t_w - 60 ms` (`static`), key word `t_w - 100 ms`; snap to frames.
- `slide`: key word starts 0.09 W right of its final x and is opaque from frame 1; `EO25`, 370 ms. Check (K1
  "habits", 0.750 s, left edge W at 33 ms steps): 0.63, 0.61, 0.59, 0.58, 0.57, 0.56, 0.56, 0.55 ... 0.54 at 366 ms.
- `rise`: whole cluster +0.06 H -> 0 in 250 ms, then -0.0667 H/s creep until replaced. Check (K2 "me"): y 0.50 ->
  0.44 in 250 ms, x constant.
- `static`: no motion (K4 phrase 1 "If you're / between / the age of", 0-1.4 s; words at -60 ms mean).
- Phrase builder (planner, `planCaptions`): break at punctuation, 4 words, a 0.45 s pause or 1.6 s span; one key
  word per phrase with a real content word.
- Block-out: 100 ms white word boxes before a phrase change, **about one per 15-20 s** (the current
  `out.length % 5 === 3` gives several per 20 s).
- Strobe: frames on/off per 33 ms `[1,0,1,0]` then steady, at `t_w - 120 ms`, at most one per 9 s.
- Bars (`bars: true`): §2.3, 100 ms before the key word, once per video.
- Fix list: key slide uses `M.ein` (expo) -> `EO25`; portrait small 56 px -> 50 px; portrait box x 110-868 anchor
  489 (§2.9); add `style` (`slide` / `rise` / `static`) and per-phrase key weight (800 or 400).

#### colorCard blue / light (word cards), K1 · fix
- Cut in at the first word's `t_w - 120 ms`; each later word appears at its own `t_w - 120 ms` in its final place
  (layout computed for the whole phrase, centred; K1 phrase centre y 0.545).
- Word motion: opaque on its first frame; first word rises +0.08 H -> 0 over 600 ms `EOQ`, later words +0.04 H over
  400 ms `EOQ`. Check (K1 first word centre y): 0.60 at 0, 0.57 at 100 ms, 0.545 at 300 ms, 0.52 at 500 ms and later.
- Size 17-18 % H (190 px), tracking -0.05 em, case as spoken; colours §2.7. No exit animation: hard cut.
- Runs alternate blue / white on every cut, 570-820 ms per card (K1: 800 / 683 / 567 / 817 ms for "Your parents, /
  your city, / your school, / your upbringing,").
- Fix list: word lead -30 ms -> -120 ms; rise `easeOutQuart 500 ms` -> `EOQ 600 / 400 ms`; gradients and light ink
  from §2.7 (`#0346B6` -> `#5D85C1`); the `huge` variant is superseded by `splitHuge`.
- `step` (K2 "for free."): word 1 at the cut, 12 % H, centre (0.42, 0.555); word 2 offset up-right (0.55, 0.42),
  appears at its `t_w`, drops 0.03 H in 70 ms while word 1 creeps up; hold to the cut (583 ms).
- `karaoke` (K2 title / CTA): the whole sentence in small caps 2 % H centred; white card: unsaid words light grey-
  blue, the current word royal blue `#0346B6`; blue card: said words white, unsaid 50 % alpha; 1.6-2.5 s.
- `black` (K4): `#000000`, `#FDFDFD` text centred, words cut in at `t_w - 60 ms`, key word bold, 1.2 s.
- `logo` (K2 WIX): 150 ms of empty blue, then the logo by cut (no scale), 56 % W x 39 % H, hold 600 ms.

#### chapterCard, K1 · fix
- Cut in at "Nummer" / the ordinal `- 100 ms` (measured -80..-150), hold 0.72 s (634-733 ms), cut out.
- Plate: top-down white sheet on a dark walnut desk, sheet rotated -12 deg, centre (0.53 W, 0.50 H), 0.40 W wide;
  handwritten series title underlined at the top of the sheet; "#N" heavy black about 25 % H, centre (0.50, 0.45).
  The reference plate is footage with moving dappled light, the same plate every chapter. Best: one Pexels clip
  (top-down paper on desk, slow light) as the plate; fallback: the current CSS paper, but static.
- Fix list: remove the spring drop, rotation settle and 3.5 % push (the reference has no added motion), set the
  sheet to -12 deg, title in a handwriting face.

#### letterbox, K1 · fix; band layout, K4 · proposed
- K1: black bars 13 % H (9:16: 140 px [D]) at the top and bottom; static to 0.35 s [U], then
  `h = 0.13 H * (1 - EI145((t - 0.35) / 0.45))`, 0 from 0.80 s. Check: 9 % H at 0.55 s, 2 % at 0.75 s.
  Fix: the current `1 - (1 - x)^3` gives 2.2 % at 0.55 s instead of 9 %.
- K4 band (`variant: 'band'`): the base video is scaled to cover 1080 x 612 (about 4 px cropped per side) and placed
  at y 654-1265 on black (Studio / ffmpeg); every overlay element is laid out inside the band. Opening: visible band height
  `184 + 428 * BAND(t / 2.0)` px, symmetric around y 960, content not scaled (overlay draws black outside it).
  Check (px): 272 at 0.1 s, 424 at 0.5 s, 528 at 1.0 s, 576 at 1.4 s, 612 at 2.0 s.

#### giantWord, K1 / K4 · building (ref-k.js)
- K1: one word in white caps 30-35 % H at 85-90 % opacity in the empty half (K1 "BUT": x 0.54-0.97, y 0.25-0.60),
  or two lines across the full width (each 30-35 % H, "CHASING / WOMEN"); appears up to 300 ms before it is spoken
  with the 133 ms strobe; hold 1.07-1.2 s; the next caption sits on top of it in black `#000000`.
- "Behind the person" needs a person matte (not available): until then only over empty background.
- K4 place word (`variant: 'place'`): Regular/Light, semi-transparent white, 90 % band width, 30-35 % band height,
  centred; the cut is the word change ("Miami" 0.86 s, "Dubai" 0.60 s).

#### scrambleWord, K2 · building
- Hard cut to a white card; the huge caps word in `#0346B6`-blue appears at `t_w + 40 ms`, every letter cycling
  random A-Z (digits 0-9 for numbers) every 2 frames at 60 fps (30 Hz); letters lock in a seeded random order, the
  first lock about 200 ms in, the last at exactly 530 ms.
- Size: cap 22-24 % H, 59 % W final, centre (0.49, 0.37) moving to 0.43 as label lines are added.
- Labels: caps 3 % H, stepped baselines left to right ("WITH" x 0.23 y 0.57, then the next words), each cut in at
  its `t_w` (+20..+73 ms); the group drifts left and up about 3 % W over the last 400 ms; hard cut out (1.57 s).
- Only real numbers from Benya, one per video (the biggest one).

#### iconTile, K2 · building
- Black-and-white cut-out on a card: a black square tile with a white symbol (K2 "$": 0.13 W x 0.27 H at
  (0.75, 0.50)) or a free cut-out (hand, handshake) on the right half; the phrase builds word by word on the left
  half (x 0.25-0.45, 3-4 % H) at each `t_w`; hard cut in and out, 1.5-2.5 s.

#### giantCard, K2 / K4 · building
- K2 shout card: blue card (§2.7), the word in white caps, cap 17 % H, 60 % W, final centre (0.50, 0.50); strobe-in
  `[1,0,1,0]` x 33 ms, then steady; rises y 0.57 -> 0.50 over 600 ms `EOC` (half the travel by 130 ms); hold 600 ms;
  hard cut out. Cut lands +27..+167 ms after the spoken word in K2 (the only family member that trails).
- K2 condensed (`variant: 'fill'`, "ANYWAYS"): white condensed caps (`NAnton`) filling about 90 % W x 60 % H on blue,
  optional small photo tile centred on top.
- K4 white -> blue pair: white card with the first words (`#5D85C1`), then by cut a blue card with a short caps
  phrase ("FOR YOU" / "WELL,", cap 3.6 % H in the band); 0.43-1.33 s; blue always follows white.

#### splitHuge, K3 · building
- One word (or a two-word chunk like "IS FOR") per card, condensed heavy caps (`NAnton`), cap 63-70 % H, 85-95 % W
  (the first frame may crop at the edges), centre (0.50, 0.51-0.53).
- Card in at `t_w - 55 ms` (K3 mean); each card scales 1.12 -> 1.0 over about 300 ms (`EOC` [U]; "THEN" -11 % width
  in 233 ms); hold 233-333 ms, the stressed word up to 767 ms; hard cut to the next card.
- Stressed word flicker at 30 fps: `[1,1,0,1,0,1,...]` (167 ms) while the card ground stays.
- Grounds alternate inside a burst: white, white, white, then blue, blue ("THEN / THIS / VIDEO" white, "IS FOR /
  YOU" blue). Ink `#638FCC` or `#5D85C1` on white, `#FDFDFD` on blue. No SFX (at most a tick 18 dB under the voice).

#### strikeList, K3 · building
- One item per card ("paid courses," / "upsells," / "bullsh*t"), grounds blue / white / blue, bold grotesk lowercase
  6 % H, keeps its trailing comma, 40-43 % W wide.
- Red bar `#F72A26`, 2.5 % H thick, through the middle of the x-height, overhanging both ends by about 10 px,
  **visible from the first frame** (never drawn on).
- Each item slides in from a different side (below, right, above), travel 15-25 % of the frame, `EOC` over about
  1.0 s: "paid courses" y 0.76 -> 0.56 by 470 ms -> 0.52 by 1.1 s; "upsells" x 0.67 -> 0.53 by 400 ms -> 0.50 by 800 ms;
  "bullsh*t" y 0.33 -> 0.47 by 400 ms -> 0.50. Card in about 70 ms before the item's first word; 0.87-1.13 s per item;
  hard cuts. No SFX.

#### framedSerif, K3 · building
- Over desaturated cool footage: thin white rectangle outline 2 px at 85 % opacity, inset to x 0.11-0.90, y 0.12-0.89,
  growing about 2 % over 900 ms (linear); faint thirds lines at x 0.33 and 0.67, 15-25 % opacity, over the whole shot.
- Word in italic serif (`NSerif`), white, 7 % H, mixed case, centre (0.33, 0.52), soft dark shadow; flicker
  entrance at 30 fps: on 1 frame (2.467 s), off 5 frames (2.500-2.633), on from 2.667 = `[1,0,0,0,0,0,1,...]`
  (the K3 recipe line writes 4 zeros; the frame list has 5), first frame about -70 ms before `t_w`.
- Small bold label word above the capital (2.4 % H) at its own `t_w`. One per video at most.

#### flashBurst, K1 / K2 / K3 / T2 · building
- `flash`: 4 single-frame hard cuts within 133 ms between B-roll stills (K1 5.08 s, money shots, caption on top).
- `cuts`: 5 cuts x 33 ms as a transition into or out of a special frame (K2 18.72, 49.77 s); also the house-safe
  replacement for the face grid: single B/W portraits re-cut every 83 ms for 1.7-1.8 s with one small word on top.
- `blocks` (K3): about 10 frames at 30 fps: black frame with one white rectangle 46 % W x 46 % H centred -> the next
  clip inside a rectangle plus a white tile -> clip in the right 70 % plus a tile -> clip full plus a tile top-left ->
  tile top-right -> clean. Tiles 30 % W x 30 % H on a 3x3 grid, 1-2 frames each, no easing (333 ms).
- `white` (T2): the whole picture to white in about 130 ms, then the next scene.

#### photoStack, K4 · proposed (ref-k.js)
- White card with a grey elliptical vignette (§2.7); left: a small black Regular sentence growing word by word at
  x 0.07-0.15 W ("over / the / last / 8 / years,"); right (x 0.63-0.85 W, y 0.20-0.85 of the picture): photos
  without frames, 0 deg, overlapping, each **in one frame** (no slide, no scale), one every 167-200 ms, up to 7.
- One shutter click per photo (§4). Only Benya's own photos or licensed stock.

#### Base-video effects (Studio / ffmpeg, low priority)
- Inset frame (K1 2.50-3.32 s): B/W copy of the shot at 88 % inside a white 8-10 px stroke (x 0.06-0.94,
  y 0.065-0.935) over the full-colour original; caption at the bottom centre inside the frame; hard cuts.
- Retro TV (K2 15.9-18.7 s): still of a room with a vintage TV (screen 0.20 W), speaker video in the screen, two
  caption columns at x 0.15 and 0.85, exit by `flashBurst cuts`.
- Screen recording card (K3 31.3-34.7 s): window 73 % W x 76 % H centred on white with the corner vignette; small
  white caption words over the window.
- Past montage (K4 4.10-10.97 s): fully desaturated clips, one per key word (+-130 ms), about 600 ms each, colour
  returns on the next place word; shutter on entry (§4). Plain desaturation only (§0.2).

### 3.3 P family (motion template; for hooks, turns and outros)

All P transitions are hard; style swaps (solid -> dots, hatch -> dots) are **one-frame swaps**, never tweens. P has
no SFX layer of its own (music only); under Benya's voice use §4.

| Type | Recipe |
| --- | --- |
| `typeRoll` | Light vignette ground (`#E0E0E0`-`#EEEEEE` -> `#C3C3C3`-`#D2D2D2`), ink `#141414`, `NInter` 450, cap 18-21 % H, left edge 0.21-0.22 W, centre y 0.48-0.50. Characters hard on every 67 ms (P3: 50 ms) from 33 ms. With the last digit: cursor `_` in the ink colour and a vertical reel: neighbour digits `#9A9A9A`-`#A0A0A0` at +-30 % H (about 1.1-1.5 x cap), active digit about 110 %; one step per 50-100 ms, ease-out (`EOC`), no overshoot. Hard cut at 567-633 ms; the final digit may arrive with the cut. Use: a year or age hook ("2026", "mit 17"). |
| `arcHud` | Black; glyphs `#F1F1F1`-`#FFFFFF`, cap 15-32 % H, each rotated along an ellipse arc (first -20..-30 deg, last +8..+10 deg); dotted grey ellipse guide (about 25 % white), per-glyph 1 px red box (`#C0202A`) with a mono label "x: 429 y: 445" (9 px); drift 2-3 deg over the hold; one-frame swap to a dot-matrix fill for the last 167-184 ms; hard cut (shot 550-617 ms). |
| `pixelGlitch` | `grid`: whole frame as square cells (1.2-1.6 % H), grey grid with white/black blocks in rows of 1-8 cells, states change every 2-4 frames, 100-300 ms; variant flicker: grid / next shot alternating every 2 frames three times. `mosaic`: next shot as coarse mosaic (cell about 3 % H, 40 px) plus solid blocks magenta, violet, white (1-4 cells wide) jumping every frame, 83-200 ms, hard resolve. The mosaic of the picture itself is a base-video step; the overlay draws the grid and blocks. |
| `promptBar` | Rounded bar (radius 24 px), tilted rotateY about -15 deg and rotateX about 8 deg; white bar with `#222222` text or `#1A1A1A` bar with `#E8E8E8` text (grotesk 400, cap 2.6-3 % H); behind it a blurred (12 px) headline. One string types continuously (P1 30 ms/char, P2/P4 65-67 ms/char) while the backdrop swaps hard every 100-417 ms (median 117). |
| `burstType` | Ground `#D8D8D8`-`#E0E0E0` with 1 px scanlines every 3 px, 3 % darker; sentence `#141414` grotesk 400, cap 2-5 % H, line 6-6.5 % H, left 0.05-0.06 W, centre y 0.50; typed 3 characters per 60 fps frame (whole line in 100-200 ms); hold about 400 ms; two one-frame dot-grid flashes 133 ms apart. |
| `hatchSlam` | Black; caps word ("ABER") heavy geometric grotesk, final cap 60-62 % H, 92-97 % W, centre (0.47-0.51 W, 0.43-0.44 H). Scale 3.0-4.0 -> 1.0 in 233-300 ms `EXPO` [U], no overshoot; fill a 45 deg white hatch (2-4 px lines, pitch 6-8 px) with white specks while moving; on landing (+0-100 ms) one-frame swap to a dot-matrix fill (square dots, pitch 1-1.1 % H, `#C8C8C8`-`#E2E2E2`, a few twinkling dots); hold 330-400 ms; exit `pixelGlitch mosaic`. The signature hit of a video (§4). |
| `dotWord` | Monospace dot-matrix lowercase word, x-height 30-42 % H, dots `#E8E8E9` on black, thin grey per-glyph boxes with tiny labels; inversion strobe black -> white (ground `#C3C3C3`-`#F7F7F8`, dots `#717172`) 83 ms -> black 117 ms -> white 83 ms -> cut (P3). |
| `iconCycler` | Left: 3D-tilted rounded icon tile (26-45 % H) with name and badge below; right: a static line white semibold cap 2.4-3.5 % H; tiles swap hard every 83-233 ms. Own icons only. |
| `cardMontage` | Left: typed line (21 ms/char, bold `#ECECEC`, cap about 5 % H, x 0.066 W); right half (x 0.49-0.96 W, y 0.04-0.96 H): screenshots swapping hard every 100-250 ms with a small vertical jitter. |
| `logoFlip` | Black, logo white centred (8.9-17.5 % H); pop 130 % -> 100 % in 100 ms; hold about 1.2 s; hard cut to light (`#F8F8F8`-`#F9F9F9`, corners `#DADADA`-`#E4E4E4`) with the logo inverted (`#0B0B0B`), slow push-in 6 % over 1.9 s; hold to the end. |

### 3.4 L family (launch template; for UI demos and the end card)

| Type | Recipe |
| --- | --- |
| `bubbleRow` | Ground `#020202`. N circles (first diameter 26.7 % H) on a line tilted -9.5 deg (row A, rising right) or +15 deg (row B), perspective scale 1.0 -> 0.8 left to right. Bubble i: `t0 = start + 0.367 + 0.200 i` (row A) or 0.083-0.100 stagger after 167 ms of black (row B); scale 0 -> 1 `EOQ` 233 ms (row B 167-200 ms), opacity `min(1, 1.6 p)`. Check (row A, 30 fps after the first frame): 25 / 45 / 70 / 85 / 95 / 100 %. Labels (row A): white sans cap 1.8-2 % H, from `t0 + 0.367`, colour `#3A3A3A` -> `#FFFFFF` in 267 ms. Camera: translateX 0 -> -25 % W and scale 1 -> 0.75 over 4.6 s, linear. Colours §2.7. |
| `tiltPlane` | Screenshot on a plane: `perspective(1400px) rotateX(~45deg) rotateZ(-10.5..-13.6deg)`; radial vignette to `#000` from 35-55 % radius; depth blur 6-10 px on the far and near parts, sharp band about 35 % H. Camera: starts moving on the cut, push `EOC` over about 1.8 s then 2 %/s drift (L1) or continuous linear (L3); while typing the camera keeps the caret at 45-50 % W. New terminal lines: blur 6 px -> 0 and opacity in 120 ms. |
| `composerType` | Text at 50 ms/char (L1) or L3's human schedule: groups of 2-4 characters per 100 ms, 100-200 ms pauses at word gaps (31 characters in 1.8 s). Thin bar caret or a block; 300 ms after the last character the caret greys, +500 ms Enter (field clears), +150 ms hard cut. |
| `wordWheel` | Dark tilted plane `#0E1114` (rotateX about 25 deg, rotateZ about -8 deg); fixed word left in coral `#EBA383` (x about 0.28 W, y 0.44 H); list right, left-aligned from 0.48 W, Medium 500, font 15 % H, pitch 17.5 % H; active `#FFFFFF`, +-1 at 60 %, +-2 at 30 % opacity; rolls 67 ms per step (2 steps in 230 ms), ease-out stop without overshoot; hold 1.27 s. German use: "Mehr" + "Kunden / Umsatz / Freiheit". |
| `waveCard` | Tilted light card `#F5F2EB` with vignette `#D6D3CD`, two centred lines, Medium 500, font 6.5 % H, line 10 % H, block centre (0.50 W, 0.45 H), rotated about -8 deg. Wave 1: words fade in to `#C3BDB5`, stagger 90 ms, 120 ms each; wave 2 from +400 ms: `#C3BDB5` -> `#141414`, stagger 100 ms, 150 ms each; at +1.50 s a coral line `#E0876A` draws over the last word (scaleX 0 -> 1, 300 ms `EOC`, slightly slanted, overhanging right) and the word turns `#DEB099`; hold 1.17 s; hard cut. |
| `launchEnd` | Black. Name bold 700, font 5.2-8 % H, centred; blur-in L1 300 ms (10 px), L2 560 ms (20 px), L3 opacity 600 ms + blur 800 ms (10 px), ease-out, no scale. Colour: L1 cream `#F8E7DA` + warm band `#F9BE82` sweeping left -> right over 1.0 s (gradient text 300 % wide); L2 peach gradient `#E19C82` -> `#F4E5E1`, to `#F5F3F5` in 300 ms when the claim completes; L3 gold `#DFD1B6` cooling to `#FAF8FA` over 1.5 s. Name alone 0.9 s (L2). Claim Regular 400 `#CFCED1`-`#D3D2D5`, same size, word by word (113-150 ms), each blur 8-12 px -> 0 in 200-400 ms (L1: colour `#2A2A2A` -> `#D3D2D5` only). The line re-centres while it grows: `RECENTER` over 730-750 ms. Full line 52-72 % W, hold 1.3-1.7 s. Exit: L3 fade 360 ms `EIQ`; L2 blur 0 -> 8 px + fade 350 ms. Icon: L3 "V" 8.8 % H blur 10 px -> 0 + opacity 500 ms `EOC`, overlapping the fade by 130 ms; L2 coral "/" 13 % H tilted 20 deg, 250 ms; L1 disc 9.7 % H grey -> white in 400 ms. Icon hold 1.5-1.8 s. |

### 3.5 T family (sound-design references; for word reveals and UI moments)

| Type | Recipe |
| --- | --- |
| `glowTicker` | One centred line, cy 0.50 H, `NInter` 700, 7.5 % H, -0.02 em, ink `#040404` on `#FDFDFD` (white over footage). Each word enters at the right (first frame centre + 20 % W) as a glow word: red `#F30019`, blur 10-14 px, halo `text-shadow 0 0 24px #F30019`; blur -> 0 by 200 ms, colour 50 % at 165 ms, done 300-330 ms. The line slides left so the newest word centres: 200 ms `EOQ`. 2-3 words visible; older words clip at x 0.31-0.33 W with an 80 ms fade; last word alone >= 450 ms. The old `wordTicker` uses 170 ms, +40 px and palette glow. |
| `glowRise` | Glow word rising from +8 % H with overshoot: `RISE_OS` over 400 ms (Check: rest crossed at 133 ms, -3 % H peak at 233 ms, rest at 400 ms). Phrases: second word +100 ms (+133 ms for long words), to the right and slightly lower, same motion. Phrase period 634 ms, hard swap, no exit. |
| `dotIris` | Red dot (0.48 W, 0.65 H) rises and draws a stroke in 170 ms into the logo/letter; glow grows 270 ms; the glow becomes a solid disc that covers the frame in 230 ms, ease-in (accelerating); a white circle opens from the centre in 230 ms, ease-out, revealing the next scene. |
| `linePill` | The object collapses into a 2 px red line 29-38 % W wide in 100 ms; the line grows into a pill 12 % H x 29 % W (`#F30117`, radius h/2) in 130 ms; white bold label blur-in 130 ms; one gloss sweep 400 ms; hold 970 ms completely still; exit: sinks +5.4 % H in 300 ms ease-in, then a hard swap to a `glowRise` word from that low position. Use: "Zahlung erhalten", "Gebucht". |
| `glowPair` | Rounded heavy lowercase (Nunito Black), `#0394FF` on white, 10-14 % H. Word 1 flies from (0.41 W, 0.20 H) to the centre in 100 ms `EXPO` [U] with a cyan blur (start `#13FFEF`, halo `#B8F8F8`, blur 3 % H); word 2 at about 70 % size, offset half a line up ("up", "my") or down ("design"), enters 100-250 ms later with the same glow, sharp after 130-250 ms. |
| `iconPop` | Icon appears at 147 % on its first frame and settles to 100 % within 600 ms (ease-out, no undershoot measured), glow halo in the icon colour at 30 %. `chain`: icons in a grid (6 + 3), stagger 145 ms. Stroke icons only. |
| `typeCycler` | Background blurred (1 % W); an icon swaps in one frame with a small pop from below every 733 ms; the label under it types at 67-75 ms/char (each character a 1-frame fade with slight blur), tinted to the icon; element 73-267 ms before the spoken word, holds 270-400 ms after it. The old `list cycle` uses 0.7-0.8 s and mask swaps. |

---

## 4. Sound: one sound per motion event

### 4.1 Placement and level

- Start of the clip: `start = t_v + offset - onset_in_file` (onset-matched), or for events measured at their peak
  `start = t_v + peak_offset - hit_at`. `onset_in_file = hit@ - atk` from SFX-LIBRARY (table 4.3).
- Every SFX under voice gets `highpass=f=150:poles=2` (SFX-LIBRARY), trimmed to its length with a 60 ms fade.
  `motion.mjs` does not high-pass yet.
- Level contract: clip Mmax (after the high-pass) = voice integrated loudness `V` - delta (LU). In `motion.mjs` the
  planner's `gainDb` is applied minus 6 dB, so `gainDb = (V - delta) - Mmax_hpf + 6`. Measure `V` on the base audio
  (ebur128) before mixing; for a -14 LUFS voice (Erik's mastered mix) `gainDb = -8 - delta - Mmax_hpf`.
- Deltas by kind (SFX-LIBRARY targets, matched to K2's measured -11 dB whooshes and -9..-11 dB thuds): hit 8,
  whoosh 10-11, pop 11, chime 11, click / shutter / tap 12, tick 14, typing 16.
- Spacing: never two transients within 120 ms (a pop and a whoosh on one frame: keep the whoosh); a chain
  (photo clicks, pops) counts as one event.
- Silence: no SFX in the 300 ms before the end card and before the signature hit; T1 keeps 1.24 s of silence through
  the "Pined" hold before the brand word.
- Density: §5.1 (about 1.1 events per 10 s, at most 1 per second).

### 4.2 Event table

`gainDb` assumes `V` = -14 LUFS. "-" = the reference has no sound there, so we add none.

| Motion event | Reference [M] | File | Start (s) | delta | gainDb |
| --- | --- | --- | --- | --- | --- |
| Caption word cut-on, key slide, block-out, bars, letterbox, band | none (K1-K4) | - | - | - | - |
| Emphasis strobe on a key word | K1: 5-16 kHz swish, 200 ms, onset -50 | `sfx-nls/Shutter X Woosh.MP3` (trim 0.20) | `t_v - 0.077` | 12 | +3.7 |
| Card cut, every 2nd card of a run | K2: bright whoosh onset -27 / -57, -11 dB | `erik/whoosh_fast_crisp.wav` (trim 0.30) | `t_v - 0.081` | 11 | -3.6 |
| same, variant (seeded) | | `sfx-nls/Shutter X Woosh.MP3` (trim 0.25) | `t_v - 0.072` | 11 | +4.7 |
| Card cut without whoosh, karaoke card (some) | K2: soft low thud -17..+27, -9..-11 dB | `erik/tap_glass.wav` | `t_v + 0.010` | 10 | +7.0 |
| Chapter card cut | K1: thump +0..+50 on 5 of 6 cards | `erik/cut_hit_punch.wav` | `t_v + 0.030` | 8 | +3.5 |
| Giant word strobe-in | K1: impact +30 | `erik/cut_hit_punch.wav` | `t_v + 0.030` | 8 | +3.5 |
| second line of a giant word | K1: high transient +230 | `erik/click_snap.wav` | line-2 `t_v` | 12 | +3.5 |
| Money / number card (one per about 30 s) | K2: bass boom +20, the only loud SFX | `erik/cut_hit_punch.wav` | `t_v + 0.020` | 8 | +3.5 |
| Blue card right after a white card (K4 pair) | K4: hit +110..+120 | `erik/cut_hit_punch.wav` | `t_v + 0.115` | 8 | +3.5 |
| `flashBurst` (face/flash montage start) | K1: hit +30 | `erik/cut_hit_punch.wav` | `t_v + 0.030` | 8 | +3.5 |
| Hard cut out of a special frame / section end | K4: boom -10 | `erik/cut_hit_punch.wav` | `t_v - 0.010` | 8 | +3.5 |
| Accent cut back to the speaker (rare) | K2: bright click/swish +17, -12 dB | `sfx-nls/Single Camera Click.MP3` | `t_v - 0.023` | 12 | +3.1 |
| `framedSerif` flicker | K3: soft whoosh -120, -12 dB, 250 ms | `erik/swipe_flick.wav` | `t_v - 0.182` | 12 | -0.5 |
| `flashBurst blocks` transition | K3: glitch swish +200..+280, -14 dB | `sfx-nls/Shutter X Woosh.MP3` | `t_v + 0.173` | 14 | +1.7 |
| `splitHuge`, `strikeList`, `scrambleWord` cards | K3, K2: none above the voice | - | - | - | - |
| `photoStack`, per photo (alternate the two files) | K4: click 0..+50 per photo | `erik/shutter_quick.wav` / `sfx-nls/Single Camera Click.MP3` | `t_v + 0.025` / `t_v - 0.015` | 12 | +3.3 / +3.1 |
| Entry into a past block (B/W) | [H] Erik: shutter on the cut | `erik/shutter_dslr.wav` | `t_v - 0.036` | 12 | +2.8 |
| Glow word / ticker word (max 3 stressed words per sentence) | T1: click -20 vs first frame (1.25-1.6 kHz) | `erik/tap_glass.wav` | `t_v - 0.020` | 12 | +5.0 |
| Rising glow word | T1: click +46 (phrases +16..+49) | `erik/tap_glass.wav` | `t_v + 0.040` | 12 | +5.0 |
| Line -> pill morph | T1: rising airy swish, peak on the thickening frame (0) | `erik/pro_zip_up.wav` | `t_thick - 0.169` | 12 | -13.8 |
| UI pop, bubble, folder, pin | T1 median -12, L1 -40..+50, T2 0 | `erik/ui_pop_blip.wav` | `t_v - 0.006` | 11 | -1.4 |
| `iconPop` settle | T2: bright click +610 | `erik/click_snap.wav` | `t_v + 0.610` | 12 | +3.5 |
| `iconPop chain`, each icon | T2: click 0, 145 ms apart | `erik/click_snap.wav` | `t_v` | 12 | +3.5 |
| Zoom punch / camera push-in (base video) | T1: low whoosh onset -4 | `erik/whoosh_fast_crisp.wav` | `t_v - 0.040` | 10 | -2.6 |
| Zoom into an object | T1: airy whoosh, peak on the motion peak | `erik/whoosh_fast_tight.wav` | `t_peak - 0.160` | 10 | -1.2 |
| `dotIris` disc fill | T1: flutter whoosh, peak +15 on the full-red frame | `erik/whoosh_fast_crisp.wav` | `t_full - 0.115` | 12 | -4.6 |
| `flashBurst white` | T2: whoosh onset -20 | `erik/whoosh_fast_crisp.wav` | `t_v - 0.056` | 10 | -2.6 |
| `glowPair` fly-in | T2: onset +40 | `erik/whoosh_fast_tight.wav` | `t_v - 0.063` | 10 | -1.2 |
| Typing (`typeRoll`, `promptBar`, `composerType`) | T1 keys on strokes; L3 clicks every 100-110 ms from the first character -10..0 | `sfx-nls/Mac Typing.WAV`, trimmed to the typing time, 80 ms fade | `t_first - 0.047` | 16 | +0.1 |
| Enter / submit | L3: thump +20 after the field clears | `erik/tap_glass.wav` | `t_v + 0.020` | 12 | +5.0 |
| Cursor click | T1: down -94 / up +25 | `erik/toggle_on.wav` | `t_press + 0.025` | 12 | -1.7 |
| Digit reel step [D] | P: none (music) | `sfx-nls/Gear.WAV`, one tooth (first 80 ms) | `t_step` | 14 | about -8 (measure the slice) |
| `hatchSlam` landing (signature, max 1 per video) | P1: impact +60 after the cut | `erik/cut_hit_punch.wav` | `t_v + 0.060` | 8 | +3.5 |
| `launchEnd` name | L1: shimmer -60; L3: 0 | `erik/shimmer_m2.wav` (trim 1.2 s + fade) | `t_v - 0.060` | 11 | -9.1 |
| `launchEnd` icon | L1, L3: soft bloop -40 | `erik/ui_pop_blip.wav` | `t_v - 0.046` | 11 | -1.4 |
| `launchEnd` claim words, `waveCard`, `wordWheel` | music only | - | - | - | - |
| House payoff (checklist tick, CTA) | [H] Erik cues | `erik/pro_notify_ding_2045.wav` | `t_v` | 11 | -7.9 |

### 4.3 File facts (measured; `sfx_hpf.py` reproduces SFX-LIBRARY's raw Mmax exactly)

| File | onset in file (ms) | hit@ (ms) | Mmax raw | Mmax after HPF 150 | Kind |
| --- | --- | --- | --- | --- | --- |
| `erik/cut_hit_punch.wav` | 0 | 57 | -15.5 | -19.5 | short thump (82 % < 200 Hz raw) |
| `erik/tap_glass.wav` | 0 | 5 | -23.8 | -25.0 | soft click-thump, 1.3 kHz |
| `erik/click_snap.wav` | 0 | 5 | -23.5 | -23.5 | click, 5.1 kHz |
| `erik/toggle_on.wav` | 0 | 5 | -18.3 | -18.3 | click, 5.8 kHz |
| `erik/ui_pop_blip.wav` | 6 | 16 | -17.6 | -17.6 | pop, 1.8 kHz |
| `erik/whoosh_fast_crisp.wav` | 36 | 130 | -15.1 | -15.4 | whoosh, 2.1 kHz |
| `erik/whoosh_fast_tight.wav` | 103 | 160 | -16.7 | -16.8 | whoosh, 2.0 kHz |
| `erik/swipe_flick.wav` | 62 | 131 | -18.8 | -19.5 | swish, 2.4 kHz |
| `erik/pro_zip_up.wav` | 6 | 169 | -6.0 | -6.2 | rising swish |
| `erik/shutter_quick.wav` | 0 | 24 | -23.2 | -23.3 | shutter |
| `erik/shutter_dslr.wav` | 6 | 42 | -22.5 | -22.8 | shutter |
| `erik/shimmer_m2.wav` | 0 | 30 | -9.9 | -9.9 | shimmer, 4.2 s long (trim) |
| `erik/pro_notify_ding_2045.wav` | 0 | 5 | -11.1 | -11.1 | ding |
| `sfx-nls/Shutter X Woosh.MP3` | 27 | 176 | -23.7 | -23.7 | bright swish, 6.2 kHz |
| `sfx-nls/Single Camera Click.MP3` | 40 | 108 | -23.1 | -23.1 | click, 7.3 kHz |
| `sfx-nls/Mac Typing.WAV` | 42 | 335 | -24.0 | -24.1 | typing run |
| `sfx-nls/Gear.WAV` | 0 | 324 | -13.9 | -14.0 | ratchet |

Not under voice (SFX-LIBRARY): `Cinematic Impact`, `Heartbeat`, `Punch Stop Riser`, `Metallic Riser`, `Woosh.WAV`
(83 % under 200 Hz; still -16.2 after the high-pass), `Timer`, `pro_sub_drop_quick`, `impact_punch`, `riser_build`,
`pro_whoosh_big_swell`, `whoosh_big_thump`.

### 4.4 Current code against this table

| Where | Now | Spec |
| --- | --- | --- |
| `cinema.mjs` `CARD_WHOOSH` | file starts 45 ms early, so the onset lands at -9 ms; `gainDb -10` (about 17 LU under) | `start = t_v - 0.081`, `gainDb -3.6` |
| `cinema.mjs` `THUMP` | onset +30 ms correct; `gainDb -7 / -8`, no high-pass (about 14.5 LU under) | high-pass, `gainDb +3.5` (8 LU under) |
| `captionSfx` | `whoosh_fast_crisp`, -14 dB, start = strobe - 50 ms | `Shutter X Woosh`, `start = t_v - 0.077`, `gainDb +3.7` |
| `planCinema` / `scenes.mjs` spacing | 250 ms between SFX | 120 ms between transients, chains allowed |
| `motion.mjs` SFX chain | no high-pass | `highpass=f=150:poles=2` before `volume` |

---

## 5. Storytelling and Just Cut for Benya (German)

### 5.1 Measured density (per 10 s) and targets

| Element | K1 (75 s) | K2 (77 s) | K3 (53 s) | K4 (69 s) | Target per 10 s |
| --- | --- | --- | --- | --- | --- |
| Shot changes | 7.4 | 5.9 | 5.9 | 6.5 | 6-7 (storytelling B-roll) |
| Card moments (a run of 1-6 cards, chapter cards included) | 1.3 | about 1.3 | 0.8 | 0.9 | about 1.1 (one every 8-12 s) |
| Single cards | 2.5 | about 2.2 | 2.3 | 1.6 | about 2.2 |
| Share of runtime under full-frame cards | 20 % | 15-20 % | 17 % | 15 % | 14-20 %, cap 22 % |
| Giant / shout word moments | 0.27 | 0.39 | 0.38 | 0.29 | about 0.33 (one per 30 s) |
| Flash bursts and glitch transitions | 0.40 | 0.52 | 0.57 | 0 | about 0.4 (one per 25 s) |
| Emphasis strobes | 0.27 | - | - | - | <= 0.2 (one per 9 s at most, fewer is closer) |
| Block-outs | 0.53 | - | - | - | about 0.5 (one per 15-20 s) |
| Special frames (inset, TV, screen card, photo stack, grid, guru split, serif frame) | 0.13 | 0.13 | 0.38 | 0.43 | about 0.25 (one per 40 s) |
| SFX events | 1.3 | about 1.5 | about 0.9 | about 0.7 | about 1.1, at most 1 per s |
| Captions | every frame | every word | every word | every word | continuous |

Erik's own inserts (BalanceCard, SlotNumber, BigTitle, Checklist, Chips, ...) count as card moments or special
frames in this budget; the cinema layer fills what is left (`erik.mjs`: his inserts every 5-7 s).

### 5.2 Which effect for which sentence

German triggers are examples for the planner (`cinema.mjs` / `scenes.mjs` regexes extend from them). The anchor is
the word whose `t_w` drives the timing (§2.3 leads).

| Sentence kind | Example (DE) | Effect | Measured in | Anchor | Frequency |
| --- | --- | --- | --- | --- | --- |
| Every sentence | - | `wordCluster` caption, one key word per phrase | K1-K4 | each word | continuous |
| Opening (0-4 s) | first sentence | `letterbox` (16:9 / 9:16 full) or band opening (9:16 band) + the first card moment at 2-4 s | K1, K2, K4 | first word | once |
| Speaks to the viewer | "Dieses Video ist für dich, wenn ..." | `splitHuge` burst (one word per card) or `giantCard` white -> blue pair ("dieses Video" -> "FÜR DICH") | K3, K4 | each word | once, in the hook |
| Thesis or title question early on | "Warum ich ein profitables Business geschlossen habe" | `colorCard.karaoke` (white) | K2 | each word | once |
| Placeholder before the hook word | the hook's key noun | `wordCluster.bars` | K2 | key word | once |
| Enumeration, 3+ items | "deine Eltern, deine Stadt, deine Schule" | `colorCard` run, one item per card, blue / white alternating | K1 | each item's first word | per enumeration |
| Negated list | "kein Kurs, keine Upsells, kein Bullshit" | `strikeList` | K3 | each item | per list, about one per video |
| Numbered point | "Fehler Nummer zwei", "Gewohnheit drei", "Erstens" | `chapterCard` | K1 | "Nummer" / ordinal | every numbered point |
| Turn | "Aber", "Doch", "Trotzdem" at a sentence start | `giantWord` (empty half, next caption in black on top) | K1 | the turn word | one per 30-60 s |
| Shout or summary word | "ALLES", "Ernsthaft,", "Egal," | `giantCard` (blue, strobe + rise) or a one-word white card | K2 | the word | with the giant budget |
| Biggest number of the video | "über 3 Millionen", "eine Milliarde" | `scrambleWord` (+ thump if money) | K2 | the number | once |
| Percent | "100 % kostenlos" | `splitHuge` with flicker on "100%" | K3 | the number | with the giant budget |
| Age or year in the story | "mit 16", "2019" | key word alone in the cluster, 5 % H band / giant number | K4 | the number | free |
| Value word | "absolute Freiheit" | `framedSerif` | K3 | the word | at most once |
| Price or effort phrase with an object | "ein Vermögen für einen Kurs" | `iconTile` (symbol right, phrase left) | K2 | phrase start | one per 20-30 s |
| Past / flashback | "früher", "damals", "als ich 16 war" | B/W past montage, cut on each key word, about 600 ms per shot (storytelling); `flashBurst` + desaturated cutaways (Just Cut) | K4 | key words | per past passage |
| Place | "Dubai", "Miami" | `giantWord place` over the place's B-roll | K4 | the place | per place |
| Thought / suspense line | "und ich weiß, was du jetzt denkst" | `colorCard black` | K4 | key word | once or twice |
| Many moments at once | "in den letzten 8 Jahren", "um die ganze Welt" | `photoStack` (own photos) or `flashBurst flash` | K4, K1 | the phrase | one per video |
| Brand with a logo | "NLS" | `colorCard.logo` | K2 | the name | once |
| Emphasised word without a card | a strong adjective or verb | caption strobe + swish | K1 | the word | one per 9 s at most |
| Phrase change into a strong phrase | - | block-out | K1 | phrase end | one per 15-20 s |
| Section change | between two numbered points | `flashBurst cuts` or `blocks` | K1, K2, K3 | first word after the change | one per 25 s |
| Call to action / last line | "Wenn du auf ein Zeichen gewartet hast ..." | `colorCard.karaoke` (blue) or `colorCard black` | K2, K4 | each word | once, at the end |
| Hook number (house) | an amount in the first sentence | Erik `SlotNumber` / `typeRoll` | [H], P | the number | once |

### 5.3 Just Cut (Benya on camera, jump cuts)

- Model: K2 (speaker shots with cards, no B-roll needed). Captions as a `rise` or `slide` cluster beside him; a card
  moment, giant word or burst at least every 4 s of uninterrupted speaker; cards 14-20 % of the runtime.
- 16:9: cluster on the free side (§2.9); needs the speaker side per take (left / right) from the Studio or a
  project setting. Full-frame cards centred.
- 9:16: Benya fills the frame; cluster box x 110-868, anchor x 489, y 0.62-0.68, caption small 50 px / key 150 px;
  cards full frame with text inside the safe zone; one focus point (no cluster while a card is on).
- Zoom punch (S12) is the base video's job; give it the push-in whoosh only when no other SFX is within 120 ms.

### 5.4 Storytelling (voice-over over B-roll, Erik pipeline)

- Model: K1 (16:9), K4 (9:16 band) and K3 (cine captions). B-roll cut every 1.0-1.7 s, snapped to a phrase's first
  word; the past montage at about 600 ms per shot.
- Captions on B-roll in the empty part of the picture (§2.9); K3 cine sizes when the picture is busy.
- Chapter cards for every numbered point; card runs for enumerations; one scramble number; one serif frame.
- 9:16 has two options: full-frame portrait clips (Erik's rule "Hochformat only", default) or the K4 band layout
  with 16:9 clips only (one format per video, never mixed). The band layout is the 1:1 K4 look; choose it per video.

### 5.5 Budget per 60 s (both formats)

| Item | Count per 60 s |
| --- | --- |
| Caption phrases | 45-80 (all speech) |
| Card moments (incl. chapters and Erik's inserts) | 5-8, total 8-12 s on screen |
| Giant / shout moments | 2 |
| Flash bursts / glitch transitions | 2-3 |
| Emphasis strobes | 1-2 |
| Block-outs | 3-4 |
| Special frames | 1-2 |
| SFX events | 5-9 (at most 2 thumps, the rest light) |
| B-roll shots (storytelling) | 35-45 |

---

## 6. Open measurements (re-measure before tuning)

- Curves without samples: K2 cluster rise (250 ms), K3 scale-settle, P slam, T2 glow fly-in, L2 name blur-in [U].
- K1 letterbox before 0.35 s; K1 card later-word rise curve; K2 card durations per card; K2 SFX after 58.5 s.
- K2-K4 blue cards: lighter top-left corner than K1 (one more full-res sample set per video would settle a variant).
- Benya's face box in his 9:16 and 16:9 takes (placement and the "no text over the face" check depend on it).
- Exact fonts of K (Neue Haas / Helvetica Now look) and the chapter-card handwriting.
