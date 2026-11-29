// One-pass finish of a Just cut (speed, 2026-11-28): the zoom on the speaker, the captions, the HyperFrames scenes,
// the on-screen UI cards and the reference transitions used to be five ffmpeg passes, each one decoding and
// encoding the whole video again (zoom, composite, 3D overlay, UI overlay, transitions). Here they are one filter
// graph inside the caption composite (lib/motion.mjs compositeArgs): the same filters in the same order, so the
// picture is the same, minus four generations of encoding. The HyperFrames scenes do not depend on the video, so
// they render while Chrome captures the captions.
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { blankWindows, hfOverlayFilter, renderHf, splitMask, uiOverlayFilter } from './hfinsert.mjs'
import { refPostFilter, refZoomFilter } from './refedit.mjs'

const execFileP = promisify(execFile)

/** NLS_ONE_PASS=0 brings back the separate passes (zoom, composite, 3D overlay, UI overlay, transitions). */
export const onePass = (env = process.env) => env.NLS_ONE_PASS !== '0'

/** The gradient the UI pass blurs and darkens under a card (white at the bottom), as overlayUi draws it. */
async function uiGradient(file, { width, height }) {
  const h0 = Math.round(height * 0.6) & ~1
  await execFileP('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', `color=c=white:s=${width}x${h0}:d=0.04`, '-vf', `format=gray,geq=lum='clip(Y/(H*0.4),0,1)*255'`, '-frames:v', '1', file])
  return file
}

/**
 * One layer, tried twice (a browser that crashed, a slow first start of HyperFrames). Returns its result, or null after
 * the second failure with the reason pushed to `issues` (the worker says it in the delivery message: cloud Just Cut
 * 2026-11-28 went out without graphics and nobody was told).
 */
export async function twice(what, fn, { log = () => {}, issues = [], pauseMs = 3000 } = {}) {
  for (let i = 1; i <= 2; i++) {
    try {
      return await fn()
    } catch (e) {
      const why = String(e?.message ?? e).replace(/\s+/g, ' ').slice(0, 300)
      log(`  ${what} fehlgeschlagen (Versuch ${i} von 2): ${why}`)
      if (i === 2) { issues.push(`${what}: ${why.slice(0, 160)}`); return null }
      await new Promise((res) => setTimeout(res, pauseMs))
    }
  }
  return null
}

/**
 * Renders the full-screen scenes and the UI cards (each a HyperFrames pass of its own, as before) and the stills the
 * overlays need. Never throws: a layer is tried twice, one that still fails is left out, logged and named in
 * `issues`. A scene pass where every scene rendered as nothing but stage colour counts as failed.
 * Returns { full: { clip, mask, inserts } | null, ui: { clip, grad, inserts } | null, issues: [] }.
 */
export async function renderLayers({ fullIns, uiIns, width, height, tmpDir, tag, log = () => {}, temps = [], pauseMs = 3000 }) {
  const out = { full: null, ui: null, issues: [] }
  const t0 = performance.now()
  if (fullIns.length) {
    out.full = await twice('Motion Graphics (HyperFrames)', async () => {
      const clip = await renderHf(fullIns, { width, height, tmpDir, tag, log })
      temps.push(clip)
      // gate (customer test 2026-11-28): a scene window that rendered as nothing but stage colour is reported
      const blank = await blankWindows(clip, fullIns, { width, height }).catch(() => [])
      if (blank.length) log(`  WARNUNG leere Grafik: ${blank.map((x) => `${x.comp}@${x.start}`).join(', ')}`)
      if (blank.length === fullIns.length) throw new Error(`alle ${blank.length} Grafiken leer gerendert (nur Bühnenfarbe)`)
      const mask = fullIns.some((x) => x.comp === 'splitword') ? await splitMask(`${tmpDir}/${tag}-mask.png`, { width, height }) : null
      if (mask) temps.push(mask)
      log(`  3D-Grafiken: ${fullIns.map((x) => `${x.comp}@${x.start}`).join(', ')} ⏱ ${((performance.now() - t0) / 1000).toFixed(1)} s`)
      return { clip, mask, inserts: fullIns }
    }, { log, issues: out.issues, pauseMs })
  }
  if (uiIns.length) {
    const tU = performance.now()
    out.ui = await twice('UI-Karten (HyperFrames)', async () => {
      const clip = await renderHf(uiIns, { width, height, tmpDir, tag: `${tag}-ui`, log, alpha: true })
      temps.push(clip)
      const grad = await uiGradient(`${tmpDir}/${tag}-grad.png`, { width, height })
      temps.push(grad)
      log(`  UI-Karten: ${uiIns.map((x) => `${x.vars?.mode}@${x.start}`).join(', ')} ⏱ ${((performance.now() - tU) / 1000).toFixed(1)} s`)
      return { clip, grad, inserts: uiIns }
    }, { log, issues: out.issues, pauseMs })
  }
  return out
}

/**
 * The base filter of the composite: the zoom track on the speaker footage ([0:v] -> [base]); null without one.
 */
export function zoomBase(zoom) {
  return zoom ? () => `[0:v]${refZoomFilter(zoom)}[base]` : null
}

/**
 * The finishing part of the composite, from [fin_in] to [fin_out]: `grain` (a chain on the finished captions, as
 * the Just cut final filter), the full-screen scenes, the UI cards, then the transitions (refPostFilter). `layers` from renderLayers; `post` the refPost options (null = none). Returns { finalFilter,
 * extraInputs, audioPad } for renderMotion / compositeArgs: the inputs follow the segments and sounds, so the
 * filter takes their first index.
 */
export function finishGraph({ layers, width, height, hard = true, post = null, grain = 'null' }) {
  const extraInputs = []
  let k = 0
  const idx = {}
  if (layers?.full) {
    idx.full = k++
    extraInputs.push(['-i', layers.full.clip])
    if (layers.full.mask) {
      idx.mask = k++
      extraInputs.push(['-loop', '1', '-i', layers.full.mask])
    }
  }
  if (layers?.ui) {
    idx.ui = k++
    extraInputs.push(['-i', layers.ui.clip])
    idx.grad = k++
    extraInputs.push(['-loop', '1', '-i', layers.ui.grad])
  }
  const finalFilter = (ei) => {
    const parts = [`[fin_in]${grain || 'null'}[op0]`]
    let last = 'op0'
    if (layers?.full) {
      parts.push(hfOverlayFilter(layers.full.inserts, { width, height, hard, video: last, clip: ei + idx.full, maskInput: idx.mask != null ? ei + idx.mask : 0, prefix: 'hf', out: 'op1' }))
      last = 'op1'
    }
    if (layers?.ui) {
      parts.push(uiOverlayFilter(layers.ui.inserts, { width, height, video: last, clip: ei + idx.ui, grad: ei + idx.grad, prefix: 'ui', out: 'op2' }))
      last = 'op2'
    }
    parts.push(`[${last}]${post ? refPostFilter(post) : 'null'}[fin_out]`)
    return parts.join(';')
  }
  // no black frames at the end any more (refPostFilter, owner 2026-11-24): the sound is not padded either
  const audioPad = 0
  return { finalFilter, extraInputs, audioPad }
}
