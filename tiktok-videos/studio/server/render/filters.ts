import type { Range } from '../../shared/types'

/** HLG/PQ → SDR BT.709. Needs libzimg (zscale), present in the Gyan full build. */
export const TONEMAP =
  'zscale=t=linear:npl=100,format=gbrpf32le,zscale=p=bt709,tonemap=tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv,format=yuv420p'

/**
 * Fill a w×h frame (9:16 or 16:9): scale to cover, crop centre. The scale comes first, so a 4K
 * source (stock clips) shrinks before the float tonemapper and the crop ever see its frames.
 */
export function fitChain(w: number, h: number, hdr: boolean): string {
  return [
    // zscale refuses odd sizes on 4:2:0, so the HDR path keeps the scaled size even.
    `scale=${w}:${h}:force_original_aspect_ratio=increase${hdr ? ':force_divisible_by=2' : ''}:flags=bicubic`,
    hdr ? TONEMAP : null,
    `crop=${w}:${h}`,
    'setsar=1',
    'format=yuv420p',
  ]
    .filter(Boolean)
    .join(',')
}

export const FPS = 30
/** Shifts select() windows by half a frame so a span [s, e) keeps exactly (e - s) * FPS frames. */
export const HALF_FRAME = 1 / (2 * FPS)

/** Rounds cut boundaries to whole frames so video select and audio atrim cut identical spans. */
export function snapToFrames(ranges: Range[], fps = FPS): Range[] {
  return ranges
    .map((r) => ({ start: Math.round(r.start * fps) / fps, end: Math.round(r.end * fps) / fps }))
    .filter((r) => r.end - r.start >= 1 / fps)
}

/** select expression. Goes inside single quotes in a filter script. */
export function betweenExpr(ranges: Range[]): string {
  return ranges.map((r) => `between(t\\,${r.start.toFixed(3)}\\,${r.end.toFixed(3)})`).join('+')
}

/** Slow push-in on a still: 1.00 → 1.08 over `frames`. Input is a single image. */
export function kenBurns(w: number, h: number, frames: number): string {
  return [
    `scale=${w * 2}:${h * 2}:force_original_aspect_ratio=increase`,
    `crop=${w * 2}:${h * 2}`,
    `zoompan=z='1+0.08*on/${frames}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${w}x${h}:fps=30`,
    'setsar=1',
    'format=yuv420p',
  ].join(',')
}

/** Punch-in scale on alternating talking-head segments: enough to hide a jump cut, not to notice. */
export const PUNCH = 1.08

/** Which kept segments get the punch-in, per take: every second one in output order; the seed picks the first. */
export function punchPlan(keepsPerTake: number[], seed: number): boolean[][] {
  let g = 0
  return keepsPerTake.map((n) => Array.from({ length: n }, () => g++ % 2 === seed % 2))
}

/**
 * Centre punch-in on a w×h stream made of `keeps` played back to back (snapped to whole frames,
 * as select() emits them): PUNCH on the punched segments' frames, 100 % elsewhere. Null if none.
 */
export function punchChain(w: number, h: number, keeps: Range[], punched: boolean[]): string | null {
  const spans: string[] = []
  let at = 0
  keeps.forEach((r, k) => {
    const n = Math.round((r.end - r.start) * FPS)
    if (punched[k] && n > 0) spans.push(`between(on\\,${at}\\,${at + n - 1})`)
    at += n
  })
  if (!spans.length) return null
  return `zoompan=z='if(${spans.join('+')}\\,${PUNCH}\\,1)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=${w}x${h}:fps=${FPS}`
}

/** For the rare absolute path in a filter argument: forward slashes, escaped drive colon. */
export function filterPath(p: string): string {
  return p.replace(/\\/g, '/').replace(/:/g, '\\:')
}
