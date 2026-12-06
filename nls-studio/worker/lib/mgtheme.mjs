// Motion-graphic themes (owner 2026-11-28: "Die Motion Graphics sind sehr gut, aber alle gleich, auch in der gleichen
// Farbe"). The approved scene designs stay; per video one theme recolours all of them: palette (accent + accent2) on a
// stage (bg, bg2, ink, dim), a font pairing, a stroke weight and glow on/off. Rules: local/RULES.md.
//
// Every palette x stage pair the CONSTRAINTS table allows is contrast-checked (mgtheme.test.mjs): ink and accent are
// text (>= 4.5:1 on the stage), accent2 and dim are large or decorative (>= 3:1).
import { rng } from './broll.mjs'
import { getStyleDna, pickWeighted } from './styledna.mjs'

/** Hand-picked accents: `dark` for the dark stages, `light` (deeper) for the paper stages; accent2 is the partner. */
export const PALETTES = {
  gold: { dark: '#E0B062', light: '#7A5410', partner: 'ice' },
  mint: { dark: '#6FE3B5', light: '#0B6B4A', partner: 'violet' },
  coral: { dark: '#FF8A70', light: '#A8361C', partner: 'teal' },
  electric: { dark: '#5AA9FF', light: '#1452B8', partner: 'amber' },
  violet: { dark: '#B497FF', light: '#5B33B5', partner: 'mint' },
  lime: { dark: '#C6F25A', light: '#4E6B00', partner: 'violet' },
  rose: { dark: '#FF8FB8', light: '#A3245A', partner: 'sky' },
  amber: { dark: '#FFB547', light: '#8A4D00', partner: 'electric' },
  ice: { dark: '#A9E4FF', light: '#1F5F80', partner: 'gold' },
  red: { dark: '#FF5A4E', light: '#B3130B', partner: 'sand' },
  teal: { dark: '#3FD6C8', light: '#0A6B63', partner: 'coral' },
  sand: { dark: '#E8CFA0', light: '#7A5A2A', partner: 'red' },
  orange: { dark: '#FF9A3D', light: '#A14A00', partner: 'cyan' },
  cyan: { dark: '#4FE1FF', light: '#006E85', partner: 'orange' },
  magenta: { dark: '#F070F0', light: '#8E1A8E', partner: 'lime' },
  sage: { dark: '#A8C99A', light: '#3F5E33', partner: 'copper' },
  copper: { dark: '#E39A6C', light: '#8A4A22', partner: 'sage' },
  sky: { dark: '#8FB8FF', light: '#2A4FA0', partner: 'rose' },
}

/** Stages with their matching ink. `light` stages take the deep accents. */
export const STAGES = {
  black: { bg: '#0B0B0D', bg2: '#17171B', ink: '#F4F4F2', dim: '#8E8E93', light: false },
  warm: { bg: '#17120E', bg2: '#251D16', ink: '#F5EDE3', dim: '#9C8F80', light: false },
  navy: { bg: '#0C1426', bg2: '#16213B', ink: '#EEF2FA', dim: '#8592AD', light: false },
  green: { bg: '#0D1A14', bg2: '#16281F', ink: '#EEF5EF', dim: '#86A090', light: false },
  paper: { bg: '#F3EDE2', bg2: '#E6DDCD', ink: '#1C1812', dim: '#6B6255', light: true },
  offwhite: { bg: '#F7F7F5', bg2: '#EAEAE6', ink: '#141416', dim: '#66666B', light: true },
}

/** Pairs that pass contrast but look wrong (hue melts into the stage, or reads as a money ad): never used. */
export const CONSTRAINTS = {
  navy: ['electric', 'sky', 'ice'],
  green: ['mint', 'lime', 'sage', 'teal'],
  warm: ['sand', 'copper', 'amber'],
  paper: ['sand', 'copper', 'gold', 'amber', 'lime'],
  offwhite: ['ice'],
  black: [],
}

/** Font pairings from the fonts the scenes already load: display (titles, numbers) + body (labels). */
export const FONT_PAIRS = {
  inter: { display: 'Inter', body: 'Inter' },
  montserrat: { display: 'Montserrat', body: 'Inter' },
  playfair: { display: 'Playfair Display', body: 'Inter' },
  instrument: { display: 'Instrument Serif', body: 'Inter' },
  oswald: { display: 'Oswald', body: 'Inter' },
  mono: { display: 'JetBrains Mono', body: 'Inter' },
  montserratAll: { display: 'Montserrat', body: 'Montserrat' },
  playfairMont: { display: 'Playfair Display', body: 'Montserrat' },
}

