# SFX library: measured catalogue

Measured 2026-11-07 with ffmpeg 8.0.1 (`ebur128=peak=sample+true`, clips padded with 1 s of silence so sub-400 ms transients get a momentary reading) and numpy (2048-pt STFT, 5 ms RMS envelope). Script: `scratchpad/learn/sfx/analyze.py`, raw data `sfx.json`.

Libraries: `sfx-nls` = the user's Essentials SFX Pack (`C:/Users/ErroHD/Documents/Tiktok Videos/sfx-nls`), `erik` = Erik's proven sounds (`C:/Users/ErroHD/Documents/Tiktok Videos/erik-editor/sounds`).

Zip check: `Downloads/Essentials SFX Pack.zip` holds 23 audio files (ignoring `__MACOSX` and `.DS_Store`). Missing from sfx-nls: none. Size mismatches: none. The zip's `Grid Trend SFX/` subfolder (7 MP3s) is flattened into sfx-nls.

## Columns

- **dur**: file length in ms. **eff**: effective length, from onset (-20 dB re envelope max) until the envelope falls below -40 dB re max.
- **peak**: sample peak dBFS on the original channels. **I**: integrated LUFS. **Mmax**: max momentary LUFS (400 ms). For short SFX, Mmax is the loudness that counts against the voice, so gain is computed from it.
- **atk**: ms from onset to envelope peak. **hit@**: ms from file start to the envelope peak. Start the clip `hit@` ms before the frame the sound should land on.
- **cent**: energy-weighted spectral centroid in Hz. **slope**: centroid change from the 1st to the 2nd half (a whoosh with slope below -800 Hz is relabelled `swoosh-down`). **<200Hz**: share of energy below 200 Hz (a phone speaker cannot play it; it only costs headroom and muddies the voice).
- **gain**: dB to apply so the clip's Mmax hits its kind target under a -14 LUFS voice: click/tap/shutter -26, tick -28, pop -25, whoosh/swoosh -24, hit/boom -22, riser -26, chime/notification -25, typing -30 LUFS (about 10-16 LU under the voice).
- **flag**: GOOD = eff <= 700 ms, centroid >= 1500 Hz and < 20 % energy under 200 Hz. BAD = eff > 1500 ms, or >= 50 % energy under 200 Hz with eff > 300 ms. `ok short thump` = mostly low energy but <= 300 ms; usable with a 150 Hz high-pass.

## Catalogue

