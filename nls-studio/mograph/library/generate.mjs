// Builds the motion-graphics library index (mograph/library/index.json) and the owner's contact sheets.
//
//   node mograph/library/generate.mjs [--out <folder for thumbnails and sheets>] [--max <candidates>]
//
// 1. enumerates every compatible archetype x motion x finish x composition (worker/lib/mglib.mjs compatible())
// 2. keeps, round-robin over the archetypes, the combinations that pass rule (a): every kept pair differs in >= 2 axes
// 3. renders each candidate once in ONE headless Chrome page (neutral theme of its family, sample text), greyscale frames
//    at 30 / 60 / 90 % of the graphic, a dHash + pHash per frame (384 bits); drops candidates with script errors, an
//    empty first third, text outside 10-90 % of the width / the TikTok-safe area, overlapping or low-contrast text
// 4. calibrates the perceptual threshold on obvious near-duplicates (the same entry with other sample text and a
//    recoloured theme), then keeps candidates whose distance to every kept one exceeds it (rule b)
// Runs at idle priority (the owner games on this PC): start it with `start /low /affinity FF`.
import os from 'node:os'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

try { os.setPriority(19) } catch { /* not allowed: stays normal */ }
const here = path.dirname(fileURLToPath(import.meta.url))
const MOGRAPH = path.resolve(here, '..')
const STUDIO = path.resolve(MOGRAPH, '..')
const { ARCHETYPES, MOTION_NAMES, FINISH_NAMES, FINISHES, COMPS, ACCENTS, FAMILIES, compatible, tripleKeys, entryId } = await import(pathToFileURL(path.join(STUDIO, 'worker', 'lib', 'mglib.mjs')).href)
const { themeVars } = await import(pathToFileURL(path.join(STUDIO, 'worker', 'lib', 'mgtheme.mjs')).href)
const { findGsap, FACES } = await import(pathToFileURL(path.join(STUDIO, 'worker', 'lib', 'hfinsert.mjs')).href)
const { rng } = await import(pathToFileURL(path.join(STUDIO, 'worker', 'lib', 'broll.mjs')).href)

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const OUT = path.resolve(arg('--out', path.join(os.homedir(), 'Desktop', 'NLS-Motion-Graphics-Bibliothek')))
const MAX = Number(arg('--max', 1800))
const ONLY = arg('--only', '') ? arg('--only', '').split(',') : null
const THUMBS = path.join(OUT, 'vorschau-bilder')
mkdirSync(THUMBS, { recursive: true })
const W = 216, H = 384, DUR = 3
const T0 = Date.now()
const say = (m) => console.log(`[${((Date.now() - T0) / 1000).toFixed(0)}s] ${m}`)

// ---------------------------------------------------------------- sample content per archetype (samples.mjs)
const { SAMPLE } = await import(pathToFileURL(path.join(here, 'samples.mjs')).href)
// the near-duplicate twins (calibration): other words and numbers of the same shape
const TWIN = (s) => JSON.parse(JSON.stringify(s), (k, v) => (typeof v === 'number' && k !== 'neg' ? Math.round(v * 0.73) || v : typeof v === 'string' && v.length > 3 ? v.split(' ').reverse().join(' ') : v))
// slots each archetype needs (index.json), read from the sample
const slotList = (a) => Object.keys(SAMPLE[a]).filter((k) => SAMPLE[a][k] !== '' && k !== 'neg')

