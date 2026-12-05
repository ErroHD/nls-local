// The new line scenes (lib/scenes-new.mjs), each laid out in the browser engine the renderer uses, with the real fonts:
// its example in portrait and landscape, its shortest length, and a stress case with long German words. At the start
// (0.2 s), the middle and the end of every scene a still is taken and checked:
//   - something is on the frame (owner 2026-11-24: no empty card frames; content within 0.2 s) and no frame is a flash
//   - every text box is inside 10-90 % of the width (camera included) and inside the frame's height
//   - no text box covers another
//   - every text reads at least 4.5:1 against the stage and is at least 2 % of the short side tall
// plus the registry itself (format, kinds, documented variables) and that the written scene files are the built ones.
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { GSAP, launch, MOGRAPH, seek, textBoxes } from './nscene-page.mjs'
import { build, sceneNames } from './nscenes-build.mjs'
import { DIRECTED_ONLY, KINDS, NEW_SCENES, PICK_SCENES, SCENE_ICONS, SHEET_PALETTE, newScenesFor, pickFits, pickVars } from './scenes-new.mjs'

const COMMON = ['dur', 'bg', 'bg2', 'ink', 'dim', 'accent', 'accent2', 'cam', 'mir', 'label', 'word', 'seed']
// long German words and big numbers: the layout has to wrap or shrink, never leave the safe area
const STRESS = {
  nwaage: { left: ['Angestelltenverhältnis', 2450.5], right: ['Kundengewinnung im Vertrieb', 125000], suffix: '€', label: 'Durchschnittlich pro Monat', word: 'der gewaltige Unterschied' },
  nuhr: { from: 45, to: 120, unit: 'Minuten täglich', label: 'Zeitaufwand am Tag', word: 'wirklich nicht mehr' },
  nkalender: { days: 90, unit: 'Arbeitstage', label: 'In den letzten', word: 'neunzig Tagen', value: 1250000, suffix: '€', mark: 'cross' },
  nteil: { total: 100, part: 87.5, unit: '%', sub: 'Abschlussquote im Erstgespräch', label: 'Durchschnittliche', word: 'Abschlussquote' },
  ncheck: { items: [['Kein Startkapital notwendig', 0.5, 0], ['Keine Berufserfahrung im Vertrieb', 1, 0], ['Kundengewinnung über Empfehlungen', 1.5, 1], ['Internetverbindung und dein Handy', 2, 1]], title: 'Voraussetzungen für den Einstieg', label: 'Was du wirklich', word: 'dafür brauchst' },
  ntrichter: { items: [['Interessentenanfragen', 12500, 0.5], ['Beratungsgespräche', 1850, 1.1], ['Vertragsabschlüsse', 320, 1.7], ['Weiterempfehlungen', 45, 2.3]], suffix: '€', label: 'Kundengewinnung', word: 'Schritt für Schritt' },
  nmuenzen: { value: 1250000.5, suffix: '€', stacks: 6, sub: 'Jahresumsatz im Vertrieb', label: 'Durchschnittlicher', word: 'Jahresumsatz' },
  nchat: { messages: [['Hey, kannst du mir bitte erklären, wie das mit der Kundengewinnung funktioniert?', 0.6, 'in'], ['Klar. Kommentiere einfach „Vertriebsanleitung“ unter diesem Video.', 1.3, 'out'], ['Dankeschön, mache ich sofort!', 2, 'in']], name: 'Maximilian Mustermann', label: 'Kommentiere jetzt', word: 'Vertriebsanleitung' },
  nnotif: { items: [['Neue Provisionszahlung eingegangen', 12500.5, 0.5], ['Neue Provisionszahlung eingegangen', 8750.25, 1], ['Neue Provisionszahlung eingegangen', 21000, 1.5], ['Neue Provisionszahlung eingegangen', 9999.99, 2]], total: 52250.74, suffix: '€', label: 'Provisionszahlungen', word: 'an einem einzigen Tag' },
  ngleichung: { a: ['Internetverbindung', 'laptop'], b: ['Verkaufsfähigkeit', ''], c: ['Ortsunabhängigkeit', 'home'], op: 'x', label: 'Die einfache Rechnung', word: 'für deine Freiheit' },
  nlupe: { value: 1250000.75, suffix: '€', row: 'Provisionsauszahlung', title: 'Kontoauszug Geschäftskonto', label: 'Schau dir das', word: 'ganz genau an' },
  nprovision: { deal: 125000, share: 6250.5, percent: 5, suffix: '€', dealLabel: 'Ein einziger Vertragsabschluss', shareLabel: 'Deine Vermittlungsprovision', label: 'Pro Vertragsabschluss', word: 'dein persönlicher Anteil' },
  nroute: { from: 'Nordrhein-Westfalen', to: 'Vereinigte Arabische Emirate', label: 'Mit achtzehn Jahren', word: 'einfach ausgewandert' },
}

