import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { seedOf } from './broll.mjs'
import { designKey, pickDesigns } from './mgdesign.mjs'
import { pickTheme, themeKey } from './mgtheme.mjs'
import { pickKit } from './soundkit.mjs'
import { JC_CAP_STYLES } from './refedit.mjs'
import { pickStructure, structureKey } from './structure.mjs'
import { ensureInstallId, loadStyleDna, mixSeed, pickWeighted, readInstallId, setStyleDna, styleDna } from './styledna.mjs'
import { pickFresh } from './variety.mjs'

afterEach(() => setStyleDna(null))

/** One video's full style signature under the current DNA, and the history it leaves (like worker remember()). */
function video(h, jobId) {
  const seed = mixSeed(seedOf(jobId))
  const theme = themeKey(pickTheme(seed, h.mgThemes ?? []))
  const design = designKey(pickDesigns(seed, h.mgDesigns ?? []))
  const structure = structureKey(pickStructure('justcut', seed, h.structures ?? []))
  const kit = pickKit(seed, h.soundKits ?? [])
  const caps = pickFresh(Object.keys(JC_CAP_STYLES), h.jcCaps ?? [], seed ^ 0xc4b, 2, 'capLook')
  const push = (k, v) => (h[k] = [...(h[k] ?? []), v].slice(-5))
  push('mgThemes', theme)
  push('mgDesigns', design)
  push('structures', structure)
  push('soundKits', kit)
  push('jcCaps', caps)
  return { theme, design, structure, kit, caps, sig: [theme, design, structure, kit, caps].join('#') }
}

/** n simulated installs x m videos each (deterministic ids). */
function simulate(n, m, { dna = true } = {}) {
  const feeds = []
  for (let i = 0; i < n; i++) {
    const id = seedOf(`install-${i}`).toString(16).padStart(8, '0').repeat(4)
    setStyleDna(dna ? styleDna(id) : null)
    const h = {}
    feeds.push(Array.from({ length: m }, (_, v) => video(h, `job-${i}-${v}`)))
  }
  setStyleDna(null)
  return feeds
}

/** Mean cosine similarity of two installs' usage over one axis (1 = same lean). */
function meanSimilarity(feeds, key) {
  const names = [...new Set(feeds.flat().map((v) => v[key]))]
  const vec = (f) => names.map((n) => f.filter((v) => v[key] === n).length)
  const vs = feeds.map(vec)
  const cos = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0) / Math.sqrt(a.reduce((s, x) => s + x * x, 0) * b.reduce((s, x) => s + x * x, 0))
  let s = 0, k = 0
  for (let i = 0; i < vs.length; i++) for (let j = i + 1; j < vs.length; j++) { s += cos(vs[i], vs[j]); k++ }
  return s / k
}

describe('install id', () => {
  it('is created once, random, kept in NLS_HOME and read back', () => {
    const home = mkdtempSync(path.join(os.tmpdir(), 'nls-dna-'))
    const a = ensureInstallId(home)
    expect(a).toMatch(/^[0-9a-f]{32}$/)
    expect(ensureInstallId(home)).toBe(a)
    expect(readInstallId(home)).toBe(a)
    expect(ensureInstallId(mkdtempSync(path.join(os.tmpdir(), 'nls-dna-')))).not.toBe(a)
    // a broken file gets a new id instead of failing
    writeFileSync(path.join(home, 'install-id.json'), '{kaputt')
    expect(ensureInstallId(home)).toMatch(/^[0-9a-f]{32}$/)
    expect(JSON.parse(readFileSync(path.join(home, 'install-id.json'), 'utf8')).note).toMatch(/nie gesendet/)
  })

  it('a copy in eigene/ brings the same DNA back in a new NLS folder (new cloud session)', () => {
    const home1 = mkdtempSync(path.join(os.tmpdir(), 'nls-dna-'))
    const mirror = path.join(mkdtempSync(path.join(os.tmpdir(), 'nls-eigene-')), 'eigene', 'stil-dna.json')
    const a = ensureInstallId(home1, { mirror })
    expect(JSON.parse(readFileSync(mirror, 'utf8')).id).toBe(a)
    const home2 = mkdtempSync(path.join(os.tmpdir(), 'nls-dna-'))
    expect(ensureInstallId(home2, { mirror })).toBe(a)
    expect(readInstallId(home2)).toBe(a)
  })

  it('loadStyleDna: NLS_INSTALL_ID wins, NLS_HOME creates one, off switches it off', () => {
    expect(loadStyleDna({ NLS_INSTALL_ID: 'ab'.repeat(16) }).tag).toBe(styleDna('ab'.repeat(16)).tag)
    const home = mkdtempSync(path.join(os.tmpdir(), 'nls-dna-'))
    expect(loadStyleDna({ NLS_HOME: home }).tag).toBe(styleDna(readInstallId(home)).tag)
    expect(loadStyleDna({ NLS_HOME: home, NLS_STYLE_DNA: 'off' })).toBe(null)
    expect(loadStyleDna({})).toBe(null)
  })

  it('the tag in the log is not the id', () => {
    const id = 'cd'.repeat(16)
    expect(id.includes(styleDna(id).tag)).toBe(false)
  })
})

