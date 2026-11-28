// Erik's inserts that looked the same in every video become our scenes in many looks (user 2026-11-13: "dieses
// Skill in die Kommentare ist bei jedem Video gleich", "dieses Scam ist auch bei jedem Video gleich", "die
// Effekte sehen fast immer gleich aus"), and nothing sits in the top of the frame any more ("die Motion
// Graphics und die Untertitel dürfen nicht oben sein ... immer mittig"):
//   Stamp (SCAM, DAS PROBLEM)        -> verdict   (5 styles, the word actually said)
//   BigTitle "... IN DIE KOMMENTARE" -> ctaEnd    (6 styles x 5 sub-lines)
//   every other BigTitle             -> titleSlam (7 styles, never the same twice in a row)
//   his other graphics above y 0.42  -> moved to the middle
// Each converted graphic gets sounds that fit its motion (sfx-levels.mjs).
import { ERIK_SOUNDS, gainFor, DELTA } from './sfx-levels.mjs'
import { pickFresh } from './variety.mjs'

export const VERDICT_STYLES = ['stamp', 'tape', 'circle', 'glitch', 'slash']
export const CTA_STYLES = ['comment', 'arrow', 'wall', 'button', 'letters', 'pill']
export const TITLE_STYLES = ['slam', 'mask', 'split', 'box', 'outline', 'stretch', 'blur']
export const CTA_SUBS = ['in die Kommentare', 'unten kommentieren', 'kommentieren & Anleitung sichern', 'schreib es unten rein', 'als Kommentar, ich schicke dir alles']
const FACES = ['inter', 'anton', 'montI', 'unbounded']
// his y is where the drawing starts + an offset per kind (overlay.py): these put each block's centre near 0.5
const MID = { StackTitle: 0.54, WordPop: 0.56, Chips: 0.5, Checklist: 0.47, SpinClock: 0.5, BalanceCard: 0.52 }

const rng = (seed) => {
  let s = (Number(seed) >>> 0) || 1
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
}
const same = (a, b) => Array.isArray(a) && a[0] === b[0] && a[1] === b[1] && a[2] === b[2]
const WHITE = [255, 255, 255]
const RED = [239, 68, 68]
const r2 = (x) => Math.round(x * 100) / 100

/** One sound for a graphic: file at the level of its kind. */
export const sfx = (t, name, kind, maxDur = 0.6) => ({ t: r2(Math.max(0, t)), file: `${ERIK_SOUNDS}/${name}`, gainDb: gainFor(name, DELTA[kind] ?? 12), maxDur })

/** Sounds per title style: the hit where it lands, a whoosh where it travels. */
function titleSounds(style, t0) {
  switch (style) {
    case 'slam': return [sfx(t0 + 0.15, 'cut_hit_punch.wav', 'hit', 0.35)]
    case 'stretch': return [sfx(t0 + 0.2, 'cut_hit_punch.wav', 'hit', 0.35)]
    case 'split': return [sfx(t0, 'whoosh_fast_tight.wav', 'whoosh', 0.45)]
    case 'box': return [sfx(t0, 'swipe_flick.wav', 'swish', 0.4)]
    case 'mask': return [sfx(t0, 'whoosh_fast_crisp.wav', 'whoosh', 0.4)]
    case 'outline': return [sfx(t0 + 0.35, 'pro_pop_in_round.wav', 'pop', 0.4)]
    default: return [sfx(t0, 'pro_whoosh_big_swell.wav', 'whoosh', 0.45)]
  }
}
function verdictSounds(style, t0) {
  if (style === 'stamp') return [sfx(t0 + 0.15, 'cut_hit_punch.wav', 'hit', 0.35)]
  if (style === 'tape') return [sfx(t0, 'whoosh_fast_crisp.wav', 'whoosh', 0.45)]
  if (style === 'circle') return [sfx(t0 + 0.25, 'swipe_flick.wav', 'swish', 0.45)]
  if (style === 'glitch') return [sfx(t0, 'click_snap.wav', 'click', 0.3), sfx(t0 + 0.2, 'click_snap.wav', 'click', 0.3)]
  return [sfx(t0 + 0.3, 'whoosh_fast_tight.wav', 'whoosh', 0.4)]
}
export function ctaSounds(style, t0) {
  if (style === 'comment') return [sfx(t0 + 0.3, 'pro_typing_run_soft.wav', 'typing', 0.5), sfx(t0 + 0.9, 'click_snap.wav', 'click', 0.3), sfx(t0 + 1.05, 'pro_notify_ding_2045.wav', 'chime', 0.8)]
  if (style === 'wall') return [0, 1, 2, 3].map((i) => sfx(t0 + 0.3 + i * 0.3, 'ui_pop_blip.wav', 'tick', 0.25))
  if (style === 'button') return [sfx(t0, 'pro_pop_in_round.wav', 'pop', 0.4), sfx(t0 + 1.0, 'click_snap.wav', 'click', 0.3)]
  if (style === 'letters') return [sfx(t0 + 0.15, 'pro_tap_finger.wav', 'tick', 0.3), sfx(t0 + 0.4, 'pro_tap_finger.wav', 'tick', 0.3)]
  if (style === 'arrow') return [sfx(t0, 'pro_whoosh_big_swell.wav', 'whoosh', 0.45)]
  return [sfx(t0, 'toggle_on.wav', 'pop', 0.4)]
}

