# Sound design of the 13 references (2026-11-15)

Source: the 13 `.mp4` files in `C:\Users\ErroHD\Downloads\dwadwq\`. Visual analyses of ten of them are in this folder
(`<HH.MM.SS>.md`); the three `16.4x` files had none yet, so their cuts were detected here from the picture.

**Nobody listened to anything.** Everything below is signal analysis: loudness meters, spectrograms that I looked at,
and detectors written for this job. Each statement is marked as *measured*, *seen* (read off a spectrogram) or
*inference*, with a confidence. Pictures are in `sound/` (`ov_<id>.jpg` = whole video, `fx_<id>.jpg` = three
`showspectrumpic` close-ups per video).

## 1. What the method can and cannot tell

### How it was measured

| Step | Tool | Notes |
| --- | --- | --- |
| Loudness | ffmpeg `ebur128=peak=true` | whole file and "content only" (TikTok outro cut off) |
| Transcript | faster-whisper `small`, language auto-detected | 5 clips are English, 8 German; `transcribe_nls.py` forces German and would have translated the English ones |
| Spectra | STFT 1024 / hop 480 at 48 kHz (21 ms window, 10 ms step) on mid `(L+R)/2` and side `(L-R)/2` | |
| Voice reference | mean power of speech frames within 25 dB of the speech p95 ("active voice level") | all "dB re voice" numbers refer to this |
| Whoosh detector | 20th percentile of the bin powers 500 Hz-10 kHz per frame (the level of the spectral *valleys*) | voiced speech has deep valleys above 4 kHz, sibilants have nothing below 2 kHz, broadband noise fills both. Calibrated on whooshes that sit in speech pauses: true level = detector value + 10 dB (+-2) |
| Stereo detector | side-channel energy, only where the voice is mono | the voice cancels in `L-R`, stereo effects stay |
| Visual change | ffmpeg `scene` score per frame (cropped to the edited window in the five showcase clips); a transition starts at the first frame with score > 0.02 | agrees with the hand-read times in the `.md` files within 1-2 frames |
| Cut test | band levels around hard cuts compared with band levels around ordinary word starts that have no visual change | needed because cuts sit on word starts, so speech onsets alone would fake a "sound on every cut" |
| Transition test | peak of the whoosh detector within -0.30...+0.35 s of each designed transition, against 4000 random windows of the same video | gives the p-values quoted below |

### Limits

- **A mono effect under speech is invisible unless it is loud.** Detection floor for broadband noise during speech:
  about -12 dB re voice. A quiet click on every caption word, mixed mono at -20 dB, would not show up. "None
  detected" therefore means "nothing louder than about -12 dB", not "silent".
- **Stereo effects are visible down to about -35 dB**, but only in the 8 videos whose side channel is otherwise empty (mono voice, no stereo music). In `15.58.55`, `15.59.02` and `15.59.05` stereo music fills it; in `16.46.04`
  and `16.46.07` the voice itself is wide (side only 8 and 4 dB under mid), so that route is closed there.
- **Classes are shapes, not sounds.** "Whoosh" = broadband noise swell; "pop" = short tonal burst; "ding/chime" =
  stable narrow lines above 900 Hz; "boom" = energy below 120 Hz. Whether a pop is a bubble, a click or a UI tick
  cannot be decided from here.
- **Timing** is good to about +-40 ms: the visual start is known to 1-2 frames, the audio onset is defined as the
  point 10 dB below the peak, and the A/V offset survived two re-encodes that I cannot check.
- **Music beds hide effects.** In the clips with a bed, anything the detectors find in "gaps" is mostly music.
  Effect counts are given only where the evidence is specific.
- **Sample bias.** The five showcase clips (`15.58.39` to `15.58.48`) come from one account and one edit style. They
  are 5 of 13 files but one data point of taste.

### What the WhatsApp re-encode costs

Measured on all 13: AAC-LC 44.1 kHz stereo at 58-63 kbit/s, hard low-pass at **12.1-12.5 kHz**
(the 11-16 kHz band is 15-22 dB below the 7-11 kHz band, nothing above 16 kHz).

- The air above 12 kHz is gone. Whoosh "sizzle" and the top of clicks cannot be judged; real whooshes are probably
  brighter than the 2.0-2.6 kHz centroid measured here (inference).
- Low-bitrate AAC smears transients by 10-20 ms (pre-echo) and fills quiet bands with noise shaped like the voice.
  Very short clicks get softer and wider; onset times carry that much extra uncertainty.
- Quiet stereo information is quantised to exact zero (the side channel is digital silence, -112 dB, most of the
  time). Quiet stereo effects are partly deleted; the ones that survive are polluted with voice-shaped noise around
  300-800 Hz, so their spectra are not trustworthy there.
- Levels are after TikTok's and WhatsApp's processing. True peaks at 0.0 dBFS are limiter/encoder ceilings, not a
  mix decision.
- 10 of 13 files end with TikTok's own outro card. Its jingle peaks **13-23 dB above the voice** and inflates the
  whole-file loudness by up to 2.4 LU. It is excluded from everything below.

## 2. Loudness (measured)

"Content" = creator part only. LRA = loudness range.

| Video | Lang | Content (s) | Integrated LUFS, content | True peak, content (dBFS) | LRA (LU) | Whole file LUFS / TP |
| --- | --- | --- | --- | --- | --- | --- |
| 15.58.39 | EN | 33.0 | **-14.3** | -1.4 | 5.6 | -13.9 / 0.0 |
| 15.58.41 | EN | 27.8 | **-14.3** | -0.9 | 2.2 | same (no outro) |
| 15.58.43 | EN | 31.9 | **-14.3** | -1.1 | 2.5 | same (no outro) |
| 15.58.46 | EN | 26.0 | -20.0 | -2.0 | 2.8 | -18.2 / 0.0 |
| 15.58.48 | EN | 28.8 | **-14.2** | -1.4 | 1.7 | -13.9 / 0.0 |
| 15.58.51 | DE | 45.4 | -20.4 | -1.7 | 2.8 | -19.2 / 0.0 |
| 15.58.55 | DE | 48.7 | -10.6 | +0.2 | 1.2 | -10.6 / +0.2 |
| 15.58.59 | DE | 58.0 | -22.8 | -10.0 | 4.0 | -22.3 / -5.9 |
| 15.59.02 | DE | 32.4 | -17.9 | -0.1 | 5.1 | -17.0 / 0.0 |
| 15.59.05 | DE | 53.5 | -20.0 | -1.9 | 1.9 | -19.1 / 0.0 |
| 16.45.58 | EN | 56.4 | -25.1 | -6.4 | 2.5 | -22.7 / 0.0 |
| 16.46.04 | DE | 62.0 | -11.6 | -0.1 | 1.0 | same (no outro) |
| 16.46.07 | DE | 32.4 | -14.3 | -1.3 | 1.1 | -14.0 / 0.0 |

Spread: -10.6 to -25.1 LUFS, so the platform did not normalise these. Five of 13 sit at -14.2/-14.3; that is the only
cluster. LRA is small everywhere (1.0-5.6 LU): voices are compressed hard.

## 3. Music bed (measured)

Bed level = how far the 50 ms level falls in the deepest dips between words (p1-p2 and the 12 deepest dips), re
active voice. With a bed the dips all stop at the same floor; without one they fall to noise or digital silence.

| Video | Bed | Level re voice | Character | Tempo |
| --- | --- | --- | --- | --- |
| 15.58.39 | **none** | dips to -60 dB | voice is gated | - |
| 15.58.41 | **none** | digital silence between phrases | gated | - |
| 15.58.43 | **none** | -59 to -80 dB | gated | - |
| 15.58.46 | **none** | -46 dB (room noise) | | - |
| 15.58.48 | **none** | digital silence | gated | - |
| 15.58.51 | yes, mono | **-16 dB**, but almost all of it is 40-90 Hz; above 300 Hz the floor is -34 dB | steady sub drone (30-90 Hz: p10 -21, p50 -18, p90 -12) | none detectable |
| 15.58.55 | yes, stereo | **-15 to -17 dB** (side channel alone: -17) | tonal, mid-heavy | 0.44 s period, r = 0.32: about **137 BPM** (or 68) |
| 15.58.59 | yes, mono | **-22 to -30 dB**, typical -25 | quiet, low-mid | none detectable |
| 15.59.02 | yes, stereo | **-14 to -18 dB** | steady bass (30-90 Hz median -14) plus a repeating 3.1 kHz note | weak: 1.18 s, r = 0.19 |
| 15.59.05 | yes, stereo | **-13 to -20 dB**, typical -16 | tonal, mid-heavy | none detectable |
| 16.45.58 | yes | floor **-9 to -14 dB**; bass hits reach -6 to 0 dB | bass pattern of 4 hits repeating every 3.72 s (gaps 0.70 / 0.71 / 0.94 / 1.37 s) | about **129 BPM** (8-beat pattern, inference from the gaps) |
| 16.46.04 | **none** (confidence medium) | real pauses fall to -38, -42, -47 dB | voice is stereo-widened | - |
| 16.46.07 | **undetermined** | no pause in 32 s; the only speech-free moment (0-0.33 s) holds a soft pad at -38 dB | voice is stereo-widened | - |

- Beds exist in 6 of 13, all in creator-made clips; none of the 5 showcase clips has one.
- Where a bed exists it sits **13-25 dB under the voice, median about -16 dB** (power, unweighted). On a
  K-weighted meter `15.58.51` and `16.45.58` would read much quieter, because their beds are mostly bass.
- These are floors measured while the voice is briefly silent. They include voice tails, so the true bed is at or
  slightly below each number.
- Cuts are **not** placed on the bass hits in `16.45.58`: 10 of 58 hits fall within 150 ms of a cut, chance predicts 11.

## 4. Effects per video

Levels: "est." = whoosh detector + 10 dB; "gap" = measured directly in a speech pause; "side" = side channel only,
a lower bound for the whole sound. Lead/lag = audio minus first visibly changed frame; negative = sound first.

### 15.58.39 (EN showcase, interview, no bed)

| Time (s) | Dur (s) | Class (confidence) | Level re voice | Picture within +-3 frames | Onset / peak vs picture (ms) |
| --- | --- | --- | --- | --- | --- |
| 0.50-0.73 | 0.24 | whoosh (medium, under speech) | est. -1 | blur-push to navy scene, 0.50 | -100 / +60 |
| 2.13-2.23 | 0.11 | whoosh (high) | gap -2 | blur-push back to guest, 2.25 | -170 / -120 |
| 3.54-3.75 | 0.22 | whoosh (high) | gap -1 | blur-push to navy, 3.60 | -93 / +7 |
| 5.50-5.66 | 0.17 | tonal pop with a low thump and a noise tail to 5.9 (medium) | side -2 | key line "MONEY GLITCH." lands, props pop | on the word |
| 5.8-11.1 | 5.3 | continuous 3-12 kHz hiss layer (seen, medium) | low | the whole "money machine" graphic run | starts and ends with the scene |
| 8.69-9.08 | 0.40 | low noisy swell (medium) | gap -3 | pause after "magic money machine", machine prop | - |
| 10.98-11.08 | 0.11 | whoosh (high) | gap -3 | blur-push back to guest, 11.10 | -87 / -37 |
| 14.27-14.47 | 0.20 | whoosh (medium, under speech) | est. -1 | blur-push to navy, 14.35 | +3 / +83 |
| 21.95-22.13 | 0.19 | tonal pop + thump (medium) | side -2 | "FOUNDATIONAL." lands | on the word |
| 23.08-23.64 | 0.57 | low tonal swell, about 150-350 Hz (high, in a pause) | gap +4 | graphic holds, slabs/blocks animate | - |
| 23.83-23.93 | 0.11 | whoosh (high) | gap -3 | blur-push back to host, 24.00 | -170 / -120 |
| 28.74-28.96 | 0.23 | whoosh (medium) | est. -1 | blur-push to navy, 28.80 | -27 / +83 |
| 32.12-32.85 | 0.74 | rising noise + sub, end sting (medium) | gap +4 | last graphic before the outro | - |

- Whoosh on **7 of 7** blur-pushes. Long version (0.20-0.24 s) on all 4 pushes *into* a graphic, short version
  (0.11 s) on all 3 pushes *back to the person*.
- Hard cut at 0.33: nothing. Six in-scene text swaps (6.8, 9.2, 17.5, 20.3, 29.5, 31.0): nothing (p = 0.29-0.88).
- 19 further quiet stereo events (side -19 to -35 dB), most on words that bring a prop on screen. Class not
  resolvable. Inference, low confidence: small pops for props.
- Density: whooshes 2.1 per 10 s; all confident effects 4.8 per 10 s.
- Spectrogram `sound/fx_15.58.39.jpg`: (1) 3.3-4.1 s: a solid noise column from 60 Hz to 12 kHz, soft left
  edge (about 80 ms rise), densest at 1-4 kHz, ending as the next phrase starts. (2) side channel 5.3-6.1 s: a
  40 ms blip, then a low burst with a downward hook from about 1.5 kHz and a noise cloud at 1-4 kHz that trails
  for 0.3 s. (3) 22.9-24.6 s: a 0.6 s horizontal bar (tone swelling in and out), then the 0.11 s whoosh column.

### 15.58.41 (EN showcase, one speaker, no bed)

| Time (s) | Dur | Class | Level | Picture | Onset / peak (ms) |
| --- | --- | --- | --- | --- | --- |
| 0.27-0.30 | 0.04 | pop (medium) | side -13 | first caption "AND LOOK," | on it |
| 0.52-0.70 | 0.19 | whoosh (high) | est. -3 | blur-push to navy, 0.60 | -113 / +7 |
| 3.51-3.71, tail to 4.0 | 0.2 + 0.3 | thump + scratchy 1.5-5 kHz noise (medium) | side -9 | red strike-through drawn 3.70-3.90 | starts about 150 ms before the stroke |
| 4.01-4.16, 4.36 | 0.16, 0.05 | short swish, then pop (low) | gap +2, -2 | card flip 4.07-4.33 | around the flip |
| 5.87-5.99 | 0.13 | tonal pop (medium) | side -7 | "INCREDIBLE." on the card | on the word |
| 6.36-6.46 | 0.11 | whoosh (high) | gap -4 | blur-push navy to navy, 6.50 | -107 / -57 |
| 12.36-12.59 | 0.24 | whoosh (low-medium, under speech) | est. -7 | blur-push to footage, 12.40 | -140 / -10 |
| 16.16-16.26 | 0.11 | whoosh (high) | est. -4 | blur-push to navy, 16.30 | -107 / -57 |
| 24.26-24.49 | 0.24 | whoosh (low-medium, under speech) | est. -7 | blur-push to footage, 24.30 | -140 / -30 |

- Whoosh on **5 of 5** blur-pushes (3 clear, 2 probable). No hard cuts in this clip.
- Whooshes 1.8 per 10 s; confident effects 3.2 per 10 s.
- `sound/fx_15.58.41.jpg`: (1) the whoosh as an arch of noise 1-12 kHz lying over the voice harmonics.
  (2) side channel around the strike-through: blip, thick low burst, then a ragged noise cloud. (3) one compact
  blob on "incredible".

### 15.58.43 (EN showcase, dark 3D scenes, no bed)

- Whoosh on **5 of 8** blur-pushes: 6.23 (0.23 s, gap -2), 9.73 (0.11 s, -4), 18.50 (0.22 s, -2), 25.00 (-5, under
  speech), 28.17 (0.10 s, -6, probable). Not detected at 1.00, 11.60 and 20.67 (p = 0.25, 0.76, 0.16); the one at
  11.60 falls in a pause, so there really is nothing loud there.
- Onset / peak vs picture: -70/+50, -190/-140, -117/-17, -140/0, -97/-57 ms.
- Chime: 4-5 parallel lines at 3.4-5 kHz, 0.36 s, at 3.80-4.16 on "network" (the boardroom lines light up). More
  short high tones (2.3-5.2 kHz, 0.12-0.2 s) at 22.45, 26.2, 27.85, 29.0 and three in a row at 30.23-30.82
  (puzzle still life; inference: one per piece, low confidence).
- Stereo accents: 0.27-0.57 (side -13) with the first caption, 1.58-1.78 (side -14) on the key word "mentors",
  12.25 and 16.23 in the UI scene, 18.16-18.63 (side -7, in a pause) leading into the push at 18.5. 15 more quiet ones.
- 2 hard camera cuts: nothing.
- `sound/fx_15.58.43.jpg`: (1) whoosh column. (2) the chime as a stack of thin horizontal lines above the
  voice. (3) side channel in the UI scene: three bursts 0.2-0.3 s apart.

### 15.58.46 (EN showcase, 3D props and counters, no bed)

| Time (s) | Dur | Class | Level | Picture | Onset / peak (ms) |
| --- | --- | --- | --- | --- | --- |
| 1.42-1.50 | 0.08 | short whoosh (medium) | est. -4 | iris transition, 1.53 | -110 / -60 |
| 5.81-6.04 | 0.23 | whoosh (high) | est. **+1** | push left, 5.90 | +10 / +140 |
| 6.67-6.78, 7.28-7.46 | 0.1-0.2 | high tones about 3.9-4.1 kHz (medium) | low | analog gauge scene 6.03-8.17 | - |
| 8.3-8.4 | 0.14 | weak noise (low) | est. -7 | pink light-leak flash 8.03-8.33 | +250 |
| 11.10-11.16 | 0.06 | very short whoosh (low-medium) | est. -5 | person shrinks into the phone, 11.17 | -67 / -47 |
| 16.13-16.22 | 0.09 | short whoosh (low-medium) | est. -5 | zoom-blur dissolve, 16.13 | +63 / +113 |
| 21.62-21.80 | 0.18 | whoosh (high) | est. **+1** | push left, 21.67 | +20 / +130 |
| 25.82-25.97 | 0.15 | tone 2.6 kHz with partials at 3-4.5 kHz (medium) | low | last frame before the outro | - |

- Both push-lefts have the loudest whooshes of the whole set, and they peak in the middle of the push rather
  than at its start.
- Nothing detected for: bulb rising (3.93), word swap "NOISE" (14.67), clock prop bridge (18.63), "3" popping in (22.9).
- Only 3 quiet stereo events: this edit is close to mono.
- `sound/fx_15.58.46.jpg`: (1) and (2) the two push-left whooshes, wide noise wedges. (3) the end tone as
  four short lines at 3-4.5 kHz above a low bar.

### 15.58.48 (EN showcase, navy graphics, no bed)

| Time (s) | Dur | Class | Level | Picture | Onset / peak (ms) |
| --- | --- | --- | --- | --- | --- |
| 4.84-5.06 | 0.23 | whoosh (high) | gap -3 | blur-out into scene, 4.73 | +7 / +147 |
| 7.0-9.4 | 5 tones of 0.1-0.3 s | high ding, 1.7-1.9 kHz with partials near 3.8 and 7.6 kHz (medium) | side -22 to -28 | app tiles pop in one by one (scene 4.93-9.97) | inference: one per tile |
| 9.63-9.73 | 0.11 | whoosh (high) | gap -4 | blur push left, 9.63 | -70 / -20 |
| 11.79-12.00 | 0.21 | whoosh (high) | est. -2 | blur push up, 11.70 | -10 / +90 |
| 13.89-13.98 | 0.10 | whoosh (high) | gap -4 | blur push left, 13.87 | +23 / +63 |
| 19.18-19.52 | 0.35 | whoosh (medium) | est. -4 | window zooms up and exits, 19.13 | +80 / +180 |
| 21.83-21.93 | 0.11 | whoosh (high) | est. -4 | blur push left, 21.83 | -70 / -20 |
| 24.74-24.95 | 0.22 | whoosh (high) | gap -3 | blur push up, 24.70 | +40 / +140 |

- Whoosh on **7 of 8** designed transitions. Missing: person shrinks into a window (16.97).
- Horizontal pushes use the 0.11 s version (3 of 3), vertical pushes and the blur-out the 0.21-0.23 s version (3 of 3).
- 3 hard camera cuts under the overlays: nothing. Whooshes 2.4 per 10 s.
- `sound/fx_15.58.48.jpg`: (1) whoosh. (2) side channel 7.2-9.0 s: thin lines at one pitch and its octaves,
  repeating. (3) the longer exit whoosh.

### 15.58.51 (DE creator, hard cuts with white flashes, sub drone bed)

- **No whoosh on any cut.** 12 tested cuts and flash-cuts: best est. level -8 dB, p = 0.11-1.0.
- The side channel is 15-24 dB more active within +-60 ms of the 18 hard cuts than around ordinary word starts
  (z = 3.8-4.2). Several cuts therefore carry a **quiet stereo sound** (side about -25 to -40 dB). Class unknown.
- Specific events (seen and measured):
  - 9.5-9.85: stereo noise burst at 1.2-3 kHz with low pulses (side -13) as the 3D podium render appears.
  - 14.28-14.75: chime, five lines at 2.0-4.5 kHz, 0.5 s, when the ellipse is drawn on "Unterbewusstsein".
  - 34.31-34.51: stereo high cluster (side -12) inside the flat diagram scene.
  - 37.08-37.50: **two-step rising tone**, 1.73 kHz then 2.0 kHz, ending on the flash cut at 37.43
    ("und plötzlich 10.000 Euro"). Same idea at 41.21-41.46 (1.27 kHz) before the cut at 41.50.
  - 36.7-37.5 and 40.9-41.5: low stereo rumble with ticks leading into those two cuts (seen, low level).
- Roughly 6-8 identifiable effects in 45 s, about 1.5 per 10 s (low confidence: the bed hides more).
- `sound/fx_15.58.51.jpg`: (1) a noise cloud on the side channel with low pulses under it. (2) chime lines
  above the voice. (3) two stepped horizontal lines ending at the cut.

### 15.58.55 (DE creator, landscape, loud stereo music)

- **No effects detectable.** 35 hard cuts against 84 control word starts: no band rises at the cut. The only hint is
  +3 dB in 30-90 Hz (z about 2), which fits cuts landing near beats rather than a sound effect.
- High tonal activity at 36.7-39.1 and 40.4-41.3 (4.7-8.7 kHz) cannot be separated from the music.
- Word cards, knockout masks, split screen, Google UI, phone mockup: nothing above the bed (floor here about -12 dB).
- `sound/fx_15.58.55.jpg`: all three panels show voice over horizontal music lines and no isolated event.

### 15.58.59 (DE creator, speaker shrinks into a window, quiet bed)

- **Soft high whoosh on 6 of 6 shrink/expand moves** (5.70, 22.77, 26.60, 38.77, 40.33, 51.97): only 3-10 kHz,
  about 0.3 s, peak in that band **-16 to -26 dB re voice** (speech itself reaches -24 dB there at p90). It is
  centred on the move: from about -0.15 s to +0.2 s.
- A small rising chirp (about 1.5 to 2 kHz, 50 ms) at the end of two expands (22.85, 52.0), seen.
- Short tonal blips of 0.12-0.3 s at 0.94-1.5 kHz: 13.7, 21.2-21.5, 26.5, 51.4. Inference: chip or step changes
  in the cards; low confidence.
- 2 hard jump cuts: nothing. Card rows, badges, counters: nothing detectable.
- The side channel shows speech-synchronous blobs at -23 to -28 dB all through the clip. Either fragments of a
  stereo bed or codec noise; unresolved, not counted as effects.
- `sound/fx_15.58.59.jpg`: (1)-(3) a faint arch of noise above 2 kHz over the voice at each move; in (2) and
  (3) a tiny upward hook after it.

### 15.59.02 (DE creator, chest graphics, stereo music)

- **The music drops out before the first flash transition and comes back on it.** Side channel is digital silence
  from 8.6 to 9.2 s, the bass falls about 20 dB from 8.3 s, everything returns at 9.3-9.6 s; the flash is at 9.32.
  Second flash (18.48): no change in the music.
- No whoosh on either flash (est. -13 and -15 dB, p = 0.27 and 0.59) and none on the 4 hard cuts.
- A 3.1 kHz tone of 0.12-0.2 s repeats 7 times in the first 8 s (0.87, 1.99, 5.14, 6.95, 7.30, 7.45, 7.97). Same
  pitch every time, so probably a note of the music, not an effect (inference).
- The chest graphics change every 0.5-1.0 s; no sound could be tied to them above the bed (floor about -12 dB).
- `sound/fx_15.59.02.jpg`: (1) the bass thinning out and a dark gap just before the flash. (2) nothing at the
  second flash. (3) side channel at the start: a steady band of music with short lines at 3 kHz.

### 15.59.05 (DE creator, landscape, stereo music)

- **No effects detectable.** 44 hard cuts against 93 control word starts: no excess in any band.
- Polarity-flipping word cards, icon grid, split screen, node diagram, phone mockups, letterbox: nothing above the bed.
- One short 3.5 kHz tone at 27.66-27.81 on the side channel as the phone flies in (27.63). Low confidence.
- `sound/fx_15.59.05.jpg`: voice over music lines in all three panels.

### 16.45.58 (EN creator, B-roll montage, bass-heavy music)

- **The music "drops" on a cut.** At the hard cut at 6.80 s the level jumps 19 dB within 20 ms (6.76 s) and the first
  bass hit lands 30 ms after the cut. Before that: a quieter intro pad.
- **Stereo sub booms lead into B-roll cuts.** Long ones (1.0-1.1 s, side about 0 dB re voice, 60 % of the energy
  below 120 Hz) at 1.57, 15.91 and 48.74; short ones (0.07-0.11 s) at 5.89, 15.13 and 38.26. They start
  **97-290 ms before** the nearest cut (-97, -290, -127, -137, -140 ms).
- Stereo ambience at 500-900 Hz under B-roll: 14.6-17.2 s ("factories all over the world"), 38.2-39.5
  ("supplier ships it"), 48.7-49.9. Inference: location sound for the B-roll, medium confidence.
- The 35 hard cuts as a group show no excess besides the side-channel activity above. Rapid montages (21.1-22.7,
  29.8-31.5): nothing visible.
- `sound/fx_16.45.58.jpg`: (1) a sharp vertical edge at the cut, bass filling in after it. (2) side channel:
  a steady band switching on at 14.6 s. (3) montage: voice only.

### 16.46.04 (DE creator, stereo-widened voice, no bed)

- **Opening riser:** noise swelling from -39 to -13 dB re voice over 0.35 s, a 100 ms hole, first word at 0.55 s.
- Nothing else detectable. 28 cuts and 58 graphic moves against control word starts: no excess.
- `sound/fx_16.46.04.jpg`: (1) a wedge of noise growing upward to 10 kHz, then black, then the voice.

### 16.46.07 (DE creator, stereo-widened voice)

- A 0.33 s soft pad (lines at about 1.0, 1.3 and 1.9 kHz plus a low throb) at -38 dB before the first word.
- Nothing else detectable. 17 cuts against control: no excess.
- `sound/fx_16.46.07.jpg`: (1) thin lines and a low haze, then the voice with a hard left edge.

## 5. Density and coverage (measured)

| Visual event | With a detectable sound | Without | Notes |
| --- | --- | --- | --- |
| Blur-push / push transitions, 5 showcase clips | **25 of 28** (21 clear, 4 probable) | 3 | all 3 misses are in `15.58.43` |
| Other designed transitions there (iris, zoom-blur, shrink x2, light leak, window exit, prop rise, prop bridge) | 5 of 8, all shorter or weaker | 3 | |
| Hard cuts, showcase clips | 0 of 6 | 6 | |
| Hard cuts, creator clips | no systematic sound on 142 cuts in 5 clips; quiet stereo activity at cuts in `15.58.51`; 5-6 sub booms before cuts in `16.45.58` | | floor about -12 dB |
| Caption lines and text swaps | 0 detectable | all | floor about -12 dB during speech |
| Shrink/expand of the speaker (`15.58.59`) | 6 of 6, soft | 0 | |

Effects per 10 s:

| Video group | Whooshes | All confident effects | Including possible quiet stereo events |
| --- | --- | --- | --- |
| 15.58.39 | 2.1 | 4.8 | 12.1 |
| 15.58.41 | 1.8 | 3.2 | 7.2 |
| 15.58.43 | 1.6 | 3.1 | 8.8 |
| 15.58.46 | 1.5 | 2.3 | 8.1 |
| 15.58.48 | 2.4 | 3.8 | 6.2 |
| 15.58.51 | 0 | about 1.5 | unknown |
| 15.58.59 | about 1.0 (soft) | about 1.7 | unknown |
| 16.45.58 | 0 | about 1.1 (booms) plus ambience beds | unknown |
| 15.58.55, 15.59.02, 15.59.05, 16.46.04, 16.46.07 | 0 | 0 to 0.3 | unknown |

## 6. Timing (measured, +-40 ms)

Clear whooshes on designed transitions in the showcase clips, n = 23:

| Quantity | Median | Middle half | Range |
| --- | --- | --- | --- |
| Onset minus first changed frame | **-70 ms** (2 frames early) | -112 to +5 ms | -190 to +63 ms |
| Peak minus first changed frame | **+7 ms** | -47 to +87 ms | -140 to +147 ms |
| Duration (10 dB below peak) | two clusters: **0.11 s** (11 cases, 0.08-0.11) and **0.22 s** (12 cases, 0.18-0.31) | | |
| Peak level re active voice | **-2.5 dB** | -3.7 to -1.7 dB | -5.5 to +1.2 dB |

- The sound starts first in 70 % of cases and by at least one frame in 61 %.
- The audible start is earlier than the "-10 dB" onset: the fade-in below that adds roughly 50-80 ms (seen).
- Push-left and push-up moves peak later (+90 to +147 ms): the whoosh peaks in the middle of the move, not on
  its first frame.
- Sub booms in `16.45.58` lead their cut by 97-290 ms (n = 5).
- The rising tone in `15.58.51` starts 350 ms before the cut and ends on it (n = 2).

## 7. Cross-video rules

Only what the data carries.

1. **Scene transitions get a whoosh; cuts do not.** 25 of 28 blur/push transitions against 0 of 6 hard cuts in the
   showcase clips, and no cut sound in 142 creator cuts. Confidence high for the showcase style, medium for "cuts
   are silent" in general (floor -12 dB).
2. **The whoosh is one sound in two lengths.** Same fingerprint in all five showcase clips: broadband 60 Hz to
   (at least) 12 kHz, 20 % of the energy below 500 Hz, 50 % at 0.5-3 kHz, 30 % above, centroid 2.0-2.6 kHz,
   noise-like, soft attack of about 80 ms. Lengths 0.11 s and 0.22 s at -10 dB (roughly 0.2 s and 0.35 s audible).
   Confidence high.
3. **Which length goes where is consistent inside a video, not across videos.** `15.58.39`: long into a graphic,
   short back to the person (7 of 7). `15.58.48`: long for vertical moves, short for horizontal ones (6 of 6).
   `15.58.41` and `15.58.43` fit neither rule cleanly. Confidence medium.
4. **The whoosh is loud: about 3 dB under the voice**, not 12. Verified on 10 whooshes that sit in speech pauses
   (-1 to -4 dB measured directly). This holds for clips **without** music. Confidence high.
5. **It starts about 2 frames before the picture moves and peaks as the move starts.** Confidence medium-high
   (n = 23, but timing is +-40 ms).
6. **Captions are silent.** No sound per word or per line was found anywhere. Confidence medium (floor -12 dB).
7. **Accents are rare and tied to a meaning:** a tonal pop on a payoff word (`15.58.39`, `15.58.41`: 4 cases, side
   -2 to -13 dB), a chime on a special drawing (`15.58.43`, `15.58.51`: 2 cases), a high ding per item when several
   things pop in (`15.58.48`: 5 tones), a rising two-step tone into a number reveal (`15.58.51`: 2 cases).
   Confidence medium that they exist, low on their exact character.
8. **Two schools.** Showcase edits: no music, gated voice at -14.3 LUFS, loud whooshes, 3-5 effects per 10 s.
   German creator edits: music bed about 16 dB under the voice, hard cuts, 0 to 1.5 detectable effects per 10 s.
   **No reference combines a music bed with loud whooshes.** Confidence high.
9. **With a bed, the music itself does the punctuation:** drop on a cut (`16.45.58`, 6.80 s), mute before a
   transition and re-entry on it (`15.59.02`, 8.4-9.3 s), sub booms into B-roll (`16.45.58`). One or two cases
   each, confidence low as a rule, high as an observation.
10. **Soft whoosh for moves of the person** (`15.58.59`): high band only, about 20 dB under the voice, centred on
    the move. One video, 6 of 6.

## 8. Recommended mapping for our pipeline

Everything in this table is a recommendation derived from section 7, so all of it is inference; the last column
says how strong the basis is. Levels are peak 50 ms RMS of the effect against the RMS of the voice while speaking.
Lead = effect start before the first changed frame.

| Event in our edit | Sound class | Level under voice | Lead | Max per 10 s | Basis |
| --- | --- | --- | --- | --- | --- |
| Blur-push person to full-screen scene | whoosh, long version (0.22 s at -10 dB, about 0.35 s audible), broadband, soft 80 ms attack | **-3 dB without music** (range -1 to -5); **-8 to -10 dB when a bed runs** | **70 ms (2 frames)**, peak on the first frame of the push | 2.5 | strong for no-music; the with-bed level is my guess, no reference shows it |
| Blur-push scene back to person | same whoosh, short version (0.11 s, about 0.2 s audible) | same | 70-100 ms | counts toward the 2.5 | strong (rule from `15.58.39`) |
| Scene to scene inside a graphic run (`flip`, `stretch` card swaps) | none | - | - | - | medium: text swaps had no sound |
| Hard cut (B-roll, jump cut, punch-in) | none | - | - | - | strong |
| Caption words | none | - | - | - | medium |
| Payoff word in its meaning colour (gold / red), `statement` key line | short tonal pop, 0.1-0.2 s, body at 300-800 Hz, may carry a low thump | -8 to -12 dB | 0 ms, on the word start | 1, and not within 0.4 s of a whoosh | medium that it exists, weak on level |
| Items popping in a row (`nodes`, list in `flip`, tiles) | high ding around 1.7-1.9 kHz with octave partials, 0.15-0.3 s, one per item | -18 to -22 dB | 0 ms | one burst of up to 5, once per video | weak (one clip) |
| `number` landing | two-step rising tone (about 1.7 then 2.0 kHz, 0.4 s in total) | -15 to -18 dB | **starts 350 ms before, ends on the landing** | 1-2 per video | weak (one clip, 2 cases) |
| Person shrinks into / grows out of a window, `search` / `phone` card flying in | soft high whoosh, 3-10 kHz only, 0.3 s | **-20 dB** | centred: starts 150 ms before | 1 | medium (6 of 6 in one clip) |
| Hand-drawn accent (circle, underline, strike-through) | chime (partials 2-5 kHz, 0.4-0.5 s) or a scratchy stroke for a strike-through | -18 to -22 dB | 0 to 150 ms | 1 per video | weak (3 cases) |
| Letterbox open / very first frame | optional noise riser 0.35 s into a 100 ms hole before the first word | peak -13 dB | ends 100 ms before the first word | once | weak (one clip) |
| Music bed, if we use one | steady, tonal or bass drone, no busy top end | **-16 dB** (references: -13 to -25) | - | - | strong for the level |
| Music punctuation, if a bed runs | mute the bed 0.6-0.9 s before the main transition and bring it back on it; or start the beat on a cut | - | re-entry within 30 ms of the cut | 1 per video | weak, but cheap and in two references |

Caps and master:

- Total effects: **at most 4 per 10 s without music, at most 1.5 per 10 s with a bed.** The references never exceed
  4.8 and 1.5.
- Never two effects inside 0.3 s except the ding burst.
- Master: **-14 LUFS integrated, true peak -1 dBTP**, voice compressed to an LRA of 2-5 LU. Five of 13 references
  sit at -14.2/-14.3.
- Decide per video which school it follows. Loud whooshes over a music bed appear in none of the 13.

## 9. Open points

- Whether captions carry a quiet tick. Needs the original files or ears.
- The true brightness of the whoosh above 12 kHz.
- What the quiet stereo events in the showcase clips are (5-19 per clip).
- Bed level in `16.46.07`, and whether `16.46.04` has a very quiet bed below -40 dB.
- All class names. A person listening to five moments would settle most of them: `15.58.39` at 5.5 s and 23.1 s,
  `15.58.48` at 7.5 s, `15.58.51` at 37.1 s, `16.45.58` at 15.9 s.
