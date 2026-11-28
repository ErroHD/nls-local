# Video FX: "everything moves" on the base video and the finished picture

Module `worker/lib/videofx.mjs`, tests `worker/lib/videofx.test.mjs` (23 tests, including real ffmpeg renders).
It plans camera effects for storytelling and returns ffmpeg filter chains for `motion.mjs`
(`compositeArgs` / `renderMotion`: `baseFilter`, `finalFilter`). Everything is time-pure and gated with
`enable`, so every frame outside an effect passes through **bit-exact** (framemd5 test), output size and fps
never change.

## API

```js
import { planVideoFx, verifyCuts } from './lib/videofx.mjs'

const v = await verifyCuts(video, cuts, fps) // one low-res scene pass; v.log for the worker log
const fx = planVideoFx({
  duration, width, height, fps, seed,     // from probeVideo(base)
  cuts: [3.2, 4.3, ...],                  // candidate shot boundaries (speech onsets, EDL rows, ...)
  detectedCuts: v.detected,               // picture changes found in the video; omit = cuts count as unverified
  events: [{ t, kind, end?, shake?, strength? }],
  dir,                                    // optional: where long expressions are written (default os.tmpdir()/nls-videofx)
  whipStyle,                              // optional 'whip' | 'zoom' (default: seeded, one style per video)
})
// fx.baseFilter(extraIndex)  -> "[0:v]...[base]"        (video UNDER the graphics)
// fx.finalFilter(extraIndex) -> "[fin_in]...[fin_out]"   (finished picture)
// fx.log (German, for the worker log), fx.plan (what was planned), fx.files (expression files written)
await renderMotion({ cards, video, out, tmpDir, baseFilter: fx.baseFilter, finalFilter: fx.finalFilter, ... })
```

| `kind` | Effect | Density rule |
| --- | --- | --- |
| `hit` | punch-in to 1.066-1.075 | punches at least 0.9 s apart, giant words win |
| `giant` | punch-in to 1.085-1.095 + camera shake | shake at least 3 s apart |
| `section`, `chapter` | white dip before the change + flash frame(s) after it | at least 6 s apart |
| `cut` | the caller picks this transition for the RGB-split glitch | at most 3 per minute, 20 s apart, never within 1 s of a flash, first after 3 s |
| `card` | with `end`: full-frame card, no base effects under it (they would be invisible) | - |
| (cuts) | push / pull on every calm stretch (shape depends on which edges are verified cuts, see below); whip or zoom-through on fast cuts | whip only on a verified cut with both shots 0.3-1.6 s, 6 s apart, max 6/min; auto glitch only on verified cuts |

`shake: true/false` forces or suppresses a shake on any event; `strength` scales a punch (clamped to 1.04-1.10).
Without any `cut` events the planner picks about one glitch per 25 s itself (seeded, on a verified cut).

Other exports: `detectCuts(video)` (the scene pass alone), `snapCuts(cuts, detected, fps)` and
`scenePeaks(frames)` (pure), `shotsOf`, `planFx`, `cameraExpr`, `flashExpr`, `whipFrames`, `glitchFrames`.

## Cut verification (review fix, 2026-11-07)

**The bug.** Push/pull and whip trusted the `cuts` list. A K2 push-in ends at up to 1.07 exactly on `b`, a
pull-out starts at up to 1.07 exactly on `a`, so a passed cut that is not a real shot boundary made the picture
snap 3-7 % in the middle of a shot, and a whip (5 % shift plus `dblur`) fired on a continuous shot. Both
production callers pass unchecked lists: the Studio path passes speech onsets
(`worker.mjs`: `cuts: cards.sentences.map((x) => x.start)`), the Erik path passes his EDL rows.

**Verification.** `verifyCuts(video, cuts, fps)` runs one scene pass on a 160 px wide copy
(`scale=160:-2,select='gte(scene,0)',metadata=print`) and reads the score of every frame. A frame is a cut when
its score is a local peak, at least 0.25, and at least 3x the median score of the frames 2-8 away. Measured:

| Footage | Real cuts score | Everything else |
| --- | --- | --- |
| Pexels portrait base (11 known cuts, 30 fps) | 0.42-0.78, all 11 found | nothing above 0.1 |
| Erik final job-c5a591bd (122 s, 60 fps) | 0.36-1.0 | fast-motion stretches score 0.2-0.39 on every frame (97.4-98.0 s, 75.9-77.1 s): a plain `gt(scene,0.25)` would call those cuts, the median-ratio rule rejects them |

Each passed cut snaps to a detected change within +-2 frames; the rest are dropped and logged
(`Video-FX: Schnitte: 60 übergeben, 57 am Bildwechsel bestätigt (43 verschoben), 3 verworfen`). Scan cost:
0.9-1.3 s for 23 s of 1080x1920 30 fps, 8.4-12.6 s for the 122 s 60 fps Erik final (machine under load from
parallel renders).

