// One scene of mograph/compositions laid out in headless Chrome (the engine HyperFrames renders with), with the real
// fonts and given variables: seek it, read its text boxes, take a still. Used by scenes-new.test.mjs and the sheet tool.
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
export const MOGRAPH = path.resolve(here, '..', '..', 'mograph')
// GSAP: the package when installed, else the copy HyperFrames brings along in the npm cache (NLS Local has no gsap package)
function findGsap() {
  const own = path.resolve(here, '..', '..', 'node_modules', 'gsap', 'dist', 'gsap.min.js')
  if (existsSync(own)) return own
  for (const r of [path.join(process.env.LOCALAPPDATA ?? '', 'npm-cache', '_npx'), path.join(os.homedir(), '.npm', '_npx')]) {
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
export const GSAP = findGsap()

export async function launch() {
  const dir = mkdtempSync(path.join(MOGRAPH, '.nscene-'))
  const browser = await (await import('puppeteer')).default.launch({ headless: true, args: ['--disable-gpu', '--allow-file-access-from-files', '--force-color-profile=srgb'] })
  let n = 0
  return {
    browser,
    /** The scene on a page of W x H, fonts loaded and the layout measured with them. */
    async open(comp, vars, { W = 1080, H = 1920, dur = 2.4, hidden = false } = {}) {
      const html = readFileSync(path.join(MOGRAPH, 'compositions', `${comp}.html`), 'utf8')
      const inner = html.slice(html.indexOf('<template>') + 10, html.lastIndexOf('</template>'))
      const file = path.join(dir, `p${n++}.html`)
      writeFileSync(file, `<!doctype html><html><head><meta charset="utf-8"><base href="${pathToFileURL(MOGRAPH + '/').href}">
<style>*{margin:0;padding:0;box-sizing:border-box}html,body{width:${W}px;height:${H}px;overflow:hidden;background:#000}</style>
<script src="${pathToFileURL(GSAP).href}"></script><script>window.__timelines={};window.__hyperframes={getVariables:()=>(${JSON.stringify(vars)})}</script>
</head><body><div id="nk-host" data-duration="${dur}" style="position:relative;width:${W}px;height:${H}px${hidden ? ';display:none' : ''}">${inner}</div></body></html>`)
      const page = await browser.newPage()
      const errors = []
      page.on('pageerror', (e) => errors.push(String(e.message ?? e)))
      await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 })
      await page.goto(pathToFileURL(file).href, { waitUntil: 'load' })
      await page.evaluate(() => document.fonts.ready)
      await page.waitForFunction((c) => document.querySelector(`[data-nk="${c}"]`)?.dataset.nkReady === '1', { timeout: 15_000 }, comp).catch(() => errors.push('layout never became ready'))
      // a clip mounted hidden (as HyperFrames mounts the later ones) is shown only after its layout was made
      if (hidden) await page.evaluate(() => { document.getElementById('nk-host').style.display = '' })
      page.nkErrors = errors
      page.nkComp = comp
      return page
    },
    async close() {
      await browser.close()
      rmSync(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 })
    },
  }
}

export const seek = (page, t) => page.evaluate((c, t) => { const tl = window.__timelines[c]; tl.seek(Math.min(t, tl.duration()), false); return tl.duration() }, page.nkComp, t)

/**
 * The text on screen right now: every element holding its own text that is at least half visible, as its box on
 * screen (camera included), its effective contrast against the stage, and which other boxes it is nested with.
 */
export const textBoxes = (page) => page.evaluate((c) => {
  const root = document.querySelector(`[data-nk="${c}"]`)
  const rgb = (s) => (s.match(/[\d.]+/g) ?? [0, 0, 0]).slice(0, 4).map(Number)
  const lum = ([r, g, b]) => { const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b) }
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
  const cs = getComputedStyle(root)
  const bg = hex(cs.getPropertyValue('--bg2').trim() || '#0d0d0d')
  const opacityOf = (e) => { let o = 1; for (let n = e; n && n !== root.parentElement; n = n.parentElement) o *= Number(getComputedStyle(n).opacity); return o }
  const out = [], els = []
  for (const e of root.querySelectorAll('*')) {
    if (e.closest('[data-nk-copy]')) continue // a lens shows a copy of text that is already counted
    const own = [...e.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()).map((n) => n.textContent.trim()).join(' ')
    if (!own) continue
    const st = getComputedStyle(e), op = opacityOf(e)
    if (st.visibility === 'hidden' || op < 0.5) continue
    const r = e.getBoundingClientRect()
    if (r.width < 2 || r.height < 2) continue
    // a box that hides its overflow shows only what is inside it
    let x0 = r.left, x1 = r.right, y0 = r.top, y1 = r.bottom
    for (let n = e.parentElement; n && n !== root; n = n.parentElement) {
      if (getComputedStyle(n).overflow === 'visible') continue
      const q = n.getBoundingClientRect()
      x0 = Math.max(x0, q.left); x1 = Math.min(x1, q.right); y0 = Math.max(y0, q.top); y1 = Math.min(y1, q.bottom)
    }
    if (x1 - x0 < 2 || y1 - y0 < 2) continue
    const isSvg = e instanceof SVGElement
    const col = rgb(isSvg ? st.fill : st.color)
    // text on a filled plate (data-nk-plate = its colour) is read against the plate
    const plate = e.closest('[data-nk-plate]')?.dataset.nkPlate
    const on = plate ? hex(plate) : bg
    const eff = col.slice(0, 3).map((v, i) => v * op + on[i] * (1 - op))
    const L1 = lum(eff), L2 = lum(on)
    els.push(e)
    out.push({ text: own, x0, x1, y0, y1, opacity: op, contrast: (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05), size: parseFloat(st.fontSize) })
  }
  out.forEach((b, i) => { b.inside = els.map((o, j) => (j !== i && (o.contains(els[i]) || els[i].contains(o)) ? j : -1)).filter((j) => j >= 0) })
  return out
}, page.nkComp)

/** A PNG still of the page as it stands. */
export const still = (page, file) => page.screenshot({ path: file, type: 'png' })