// where the spoken time sits in a scene's list items
const TIME_COL = { ncheck: ['items', 1], ntrichter: ['items', 2], nchat: ['messages', 1] }

let L
beforeAll(async () => { L = await launch() }, 60_000)
afterAll(async () => { await L?.close() })

const overlap = (a, b) => {
  const w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), h = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0)
  return w <= 0 || h <= 0 ? 0 : (w * h) / Math.min((a.x1 - a.x0) * (a.y1 - a.y0), (b.x1 - b.x0) * (b.y1 - b.y0))
}

/** Pixels of the still: how many are lit content (clearly brighter than the stage) and the mean brightness. */
async function pixels(page) {
  const { loadImage, createCanvas } = await import('@napi-rs/canvas')
  const img = await loadImage(await page.screenshot({ type: 'png' }))
  const cv = createCanvas(img.width, img.height), cx = cv.getContext('2d')
  cx.drawImage(img, 0, 0)
  const d = cx.getImageData(0, 0, img.width, img.height).data
  let lit = 0, sum = 0
  for (let i = 0; i < d.length; i += 4) { const y = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; sum += y; if (y > 120) lit++ }
  return { lit, mean: sum / (d.length / 4) }
}

// the whole list in the failure message (expect() cuts long strings)
const clean = (bad) => { if (bad.length) throw new Error(bad.join('  |  ')) }

/** One scene at one size: three stills, every rule. Returns what failed, as readable lines. */
async function check(sc, vars, { W, H, dur, px = true, hidden = false }) {
  const page = await L.open(sc.comp, { ...SHEET_PALETTE, ...vars, dur }, { W, H, dur, hidden })
  const bad = [...page.nkErrors.map((e) => `script: ${e}`)]
  const S = Math.min(W, H)
  try {
    const len = await seek(page, 0)
    if (Math.abs(len - dur) > 0.01) bad.push(`timeline is ${len.toFixed(2)} s, the scene ${dur} s`)
    if (px) { const p0 = await pixels(page); if (p0.mean > 70) bad.push(`flash at 0 s (mean ${p0.mean.toFixed(0)})`) }
    for (const [name, t] of [['start', 0.2], ['middle', dur / 2], ['end', dur - 0.3]]) {
      await seek(page, t)
      if (px) {
        const p = await pixels(page)
        // 500 lit px scaled with the smaller type (owner 2026-12-03, nkit.js 0.78)
        // 500 lit px, scaled with the smaller type (owner 2026-12-03, nkit.js 0.78)
        if (p.lit < 390) bad.push(`${name}: empty frame (${p.lit} lit px)`)
        if (p.mean > 70) bad.push(`${name}: flash (mean ${p.mean.toFixed(0)})`)
      }
      const boxes = await textBoxes(page)
      if (name !== 'start' && !boxes.length) bad.push(`${name}: no text`)
      for (const b of boxes) {
        if (b.x0 < W * 0.1 - 1 || b.x1 > W * 0.9 + 1) bad.push(`${name}: "${b.text}" outside 10-90 % (${Math.round(b.x0)}-${Math.round(b.x1)} of ${W})`)
        if (b.y0 < H * 0.02 || b.y1 > H * 0.98) bad.push(`${name}: "${b.text}" outside the height (${Math.round(b.y0)}-${Math.round(b.y1)} of ${H})`)
        if (b.opacity > 0.97 && b.contrast < 4.5) bad.push(`${name}: "${b.text}" contrast ${b.contrast.toFixed(2)}`)
        if (name === 'end' && b.size < S * 0.02) bad.push(`${name}: "${b.text}" only ${b.size.toFixed(0)} px`)
      }
      for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) if (!boxes[i].inside.includes(j) && overlap(boxes[i], boxes[j]) > 0.12) bad.push(`${name}: "${boxes[i].text}" on "${boxes[j].text}"`)
    }
  } finally {
    await page.close()
  }
  return bad
}

