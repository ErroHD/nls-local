// Rule 29 (Benya 2026-11-25: "Er zoomt zu krass. Leichte Zooms manchmal sind ok."): the zoom budget and its gate check.
import { describe, expect, it } from 'vitest'
import { calmCameraScript, checkZoom, footageZoomAt, lightZooms, ZOOM_RULE, zoomMoves } from './zoom.mjs'
import { planFx } from './videofx.mjs'

const calmScenes = [{ comp: 'lcounter', start: 4, calm: true, zmax: 1.04 }, { comp: 'nwaage', start: 12, calm: true, zmax: 1.04 }]

describe('the gate checks the camera of the plan (rule 29)', () => {
  it('a still camera with calm scenes passes', () => {
    const r = checkZoom({ dur: 40, footage: { open: 'blur' }, fly: 0, scenes: calmScenes })
    expect(r.ok).toBe(true)
    expect(r.peak).toBe(1)
  })
  it('the old look fails: the zoomed blur-in open, punch-ins, the fly into the scene, a scene without the calm camera, a fly-through scene', () => {
    const r = checkZoom({ dur: 40, footage: { open: 'blurin', punches: [{ a: 10, b: 11, amp: 0.08, kind: 'punch' }] }, fly: 0.12, scenes: [{ comp: 'lcounter', start: 4 }, { comp: 'ablauf', start: 20, calm: true, zmax: 1.04 }] })
    expect(r.ok).toBe(false)
    const all = r.reasons.join(' | ')
    expect(all).toMatch(/Zoom auf das Material bis 1\.0[6-9]/)
    expect(all).toMatch(/Schneller Zoom/)
    expect(all).toMatch(/Kamerafahrt in die Grafik/)
    expect(all).toMatch(/Szene ohne ruhige Kamera: lcounter@4/)
    expect(all).toMatch(/Flug-Szene: ablauf@20/)
  })
  it('the old face track (pushes to 1.12) fails, two light zooms within 15 s fail', () => {
    const track = [{ a: 0, b: 5, z0: 1, z1: 1, ease: 'sine.inOut' }, { a: 5, b: 5.7, z0: 1, z1: 1.12, ease: 'expo.out' }, { a: 5.7, b: 41, z0: 1.12, z1: 1.12, ease: 'sine.inOut' }]
    expect(checkZoom({ dur: 40, footage: { open: 'blur', track }, scenes: [] }).ok).toBe(false)
    const two = [{ a: 0, b: 3, z0: 1, z1: 1 }, { a: 3, b: 6, z0: 1, z1: 1.03 }, { a: 6, b: 8, z0: 1.03, z1: 1.03 }, { a: 8, b: 11, z0: 1.03, z1: 1 }, { a: 11, b: 41, z0: 1, z1: 1 }]
    const r = checkZoom({ dur: 40, footage: { open: 'blur', track: two }, scenes: [] })
    expect(r.ok).toBe(false)
    expect(r.reasons.join()).toMatch(/2 Zooms innerhalb von 15 s/)
  })
  it('Storytelling: whips and punches of the video FX pass fail, its light pushes pass', () => {
    expect(checkZoom({ dur: 30, footage: { open: 'none', whips: 2 }, scenes: [] }).reasons.join()).toMatch(/Whip/)
    expect(checkZoom({ dur: 30, footage: { open: 'none', pushes: [{ a: 4, b: 8, z0: 1, z1: 1.03, ease: 'in' }] }, scenes: [] }).ok).toBe(true)
    expect(checkZoom({ dur: 30, footage: { open: 'none', pushes: [{ a: 4, b: 5, z0: 1, z1: 1.07, ease: 'in' }] }, scenes: [] }).ok).toBe(false)
  })
})

describe('light zooms on the speaker: now and then, slow, small', () => {
  for (const seed of [1, 7, 42, 99, 1234]) {
    it(`seed ${seed}: at most 1.04, each over 2 s or more, at most one per 15 s, the track covers the whole video`, () => {
      const dur = 75
      const avoid = [[10, 13], [30, 33.5], [50, 52]]
      const track = lightZooms({ dur, seed, avoid })
      expect(track[0].a).toBe(0)
      for (let i = 1; i < track.length; i++) expect(track[i].a).toBeCloseTo(track[i - 1].b, 3)
      expect(track.at(-1).b).toBeGreaterThan(dur)
      const r = checkZoom({ dur, footage: { open: 'blur', track }, scenes: [] })
      expect(r.reasons).toEqual([])
      expect(r.moves.length).toBeGreaterThanOrEqual(2)
      // never under a full-screen scene
      for (const m of r.moves) for (const [a, b] of avoid) expect(m.start < b && m.end > a).toBe(false)
    })
  }
  it('footageZoomAt follows the track and the open', () => {
    expect(footageZoomAt(0.02, { open: 'blurin' })).toBeGreaterThan(1.04)
    expect(footageZoomAt(0.02, { open: 'blur' })).toBe(1)
    const { peak } = zoomMoves({ open: 'out' }, { dur: 5 })
    expect(peak).toBeGreaterThan(1.15)
  })
})