// ---------------------------------------------------------------- 1+2: candidates passing rule (a), round-robin
const r = rng(0x6d61)
const shuffle = (xs) => { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }
const byArch = {}
for (const a of Object.keys(ARCHETYPES)) {
  const list = []
  for (const m of MOTION_NAMES) for (const f of FINISH_NAMES) for (const c of COMPS) if (compatible(a, m, f, c)) list.push({ a, m, f, c })
  // the owner's reference families come first in each archetype's queue (top priority, 2026-11-29)
  byArch[a] = [...shuffle(list.filter((e) => FINISHES[e.f] !== "theme")), ...shuffle(list.filter((e) => FINISHES[e.f] === "theme"))]
  byArch[a] = interleave(byArch[a])
}
// alternate reference-family and theme entries inside an archetype's queue (2 reference : 3 theme)
function interleave(list) {
  const ref = list.filter((e) => FINISHES[e.f] !== 'theme'), th = list.filter((e) => FINISHES[e.f] === 'theme'), out = []
  while (ref.length || th.length) { for (let k = 0; k < 2 && ref.length; k++) out.push(ref.shift()); for (let k = 0; k < 3 && th.length; k++) out.push(th.shift()) }
  return out
}
const enumerated = Object.values(byArch).reduce((n, l) => n + l.length, 0)
const tri = new Set()
const cands = []
const pos = Object.fromEntries(Object.keys(byArch).map((a) => [a, 0]))
let progress = true
while (cands.length < MAX && progress) {
  progress = false
  for (const a of shuffle(Object.keys(byArch))) {
    const list = byArch[a]
    while (pos[a] < list.length) {
      const e = list[pos[a]++]
      const keys = tripleKeys(e)
      if (keys.some((k) => tri.has(k))) continue
      keys.forEach((k) => tri.add(k))
      e.x = ACCENTS[r() < 0.45 ? 0 : 1 + Math.floor(r() * (ACCENTS.length - 1))]
      e.s = Math.floor(r() * 2 ** 31)
      cands.push(e)
      progress = true
      break
    }
    if (cands.length >= MAX) break
  }
}
if (ONLY) { cands.length = 0; for (const id of ONLY) { const [a, m, f, c] = id.split('.'); cands.push({ a, m, f, c, x: 'none', s: 7 }) } }
say(`${enumerated} kompatible Kombinationen, ${cands.length} Kandidaten nach Regel (a)`)