describe('registry of the new scenes', () => {
  it('has at least 12 scenes, each a file, a known kind, documented variables and a usable example', () => {
    expect(NEW_SCENES.length).toBeGreaterThanOrEqual(12)
    expect(new Set(NEW_SCENES.map((s) => s.comp)).size).toBe(NEW_SCENES.length)
    for (const s of NEW_SCENES) {
      expect(existsSync(path.join(MOGRAPH, 'compositions', `${s.comp}.html`)), s.comp).toBe(true)
      expect(KINDS, s.comp).toContain(s.kind)
      for (const k of s.also ?? []) expect(KINDS, s.comp).toContain(k)
      expect(s.idea.length, s.comp).toBeGreaterThan(20)
      expect(s.minDur, s.comp).toBeGreaterThanOrEqual(1.4)
      expect(s.maxDur, s.comp).toBeGreaterThan(s.minDur)
      expect(s.example.dur, s.comp).toBeGreaterThanOrEqual(s.minDur)
      expect(s.example.dur, s.comp).toBeLessThanOrEqual(s.maxDur)
      // every variable of the example (and of the stress case) is a documented one
      for (const k of [...Object.keys(s.example), ...Object.keys(STRESS[s.comp] ?? {})]) expect([...COMMON, ...Object.keys(s.vars)], `${s.comp}.${k}`).toContain(k)
      for (const d of Object.values(s.vars)) expect(typeof d).toBe('string')
      expect(STRESS[s.comp], `${s.comp} stress case`).toBeTruthy()
    }
    // one-beat scenes stay inside the short-graphic rule (1.4-2.4 s) at their example
    for (const s of NEW_SCENES.filter((x) => !['steps', 'list', 'call'].includes(x.kind))) expect(s.minDur, s.comp).toBeLessThanOrEqual(2.4)
    expect(newScenesFor('comparison').map((s) => s.comp)).toEqual(['nwaage', 'nprovision'])
    expect(newScenesFor('negation').map((s) => s.comp)).toEqual(['ncheck'])
    expect(SCENE_ICONS.length).toBeGreaterThan(10)
  })

  it('does not reuse the name of a scene that already exists, and no scene hard-codes its text', () => {
    for (const s of NEW_SCENES) {
      expect(s.comp.startsWith('n'), s.comp).toBe(true)
      const src = readFileSync(path.join(MOGRAPH, 'kit', 'scenes', `${s.comp}.html`), 'utf8')
      // the scene root is empty: every element and every text is made from the variables
      expect(src, s.comp).toMatch(new RegExp(`<div id="${s.comp}" data-nk="${s.comp}" data-composition-id="${s.comp}" data-width="1080" data-height="1920"></div>`))
      for (const k of Object.keys(s.vars)) expect(src, `${s.comp} reads ${k}`).toMatch(new RegExp(`(V\\.${k}\\b|["']${k}["'])`))
    }
  })

  it('the scene files in mograph/compositions are the built ones (kit inlined, nothing edited by hand)', () => {
    expect(sceneNames()).toEqual(NEW_SCENES.map((s) => s.comp).sort())
    for (const name of sceneNames()) expect(readFileSync(path.join(MOGRAPH, 'compositions', `${name}.html`), 'utf8').replace(/\r\n/g, '\n') === build(name), `${name}: run node worker/tools/build-nscenes.mjs`).toBe(true)
  })
})

