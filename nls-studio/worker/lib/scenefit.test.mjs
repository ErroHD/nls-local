// Still test (owner 2026-11-28): the gear labels (lgears) and the strike list (lstamp) stay inside 10-90 % of the width,
// in portrait and landscape, with every font pairing of the motion-graphic themes. The scene runs in headless Chrome with
// the real fonts; skipped when no GSAP copy is on this machine (it comes with HyperFrames in the npm cache).
import { describe, expect, it } from 'vitest'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { FONT_PAIRS, themeScene, themeVars } from './mgtheme.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const COMPS = path.join(HERE, '..', '..', 'mograph', 'compositions')
const require = createRequire(import.meta.url)

function findGsap() {
  const roots = [path.join(process.env.LOCALAPPDATA ?? '', 'npm-cache', '_npx'), path.join(os.homedir(), '.npm', '_npx')]
  for (const r of roots) {
    let dirs = []
    try {
      dirs = readdirSync(r)
    } catch {
      continue
    }
    for (const d of dirs) {
      const f = path.join(r, d, 'node_modules', 'hyperframes', 'dist', 'vendor', 'npm', 'gsap@3.15.0', 'dist', 'gsap.min.js')
      if (existsSync(f)) return f
    }
  }
  return null
}
const GSAP = findGsap()

const font = (fam, pkg, file, style = 'normal', weight = '100 900') => {
  try {
    return `@font-face{font-family:"${fam}";src:url("file:///${require.resolve(`${pkg}/files/${file}`).replace(/\\/g, '/')}");font-style:${style};font-weight:${weight}}`
  } catch {
    return ''
  }
}
const FONTS = [
  font('Inter', '@fontsource-variable/inter', 'inter-latin-wght-normal.woff2'),
  font('Montserrat', '@fontsource-variable/montserrat', 'montserrat-latin-wght-normal.woff2'),
  font('Playfair Display', '@fontsource/playfair-display', 'playfair-display-latin-500-italic.woff2', 'italic', '500'),
  font('Playfair Display', '@fontsource/playfair-display', 'playfair-display-latin-400-normal.woff2', 'normal', '400 900'),
  font('Instrument Serif', '@fontsource/instrument-serif', 'instrument-serif-latin-400-normal.woff2', 'normal', '400 900'),
  font('JetBrains Mono', '@fontsource/ibm-plex-mono', 'ibm-plex-mono-latin-500-normal.woff2', 'normal', '100 900'),
  font('Oswald', '@fontsource/anton', 'anton-latin-400-normal.woff2', 'normal', '100 900'),
].join('')

const SCENES = {
  lgears: { vars: { items: [['Kunden gewinnen', 0.2], ['Abschließen', 0.6], ['Geld verdienen', 1]], title: 'High-Ticket Sales', label: 'Dein System', dur: 3 } },
  lstamp: { vars: { items: [['Crypto Boys', 0.2], ['Dropshipping Boys', 0.5], ['Nur zum Flexen', 0.8]], stamp: 'NEIN', title: '', word: '', note: '', dur: 3 } },
}

/** Layout boxes (frame coordinates, camera left out) of the texts that must stay inside. */
const MEASURE = `(() => {
  const out = []
  document.querySelectorAll('#lgears .lbl').forEach((lb) => {
    const l = parseFloat(lb.style.left), w = lb.offsetWidth
    out.push(lb.dataset.tx === '-50%' ? [l - w / 2, l + w / 2] : [l, l + w])
  })
  const list = document.getElementById('ls-list')
  if (list) document.querySelectorAll('#lstamp .row').forEach((r) => out.push([list.offsetLeft + r.offsetLeft, list.offsetLeft + r.offsetLeft + r.scrollWidth]))
  return out
})()`

describe.skipIf(!GSAP)('scene layout inside 10-90 % of the width', () => {
  it('lgears labels and lstamp rows, portrait and landscape, every font pair', async () => {
    const { default: puppeteer } = await import('puppeteer')
    const browser = await puppeteer.launch({ headless: true, args: ['--allow-file-access-from-files', '--disable-web-security'] })
    try {
      const page = await browser.newPage()
      const gsap = readFileSync(GSAP, 'utf8')
      const bad = []
      for (const [comp, { vars: v }] of Object.entries(SCENES)) {
        for (const [w, h] of [[1080, 1920], [1920, 1080]]) {
          for (const f of Object.keys(FONT_PAIRS)) {
            const vars = { ...themeVars({ palette: 'gold', stage: 'black', font: f, stroke: 'medium', glow: true }), ...v }
            const src = themeScene(readFileSync(path.join(COMPS, `${comp}.html`), 'utf8'), comp, vars).replace(/<\/?template>/g, '')
            await page.setViewport({ width: w, height: h })
            await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>${FONTS} html,body{margin:0;width:${w}px;height:${h}px;position:relative;overflow:hidden}</style><script>${gsap}</script><script>window.__timelines={};window.__hyperframes={getVariables:()=>(${JSON.stringify(vars)})}</script></head><body>${src}</body></html>`, { waitUntil: 'load' })
            await page.evaluate(() => document.fonts.ready.then(() => new Promise((r) => setTimeout(r, 50))))
            for (const [x0, x1] of await page.evaluate(MEASURE)) if (x0 < 0.1 * w - 1 || x1 > 0.9 * w + 1) bad.push(`${comp} ${w}x${h} ${f}: ${Math.round(x0)}-${Math.round(x1)} of ${w}`)
          }
        }
      }
      expect(bad).toEqual([])
    } finally {
      await browser.close()
    }
  }, 180_000)
})
