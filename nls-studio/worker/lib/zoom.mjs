// The zoom budget (Benya 2026-11-25: "Er zoomt zu krass. Leichte Zooms manchmal sind ok. Er soll das im System komplett
// anpassen, dass er nicht so krass ranzoomt"; rule 29 in VIDEO-RULES.md).
//
// Every camera move that makes the picture bigger or smaller goes through here:
//   - the speaker footage (lib/refedit.mjs refZoom: the open, landings, punches, framings, the smooth track)
//   - the overlay of the designed scenes (lib/hfinsert.mjs: no fly into the scene any more, a cut or a dissolve)
//   - the camera inside every designed scene (a calm-camera script laid into the HyperFrames page: the scenes' zoom-throughs,
//     punch-throughs, key-element close-ups and 3D dollies are cut down to a barely visible drift)
// and the QA gate checks the plan of a video against it (checkZoom): at most 1.04x, every scale change takes at least 2 s,
// at most one light zoom per 15 s, no scene rendered without the calm camera, no fly-through scene.
// Pure except nothing; the script is a string the renderer puts into the page.

export const ZOOM_RULE = { max: 1.04, minDur: 2, every: 15, sceneFast: 0.012 }

// scenes whose content stands in a 3D space the camera flies through (words at depth -900 / -1800): with a calm camera
// they cannot show their content, so they are not picked (their calm variant comes from the style families)
export const FLY_THROUGH = new Set(['produkt', 'ablauf'])

const r3 = (x) => Math.round(x * 1000) / 1000

function rng(seed) {
  let s = (seed >>> 0) || 1
  return () => ((s = (Math.imul(s ^ (s >>> 15), 1 | s) + 0x6d2b79f5) >>> 0), (s >>> 8) / 16777216)
}

/**
 * Light zooms on the speaker for a package with zoom 'light': now and then a slow push to <= 1.03 (or back out) over
 * 2.4-3.2 s, sine.inOut, at most one per 15 s, never under a full-screen scene. Returns refZoom track segments covering
 * 0..dur without gaps (the track's value outside every segment would be 0).
 */
export function lightZooms({ dur, seed = 1, avoid = [], faces = [] } = {}) {
  if (!(dur > 0)) return []
  const rand = rng(seed ^ 0x2004)
  const free = (a, b) => !avoid.some(([x, y]) => a < y + 0.3 && b > x - 0.3)
  const segs = []
  let st = { t: 0, z: 1, ax: 0.5, ay: 0.45 }
  const hold = (to) => { if (to - st.t > 0.01) segs.push({ a: r3(st.t), b: r3(to), z0: st.z, z1: st.z, ax0: st.ax, ax1: st.ax, ay0: st.ay, ay1: st.ay, ease: 'sine.inOut' }); st = { ...st, t: to } }
  let t = 3 + rand() * 4
  while (t < dur - 3) {
    const d = 2.4 + rand() * 0.8
    if (free(t, t + d)) {
      const f = faces.reduce((best, x) => (!best || Math.abs(x.t - t) < Math.abs(best.t - t) ? x : best), null)
      const ax = Math.min(0.6, Math.max(0.4, f?.cx ?? 0.5))
      const ay = Math.min(0.5, Math.max(0.35, f?.cy ?? 0.42))
      hold(t)
      const z1 = st.z > 1.001 ? 1 : 1.025 + rand() * 0.005
      segs.push({ a: r3(t), b: r3(t + d), z0: st.z, z1: r3(z1), ax0: st.ax, ax1: ax, ay0: st.ay, ay1: ay, ease: 'sine.inOut' })
      st = { t: t + d, z: r3(z1), ax, ay }
      t += ZOOM_RULE.every + 1 + rand() * 6
    } else t += 1
  }
  hold(dur + 1)
  return segs
}

// ---- the speaker footage's zoom as a function of time (the same shapes as lib/refedit.mjs refZoomExpr)
const EASE = {
  'expo.out': (u) => 1 - Math.pow(2, -10 * u),
  'power2.inOut': (u) => (u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u)),
  'power3.out': (u) => 1 - Math.pow(1 - u, 3),
  'back.out': (u) => 1 + 2.4 * Math.pow(u - 1, 3) + 1.4 * Math.pow(u - 1, 2),
  'sine.inOut': (u) => 0.5 - 0.5 * Math.cos(Math.PI * u),
  'circ.out': (u) => Math.sqrt(1 - Math.pow(1 - u, 2)),
}
const clip = (v, a, b) => Math.min(b, Math.max(a, v))

