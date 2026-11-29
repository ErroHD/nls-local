// KI-Story "edel" captions (owner 2026-11-29: the look they like, reference text-ref-1337): calm and classy, no
// outlines. Small-to-medium white sentence-case geometric sans, two lines centred a bit above the lower third, words
// fade in one by one from a slight blur; the key word of each phrase in a warm italic serif (amber ~#E8892B),
// slightly bigger, blurring in too; now and then an emotional word as a big white handwritten script word with a
// small sans word tucked above it; optionally the hook sentence as a full-screen title card (dark brown with soft
// bokeh, bold white sans word by word, the key word in the accent colour).
// Readability: the minimum size of the KI captions (em >= 52 px at 1080) for the sans, a soft shadow, and on bright
// cuts the existing backstop (kicaps backstopFor): a stronger shadow, and the soft plate where white falls under 1.6:1.
import { assTime } from './kistory.mjs'
import { distinctPool } from '../../shared/textvariants.js'

/** The faces of the edel look (all OFL, @fontsource; TTF made from the .woff for libass, see kirender). */
export const EDEL_FONTS = {
  pop5: { family: 'Poppins', weight: 500, style: 'normal', pkg: 'poppins' },
  pop6: { family: 'Poppins', weight: 600, style: 'normal', pkg: 'poppins' },
  tiktok5: { family: 'TikTok Sans', weight: 500, style: 'normal', pkg: 'tiktok-sans' },
  dmserifI: { family: 'DM Serif Display', weight: 400, style: 'italic', pkg: 'dm-serif-display' },
  play7I: { family: 'Playfair Display', weight: 700, style: 'italic', pkg: 'playfair-display' },
  play9I: { family: 'Playfair Display', weight: 900, style: 'italic', pkg: 'playfair-display' },
  instrI: { family: 'Instrument Serif', weight: 400, style: 'italic', pkg: 'instrument-serif' },
  script: { family: 'Mea Culpa', weight: 400, style: 'normal', pkg: 'mea-culpa' },
}
export const edelFontFile = (id, ext = 'woff') => {
  const f = EDEL_FONTS[id]
  return `@fontsource/${f.pkg}/files/${f.pkg}-latin-${f.weight}-${f.style}.${ext}`
}
/** Accent colour families (sampled on the reference: #E8892B), each >= 4.5:1 against a black shadow. */
export const EDEL_ACCENTS = { amber: '#E8892B', orange: '#F0923F', gold: '#E9B949', coral: '#F07C6C', teal: '#3FBFB0' }

export const EDEL_AXES = {
  sans: ['pop5', 'pop6', 'tiktok5'],
  serif: ['dmserifI', 'play7I', 'play9I', 'instrI'],
  accentWord: ['key', 'last', 'long'], // which word of a phrase carries the serif accent
  speed: [140, 220, 320], // fade-in of one word, ms
  blur: [3, 6, 10], // start blur of a word, px
  band: ['high', 'mid', 'low'],
  script: ['none', 'rare', 'some'], // how often an emotional word becomes the big script word
  title: ['none', 'hook'], // the hook sentence as a full-screen title card
  ascale: [1.12, 1.18], // accent word size against the sans (about 1.15x)
  accent: Object.keys(EDEL_ACCENTS), // colour axis
}
/** The edel pool (structurally distinct, >= 2 non-colour axes apart); its ids start with BE. */
export const edelVariantsAll = () => distinctPool(EDEL_AXES, { seed: 0xede1, cap: 1800, colour: ['accent'], prefix: 'BE' }).map((v) => ({ ...v, kit: 'edel' }))

const Y = { high: 1120, mid: 1180, low: 1250 }
const BAND_Y = Y
const ass = (hex) => `&H${hex.slice(5, 7)}${hex.slice(3, 5)}${hex.slice(1, 3)}&`.toUpperCase()
const STOP = /^(und|oder|aber|der|die|das|den|dem|des|ein|eine|einen|ich|du|er|sie|es|wir|in|im|an|am|auf|zu|mit|von|für|ist|so|da|wie|was|nur|noch|schon|mal|nicht|dann|wenn|dass|auch|bei|aus|um|sich|hat|habe)$/i
const bare = (w) => String(w).replace(/[^\p{L}\p{N}-]/gu, '')

