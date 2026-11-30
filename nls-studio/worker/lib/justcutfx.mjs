// Just cut gets what storytelling has (user 2026-11-14: "bei Just Cut sollen noch mehr Effekte und noch mehr
// Motion Graphics und auch Stock-Videos sein", and Benya's voice memo of 2026-11-13, which is the brief for Just
// cut: R1 flash + camera click at the start, R2 straight into the content, R4 a motion graphic in the first 3 s,
// R5 that opener varies, R6 it breaks the rhythm). One call plans:
//   - the opening flash (full frame: white or a camera double flash, never the small leaks) + shutter click
//   - the balance counting up in the first seconds when an amount is said, else the hook title (hookfx opener)
//   - hook graphics of every family between the Studio cards and K graphics, triggered by what is said
//   - a cut effect combo for the video FX, another than the last two videos
// Graphics sit in the middle (portrait: a bit lower, under the face of the talking head); captions pause under them.
import { planHooks } from './hookfx.mjs'
import { nextMoney, moneyName, openAmount } from './moneyfx.mjs'
import { parseAmount } from './scenes.mjs'
import { CTA_STYLES, CTA_SUBS, ctaSounds, sfx } from './erikvary.mjs'
import { CUT_FX, pickFresh } from './variety.mjs'
import { gainFor, ERIK_SOUNDS } from './sfx-levels.mjs'
import { iconOf, planHfCandidates, showWindows, toHf } from './hfinsert.mjs'

const FULL_GAP = 9
// HyperFrames scenes (3D camera inside the graphic) may follow each other a bit closer than the flat cards
const HF_GAP = 2.5
// the person stays on screen at least this long between two scenes (references: a new picture every 1.2-3 s)
const HF_PAD = 0.6
// the opening of the video (a flash or letterbox bars): never moved, never counted as a graphic
const BASE = new Set(['openFlash', 'letterbox'])
const bareW = (w) => String(w ?? '').replace(/[^\p{L}\p{N}]/gu, '')
const CAM = { titleSlam: 'slam', verdict: 'slam', keyPill: 'slam', serifWord: 'pull', moneyShow: 'pull', noList: 'pull', badges: 'pull', lineSpike: 'tilt', weekGrid: 'tilt', ringGauge: 'tilt', liveKpi: 'tilt', ctaEnd: 'depth' }
// how large a graphic is shown full screen (wide cards less, so nothing is cropped)
const ZOOM = { keyPill: 1.35, noList: 1.3, badges: 1.25, verdict: 1, titleSlam: 1, serifWord: 1.1, ctaEnd: 1.15, moneyShow: 1.3, ringGauge: 1.25, lineSpike: 1.1, chatToast: 1.05, weekGrid: 1.0, versusCard: 1.3, postMetric: 1.05, promptBar: 1.05, liveKpi: 1.2, followCard: 1.15 }
const NEGATED = /\b(kein(e|en|er)?|nicht|nie|niemals|ohne)\s+(\S+\s+){0,2}\d/i
const r2 = (x) => Math.round(x * 100) / 100
const FLASH = ['white', 'double']

/** Sentences in the shape hookfx expects, from the Studio cards (heard word times). */
export function sentencesFromCards(cards) {
  const words = cards.words ?? []
  return (cards.sentences ?? []).map((s) => {
    const ws = words.filter((w) => w.start >= s.start - 0.01 && w.start < s.end + 0.01).map((w) => ({ w: w.text, s: w.start, e: w.end }))
    return { s: s.start, e: s.end, text: s.text ?? ws.map((w) => w.w).join(' '), words: ws }
  }).filter((s) => s.words.length)
}

/**
 * busy: [t0, t1] of the Studio cards and K graphics; landscape: orientation; history: the owner's history.
 * Returns { scenes, sfx, windows (caption pauses), cutFxName, names for remember() }.
 */