// ---------------------------------------------------------------- 3: render in one Chrome page per font family
const gsapFile = findGsap()
if (!gsapFile) throw new Error('GSAP 3.15 nicht gefunden (HyperFrames einmal starten)')
const fontDir = path.join(MOGRAPH, 'assets', 'fonts')
const faces = FACES.filter(([, f]) => existsSync(path.join(fontDir, `${f}.woff2`))).map(([fam, f, style, weight]) => `@font-face{font-family:'${fam}';src:url('${pathToFileURL(path.join(fontDir, f + '.woff2')).href}') format('woff2');font-style:${style};font-weight:${weight};font-display:block}`).join('')
const kit = readFileSync(path.join(MOGRAPH, 'dkit', 'dkit.js'), 'utf8') + '\n' + readFileSync(path.join(here, 'runtime.js'), 'utf8')
const ROLE = { Inter: 'body', 'NK Inter': 'body', Montserrat: 'display', 'Playfair Display': 'display', Oswald: 'display', 'League Gothic': 'display', 'Instrument Serif': 'display' }
const swapFonts = (src, display, body) => src.replace(/(["'])(Inter|Montserrat|Playfair Display|Oswald|League Gothic|Instrument Serif)\1/g, (m, q, fam) => `${q}${ROLE[fam] === 'body' ? body : display}${q}`)
const NEUTRAL = { palette: 'sand', stage: 'black', font: 'montserrat', stroke: 'medium', glow: false }
const RECOLOUR = { palette: 'coral', stage: 'navy', font: 'montserrat', stroke: 'medium', glow: true }
const themeFor = (e, recolour = false) => {
  const fam = FINISHES[e.f]
  if (fam === 'theme') return recolour ? RECOLOUR : NEUTRAL
  const t = FAMILIES[fam].themes
  return recolour ? t.dark : t.light
}
const tmp = path.join(os.tmpdir(), `nls-mglib-gen-${process.pid}`)
mkdirSync(tmp, { recursive: true })
const harness = (display, body) => {
  const f = path.join(tmp, `h-${display.replace(/\W/g, '')}.html`)
  writeFileSync(f, `<!doctype html><html><head><meta charset="utf-8"><style>${faces}*{margin:0;padding:0;box-sizing:border-box}html,body{width:${W}px;height:${H}px;overflow:hidden;background:#000}</style>
<script src="${pathToFileURL(gsapFile).href}"></script><script>window.__timelines={};window.__V={};window.__hyperframes={getVariables:()=>window.__V};window.__err=[];window.addEventListener('error',e=>window.__err.push(String(e.message)));</script>
<script>${swapFonts(kit, display, body)}</script></head><body><div id="host" data-duration="${DUR}" style="position:relative;width:${W}px;height:${H}px"></div></body></html>`)
  return pathToFileURL(f).href
}
const { default: puppeteer } = await import('puppeteer')
const browser = await puppeteer.launch({ headless: true, protocolTimeout: 45_000, args: ['--disable-gpu', '--allow-file-access-from-files', '--force-color-profile=srgb', '--renderer-process-limit=2'] })
const { createCanvas, loadImage } = await import('@napi-rs/canvas')
const pages = {}
async function pageFor(fontPair) {
  if (pages[fontPair]) return pages[fontPair]
  const p = await browser.newPage()
  await p.setViewport({ width: W, height: H, deviceScaleFactor: 1 })
  const [d, b] = fontPair === 'inter' ? ['Inter', 'Inter'] : ['Montserrat', 'Inter']
  await p.goto(harness(d, b), { waitUntil: 'load' })
  await p.evaluate(() => document.fonts.ready)
  pages[fontPair] = p
  return p
}

// greyscale of a PNG, and the two hashes
async function grey(png) {
  const img = await loadImage(png)
  const cv = createCanvas(img.width, img.height), cx = cv.getContext('2d')
  cx.drawImage(img, 0, 0)
  const d = cx.getImageData(0, 0, img.width, img.height).data
  const g = new Float32Array(img.width * img.height)
  for (let i = 0; i < g.length; i++) g[i] = 0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2]
  return { g, w: img.width, h: img.height, cv }
}
const resize = ({ g, w, h }, tw, th) => {
  const out = new Float32Array(tw * th)
  for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) {
    const x0 = Math.floor((x * w) / tw), x1 = Math.max(x0 + 1, Math.floor(((x + 1) * w) / tw)), y0 = Math.floor((y * h) / th), y1 = Math.max(y0 + 1, Math.floor(((y + 1) * h) / th))
    let s = 0
    for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) s += g[yy * w + xx]
    out[y * tw + x] = s / ((x1 - x0) * (y1 - y0))
  }
  return out
}
function hashes(im) {
  // dHash: 9x16 (portrait), horizontal gradients -> 128 bits; pHash: 32x32 DCT, the 8x8 low band against its median -> 64
  const d = resize(im, 9, 16), bits = []
  for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) bits.push(d[y * 9 + x] > d[y * 9 + x + 1] ? 1 : 0)
  const p = resize(im, 32, 32), co = []
  for (let u = 0; u < 8; u++) for (let v = 0; v < 8; v++) {
    let s = 0
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) s += p[y * 32 + x] * Math.cos(((2 * x + 1) * u * Math.PI) / 64) * Math.cos(((2 * y + 1) * v * Math.PI) / 64)
    co.push(s)
  }
  const ac = co.slice(1), med = [...ac].sort((a, b) => a - b)[Math.floor(ac.length / 2)]
  for (const c of co) bits.push(c > med ? 1 : 0)
  return bits
}
const content = (im) => {
  // share of pixels clearly off the stage (the stage = the frame's median luma)
  const s = Array.from(im.g).filter((_, i) => i % 7 === 0).sort((a, b) => a - b), med = s[s.length >> 1]
  let k = 0
  for (let i = 0; i < im.g.length; i += 3) if (Math.abs(im.g[i] - med) > 38) k++
  return (k * 3) / im.g.length
}
const layoutCheck = (page, id) => page.evaluate((id, W, H) => {
  const root = document.getElementById(id), bad = []
  const rgb = (s) => (s.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map(Number)
  const lum = ([r, g, b]) => { const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b) }
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
  const bg = hex(getComputedStyle(root).getPropertyValue('--bg2').trim() || '#151517')
  const op = (e) => { let o = 1; for (let n = e; n && n !== root.parentElement; n = n.parentElement) o *= Number(getComputedStyle(n).opacity); return o }
  const boxes = []
  for (const e of root.querySelectorAll('*')) {
    if (e.closest('[data-deco]')) continue
    const own = [...e.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()).map((n) => n.textContent.trim()).join(' ')
    if (!own) continue
    const st = getComputedStyle(e), o = op(e)
    if (st.visibility === 'hidden' || o < 0.95) continue
    const rc = e.getBoundingClientRect()
    if (rc.width < 1 || rc.height < 1) continue
    let x0 = rc.left, x1 = rc.right, y0 = rc.top, y1 = rc.bottom
    for (let n = e.parentElement; n && n !== root; n = n.parentElement) { if (getComputedStyle(n).overflow === 'visible') continue; const q = n.getBoundingClientRect(); x0 = Math.max(x0, q.left); x1 = Math.min(x1, q.right); y0 = Math.max(y0, q.top); y1 = Math.min(y1, q.bottom) }
    if (x1 - x0 < 1 || y1 - y0 < 1) continue
    // clipped by its container (owner 2026-11-29: "Sk" left of a cut-off ticker word)
    if (x1 - x0 < rc.width - 2 || y1 - y0 < rc.height - 2 || e.scrollWidth > e.clientWidth + 2) bad.push(`beschnitten "${own}"`)
    if (x0 < 0.1 * W - 1 || x1 > 0.9 * W + 1) bad.push(`x "${own}" ${Math.round(x0)}-${Math.round(x1)}`)
    if (y0 < 0.04 * H || y1 > 0.8 * H) bad.push(`y "${own}" ${Math.round(y0)}-${Math.round(y1)}`)
    if (x1 > 0.885 * W && y1 > 0.45 * H) bad.push(`rechte Buttons "${own}"`)
    const plate = e.closest('[data-plate]')?.dataset.plate
    const on = plate ? hex(plate) : bg
    const c = rgb(st.color)
    const L1 = lum(c), L2 = lum(on), cr = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05)
    if (cr < 4.4 && !e.closest('svg')) bad.push(`Kontrast "${own}" ${cr.toFixed(2)}`)
    // owner rule 2026-11-29: never a background behind text (a box that exists to sit behind a word); UI cards as
    // objects are fine: a filled ancestor only counts when it hugs the text (area <= 2.2x the text box)
    for (let n = e; n && n !== root; n = n.parentElement) {
      const cs = getComputedStyle(n)
      const filled = (cs.backgroundColor && !/rgba\(.*,\s*0\)|transparent/.test(cs.backgroundColor)) || /gradient/.test(cs.backgroundImage)
      if (!filled) continue
      const q = n.getBoundingClientRect()
      if (q.width * q.height <= 2.2 * rc.width * rc.height) bad.push(`Box hinter Text "${own}"`)
      break
    }
    boxes.push({ own, x0, x1, y0, y1, e, cap: 0.7 * parseFloat(st.fontSize) * (rc.width / Math.max(1, e.offsetWidth)) })
  }
  // 1.7.2: the main text reads on a phone: the largest text's cap height >= 3 % of the frame, no text under 1.3 %
  if (boxes.length) { const big = Math.max(...boxes.map((b) => b.cap)); if (big < 0.025 * H) bad.push(`Haupttext zu klein (${(100 * big / H).toFixed(1)} %)`); for (const b of boxes) if (b.cap < 0.013 * H) bad.push(`Text zu klein "${b.own}"`) }
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i], b = boxes[j]
    if (a.e.contains(b.e) || b.e.contains(a.e) || (a.e.classList.contains('ml-c') && a.e.parentElement === b.e.parentElement)) continue
    const ix = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), iy = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0)
    if (ix <= 0 || iy <= 0) continue
    if ((ix * iy) / Math.min((a.x1 - a.x0) * (a.y1 - a.y0), (b.x1 - b.x0) * (b.y1 - b.y0)) > 0.12) bad.push(`Ãœberlappung "${a.own}" / "${b.own}"`)
  }
  // the main element covers the frame (owner 2026-11-29: tiny cards in a big empty frame): the union of the box's
  // visible content is >= 60 % of the width and >= 20 % of the frame
  const g = root.querySelector('.ml-g')
  if (g) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
    for (const e of g.querySelectorAll('*')) { if (e.closest('svg') && e.tagName !== 'svg') continue; if (op(e) < 0.5) continue; const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || r.width > W * 1.5) continue; x0 = Math.min(x0, r.left); y0 = Math.min(y0, r.top); x1 = Math.max(x1, r.right); y1 = Math.max(y1, r.bottom) }
    for (const sv of g.querySelectorAll('svg')) for (const e of sv.querySelectorAll('path,rect,circle')) { if (op(e) < 0.5) continue; const r = e.getBoundingClientRect(); if (r.width < 1 && r.height < 1) continue; x0 = Math.min(x0, r.left); y0 = Math.min(y0, r.top); x1 = Math.max(x1, r.right); y1 = Math.max(y1, r.bottom) }
    const cw = Math.max(0, Math.min(x1, W) - Math.max(x0, 0)), ch = Math.max(0, Math.min(y1, H) - Math.max(y0, 0))
    if (cw < 0.8 * W || cw * ch < 0.25 * W * H) bad.push(`zu klein (${Math.round((100 * cw) / W)} % breit, ${Math.round((100 * cw * ch) / W / H)} % FlÃ¤che)`)
  }
  // no card or row that is visible but still empty (owner 2026-11-29: checklist rows empty for a long time)
  for (const p of root.querySelectorAll('.ml-p')) {
    if (op(p) < 0.5 || p.getBoundingClientRect().width < 4) continue
    const filled = [...p.querySelectorAll('*')].some((c) => op(c) >= 0.5 && ((c.childNodes.length && [...c.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) || c.tagName === 'svg' || c.tagName === 'path' || c.style.background || c.style.backgroundColor))
    if (!filled) bad.push('leere Karte')
  }
  return bad
}, id, W, H)

