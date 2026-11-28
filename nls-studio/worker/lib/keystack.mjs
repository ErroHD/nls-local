// Stacked keyword collage (Benya 2026-11-23: "Bei Edits diese orange Schrift ist nice. Bau das bitte ein", TikTok
// reference, car shot 1.2-2.8 s): a short phrase is built word by word as a collage over the footage. The key word
// stands big in a calligraphic script (Mea Culpa), the same word again in a bold sans right under it and over it, then
// the next words alternate script / sans, each a little lower and further right, overlapping. The reference does the
// same collage in white on the dark podcast and in a peach -> orange gradient with a warm glow on the orange car
// interior, so the colour adapts per moment: orange on warm footage, white elsewhere, and orange only in some videos.
//
// Pure: phrase choice, layout (safe zone, off the face), look rotation and colours. The renderers only draw what this
// returns: Just cut through the overlay scene keyStack (motion/scenes/keystack.js), storytelling through Erik's
// KeyStack insert (tiktok-videos/erik-editor/tools/overlay.py).
import { spawnSync } from 'node:child_process'
import { isBright, rgbToOklch } from './adaptcolor.mjs'

const r3 = (x) => Math.round(x * 1000) / 1000
const clamp = (x, a, b) => Math.min(b, Math.max(a, x))

/**
 * The two inks. Orange measured on the reference (car shot, 2.6 s): cream-peach tops (#F5DEA8 .. #FFE6C4), the
 * strokes saturated (#F57A3C .. #FF7A1A), a warm halo around them, slightly see-through. White: the reference's
 * white collage, a soft white halo and a dark drop for bright pictures.
 */
export const STACK_INKS = {
  white: { ink: 'white', grad: ['#FFFFFF', '#ECE6DF'], gradSans: ['#FFFFFF', '#F1ECE6'], glow: '#FFFFFF', glowA: 0.4, shade: 0.42, alpha: 0.96 },
  orange: { ink: 'orange', grad: ['#FFE6C4', '#FF7A1A'], gradSans: ['#FFEFD6', '#FFB061'], glow: '#FF7426', glowA: 0.72, shade: 0.24, alpha: 0.92 },
}
export const STACK_LOOKS = Object.keys(STACK_INKS)

/**
 * Share of saturated warm (orange / amber / red, OKLCH C >= 0.1, hue 20-80) and saturated cool (blue / teal / green)
 * pixels among RGB24 pixels. Skin stays under C 0.1, so a talking head alone is not "warm"; the reference's orange
 * car interior is 3-4 % of the lower frame at C >= 0.1 (measured 2026-11-23), its podcast and street shots 0 %.
 */
export function warmthOf(rgb) {
  let n = 0
  let warm = 0
  let cool = 0
  for (let i = 0; i + 2 < rgb.length; i += 3) {
    const [L, C, h] = rgbToOklch([rgb[i], rgb[i + 1], rgb[i + 2]])
    n++
    if (L < 0.3 || C < 0.1) continue
    if (h >= 20 && h <= 80) warm++
    else if (h >= 140 && h <= 300) cool++
  }
  return { warm: n ? warm / n : 0, cool: n ? cool / n : 0 }
}
export const WARM_PIX = 0.025
// a picture this orange (share of saturated warm pixels) needs the dark drop under orange letters
export const ORANGE_FIELD = 0.15
export const COOL_PIX = 0.2
const meanLch = (s) => (Array.isArray(s?.mean) ? rgbToOklch(s.mean) : null)
/** A sample is warm when saturated orange is in the picture, or its mean colour is clearly warm. */
export function isWarm(s) {
  if (!s) return false
  if ((s.warm ?? 0) >= WARM_PIX) return true
  const m = meanLch(s)
  return !!m && m[0] > 0.22 && m[1] >= 0.035 && m[2] >= 15 && m[2] <= 95
}
/** ... and cool when blue, teal or green dominates: orange text never goes there. */
export function isCool(s) {
  if (!s) return false
  if ((s.cool ?? 0) >= COOL_PIX && (s.warm ?? 0) < WARM_PIX) return true
  const m = meanLch(s)
  return !!m && m[1] >= 0.03 && m[2] >= 140 && m[2] <= 300
}