export function planJustcutFx({ cards, busy = [], seed = 1, landscape = false, history = {}, hf = true }) {
  const sentences = sentencesFromCards(cards)
  const dur = cards.duration
  const look = nextMoney(seed, history.moneyLooks ?? [])
  const scenes = []
  const sounds = []
  // R1: a full-frame flash and the shutter, another tone than the last two videos
  const flash = pickFresh(FLASH, (history.openFlash ?? []).map((x) => String(x).split(':')[0]), seed ^ 0x9f1, 1)
  const click = ['shutter_dslr.wav', 'shutter_quick.wav'][(seed >>> 3) % 2]
  // with the HyperFrames scenes (references 2026-11-15) no flash on the footage: landscape opens with letterbox bars
  if (!hf) scenes.push({ type: 'openFlash', start: 0, end: flash === 'double' ? 0.36 : 0.28, tone: flash, corner: 0 })
  else if (landscape) scenes.push({ type: 'letterbox', style: 'line', start: 0, end: 2.4 })
  if (!hf) sounds.push({ t: 0, file: `${ERIK_SOUNDS}/${click}`, gainDb: gainFor(click, 10.5), maxDur: 0.5 })
  // R4: the balance counts up to the first amount said, from 0.3 s, when the Studio has nothing there
  const taken = busy.map(([a, b]) => [a, b])
  // where he shows his screen nothing of ours covers the footage (user 2026-11-15)
  if (hf) taken.push(...showWindows(sentences))
  // the opening bars (landscape) play out before the first graphic
  if (hf && landscape) taken.push([0, 2.5])
  // only an amount of the first seconds, and the count lands on the word (Benya 2026-11-14: graphics stood
  // seconds before he said it; a 612 € card at 0.3 s for an amount said at 1.7 s)
  const said = sentences.filter((x) => x.s < 4).map((x) => {
    const a = NEGATED.test(x.text) ? null : openAmount(x.text, parseAmount)
    const at = a && x.words.find((w) => /\d|stellig/i.test(w.w))?.s
    return a && at != null && at <= 4.5 ? { ...a, at } : null
  }).find(Boolean)
  // portrait: the talking head fills the top half, graphics sit on the chest (they covered the mouth at 0.56)
  const y = landscape ? 0.5 : 0.7
  const m0 = said ? r2(Math.max(0.3, said.at - 0.75)) : 0
  const m1 = said ? r2(said.at + 1.9) : 0
  // with the HyperFrames scenes the amount and the comment call come from planHfCandidates (show windows respected)
  if (!hf && said && !taken.some(([a, b]) => a < m1 && b > m0)) {
    const te = r2(said.at + 0.15 - m0)
    scenes.push({ type: 'moneyShow', ...look, start: m0, end: m1, v0: Math.round(said.value * 0.04), v1: said.value, tc: 0.15, te, label: said.label, made: true, y })
    sounds.push(sfx(m0 + 0.2, 'pro_typing_run_soft.wav', 'typing', Math.max(0.3, te - 0.3)), sfx(m0 + te, 'cut_hit_punch.wav', 'hit', 0.35))
    taken.push([m0, m1])
  }
  // every hook family, the opener title when nothing is there yet
  const hooks = planHooks({ sentences, dur, busy: taken, seed: seed ^ 0x1c, look: { accent: look.accent, face: look.face }, recent: history.hookFams ?? [], opener: true })
  // the old flat hook cards only without the HyperFrames scenes (user 2026-11-15: they do not match the references)
  if (!hf) {
    for (const x of hooks.scenes) scenes.push({ ...x, y: landscape ? x.y : 0.7 })
    sounds.push(...hooks.sfx)
  }
  // the comment call ("kommentier SKILL") as an end card in one of the CTA styles, another than the last two videos
  // (it replaces the Studio's small end card bottom left); the hook planner's chat toast for it goes
  const com = [...sentences].reverse().find((x) => x.s > dur * 0.5 && /kommentier/i.test(x.text))
  let word = com?.text.match(/kommentier\w*\s+(?:(?:dafür|einfach|mal|unten|jetzt|hier|das|wort|mir)\s+)*["„]?(\p{L}{3,})/iu)?.[1]
  let ctaStyle = null
  if (!hf && com && word) {
    // on the word itself ("kommentier ... SKILL": the card stood ~1-5 s before SKILL was said, Benya 2026-11-14)
    const k = com.words.findIndex((w) => /^kommentier/i.test(w.w))
    const hit = com.words.slice(Math.max(0, k)).find((w) => String(w.w).replace(/[^\p{L}]/gu, '').toLowerCase() === word.toLowerCase())
    // a name of two words stays whole ("kommentiert mal Bruce Wayne" gave BRUCE)
    const nextW = hit && String(com.words[com.words.indexOf(hit) + 1]?.w ?? '').replace(/[^\p{L}]/gu, '')
    if (/^\p{Lu}\p{Ll}{2,}$/u.test(nextW ?? '') && /^\p{Lu}/u.test(String(hit.w).replace(/[^\p{L}]/gu, '')) && !/^(Und|Dann|Oder|Aber|Ich|Du|Wir)$/.test(nextW)) word = `${word} ${nextW}`
    const t0 = Math.round(Math.max(com.s, (hit?.s ?? com.words[k]?.s ?? com.s) - 0.12) * 100) / 100
    const t1 = Math.round(Math.min(dur - 0.05, t0 + 2.8) * 100) / 100
    if (t1 - t0 >= 1.4) {
      // whatever stood there gives way, its sounds too
      for (let i = scenes.length - 1; i >= 0; i--) {
        const x = scenes[i]
        if (BASE.has(x.type) || x.start >= t1 || x.end <= t0 - 0.2) continue
        scenes.splice(i, 1)
        for (let j = sounds.length - 1; j >= 0; j--) if (sounds[j].t >= x.start - 0.05 && sounds[j].t <= x.start + 1.6) sounds.splice(j, 1)
      }
      ctaStyle = pickFresh(CTA_STYLES, history.ctas ?? [], seed ^ 0xc7a)
      scenes.push({ type: 'ctaEnd', start: t0, end: t1, word: word.toUpperCase(), sub: CTA_SUBS[(seed >>> 5) % CTA_SUBS.length], style: ctaStyle, surface: 'dark', accent: look.accent, face: look.face === 'anton' ? 'anton' : 'inter', enter: ['pop', 'rise', 'zoom'][(seed >>> 2) % 3], y })
      sounds.push(...ctaSounds(ctaStyle, t0))
    }
  }
  // the HyperFrames scenes on what is said (user 2026-11-15, all five approved): "kein eigenes Produkt", three
  // steps of a process, a week and its amount; whatever stood there gives way
  const cands = hf ? planHfCandidates({ sentences, dur, parseAmount, seed }) : []
  for (const c of cands) {
    for (let i = scenes.length - 1; i >= 0; i--) {
      const x = scenes[i]
      if (BASE.has(x.type) || x.type === 'hfInsert' || x.type === 'ctaEnd' || (x.type === 'moneyShow' && x.start < 1) || x.start >= c.end || x.end <= c.start - 0.2) continue
      scenes.splice(i, 1)
      for (let j = sounds.length - 1; j >= 0; j--) if (sounds[j].t >= x.start - 0.05 && sounds[j].t <= x.start + 1.6) sounds.splice(j, 1)
    }
    // the money card and the comment card become their HyperFrames scenes later: compare with that extent
    const ext = (x) => ((x.type === 'moneyShow' || x.type === 'ctaEnd') && toHf(x, dur)) || x
    if (scenes.some((x) => !BASE.has(x.type) && ext(x).start < c.end + HF_PAD && ext(x).end + HF_PAD > c.start)) continue
    scenes.push(c)
    sounds.push(sfx(c.start, 'whoosh_fast_tight.wav', 'whoosh', 0.3), sfx(c.start + c.land, 'cut_hit_punch.wav', 'hit', 0.35))
  }
  // Benya 2026-11-14 ("viel zu viele ... Motion Graphics über den ganzen Bildschirm, nicht so einblendend wie bei
  // Storytelling"): fewer graphics, at least FULL_GAP s apart, each one full screen on a background of the pack.
  // The opener, the comment call and the HyperFrames scenes are placed first, the rest fills the gaps.
  scenes.sort((a, b) => a.start - b.start)
  const must = (x) => BASE.has(x.type) || (x.type === 'moneyShow' && x.start < 1) || x.type === 'ctaEnd'
  const kept = scenes.filter(must)
  for (const x of scenes.filter((y) => y.type === 'hfInsert')) {
    if (kept.some((y) => !BASE.has(y.type) && Math.abs(y.start - x.start) < HF_GAP)) continue
    kept.push(x)
  }
  for (const x of scenes) {
    if (kept.includes(x) || x.type === 'hfInsert') continue
    // FULL_GAP after the one before it (as before), and never running into the one after it
    if (kept.some((y) => !BASE.has(y.type) && ((y.start <= x.start && x.start - y.start < FULL_GAP) || (y.start > x.start && x.end > y.start - 0.3)))) continue
    kept.push(x)
  }
  for (const x of scenes) {
    if (kept.includes(x)) continue
    for (let j = sounds.length - 1; j >= 0; j--) if (sounds[j].t >= x.start - 0.05 && sounds[j].t <= x.start + 1.6) sounds.splice(j, 1)
  }
  kept.sort((a, b) => a.start - b.start)
  scenes.length = 0
  // camera per graphic (references 2026-11-14, docs/video-style/camera-refs-2026-11-14.md): cards fly in from
  // the depth, titles slam, money and lists pull back from close, charts rise out of a tilt; the background
  // opens as an iris, a whip, a zoom or a wipe
  const ENTERS = ['iris', 'whip', 'zoom', 'wipe']
  const usedHf = new Set()
  kept.forEach((x, i) => {
    if (BASE.has(x.type)) return scenes.push(x)
    // the money opener and the comment call as their HyperFrames scene (a 3D camera inside the graphic)
    // (each scene once per video: HyperFrames mounts a scene under its own id)
    const h = x.type === 'hfInsert' ? x : hf ? toHf(x, dur) : null
    // a scene may come several times (renderHf mounts each one as its own copy); the comment call only once
    if (h && !(h.comp === 'kommentar' && usedHf.has('kommentar'))) {
      usedHf.add(h.comp)
      return scenes.push(h)
    }
    if (x.type === 'hfInsert') return
    scenes.push({ type: 'fullBack', start: Math.round((x.start - 0.001) * 1000) / 1000, end: x.end, accent: look.accent, enter: ENTERS[(seed + i) % ENTERS.length] })
    scenes.push({ ...x, y: 0.5, zoom: ZOOM[x.type] ?? 1.15, full: true, cam: CAM[x.type] ?? 'depth', roll: (i % 2 ? -1 : 1) * 1.5, drift: i % 2 ? -1 : 1 })
  })
  const cutFxName = 'hart' // owner 2026-11-30: no video effects, clean cuts only (CUT_FX, history unused)
  scenes.sort((a, b) => a.start - b.start)
  // a graphic in the first five seconds, always (user 2026-11-15): an icon for the first strong word after the opening
  if (hf && !scenes.some((x) => x.type === 'hfInsert' && x.start < 5)) {
    const t0 = landscape ? 2.5 : 0.4
    const ws = sentences.flatMap((x) => x.words).filter((w) => w.s >= t0 && w.s < t0 + 3)
    const next = scenes.filter((x) => !BASE.has(x.type)).map((x) => x.start).sort((a, b) => a - b)[0] ?? dur
    const kw = ws.find((w) => iconOf(w.w)) ?? [...ws].sort((x, y) => bareW(y.w).length - bareW(x.w).length)[0]
    if (kw && next - kw.s > 2.2) {
      const start = Math.round(Math.max(t0, kw.s - 0.5) * 100) / 100
      const end = Math.round(Math.min(next - 0.6, dur - 1.2, start + 2.6) * 100) / 100
      const i = ws.indexOf(kw)
      if (end - start >= 1.8) scenes.push({ type: 'hfInsert', comp: 'iconword', start, end, land: 0.5, vars: { icon: iconOf(kw.w) ?? 'target', key: bareW(kw.w), lead: ws.slice(Math.max(0, i - 3), i).map((w) => bareW(w.w)).join(' ').toLowerCase(), keyAt: Math.round((kw.s - start) * 100) / 100, tone: 'light' } })
      scenes.sort((a, b) => a.start - b.start)
    }
  }
  // every scene another camera path than the one before it
  scenes.filter((x) => x.type === 'hfInsert').forEach((x, i) => (x.vars = { ...x.vars, cam: (i + seed) % 4 }))
  return {
    scenes,
    sfx: hf ? [] : sounds.sort((a, b) => a.t - b.t),
    windows: scenes.filter((x) => !BASE.has(x.type)).map((x) => [x.start, x.end]),
    cutFxName,
    names: { openFlash: `${flash}:${click}`, moneyLook: moneyName(look), hookFams: hooks.families[0] ?? null, cutFxName, cta: ctaStyle, hf: scenes.filter((x) => x.type === 'hfInsert').map((x) => x.comp) },
  }
}