| lib | file | kind | dur | eff | peak dBFS | I LUFS | Mmax LUFS | atk ms | hit@ ms | cent Hz | slope | <200Hz % | gain dB | flag |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| erik | `click_snap.wav` | click | 62 | 46 | -1.0 | -23.5 | -23.5 | 5 | 5 | 5148 | +0 | 0.3 | -2.5 | GOOD short+light |
| erik | `toggle_on.wav` | click | 167 | 86 | -1.0 | -18.3 | -18.3 | 5 | 5 | 5790 | +598 | 0.0 | -7.7 | GOOD short+light |
| sfx-nls | `Mouse Click.WAV` | click | 511 | 116 | -3.3 | -25.3 | -24.5 | 83 | 129 | 7843 | +119 | 0.1 | -1.5 | GOOD short+light |
| erik | `pro_tap_finger.wav` | tap | 90 | 36 | -1.0 | -19.1 | -19.1 | 13 | 13 | 1084 | +0 | 98.9 | -6.9 | ok short thump |
| erik | `tap_glass.wav` | tap | 152 | 63 | -1.0 | -23.8 | -23.8 | 5 | 5 | 1334 | -50 | 87.7 | -2.2 | ok short thump |
| erik | `pro_pop_in_round.wav` | pop | 172 | 152 | -1.0 | -19.1 | -19.1 | 16 | 20 | 1067 | +34 | 97.4 | -5.9 | ok short thump |
| erik | `ui_pop_blip.wav` | pop | 118 | 35 | -1.0 | -17.6 | -17.6 | 10 | 16 | 1810 | +0 | 0.0 | -7.4 | GOOD short+light |
| sfx-nls | `Gear.WAV` | tick | 650 | 650 | -0.0 | -15.1 | -13.9 | 324 | 324 | 5254 | +76 | 5.5 | -14.1 | GOOD short+light |
| sfx-nls | `Timer.WAV` | tick | 1927 | 1868 | -1.0 | -29.5 | -26.2 | 975 | 1024 | 7822 | -99 | 0.0 | -1.8 | BAD boomy/long |
| erik | `shutter_dslr.wav` | shutter | 242 | 132 | -1.0 | -22.5 | -22.5 | 36 | 42 | 1997 | -381 | 13.8 | -3.5 | GOOD short+light |
| erik | `shutter_quick.wav` | shutter | 160 | 86 | -1.0 | -23.2 | -23.2 | 24 | 24 | 2758 | -339 | 12.2 | -2.8 | GOOD short+light |
| sfx-nls | `Camera Burst.MP3` | shutter | 444 | 384 | -0.8 | -20.7 | -18.9 | 349 | 375 | 7163 | +4 | 0.0 | -7.1 | GOOD short+light |
| sfx-nls | `Camera Clicks.WAV` | shutter | 348 | 324 | -0.4 | -20.8 | -18.7 | 192 | 217 | 7272 | +593 | 0.0 | -7.3 | GOOD short+light |
| sfx-nls | `Camera Shutter Click.MP3` | shutter | 366 | 282 | -3.4 | -21.3 | -21.2 | 193 | 238 | 8310 | -1146 | 0.1 | -4.8 | GOOD short+light |
| sfx-nls | `Camera Shutter.WAV` | shutter | 348 | 278 | -0.8 | -20.3 | -20.2 | 101 | 154 | 7096 | -104 | 0.0 | -5.8 | GOOD short+light |
| sfx-nls | `DSLR Camera Click.MP3` | shutter | 209 | 124 | -4.2 | -29.9 | -29.2 | 86 | 118 | 6279 | +395 | 0.1 | +3.2 | GOOD short+light |
| sfx-nls | `Rapid Fire Shutter.MP3` | shutter | 1306 | 635 | -7.4 | -26.1 | -23.7 | 595 | 665 | 6499 | +145 | 1.8 | -2.3 | GOOD short+light |
| sfx-nls | `Reflex Lens Clicks.MP3` | shutter | 627 | 582 | -1.1 | -22.3 | -20.7 | 292 | 318 | 7373 | -213 | 0.0 | -5.3 | GOOD short+light |
| sfx-nls | `Single Camera Click.MP3` | shutter | 209 | 149 | -0.9 | -23.9 | -23.1 | 68 | 108 | 7311 | -998 | 0.0 | -2.9 | GOOD short+light |
| erik | `pro_whoosh_big_swell.wav` | whoosh | 805 | 514 | -1.0 | -15.0 | -13.8 | 229 | 354 | 580 | -60 | 97.3 | -10.2 | BAD boomy/long |
| erik | `pro_zip_up.wav` | whoosh | 350 | 222 | -1.0 | -6.9 | -6.0 | 163 | 169 | 2083 | +2304 | 7.1 | -18.0 | GOOD short+light |
| erik | `swipe_flick.wav` | whoosh | 568 | 281 | -1.0 | -19.0 | -18.8 | 69 | 131 | 2382 | -367 | 21.4 | -5.2 | ok |
| erik | `whoosh_big_thump.wav` | whoosh | 1030 | 776 | -1.0 | -16.3 | -14.4 | 83 | 138 | 2835 | -549 | 74.1 | -9.6 | BAD boomy/long |
| erik | `whoosh_fast_crisp.wav` | whoosh | 1056 | 497 | -1.0 | -16.8 | -15.1 | 94 | 130 | 2082 | +98 | 10.0 | -8.9 | GOOD short+light |
| erik | `whoosh_fast_tight.wav` | whoosh | 536 | 204 | -1.0 | -16.7 | -16.7 | 57 | 160 | 2012 | +363 | 1.7 | -7.3 | GOOD short+light |
| sfx-nls | `Knife Draw.WAV` | whoosh | 1045 | 936 | -4.6 | -18.7 | -15.7 | 206 | 249 | 7232 | -761 | 0.2 | -8.3 | ok |
| sfx-nls | `Shutter X Woosh.MP3` | whoosh | 888 | 229 | -3.8 | -24.6 | -23.7 | 149 | 176 | 6202 | +538 | 0.7 | -0.3 | GOOD short+light |
| sfx-nls | `Woosh.WAV` | swoosh-down | 697 | 563 | -0.0 | -15.2 | -12.9 | 83 | 145 | 1285 | -1012 | 82.6 | -11.1 | BAD boomy/long |
| erik | `pro_typing_run_soft.wav` | typing | 1755 | 1647 | -1.0 | -19.3 | -17.4 | 525 | 529 | 8862 | +121 | 0.0 | -12.6 | BAD boomy/long |
| sfx-nls | `Mac Typing.WAV` | typing | 1115 | 1073 | -1.7 | -25.9 | -24.0 | 293 | 335 | 7365 | -178 | 18.9 | -6.0 | ok |
| erik | `mallet_up4.wav` | chime/ding | 749 | 683 | -1.0 | -9.2 | -7.4 | 336 | 336 | 2804 | +1311 | 0.0 | -17.6 | GOOD short+light |
| erik | `pro_notify_ding_2045.wav` | chime/ding | 360 | 298 | -1.0 | -11.1 | -11.1 | 5 | 5 | 2820 | -516 | 0.0 | -13.9 | GOOD short+light |
| erik | `shimmer_m2.wav` | chime/ding | 4200 | 3198 | -1.0 | -16.6 | -9.9 | 30 | 30 | 5852 | -2598 | 0.0 | -15.1 | BAD boomy/long |
| sfx-nls | `Ding.WAV` | chime/ding | 2020 | 1042 | -13.1 | -35.1 | -28.4 | 10 | 41 | 8992 | -1806 | 0.0 | +3.4 | ok |
| erik | `notify_m2.wav` | notification | 1800 | 1508 | -1.0 | -18.3 | -12.1 | 4 | 4 | 1443 | -124 | 0.0 | -12.9 | BAD boomy/long |
| sfx-nls | `iPhone Charging.WAV` | notification | 998 | 937 | -9.6 | -25.4 | -22.2 | 570 | 631 | 693 | +83 | 1.0 | -2.8 | ok |
| sfx-nls | `Message Tone.WAV` | notification | 952 | 807 | -1.1 | -10.9 | -8.6 | 9 | 75 | 691 | +303 | 0.0 | -16.4 | ok |
| erik | `pro_riser_roll.wav` | riser | 1300 | 784 | -1.0 | -12.4 | -9.5 | 761 | 1277 | 4654 | +1672 | 0.8 | -16.5 | ok |
| erik | `riser_build.wav` | riser | 1758 | 823 | -1.0 | -18.1 | -15.3 | 450 | 1201 | 4771 | -5862 | 89.0 | -10.7 | BAD boomy/long |
| sfx-nls | `Metallic Riser.WAV` | riser | 1649 | 1313 | -0.2 | -12.9 | -8.8 | 1113 | 1399 | 3150 | +643 | 58.0 | -17.2 | BAD boomy/long |
| sfx-nls | `Punch Stop Riser.WAV` | riser | 813 | 459 | -0.7 | -15.8 | -13.4 | 380 | 712 | 2050 | +884 | 96.4 | -12.6 | BAD boomy/long |
| sfx-nls | `Reverse Crash.WAV` | riser | 1997 | 871 | -4.6 | -19.5 | -15.3 | 829 | 1859 | 2382 | +32 | 20.5 | -10.7 | ok |
| erik | `cut_hit_punch.wav` | hit/boom | 282 | 265 | -1.0 | -15.5 | -15.5 | 57 | 57 | 1055 | +865 | 82.0 | -6.5 | ok short thump |
| erik | `impact_punch.wav` | hit/boom | 2845 | 1673 | -1.0 | -18.8 | -12.2 | 65 | 65 | 1579 | -594 | 89.3 | -9.8 | BAD boomy/long |
| erik | `pro_impact_short.wav` | hit/boom | 667 | 634 | -1.0 | -17.4 | -14.9 | 175 | 175 | 2908 | -1619 | 92.9 | -7.1 | BAD boomy/long |
| erik | `pro_sub_drop_quick.wav` | hit/boom | 1000 | 917 | -1.0 | -10.2 | -8.0 | 250 | 250 | 145 | -29 | 99.6 | -14.0 | BAD boomy/long |
| sfx-nls | `Cinematic Impact.WAV` | hit/boom | 2299 | 2287 | -0.3 | -12.2 | -7.0 | 666 | 678 | 415 | -116 | 99.3 | -15.0 | BAD boomy/long |
| sfx-nls | `Heartbeat.WAV` | hit/boom | 2067 | 2065 | -1.5 | -14.2 | -12.6 | 417 | 417 | 100 | +2 | 98.2 | -9.4 | BAD boomy/long |