/**
 * The lower 70 % of the frame (where the collages stand) sampled once per second at 24 x 32: t -> { t, warm, cool,
 * mean, luma, p90 } (the last three as adaptcolor's samples, so isBright works on it). One ffmpeg pass.
 */
export function sampleWarmth(video, { fps = 1, ffmpeg = 'ffmpeg' } = {}) {
  const r = spawnSync(ffmpeg, ['-v', 'error', '-i', video, '-vf', `fps=${fps},crop=iw:ih*0.7:0:ih*0.3,scale=24:32`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', 'pipe:1'], { maxBuffer: 1 << 26 })
  const b = r.stdout ?? Buffer.alloc(0)
  const F = 24 * 32 * 3
  const frames = []
  for (let o = 0; o + F <= b.length; o += F) {
    const px = b.subarray(o, o + F)
    const mean = [0, 1, 2].map((k) => {
      let s = 0
      for (let i = k; i < F; i += 3) s += px[i]
      return s / (F / 3)
    })
    const ls = []
    for (let i = 0; i < F; i += 3) ls.push((0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]) / 255)
    ls.sort((p, q) => p - q)
    frames.push({ t: frames.length / fps, ...warmthOf(px), mean, luma: ls.reduce((s, v) => s + v, 0) / ls.length, p90: ls[Math.floor(ls.length * 0.9)] })
  }
  return (t) => frames[Math.max(0, Math.min(frames.length - 1, Math.round(t * fps)))] ?? null
}
/** Share of warm samples over the whole video (sample(t) every `step` seconds). */
export function warmShare(sample, dur, step = 1) {
  let n = 0
  let w = 0
  for (let t = 0.5; t < dur; t += step) {
    const s = sample(t)
    if (!s) continue
    n++
    if (isWarm(s)) w++
  }
  return n ? w / n : 0
}

export const WARM_SHARE = 0.25
/**
 * The video's look (a rotation like the caption looks, history key stackLooks holds what each video really showed):
 *   orange  every collage orange, except over cool footage
 *   adapt   white, orange only where the footage under it is warm (the reference: white podcast, orange car)
 *   white   no orange at all
 * Orange in some videos, not all: footage that is warm for a quarter of the video or more gets 'orange', other
 * footage about every third video; never a third orange video in a row (then 'white'), never orange right after
 * an orange video unless the footage is warm. KEYSTACK=white|adapt|orange|off (env, read by the callers) forces one.
 */
export function pickStackLook(seed, recent = [], share = 0) {
  const last2 = recent.slice(-2)
  if (last2.length === 2 && last2.every((x) => x === 'orange')) return 'white'
  if (share >= WARM_SHARE) return 'orange'
  if (recent.at(-1) === 'orange') return 'adapt'
  return (Math.abs(Number(seed) || 0) >>> 3) % 3 === 0 ? 'orange' : 'adapt'
}

/** The colours of one stack under the video's look; a stronger dark drop on a bright picture. */
export function stackInk(look, s) {
  const orange = look === 'orange' ? !isCool(s) : look === 'adapt' ? isWarm(s) : false
  const ink = { ...STACK_INKS[orange ? 'orange' : 'white'] }
  if (isBright(s)) ink.shade = Math.max(ink.shade, ink.ink === 'orange' ? 0.42 : 0.6)
  // orange letters on a mostly orange picture (wood, sunset) melt into it: a clearly darker drop separates them
  // and a lighter script foot (thin strokes in #FF7A1A vanished on an orange wooden wheel, 2026-11-23)
  if (ink.ink === 'orange' && (s?.warm ?? 0) >= ORANGE_FIELD) Object.assign(ink, { shade: Math.max(ink.shade, 0.62), grad: ['#FFEFD9', '#FF9A48'] })
  return ink
}
/** Colours every stack from the footage under it (in place). Returns what the video showed: 'orange' | 'white'. */
export function inkStacks(stacks, look, sample = () => null) {
  for (const st of stacks) Object.assign(st, stackInk(look, sample(st.start + Math.min(0.5, (st.end - st.start) / 2))))
  return stacks.some((st) => st.ink === 'orange') ? 'orange' : 'white'
}

// ---------------------------------------------------------------- phrases
const FILL = /^(ist|du|ich|das|die|der|den|dem|des|und|mal|also|halt|jetzt|einfach|wir|es|ein|eine|einen|einem|so|dann|hier|man|auch|nicht|mit|von|zu|zum|zur|auf|für|in|im|am|an|bei|aus|oder|aber|wenn|weil|dass|was|wie|noch|schon|sehr|ganz|nur|immer|wirklich|habe|hast|hat|haben|bin|bist|sind|war|waren|wird|werden|kann|kannst|muss|musst|will|willst|sein|seine|dein|deine|mein|meine|dir|mir|dich|mich|uns|euch|ihr|sie|er|denn|doch|eben|gerade|genau|dieser|diese|dieses|diesen|einer|eines|keine|kein|viel|viele|mehr|alle|alles|etwas|nichts|da|dort|weil|ob|als|bis|um|über|unter|nach|vor|gibt|geht|macht|okay|ja|nein)$/i
/** a word as it is shown: no quotes or trailing punctuation, inner hyphen / apostrophe kept */
export const showWord = (w) => String(w ?? '').replace(/[„“"«»]/g, '').replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}%€]+$/gu, '')
const letters = (w) => showWord(w).replace(/[^\p{L}]/gu, '').length

/** The key word of a phrase: its longest content word (a capitalised noun after the first word counts one more). */
export function stackKey(words) {
  let best = -1
  let score = 0
  words.forEach((w, i) => {
    const t = showWord(w.w)
    if (/\d/.test(t) || FILL.test(t)) return
    const n = letters(t)
    if (n < 4) return
    const sc = n + (i > 0 && /^\p{Lu}/u.test(t) ? 1 : 0)
    if (sc > score) {
      score = sc
      best = i
    }
  })
  return best
}

// ---------------------------------------------------------------- layout
// average advance per character in em, measured on German words (Mea Culpa 0.315, Inter 780 0.55 with -0.045 em
// tracking -> 0.51); a capital in the script carries a swash of ~0.3 em to the left
const SCRIPT_EM = 0.33
const SANS_EM = 0.53
const SWASH = 0.3
// glyph extents around the baseline in em (script ascenders / capitals reach 0.86, descenders 0.4)
const EXT = { script: [0.86, 0.34], sans: [0.78, 0.22] }
const widthOf = (face, text, px) => (face === 'script' ? (letters(text) * SCRIPT_EM + (/^\p{Lu}/u.test(text) ? SWASH : 0)) * px : [...text].length * SANS_EM * px)

/** Usable area per orientation in frame px (inside the overlay test's safe zone and Erik's safezone_check). */
export const STACK_SAFE = { portrait: { W: 1080, H: 1920, x0: 100, x1: 860, y0: 300, y1: 1500 }, landscape: { W: 1920, H: 1080, x0: 210, x1: 1710, y0: 130, y1: 950 } }

/**
 * The collage of one phrase in px, relative to the key word's left edge and baseline. unit = the frame's short side.
 * Items in the order they appear: [{ text, t, face, size, x, base, role }].
 */
export function stackLayout(ws, k, { unit = 1080, avail = 760 } = {}) {
  const texts = ws.map((w) => showWord(w.w))
  const key = texts[k]
  const KS = Math.min(0.27 * unit, (0.96 * avail) / (widthOf('script', key, 1)))
  const kw = widthOf('script', key, KS)
  const SS = clamp((0.5 * kw) / widthOf('sans', key, 1), 0.05 * unit, 0.088 * unit)
  const items = [{ text: key, t: ws[k].s, face: 'script', size: KS, x: 0, base: 0, role: 'key' }]
  let y = 0
  let x = 0
  let prev = items[0]
  if (k > 0) {
    // words before the key: one sans line over its upper loops, right-aligned to it (reference "meine erste / Million")
    const text = texts.slice(0, k).join(' ')
    const size = SS * 0.9
    const pw = widthOf('sans', text, size)
    items.unshift({ text, t: ws[0].s, face: 'sans', size, x: Math.max(0.02 * unit, kw - pw - 0.03 * unit), base: -0.44 * KS, role: 'pre' })
  } else {
    // the key word again in the sans, under it and over it, a beat later (reference "deutlich / deutlich")
    y = 0.2 * KS
    prev = { text: key, t: r3(ws[k].s + 0.12), face: 'sans', size: SS, x: 0.01 * unit, base: y, role: 'echo' }
    items.push(prev)
  }
  let face = 'script'
  for (let j = k + 1; j < texts.length; j++) {
    const text = texts[j]
    let size
    if (face === 'script') {
      size = Math.min(0.62 * KS, (0.9 * avail) / widthOf('script', text, 1))
      y += 0.4 * size + (prev.role === 'key' ? 0.16 * KS : 0)
    } else {
      size = Math.min(0.78 * SS, (0.9 * avail) / widthOf('sans', text, 1))
      y += 0.92 * size
    }
    x += 0.09 * unit
    const w = widthOf(face, text, size)
    if (x + w > avail) x = Math.max(0, avail - w)
    prev = { text, t: ws[j].s, face, size, x, base: y, role: 'word' }
    items.push(prev)
    face = face === 'script' ? 'sans' : 'script'
  }
  return items
}

/** The box around the drawn items (px): left, top, right, bottom. */
export function stackBox(items) {
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (const it of items) {
    const [up, down] = EXT[it.face]
    // a script capital swings ~0.35 em left of its advance box (Mea Culpa "M"), lowercase loops ~0.12 em
    x0 = Math.min(x0, it.x - (it.face === 'script' ? (/^\p{Lu}/u.test(it.text) ? 0.35 : 0.12) * it.size : 0))
    x1 = Math.max(x1, it.x + widthOf(it.face, it.text, it.size))
    y0 = Math.min(y0, it.base - up * it.size)
    y1 = Math.max(y1, it.base + down * it.size)
  }
  return [x0, y0, x1, y1]
}

/** Face boxes (px) of the face track samples inside [a, b] (face_x.py: cx, cy, w normalised; hair and chin added). */
export function faceBoxes(faces, a, b, W, H) {
  const near = (faces ?? []).filter((f) => f.t >= a - 0.5 && f.t <= b + 0.5)
  return near.map((f) => {
    const fw = f.w * W
    const m = 0.03 * Math.min(W, H)
    return [(f.cx * W) - fw / 2 - m, (f.cy * H) - fw * 0.8 - m, (f.cx * W) + fw / 2 + m, (f.cy * H) + fw * 0.75 + m]
  })
}
const hit = (p, q) => p[0] < q[2] && p[2] > q[0] && p[1] < q[3] && p[3] > q[1]

/**
 * Places a layout in the frame: inside the safe area, off the face. Tries the middle-low reference spot first, then
 * other heights (and in landscape the side away from the face). Returns the items in frame px, or null.
 */
export function placeStack(items, { portrait = true, faces = [], a = 0, b = Infinity } = {}) {
  const Z = STACK_SAFE[portrait ? 'portrait' : 'landscape']
  let its = items.map((it) => ({ ...it }))
  let box = stackBox(its)
  // too wide for the area: everything a size smaller
  const k = Math.min(1, (Z.x1 - Z.x0) / (box[2] - box[0]), (Z.y1 - Z.y0) / (box[3] - box[1]))
  if (k < 1) {
    its = its.map((it) => ({ ...it, size: it.size * k, x: it.x * k, base: it.base * k }))
    box = stackBox(its)
  }
  const bw = box[2] - box[0]
  const bh = box[3] - box[1]
  const fb = faceBoxes(faces, a, b, Z.W, Z.H)
  const fcx = fb.length ? fb.reduce((s, f) => s + (f[0] + f[2]) / 2, 0) / fb.length : null
  const ys = (portrait ? [0.56, 0.62, 0.5, 0.68, 0.44, 0.73, 0.38, 0.32] : [0.55, 0.45, 0.62, 0.38]).map((f) => f * Z.H)
  // right under the chin or right over the head when the face takes the middle
  for (const f of fb) ys.push(f[3] + bh / 2 + 2, f[1] - bh / 2 - 2)
  const mid = (Z.x0 + Z.x1) / 2
  const away = fcx == null ? [mid] : fcx < Z.W / 2 ? [Z.x1 - bw / 2, mid] : [Z.x0 + bw / 2, mid]
  const xs = portrait ? [mid, mid - 0.06 * Z.W, mid + 0.06 * Z.W] : [...away, Z.x0 + bw / 2, Z.x1 - bw / 2]
  for (const cy of ys) {
    for (const cx of xs) {
      const left = clamp(cx - bw / 2, Z.x0, Z.x1 - bw)
      const top = clamp(cy - bh / 2, Z.y0, Z.y1 - bh)
      const at = [left, top, left + bw, top + bh]
      if (fb.some((f) => hit(at, f))) continue
      const dx = left - box[0]
      const dy = top - box[1]
      return its.map((it) => ({ ...it, x: it.x + dx, base: it.base + dy }))
    }
  }
  return null
}

/**
 * The collages of one video. groups: the caption phrases [{ start, end, words: [{ w, s, e }] }] (a collage replaces
 * exactly one phrase, so the captions just skip it). busy: [t0, t1] of graphics. faces: face_x.py samples.
 * Returns keyStack scenes with items as fractions of the frame (x, base, size of the frame height).
 */
export function planKeyStacks(groups, { dur = Infinity, busy = [], faces = [], portrait = true, seed = 1, max = null, gap = 12, hookUntil = 6 } = {}) {
  const Z = STACK_SAFE[portrait ? 'portrait' : 'landscape']
  const unit = Math.min(Z.W, Z.H)
  const cands = []
  groups.forEach((g, gi) => {
    const ws = (g.words ?? []).filter((w) => showWord(w.w))
    if (ws.length < 2 || ws.length > 4) return
    const chars = ws.reduce((a, w) => a + showWord(w.w).length, 0)
    if (chars > 26 || ws.some((w) => showWord(w.w).length > 13)) return
    if (!(g.end - g.start >= 0.7) || g.start < 0.15 || g.end > dur - 0.2) return
    if (busy.some(([a, b]) => g.start < b + 0.25 && g.end > a - 0.25)) return
    const k = stackKey(ws)
    if (k < 0) return
    // a strong key word, a phrase that ends a clause, the key word first (the reference's main form)
    const score = letters(ws[k].w) + (/[.!?,]$/.test(String(ws.at(-1).w)) ? 1 : 0) + (k === 0 ? 1 : 0) + (((gi + 1) * 2654435761 + Number(seed)) >>> 0) % 997 / 1000
    cands.push({ g, gi, ws, k, score })
  })
  const n = max ?? clamp(1 + Math.floor((Number.isFinite(dur) ? dur : 30) / 25), 1, 4)
  const out = []
  const take = (c) => {
    const items = placeStack(stackLayout(c.ws, c.k, { unit, avail: Z.x1 - Z.x0 }), { portrait, faces, a: c.g.start, b: c.g.end })
    if (!items) return false
    out.push({
      type: 'keyStack',
      group: c.gi,
      start: r3(c.g.start),
      end: r3(c.g.end),
      key: showWord(c.ws[c.k].w),
      items: items.map((it) => ({ text: it.text, t: r3(it.t), face: it.face, role: it.role, size: r3(it.size / Z.H), x: r3(it.x / Z.W), base: r3(it.base / Z.H) })),
      ...STACK_INKS.white,
    })
    return true
  }
  // the opening first (the reference opens on its collage), then the strongest phrases, spread out
  const hook = cands.filter((c) => c.g.start < hookUntil).sort((x, y) => y.score - x.score)
  for (const c of hook) if (take(c)) break
  for (const c of [...cands].sort((x, y) => y.score - x.score)) {
    if (out.length >= n) break
    if (out.some((x) => Math.abs(x.start - c.g.start) < gap)) continue
    take(c)
  }
  return out.sort((x, y) => x.start - y.start)
}

/**
 * Collages in place of caption phrases (Just cut): every caption scene is a phrase; a collage replaces its caption,
 * graphics (every other scene but the opening bars / flash) are kept clear. Returns { scenes, stacks }.
 */
export function captionStacks(scenes, { dur = Infinity, faces = [], portrait = true, seed = 1, ...opts } = {}) {
  const caps = scenes.filter((x) => x.caption && Array.isArray(x.words))
  const groups = caps.map((c) => ({ start: c.start, end: c.end, words: c.words.map((w) => (Array.isArray(w) ? { w: w[0], s: Number(w[1]) } : { w: w.text, s: Number(w.t) })) }))
  const busy = scenes.filter((x) => !x.caption && !['letterbox', 'openFlash'].includes(x.type)).map((x) => [x.start, x.end])
  const stacks = planKeyStacks(groups, { dur, busy, faces, portrait, seed, ...opts })
  const gone = new Set(stacks.map((st) => caps[st.group]))
  return { scenes: [...scenes.filter((x) => !gone.has(x)), ...stacks].sort((a, b) => a.start - b.start), stacks }
}

/**
 * Collages for Erik's storytelling render: his caption chunks ([{ t, s, e }]) are the phrases, his inserts stay clear.
 * Returns KeyStack inserts (frame px, 1080 x 1920) and the caption windows to blank (hide_caps).
 */
export function erikStacks(chunks, { inserts = [], dur = Infinity, seed = 1, ...opts } = {}) {
  const groups = chunks.map((c, ci) => {
    const next = chunks[ci + 1]?.[0]?.s
    // his caption shows from 50 ms before its first word until the next one starts (at most 0.9 s after its last word)
    const capEnd = Math.min(next ?? Infinity, c.at(-1).e + 0.9)
    return { start: c[0].s - 0.05, end: Math.min(capEnd, next != null ? next - 0.02 : Infinity), capEnd, words: c.map((x) => ({ w: x.t, s: x.s, e: x.e })) }
  })
  const busy = inserts.map((i) => [i.t0, i.t1])
  const stacks = planKeyStacks(groups, { dur, busy, portrait: true, seed, ...opts })
  const { W, H } = STACK_SAFE.portrait
  const r1 = (x) => Math.round(x * 10) / 10
  return {
    stacks,
    inserts: stacks.map((st) => ({ kind: 'KeyStack', t0: st.start, t1: st.end, items: st.items.map((it) => [it.text, it.t, it.face, r1(it.size * H), r1(it.x * W), r1(it.base * H)]), ...erikInk(st) })),
    hide: stacks.map((st) => [r3(st.start - 0.01), r3(groups[st.group].capEnd)]),
  }
}
/** The colour fields of a stack as Erik's KeyStack takes them. */
export const erikInk = (st) => ({ grad: st.grad, gradSans: st.gradSans, glow: st.glow, glowA: st.glowA, shade: st.shade, alpha: st.alpha })
