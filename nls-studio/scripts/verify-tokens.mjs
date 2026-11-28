/* Verifies every oklch() token in tokens.css and themes/*.css against the hex in
   its trailing comment, checks the sRGB gamut, and checks every contrast contract
   against both WCAG 2.x and APCA. It also checks that the deliberately banned
   pairs still fail, so a ban cannot go quietly stale.

   Run: node scripts/verify-tokens.mjs
   Exits non-zero on any mismatch. No dependencies.

   Two things this file gets right that are easy to get wrong:

   1. Contracts name TOKENS, not hex literals. An earlier version listed literals
      that were never joined to the parsed values, so it compared 29 constants to
      29 other constants. Editing a token's value and its hex comment together —
      exactly what a careful author does — passed the gate while shipping broken
      contrast. Now the colour is looked up, and an unknown name is an error.

   2. Each theme is scoped. All four themes define --color-ground with different
      values, so a single flat namespace would silently resolve to whichever file
      was read last. Core tokens are parsed once, then each theme is merged onto
      a fresh copy and judged against its own contracts.
*/

import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', 'src')

/* ---------- colour maths ---------- */
const s2l = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4))
const l2s = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055)
const h2r = (h) => [0, 2, 4].map((i) => parseInt(h.replace('#', '').slice(i, i + 2), 16) / 255)
const r2h = (a) =>
  '#' + a.map((c) => Math.round(Math.min(1, Math.max(0, c)) * 255).toString(16).padStart(2, '0')).join('')

function l2o([r, g, b]) {
  const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b
  const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b
  const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b
  const [L, M, S] = [Math.cbrt(l), Math.cbrt(m), Math.cbrt(s)]
  return [
    0.2104542553 * L + 0.793617785 * M - 0.0040720468 * S,
    1.9779984951 * L - 2.428592205 * M + 0.4505937099 * S,
    0.0259040371 * L + 0.7827717662 * M - 0.808675766 * S,
  ]
}
function o2l([L, a, b]) {
  const x = L + 0.3963377774 * a + 0.2158037573 * b
  const y = L - 0.1055613458 * a - 0.0638541728 * b
  const z = L - 0.0894841775 * a - 1.291485548 * b
  const [l, m, s] = [x ** 3, y ** 3, z ** 3]
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
}
const hexToOklch = (h) => {
  const [L, a, b] = l2o(h2r(h).map(s2l))
  const C = Math.hypot(a, b)
  let H = (Math.atan2(b, a) * 180) / Math.PI
  if (H < 0) H += 360
  return [L, C, C < 1e-6 ? 0 : H]
}
const oklchToLin = ([L, C, H]) =>
  o2l([L, C * Math.cos((H * Math.PI) / 180), C * Math.sin((H * Math.PI) / 180)])
const oklchToHex = (lch) => r2h(oklchToLin(lch).map(l2s))
const inSrgb = (lch, e = 1e-4) => oklchToLin(lch).every((c) => c >= -e && c <= 1 + e)