**Short and light, safe under voice (21):** `Camera Burst.MP3`, `Camera Clicks.WAV`, `Camera Shutter Click.MP3`, `Camera Shutter.WAV`, `DSLR Camera Click.MP3`, `Gear.WAV`, `Mouse Click.WAV`, `Rapid Fire Shutter.MP3`, `Reflex Lens Clicks.MP3`, `Shutter X Woosh.MP3`, `Single Camera Click.MP3`, `click_snap.wav`, `mallet_up4.wav`, `pro_notify_ding_2045.wav`, `pro_zip_up.wav`, `shutter_dslr.wav`, `shutter_quick.wav`, `toggle_on.wav`, `ui_pop_blip.wav`, `whoosh_fast_crisp.wav`, `whoosh_fast_tight.wav`.

**Boomy or long, keep out from under voice (15):** `Cinematic Impact.WAV` (long + boomy), `Heartbeat.WAV` (long + boomy), `Metallic Riser.WAV` (boomy), `Punch Stop Riser.WAV` (boomy), `Timer.WAV` (long), `Woosh.WAV` (boomy), `impact_punch.wav` (long + boomy), `notify_m2.wav` (long), `pro_impact_short.wav` (boomy), `pro_sub_drop_quick.wav` (boomy), `pro_typing_run_soft.wav` (long), `pro_whoosh_big_swell.wav` (boomy), `riser_build.wav` (boomy), `shimmer_m2.wav` (long), `whoosh_big_thump.wav` (boomy).