/** The zoom factor of the speaker footage at time t (relative to the pass's constant base crop). */
export function footageZoomAt(t, { fps = 30, open = 'blur', landings = [], punches = [], frames = [], track = [], pushes = [], closeAt = null } = {}) {
  let O = 1
  if (open === 'blurin') O = 1 + 0.06 * (1 - clip(t / 0.1, 0, 1))
  else if (open === 'snap') O = 1 + 0.22 * Math.pow(1 - clip(t / 0.6, 0, 1), 4)
  else if (open === 'double') O = t < 0.35 ? 1.06 + 0.14 * Math.pow(1 - t / 0.35, 3) : t < 0.9 ? 1.06 : t < 1.2 ? 1 + 0.06 * Math.pow(1 - (t - 0.9) / 0.3, 3) : 1
  else if (open === 'out') { const u = clip(t / 1.883, 0, 1); O = 1 + 0.167 * (1 - EASE['power2.inOut'](u)) }
  let z = O
  landings.forEach((l, i) => {
    const at = typeof l === 'number' ? l : l.t
    const amp = (typeof l === 'number' ? i % 2 : l.kind === 'out') ? 0.045 : -0.025
    const d = 9 / fps
    if (t >= at && t <= at + d) { const u = (t - at) / d; z *= 1 + amp * (1 - u) * (1 - u) }
  })
  for (const p of punches) {
    if (t < p.a || t > p.b) continue
    const u = t - p.a
    if (p.kind === 'panL' || p.kind === 'panR') z *= 1 + p.amp
    else if (p.kind === 'push') z *= 1 + p.amp * u / (p.b - p.a)
    else if (p.kind === 'pull') { if (t <= Math.min(p.b, p.a + 0.5)) z *= 1 + p.amp * Math.pow(1 - u / 0.5, 2) }
    else z *= 1 + p.amp * (1 - Math.pow(1 - clip(u / (3 / fps), 0, 1), 2))
  }
  for (const f of frames) if (t >= f.a && t < f.b) z *= f.z * (1 + (f.ramp ?? 0) * (1 - Math.pow(2, -10 * clip((t - f.a) / 0.6, 0, 1)))) * (1 + (f.push ?? 0) * (t - f.a) / Math.max(0.01, f.b - f.a))
  if (track.length) {
    const g = track.find((s) => t >= s.a && t < s.b) ?? track.at(-1)
    const u = clip((t - g.a) / (g.b - g.a), 0, 1)
    z *= g.z0 + (g.z1 - g.z0) * (EASE[g.ease] ?? EASE['sine.inOut'])(u)
  }
  // the Storytelling pass's push / pull moves (lib/videofx.mjs planFx)
  for (const w of pushes) {
    if (t < w.a || t > w.b) continue
    const u = clip((t - w.a) / Math.max(1e-6, w.b - w.a), 0, 1)
    z *= w.peak ? 1 + (w.peak - 1) * Math.pow(Math.sin(Math.PI * u), 2) : w.z0 + (w.z1 - w.z0) * (w.ease === 'in' ? u * u : w.ease === 'out' ? 1 - (1 - u) * (1 - u) : u)
  }
  if (closeAt != null && t >= closeAt && t <= closeAt + 63 / fps) z *= 1.486
  return z
}

/**
 * The zoom moves of a plan: { footage: {open, landings, punches, frames, track, closeAt}, fly, scenes, dur }. A move is
 * a stretch where the scale keeps changing; each one reports its size (max/min over the move) and its duration.
 */
export function zoomMoves(footage, { dur, fps = 30 } = {}) {
  const dt = 1 / fps
  const moves = []
  let cur = null
  let prev = footageZoomAt(0, { fps, ...footage })
  let peak = prev
  for (let t = dt; t <= dur + 1e-9; t += dt) {
    const z = footageZoomAt(t, { fps, ...footage })
    peak = Math.max(peak, z)
    const moving = Math.abs(z - prev) > 2e-5
    if (moving && !cur) cur = { start: r3(t - dt), lo: Math.min(prev, z), hi: Math.max(prev, z) }
    if (cur) { cur.lo = Math.min(cur.lo, z); cur.hi = Math.max(cur.hi, z) }
    if (!moving && cur) { cur.end = r3(t - dt); moves.push(cur); cur = null }
    prev = z
  }
  if (cur) { cur.end = r3(dur); moves.push(cur) }
  return { moves: moves.map((m) => ({ ...m, size: r3(m.hi / m.lo), dur: r3(m.end - m.start) })), peak: r3(peak) }
}