const WEAK = /^(könntest|kannst|würdest|wäre|wären|sollte|müsste|verdient|verdienst|verdiene|hat|hast|habe|ist|bist|sind|war|wird|wirst|macht|machst|kann|kannst|will|willst|geht|gibt|bringt|sagt|zeigt|kommt|weiß|muss|musst|soll|sollst|könnt|könnte|würde|wollte|einfach|wirklich|gerade|aktuell|selber|selbst|alles|etwas|immer|heute|jetzt|dann|bereits)$/i
const UNIT = /^(euro|€|prozent|%|monat|monate|jahre|jahr|tage|stunden|k|kunden|mal)$/i
/**
 * The accent of a phrase: indexes into words (two for a number with its unit, "80.000 Euro"). Rule 'key' (the
 * lead's review): a number with its unit first, else the meaningful noun (capitalised inside the sentence) or a
 * strong word, preferring the phrase-final one; never a weak verb ("verdient", "hat"). 'last' / 'long' as named.
 */
export function accentOf(words, from, to, rule, emphasis) {
  const idx = []
  for (let i = from; i <= to; i++) if (bare(words[i].w) && !STOP.test(bare(words[i].w)) && !WEAK.test(bare(words[i].w))) idx.push(i)
  if (!idx.length) return [to]
  if (rule === 'last') return [idx.at(-1)]
  if (rule === 'long') return [idx.reduce((a, b) => (bare(words[b].w).length > bare(words[a].w).length ? b : a))]
  const num = idx.find((i) => /\d/.test(words[i].w))
  if (num != null) return num + 1 <= to && UNIT.test(bare(words[num + 1].w)) ? [num, num + 1] : [num]
  const first = (i) => i === 0 || /[.?!]$/.test(words[i - 1].w)
  const nouns = idx.filter((i) => /^\p{Lu}/u.test(bare(words[i].w)) && !first(i))
  if (nouns.length) return [nouns.at(-1)]
  const strong = idx.filter((i) => emphasis?.[i] || bare(words[i].w).length >= 6)
  return [strong.at(-1) ?? idx.at(-1)]
}

/**
 * The edel caption events. ctx: everything buildKitAss already has (phrases, emphasis, texts, measure, colours,
 * the backstop per cut, the font keys of the faces). Returns { lines: Dialogue lines, events } (events as kicaps
 * reports them for the zone / size tests).
 */
