// Owner rule (2026-11-29): never a background behind text. No highlight box, band or pill exists just to sit behind a
// word; emphasis is colour, weight or the serif accent. UI cards as objects are fine: a filled element only counts when
// it hugs the text (its area <= 2.2x the text's box). Used by nobox.test.mjs over every composition and by the library
// generator (mograph/library/generate.mjs).
import { readdirSync } from 'node:fs'
import path from 'node:path'
import { MOGRAPH, seek } from './dpage.mjs'
import { EXAMPLES, kindOf } from './mgdesign.mjs'
import { themeVars } from './mgtheme.mjs'

/** Every composition file (the library scenes need their own variables and are checked by the generator). */
export const COMPOSITIONS = readdirSync(path.join(MOGRAPH, 'compositions')).filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5)).filter((c) => !['mglib', 'mgseq', 'mgtpl'].includes(c))

const STATEMENT = { phrases: [['du kannst nicht anders', 0.05]], words: [['du', 0.2, 0], ['kannst', 0.45, 0], ['nicht', 0.7, 0], ['anders', 0.9, 0]], hi: ['kannst'], word: 'kannst', title: 'Kommentiere', text: 'du kannst nicht anders', key: 'kannst', lead: 'du', label: 'Letzte 30 Tage' }
/** Example variables of a composition: its kind's planner example, else a statement that names a key word. */
export function exampleVars(comp) {
  const k = kindOf(comp)
  return { ...STATEMENT, ...(k ? EXAMPLES[k] : {}), dur: 3 }
}

/** The texts with a filled box hugging them, in the page now: [{ text, by }]. */
export const boxedTexts = (page, id) => page.evaluate((id) => {
  const root = document.getElementById(id)
  if (!root) return []
  const out = []
  const op = (e) => { let o = 1; for (let n = e; n && n !== root.parentElement; n = n.parentElement) o *= Number(getComputedStyle(n).opacity); return o }
  for (const e of root.querySelectorAll('*')) {
    if (e.closest('[data-deco]') || e.closest('svg')) continue
    const own = [...e.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()).map((n) => n.textContent.trim()).join(' ')
    if (!own || op(e) < 0.5) continue
    const r = e.getBoundingClientRect()
    if (r.width < 2 || r.height < 2) continue
    for (let n = e; n && n !== root; n = n.parentElement) {
      const cs = getComputedStyle(n)
      if (cs.backgroundClip === 'text' || cs.webkitBackgroundClip === 'text') break
      const filled = (cs.backgroundColor && !/rgba\(.*,\s*0\)|transparent/.test(cs.backgroundColor)) || /gradient|url\(/.test(cs.backgroundImage)
      if (!filled) continue
      const q = n.getBoundingClientRect()
      if (q.width * q.height <= 2.2 * r.width * r.height) out.push({ text: own.slice(0, 40), by: (n.className && String(n.className)) || n.tagName })
      break
    }
    // a separate filled shape laid under the word (a marker block, an svg rect): it overlaps most of the text and is
    // not much bigger than it
    for (const f of root.querySelectorAll('div,span,rect,path')) {
      if (f === e || f.contains(e) || e.contains(f) || f.closest('[data-deco]') || op(f) < 0.5) continue
      const cs = getComputedStyle(f)
      const svgFill = f instanceof SVGElement && cs.fill && cs.fill !== 'none' && !/rgba\(.*,\s*0\)/.test(cs.fill) && Number(cs.fillOpacity) > 0.3
      const boxFill = !(f instanceof SVGElement) && ((cs.backgroundColor && !/rgba\(.*,\s*0\)|transparent/.test(cs.backgroundColor)) || /gradient/.test(cs.backgroundImage))
      if (!svgFill && !boxFill) continue
      const q = f.getBoundingClientRect()
      const ix = Math.min(q.right, r.right) - Math.max(q.left, r.left), iy = Math.min(q.bottom, r.bottom) - Math.max(q.top, r.top)
      if (ix <= 0 || iy <= 0) continue
      if ((ix * iy) / (r.width * r.height) > 0.5 && q.width * q.height <= 3 * r.width * r.height) { out.push({ text: own.slice(0, 40), by: 'unter: ' + ((f.className && String(f.className.baseVal ?? f.className)) || f.tagName) }); break }
    }
  }
  return out
}, id)

/** The violations of one composition over its run (60 % and the end), in a theme. */
export async function checkNoBox(L, comp, { theme = { palette: 'red', stage: 'black', font: 'montserrat', stroke: 'medium', glow: false }, dur = 3 } = {}) {
  const page = await L.open(comp, { ...exampleVars(comp), ...themeVars(theme), cam: 1 }, { W: 540, H: 960, dur })
  const bad = []
  try {
    for (const t of [dur * 0.6, dur - 0.3]) {
      await seek(page, t)
      for (const b of await boxedTexts(page, comp)) bad.push(`${comp} @${t.toFixed(1)}: "${b.text}" (${b.by})`)
    }
  } finally {
    await page.close()
  }
  return [...new Set(bad)]
}
