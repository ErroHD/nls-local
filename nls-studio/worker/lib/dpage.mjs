// One design-variant scene (mograph/compositions/d*.html, or any other scene) laid out in headless Chrome, the engine
// HyperFrames renders with: the same source the render gets (kit inlined, theme applied), the theme's real fonts,
// seekable, with its text boxes and stills. Used by mgdesign.test.mjs and local/tools/variants-sheet.mjs.
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { sceneSource } from './mgdesign.mjs'
import { themeScene } from './mgtheme.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
export const MOGRAPH = path.resolve(here, '..', '..', 'mograph')
// GSAP as HyperFrames vendors it (3.15.0): from node_modules, else the copy in the npx cache, else the CDN
function findGsap() {
  const local = path.resolve(here, '..', '..', 'node_modules', 'gsap', 'dist', 'gsap.min.js')
  if (existsSync(local)) return local
  for (const r of [path.join(process.env.LOCALAPPDATA ?? '', 'npm-cache', '_npx'), path.join(os.homedir(), '.npm', '_npx')]) {
    let dirs = []
    try { dirs = readdirSync(r) } catch { continue }
    for (const d of dirs) {
      const f = path.join(r, d, 'node_modules', 'hyperframes', 'dist', 'vendor', 'npm', 'gsap@3.15.0', 'dist', 'gsap.min.js')
      if (existsSync(f)) return f
    }
  }
  return null
}
const LOCAL_GSAP = findGsap()
const GSAP = LOCAL_GSAP ? pathToFileURL(LOCAL_GSAP).href : 'https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js'
// every face the themes use (lib/mgtheme.mjs FONT_PAIRS), from Google Fonts as HyperFrames embeds them
const FONTS = 'https://fonts.googleapis.com/css2?family=Inter:wght@300..900&family=Montserrat:ital,wght@0,300..900;1,300..900&family=Playfair+Display:ital,wght@0,400..900;1,400..900&family=Instrument+Serif:ital@0;1&family=Oswald:wght@300..700&family=JetBrains+Mono:ital,wght@0,300..800;1,300..800&display=block'

export async function launch() {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'nls-dpage-'))
  const browser = await (await import('puppeteer')).default.launch({ headless: true, protocolTimeout: 120_000, args: ['--disable-gpu', '--allow-file-access-from-files', '--force-color-profile=srgb'] })
  let n = 0
  return {
    browser,
    /** The scene on a page of W x H with its variables, fonts loaded and the layout measured with them. */
    async open(comp, vars, { W = 1080, H = 1920, dur = 3, hidden = false } = {}) {
      let html = sceneSource(comp)
      html = themeScene(html, comp, vars)
      const inner = html.slice(html.indexOf('<template>') + 10, html.lastIndexOf('</template>'))
      const file = path.join(dir, `p${n++}.html`)
      writeFileSync(file, `<!doctype html><html><head><meta charset="utf-8"><base href="${pathToFileURL(MOGRAPH + '/').href}">
<link rel="stylesheet" href="${FONTS}">
<style>*{margin:0;padding:0;box-sizing:border-box}html,body{width:${W}px;height:${H}px;overflow:hidden;background:#000}</style>
<script src="${GSAP}"></script><script>window.__timelines={};window.__hyperframes={getVariables:()=>(${JSON.stringify({ ...vars, dur })})}</script>
</head><body><div id="dk-host" data-duration="${dur}" style="position:relative;width:${W}px;height:${H}px${hidden ? ';display:none' : ''}">${inner}</div></body></html>`)
      const page = await browser.newPage()
      const errors = []
      page.on('pageerror', (e) => errors.push(String(e.message ?? e)))
      await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 })
      await page.goto(pathToFileURL(file).href, { waitUntil: 'networkidle0', timeout: 60_000 })
      await page.evaluate(() => document.fonts.ready)
      await page.waitForFunction((c) => { const r = document.getElementById(c); return !r?.hasAttribute('data-dk-cam') || r.dataset.dkReady === '1' }, { timeout: 15_000 }, comp).catch(() => errors.push('layout never became ready'))
      if (hidden) await page.evaluate(() => { document.getElementById('dk-host').style.display = '' })
      page.dkErrors = errors
      page.dkComp = comp
      return page
    },
    async close() {
      await browser.close()
      rmSync(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 })
    },
  }
}

export const seek = (page, t) => page.evaluate((c, t) => { const tl = window.__timelines[c]; tl.seek(Math.min(t, tl.duration()), false); return tl.duration() }, page.dkComp, t)

/**
 * The text on screen right now: every element holding its own text that is at least half visible, as its box on
 * screen (camera included) and its contrast against the stage (or against the plate it sits on: data-plate).
 */