// what the planner knows about a moment, per kind of the picker (as lib/scenepick.mjs passes it on)
const CONTENT = {
  number: [{ value: 50000, suffix: '€', label: 'Letzte 30 Tage', word: '', landAt: 1.6 }, { value: 60, suffix: 'Minuten', label: 'am Tag', word: 'mehr nicht', landAt: 1.1 }, { value: 80, suffix: '%', label: 'Abschlussquote', word: '', landAt: 1.2 }, { value: 20000, suffix: '€', label: 'Umsatz', word: 'pro Monat', landAt: 1.2 }],
  compare: [{ items: [['Normaler Job', 2000], ['High-Ticket', 20000]], suffix: '€', title: 'pro Monat' }],
  list: [{ items: [['Videos', 0.5], ['Gespräche', 1.1], ['Abschluss', 1.7]], title: 'So läuft es' }],
  negation: [{ items: [['Startkapital', 0.5], ['Produkt', 1.1], ['Aufgaben', 1.7]], title: '' }],
  steps: [{ items: [['Videos posten', 0.5], ['Gespräche führen', 1.2], ['Geld verdienen', 1.9]], title: 'So läuft es' }],
  call: [{ word: 'SKILL', title: 'Kommentiere', landAt: 1.2 }],
}

describe('adapter for the picker (PICK_SCENES)', () => {
  it('every entry has the picker shape, a known scene, and maps only onto documented variables', () => {
    const kinds = ['number', 'curve', 'compare', 'negation', 'list', 'steps', 'statement', 'call', 'brand']
    for (const e of PICK_SCENES) {
      const sc = NEW_SCENES.find((s) => s.comp === e.comp)
      expect(sc, e.comp).toBeTruthy()
      expect(kinds, e.comp).toContain(e.kind)
      expect(e.palette, e.comp).toBe(true)
      expect(typeof e.needs, e.comp).toBe('object')
      for (const k of Object.keys(e.vars)) expect([...COMMON, ...Object.keys(sc.vars)], `${e.comp}.${k}`).toContain(k)
      expect(DIRECTED_ONLY, e.comp).not.toContain(e.comp)
      // at least one content of its kind fits, and what comes out are documented variables
      const fit = CONTENT[e.kind].filter((c) => pickFits(e, c)).map((c) => pickVars(e, c)).filter(Boolean)
      expect(fit.length, `${e.comp} fits a ${e.kind}`).toBeGreaterThan(0)
      for (const v of fit) for (const k of Object.keys(v)) expect([...COMMON, ...Object.keys(sc.vars)], `${e.comp} -> ${k}`).toContain(k)
    }
    for (const c of DIRECTED_ONLY) expect(NEW_SCENES.some((s) => s.comp === c), c).toBe(true)
    // every scene is reachable: by a rule or by the director
    expect([...new Set([...PICK_SCENES.map((e) => e.comp), ...DIRECTED_ONLY])].sort()).toEqual(NEW_SCENES.map((s) => s.comp).sort())
  })

  it('a scene is only offered for content it can truthfully show', () => {
    const by = (comp, kind) => PICK_SCENES.find((e) => e.comp === comp && (!kind || e.kind === kind))
    // coins and the magnifier are money; a stopwatch is time; a share ring is a percentage up to 100
    expect(pickVars(by('nmuenzen'), { value: 60, suffix: 'Minuten' })).toBeNull()
    expect(pickVars(by('nmuenzen'), { value: 24, suffix: '€' })).toBeNull()
    expect(pickVars(by('nuhr'), { value: 50000, suffix: '€' })).toBeNull()
    expect(pickVars(by('nuhr'), { value: 60, suffix: 'Minuten', label: 'am Tag', landAt: 1.1 })).toEqual({ to: 60, unit: 'Minuten', label: 'am Tag', landAt: 1.1 })
    expect(pickVars(by('nteil'), { value: 250, suffix: '%' })).toBeNull()
    expect(pickVars(by('nkalender'), { value: 50000, suffix: '€', label: 'Umsatz' })).toBeNull()
    expect(pickVars(by('nkalender'), { value: 50000, suffix: '€', label: 'Letzte 30 Tage', landAt: 1.6 })).toEqual({ days: 30, unit: 'Tage', value: 50000, suffix: '€', label: 'Letzte', word: '30 Tage', valueAt: 1.6, landAt: 1.05 })
    expect(pickVars(by('nwaage'), { items: [['Normaler Job', 2000], ['High-Ticket', 20000]], suffix: '€', title: 'pro Monat' })).toEqual({ left: ['Normaler Job', 2000], right: ['High-Ticket', 20000], suffix: '€', label: 'pro Monat' })
    expect(pickVars(by('ncheck', 'negation'), CONTENT.negation[0]).items.map((x) => x[2])).toEqual([0, 0, 0])
    expect(pickVars(by('ncheck', 'list'), CONTENT.list[0]).items.map((x) => x[2])).toEqual([1, 1, 1])
    expect(pickVars(by('nwaage'), { items: [['Nur eins', 1]] })).toBeNull()
  })

  for (const e of PICK_SCENES) {
    it(`${e.comp} as ${e.kind} from the planner's content holds every still rule`, async () => {
      const sc = NEW_SCENES.find((s) => s.comp === e.comp)
      for (const c of CONTENT[e.kind].filter((x) => pickFits(e, x))) {
        const vars = pickVars(e, c)
        if (vars) clean(await check(sc, vars, { W: 1080, H: 1920, dur: sc.example.dur, px: false }))
      }
    }, 120_000)
  }
})