export function edelEvents({ words, phrases, emphasis, texts, dur, look, colourAt, backstopFor, measure, keys, size, CAP_X, maxW }) {
  const out = []
  const events = []
  const dlg = (layer, s, e, style, body) => `Dialogue: ${layer},${assTime(s)},${assTime(e)},${style},,0,0,0,,${body}`
  const accentHex = EDEL_ACCENTS[look.accent] ?? EDEL_ACCENTS.amber
  const y0 = BAND_Y[look.band] ?? Y.mid
  const em = (key, px) => measure.vertical(key, px).em
  const sansPx = size
  const serifPx = Math.round(measure.assSize(keys.serif, em(keys.sans, size) * look.ascale))
  const scriptPx = Math.round(measure.assSize(keys.script, em(keys.sans, size) * 2.6))
  const every = { none: 0, rare: 6, some: 3 }[look.script] ?? 0
  const fade = (b) => `\\alpha&HFF&\\blur${b}\\t(0,${look.speed},\\alpha&H00&\\blur0.6)`
  // the hook sentence as a title card: phrases up to the first sentence end
  let titleTo = -1
  if (look.title === 'hook') {
    const end = words.findIndex((w) => /[.?!]$/.test(w.w))
    titleTo = end >= 0 && end < 12 ? end : -1
  }
  let scriptCount = 0
  phrases.forEach((p, pi) => {
    const next = phrases[pi + 1] ? words[phrases[pi + 1].from].s : dur - 0.05
    const ps = words[p.from].s
    let pe = pi === phrases.length - 1 ? dur - 0.05 : next
    if (pe - ps < 0.1) pe = ps + 0.1
    const back = colourAt(ps).back ?? backstopFor(null)
    const shadow = `\\bord0\\shad${back.bord > 1 ? 4 : 2.5}\\4a&H${back.bord > 1 ? '30' : '70'}&\\4c&H000000&`
    const accs = accentOf(words, p.from, p.to, look.accentWord, emphasis)
    const acc = accs.at(-1)
    const isAccent = (i) => accs.includes(i)
    // title card
    if (p.from <= titleTo) {
      const te = phrases.find((q) => q.to >= titleTo) ?? p
      if (p.from === 0) {
        const cardEnd = Math.min(dur - 0.05, (phrases[phrases.indexOf(te) + 1] ? words[phrases[phrases.indexOf(te) + 1].from].s : dur - 0.05))
        out.push(dlg(5, ps, cardEnd, 'B', `{\\an7\\pos(0,0)\\bord0\\shad0\\1c&H090D14&\\p1}m 0 0 l 1080 0 1080 1920 0 1920{\\p0}`))
        // soft warm bokeh
        const dots = [[220, 520, 160, '#6B3A1E'], [860, 380, 120, '#3B2414'], [760, 1480, 190, '#5A2E16'], [300, 1350, 110, '#2E1C10'], [600, 760, 90, '#7A4520'], [940, 1100, 140, '#4A2A16']]
        for (const [x, yy, r, c] of dots) out.push(dlg(6, ps, cardEnd, 'B', `{\\an5\\pos(${x},${yy})\\bord0\\shad0\\blur40\\1c${ass(c)}\\1a&H60&\\p1}m ${-r} 0 b ${-r} ${-r * 0.55} ${-r * 0.55} ${-r} 0 ${-r} b ${r * 0.55} ${-r} ${r} ${-r * 0.55} ${r} 0 b ${r} ${r * 0.55} ${r * 0.55} ${r} 0 ${r} b ${-r * 0.55} ${r} ${-r} ${r * 0.55} ${-r} 0{\\p0}`))
        // the heading: bold white sans, word by word, the key word in the accent colour, on up to 3 lines
        const tw = words.slice(0, titleTo + 1)
        const hPx = Math.round(measure.assSize(keys.title, 92))
        const key = accentOf(words, 0, titleTo, 'key', emphasis)[0]
        const lines = [[]]
        let lw = 0
        tw.forEach((w, i) => {
          const wpx = measure.width(keys.title, texts[i], hPx) + measure.width(keys.title, ' ', hPx)
          if (lw + wpx > maxW && lines.at(-1).length) {
            lines.push([])
            lw = 0
          }
          lines.at(-1).push(i)
          lw += wpx
        })
        const pitch = 92 * 1.12
        lines.forEach((ln, li) => {
          const ly = 960 + (li - (lines.length - 1) / 2) * pitch
          // a word wider than the zone on its own (a long compound) shrinks alone
          const raw = ln.map((i) => measure.width(keys.title, texts[i], hPx))
          const fits = raw.map((w) => Math.min(1, maxW / w))
          const widths = raw.map((w, k) => w * fits[k])
          const sp = measure.width(keys.title, ' ', hPx)
          let x = CAP_X - (widths.reduce((a, b) => a + b, 0) + sp * (ln.length - 1)) / 2
          ln.forEach((i, k) => {
            const cx = x + widths[k] / 2
            out.push(dlg(7, words[i].s, cardEnd, 'T', `{\\an5\\pos(${Math.round(cx)},${Math.round(ly)})\\fscx${Math.round(fits[k] * 100)}\\fscy${Math.round(fits[k] * 100)}\\bord0\\shad2\\4a&H80&\\1c${i === key ? ass(accentHex) : '&HFFFFFF&'}${fade(look.blur)}}${texts[i]}`))
            events.push({ s: words[i].s, e: cardEnd, text: texts[i], x: cx, y: ly, w: widths[k], h: 92, scale: 1, box: false, emphasis: i === key ? 2 : 0, colour: i === key ? accentHex : '#FFFFFF', em: 92, back })
            x += widths[k] + sp
          })
        })
      }
      return
    }
    // script phrase: the accent word big in the script face, the other words small above it
    // only a phrase-final word (the reference: "Leben / weiterbringen"): the small words above keep the reading order
    const isScript = every && accs.length === 1 && acc === p.to && p.to > p.from && bare(words[acc].w).length >= 8 && ++scriptCount % every === 0
    const itemKey = (i) => (isScript && i === acc ? keys.script : isAccent(i) ? keys.serif : keys.sans)
    const itemPx = (i) => (isScript && i === acc ? scriptPx : isAccent(i) ? serifPx : sansPx)
    const widthOf = (i) => measure.width(itemKey(i), texts[i], itemPx(i))
    const rows = []
    if (isScript) {
      const small = []
      for (let i = p.from; i <= p.to; i++) if (i !== acc) small.push(i)
      if (small.length) rows.push(small)
      rows.push([acc])
    } else {
      // two balanced lines for 4+ words (the split that keeps the longer line shortest), one line below that;
      // a line still too wide falls back to greedy wrapping
      const ids = []
      for (let i = p.from; i <= p.to; i++) ids.push(i)
      const sp = measure.width(keys.sans, ' ', sansPx)
      const lineW = (l) => l.reduce((a, i) => a + widthOf(i), 0) + sp * Math.max(0, l.length - 1)
      let best = null
      if (ids.length >= 4 || lineW(ids) > maxW) {
        for (let k = 1; k < ids.length; k++) {
          const a = ids.slice(0, k)
          const b = ids.slice(k)
          const m = Math.max(lineW(a), lineW(b))
          if (!best || m < best.m) best = { m, rows: [a, b] }
        }
      }
      if (best && best.m <= maxW) rows.push(...best.rows)
      else if (!best && lineW(ids) <= maxW) rows.push(ids)
      else {
        let cur = []
        for (const i of ids) {
          if (cur.length && lineW([...cur, i]) > maxW) {
            rows.push(cur)
            cur = []
          }
          cur.push(i)
        }
        if (cur.length) rows.push(cur)
      }
    }
    const sansEm = em(keys.sans, sansPx)
    const pitchOf = (row) => (row.includes(acc) && isScript ? sansEm * 2.4 : sansEm * 1.35)
    const total = rows.reduce((a, r) => a + pitchOf(r), 0)
    let yy = y0 - total / 2
    for (const row of rows) {
      const ph = pitchOf(row)
      const ly = yy + ph / 2
      yy += ph
      const ws = row.map(widthOf)
      const sp = measure.width(keys.sans, ' ', sansPx)
      const rowW = ws.reduce((a, b) => a + b, 0) + sp * (row.length - 1)
      // a word wider than the zone on its own (a long compound in the script face) shrinks alone
      const fit = rowW > maxW ? maxW / rowW : 1
      let x = CAP_X - (rowW * fit) / 2
      row.forEach((i, k) => {
        const w = ws[k] * fit
        const cx = x + w / 2
        const isAcc = isAccent(i)
        const style = isScript && isAcc ? 'X' : isAcc ? 'I' : 'S'
        const ink = isAcc && !isScript ? ass(accentHex) : '&HFFFFFF&'
        const sc = Math.round(fit * 100)
        out.push(dlg(2, words[i].s, pe, style, `{\\an5\\pos(${Math.round(cx)},${Math.round(ly)})\\fscx${sc}\\fscy${sc}${shadow}\\1c${ink}${fade(isAcc ? look.blur + 2 : look.blur)}}${texts[i]}`))
        events.push({ s: words[i].s, e: pe, text: texts[i], x: cx, y: ly, w, h: isScript && isAcc ? sansEm * 2.4 : sansEm * 1.2, scale: 1, box: false, emphasis: isAcc ? 1 : 0, colour: isAcc ? accentHex : '#FFFFFF', em: style === 'S' ? sansEm * fit : sansEm, back })
        x += w + sp * fit
      })
    }
    if (back.plate) {
      // the soft plate only on really bright cuts (kicaps backstop), after the last word has landed
      const xs = events.filter((e) => e.s >= ps && e.s <= words[p.to].s + 1e-6)
      const x0 = Math.max(CAP_X - maxW / 2, Math.min(...xs.map((e) => e.x - e.w / 2)) - sansEm * 0.5)
      const x1 = Math.min(CAP_X + maxW / 2, Math.max(...xs.map((e) => e.x + e.w / 2)) + sansEm * 0.5)
      const top = y0 - total / 2 - sansEm * 0.3
      const bottom = y0 + total / 2 + sansEm * 0.3
      const alpha = Math.round((1 - back.plate) * 255).toString(16).padStart(2, '0').toUpperCase()
      out.push(dlg(0, words[p.to].s, pe, 'B', `{\\an7\\pos(${Math.round(x0)},${Math.round(top)})\\bord0\\shad0\\blur8\\1c&H000000&\\1a&H${alpha}&\\p1}m 0 0 l ${Math.round(x1 - x0)} 0 ${Math.round(x1 - x0)} ${Math.round(bottom - top)} 0 ${Math.round(bottom - top)}{\\p0}`))
    }
  })
  return { lines: out, events }
}