export const textBoxes = (page) => page.evaluate((c) => {
  const root = document.getElementById(c)
  const rgb = (s) => (s.match(/[\d.]+/g) ?? [0, 0, 0]).slice(0, 4).map(Number)
  const lum = ([r, g, b]) => { const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b) }
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
  const bg = hex(getComputedStyle(root).getPropertyValue('--bg2').trim() || '#151517')
  const opacityOf = (e) => { let o = 1; for (let n = e; n && n !== root.parentElement; n = n.parentElement) o *= Number(getComputedStyle(n).opacity); return o }
  const out = [], els = []
  for (const e of root.querySelectorAll('*')) {
    if (e.closest('[data-deco]')) continue // decorative type (a blurred ghost word, an outline echo): not read as text
    const own = [...e.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()).map((n) => n.textContent.trim()).join(' ')
    if (!own) continue
    const st = getComputedStyle(e), op = opacityOf(e)
    if (st.visibility === 'hidden' || op < 0.5) continue
    const r = e.getBoundingClientRect()
    if (r.width < 2 || r.height < 2) continue
    let x0 = r.left, x1 = r.right, y0 = r.top, y1 = r.bottom
    for (let n = e.parentElement; n && n !== root; n = n.parentElement) {
      if (getComputedStyle(n).overflow === 'visible') continue
      const q = n.getBoundingClientRect()
      x0 = Math.max(x0, q.left); x1 = Math.min(x1, q.right); y0 = Math.max(y0, q.top); y1 = Math.min(y1, q.bottom)
    }
    if (x1 - x0 < 2 || y1 - y0 < 2) continue
    const isSvg = e instanceof SVGElement
    const col = rgb(isSvg ? st.fill : st.color)
    const plate = e.closest('[data-plate]')?.dataset.plate
    const on = plate ? hex(plate) : bg
    const eff = col.slice(0, 3).map((v, i) => v * op + on[i] * (1 - op))
    const L1 = lum(eff), L2 = lum(on)
    els.push(e)
    out.push({ text: own, x0, x1, y0, y1, opacity: op, contrast: (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05), size: parseFloat(st.fontSize) })
  }
  out.forEach((b, i) => { b.inside = els.map((o, j) => (j !== i && (o.contains(els[i]) || els[i].contains(o)) ? j : -1)).filter((j) => j >= 0) })
  return out
}, page.dkComp)

/** Pixels that stand out from the stage (40 levels of luma brighter or darker than bg2). */
export async function standout(page) {
  const { loadImage, createCanvas } = await import('@napi-rs/canvas')
  const img = await loadImage(await page.screenshot({ type: 'png' }))
  const cv = createCanvas(img.width, img.height), cx = cv.getContext('2d')
  cx.drawImage(img, 0, 0)
  const bg = await page.evaluate((c) => getComputedStyle(document.getElementById(c)).getPropertyValue('--bg2').trim() || '#151517', page.dkComp)
  const n = parseInt(bg.slice(1), 16), by = 0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)
  const d = cx.getImageData(0, 0, img.width, img.height).data
  let k = 0
  for (let i = 0; i < d.length; i += 16) if (Math.abs(0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2] - by) > 40) k++
  return k * 4
}

export const still = (page, file) => page.screenshot({ path: file, type: 'png' })

/**
 * Pixels of the scene's own colours (ink, accent, accent2 within 64 RGB levels): text and lines, not the stage, its
 * gradient, grain or dust. A frame with almost none of them is an empty stage (customer test 2026-11-28: kinetic text
 * scenes opened with 2.5 s of empty navy).
 */
export async function inked(page, colours) {
  const { loadImage, createCanvas } = await import('@napi-rs/canvas')
  await page.bringToFront()
  const img = await loadImage(await page.screenshot({ type: 'png' }))
  const cv = createCanvas(img.width, img.height), cx = cv.getContext('2d')
  cx.drawImage(img, 0, 0)
  const cs = colours.filter((c) => /^#[0-9a-f]{6}$/i.test(c ?? '')).map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)))
  const d = cx.getImageData(0, 0, img.width, img.height).data
  // plus pixels far from the stage's luma (light graphics on paper: a white ticket, grey columns): the stage is bg..bg2
  const [bgc, bg2c] = await page.evaluate((c) => { const st = getComputedStyle(document.getElementById(c)); return [st.getPropertyValue('--bg').trim(), st.getPropertyValue('--bg2').trim()] }, page.dkComp)
  const luma = (h) => (/^#[0-9a-f]{6}$/i.test(h) ? [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0) : null)
  const st = [luma(bgc), luma(bg2c)].filter((v) => v != null)
  const lo = Math.min(...st, 255) - 70, hi = Math.max(...st, 0) + 70
  let k = 0
  for (let i = 0; i < d.length; i += 16) {
    const y = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]
    if ((st.length && (y < lo || y > hi)) || cs.some(([r, g, b]) => Math.abs(d[i] - r) + Math.abs(d[i + 1] - g) + Math.abs(d[i + 2] - b) < 64 * 1.6)) k++
  }
  return k * 4
}