let n = 0
let lastPage = null
async function render(e, { recolour = false, twin = false, thumb = null, check = false } = {}) {
  const theme = themeFor(e, recolour)
  const page = await pageFor(theme.font === 'inter' ? 'inter' : 'mont')
  if (page !== lastPage) { await page.bringToFront(); lastPage = page }
  const id = `g${n++}`
  const slots = twin ? TWIN(SAMPLE[e.a]) : SAMPLE[e.a]
  const vars = { ...themeVars(theme), dur: DUR, cam: 1, lib: { a: e.a, m: e.m, f: e.f, c: e.c, x: e.x, s: e.s }, slots }
  const err = await page.evaluate(async (id, vars) => {
    window.__err = []
    const host = document.getElementById('host')
    host.innerHTML = `<div id="${id}" style="position:absolute;inset:0"><div class="dk-bp"></div></div>`
    window.__V = vars
    try { MGL(id) } catch (x) { window.__err.push(String(x && x.message)) }
    await document.fonts.ready
    await new Promise((res) => { const t0 = performance.now(); const tick = () => (document.getElementById(id)?.dataset.dkReady === '1' || performance.now() - t0 > 3000 ? res() : setTimeout(tick, 5)); tick() })
    return window.__err
  }, id, vars)
  const out = { bits: [], content: 0, bad: [...err.map((x) => `Fehler ${x}`)] }
  for (const f of [0.3, 0.6, 0.9]) {
    await page.evaluate((id, t) => { const tl = window.__timelines[id]; if (tl) tl.seek(t, false) }, id, f * DUR)
    const png = await page.screenshot({ type: 'png' })
    const im = await grey(png)
    out.bits.push(...hashes(im))
    if (f === 0.3) out.content = content(im)
    if (f === 0.6 && thumb) writeFileSync(thumb, await im.cv.encode('jpeg', 84))
    if ((f === 0.6 || f === 0.9) && check) out.bad.push(...(await layoutCheck(page, id)).map((b) => `${Math.round(f * 100)} %: ${b}`))
  }
  await page.evaluate((id) => { try { window.__timelines[id]?.kill(); delete window.__timelines[id] } catch {} }, id)
  return out
}
const ham = (a, b) => { let d = 0; for (let i = 0; i < a.length; i++) d += a[i] !== b[i]; return d }

