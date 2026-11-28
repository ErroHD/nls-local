# Scene API: planner (worker/lib/scenes.mjs) -> overlay (worker/motion/overlay.html)

The planner turns the Studio's `cards.json` (sentences, words, sfx, orientation) into a scene
list. The overlay renders it frame by frame (`setup(data)`, `seek(t)`, time-pure, transparent
background). Specs per scene: `REFERENZEN.md` section 6. All times are output-video seconds.

## setup(data)

```ts
type OverlayData = {
  stageW: number; stageH: number        // CSS px, short side = 1080 (renderer scales)
  orientation: 'portrait' | 'landscape'
  seed: number
  look: {
    palette: 'navy-mint' | 'black-orange' | 'white-navy' | 'lime' | 'night-ember' | 'paper-vermillion' | 'cream-red'
    fonts: 'A' | 'B' | 'C'               // A: Inter Display Black + Inter; B: Anton + Inter; C: Inter + Instrument Serif accent
    transition: 'iris' | 'whip' | 'flash' // one transition family per video
    frame?: 'none' | 'plain-black' | 'film-damaged'   // overlay frame, only film-damaged on past sentences
  }
  scenes: Scene[]
}
```

## Scene (common fields)

```ts
type Scene = {
  type: SceneType
  start: number            // first visible frame
  end: number              // last visible frame (start..end = 0.7..1.5 s, endCard up to 3 s)
  variant?: string         // entrance variant, see per type
  band?: 'top' | 'lower' | 'center' | 'left' | 'right'   // placement (portrait bands / landscape thirds)
  over?: 'footage' | 'fullbleed' | 'dim'                  // draw on the video, own full card, or dimmed video
  accent?: number[]        // indexes of words/items in accent colour
  // type-specific:
  words?: { t: number; text: string }[]   // wordTicker, twoLine, endCard claim
  lines?: string[]                         // twoLine (2 lines)
  text?: string                            // slam, pill, message, typing, titleLine, note, endCard name
  sub?: string                             // lowerThird role, message sender, endCard CTA
  wrong?: string; right?: string           // strike
  value?: number; display?: string         // count (display is the final formatted string, e.g. "5.000 €")
  items?: string[]                         // list (variant cycle|flash|stack)
  progress?: { from: number; to: number; label?: string }   // progress (0..1 or step counts)
}
type SceneType =
  | 'wordTicker'  // S1
  | 'twoLine'     // S2
  | 'slam'        // S3   variant cut|rise|slam
  | 'strike'      // S4
  | 'count'       // S5   variant ease|roll|stack
  | 'pill'        // S6
  | 'message'     // S7
  | 'list'        // S8   variant cycle|flash|stack
  | 'typing'      // S9
  | 'iris'        // S10  transition, no text (or carries text of the next scene)
  | 'whip'        // S11  transition
  | 'titleLine'   // S13
  | 'lowerThird'  // S14
  | 'progress'    // S15
  | 'endCard'     // S16
  | 'note'        // handwritten note
```

S12 (zoom-punch) is done by the Studio on the base video, not by the overlay.

## Sound

The overlay does not play sound. The planner emits `sfx: { t, file, gainDb, maxDur? }[]`
(file names from `C:\Users\ErroHD\Documents\Tiktok Videos\sfx-nls`, offsets from
REFERENZEN section 7) and `motion.mjs` mixes them: -6 dB pre-gain, limiter, cut at the
"-20 dB end" with a 30-80 ms fade, never within 250 ms of a Studio SFX (`cards.sfx`).
