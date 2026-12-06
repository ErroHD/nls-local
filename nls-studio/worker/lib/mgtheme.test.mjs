import { describe, expect, it } from 'vitest'
import { allowedPairs, colours, CONSTRAINTS, contrast, FONT_PAIRS, PALETTES, parseTheme, pickTheme, STAGES, STROKES, themeKey, themeScene, themeVars } from './mgtheme.mjs'

describe('motion-graphic themes', () => {
  it('has at least 16 palettes, 6 stages, 6-8 font pairs, 3 strokes', () => {
    expect(Object.keys(PALETTES).length).toBeGreaterThanOrEqual(16)
    expect(Object.keys(STAGES)).toEqual(['black', 'warm', 'navy', 'green', 'paper', 'offwhite'])
    expect(Object.keys(FONT_PAIRS).length).toBeGreaterThanOrEqual(6)
    expect(Object.keys(FONT_PAIRS).length).toBeLessThanOrEqual(8)
    expect(Object.keys(STROKES)).toEqual(['hairline', 'medium', 'bold'])
  })

  it('every allowed palette x stage passes contrast: text 4.5:1, accent2 and dim 3:1', () => {
    const pairs = allowedPairs()
    expect(pairs.length).toBeGreaterThanOrEqual(60)
    for (const [p, s] of pairs) {
      const c = colours(p, s)
      expect(contrast(c.ink, c.bg), `${p}/${s} ink`).toBeGreaterThanOrEqual(4.5)
      expect(contrast(c.accent, c.bg), `${p}/${s} accent`).toBeGreaterThanOrEqual(4.5)
      expect(contrast(c.accent2, c.bg), `${p}/${s} accent2`).toBeGreaterThanOrEqual(3)
      expect(contrast(c.dim, c.bg), `${p}/${s} dim`).toBeGreaterThanOrEqual(3)
    }
    // every palette is usable on at least one dark and one light stage
    for (const p of Object.keys(PALETTES)) {
      expect(pairs.some(([q, s]) => q === p && !STAGES[s].light), p).toBe(true)
      expect(pairs.some(([q, s]) => q === p && STAGES[s].light), p).toBe(true)
    }
  })

  it('the constraints table excludes its pairs', () => {
    for (const [stage, list] of Object.entries(CONSTRAINTS)) for (const p of list) expect(colours(p, stage)).toBeNull()
  })

  it('rotation: never a palette of the last 5 videos, never the stage of the last 2, seeded', () => {
    const hist = []
    for (let seed = 1; seed <= 60; seed++) {
      const t = pickTheme(seed * 7919, hist)
      const last = hist.slice(-5).map(parseTheme)
      expect(last.some((x) => x.palette === t.palette)).toBe(false)
      expect(last.slice(-2).some((x) => x.stage === t.stage)).toBe(false)
      expect(colours(t.palette, t.stage)).not.toBeNull()
      expect(pickTheme(seed * 7919, hist)).toEqual(t)
      hist.push(themeKey(t))
    }
    expect(new Set(hist.map((k) => k.split('/')[0])).size).toBeGreaterThanOrEqual(12)
  })

  it('a scene keeps its design: fonts by role, stroke and glow by script', () => {
    const t = { palette: 'coral', stage: 'navy', font: 'playfair', stroke: 'bold', glow: false }
    const v = themeVars(t)
    expect(v).toMatchObject({ accent: '#FF8A70', bg: '#0C1426', mgDisplay: 'Playfair Display', mgBody: 'Inter', mgStroke: 1.45, mgGlow: 0 })
    const src = '<template><style>#x{font-family: "Inter", sans-serif} .n{font-family:"Montserrat"}</style><div id="x"></div><script>var f=\'Oswald\'</script></template>'
    const out = themeScene(src, 'x', v)
    expect(out).toContain('font-family: "Inter"')
    expect(out).toContain('font-family:"Playfair Display"')
    expect(out).toContain("var f='Playfair Display'")
    expect(out).toMatch(/var k=1.45,glow=0;.*<\/script><\/template>$/)
    expect(themeScene(src, 'x', { accent: '#fff' })).toBe(src)
  })
})

describe('harmonizeVars (colours follow the video, Erik 2026-12-06)', async () => {
  const { harmonizeVars, stageForHue } = await import('./mgtheme.mjs')
  const hue = (hex) => { const n = parseInt(hex.slice(1), 16); const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255); const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (!d) return 0; const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return h * 60 }
  const dist = (x, y) => Math.min(Math.abs(x - y), 360 - Math.abs(x - y))
  it('orange light on the wall -> orange accent on a warm or black stage', () => {
    const v = harmonizeVars({ accent: '#ffffff', mgTheme: 'gold/black/a/b' }, [25, 40], 7)
    expect(dist(hue(v.accent), 25)).toBeLessThan(25)
    expect(['warm', 'black']).toContain(v.mgTheme.split('/')[1])
  })
  it('every hue gives a readable accent near that hue', () => {
    for (let h = 0; h < 360; h += 15) for (const seed of [1, 2, 3]) {
      const v = harmonizeVars({ accent: '#ffffff', mgTheme: 'gold/black/a/b' }, [h], seed)
      expect(dist(hue(v.accent), h)).toBeLessThan(60)
      expect(v.bg).toBeTruthy()
      expect(v.accent2).toBeTruthy()
    }
  })
  it('keeps the theme when no colour was found', () => {
    const vars = { accent: '#ffffff' }
    expect(harmonizeVars(vars, [], 1)).toBe(vars)
    expect(stageForHue(210)).toBe('navy')
  })
})