## Which file for which visual event

The voice sits at -14 LUFS integrated. Gains below are measured, not guessed. Each one moves the clip's Mmax to its kind target. Apply the gain, add a 150 Hz high-pass on every SFX that plays under voice, and place the clip `hit@` ms early so the transient lands on the frame.

| visual event | first choice | gain dB | hit@ ms | alternative | gain dB | note |
|---|---|---:|---:|---|---:|---|
| Jump cut / hard cut (Just Cut), accent cuts only | `erik/whoosh_fast_tight.wav` | -7.3 | 160 | `sfx-nls/Shutter X Woosh.MP3` | -0.3 | Not on every cut. One accent every 3-4 cuts, otherwise the cut stays silent. |
| Caption keyword / emphasis word pops in | `erik/ui_pop_blip.wav` | -7.4 | 16 | `erik/click_snap.wav` | -2.5 | Both are under 50 ms effective, so they never mask a syllable. |
| Title card / text block slides in | `erik/swipe_flick.wav` | -5.2 | 131 | `erik/whoosh_fast_crisp.wav` | -8.9 | crisp: 10 % low energy, eff 497 ms. |
| Element drops or exits downward (swoosh-down) | `sfx-nls/Woosh.WAV` + 150 Hz HPF | -11.1 | 144 | `erik/swipe_flick.wav` | -5.2 | Woosh.WAV is the only measured falling-pitch whoosh, but 83 % of its energy is under 200 Hz. Without the HPF, use swipe_flick. |
| Big scene change / chapter transition (storytelling) | `erik/whoosh_fast_crisp.wav` | -8.9 | 130 | `erik/whoosh_big_thump.wav` | -9.6 | big_thump is 74 % low energy, so only in voice gaps. |
| Photo / screenshot / freeze frame | `erik/shutter_quick.wav` | -2.8 | 24 | `sfx-nls/Single Camera Click.MP3` | -2.9 | `sfx-nls/Camera Shutter.WAV` (-5.8, hit@155) for a fuller shutter. |
| Photo grid / Grid Trend burst | `sfx-nls/Camera Burst.MP3` | -7.1 | 375 | `sfx-nls/Rapid Fire Shutter.MP3` | -2.3 | Rapid Fire runs 1.3 s, so trim it to the grid length. |
| Lens / zoom-in punch on a still | `sfx-nls/Reflex Lens Clicks.MP3` | -5.3 | 317 | `erik/shutter_dslr.wav` | -3.5 |  |
| UI tap / button press in screen recording | `erik/toggle_on.wav` | -7.7 | 5 | `sfx-nls/Mouse Click.WAV` | -1.5 | `erik/tap_glass.wav` (-2.2) is a short thump; HPF 150 Hz. |
| Checklist tick / counter step | `sfx-nls/Gear.WAV` (trim to 1 tooth) | -14.1 | 324 | `sfx-nls/Timer.WAV` | -1.8 | Timer is 1.9 s long, so only for a visible countdown, trimmed. |
| Typewriter text reveal | `sfx-nls/Mac Typing.WAV` | -6.0 | 335 | `erik/pro_typing_run_soft.wav` | -12.6 | Trim to the reveal length and fade the last 80 ms. |
| Reveal / correct answer / checkmark | `erik/pro_notify_ding_2045.wav` | -13.9 | 5 | `erik/mallet_up4.wav` | -17.6 | mallet_up4 rises (slope +1311 Hz), so use it for a list completing. |
| Chat bubble / message notification | `sfx-nls/Message Tone.WAV` | -16.4 | 74 | `erik/notify_m2.wav` | -12.9 | Message Tone's centroid is 691 Hz, inside the voice band, so it needs a voice gap. notify_m2 is 1.8 s; fade it out at 600 ms. |
| Build-up before a reveal (storytelling) | `erik/pro_riser_roll.wav` | -16.5 | 1277 | `sfx-nls/Reverse Crash.WAV` | -10.7 | Reverse Crash peaks at 1860 ms, so start it 1.86 s before the cut. Avoid `riser_build.wav` (ends in a sub boom, 89 % under 200 Hz). |
| Hook punch / story beat (storytelling) | `erik/cut_hit_punch.wav` | -6.5 | 57 | `erik/pro_impact_short.wav` | -7.1 | Only where the voice pauses. Both are mostly low energy; the HPF keeps their click. |
| End card / logo / outro sparkle | `erik/shimmer_m2.wav` (trim to 1.2 s + fade) | -15.1 | 30 | `sfx-nls/Ding.WAV` | +3.4 | Ding is 1.04 s effective at -28 LUFS Mmax, so it is the one clip that needs a boost. |