/**
 * The gate's zoom check from the plan and the filter graph. plan = { footage, fly, scenes: [{ comp, start, calm, zmax }],
 * dur }. Returns { ok, reasons, moves, peak }.
 */
export function checkZoom(plan = {}, rule = ZOOM_RULE) {
  const dur = plan.dur ?? 0
  const reasons = []
  const { moves, peak } = zoomMoves(plan.footage ?? {}, { dur })
  // a move of less than 0.3 % is drift, not a zoom
  const real = moves.filter((m) => m.size > 1.003)
  if (peak > rule.max + 1e-3) reasons.push(`Zoom auf das Material bis ${peak.toFixed(3)}x (max ${rule.max})`)
  const fast = real.filter((m) => m.dur < rule.minDur - 1e-3)
  if (fast.length) reasons.push(`Schneller Zoom (unter ${rule.minDur} s): ${fast.slice(0, 4).map((m) => `${m.start}-${m.end} s ${m.size}x`).join(', ')}`)
  for (let i = 0; i < real.length; i++) {
    const near = real.filter((m) => m.start >= real[i].start && m.start < real[i].start + rule.every)
    if (near.length > 1) { reasons.push(`${near.length} Zooms innerhalb von ${rule.every} s ab ${real[i].start} s`); break }
  }
  if ((plan.footage?.whips ?? 0) > 0) reasons.push(`${plan.footage.whips} Whip-/Zoom-Übergänge`)
  if ((plan.fly ?? 0) > 0) reasons.push(`Kamerafahrt in die Grafik (${(1 + plan.fly).toFixed(2)}x)`)
  const loud = (plan.scenes ?? []).filter((s) => !s.calm || !(s.zmax <= rule.max + 1e-6))
  if (loud.length) reasons.push(`Szene ohne ruhige Kamera: ${loud.map((s) => `${s.comp}@${s.start}`).join(', ')}`)
  const fly = (plan.scenes ?? []).filter((s) => FLY_THROUGH.has(s.comp))
  if (fly.length) reasons.push(`Flug-Szene: ${fly.map((s) => `${s.comp}@${s.start}`).join(', ')}`)
  return { ok: !reasons.length, reasons, moves: real, peak }
}

/**
 * The calm camera, laid into the HyperFrames page right after GSAP (before any scene builds its timeline). It cuts the
 * camera of every designed scene down to the zoom budget without touching the scene files:
 *   - when a scene registers its timeline (window.__timelines[id] = tl), every tween on a camera layer (ids ending
 *     -zt / -cam / -bp / -world / -stage, classes cam / world / nk-bp / nk-world) is pulled towards the framing the layer
 *     holds through the middle of the scene: a scale or 3D dolly (z) faster than 2 s stays within `fast` of it, a slower
 *     one within `zmax`; the scene's zoom-throughs in and out, punch-throughs and dollies become a calm settle, the
 *     blur and the fade stay (a dissolve)
 *   - the keyframed camera rigs (lcounter & co, the n-scenes' kit) write "... scale(s) translate(x,y) scale(z)": the
 *     key-element close-up (the second scale and its pan) goes, the first scale stays under 1 + fast
 * Element animations (a stamp landing, a dial popping in) are not camera layers and stay as they are.
 */