export const STROKES = { hairline: 0.7, medium: 1, bold: 1.45 }

// ---------- contrast (WCAG 2) ----------
function lum(hex) {
  const n = parseInt(hex.slice(1), 16)
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
}
export function contrast(a, b) {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

/** The colours of a palette on a stage, or null when the pair is excluded or fails contrast. */
export function colours(palette, stage) {
  const p = PALETTES[palette]
  const s = STAGES[stage]
  if (!p || !s || (CONSTRAINTS[stage] ?? []).includes(palette)) return null
  const tone = s.light ? 'light' : 'dark'
  const out = { bg: s.bg, bg2: s.bg2, ink: s.ink, dim: s.dim, accent: p[tone], accent2: PALETTES[p.partner][tone] }
  const ok = contrast(out.ink, out.bg) >= 4.5 && contrast(out.accent, out.bg) >= 4.5 && contrast(out.accent2, out.bg) >= 3 && contrast(out.dim, out.bg) >= 3
  return ok ? out : null
}

/** Every allowed palette x stage pair. */
export function allowedPairs() {
  const out = []
  for (const stage of Object.keys(STAGES)) for (const palette of Object.keys(PALETTES)) if (colours(palette, stage)) out.push([palette, stage])
  return out
}

/** `palette/stage/font/stroke/glow`, stored in the history like the other looks. */
export const themeKey = (t) => `${t.palette}/${t.stage}/${t.font}/${t.stroke}/${t.glow ? 'glow' : 'flat'}`
export function parseTheme(key) {
  const [palette, stage, font, stroke, glow] = String(key ?? '').split('/')
  return colours(palette, stage) && FONT_PAIRS[font] && STROKES[stroke] ? { palette, stage, font, stroke, glow: glow === 'glow' } : null
}

/**
 * The theme of a video, seeded by the job: palette, stage and font pairing all different from the last 5 videos (the
 * stage and font where the pool allows it), stroke and glow by the seed. `recent` = earlier theme keys, oldest first.
 */
export function pickTheme(seed, recent = []) {
  const r = rng((seed >>> 0) ^ 0x7e3a1)
  const last = recent.slice(-5).map(parseTheme).filter(Boolean)
  const usedP = new Set(last.map((t) => t.palette))
  const usedS = new Set(last.slice(-2).map((t) => t.stage))
  const usedF = new Set(last.slice(-3).map((t) => t.font))
  const pairs = allowedPairs()
  let pool = pairs.filter(([p, s]) => !usedP.has(p) && !usedS.has(s))
  if (!pool.length) pool = pairs.filter(([p]) => !usedP.has(p))
  if (!pool.length) pool = pairs
  // the install's style DNA leans every axis (lib/styledna.mjs); without one this is the plain seeded pick
  const [palette, stage] = pickWeighted(pool, r, ([p, s], d) => d.weight('palette', p) * d.weight('stage', s))
  const fonts = Object.keys(FONT_PAIRS).filter((f) => !usedF.has(f))
  const font = pickWeighted(fonts, r, 'font')
  const strokes = Object.keys(STROKES)
  const stroke = pickWeighted(strokes, r, 'stroke')
  const dna = getStyleDna()
  const glowP = dna ? dna.weight('glow', 'glow') / (dna.weight('glow', 'glow') + dna.weight('glow', 'flat')) : 0.5
  return { palette, stage, font, stroke, glow: r() < glowP }
}

const hueOf = (hex) => {
  const n = parseInt(hex.slice(1), 16)
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255)
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn
  if (!d) return 0
  const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4
  return h * 60
}
const hueDist = (x, y) => Math.min(Math.abs(x - y), 360 - Math.abs(x - y))

/** The dark stage that sits with a hue: warm light -> warm, blue -> navy, green -> green, else black. */
export function stageForHue(h) {
  if (h < 70 || h >= 330) return 'warm'
  if (h >= 85 && h < 170) return 'green'
  if (h >= 180 && h < 265) return 'navy'
  return 'black'
}