**Safety net in the planner.** Only verified cuts are hard edges. Unverified cuts (no `detectedCuts` passed, or
the dropped ones) stay as soft edges: they still split calm stretches (speech pauses), but the zoom must be
exactly 1.0 with zero speed on them. The push shape per stretch follows its edges (the video's start and end
count as verified):

| Start edge | End edge | Shape |
| --- | --- | --- |
| verified | verified | K2: linear from the cut, seeded in (3.6 %/s) or out (2.7 %/s), cap 7 % (unchanged) |
| verified | unverified | pull-out from the cut, ease-out to 1.0 (peak speed 2.7 %/s) |
| unverified | verified | push-in, ease-in from 1.0 (peak speed 3.6 %/s) |
| unverified | unverified | hump 1.0 -> peak -> 1.0 (`sin^2`), peak at most 1.04, peak speed at most 3.6 %/s |

A stretch longer than 8 s gets its edge window plus humps over the rest, so a long take keeps moving. Whips need
a verified cut and two verified shot lengths; auto glitches use verified cuts only. Without `detectedCuts` the
log says so (`11 Schnitte ungeprüft: Push/Pull läuft an ihnen weich auf 1.0 aus, keine Whips`).

**Second bug, found while proving the fix: one frame late at 60 fps.** Cut times are kept to 3 decimals; frame
2188 at 60 fps is 36.4667 s and was stored as 36.467, so `gte(T, 36.467)` opened the next push one frame after
the cut, and the zoom stepped on a frame where the picture does not change (Erik final: 24 such frames, luma step
up to 29.8 where the plain video has 0.0-3.7). Push windows now sit on whole frames and are gated half a frame
early. The reviewer's control cuts (44.333, 66.583, 1.35) happen to round down, which is why they looked clean.

**Proof** (`%TEMP%/claude/.../scratchpad/maxed/videofx-fix/`: `tools/cutcase.mjs` plans and renders one case
through `compositeArgs`, `tools/step.py` lists frames where our version steps more than 4 luma levels above the
plain video, `tools/at.py` prints the step at given times; no events, so only cut-driven effects run):

| Case | Cuts passed | Planned | Flagged frames |
| --- | --- | --- | --- |
| A: real cuts +0.35 s, no `detectedCuts` (production today) | 11, unverified | 1 ease-out, 10 humps, 1 ease-in, 0 whips | **0** (worst excess +2.1 luma: the slow zoom on a static frame) |
| B: same, with `verifyCuts` | 11, all dropped | same shapes as A | **0** |
| C: the real cuts, with `verifyCuts` | 11, all kept | K2 linear as before, 2 whips | 6, all on the 2 planned whips (4.3 s, 11.0 s) |
| M: 6 real + 5 shifted, with `verifyCuts` | 6 kept, 5 dropped | K2 at the real cuts, ease to 1.0 at the dropped ones | **0** |
| E: Erik final, his 61 EDL rows, with `verifyCuts` | 57 kept, 3 dropped (+ t=0) | 61 windows, 2 zoom-throughs, 3 glitches | 9, all on the planned glitch and zoom-throughs |

The reviewer's frames, luma step plain vs ours, before and after the fix (case A):

| t (s) | Plain | Before | After |
| --- | --- | --- | --- |
| 10.467 | 7.0 | 39.3 | 7.0 |
| 12.667 | 1.8 | 33.4 | 1.5 |
| 11.367 | 5.6 | 21.6 | 5.5 |
| 3.567 | 7.3 | 15.1 | 7.3 |
| 4.633 (whip planned on a speech onset) | 3.7 | 19.6 | 3.7 |

Erik final, the frame after a cut (60 fps container, his footage is 30 fps with doubled frames, so plain is
about 0 there): 36.483 s 12.2 -> 0.0, 38.783 s 23.6 -> 1.1, 64.533 s 29.8 -> 3.9, 71.083 s 21.1 -> 0.6.

Unit tests read the zoom back out of the real `perspective` expression frame by frame (a small JS evaluator for
the functions videofx emits): unverified cuts give no frame-to-frame zoom change above 0.0025 anywhere (a snap was
0.03-0.07) and exactly 1.0 on every passed cut; verified cuts step only on a cut frame or a whip frame; the 60 fps
case steps on frames 2188, 2326, 3871 and not one later. `detectCuts` runs on a rendered lavfi video (testsrc2,
mandelbrot, testsrc; cuts at 1.5 and 3.0 s) and finds exactly [1.5, 3]; `verifyCuts` keeps cuts 1 and 2 frames
off and drops 2.2 and 0.8.