export function calmCameraScript({ zmax = ZOOM_RULE.max, fast = ZOOM_RULE.sceneFast, minDur = ZOOM_RULE.minDur, persp = 1500 } = {}) {
  return `(function () {
  if (window.__nlsCalm) return;
  window.__nlsCalm = { zmax: ${zmax}, fast: ${fast}, scenes: [] };
  var ZM = ${zmax}, FA = ${fast}, MIN = ${minDur}, P = ${persp};
  var isCam = function (el) {
    if (!el || el.nodeType !== 1) return false;
    var id = el.id || "", c = " " + (el.getAttribute("class") || "") + " ";
    return /(-zt|-cam|-bp|-world|-stage)$/i.test(id) || / (cam|world|stage|nk-bp|nk-world) /.test(c);
  };
  var PROPS = ["scale", "scaleX", "scaleY", "z"];
  var band = function (k, v, rest, m) {
    if (typeof v !== "number") return v;
    if (k === "z") { var hi = P - (P - rest) / m, lo = P - (P - rest) * m; return Math.max(lo, Math.min(hi, v)); }
    return Math.max(rest / m, Math.min(rest * m, v));
  };
  var calm = function (tl) {
    if (!tl || typeof tl.getChildren !== "function") return;
    var kids = tl.getChildren(true, true, false), total = tl.duration() || 1, mid = 0.6 * total, byEl = new Map();
    kids.forEach(function (tw) {
      var els = tw.targets ? tw.targets() : [];
      if (!els.length || !els.every(isCam)) return;
      els.forEach(function (e) { if (!byEl.has(e)) byEl.set(e, []); byEl.get(e).push(tw); });
    });
    var n = 0;
    // the keyframed rigs write the camera's transform from an onUpdate on a plain object: after it, the rig's close-up goes
    kids.forEach(function (tw) {
      var v = tw.vars || {}, els = tw.targets ? tw.targets() : [];
      if (typeof v.onUpdate !== "function" || v.__nlsCalm || els.some(function (e) { return e && e.nodeType === 1; })) return;
      var orig = v.onUpdate;
      v.onUpdate = function () { var r = orig.apply(this, arguments); fixRigs(); return r; };
      v.__nlsCalm = true; n++;
    });
    byEl.forEach(function (tws) {
      tws.sort(function (a, b) { return a.startTime() - b.startTime(); });
      PROPS.forEach(function (k) {
        // the framing the layer holds through the middle of the scene: the last value set before 60 % of it
        var rest = k === "z" ? 0 : 1, seen = false;
        tws.forEach(function (tw) {
          if (tw.startTime() > mid) return;
          var v = tw.vars || {};
          if (v.runBackwards) { if (!seen && typeof v[k] === "number") { rest = k === "z" ? 0 : 1; } return; }
          if (typeof v[k] === "number") { rest = v[k]; seen = true; }
          else if (!seen && v.startAt && typeof v.startAt[k] === "number") rest = v.startAt[k];
        });
        tws.forEach(function (tw) {
          var v = tw.vars || {}, m = (tw.duration() >= MIN ? ZM : 1 + FA), hit = false;
          if (typeof v[k] === "number") { var a = band(k, v[k], rest, m); if (a !== v[k]) { v[k] = a; hit = true; } }
          if (v.startAt && typeof v.startAt[k] === "number") { var b = band(k, v.startAt[k], rest, m); if (b !== v.startAt[k]) { v.startAt[k] = b; hit = true; } }
          if (hit) { tw.invalidate(); n++; }
        });
      });
    });
    window.__nlsCalm.scenes.push(n);
  };
  var store = window.__timelines || {};
  for (var k in store) calm(store[k]);
  window.__timelines = new Proxy(store, { set: function (o, key, tl) { if (key !== "main") { try { calm(tl); } catch (e) {} } o[key] = tl; return true; } });
  var fixRigs = function () {
    var els = document.querySelectorAll('[id$="-bp"], .nk-bp');
    for (var i = 0; i < els.length; i++) {
      var v = els[i].style.transform, m = v && v.match(RIG2);
      if (m && !(Number(m[4]) === 1 && Number(m[2]) === 0 && Number(m[3]) === 0 && Number(m[1]) <= 1 + FA)) els[i].style.transform = v.slice(0, m.index) + "scale(" + Math.min(Number(m[1]), 1 + FA).toFixed(4) + ") translate(0px, 0px) scale(1)";
    }
  };
  // the keyframed rigs: "... scale(s) translate(xpx,ypx) scale(z)"
  var RIG = /scale\\(([-\\d.]+)\\) translate\\(([-\\d.]+)px,([-\\d.]+)px\\) scale\\(([-\\d.]+)\\)$/;
  var RIG2 = /scale\\(([-\\d.e]+)\\) translate\\(([-\\d.e]+)px, ?([-\\d.e]+)px\\) scale\\(([-\\d.e]+)\\)$/;
  var owner = Object.getPrototypeOf(document.documentElement.style), d = null;
  while (owner && !(d = Object.getOwnPropertyDescriptor(owner, "transform"))) owner = Object.getPrototypeOf(owner);
  if (d && d.set) Object.defineProperty(owner, "transform", { configurable: true, enumerable: d.enumerable, get: d.get, set: function (v) {
    if (typeof v === "string") { var m = v.match(RIG); if (m) v = v.slice(0, m.index) + "scale(" + Math.min(Number(m[1]), 1 + FA).toFixed(4) + ") translate(0px,0px) scale(1)"; }
    return d.set.call(this, v);
  } });
})();`
}

/** The vars every scene of a calm video gets (the scenes that read them keep their own camera inside the budget). */
export const calmVars = (vars = {}) => ({ ...vars, zmax: ZOOM_RULE.max })