const rendered = []
const dropped = {}
for (const [k, e] of cands.entries()) {
  e.id = entryId(e)
  if (process.argv.includes('--debug')) say(`  ${k} ${e.id} ${e.x}`)
  let res
  try {
    res = await render(e, { thumb: path.join(THUMBS, `${e.id}.jpg`), check: true })
  } catch (x) {
    // a graphic that hangs or crashes the page is dropped; the page is opened again for the next one
    dropped[e.id] = [`Absturz/Zeitlimit: ${String(x.message).slice(0, 80)}`]
    for (const k2 of Object.keys(pages)) { await pages[k2].close().catch(() => {}); delete pages[k2] }
    continue
  }
  if (res.content < 0.004) res.bad.push(`leer bei 30 % (${(res.content * 100).toFixed(2)} %)`)
  if (res.bad.length) { dropped[e.id] = res.bad.slice(0, 3); continue }
  e.bits = res.bits
  rendered.push(e)
  if (k % 100 === 0) say(`${k}/${cands.length} gerendert, ${rendered.length} ok`)
}
say(`${rendered.length} von ${cands.length} bestehen die QualitÃ¤tsprÃ¼fung`)

// ---------------------------------------------------------------- 4: calibration on obvious near-duplicates
const near = []
for (const e of shuffle(rendered).slice(0, 48)) {
  // other words / numbers of the same shape; for the theme family also a recolour (the reference families have one
  // palette each: their light and dark variants invert the greyscale and are no near-duplicates)
  try {
    const tw = await render(e, { twin: true })
    near.push(ham(e.bits, tw.bits))
    if (FINISHES[e.f] === 'theme') near.push(ham(e.bits, (await render(e, { recolour: true })).bits))
  } catch {
    for (const k2 of Object.keys(pages)) { await pages[k2].close().catch(() => {}); delete pages[k2] }
  }
}
near.sort((a, b) => a - b)
const q = (xs, p) => xs[Math.min(xs.length - 1, Math.floor(p * xs.length))]
const THRESH = q(near, 0.9)
say(`Near-Duplikate (Text/Farbe getauscht): median ${q(near, 0.5)}, p90 ${THRESH}, max ${near.at(-1)} von 384 Bit -> Schwelle ${THRESH}`)
await browser.close()