describe.skipIf(!GSAP)('new scenes as stills: something on the frame, text inside the safe area, no text on text, readable', () => {
  for (const sc of NEW_SCENES) {
    it(`${sc.comp} example, portrait 1080x1920`, async () => { clean(await check(sc, sc.example, { W: 1080, H: 1920, dur: sc.example.dur })) }, 90_000)
    it(`${sc.comp} example, landscape 1920x1080`, async () => { clean(await check(sc, sc.example, { W: 1920, H: 1080, dur: sc.example.dur })) }, 90_000)
    it(`${sc.comp} at its shortest (${sc.minDur} s) and longest (${sc.maxDur} s), without given times`, async () => {
      // the planner may leave the times out: the scene spaces its beats itself
      const col = TIME_COL[sc.comp]
      const bare = Object.fromEntries(Object.entries(sc.example).filter(([k]) => !/^(at[A-Z]\w*|landAt|valueAt|dur)$/.test(k)).map(([k, v]) => [k, col && col[0] === k ? v.map((x) => x.map((y, i) => (i === col[1] ? null : y))) : v]))
      clean(await check(sc, bare, { W: 1080, H: 1920, dur: sc.minDur, px: false }))
      clean(await check(sc, bare, { W: 1920, H: 1080, dur: sc.maxDur, px: false }))
    }, 120_000)
    it(`${sc.comp} mounted while its clip is hidden (HyperFrames mounts every later clip with display:none)`, async () => {
      // 2026-11-25: measured there, every width was 0 and all centred text stood right of its place
      clean(await check(sc, sc.example, { W: 1080, H: 1920, dur: sc.example.dur, px: false, hidden: true }))
    }, 90_000)
    it(`${sc.comp} with long German words, both sizes`, async () => {
      const dur = Math.min(sc.maxDur, Math.max(sc.example.dur, 3))
      clean(await check(sc, STRESS[sc.comp], { W: 1080, H: 1920, dur, px: false }))
      clean(await check(sc, STRESS[sc.comp], { W: 1920, H: 1080, dur, px: false }))
    }, 120_000)
  }
})