/**
 * inserts: Erik's planned inserts (after the money ones were taken out); words: [{ w, s, e }];
 * look: { accent, face }; recent: { verdicts, ctas } style history of the last videos.
 * Returns { scenes, sfx, inserts (what stays his), windows (converted [t0, t1], their own sounds replace his),
 * names: { verdict, cta } }.
 */
export function varyErik(inserts, { words = [], seed = 1, look = {}, recent = {} } = {}) {
  const r = rng(seed ^ 0x7a11)
  const accent = look.accent || '#9CC9F5'
  const verdictStyle = pickFresh(VERDICT_STYLES, recent.verdicts ?? [], seed ^ 0x51)
  const ctaStyle = pickFresh(CTA_STYLES, recent.ctas ?? [], seed ^ 0x52)
  const sub = CTA_SUBS[Math.floor(r() * CTA_SUBS.length)]
  const scenes = []
  const sounds = []
  const windows = []
  const keep = []
  let lastTitle = null
  const titleFace = look.face || FACES[Math.floor(r() * FACES.length)]
  for (const i of inserts) {
    if (i.kind === 'Stamp') {
      // the word that was said there ("Betrug", "Abzocke", "Fake"), not always SCAM
      const said = words.find((w) => w.s >= i.t0 - 0.6 && w.s <= i.t1 && /^(scam|betrug|abzocke|fake|lüge|problem)/i.test(String(w.w).replace(/[^\p{L}]/gu, '')))
      const text = i.text === 'DAS PROBLEM' ? 'DAS PROBLEM' : said ? String(said.w).replace(/[^\p{L}]/gu, '').toUpperCase() : i.text
      scenes.push({ type: 'verdict', start: i.t0, end: r2(Math.max(i.t1, i.t0 + 1.4)), text, style: verdictStyle, face: r() < 0.5 ? 'anton' : 'inter', y: 0.46 })
      sounds.push(...verdictSounds(verdictStyle, i.t0))
      windows.push([i.t0, i.t1])
    } else if (i.kind === 'BigTitle' && /KOMMENTAR/i.test(i.sub ?? '')) {
      scenes.push({ type: 'ctaEnd', start: i.t0, end: r2(Math.max(i.t1, i.t0 + 2.4)), word: i.text, sub, style: ctaStyle, surface: r() < 0.5 ? 'dark' : 'glass', accent, face: titleFace, enter: ['pop', 'rise', 'zoom'][Math.floor(r() * 3)], y: 0.46 })
      sounds.push(...ctaSounds(ctaStyle, i.t0))
      windows.push([i.t0, i.t1])
    } else if (i.kind === 'BigTitle') {
      const pool = TITLE_STYLES.filter((x) => x !== lastTitle)
      const style = pool[Math.floor(r() * pool.length)]
      lastTitle = style
      const hot = !same(i.col, WHITE) && i.col != null
      scenes.push({ type: 'titleSlam', start: i.t0, end: i.t1, text: i.text, ...(i.sub ? { sub: i.sub } : {}), style, hot, accent: same(i.col, RED) ? '#E06C5E' : accent, face: titleFace, y: 0.46 })
      sounds.push(...titleSounds(style, i.t0))
      windows.push([i.t0, i.t1])
    } else if (i.kind === 'StackTitle' || i.kind === 'WordPop') {
      // his white stacks look the same every time: each line lands as one of our titles, stacked and staggered
      const raw = i.kind === 'WordPop' ? (i.words ?? []).map((w) => [String(w[0]).toUpperCase(), w[1]]) : (i.lines ?? []).map((l, k) => (Array.isArray(l) ? [l[0], l[1]] : [l, Math.max(0.3, i.t0) + k * 0.4]))
      const lines = raw.filter(([x]) => x).slice(0, 3)
      const n = lines.length
      const pool = TITLE_STYLES.filter((x) => x !== lastTitle && x !== 'box')
      const style = pool[Math.floor(r() * pool.length)]
      lastTitle = style
      lines.forEach(([text, at], k) => {
        const t0 = r2(Math.max(0.3, Number(at) - 0.05))
        scenes.push({ type: 'titleSlam', start: t0, end: r2(Math.max(i.t1, t0 + 1.2)), text, style, hot: k === n - 1, accent, face: titleFace, max: titleFace === 'anton' ? 0.11 : 0.085, y: r2(0.47 + (k - (n - 1) / 2) * 0.075) })
        sounds.push(...titleSounds(style, t0))
        windows.push([t0, i.t1])
      })
    } else keep.push((i.y ?? 0.5) < 0.42 ? { ...i, y: MID[i.kind] ?? 0.48 } : i)
  }
  return { scenes, sfx: sounds, inserts: keep, windows, names: { verdict: scenes.some((x) => x.type === 'verdict') ? verdictStyle : null, cta: scenes.some((x) => x.type === 'ctaEnd') ? ctaStyle : null } }
}

