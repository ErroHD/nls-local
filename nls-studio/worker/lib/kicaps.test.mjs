import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  ALL_KITS, backstopFor, bandStats, BOX_TEXT, buildKitAss, FONT_EM, KIT_EM, KIT_POP, CAP_FONTS, CAP_KITS, clipStats, contrastHex, cutColours, fontMeasurer, hueDist, hueOf, insideZone,
  makePhrases, MIN_CONTRAST, OUTLINE, PALETTE_IDS, PALETTES, pickCapLook, pickEmphasis, tintOf,
} from './kicaps.mjs'
import { CAP_MAX_W, fixKiWords, KI_MATERIAL, pickVariant, planCuts, remember } from './kistory.mjs'

const FONTS = path.join(KI_MATERIAL, 'fonts')
/** The three fonts in ki-story/material/fonts (the variant faces are written per render, see kivariants.test). */
const BASE_FONTS = ['poppins', 'barlow', 'anton']
const TEXT1 =
  'Er ist 18 Jahre alt. Und er gehört bereits zu den oberen 0 ,02 Prozent. Kein Erbe, kein Glück, kein Zufall. Der deutsche Jungunternehmer hat sich Marketing und Vertrieb selbst beigebracht, im eigenen Kinderzimmer. Heute bringt ihm sein Online-Business rund 80 .000 Euro im Monat. Kommentiert Skill.'
const TEXT5 = 'Gleiches Alter, gleiche Schule, gleiche Chancen. Der Unterschied? Er hat mit 16 angefangen, sich High-Ticket -Sales beizubringen. Heute verdient er 80 .000 Euro im Monat. Schreibt Start in die Kommentare.'
const PLAIN = 'und dann war es so weit und er hat es einfach gemacht, ohne zu fragen.'

function voice(text, gap = 0.35, start = 0.12) {
  const out = []
  let t = start
  for (const w of text.split(/\s+/)) {
    const d = 0.18 + Math.min(0.4, w.length * 0.025)
    out.push({ w, s: Math.round(t * 100) / 100, e: Math.round((t + d) * 100) / 100 })
    t += d + 0.06 + (/[.?!]$/.test(w) ? gap : 0)
  }
  return { words: fixKiWords(out), dur: Math.round((t + 0.4) * 100) / 100 }
}
const HUES = [null, 220, 20, 120, 300, 40, 180, 0]
const BANDS = [0.02, 0.9, 0.3, 1, 0.12, 0.6]
function video(text, look, layout = 'full') {
  const v = voice(text)
  const plan = planCuts({ words: v.words, dur: v.dur, technique: [], seed: 5 })
  const cols = []
  plan.forEach((s, i) => cols.push({ t0: s.t0, ...cutColours({ hue: HUES[i % HUES.length], band: { p10: 0, p50: BANDS[i % 6] * 0.8, p90: BANDS[i % 6] } }, look.palette, cols[i - 1] ?? null) }))
  const colours = (t) => [...cols].reverse().find((c) => c.t0 <= t + 0.08) ?? cols[0]
  return { v, plan, cols, ass: buildKitAss({ words: v.words, dur: v.dur, look, layout, colours, cutStarts: plan.map((s) => s.t0), fontsDir: FONTS }) }
}