// ---------------------------------------------------------------- 5: perceptual keep (rule b)
const kept = []
for (const e of rendered) {
  let min = Infinity
  for (const k of kept) { const d = ham(e.bits, k.bits); if (d < min) min = d; if (d <= THRESH) break }
  if (min > THRESH) kept.push(e)
  else dropped[e.id] = [`zu Ã¤hnlich (${min} <= ${THRESH})`]
}
const pair = []
for (let i = 0; i < kept.length; i++) for (let j = i + 1; j < kept.length; j++) pair.push(ham(kept[i].bits, kept[j].bits))
pair.sort((a, b) => a - b)
const nn = kept.map((e) => Math.min(...kept.filter((k) => k !== e).map((k) => ham(e.bits, k.bits)))).sort((a, b) => a - b)
let minAxes = 4
for (let i = 0; i < kept.length; i++) for (let j = i + 1; j < kept.length; j++) { const d = [0, 1, 2, 3].filter((x) => [kept[i].a, kept[i].m, kept[i].f, kept[i].c][x] !== [kept[j].a, kept[j].m, kept[j].f, kept[j].c][x]).length; if (d < minAxes) minAxes = d }
const stats = { enumerated, candidates: cands.length, quality_ok: rendered.length, kept: kept.length, threshold: THRESH, near_dup: { median: q(near, 0.5), p90: THRESH, max: near.at(-1) }, pair_hamming: { min: pair[0], median: q(pair, 0.5) }, nearest_neighbour: { min: nn[0], median: q(nn, 0.5) }, min_axis_diff: minAxes, bits: 384 }
say(`behalten ${kept.length}; Paar-Hamming min ${pair[0]} median ${q(pair, 0.5)}; nÃ¤chster Nachbar min ${nn[0]} median ${q(nn, 0.5)}; Achsen-Unterschied min ${minAxes}`)