## Measured against the references

**Push / pull (K2 speaker shots, measured with a 12-patch phase-correlation tracker, `scratchpad/maxed/videofx/tools/track.py`).**
Every K2 speaker shot moves: a linear, centred zoom at constant rate, starting on the cut.

| K2 shot (s) | Zoom per second | Direction |
| --- | --- | --- |
| 0.02-2.35 | 2.6 % | pull-out |
| 4.68-6.28 | 3.8 % | push-in |
| 19.17-22.02 | 2.6 % | pull-out |
| 36.63-39.55 | 2.7 % | pull-out |
| 39.58-42.15 | 3.0 % (with a slight drift) | push-in |
| 64.63-66.15 | 3.8 % | push-in |

Rebuilt: push-in 3.6 %/s, pull-out 2.7 %/s, linear from the cut, direction seeded (60 % in), total capped at
7 % (longer shots move slower), shots shorter than 0.8 s and shots with a punch stay still. This K2 shape runs
only between two **verified** cuts (see Cut verification). A shot longer than 8 s pushes in over its last 8 s
with an ease-in, and humps (1.0 -> 1.04 -> 1.0) keep the rest of it moving. Push and pull always end (or start)
at 1.0, so nothing stays scaled.

**Punch-in.** None of the references zooms a talking head (K1/K2 are hard cuts; T1's push-ins are 1.0 -> 1.8
UI moves: 170 ms acceleration, then expo-out, peak speed at 27 % of the move). The punch follows REFERENZEN S12
and the brief: 1.06-1.10 in 120 ms `easeOutCubic`, back to 1.0 in 420 ms `easeInOutSine`. Measured on our
render (patch tracker against the untouched source, still image, 30 fps):

| t from the event | 0 | +33 ms | +67 | +100 | +133 | +200 | +300 | +400 | +500 | +533 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| hit (amp 0.067) | 1.000 | 1.041 | 1.060 | 1.066 | 1.066 | 1.060 | 1.040 | 1.017 | 1.001 | 1.000 |
| giant (amp 0.085) | 1.014* | 1.053 | 1.077 | 1.085 | 1.085 | 1.078 | 1.052 | 1.022 | 1.002 | 1.000 |

\* the shake's zoom floor on its first frame. Same curve at 60 fps on the landscape Pexels render and on the Erik final.

**Shake** (giant words): 3 frames at 30 fps, 5 at 60 fps (75 ms), first offset 0.6 % of the short side
(6.5 px at 1080), then x0.55 per frame with alternating sign and a seeded direction. Measured: (+6.35, +0.52),
(-3.58, +0.46), (+1.64, -0.63) px. While shaking the zoom never drops below what covers the shift (no edge shows).

**White dip + flash (T2, measured per frame at 11.45-11.65 s, 30 fps).** T2's scene change ramps to white over
the 5 frames before the change: alpha 0.07, 0.24, 0.48, 0.72, 0.92, then a hard cut to the next scene. Rebuilt
as a linear ramp over 165 ms ending at the change, plus the flash frame(s) after it (alpha 0.5 at 30 fps;
0.5 and 0.22 at 60 fps), so the new section comes out of white. Measured on our 60 fps render (alpha against
the source): 0.09, 0.30, 0.48, 0.67, 0.88, 0.96 | change | ~0.5, ~0.25. Implemented with `eq`
(contrast 1-a, brightness a(235/256-0.5), saturation 1-a): blends to video white 235, no clipping.

**RGB split (glitch).** 3 frames at 30 fps (-1, 0, +1 around the cut), 4 at 60 fps; red/blue apart by
10 px, 6 px (+1 px vertical), 3 px at 1080 wide (strongest on the cut frame). Done in YUV with `geq` (the
per-pixel RGB maths; test: equals `rgbashift` within PSNR > 38 dB), only on the glitch frames. `rgbashift`
itself would need planar RGB on every frame (+2.7 ms per frame and a colour round trip for the whole video).

**Whip / zoom-through on fast cuts** (REFERENZEN S11: 2-4 frames of motion blur, then the cut). One style per
video: `whip` = outgoing frame(s) shift 5 % W away with horizontal `dblur` (radius 3 % W), incoming frames
arrive from the other side and settle (30 fps: 1 + 2 frames, 60 fps: 2 + 3); a 1.10 zoom on those frames keeps
the shifted picture covering the frame. `zoom` = outgoing frames zoom to 1.14, incoming start at 1.12 and settle,
with a light `gblur` (0.6 % of the short side). Checked frame by frame on the Pexels renders: clean, no edges.
Only on verified cuts.

## How it is built