describe('Storytelling video FX under the budget (lib/videofx.mjs planFx)', () => {
  const cuts = Array.from({ length: 14 }, (_, i) => 2.2 * (i + 1))
  const events = [{ t: 3, kind: 'hit' }, { t: 9, kind: 'giant' }, { t: 20, kind: 'hit' }]
  it('without the budget it punches, whips and pushes on every shot (the old look)', () => {
    const p = planFx({ duration: 34, cuts, detectedCuts: cuts, events, whipStyle: 'zoom', seed: 3 })
    expect(p.punches.length + p.whips.length).toBeGreaterThan(0)
  })
  it('with the budget: no punch, no whip, light pushes at most every 15 s, each over 2 s and under 1.04', () => {
    const p = planFx({ duration: 34, cuts, detectedCuts: cuts, events, whipStyle: 'zoom', seed: 3, budget: ZOOM_RULE })
    expect(p.punches).toEqual([])
    expect(p.whips).toEqual([])
    const r = checkZoom({ dur: 34, footage: { open: 'none', pushes: p.pushes, whips: p.whips.length }, scenes: [] })
    expect(r.reasons).toEqual([])
  })
})

// a tiny stand-in for the page: elements, a timeline of tweens, a style object with a transform accessor
function page() {
  class Style { set transform(v) { this._t = v } get transform() { return this._t } }
  const rigs = []
  const document = { documentElement: { style: new Style() }, querySelectorAll: () => rigs }
  const el = (id, cls = '') => ({ nodeType: 1, id, getAttribute: (k) => (k === 'class' ? cls : null) })
  const tween = (target, vars, start, dur) => ({ targets: () => [target], vars, startTime: () => start, duration: () => dur, invalidate() { this.inv = (this.inv ?? 0) + 1 } })
  const window = {}
  new Function('window', 'document', calmCameraScript())(window, document)
  return { window, document, el, tween, Style, rigs }
}

describe('the calm camera in the HyperFrames page', () => {
  it('pulls the zoom-throughs and dollies of camera layers to the framing they hold; element animations stay', () => {
    const { window, el, tween } = page()
    const zt = el('produkt-zt'), cam = el('us-cam', 'cam'), stamp = el('ls-stamp')
    const tws = [
      tween(zt, { scale: 1, startAt: { scale: 1.2 } }, 0, 0.3), // zoom-through in
      tween(zt, { scale: 1.25 }, 2.78, 0.22), // zoom-through out
      tween(cam, { z: 330, startAt: { z: 1000 } }, 0, 1.3), // dolly in
      tween(cam, { z: 290 }, 1.3, 1.7), // settle
      tween(stamp, { scale: 1, startAt: { scale: 1.6 } }, 1, 0.13), // the stamp lands: an element, not the camera
    ]
    const tl = { getChildren: () => tws, duration: () => 3 }
    window.__timelines.lstamp = tl
    expect(tws[0].vars.startAt.scale).toBeCloseTo(1.012, 3)
    expect(tws[1].vars.scale).toBeCloseTo(1.012, 3)
    // the layer holds z = 290 through the middle (its designed framing stays); the dolly from 1000 starts within 1.2 %
    // of that size
    const size = (z) => 1500 / (1500 - z)
    expect(tws[3].vars.z).toBe(290)
    expect(size(tws[2].vars.startAt.z) / size(290)).toBeLessThanOrEqual(1.0121)
    expect(size(tws[2].vars.z) / size(290)).toBeLessThanOrEqual(1.0121)
    expect(tws[4].vars.startAt.scale).toBe(1.6)
    expect(tws[0].inv).toBe(1)
  })
  it('the keyframed rigs lose their close-up', () => {
    const { document } = page()
    document.documentElement.style.transform = 'translate3d(1px,2px,0) rotateX(1deg) rotateY(2deg) rotateZ(0deg) scale(1.1600) translate(-12.5px,40.1px) scale(1.3200)'
    expect(document.documentElement.style.transform).toBe('translate3d(1px,2px,0) rotateX(1deg) rotateY(2deg) rotateZ(0deg) scale(1.0120) translate(0px,0px) scale(1)')
    document.documentElement.style.transform = 'translate(0px, 0px) scale(1.4, 1.4)'
    expect(document.documentElement.style.transform).toBe('translate(0px, 0px) scale(1.4, 1.4)')
  })
  it('the rigs that write the camera from an onUpdate (Chrome keeps the style setter) lose their close-up after each update', () => {
    const { window, tween, rigs } = page()
    const bp = { style: { transform: '' } }
    rigs.push(bp)
    const cs = { t: 0 }
    const rig = tween(cs, { t: 3, onUpdate: () => { bp.style.transform = 'translate3d(0px, 0px, 0px) rotateZ(0deg) scale(1.16) translate(-12.5px, 40.1px) scale(1.32)' } }, 0, 3)
    window.__timelines.lcounter = { getChildren: () => [rig], duration: () => 3 }
    rig.vars.onUpdate()
    expect(bp.style.transform).toBe('translate3d(0px, 0px, 0px) rotateZ(0deg) scale(1.0120) translate(0px, 0px) scale(1)')
  })
})