/**
 * Captions pause under a centred graphic (as in the references): a caption inside a window goes, one that
 * overlaps it is cut back to the part outside, its words with it.
 */
/**
 * One look per style in a video (perfect-storytelling pass 2026-11-14: two calendar cards and two tape verdicts in
 * one video read as a template). A repeated verdict / title style moves to one not used yet; a second calendar card
 * becomes a toast. Title lines that land together (his stacked titles) keep their shared style.
 */
export function spreadStyles(scenes, seed = 1) {
  const pools = { verdict: VERDICT_STYLES, titleSlam: TITLE_STYLES }
  const used = {}
  const last = {}
  let n = seed >>> 0
  for (const x of [...scenes].sort((a, b) => a.start - b.start)) {
    if (x.caption) continue
    if (x.type === 'chatToast') {
      const k = x.kind ?? 'chat'
      if (used['chat:' + k] && k === 'calendar') x.kind = 'toast'
      used['chat:' + (x.kind ?? 'chat')] = true
      continue
    }
    const pool = pools[x.type]
    if (!pool || !x.style) continue
    const u = (used[x.type] ??= new Set())
    const prev = last[x.type]
    // a line of the same stack (starts within 0.8 s of the last one) keeps the stack's style
    if (prev && x.start - prev.start < 0.8) x.style = prev.style
    else if (u.has(x.style)) {
      const free = pool.filter((s) => !u.has(s))
      if (free.length) x.style = free[n++ % free.length]
    }
    u.add(x.style)
    last[x.type] = x
  }
  return scenes
}

export function pauseCaptions(scenes, windows, pad = 0.05) {
  const out = []
  for (const x of scenes) {
    if (!x.caption) {
      out.push(x)
      continue
    }
    let parts = [{ start: x.start, end: x.end }]
    for (const [a, b] of windows) {
      parts = parts.flatMap((p) => {
        if (p.end <= a - pad || p.start >= b + pad) return [p]
        const keep = []
        if (p.start < a - pad - 0.4) keep.push({ start: p.start, end: a - pad })
        if (p.end > b + pad + 0.4) keep.push({ start: b + pad, end: p.end })
        return keep
      })
    }
    for (const p of parts) {
      const ws = (x.words ?? []).filter((w) => w[1] >= p.start - 0.02 && w[1] < p.end)
      if (x.words && !ws.length) continue
      out.push({ ...x, start: r2(p.start), end: r2(p.end), ...(x.words ? { words: ws } : {}) })
    }
  }
  return out
}