/**
 * Colours in harmony with the video (Erik 2026-12-06: "die Farben bei den Just Cut Formaten immer passend zum Video",
 * reference: orange light on the wall -> orange label, euro sign, underline and key word). The theme keeps its fonts,
 * stroke and glow (the variation); accent = the hand-picked palette closest to the background's main hue, accent2 = the
 * next closest (one colour family, no clashing partner), on the dark stage of that hue. Contrast-checked like every
 * theme; among near-equal palettes the seed picks, so two videos in the same room still differ a little.
 */
export function harmonizeVars(vars, hues, seed = 1) {
  if (!vars || !hues?.length) return vars
  const [a] = hues
  const r = rng((seed >>> 0) ^ 0x4a11)
  const near = Object.entries(PALETTES).map(([k, p]) => ({ k, d: hueDist(hueOf(p.dark), a) })).sort((x, y) => x.d - y.d)
  const close = near.filter((x) => x.d <= near[0].d + 12).slice(0, 3)
  const first = close[Math.floor(r() * close.length)] ?? near[0]
  const stages = [stageForHue(a), 'black']
  for (const p of [first, ...near.filter((x) => x.k !== first.k)].slice(0, 4)) {
    for (const stage of stages) {
      const c = colours(p.k, stage)
      if (!c) continue
      const second = near.find((x) => x.k !== p.k && colours(x.k, stage) && contrast(PALETTES[x.k].dark, STAGES[stage].bg) >= 3)
      const accent2 = second ? PALETTES[second.k].dark : c.accent
      const key = String(vars.mgTheme ?? '').split('/')
      if (key.length >= 2) { key[0] = p.k; key[1] = stage }
      return { ...vars, ...c, accent2, ...(vars.mgTheme ? { mgTheme: key.join('/') } : {}), harmony: `${Math.round(a)}°` }
    }
  }
  return vars
}

/** The scene variables of a theme (what palette.mjs gives the line scenes, plus fonts / stroke / glow). */
export function themeVars(t) {
  const c = colours(t.palette, t.stage)
  const f = FONT_PAIRS[t.font]
  return { ...c, mgDisplay: f.display, mgBody: f.body, mgStroke: STROKES[t.stroke], mgGlow: t.glow ? 1 : 0, mgTheme: themeKey(t) }
}

const FAMILY_ROLE = { Inter: 'body', 'NK Inter': 'body', Montserrat: 'display', 'NK Mont': 'display', 'Playfair Display': 'display', 'NK Serif': 'display', Oswald: 'display', 'League Gothic': 'display', 'Instrument Serif': 'display' }

/**
 * A scene's HTML in the theme: its font families swapped by role (labels -> body, titles / numbers -> display, mono kept)
 * and a script that runs after the scene built its SVG: every stroke width times the theme's weight, glow filters off
 * for flat themes. The design itself is untouched.
 */
export function themeScene(src, inst, vars) {
  if (!vars?.mgTheme) return src
  // never inside @font-face: those declare the files under their own names
  const swap = (part) => part.replace(/(["'])(NK Inter|NK Mont|NK Serif|Inter|Montserrat|Playfair Display|Oswald|League Gothic|Instrument Serif)\1/g, (m, q, fam) => `${q}${FAMILY_ROLE[fam] === 'body' ? vars.mgBody : vars.mgDisplay}${q}`)
  const s = src.split(/(@font-face\s*\{[^}]*\})/).map((part) => (part.startsWith('@font-face') ? part : swap(part))).join('')
  const post = `<script>(function(){var root=document.getElementById(${JSON.stringify(inst)});if(!root)return;var k=${Number(vars.mgStroke) || 1},glow=${vars.mgGlow ? 1 : 0};function apply(){root.querySelectorAll('[stroke-width]').forEach(function(e){if(e.__mg)return;e.__mg=1;var w=parseFloat(e.getAttribute('stroke-width'));if(w>0)e.setAttribute('stroke-width',String(w*k))});if(!glow)root.querySelectorAll('[filter]').forEach(function(e){if(/glow/i.test(e.getAttribute('filter')))e.removeAttribute('filter')})}apply();setTimeout(apply,0)})();</script>`
  const i = s.lastIndexOf('</template>')
  return i >= 0 ? s.slice(0, i) + post + s.slice(i) : s + post
}