const index = {
  note: 'Motion-Graphics-Bibliothek: erzeugt von mograph/library/generate.mjs. Jede Zeile = Archetyp x Bewegung x OberflÃ¤che x Platzierung (+ Akzent). Eigene EintrÃ¤ge: eigene/mglib/*.json im selben Schema.',
  built: new Date().toISOString().slice(0, 10),
  stats,
  entries: kept.map((e) => ({ id: e.id, a: e.a, m: e.m, f: e.f, c: e.c, x: e.x, family: FINISHES[e.f], slots: slotList(e.a), tags: ARCHETYPES[e.a].tags, dur: ARCHETYPES[e.a].dur, cost: ARCHETYPES[e.a].cost })),
}
// the shipped index only from a full build (test runs write theirs beside the sheets)
const idxText = JSON.stringify(index, null, 0).replace(/\},\{/g, '},\n{')
writeFileSync(path.join(OUT, 'index.json'), idxText)
if (kept.length >= 800 && !ONLY) writeFileSync(path.join(here, 'index.json'), idxText)
writeFileSync(path.join(OUT, 'auswahl-protokoll.json'), JSON.stringify({ stats, dropped }, null, 1))
// the kept ids for the sheet step
writeFileSync(path.join(tmp, 'kept.json'), JSON.stringify(kept.map((e) => e.id)))
say(`index.json geschrieben (${kept.length} EintrÃ¤ge)`)

// ---------------------------------------------------------------- contact sheets: 100 per sheet, labelled
const famLabel = { theme: 'Theme', clean: 'Clean-UI', cine: 'Cinematic', line: 'Line-Art' }
const order = [...kept].sort((p, q) => (FINISHES[p.f] === 'theme') - (FINISHES[q.f] === 'theme') || p.a.localeCompare(q.a))
const TW = 150, TH = 267, LB = 30, COLS = 10
for (let s = 0; s * 100 < order.length; s++) {
  const part = order.slice(s * 100, s * 100 + 100)
  const rows = Math.ceil(part.length / COLS)
  const cv = createCanvas(COLS * TW, 46 + rows * (TH + LB)), cx = cv.getContext('2d')
  cx.fillStyle = '#101012'; cx.fillRect(0, 0, cv.width, cv.height)
  cx.fillStyle = '#f2f2f0'; cx.font = 'bold 22px sans-serif'
  cx.fillText(`NLS Motion-Graphics-Bibliothek Â· Blatt ${s + 1} Â· Nr. ${s * 100 + 1}-${s * 100 + part.length} von ${order.length}`, 10, 31)
  for (const [k, e] of part.entries()) {
    const x = (k % COLS) * TW, y = 46 + Math.floor(k / COLS) * (TH + LB)
    try { const im = await loadImage(readFileSync(path.join(THUMBS, `${e.id}.jpg`))); cx.drawImage(im, x + 2, y, TW - 4, TH) } catch {}
    cx.fillStyle = '#f2f2f0'; cx.font = 'bold 11px sans-serif'
    cx.fillText(`${s * 100 + k + 1} ${e.a} Â· ${e.m}`, x + 3, y + TH + 12)
    cx.fillStyle = '#9a9a9e'; cx.font = '10px sans-serif'
    cx.fillText(`${famLabel[FINISHES[e.f]]}: ${e.f} Â· ${e.c}${e.x !== 'none' ? ' Â· ' + e.x : ''}`, x + 3, y + TH + 25)
  }
  writeFileSync(path.join(OUT, `blatt-${String(s + 1).padStart(2, '0')}.jpg`), await cv.encode('jpeg', 80))
}
say(`${Math.ceil(order.length / 100)} KontaktbÃ¶gen in ${OUT}`)