const relLum = (h) => {
  const [r, g, b] = h2r(h).map(s2l)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const wcag = (f, b) => {
  const x = relLum(f), y = relLum(b)
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}
const A = {
  t: 2.4, R: 0.2126729, G: 0.7151522, B: 0.072175,
  nB: 0.56, nT: 0.57, rT: 0.62, rB: 0.65,
  bt: 0.022, bc: 1.414, sc: 1.14, lo: 0.027, dm: 0.0005, cl: 0.1,
}
const aY = (h) => {
  const [r, g, b] = h2r(h)
  let y = A.R * r ** A.t + A.G * g ** A.t + A.B * b ** A.t
  if (y < A.bt) y += (A.bt - y) ** A.bc
  return y
}
const apca = (t, b) => {
  const Yt = aY(t), Yb = aY(b)
  if (Math.abs(Yb - Yt) < A.dm) return 0
  let o
  if (Yb > Yt) { o = (Yb ** A.nB - Yt ** A.nT) * A.sc; o = o < A.cl ? 0 : o - A.lo }
  else { o = (Yb ** A.rB - Yt ** A.rT) * A.sc; o = o > -A.cl ? 0 : o + A.lo }
  return Math.abs(o * 100)
}
/* Composite an alpha over a background — for text-white/70 on a dark band. */
const over = (fg, bg, a) =>
  '#' + [0, 2, 4].map((i) => {
    const f = parseInt(fg.slice(i + 1, i + 3), 16)
    const b = parseInt(bg.slice(i + 1, i + 3), 16)
    return Math.round(f * a + b * (1 - a)).toString(16).padStart(2, '0')
  }).join('')

/* ---------- parse one file into name -> hex, collecting problems ---------- */
const OKLCH_RE = /--([\w-]+):\s*oklch\(([^)]+)\)\s*;?\s*(?:\/\*\s*(#[0-9A-Fa-f]{6}))?/g
const problems = []

function parse(rel) {
  const src = readFileSync(join(ROOT, rel), 'utf8')
  const map = new Map()
  for (const m of src.matchAll(OKLCH_RE)) {
    const [, name, inner, hex] = m
    const parts = inner.trim().split(/[\s/]+/).slice(0, 3).map(Number)
    if (parts.some(Number.isNaN)) { problems.push(`${rel}: --${name} has an unparseable value "${inner}"`); continue }
    if (!inSrgb(parts)) problems.push(`${rel}: --${name} ${inner} is OUTSIDE sRGB`)
    const actual = oklchToHex(parts).toUpperCase()
    if (hex) {
      const want = hex.toUpperCase()
      /* A 3-decimal triple cannot always land on an exact 8-bit hex, and for some
         hues the exact triple falls outside sRGB. One step per channel is
         invisible; more is a transcription error. */
      const d = Math.max(...[0, 2, 4].map((i) =>
        Math.abs(parseInt(actual.slice(i + 1, i + 3), 16) - parseInt(want.slice(i + 1, i + 3), 16))))
      if (d > 1) {
        const [L, C, H] = hexToOklch(want)
        problems.push(
          `${rel}: --${name} says ${want} but renders ${actual} (delta ${d})` +
          `  -> correct value is oklch(${L.toFixed(3)} ${C.toFixed(3)} ${H.toFixed(1)})`
        )
      }
    } else if (name.startsWith('color-')) {
      problems.push(`${rel}: --${name} has no hex comment — cannot verify`)
    }
    map.set(name, actual)
  }
  return map
}

const core = parse('tokens.css')
const themeFiles = readdirSync(join(ROOT, 'themes')).filter((f) => f.endsWith('.css')).sort()

/* ---------- contracts, keyed by token name ----------
   Foreground/background are token names. ['token', alpha] composites that token
   over the background at the given opacity. A bare '#RRGGBB' is allowed only for
   a ground no token defines (a sampled photograph, for instance). */
const MIN = { body: [4.5, 60], large: [3, 45], ui: [3, 30] }

const CORE_CONTRACTS = [
  ['ink-900 body on white', 'color-ink-900', 'color-bg-000', 'body'],
  ['ink-700 body on white', 'color-ink-700', 'color-bg-000', 'body'],
  ['ink-500 body on white', 'color-ink-500', 'color-bg-000', 'body'],
  ['ink-400 body on white (lightest legal)', 'color-ink-400', 'color-bg-000', 'body'],
]
const CORE_MUST_FAIL = [
  ['ink-300 is non-text', 'color-ink-300', 'color-bg-000', 'body'],
]

/* Hairlines and dividers deliberately have NO contract. WCAG 1.4.11 covers user
   interface components and graphics required to understand content; a decorative
   rule is neither. A 3:1 floor on line-200 would force every divider near-black,
   which is the opposite of the restraint it exists for. Focus rings DO need it. */

const THEME_CONTRACTS = {
  'a-mono-tech': {
    contracts: [
      ['ink-900 on cool ground', 'color-ink-900', 'color-ground', 'body'],
      ['ink-500 on cool ground', 'color-ink-500', 'color-ground', 'body'],
      ['white on accent fill', 'color-bg-000', 'color-accent', 'body'],
      ['accent as large text on light', 'color-accent', 'color-ground', 'large'],
      ['accent-on-dark as text', 'color-accent-on-dark', 'color-ground-dark', 'body'],
      ['ink-on-dark', 'color-ink-on-dark', 'color-ground-dark', 'body'],
      ['ink-on-dark-secondary', 'color-ink-on-dark-secondary', 'color-ground-dark', 'body'],
      ['ink-on-dark-muted (lightest legal on dark)', 'color-ink-on-dark-muted', 'color-ground-dark', 'body'],
      ['focus ring ink-900 on ground (non-text)', 'color-ink-900', 'color-ground', 'ui'],
    ],
    mustFail: [
      ['accent as text on the dark ground is banned', 'color-accent', 'color-ground-dark', 'body'],
      ['ink-300 on the dark ground is banned', 'color-ink-300', 'color-ground-dark', 'body'],
    ],
  },
  'b-warm-serif': {
    contracts: [
      ['ink-700 on cream', 'color-ink-700', 'color-ground', 'body'],
      ['ink-500 on cream', 'color-ink-500', 'color-ground', 'body'],
      ['periwinkle body on cream', 'color-accent-periwinkle', 'color-ground', 'body'],
      ['white on coral fill', 'color-bg-000', 'color-accent-coral-fill', 'body'],
      ['ink-700 on ground-alt', 'color-ink-700', 'color-ground-alt', 'body'],
    ],
    mustFail: [
      ['coral is non-text — as large display on cream', 'color-accent-coral', 'color-ground', 'large'],
      ['coral as a filled button with white is banned', 'color-bg-000', 'color-accent-coral', 'body'],
      ['coral as a filled button with ink is banned', 'color-ink-700', 'color-accent-coral', 'body'],
      ['ink-400 on cream is too light', 'color-ink-400', 'color-ground', 'body'],
    ],
  },
  'c-color-field': {
    contracts: [
      ['ink on field tan (worst case)', 'color-ink-forest', 'color-field-tan', 'body'],
      ['ink on field sky', 'color-ink-forest', 'color-field-sky', 'body'],
      ['ink on field lime', 'color-ink-forest', 'color-field-lime', 'body'],
      ['ink on field lilac', 'color-ink-forest', 'color-field-lilac', 'body'],
      ['ink on white', 'color-ink-forest', 'color-ground', 'body'],
      ['white on green fill', 'color-ground', 'color-green-fill', 'body'],
    ],
    mustFail: [
      ['decorative green with white is banned', 'color-ground', 'color-green', 'body'],
      ['decorative green with ink is banned', 'color-ink-forest', 'color-green', 'body'],
    ],
  },
  'f-dark-kinetic': {
    contracts: [
      ['ink-000 headings on ground', 'color-ink-000', 'color-ground', 'body'],
      ['ink-100 body on ground', 'color-ink-100', 'color-ground', 'body'],
      ['ink-300 secondary (lightest legal)', 'color-ink-300', 'color-ground', 'body'],
      ['ink-100 on ground-alt', 'color-ink-100', 'color-ground-alt', 'body'],
      ['ink-100 on card', 'color-ink-100', 'color-ground-card', 'body'],
      ['ink-000 on the deep black band', 'color-ink-000', 'color-ground-deep', 'body'],
      /* Dieses Blau traegt Fliesstext auf dem Grund -- 7,06:1. */
      ["accent as body text on ground", "color-accent", "color-ground", "body"],
      /* Und als Fuellung traegt es die dunkle Tinte, nicht Weiss. */
      ['dark ink on accent fill', 'color-ground', 'color-accent', 'body'],
      ['focus ring accent on ground (non-text)', 'color-accent', 'color-ground', 'ui'],
    ],
    mustFail: [
      /* Der eine Fehler der Vorlage, hier als Verbot festgeschrieben, damit er
         nicht zurueckkommt: weisse Schrift auf dem blauen Knopf misst 2,71:1. */
      ['white on the accent fill is banned', 'color-ink-000', 'color-accent', 'body'],
      ['the pale accent wash is non-text', 'color-accent-wash', 'color-ground', 'body'],
      ['accent-dim as small text on ground is too weak', 'color-accent-dim', 'color-ground', 'body'],
      /* Das Blau der Vorlage bleibt Grafik. Als Text faellt es mit Lc 49,3
         durch, obwohl WCAG mit 7,06:1 gruen meldet -- genau der Fall, fuer den
         der Kanon beide Metriken verlangt. */
      ['the source blue is graphics-only, not text', 'color-accent-glow', 'color-ground', 'body'],
      ['the source blue as a labelled fill is banned', 'color-ground', 'color-accent-glow', 'body'],
    ],
  },
  'e-warm-editorial': {
    contracts: [
      ['ink-900 on white', 'color-ink-900', 'color-ground', 'body'],
      ['ink-700 body on white', 'color-ink-700', 'color-ground', 'body'],
      ['ink-500 on white', 'color-ink-500', 'color-ground', 'body'],
      /* Der Grund, warum ink-500 von #787774 auf #6F6E6D abgesenkt wurde:
         auf dem Cremeband ist der Abstand kleiner als auf Weiss, und genau
         dort steht die Bildunterschrift. */
      ['ink-500 on cream (worst case)', 'color-ink-500', 'color-ground-alt', 'body'],
      ['ink-700 on cream', 'color-ink-700', 'color-ground-alt', 'body'],
      ['ink-700 on card tint', 'color-ink-700', 'color-ground-tint', 'body'],
      /* Anders als die Koralle in Theme B traegt dieses Gold Text -- in beide
         Richtungen. Deshalb braucht es keine zweite Fuellvariante. */
      ['gold as body text on white', 'color-accent', 'color-ground', 'body'],
      ['gold as body text on cream', 'color-accent', 'color-ground-alt', 'body'],
      ['white on gold fill', 'color-ground', 'color-accent', 'body'],
      ['gold-strong on pale gold panel', 'color-accent-strong', 'color-accent-soft', 'body'],
      ['ink-on-dark', 'color-ink-on-dark', 'color-ground-dark', 'body'],
      ['ink-on-dark-muted (lightest legal on dark)', 'color-ink-on-dark-muted', 'color-ground-dark', 'body'],
      ['focus ring ink-900 on ground (non-text)', 'color-ink-900', 'color-ground', 'ui'],
    ],
    mustFail: [
      /* Die blasse Goldflaeche ist Hintergrund, nie Schrift. */
      ['pale gold as text on white is banned', 'color-accent-soft', 'color-ground', 'large'],
      /* Der Kanon haelt fest, dass #787774 als Text durchfaellt. ink-300 aus
         den Kerntokens liegt in derselben Gegend und darf hier ebenso wenig
         als Text auftauchen. */
      ['ink-300 is non-text here too', 'color-ink-300', 'color-ground', 'body'],
      ['ink-500 on the dark ground is banned', 'color-ink-500', 'color-ground-dark', 'body'],
    ],
  },
  'd-neon-bento': {
    contracts: [
      ['ink on white', 'color-ink', 'color-ground', 'body'],
      ['ink on neon lime', 'color-ink', 'color-neon-lime', 'body'],
      ['ink on neon yellow', 'color-ink', 'color-neon-yellow', 'body'],
      ['ink on card lilac', 'color-ink', 'color-card-lilac', 'body'],
      ['ink on card sage', 'color-ink', 'color-card-sage', 'body'],
      ['ink on card mist', 'color-ink', 'color-card-mist', 'body'],
    ],
    mustFail: [
      ['white on neon yellow is banned', 'color-ground', 'color-neon-yellow', 'body'],
      ['white on neon lime is banned', 'color-ground', 'color-neon-lime', 'body'],
    ],
  },
  'h-instrument': {
    contracts: [
      ['ink-100 on the graphite ground', 'color-ink-100', 'color-ground', 'body'],
      ['ink-100 on a panel', 'color-ink-100', 'color-ground-panel', 'body'],
      /* ink-300 ersetzt #79828E aus der Vorlage, das mit Lc 33.9 durchfiel.
         Der Vertrag prueft den schlechteren der beiden Gruende. */
      ['ink-300 on the ground (lightest legal)', 'color-ink-300', 'color-ground', 'body'],
      ['ink-300 on a panel (worst case)', 'color-ink-300', 'color-ground-panel', 'body'],
      /* Bernstein ist der einzige Wert, der alles kann: Schrift auf beiden
         Gruenden, Fuellung mit dunkler Tinte, Fokusring. */
      ['active as text on the ground', 'color-state-active', 'color-ground', 'body'],
      ['active as text on a panel', 'color-state-active', 'color-ground-panel', 'body'],
      ['ground ink on the active fill', 'color-ground', 'color-state-active', 'body'],
      ['focus ring active on the ground (non-text)', 'color-state-active', 'color-ground', 'ui'],
      /* Gruen und Rot tragen Schrift nur in ihrer helleren Variante. */
      ['verified-text on a panel', 'color-state-verified-text', 'color-ground-panel', 'body'],
      ['fault-text on a panel', 'color-state-fault-text', 'color-ground-panel', 'body'],
      /* Wie viele Dateien ein Bundle hat, ist Information -- die Segmentkante
         muss die Grafikschwelle halten, auch wenn nichts gefuellt ist. */
      ['segment edge on a panel (non-text)', 'color-line-300', 'color-ground-panel', 'ui'],
    ],
    mustFail: [
      /* Die drei Werte der Vorlage, die als Schrift durchfallen. Als Bann
         festgeschrieben, damit niemand sie spaeter still wieder als Text
         einsetzt. */
      ['the verified fill is not text', 'color-state-verified', 'color-ground-panel', 'body'],
      ['the fault fill is not text', 'color-state-fault', 'color-ground-panel', 'body'],
      /* Weiss auf Bernstein misst 1.92:1 -- dieselbe Regel, die Theme D fuer
         sein Neon aufstellt: Neons und Bernstein tragen Tinte, nie Weiss. */
      ['white on the active fill is banned', 'color-bg-000', 'color-state-active', 'body'],
      /* Rille und Haarlinie sind Flaechen. */
      ['the pending track is never text', 'color-state-pending', 'color-ground-panel', 'body'],
      ['the hairline is not text', 'color-line-200', 'color-ground-panel', 'large'],
      /* Der Rollenname ist der Vertrag: dieses ink-300 ist fuer dunklen Grund
         gemacht und misst auf Weiss 1.99:1. Genau der Fehler -- ein Wert, der
         auf einem Grund traegt und auf dem anderen nicht -- hat in Theme F
         fuenf Panels schwarz auf schwarz gesetzt. */
      ['this ink-300 is for dark ground only', 'color-ink-300', 'color-bg-000', 'body'],
    ],
  },
  'g-glass-precision': {
    contracts: [
      ['ink-900 on paper', 'color-ink-900', 'color-ground', 'body'],
      ['ink-700 body on paper', 'color-ink-700', 'color-ground', 'body'],
      ['ink-500 on paper', 'color-ink-500', 'color-ground', 'body'],
      /* ink-400 ist die Untergrenze. #6E7478 haette hier gestanden und misst
         4.15:1 -- deshalb #666C70. Der Vertrag haelt die Grenze fest. */
      ['ink-400 is the lightest legal body text', 'color-ink-400', 'color-ground', 'body'],
      ['ink-700 on the recessed surface', 'color-ink-700', 'color-ground-alt', 'body'],
      ['ink-500 on the recessed surface', 'color-ink-500', 'color-ground-alt', 'body'],
      /* Die Kantenfarbe steht auch auf der zurueckgesetzten Flaeche -- dort
         sitzen im Rechner die Antwortlinien und die Auswahlhinweise. */
      ['kante on the recessed surface', 'color-kante', 'color-ground-alt', 'body'],
      ['ink-700 on the photo mount', 'color-ink-700', 'color-ground-deep', 'body'],
      /* Die Glaskante traegt Text auf Papier, in beide Richtungen. */
      ['kante as body text on paper', 'color-kante', 'color-ground', 'body'],
      ['paper on a kante fill', 'color-ground', 'color-kante', 'body'],
      ['kante-tief on the pale kante wash', 'color-kante-tief', 'color-kante-hauch', 'body'],
      /* Dunkles Panel. */
      ['paper on the dark panel', 'color-on-invert', 'color-ground-invert', 'body'],
      ['dim secondary on the dark panel', 'color-on-invert-dim', 'color-ground-invert', 'body'],
      ['kante-lit on the dark panel', 'color-kante-lit', 'color-ground-invert', 'body'],
      ['focus ring ink-900 on paper (non-text)', 'color-ink-900', 'color-ground', 'ui'],
    ],
    mustFail: [
      /* Der Rollenname ist der Vertrag: kante-lit ist fuer das dunkle Panel
         gemacht und misst auf Papier 1.70:1. Genau dieser Fehler -- ein
         Akzent, der auf einem Grund traegt und auf dem anderen nicht -- hat
         in Theme F fuenf Panels schwarz auf schwarz gesetzt. */
      ['kante-lit as text on paper is banned', 'color-kante-lit', 'color-ground', 'body'],
      ['kante-lit as large text on paper is banned too', 'color-kante-lit', 'color-ground', 'large'],
      /* Der Kantenhauch ist Flaeche. */
      ['the kante wash is never text', 'color-kante-hauch', 'color-ground', 'large'],
      /* Umgekehrt: die dunkle Kante auf dem dunklen Panel. */
      ['kante on the dark panel is banned', 'color-kante', 'color-ground-invert', 'body'],
      /* Kerntoken, das hier ebenso wenig als Text auftauchen darf. */
      ['ink-300 from core is non-text here', 'color-ink-300', 'color-ground', 'body'],
      /* Die Haarlinie ist eine Linie. */
      ['the hairline is not text', 'color-line-200', 'color-ground', 'large'],
      /* Gemessen im Browser, nicht vermutet: ink-400 traegt auf Papier (4.67:1),
         auf der zurueckgesetzten Flaeche nur noch 4.23:1. Der Vertrag prueft
         beide Gruende, damit die Grenze nicht wieder aufweicht. */
      ['ink-400 on the recessed surface is banned', 'color-ink-400', 'color-ground-alt', 'body'],
    ],
  },
  'i-hud': {
    contracts: [
      ['ink-000 on the ground', 'color-ink-000', 'color-ground', 'body'],
      ['ink-100 body on a panel', 'color-ink-100', 'color-ground-panel', 'body'],
      ['ink-100 on a raised row', 'color-ink-100', 'color-ground-raised', 'body'],
      /* ink-300 ersetzt #A4ACD6 aus den Referenzen (Lc 57.0 auf raised).
         Geprueft wird der hellste Grund, auf dem Kleinschrift steht. */
      ['ink-300 on the ground', 'color-ink-300', 'color-ground', 'body'],
      ['ink-300 on a raised row (worst case)', 'color-ink-300', 'color-ground-raised', 'body'],
      /* Die -text-Varianten tragen Schrift auf jedem Grund. */
      ['accent-text on a raised row', 'color-accent-text', 'color-ground-raised', 'body'],
      ['signal-text on a raised row', 'color-signal-text', 'color-ground-raised', 'body'],
      ['alert-text on a raised row', 'color-alert-text', 'color-ground-raised', 'body'],
      /* Bernstein und Gruen brauchen keine Korrektur. */
      ['warn as text on a raised row', 'color-warn', 'color-ground-raised', 'body'],
      ['ok as text on a raised row', 'color-ok', 'color-ground-raised', 'body'],
      ['dark ink on the warn fill', 'color-ground', 'color-warn', 'body'],
      /* Der Knopf: Weiss auf dem gefuellten Violett. */
      ['white on the accent fill', 'color-bg-000', 'color-accent-fill', 'body'],
      ['focus ring accent-text on the ground (non-text)', 'color-accent-text', 'color-ground', 'ui'],
      /* Radarringe, Achsen, Feldkanten sind lesbare Grafik. */
      ['line-300 on a raised row (non-text)', 'color-line-300', 'color-ground-raised', 'ui'],
      /* Die Leuchtfarben als Grafik auf dem Radar: ueber der Grafikschwelle. */
      ['alert dot on the radar (non-text)', 'color-alert', 'color-ground-sunk', 'ui'],
      ['accent glow line on the radar (non-text)', 'color-accent-glow', 'color-ground-sunk', 'ui'],
    ],
    mustFail: [
      /* Die drei Leuchtfarben der Referenzen als Schrift. */
      ['the violet glow is not text', 'color-accent-glow', 'color-ground-raised', 'body'],
      ['the deep-blue glow is not text', 'color-signal-glow', 'color-ground-raised', 'body'],
      ['the alert red is not text', 'color-alert', 'color-ground-raised', 'body'],
      /* Weiss auf dem Leuchtviolett misst 4.36:1 -- deshalb accent-fill. */
      ['white on the violet glow is banned', 'color-bg-000', 'color-accent-glow', 'body'],
      /* Bernstein traegt Tinte, nie Weiss. */
      ['white on the warn fill is banned', 'color-bg-000', 'color-warn', 'body'],
      /* Die Haarlinie ist eine Linie. */
      ['the hairline is not text', 'color-line-200', 'color-ground-panel', 'large'],
      /* Rollenname als Vertrag: dieses ink-300 ist fuer Marine gemacht. */
      ['this ink-300 is for dark ground only', 'color-ink-300', 'color-bg-000', 'body'],
    ],
  },
  'j-tactical': {
    contracts: [
      ['ink-000 on the ground', 'color-ink-000', 'color-ground', 'body'],
      ['ink-100 body on a panel', 'color-ink-100', 'color-ground-panel', 'body'],
      ['ink-100 on a raised row', 'color-ink-100', 'color-ground-raised', 'body'],
      /* ink-300 ersetzt #A3A3A3 (Lc 51.4 auf raised). Geprueft auf dem hellsten Grund. */
      ['ink-300 on the ground', 'color-ink-300', 'color-ground', 'body'],
      ['ink-300 on a raised row (worst case)', 'color-ink-300', 'color-ground-raised', 'body'],
      ['accent-text on a raised row', 'color-accent-text', 'color-ground-raised', 'body'],
      ['alert-text on a raised row', 'color-alert-text', 'color-ground-raised', 'body'],
      ['signal-text on a raised row', 'color-signal-text', 'color-ground-raised', 'body'],
      ['warn as text on a raised row', 'color-warn', 'color-ground-raised', 'body'],
      ['ok as text on a raised row', 'color-ok', 'color-ground-raised', 'body'],
      /* Der Knopf: Weiss auf Hazard-Rot. */
      ['white on the accent fill', 'color-bg-000', 'color-accent-fill', 'body'],
      ['dark ink on the warn fill', 'color-ground', 'color-warn', 'body'],
      ['focus ring accent-text on the ground (non-text)', 'color-accent-text', 'color-ground', 'ui'],
      ['line-300 on a raised row (non-text)', 'color-line-300', 'color-ground-raised', 'ui'],
      /* Die roten Punkte und der Strahl auf dem Radar sind lesbare Grafik. */
      ['hazard red on the radar (non-text)', 'color-accent-glow', 'color-ground-sunk', 'ui'],
      ['signal graphics on the radar (non-text)', 'color-signal-glow', 'color-ground-sunk', 'ui'],
    ],
    mustFail: [
      /* Das Hazard-Rot des Presets traegt keinen Buchstaben auf Schwarz. */
      ['hazard red is not text', 'color-accent-glow', 'color-ground-raised', 'body'],
      ['the alert red is not text', 'color-alert', 'color-ground-raised', 'body'],
      /* Dunkle Tinte auf Rot faellt auch durch (Lc 34): Rot traegt Weiss. */
      ['dark ink on the accent fill is banned', 'color-ground', 'color-accent-fill', 'body'],
      ['white on the warn fill is banned', 'color-bg-000', 'color-warn', 'body'],
      ['the hairline is not text', 'color-line-200', 'color-ground-panel', 'large'],
      ['this ink-300 is for dark ground only', 'color-ink-300', 'color-bg-000', 'body'],
    ],
  },
  'l-hologram': {
    contracts: [
      ['ink-000 on the ground', 'color-ink-000', 'color-ground', 'body'],
      ['ink-100 body on a panel', 'color-ink-100', 'color-ground-panel', 'body'],
      ['ink-100 on a raised card', 'color-ink-100', 'color-ground-raised', 'body'],
      ['ink-300 on the ground', 'color-ink-300', 'color-ground', 'body'],
      ['ink-300 on a raised card (worst case)', 'color-ink-300', 'color-ground-raised', 'body'],
      ['accent-text on a raised card', 'color-accent-text', 'color-ground-raised', 'body'],
      ['ok as text on a raised card', 'color-ok', 'color-ground-raised', 'body'],
      ['warn as text on a raised card', 'color-warn', 'color-ground-raised', 'body'],
      ['alert-text on a raised card', 'color-alert-text', 'color-ground-raised', 'body'],
      ['signal-text on a raised card', 'color-signal-text', 'color-ground-raised', 'body'],
      /* Der Knopf: fast Schwarz auf Orange. */
      ['fill-ink on the accent fill', 'color-fill-ink', 'color-accent-fill', 'body'],
      ['dark ink on the warn fill', 'color-ground', 'color-warn', 'body'],
      ['focus ring accent-text on the ground (non-text)', 'color-accent-text', 'color-ground', 'ui'],
      ['line-300 on a raised card (non-text)', 'color-line-300', 'color-ground-raised', 'ui'],
      ['ember glow on the core (non-text)', 'color-accent-glow', 'color-ground-sunk', 'ui'],
      ['alert marks on a raised card (non-text)', 'color-alert', 'color-ground-raised', 'ui'],
    ],
    mustFail: [
      /* Weiss auf Orange faellt durch: der Knopf traegt fast Schwarz. */
      ['white on the accent fill is banned', 'color-bg-000', 'color-accent-fill', 'body'],
      ['the alert red is not text', 'color-alert', 'color-ground-raised', 'body'],
      ['white on the warn fill is banned', 'color-bg-000', 'color-warn', 'body'],
      ['the hairline is not text', 'color-line-200', 'color-ground-panel', 'large'],
      ['this ink-300 is for dark ground only', 'color-ink-300', 'color-bg-000', 'body'],
    ],
  },
  'k-command': {
    contracts: [
      ['ink-000 on the ground', 'color-ink-000', 'color-ground', 'body'],
      ['ink-100 body on a panel', 'color-ink-100', 'color-ground-panel', 'body'],
      ['ink-100 on a raised card', 'color-ink-100', 'color-ground-raised', 'body'],
      ['ink-300 on the ground', 'color-ink-300', 'color-ground', 'body'],
      ['ink-300 on a raised card (worst case)', 'color-ink-300', 'color-ground-raised', 'body'],
      ['accent-text on a raised card', 'color-accent-text', 'color-ground-raised', 'body'],
      ['ok as text on a raised card', 'color-ok', 'color-ground-raised', 'body'],
      ['warn as text on a raised card', 'color-warn', 'color-ground-raised', 'body'],
      /* alert-text ersetzt das Rot der Referenz (#FF8E99 hielt nur Lc 57.1). */
      ['alert-text on a raised card', 'color-alert-text', 'color-ground-raised', 'body'],
      ['signal-text on a raised card', 'color-signal-text', 'color-ground-raised', 'body'],
      /* Der Knopf: Navy auf Cyan. */
      ['fill-ink on the accent fill', 'color-fill-ink', 'color-accent-fill', 'body'],
      ['dark ink on the warn fill', 'color-ground', 'color-warn', 'body'],
      ['focus ring accent-text on the ground (non-text)', 'color-accent-text', 'color-ground', 'ui'],
      ['line-300 on a raised card (non-text)', 'color-line-300', 'color-ground-raised', 'ui'],
      ['cyan glow on the core (non-text)', 'color-accent-glow', 'color-ground-sunk', 'ui'],
      ['alert marks on a raised card (non-text)', 'color-alert', 'color-ground-raised', 'ui'],
    ],
    mustFail: [
      /* Weiss auf dem Cyan-Knopf faellt durch: der Knopf traegt Navy. */
      ['white on the accent fill is banned', 'color-bg-000', 'color-accent-fill', 'body'],
      ['the alert red is not text', 'color-alert', 'color-ground-raised', 'body'],
      ['white on the warn fill is banned', 'color-bg-000', 'color-warn', 'body'],
      ['the hairline is not text', 'color-line-200', 'color-ground-panel', 'large'],
      ['this ink-300 is for dark ground only', 'color-ink-300', 'color-bg-000', 'body'],
    ],
  },
}

/* ---------- run ---------- */
const rows = []

function colour(map, spec, scope) {
  if (typeof spec === 'string' && spec.startsWith('#')) return spec.toUpperCase()
  const name = Array.isArray(spec) ? spec[0] : spec
  const hex = map.get(name)
  if (!hex) problems.push(`${scope}: contract names --${name}, but no such token is defined`)
  return hex ?? null
}

function judge(map, scope, list, expectPass) {
  for (const [label, fgSpec, bgSpec, size] of list) {
    const bg = colour(map, bgSpec, scope)
    let fg = colour(map, fgSpec, scope)
    if (Array.isArray(fgSpec) && fg && bg) fg = over(fg, bg, fgSpec[1])
    if (!fg || !bg) continue
    const [rm, lm] = MIN[size]
    const r = wcag(fg, bg), lc = apca(fg, bg)
    const passes = r >= rm && lc >= lm
    if (expectPass) {
      rows.push([`${scope}  ${label}`, size, fg, bg, r, lc, passes])
      if (!passes)
        problems.push(`contrast: ${scope} ${label} — ${r.toFixed(2)}:1 (need ${rm}), Lc ${lc.toFixed(1)} (need ${lm})`)
    } else if (passes) {
      problems.push(`must-fail pair now PASSES, the ban is stale: ${scope} ${label} — ${r.toFixed(2)}:1, Lc ${lc.toFixed(1)}`)
    }
  }
}

judge(core, 'core', CORE_CONTRACTS, true)
judge(core, 'core', CORE_MUST_FAIL, false)

let tokenCount = core.size
for (const file of themeFiles) {
  const name = file.replace(/\.css$/, '')
  const themeMap = new Map(core)
  for (const [k, v] of parse(join('themes', file))) themeMap.set(k, v)
  tokenCount += themeMap.size - core.size

  const spec = THEME_CONTRACTS[name]
  if (!spec) {
    problems.push(`themes/${file} exists but has no contracts — add them or the theme is untested`)
    continue
  }
  judge(themeMap, name, spec.contracts, true)
  judge(themeMap, name, spec.mustFail, false)
}

/* Every theme with contracts must exist on disk — but only in the canon.
   A scaffolded project copies exactly ONE theme, so demanding all four there is
   wrong, and it made `new-project.ps1` fail at the verify step for every
   project. The canon is identified by referenzen/, which no project has. */
const isCanon = existsSync(join(ROOT, 'referenzen'))
if (isCanon) {
  for (const name of Object.keys(THEME_CONTRACTS))
    if (!themeFiles.includes(`${name}.css`))
      problems.push(`contracts exist for theme ${name}, but themes/${name}.css is missing`)
} else if (themeFiles.length === 0) {
  problems.push('no theme file found — a project must import exactly one')
}

/* ---------- report ---------- */
console.log(`checked ${tokenCount} oklch tokens across ${1 + themeFiles.length} files\n`)
console.log('| contract | size | fg | bg | WCAG | APCA Lc | |')
console.log('| --- | --- | --- | --- | --- | --- | --- |')
for (const [label, size, fg, bg, r, lc, ok] of rows)
  console.log(`| ${label} | ${size} | \`${fg}\` | \`${bg}\` | ${r.toFixed(2)}:1 | ${lc.toFixed(1)} | ${ok ? 'pass' : 'FAIL'} |`)

if (problems.length) {
  console.log(`\n${problems.length} problem(s):\n`)
  problems.forEach((p) => console.log(`  - ${p}`))
  process.exit(1)
}
console.log('\nall tokens round-trip, all in sRGB, every contract holds, every ban still valid')