describe('style DNA', () => {
  it('without a DNA every pick is the old seeded pick and seeds stay as they are', () => {
    const list = ['a', 'b', 'c', 'd', 'e']
    for (let s = 1; s < 50; s++) {
      let k = s
      const r = () => ((k = (k * 16807) % 2147483647) / 2147483647)
      let k2 = s
      const r2 = () => ((k2 = (k2 * 16807) % 2147483647) / 2147483647)
      expect(pickWeighted(list, r, 'palette')).toBe(list[Math.floor(r2() * list.length)])
      expect(mixSeed(s * 7919)).toBe((s * 7919) >>> 0)
    }
  })

  it('leans: two installs prefer different palettes over many videos', () => {
    const top = (id) => {
      setStyleDna(styleDna(id))
      const n = {}
      for (let v = 0; v < 400; v++) {
        const t = pickTheme(mixSeed(seedOf(`j${v}`)), [])
        n[t.palette] = (n[t.palette] ?? 0) + 1
      }
      return Object.entries(n).sort((a, b) => b[1] - a[1]).slice(0, 3).map((e) => e[0])
    }
    const a = top('11'.repeat(16))
    const b = top('22'.repeat(16))
    expect(a).not.toEqual(b)
  })

  it('the same take on two PCs gives other videos (the id is in every seed)', () => {
    let differ = 0
    for (let v = 0; v < 60; v++) {
      setStyleDna(styleDna('aa'.repeat(16)))
      const a = video({}, `same-job-${v}`).sig
      setStyleDna(styleDna('bb'.repeat(16)))
      const b = video({}, `same-job-${v}`).sig
      if (a !== b) differ++
    }
    expect(differ).toBe(60)
  })

  it('200 installs x 30 videos: full style signatures almost never repeat across installs, feeds lean apart', () => {
    const feeds = simulate(200, 30)
    const owners = new Map()
    feeds.forEach((f, i) => f.forEach((v) => owners.set(v.sig, new Set([...(owners.get(v.sig) ?? []), i]))))
    const total = feeds.length * feeds[0].length
    const shared = feeds.flat().filter((v) => owners.get(v.sig).size > 1).length
    const rate = shared / total
    // the history rule inside one feed: never the same signature twice in a row
    for (const f of feeds) for (let i = 1; i < f.length; i++) expect(f[i].sig).not.toBe(f[i - 1].sig)
    // looks shared by whole parts: how often two installs show the same theme + design set at all
    const looks = new Map()
    feeds.forEach((f, i) => f.forEach((v) => looks.set(`${v.theme}#${v.design}`, new Set([...(looks.get(`${v.theme}#${v.design}`) ?? []), i]))))
    const lookShared = feeds.flat().filter((v) => looks.get(`${v.theme}#${v.design}`).size > 1).length / total
    // a coarse signature (what a viewer notices first: palette, stage, font, hook, curve, sound kit, caption look)
    const coarse = (v) => [v.theme.split('/').slice(0, 3).join('/'), v.structure.split('|').slice(1, 3).join('|'), v.kit, v.caps].join('#')
    const coarseOwners = new Map()
    feeds.forEach((f, i) => f.forEach((v) => coarseOwners.set(coarse(v), new Set([...(coarseOwners.get(coarse(v)) ?? []), i]))))
    const coarseShared = feeds.flat().filter((v) => coarseOwners.get(coarse(v)).size > 1).length / total
    console.log(`DNA-Simulation grob (Palette/Bühne/Schrift + Einstieg/Kurve + Sound + Untertitel): bei mehr als einer Installation ${(coarseShared * 100).toFixed(2)} %`)
    expect(coarseShared).toBeLessThan(0.05)
    const base = simulate(60, 30, { dna: false })
    const lean = { palette: meanSimilarity(feeds.map((f) => f.map((v) => ({ ...v, p: v.theme.split('/')[0] }))), 'p'), structure: meanSimilarity(feeds.map((f) => f.map((v) => ({ ...v, h: v.structure.split('|').slice(1, 3).join('|') }))), 'h') }
    const flat = { palette: meanSimilarity(base.map((f) => f.map((v) => ({ ...v, p: v.theme.split('/')[0] }))), 'p'), structure: meanSimilarity(base.map((f) => f.map((v) => ({ ...v, h: v.structure.split('|').slice(1, 3).join('|') }))), 'h') }
    // the numbers for the report (vitest prints them with --reporter verbose / in the console)
    console.log(`DNA-Simulation: ${feeds.length} Installationen x ${feeds[0].length} Videos = ${total} Videos; volle Signatur bei mehr als einer Installation: ${shared} (${(rate * 100).toFixed(3)} %); Theme+Design-Satz geteilt: ${(lookShared * 100).toFixed(2)} %; Ähnlichkeit der Feeds (Kosinus, 1 = gleiche Vorliebe) Palette ${lean.palette.toFixed(3)} mit DNA vs ${flat.palette.toFixed(3)} ohne, Einstieg+Kurve ${lean.structure.toFixed(3)} vs ${flat.structure.toFixed(3)}`)
    expect(rate).toBeLessThan(0.001)
    expect(lookShared).toBeLessThan(0.01)
    // with a DNA two feeds are clearly less alike than the uniform rotation
    expect(lean.palette).toBeLessThan(flat.palette - 0.1)
    expect(lean.structure).toBeLessThan(flat.structure - 0.05)
  }, 120_000)
})