### Do not put under voice

- `sfx-nls/Cinematic Impact.WAV` (2.3 s, 99 % under 200 Hz), `sfx-nls/Heartbeat.WAV` (2.1 s, 98 %), `erik/pro_sub_drop_quick.wav` (99.6 %), `erik/impact_punch.wav` (eff 1.7 s, 89 %). They are pure sub energy: a phone speaker plays almost nothing of them, but they eat headroom. Use them only in silent beats, such as a storytelling cold open or a black frame before the reveal, at Mmax -18 LUFS or lower.
- `sfx-nls/Metallic Riser.WAV` and `sfx-nls/Punch Stop Riser.WAV` are 58 % and 96 % low energy. Use `erik/pro_riser_roll.wav` (0.8 % low) instead.
- `erik/pro_whoosh_big_swell.wav` (97 % low, centroid 580 Hz) is a boom dressed as a whoosh. Prefer `whoosh_fast_crisp` or `whoosh_fast_tight`.
- `erik/shimmer_m2.wav` (4.2 s) and `sfx-nls/Timer.WAV` (1.9 s) are long. Trim them before use.

### Density rules for short-form

- Just Cut: about 1 SFX per 2-3 s of speech, at most 1 per 1 s. Whooshes go on accent cuts only. Pops follow the keyword caption, never every word.
- Storytelling: SFX mark the structure (hook hit, riser into the reveal, ding on the payoff, shimmer on the end card) rather than every cut.
- Never stack two transients within 120 ms. When a pop and a whoosh fall on the same frame, keep the whoosh.
- The Mmax targets assume no ducking. Under these gains the SFX already sit 10-16 LU below the voice.
