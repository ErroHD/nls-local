# Just cut look from the people references (2026-11-15)

Source: the 10 videos in `Downloads/dwadwq` (one analysis per video in this folder), user 2026-11-15: "die Glow-Scheiße
... sieht viel zu scammy aus ... orientierst du dich bitte an diesen, von den Personen". The 17 motion references of
2026-11-13/14 are second rank (`../camera-refs-2026-11-14.md`, `../motion-refs-2026-11-13.md`).

## What the references share (measured, all 10)

- **No glow, no neon, no 3D tunnels, no gradient text.** Flat fills, hairlines, one accent per video.
- **Emphasis by size, not colour.** One big key word between small words; colour only with a meaning
  (payoff gold `#EEC77E`, concept periwinkle `#ABC4F0`, negative red `#DB4F61`) or the video's single brand blue.
- **The footage is untouched**: no zoom, punch or shake on the person (raw vs edit compared in 4 videos).
- **Fast entrances, no bounce on text**: 2-5 frames, ease-out (`expo.out` / `power3.out`); exits 2-3 frames or a hard cut.
- **Graphics carry the screen**: the person is on screen 16-27 % (landscape refs) to ~30 % (explainer refs);
  a new picture every 1.2-3 s.

## Captions (landscape)

Size-hierarchy stack in the empty half beside the person (centre x 73-78 % W, y 38-62 % H): lead-in 4.5-5 % H,
key word 13-21 % H, tail 5-5.5 % H, bold grotesk, white, lowercase, tracking -0.02/-0.03 em, line-height 0.9-1.0.
Each word on its start: `y +4 % H, blur 6 px, opacity 0` -> rest in 5 f `power3.out`; the key word `y +8 % H` in
10 f `expo.out`. No exit tween: the group is replaced by the next one. Shadow `0 2px 10px rgba(0,0,0,.3)` only.

## Full-screen scenes (HyperFrames), each tied to what is said

| Scene | Trigger | Look | Motion |
| --- | --- | --- | --- |
| `stretch` | a short emphatic phrase | blue `#0649A3` with soft blobs `#5F8BC4`, or white `#F8F9FC` with blobs `#BFD0E6`, alternating per card; condensed caps (Anton) fitted to a 88 % W x 70 % H box | one word per spoken word, swapped hard on its start, hold 6-10 f |
| `serifpair` | "nicht X, sondern Y" / a contrast | beat 1: white card, serif italic `#1F2E28`; beat 2: blue card, serif italic white | words appended hard on their start; beat 1 leaves with blur 12 px in 3 f |
| `flip` | a list / three steps | cards alternate light `#F4F4F4` (inner vignette) / black; bold grotesk lowercase 14-15 % H | word blur-rises (blur 4 f, y 12 f `expo.out`); hard cut to the next item on its word |
| `number` | an amount / number | page `#F4F4F4`; black heavy number 22-28 % H counting up, small caps label letter-spaced +0.15 em, value pill | count `expo.out` landing on the said number; label 3 f fade |
| `nodes` | a process (A -> B -> C) | white page `#FCFCFC`; 1.5 px black hairline circles (14 % H), caps labels 2 % H, 1 px connectors with a riding dot | node `scale .2 -> 1` 4 f `back.out(1.3)`; connector draws 6 f; camera pans as it grows |
| `statement` | a strong claim | blue gradient `linear-gradient(200deg,#1155ce,#477fd9 55%,#84b5d7)` or pale `#f2f6fc -> #c7d9f3` with navy `#0d3672` text | sentence builds word by word, centred, small 4.5 % / big 9 % H |
| `stack` | any other sentence | ground `#060505`, left 6.5 % W; caps grotesk lines (label 4.2 %, body 7 %, key 12.5 % H), key in its meaning colour | each line rises out of a mask in 4 f `expo.out`; block leaves together in 3 f |
| `search` / `phone` | "Google", "suchen", "Profil", "Instagram", "TikTok", "App" | page `#F4F4F4`, white search card or phone mockup, layered soft shadow lit from below | card `scale .07 -> 1` 12 f `back.out(1.8)`; phone flies in tilted, settles in 10-12 f, slow push 1 -> 1.2 |

Between the person and a scene: the **blur-push** (10 f): out blurs 0 -> 24 px in 4 f and pushes up 35 %;
in comes from +35 % blurred and sharpens in 5 f. Landscape opens with **letterbox bars** (35 % H each -> 0 in 30-39 f
`expo.out`).

## Never

Glow / bloom / light leaks / lens flares, neon colours, 3D tunnels or rings, gradient-filled type, text bounce,
zoom or filters on the person, a colour highlight on every key word, more than one accent colour per video.
