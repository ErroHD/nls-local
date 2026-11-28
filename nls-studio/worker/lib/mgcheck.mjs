// The quality gate of a motion-graphic scene in headless Chrome (lib/dpage.mjs, the engine HyperFrames renders with,
// the theme's real fonts). Used by mgdesign.test.mjs and local/tools/variants-check.mjs. A list of problems, empty = ok:
//   - no script error, camera never above 1.04;
//   - content within 0.3 s and on every sampled frame after (customer test 2026-11-28: windows of only stage colour);
//   - every text inside 10-90 % of the width and inside the frame; no two shown texts on top of each other;
//   - fully shown text >= 4.5:1 against the stage or the plate it sits on.
import { inked, seek, textBoxes } from './dpage.mjs'
import { themeVars } from './mgtheme.mjs'

/** Content pixels a frame needs (1080 x 1920; an empty stage measures 0, a single short word flying in ~2500). */
export const MIN_INK = 1500

/**
 * `layoutAt: 'last'` judges text layout only on the last sampled frame and skips the contrast measure: for the older
 * scenes with a camera ride (lcurve rides the curve head at 2x, jkinetic pushes in) whose text leaves the frame on purpose
 * mid-move, and whose text fills (gradients, blend modes) the contrast measure cannot read. Content is judged everywhere.
 */
export async function checkScene(L, comp, vars, theme, { W = 1080, H = 1920, dur = 3, times = null, layoutAt = 'all' } = {}) {
  const tv = themeVars(theme)
  if (!tv.bg) return [`${comp}: theme ${theme.palette}/${theme.stage} is not an allowed pair (mgtheme CONSTRAINTS)`]
  const page = await L.open(comp, { ...vars, ...tv, cam: vars.cam ?? 2 }, { W, H, dur })
  const tag = `${comp} ${theme.font}/${theme.palette}/${theme.stage} ${W}x${H}`
  const bad = []
  const S = (W * H) / (1080 * 1920)
  try {
    if (page.dkErrors.length) bad.push(`errors: ${page.dkErrors.join(' | ')}`)
    const cam = await page.evaluate((c) => Number(document.getElementById(c)?.dataset.dkCam || 1), comp)
    if (!(cam <= 1.04)) bad.push(`camera ${cam}`)
    const ts = times ?? [0.3, ...Array.from({ length: Math.floor((dur - 0.55) / 0.5) }, (_, k) => 0.8 + k * 0.5), dur - 0.25]
    for (const t of ts) {
      await seek(page, t)
      const ink = await inked(page, [tv.ink, tv.accent, tv.accent2])
      if (ink < MIN_INK * S) bad.push(`t=${t.toFixed(2)} empty stage (${ink} ink px)`)
      if (layoutAt === 'last' && t !== ts.at(-1)) continue
      const boxes = await textBoxes(page)
      for (const b of boxes) {
        if (b.x0 < 0.1 * W - 1 || b.x1 > 0.9 * W + 1) bad.push(`t=${t.toFixed(2)} "${b.text}" x ${Math.round(b.x0)}-${Math.round(b.x1)}`)
        if (b.y0 < 0.02 * H || b.y1 > 0.98 * H) bad.push(`t=${t.toFixed(2)} "${b.text}" y ${Math.round(b.y0)}-${Math.round(b.y1)}`)
        if (layoutAt === 'all' && b.opacity >= 0.95 && b.contrast < 4.5) bad.push(`t=${t.toFixed(2)} "${b.text}" contrast ${b.contrast.toFixed(2)}`)
      }
      // overlap: two shown texts (neither inside the other) sharing more than 12 % of the smaller box
      const on = boxes.filter((b) => b.opacity >= 0.95)
      for (let i = 0; i < on.length; i++) for (let j = i + 1; j < on.length; j++) {
        const a = on[i], b = on[j]
        if (a.inside.includes(boxes.indexOf(b))) continue
        const ix = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), iy = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0)
        if (ix <= 0 || iy <= 0) continue
        const small = Math.min((a.x1 - a.x0) * (a.y1 - a.y0), (b.x1 - b.x0) * (b.y1 - b.y0))
        if ((ix * iy) / small > 0.12) bad.push(`t=${t.toFixed(2)} overlap "${a.text}" / "${b.text}"`)
      }
    }
  } finally {
    await page.close()
  }
  return [...new Set(bad)].map((b) => `${tag}: ${b}`)
}