describe('caption kits: registration', () => {
  it('four phrase kits plus the single-word special, each builds a caption file in every font', () => {
    expect(CAP_KITS).toEqual(['karaoke', 'pop', 'swap', 'boxword'])
    for (const kit of [...CAP_KITS, 'single']) {
      for (const font of BASE_FONTS) {
        const { ass } = video(TEXT1, { kit, palette: 'sunny', font })
        expect(ass.kit).toBe(kit)
        expect(ass.text).toContain('PlayResX: 1080')
        expect(ass.text).toMatch(new RegExp(`Style: S,${CAP_FONTS[font].name},`))
        expect(ass.text).toMatch(/^Style: B,/m)
        expect(ass.text).toMatch(/^Style: Y,/m)
        expect(ass.events.length).toBe(ass.phrases.reduce((n, p) => n + p.to - p.from + 1, 0))
        expect(ass.text).not.toMatch(/\{[^}]*\{/) // no broken override blocks
      }
    }
  })
  it('phrases: 2-6 words on a cut or a sentence end, one word in the single kit', () => {
    const { ass, v } = video(TEXT1, { kit: 'karaoke', palette: 'sunny', font: 'poppins' })
    for (const p of ass.phrases) expect(p.to - p.from + 1).toBeLessThanOrEqual(6)
    expect(ass.phrases.filter((p) => p.to > p.from).length / ass.phrases.length).toBeGreaterThan(0.6)
    expect(makePhrases(v.words, 'single').every((p) => p.to === p.from)).toBe(true)
  })
  it('boxes and colours are really in the file', () => {
    // no box behind any word (owner 2026-11-29): the karaoke key word is coloured instead
    expect(video(TEXT1, { kit: 'karaoke', palette: 'sunny', font: 'poppins' }).ass.text).not.toMatch(/\\p1/)
    expect(video(TEXT1, { kit: 'karaoke', palette: 'sunny', font: 'poppins' }).ass.text).toMatch(/\\1c&H[0-9A-F]{6}&/)
    expect(video(TEXT1, { kit: 'pop', palette: 'sunny', font: 'poppins' }).ass.text).toMatch(/\\fscx\d+\\fscy\d+\\t\(0,70,/)
  })
})

describe('caption kits: safe area', () => {
  const long = 'Er arbeitet im Online-Business-Bereich-Hochpreisverkauf seit 2024.'
  for (const kit of ALL_KITS) {
    for (const font of BASE_FONTS) {
      for (const layout of ['sq', 'full']) {
        it(`${kit} ${font} ${layout}: every word at its biggest inside x 180-900 and the safe zone`, () => {
          for (const text of [TEXT1, TEXT5, long]) {
            const { ass } = video(text, { kit, palette: 'lime', font }, layout)
            for (const e of ass.events) expect(insideZone(e), `${e.text} at ${Math.round(e.x)},${Math.round(e.y)} w ${Math.round(e.w)}`).toBe(true)
            for (const pl of ass.plates) {
              expect(pl.x0).toBeGreaterThanOrEqual(179)
              expect(pl.x1).toBeLessThanOrEqual(901)
              expect(pl.top).toBeGreaterThanOrEqual(220)
              expect(pl.bottom).toBeLessThanOrEqual(1545)
            }
          }
        })
      }
    }
  }
  it('the font measure matches what libass draws (ink width within 3 %)', () => {
    let ok = true
    try {
      execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' })
    } catch {
      ok = false
    }
    if (!ok) return
    const dir = mkdtempSync(path.join(os.tmpdir(), 'kicaps-'))
    try {
      const m = fontMeasurer(FONTS)
      const size = 100
      const head = `[Script Info]\nScriptType: v4.00+\nPlayResX: 1080\nPlayResY: 1920\nScaledBorderAndShadow: yes\n\n[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\n`
      for (const [key, f] of Object.entries(CAP_FONTS).filter(([k]) => BASE_FONTS.includes(k))) {
        const ass = `${head}Style: S,${f.name},${size},&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,${f.bold},0,0,0,100,100,0,0,1,0,0,5,0,0,0,1\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\nDialogue: 0,0:00:00.00,0:00:01.00,S,,0,0,0,,{\\an5\\pos(540,960)}Hamburg Wellen\n`
        writeFileSync(path.join(dir, 't.ass'), ass)
        for (const file of BASE_FONTS.map((k) => CAP_FONTS[k].file)) writeFileSync(path.join(dir, file), readFileSync(path.join(FONTS, file)))
        execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=black:s=1080x1920:r=1', '-vf', 'ass=t.ass:fontsdir=.', '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'gray', 'o.raw'], { cwd: dir })
        const g = readFileSync(path.join(dir, 'o.raw'))
        let x0 = 1080
        let x1 = 0
        for (let y = 760; y < 1160; y++) for (let x = 0; x < 1080; x++) if (g[y * 1080 + x] > 128) ((x0 = Math.min(x0, x)), (x1 = Math.max(x1, x)))
        const want = m.width(key, 'Hamburg Wellen', size) - CAP_FONTS[key].spacing * 14
        expect(Math.abs(x1 - x0 - want) / want, key).toBeLessThan(0.03)
      }
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})

describe('caption colours: contrast and the clip', () => {
  it('every palette colour reaches 4.5:1 against the black outline and the dark box text, as authored', () => {
    for (const [id, cols] of Object.entries(PALETTES)) {
      expect(cols, id).toHaveLength(3)
      for (const c of cols) {
        expect(contrastHex(c, OUTLINE), `${id} ${c}`).toBeGreaterThanOrEqual(MIN_CONTRAST)
        expect(contrastHex(c, BOX_TEXT), `${id} ${c}`).toBeGreaterThanOrEqual(MIN_CONTRAST)
      }
    }
  })
  it('for any clip colour: the highlights and the tint keep 4.5:1, the highlight stands >= 60° off the clip hue', () => {
    for (const p of PALETTE_IDS) {
      let prev = null
      for (const hue of [null, ...Array.from({ length: 24 }, (_, i) => i * 15)]) {
        for (const pr of [null, prev]) {
          const c = cutColours({ hue }, p, pr)
          for (const x of [c.hi, c.hi2, c.tint]) expect(contrastHex(x, OUTLINE), `${p} ${hue} ${x}`).toBeGreaterThanOrEqual(MIN_CONTRAST)
          for (const x of [c.hi, c.hi2]) expect(contrastHex(x, BOX_TEXT)).toBeGreaterThanOrEqual(MIN_CONTRAST)
          if (hue != null) expect(hueDist(hueOf(c.hi), hue), `${p} hue ${hue} -> ${c.hi}`).toBeGreaterThanOrEqual(60)
          expect(c.hi2).not.toBe(c.hi)
          prev = c
        }
      }
    }
  })
  it('the tint carries the clip hue; a grey clip gets grey', () => {
    expect(hueDist(hueOf(tintOf(220)), 220)).toBeLessThan(20)
    expect(hueOf(tintOf(null))).toBeNull()
  })
  it('the highlight changes along a video (not always the same colour)', () => {
    for (const p of PALETTE_IDS) {
      const { cols } = video(TEXT1, { kit: 'karaoke', palette: p, font: 'poppins' })
      expect(new Set(cols.map((c) => c.hi)).size, p).toBeGreaterThanOrEqual(2)
    }
    // the same clip colour twice in a row: the second cut takes another palette colour
    const a = cutColours({ hue: 220 }, 'sunny')
    const b = cutColours({ hue: 220 }, 'sunny', a)
    expect(b.hi).not.toBe(a.hi)
  })
  it('clipStats: a red frame is red, a grey one has no hue', () => {
    const frame = (r, g, b) => Buffer.from(Array.from({ length: 32 * 56 }, () => [r, g, b]).flat())
    const red = clipStats(frame(220, 30, 40))
    expect(hueDist(red.hue, 0)).toBeLessThan(15)
    expect(clipStats(frame(128, 128, 128)).hue).toBeNull()
    expect(clipStats(frame(250, 250, 250)).lum).toBeGreaterThan(0.9)
  })
})

describe('caption backstop: readable over the brightest clip', () => {
  it('white or the black outline reaches 4.5:1 over any light; never a plate (owner 2026-11-29); brighter = stronger outline', () => {
    for (let i = 0; i <= 100; i++) {
      for (const p50 of [i / 200, i / 100]) {
        const b = backstopFor({ p50, p90: i / 100 })
        expect(b.contrast, `p90 ${i / 100}`).toBeGreaterThanOrEqual(4.5)
        expect(b.plate).toBe(0)
      }
    }
    expect(backstopFor({ p50: 0.02, p90: 0.05 }).bord).toBe(1)
    expect(backstopFor({ p50: 0.2, p90: 0.9 }).bord).toBe(1.7)
    expect(backstopFor({ p50: 0.9, p90: 0.95 }).bord).toBeGreaterThan(2)
  })
  it('a bright cut gets the thicker outline in the file, nothing is drawn behind the text', () => {
    const { ass } = video(TEXT1, { kit: 'swap', palette: 'gold', font: 'anton' })
    expect(ass.plates).toHaveLength(0)
    expect(ass.text).not.toMatch(/\\p1/)
    expect(ass.events.filter((e) => e.back.bord > 1).length).toBeGreaterThan(0)
    expect(ass.events.filter((e) => e.back.bord === 1).length).toBeGreaterThan(0)
  })
  it('bandStats: white is bright, black is dark', () => {
    const f = (v) => Buffer.from(new Array(300).fill(v))
    expect(bandStats(f(255)).p90).toBeGreaterThan(0.99)
    expect(bandStats(f(0)).p90).toBe(0)
  })
  it('no caption fades in: no frame shows it half see-through', () => {
    for (const kit of ALL_KITS) expect(video(TEXT1, { kit, palette: 'sunny', font: 'poppins' }).ass.text.replace(/\fad\(200,200\)\}2024/g, '')).not.toMatch(/\fad\(/)
  })
})

describe('caption size: big enough on a phone', () => {
  it('ordinary sentences keep the full kit size (1.25x the first version), no shrinking', () => {
    for (const kit of ALL_KITS.filter((k) => k !== 'edel')) {
      for (const font of BASE_FONTS) {
        for (const text of [TEXT1, TEXT5]) {
          const { ass } = video(text, { kit, palette: 'sunny', font })
          const m = fontMeasurer(FONTS)
          const full = KIT_EM[kit] * FONT_EM[font]
          for (const e of ass.events) {
            if (e.em >= full * 0.985) continue
            // only a word that alone is wider than the zone at full size may shrink
            const alone = (m.width(font, e.text, m.assSize(font, full)) + (['karaoke', 'boxword', 'single'].includes(kit) ? 2 * 0.16 * m.assSize(font, full) : 0)) * KIT_POP[kit]
            expect(alone, `${kit} ${font} ${e.text} shrank to ${e.em.toFixed(1)} px em`).toBeGreaterThan(CAP_MAX_W)
          }
        }
      }
    }
    for (const [k, was] of Object.entries({ karaoke: 42, pop: 50, swap: 46, boxword: 46, single: 60 })) expect(KIT_EM[k] / was, k).toBeGreaterThanOrEqual(1.23)
  })
})

describe('caption emphasis: colour from the first second', () => {
  for (const [name, text] of [['TEXT1', TEXT1], ['TEXT5', TEXT5], ['no number, no noun', PLAIN]]) {
    it(`${name}: a highlighted word starts before 1.0 s, then about one per phrase`, () => {
      const v = voice(text)
      const ph = makePhrases(v.words, 'karaoke')
      const lv = pickEmphasis(v.words, ph)
      const first = lv.findIndex((l) => l > 0)
      expect(first).toBeGreaterThanOrEqual(0)
      expect(v.words[first].s).toBeLessThanOrEqual(1.0)
      const per = lv.filter(Boolean).length / ph.length
      expect(per).toBeGreaterThan(0.4)
      expect(per).toBeLessThanOrEqual(2)
    })
  }
  it('numbers and keywords get the second colour (level 2)', () => {
    const v = voice(TEXT1)
    const lv = pickEmphasis(v.words, makePhrases(v.words, 'karaoke'))
    const i = v.words.findIndex((w) => /^80\.000/.test(w.w))
    expect(lv[i]).toBe(2)
  })
  it('a late voice start: the first word still counts as the first second', () => {
    const v = voice(PLAIN, 0.35, 1.4)
    const lv = pickEmphasis(v.words, makePhrases(v.words, 'karaoke'))
    expect(v.words[lv.findIndex((l) => l > 0)].s).toBeLessThanOrEqual(v.words[0].s + 0.05)
  })
})

describe('caption looks: rotation between videos (KI_CAPS=kits)', () => {
  beforeAll(() => { process.env.KI_CAPS = 'kits' })
  afterAll(() => { delete process.env.KI_CAPS })
  for (const seed of [1, 99, 12345]) {
    it(`#${seed}: kit never one of the last two standard kits, palette never one of the last four, all come round`, () => {
      let h = {}
      let x = seed
      const rand = () => (x = (x * 1103515245 + 12345) % 2147483648) / 2147483648
      const looks = []
      for (let i = 0; i < 30; i++) {
        const v = pickVariant(h, rand)
        const look = pickCapLook(h, rand, v.special)
        const std = (h.kits ?? []).filter((k) => CAP_KITS.includes(k))
        if (!v.special) expect(std.slice(-2)).not.toContain(look.kit)
        else expect(look.kit).toBe('single')
        expect((h.palettes ?? []).slice(-4)).not.toContain(look.palette)
        looks.push(look)
        h = remember(h, { ...v, capKit: look.kit, palette: look.palette }, `a${i % 3}`, [])
      }
      expect(new Set(looks.map((l) => l.kit)).size).toBe(CAP_KITS.length + 1)
      expect(new Set(looks.map((l) => l.palette)).size).toBeGreaterThanOrEqual(8)
    })
  }
})

describe('planKi carries the caption look', () => {
  it('documentary captions by default (owner 2026-12-02): no kit, small Poppins', async () => {
    const { loadKiClips, kiPool, planKi, DOC_STYLES } = await import('./kistory.mjs')
    const KI = loadKiClips()
    const pool = kiPool(Object.entries(KI).filter(([id]) => !id.startsWith('_')).map(([id, v]) => ({ id, name: v.name, file: `${id}.mov`, dur: v.role === 'old' ? 2.5 : v.role === 'revenue' ? 6.2 : 8, w: 1080, h: 1920, fps: 30 })), { ki: KI })
    const v = voice(TEXT1)
    for (const seed of [1, 2, 3, 4, 5]) {
      const p = planKi({ words: v.words, dur: v.dur, pool, seed })
      expect(p.variant.capKit).toBeUndefined()
      expect(Object.keys(DOC_STYLES)).toContain(p.variant.capStyle) // small serious faces, varied (owner 2026-12-03)
    }
  })
  it('a kit and a palette in every plan, special -> single, KI_CAPS=classic switches it off', async () => {
    process.env.KI_CAPS = 'kits'
    const { loadKiClips, kiPool, planKi } = await import('./kistory.mjs')
    const KI = loadKiClips()
    const pool = kiPool(
      Object.entries(KI)
        .filter(([id]) => !id.startsWith('_'))
        .map(([id, v]) => ({ id, name: v.name, file: `${id}.mov`, dur: v.role === 'old' ? 2.5 : v.role === 'revenue' ? 6.2 : 8, w: 1080, h: 1920, fps: 30 })),
      { ki: KI },
    )
    const v = voice(TEXT1)
    const a = planKi({ words: v.words, dur: v.dur, pool, seed: 3 })
    expect(ALL_KITS).toContain(a.variant.capKit)
    expect(PALETTE_IDS).toContain(a.variant.palette)
    const b = planKi({ words: v.words, dur: v.dur, pool, seed: 3, force: { capStyle: 'special-anton' } })
    expect(b.variant.capKit).toBe('single')
    const c = planKi({ words: v.words, dur: v.dur, pool, seed: 3, force: { capKit: 'swap', palette: 'red' } })
    expect([c.variant.capKit, c.variant.palette]).toEqual(c.variant.special ? ['single', 'red'] : ['swap', 'red'])
    process.env.KI_CAPS = 'classic'
    try {
      expect(planKi({ words: v.words, dur: v.dur, pool, seed: 3 }).variant.capKit).toBeUndefined()
    } finally {
      delete process.env.KI_CAPS
    }
  })
})
