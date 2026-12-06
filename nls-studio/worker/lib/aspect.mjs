// Picture formats per video format (owner 2026-12-01: "bei Just Cut / Storytelling noch falsche Bildformate").
// HARD: Just Cut, Storytelling and Slideshow are 9:16 only: no window, no letterbox, no 3:4 / 1:1 / 2.35 frame, no take
// or clip with burned-in bars, never a landscape take in a portrait video. KI-Story and Viral: 9:16 or square.
// The worker forces the orientation at intake, picks takes and clips through takeFits / clipFits and checks the
// delivered file with outputOk before it goes out.

export const FORMAT_ASPECTS = {
  justcut: ['9:16'],
  storytelling: ['9:16'],
  slideshow: ['9:16'],
  ki: ['9:16'], // Benya 2026-12-01: the square window looked broken
  viral: ['9:16', '1:1'],
  edits: ['9:16'], // the square sits in a 1080x1920 frame on black (Erik's edit format), the file itself is 9:16
}
const RATIO = { '9:16': 16 / 9, '1:1': 1 }

/** The orientation a job renders in: the 9:16-only formats are always portrait, whatever the job asked for. */
export function forcedOrientation(format, requested) {
  const only = FORMAT_ASPECTS[format]
  if (only && only.length === 1 && only[0] === '9:16') return 'portrait'
  return requested === 'landscape' ? 'portrait' : requested ?? 'portrait'
}

/** Display size (rotation applied) from an ffprobe stream: [w, h]. */
export function displaySize(st = {}) {
  const rot = Math.abs(Number((st.side_data_list ?? []).find((d) => d.rotation != null)?.rotation ?? st.rotation ?? 0)) % 180
  return rot === 90 ? [st.height, st.width] : [st.width, st.height]
}

/** Share of the picture height that is real picture (bars burned into the source give < 1). Below it = broken. */
export const MIN_PICTURE = 0.85

/**
 * A Just Cut take: a real portrait recording (height / width 1.7-2.3, 9:16 or a taller phone screen) without bars.
 * A 3:4, square or landscape take would need bars or a crop past his face: never used.
 */
export function takeFits(w, h, picture = 1) {
  if (!(w > 0 && h > 0)) return false
  const r = h / w
  return r >= 1.7 && r <= 2.3 && picture >= MIN_PICTURE
}

/**
 * A clip for a 9:16 video (b-roll, storytelling shot): portrait enough that filling 9:16 crops little (h / w >= 1.6),
 * no burned-in bars. Landscape, square and 3:4 clips are out (filled they are a blown-up crop, fitted they have bars).
 */
export function clipFits(w, h, picture = 1) {
  if (!(w > 0 && h > 0)) return false
  return h / w >= 1.6 && picture >= MIN_PICTURE
}

/** The delivered file is one of the format's picture formats (2 % tolerance for odd encoder sizes). */
export function outputOk(format, w, h) {
  const allowed = FORMAT_ASPECTS[format]
  if (!allowed || !(w > 0 && h > 0)) return !allowed
  return allowed.some((a) => Math.abs(h / w - RATIO[a]) / RATIO[a] <= 0.02)
}

/**
 * Plan scenes a 9:16-only format must never contain: a window / letterbox / frame of another aspect inside the
 * picture. Returns the scenes without them (and the dropped ones for the log).
 */
export const FRAMING_TYPES = new Set(['frameWindow', 'letterbox'])
export function dropFraming(format, scenes = []) {
  if (FORMAT_ASPECTS[format]?.length !== 1) return { scenes, dropped: [] }
  const dropped = scenes.filter((x) => FRAMING_TYPES.has(x?.type))
  return { scenes: scenes.filter((x) => !dropped.includes(x)), dropped }
}