- **Camera = one `perspective` filter** (sub-pixel, cubic). A per-frame `scale` + `crop` was tested first and
  rejected: integer crop sizes made a 1.00 -> 1.04 push stutter (edge step 0 to 1.2 px per frame for an ideal
  0.24) and `crop` keeps the configured input size, so the picture drifted up to 37 px off-centre. `perspective`
  with an identity mapping is exact (PSNR inf), and the push measured smooth (0.12-0.41 px per frame, tracker noise).
- Its expressions only know `in` (frame count): measured `in = n + 1`, counted on every frame even while the
  filter is disabled by `enable`, so `T = (in-1)/fps`. Push windows are put on whole frames and gated half a
  frame early (see the 60 fps bug above).
- All zoom terms multiply: `Z = (1 + push) * (1 + punch) * (1 + whip)`, floored by the shake margin; the four
  source corners are `W/2 -+ (W/2 +- dx)/Z`, `H/2 -+ (H/2 +- dy)/Z`.
- **Long expressions go to files** (`/x0='C\:/.../fx-<hash>-x0.txt'`, ffmpeg 7+ option-from-file syntax).
  Windows caps a command line at 32767 characters; a 2-minute video has about 8 x 6 KB of corner expressions.
  With files, the whole `-filter_complex` part of the effects stays at 3-4 KB (122 s Erik final: 3.8 KB; test: a
  dense 2-minute plan stays under 6 KB). Files are named by a hash of the plan; pass the job's tmp dir as `dir`.

## Proof on real footage

Work files: `%TEMP%/claude/.../scratchpad/maxed/videofx/` (`tools/mkbase.mjs` builds the Pexels bases with a known
cut list, `tools/runfx.mjs` plans + renders through `compositeArgs`, `tools/track.py` measures zoom/shift per frame,
`tools/lumacurve.py` the white blend, `out/*.jpg` the strips). Cut verification: `scratchpad/maxed/videofx-fix/`
(table above).

- Pexels portrait 1080x1920 30 fps, 23 s, 11 cuts, 8 events: 6 punches, 7 push/pull, 2 shakes, 1 flash, 1 glitch,
  2 whips (`out/fx-p30.mp4`, strips `out/strip-*.jpg`, `out/whipframes.jpg`, `out/glitchframes.jpg`).
- Pexels landscape 1920x1080 60 fps, same plan with `zoom` style (`out/fx-l60.mp4`, `out/zoomthrough.jpg`,
  `out/glitch-l60.jpg`).
- Erik storytelling final `job-c5a591bd/final.mp4` (122.5 s, 1080x1920, 60 fps, 54 detected cuts, 36 synthetic
  events): 30 punches, 17 push/pull, 6 shakes, 4 flashes, 3 glitches (`out/fx-erik.mp4`; plain vs ours:
  `out/erik-giant-h.jpg`, `out/erik-flash-h.jpg`).

**Render cost.** Erik final: plain composite 37.5 s, with all effects 76 s. Nearly all of it is `perspective`
resampling (7.4 ms per enabled 1080x1920 frame, not SIMD), which runs on every push/punch frame; the
final-picture filters add about 3 s. Pexels portrait 23 s at 30 fps: 3.8 s -> 6.5-8 s. Re-measured after the cut
fix with the machine at 85 % load from parallel renders: plain 5.0 s, ours 9.5 s (unverified cuts) and 12.9 s
(verified, whips). The humps put `perspective` on nearly every frame of calm footage, so budget about 2-2.5x the
plain composite for the base pass. Small next to the overlay's per-frame Chrome screenshots, but not free.

## Open points

- **Wire `verifyCuts` into the caller** (`worker/lib/storyfx.mjs`, not this module's file). Until then both
  production paths run in the safe unverified mode: clean, everything still moves, but no K2 linear push from the
  cut and no whips. The change in `storyFilters`, after `probeVideo`:
  `const v = await verifyCuts(video, cuts, info.fps).catch(() => null); if (v) log(v.log)`, then pass
  `detectedCuts: v?.detected` to `planVideoFx`.
- Detected changes that were not passed as cuts are ignored (as the review asked). They could become verified
  edges too; a false one would sit on a big picture change, where a zoom step is masked anyway.
- `perspective` cost: if render time matters more than smooth sub-pixel motion, pushes could switch to
  `interpolation=linear` (5 ms instead of 7.4 ms per frame) or be limited to shots up to about 4 s.
- REFERENZEN S12 says a zoom punch should never coincide with an overlay graphic; the brief asks for punches on
  hits and giant words. The planner follows the brief; the caller decides which events it passes as `hit`.
- Base effects under full-frame cards are wasted work unless the caller passes the card's `end`.
- The flash sits on the finished picture (captions included), as a white dip does in T2.
