/* ref-t: 1:1 rebuilds of the sound-design references T1 (Pinterest promo, SFX only) and T2
   (sound-design promo with voice), measured frame by frame (docs/video-style/specs/T1.md, T2.md,
   rebuild notes in docs/video-style/rebuild/t.md). Every pose is a pure function of t.

   T1  tLine     glow words: red flash + glow fading to black, optional ticker camera (strip moves
                 to centre one word per step) and optional rise-in with a damped bounce
       tPill     card collapses to a red line, line opens into a pill, letters rise in, gloss sweep,
                 sink exit
       tMark     red dot draws a monogram stroke, glow grows into a red disc that fills the frame,
                 white iris opens
   T2  tFly      glow fly-in of a word from the top left (cyan -> blue), small raised second word
       tReveal   words stand sharp, the last word arrives as a cyan blur offset up/down, sharp in 130 ms
       tPop      icon pop with overshoot and soft glow (folders, hand), optional cursor
       tFinder   window slides in from the left, folders pop one by one (145 ms chain)
       tCycler   list cycler over the blurred window: folder swaps colour, label types per char
       tBrand    logo build: badge + wordmark, letters land one by one, last one as raised blur
   Background: full-frame designs draw their own paper (s.bg, default white); s.bg = false draws
   over the footage. Motion blur: N copies at sub-frame times, added with plus-lighter in an
   isolated group (= After Effects' accumulation blur, 180 degree shutter at 29.97 fps). */
;(function () {
  const { reg } = window.SC
  const SHUT = 0.5 / 29.97
  const hex = (h) => [1, 3, 5].map((i) => parseInt(String(h).slice(i, i + 2), 16))
  const rgba = (a, o = 1) => `rgba(${a.map((v) => Math.round(M.clamp(v, 0, 255))).join(',')},${M.f(M.clamp(o), 4)})`
  const mixA = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u)
  const bz = {}
  const BZ = (a, b, c, d) => (bz[[a, b, c, d].join()] ||= M.bez(a, b, c, d))
  const words = (arr) =>
    (arr || [])
      .map((w) => (Array.isArray(w) ? { text: w[0], t: w[1] } : w))
      .filter((w) => w && String(w.text || '').trim())
      .map((w) => ({ ...w, text: M.clean(w.text), t: Number(w.t) }))
  const INTER = (px, wt = 700, opsz = 32) => `font-family:'NInter',system-ui,sans-serif;font-weight:${wt};font-variation-settings:'opsz' ${opsz};font-size:${px}px;line-height:1;white-space:pre;`
  const ABS = 'position:absolute;left:0;top:0;'

  /** accumulation motion blur: n copies of the same html, each posed at its own sub-frame time.
      The weight 1/n goes into the paint colour's alpha (prop 'color' for text, 'background' for
      shapes): with plus-lighter that sums to the exact colour (element opacity would round each
      copy and shift #E90004 to #F3020F at n = 12). */
  const blurStack = (c, parent, html, css, n = 12, prop = 'color') => {
    const g = c.el('div', null, null, parent, ABS + 'isolation:isolate')
    const cl = Array.from({ length: n }, () => c.el('div', null, html, g, ABS + css + 'mix-blend-mode:plus-lighter;will-change:transform'))
    return {
      g,
      cl,
      /** fn(dt) -> { x, y, s?, rgb: [r,g,b], o? }; moving = the samples differ by more than eps px */
      pose(fn, eps = 0.5) {
        const a = fn(-SHUT / 2), b = fn(SHUT / 2)
        const moving = Math.hypot(a.x - b.x, a.y - b.y) > eps || Math.abs((a.s ?? 1) - (b.s ?? 1)) > 0.004
        const m = moving ? n : 1
        for (let j = 0; j < n; j++) {
          const e = cl[j]
          if (j >= m) {
            e.style.display = 'none'
            continue
          }
          const st = m === 1 ? fn(0) : fn((j / (m - 1) - 0.5) * SHUT)
          if (!st || (st.o ?? 1) <= 0) {
            e.style.display = 'none'
            continue
          }
          e.style.display = ''
          e.style.transform = `translate(${M.f(st.x, 2)}px,${M.f(st.y, 2)}px)` + (st.s != null && st.s !== 1 ? ` scale(${M.f(st.s, 4)})` : '')
          e.style[prop] = rgba(st.rgb || [0, 0, 0], (st.o ?? 1) / m)
        }
      },
    }
  }

  /* ------------------------------------------------------------------ T1: tLine ------------------
     Measured on T1 (29.97 fps, 1080p units):
     - Inter Bold opsz 32: 82 px in the ticker / "meet", 92.5 px for "Pinterest", "Find it" ...;
       word spacing -0.075 em (ink gaps 13-25 px); final ink #000.
     - entrance: hard cut-on in red #E90004 with a glow #E60023 = glyph blur sigma 8.9 px a .48
       + sigma 35 px a 1.12 + a stadium around the ink box (pad 109 px) blurred sigma 61 px a .16
       (fit rms 1.4/255). Colour and glow fade together: hold `hold` s (ticker 83 ms, rise words 0),
       then u falls linearly to 0 at 0.433 s; ink = black + (red - black) * u^0.75 (fits the sRGB
       curve of all words).
     - ticker camera: the strip moves to centre one word per step; steps every 0.21 s, each a
       0.421 s cubic-bezier(.716,.001,.055,.946) (fit rms 0.08 % W over 46 frames); first step
       69 ms after the first word, later steps never more than 87 ms before their word.
     - rise: from +7.7 % H below at -59 % H/s for 78 ms, then a damped bounce
       (5.07/s, 12.3 rad/s): top -2.0 % H at +233 ms, back +0.6 % H at +480 ms (fit rms 0.06 % H).
     - motion blur on every move (copies over a 180 degree shutter). */
  const RED = hex('#e90004')
  const GLOW = hex('#e60023')
  const RISE = { from: 83, v: -640.9, ts: 0.0781, d: 5.065, w: 12.32 }
  const riseOff = (tau, R) => {
    if (tau <= R.ts) return R.from + R.v * Math.max(0, tau)
    const a = R.from + R.v * R.ts, b = (R.v + R.d * a) / R.w, q = tau - R.ts
    return Math.exp(-R.d * q) * (a * Math.cos(R.w * q) + b * Math.sin(R.w * q))
  }
  const TICK = { cad: 0.21, dur: 0.421, lead: 0.069, pre: 0.087, look: 0.1, ease: [0.716, 0.001, 0.055, 0.946] }

  /** glow word element: halo stadium + glyph glow + motion-blurred ink copies */
  const glowWord = (c, parent, text, F, o = {}) => {
    const w = c.el('div', null, null, parent, ABS)
    const halo = c.el('div', null, null, w, ABS + `background:rgb(${GLOW.join(',')});border-radius:9999px;will-change:opacity`)
    const glyph = c.el('div', null, M.esc(text), w, ABS + INTER(F, o.wt, o.opsz) + 'color:transparent')
    const ink = blurStack(c, w, M.esc(text), INTER(F, o.wt, o.opsz), o.samples || 12)
    return { w, halo, glyph, ink }
  }
  /** ink box of a word relative to its layout box (Inter metrics, 1 em = F) */
  const inkBox = (text, F, lw, baseY) => {
    const asc = /[A-Zbdfhkl0-9]/.test(text) ? 0.757 : /[ti]/.test(text) ? 0.66 : 0.55
    const desc = /[gjpqy]/.test(text) ? 0.215 : 0
    return { x0: 0.02 * F, x1: lw - 0.02 * F, y0: baseY - asc * F, y1: baseY + desc * F }
  }

  /** plain paper under a full-frame sequence (covers the gaps between the designed scenes) */
  reg('tPaper', (s, c) => {
    c.out = 0
    c.el('div', 'bg', null, c.root, `background:${s.bg || '#ffffff'}`)
    return () => {}
  })

  reg('tLine', (s, c) => {
    c.out = 0 // hard cuts in and out (T1 never fades a word line)
    const F = s.size || 82
    if (s.bg !== false) c.el('div', 'bg', null, c.root, `background:${s.bg || '#ffffff'}`)
    const ws = words(s.words)
    if (!ws.length) return () => {}
    const sc = F / 82
    // layout: the real line with every word as a span, so kerning-free word positions are exact
    const meas = c.el('div', null, null, c.root, ABS + INTER(F, s.wt, s.opsz) + `visibility:hidden;word-spacing:${s.ws ?? -0.075}em`)
    const sp = ws.map((w, i) => {
      const e = c.el('span', null, M.esc(w.text), meas)
      if (i < ws.length - 1) meas.append(' ')
      return e
    })
    const bl = c.el('span', null, null, meas, 'display:inline-block;width:0;height:0;vertical-align:baseline')
    const L = sp.map((e) => ({ x: e.offsetLeft, w: e.offsetWidth }))
    const baseY = bl.offsetTop
    meas.remove()
    const lineW = L[L.length - 1].x + L[L.length - 1].w - L[0].x
    const cx = c.W * (0.5 + (s.cx ?? 0.0042))
    const baseline = c.H * (s.y ?? 0.5214) // T1 E1: baseline at 52.14 % H
    const top = baseline - baseY
    const hold = s.hold ?? 0.083, fade = s.fade ?? 0.433
    const R = s.rise ? { ...RISE, ...(typeof s.rise === 'object' ? s.rise : {}) } : null
    if (R && F !== 92 && !(typeof s.rise === 'object' && s.rise.from)) {
      // RISE was measured on 92 px words: travel scales with the type size
      R.from *= F / 92
      R.v *= F / 92
    }
    // static anchor for phrase mode: centred line or right edge at s.right (fraction of W)
    let x0 = cx - lineW / 2 - L[0].x
    if (Number.isFinite(s.right)) x0 = c.W * s.right - (L[L.length - 1].x + L[L.length - 1].w)
    // ticker camera
    const tk = s.ticker ? { ...TICK, ...(typeof s.ticker === 'object' ? s.ticker : {}) } : null
    let moves = []
    let X0 = x0
    if (tk) {
      const ctr = (k) => L[k].x + L[k].w / 2
      X0 = cx + c.W * (s.from ?? 0.2231) - ctr(0)
      const T = (k) => cx - ctr(k)
      const n = ws.length
      let S = ws[0].t + tk.lead
      if (tk.step === 'last') {
        let k = -1
        while (k < n - 1) {
          let j = k + 1
          while (j + 1 < n && ws[j + 1].t <= S + tk.look) j++
          moves.push({ S, k: j })
          k = j
          if (k < n - 1) S = Math.max(S + tk.cad, ws[k + 1].t - tk.pre)
        }
      } else {
        for (let k = 0; k < n; k++) {
          if (k > 0) S = Math.max(S + tk.cad, ws[k].t - tk.pre)
          moves.push({ S, k })
        }
      }
      let prev = X0
      moves = moves.map((m) => {
        const to = T(m.k)
        const r = { S: m.S, d: to - prev }
        prev = to
        return r
      })
    }
    const E = tk ? BZ(...tk.ease) : null
    const strip = (t) => {
      if (!tk) return x0
      let X = X0
      for (const m of moves) X += m.d * E((t - m.S) / tk.dur)
      return X
    }
    const els = ws.map((w, k) => {
      const g = glowWord(c, c.root, w.text, F, { wt: s.wt, opsz: s.opsz })
      const ib = inkBox(w.text, F, L[k].w, baseY)
      const pad = 109 * sc
      g.halo.style.cssText += `left:${M.f(ib.x0 - pad, 1)}px;top:${M.f(ib.y0 - pad, 1)}px;width:${M.f(ib.x1 - ib.x0 + 2 * pad, 1)}px;height:${M.f(ib.y1 - ib.y0 + 2 * pad, 1)}px;filter:blur(${M.f(61 * sc, 1)}px)`
      return { g, w, k }
    })
    // colour u and glow ug per word: hold, then linear to 0 (per-word overrides hold/fade/ghold/gfade)
    const uAt = (tau, w) => {
      const h = w.hold ?? hold, f = w.fade ?? fade
      return M.clamp(1 - (tau - h) / (f - h))
    }
    const gAt = (tau, w) => {
      const h = w.ghold ?? w.hold ?? hold, f = w.gfade ?? w.fade ?? fade
      return M.clamp(1 - (tau - h) / (f - h))
    }
    const inkCol = (u) => mixA([0, 0, 0], RED, Math.pow(u, 0.75))
    return (t) => {
      for (const { g, w, k } of els) {
        const on = t >= w.t - 1e-6 && !(Number.isFinite(w.out) && t >= w.out - 1e-6)
        g.w.style.display = on ? '' : 'none'
        if (!on) continue
        const tau = t - w.t
        const u = gAt(tau, w)
        // glow at the centre time (soft, motion blur is invisible on it)
        const X = strip(t) + L[k].x
        const Y = top + (R ? riseOff(tau, R) : 0)
        M.tf(g.halo, `translate(${M.f(X, 2)}px,${M.f(Y, 2)}px)`)
        g.halo.style.opacity = M.f(0.16 * u, 4)
        g.halo.style.display = u > 0.002 ? '' : 'none'
        M.tf(g.glyph, `translate(${M.f(X, 2)}px,${M.f(Y, 2)}px)`)
        g.glyph.style.display = u > 0.002 ? '' : 'none'
        g.glyph.style.textShadow = u > 0.002 ? `0 0 ${M.f(17.8 * sc, 1)}px ${rgba(GLOW, 0.48 * u)},0 0 ${M.f(70.8 * sc, 1)}px ${rgba(GLOW, 0.56 * u)},0 0 ${M.f(70.8 * sc, 1)}px ${rgba(GLOW, 0.56 * u)}` : 'none'
        g.ink.pose((dt) => {
          const ts = Math.max(w.t, t + dt)
          const ta = ts - w.t
          return { x: strip(ts) + L[k].x, y: top + (R ? riseOff(ta, R) : 0), rgb: inkCol(uAt(ta, w)) }
        })
      }
    }
  })

  /* ------------------------------------------------------------------ T1: tMark ------------------
     T1 E3 (frames 65-104): a red dot draws a monogram (stem first, upward), the glyph floats up
     into place inside a growing red glow, the glow becomes a solid disc that fills the frame and a
     white disc opens from the centre 8 frames later (iris out).
     Measured: dot at (48.0 %, 65.2 %); stem 65.2 -> 50.9 % H in f67-f71 (accelerating); glyph done
     at f77, box 98 x 162 px centred (50.2 %, 52.5 %) after drifting up 4.5 % H; glow edge 38 px
     (f65) -> 200 px (f80); disc core radius 131 px at f84 growing x1.24 per frame (6.44/s) to
     573 px at f91, then the rate eases to 2.75/s; hard core edge with a glow tail (red 0.81 -> 0
     over 216 px, white 0.5 -> 0 over 130 px); the white disc uses the same curve 268 ms later,
     centred (50 %, 50 %).
     The reference mark is a brand logo, so the default glyph is a neutral one-stroke monogram
     (s.path, viewBox 0 0 100 160, drawn in order). */
  // edge profiles measured on f88 (red) and f98 (white): a hard core edge, then a glow tail
  const RED_TAIL = [[0, 0.81], [24, 0.6], [48, 0.43], [72, 0.31], [96, 0.21], [120, 0.14], [144, 0.09], [168, 0.04], [192, 0.02], [216, 0]]
  const WHITE_TAIL = [[0, 0.5], [24, 0.31], [48, 0.19], [72, 0.1], [96, 0.04], [130, 0]]
  const glowDisc = (rgb, r, tail) => {
    const c = rgb.join(',')
    const st = [`rgba(${c},1) 0px`, `rgba(${c},1) ${M.f(Math.max(0, r - 0.5), 1)}px`, ...tail.map(([d, a]) => `rgba(${c},${a}) ${M.f(r + d, 1)}px`)]
    return `radial-gradient(circle at var(--cx) var(--cy),${st.join(',')})`
  }
  const discR = (tau) => {
    // core radius in px (1080p) of the growing disc, tau = s since it is 127 px (fit rms 1.2 %):
    // exponential 6.41/s, then the rate eases to 2.75/s over 80 ms and stays there
    const k = 6.406, tb = 0.2542, te = 0.0796, k2 = 2.752
    if (tau <= tb) return 126.9 * Math.exp(k * tau)
    const q = tau - tb
    const l = q <= te ? k * q - ((k - k2) / (2 * te)) * q * q : ((k + k2) / 2) * te + k2 * (q - te)
    return 126.9 * Math.exp(k * tb + l)
  }
  reg('tMark', (s, c) => {
    c.out = 0
    const W = c.W, H = c.H, t0 = s.start
    if (s.bg !== false) c.el('div', 'bg', null, c.root, `background:${s.bg || '#ffffff'}`)
    const red = hex(s.color || '#e8000a')
    const dcx = W * (s.cx ?? 0.499), dcy = H * (s.cy ?? 0.5)
    const halo = c.el('div', 'bg', null, c.root, '') // glow around the glyph, under the disc
    const disc = c.el('div', 'bg', null, c.root, `--cx:${M.f(dcx, 1)}px;--cy:${M.f(dcy, 1)}px`)
    const iris = c.el('div', 'bg', null, c.root, `--cx:${M.f(dcx, 1)}px;--cy:${M.f(dcy, 1)}px`)
    // glyph box at rest: 96 x 150 px centred at (50.1 %, 53.6 %); the stroke starts at the
    // bottom-left (the reference's dot) and goes up first
    const gw = 96, gh = 150
    const gx = W * (s.gx ?? 0.501) - gw / 2, gy = H * (s.gy ?? 0.536) - gh / 2
    const path = s.path || 'M8 146 L8 4 L88 146 L88 4'
    const svg = `<svg width="${gw}" height="${gh}" viewBox="0 0 ${gw} ${gh}" style="overflow:visible" aria-hidden="true">
      <path class="gl" d="${path}" pathLength="1" fill="none" stroke="rgb(${red.join(',')})" stroke-width="30" stroke-linecap="round" stroke-linejoin="round" style="filter:blur(14px)"/>
      <path class="st" d="${path}" pathLength="1" fill="none" stroke="rgb(${red.join(',')})" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>
      <path class="hi" d="${path}" pathLength="1" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" transform="translate(-2.5,-1.5)"/></svg>`
    const g = c.el('div', null, svg, c.root, ABS + `left:${M.f(gx, 1)}px;top:${M.f(gy, 1)}px;transform-origin:50% 50%`)
    const [pg, pst, phi] = ['.gl', '.st', '.hi'].map((q) => g.querySelector(q))
    const T = (f) => f / 29.97 // reference frames since the first dot
    const stemF = s.stem ?? 0.32 // share of the path drawn as the first (upward) stroke
    const endX = W * (s.ex ?? 0.483) - (gx + gw / 2), endY = H * (s.ey ?? 0.455) - (gy + gh / 2)
    return (t) => {
      const tau = t - t0
      // stroke: dot at f0, stem accelerates up (x^1.8) to f6.5, rest eases out by f12
      let p
      if (tau < T(6.5)) p = 0.004 + (stemF - 0.004) * Math.pow(M.clamp((tau - T(0.5)) / T(6)), 1.8)
      else p = stemF + (1 - stemF) * (1 - Math.pow(1 - M.clamp((tau - T(6.5)) / T(5.5)), 2))
      for (const e of [pg, pst, phi]) e.setAttribute('stroke-dasharray', `${M.f(p, 4)} 2`)
      // the glyph sits 49 px low while the stem draws, then floats up into place (f6 -> f11)
      const x = M.clamp((tau - T(6)) / T(5))
      const lift = 49 * Math.pow(1 - x, 1.6)
      // inside the disc the glyph turns white (f17-f21), then shrinks into the UI logo (f23-f26)
      const wv = M.clamp((tau - T(17)) / T(4))
      const shrink = M.clamp((tau - T(23)) / T(3))
      pst.setAttribute('stroke', rgba(mixA(red, [255, 255, 255], wv)))
      pg.style.opacity = M.f(1 - wv, 3)
      phi.style.opacity = M.f(1 - wv, 3)
      g.style.opacity = M.f(1 - shrink, 3)
      g.style.display = shrink >= 1 ? 'none' : ''
      M.tf(g, `translate(${M.f(endX * shrink, 2)}px,${M.f(lift + endY * shrink, 2)}px) scale(${M.f(1 - 0.8 * shrink, 4)})`)
      // glow: its 8 % edge grows 38 px (f0) -> 200 px (f15), centred on what is drawn so far
      const r20 = 20 + 180 * M.clamp(tau / T(15))
      const R = r20 / 0.635
      const m = M.clamp(tau / T(8))
      const hcx = gx + gw / 2, hcy = M.lerp(gy + 146, gy + gh / 2, m) + lift
      const a0 = 0.6
      halo.style.background = `radial-gradient(circle at ${M.f(hcx, 1)}px ${M.f(hcy, 1)}px,` + [0, 0.2, 0.4, 0.6, 0.8, 1].map((d) => `rgba(${red.join(',')},${M.f(a0 * (1 - d) ** 2, 4)}) ${M.f(d * R, 1)}px`).join(',') + ')'
      halo.style.display = tau < T(27) ? '' : 'none'
      // solid disc (127 px at f19, already growing behind the glow from f13), white iris 268 ms later
      const td = tau - T(19)
      if (td > -T(6)) {
        disc.style.display = ''
        disc.style.background = glowDisc(red, Math.max(0, discR(td) - 48), RED_TAIL)
      } else disc.style.display = 'none'
      const ti = td - 0.2677
      if (ti > -T(6)) {
        iris.style.display = ''
        iris.style.background = glowDisc([255, 255, 255], Math.max(0, discR(ti) - 30), WHITE_TAIL)
      } else iris.style.display = 'none'
    }
  })

  /** the editor's keyframe + inertial bounce: linear at v (units/s) for ts s from `from`, then a
      damped oscillation (d /s, w rad/s) into `to`, velocity continuous */
  const bounce = (tau, B) => {
    if (tau <= 0) return B.from
    if (tau <= B.ts) return B.from + B.v * tau
    const a = B.from + B.v * B.ts - B.to, b = (B.v + B.d * a) / B.w, q = tau - B.ts
    return B.to + Math.exp(-B.d * q) * (a * Math.cos(B.w * q) + b * Math.sin(B.w * q))
  }

  /* ------------------------------------------------------------------ T1: tPill ------------------
     T1 E8 (frames 357-406), 1080p units:
     - card (s.card, fractions) tints red and collapses to a line at the pill centre in 4 frames:
       height p = 1 - (1 - x)^2.5 over 133 ms, centre and x snap in the first frame; line gone for
       3 frames (100 ms).
     - the line opens into the pill: height 0 -> 130 px, linear 1140 px/s for 79 ms, then bounce
       (5.19/s, 11.6 rad/s): 170 px at +200 ms, 120 px at +430 ms, 130 px from +650 ms (rms 0.07 % H).
     - pill 564 x 130 px, radius 36, #E9000A, all-round shadow 0 0 72px rgba(0,0,0,.5).
     - label Inter SemiBold 95 px white, clipped by the pill; letters pop with 34 ms stagger
       (scale 0 -> 1.24 -> 0.92 -> 1, linear 6.25/s for 113 ms then bounce 4.46/s, 13 rad/s;
       anchored at the baseline on the side toward the word centre, early tilt + drop).
     - gloss: white diagonal band (62 deg, 27 % wide, 70 %) waits at the left end, crosses to 0.79
       of the width in 425 ms (bezier .346,0,.206,1.2), then fades to 18 % and stays.
     - exit: sinks 64.7 px/s + 349 px/s^2 (5.7 % H in 10 frames), then a hard cut (s.end). */
  reg('tPill', (s, c) => {
    c.out = 0
    if (s.bg !== false) c.el('div', 'bg', null, c.root, `background:${s.bg || '#ffffff'}`)
    const W = c.W, H = c.H
    const pw = s.w || 564, ph = s.h || 130, rad = s.radius ?? 36
    const pcx = W * (s.cx ?? 0.511), pcy = H * (s.cy ?? 0.5092)
    const col = s.color || '#e9000a'
    const t0 = s.start
    const tOpen = s.open ?? t0 + 0.2286 // line re-appears and opens
    const tLet = s.letters ?? tOpen - 0.0891
    const tSink = s.sink ?? s.end - 0.344
    const card = s.card ? { x0: W * s.card[0], y0: H * s.card[1], x1: W * s.card[2], y1: H * s.card[3] } : null
    const OPEN = { from: 0, to: ph, v: 1140 * (ph / 130), ts: 0.0794, d: 5.19, w: 11.61 }
    const LET = { from: 0, to: 1, v: 6.25, ts: 0.1126, d: 4.46, w: 12.98 }
    const grp = c.el('div', null, null, c.root, ABS)
    const pill = c.el('div', null, null, grp, ABS + `background:${col};overflow:hidden`)
    const SHA = s.shadowA ?? 0.55, SHB = s.shadow ?? 76
    const gloss = c.el('div', null, null, pill, ABS + `width:${M.f(pw, 1)}px;height:100%;background:linear-gradient(62deg,rgba(255,255,255,0) 18%,rgba(255,255,255,.07) 26%,rgba(255,255,255,.27) 34%,rgba(255,255,255,.56) 42%,rgba(255,255,255,.7) 50%,rgba(255,255,255,.56) 58%,rgba(255,255,255,.27) 66%,rgba(255,255,255,.07) 74%,rgba(255,255,255,0) 82%)`)
    // label: letters laid out once, each its own span (pose = scale/tilt/drop per letter)
    const text = M.clean(s.text || 'Pined')
    const F = s.size || 95
    const lab = c.el('div', null, null, pill, ABS + INTER(F, s.wt || 600, 32) + 'color:#fff')
    const chars = [...text].map((ch) => c.el('span', null, M.esc(ch), lab, 'display:inline-block;white-space:pre'))
    const bl = c.el('span', null, null, lab, 'display:inline-block;width:0;height:0;vertical-align:baseline')
    const lw = lab.offsetWidth, baseY = bl.offsetTop
    const midX = lw / 2
    chars.forEach((e) => {
      const cxl = e.offsetLeft + e.offsetWidth / 2
      e.style.transformOrigin = `${cxl < midX ? '100%' : '0%'} ${M.f(baseY, 1)}px`
    })
    const labY = pcy + (s.labelDy ?? 30.5) - baseY // baseline 30.5 px under the pill centre
    const G = BZ(0.346, 0, 0.206, 1.199)
    // vertical motion blur of the collapsing card / opening line (SVG blur, y only)
    const fid = `tpill-mb-${c.i}`
    c.el('div', null, `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="${fid}" x="-5%" y="-150%" width="110%" height="400%"><feGaussianBlur stdDeviation="0 0"/></filter></svg>`, c.root)
    const fgb = c.root.querySelector(`#${fid} feGaussianBlur`)
    const geo = (t) => {
      // card collapse -> gap -> opening
      let x0 = pcx - pw / 2, x1 = pcx + pw / 2, cy = pcy, h = 0, op = 1, shA = SHA
      const tc = t - t0
      if (t < tOpen && card && tc < 0.1335) {
        const x = M.clamp(tc / 0.1335)
        const p = 1 - Math.pow(1 - x, 2.2)
        const q = Math.min(1, p * 1.95)
        x0 = M.lerp(card.x0, x0, q)
        x1 = M.lerp(card.x1, x1, q)
        cy = M.lerp((card.y0 + card.y1) / 2, pcy, q)
        h = (card.y1 - card.y0) * (1 - p)
        op = tc < 0.0334 ? s.tint ?? 0.55 : 1
        shA = SHA * (1 + 0.6 * (1 - p)) // the collapsing card still carries its own, darker shadow
      } else if (t >= tOpen) {
        h = Math.max(0, bounce(t - tOpen, OPEN))
      }
      return { x0, x1, cy, h, op, shA }
    }
    return (t) => {
      const { x0, x1, cy, h, op, shA } = geo(t)
      const sink = t > tSink ? (64.7 * (t - tSink) + 349 * (t - tSink) ** 2) * (ph / 130) : 0
      const on = h > 0.4
      grp.style.display = on ? '' : 'none'
      if (!on) return
      // edge speed over a 180 degree shutter -> box blur length -> gaussian sigma (L / sqrt 12)
      const ga0 = geo(t - SHUT / 2), gb0 = geo(t + SHUT / 2)
      const edge = Math.max(Math.abs(ga0.cy - ga0.h / 2 - (gb0.cy - gb0.h / 2)), Math.abs(ga0.cy + ga0.h / 2 - (gb0.cy + gb0.h / 2)))
      const sig = t < tOpen ? edge / 3.46 : 0
      fgb.setAttribute('stdDeviation', `0 ${M.f(sig, 2)}`)
      grp.style.filter = sig > 0.3 ? `url(#${fid})` : 'none'
      const r = Math.min(rad, h / 2)
      pill.style.left = M.f(x0, 2) + 'px'
      pill.style.width = M.f(x1 - x0, 2) + 'px'
      pill.style.top = M.f(cy - h / 2 + sink, 2) + 'px'
      pill.style.height = M.f(h, 2) + 'px'
      pill.style.borderRadius = M.f(r, 2) + 'px'
      pill.style.opacity = M.f(op, 4)
      pill.style.boxShadow = `0 0 ${SHB}px rgba(0,0,0,${M.f(Math.min(0.95, shA), 3)})`
      // gloss band (only once the pill is open)
      // measured: band waits at the left end (fading in 43-210 ms), crosses 0.10 -> 0.79 of the
      // width from +123 ms in 425 ms, drops to 46 % at +477 ms, then settles at 18 %
      const tg = t - tOpen
      const gc = 0.1 + 0.694 * G((tg - 0.1234) / 0.425)
      let ga = tg > 0.043 ? Math.min(1, (tg - 0.043) / 0.167) : 0
      if (tg > 0.41) ga = tg < 0.477 ? M.lerp(1, 0.46, (tg - 0.41) / 0.067) : 0.18 + 0.28 * Math.exp(-Math.max(0, tg - 0.544) / 0.117)
      gloss.style.opacity = M.f(ga, 4)
      gloss.style.display = ga > 0.002 ? '' : 'none'
      M.tf(gloss, `translateX(${M.f(gc * (x1 - x0) - pw * 0.5, 2)}px)`)
      // label inside the pill (coordinates relative to the pill box)
      M.tf(lab, `translate(${M.f(pcx - lw / 2 - x0, 2)}px,${M.f(labY - (cy - h / 2), 2)}px)`)
      chars.forEach((e, j) => {
        const sc = Math.max(0, bounce(t - (tLet + j * 0.0338), LET))
        const k = M.clamp(1 - sc)
        e.style.visibility = sc > 0.01 ? '' : 'hidden'
        M.tf(e, `translateY(${M.f(10 * k, 2)}px) rotate(${M.f(18 * k, 2)}deg) scale(${M.f(sc, 4)})`)
      })
    }
  })

  /* ================================================================== T2 ========================
     Shared: white paper, a rounded heavy face (SF Pro Rounded Heavy look; built here from Inter
     Black + an SVG blur-threshold that rounds every corner by ~4 px), entering words cyan
     #14FFFB with a blur and a cyan halo that snap to blue #0D8FF8 within 100 ms
     (q = (tau / 0.1)^2.2: 0, .09, .41, 1 on frames 0-3). */
  const CYAN = hex('#14fffb'), BLUE = hex('#0d8ff8')
  let roundId = 0
  /** an SVG filter that rounds glyph corners (gaussian + steep alpha ramp around 0.5) */
  const roundFilter = (c, r = 4) => {
    const id = `tround-${c.i}-${roundId++}`
    c.el('div', null, `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="${id}" x="-5%" y="-10%" width="110%" height="120%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="${r}"/><feComponentTransfer><feFuncA type="linear" slope="9" intercept="-4"/></feComponentTransfer></filter></svg>`, c.root)
    return `url(#${id})`
  }
  /** exact ink box of a text run from canvas metrics (x from the run's origin, y from its baseline) */
  let mcv = null
  const inkOf = (text, px, wt = 900, ls = 0.01) => {
    mcv = mcv || document.createElement('canvas')
    const ctx = mcv.getContext('2d')
    ctx.font = `${wt} ${px}px NInter`
    ctx.letterSpacing = `${M.f(ls * px, 2)}px`
    const m = ctx.measureText(text)
    return { x0: -m.actualBoundingBoxLeft, x1: m.actualBoundingBoxRight, y0: -m.actualBoundingBoxAscent, y1: m.actualBoundingBoxDescent }
  }
  const ROUND = (px, wt = 900, ls = 0.01) => `font-family:'NInter',system-ui,sans-serif;font-weight:${wt};font-variation-settings:'opsz' 32;font-size:${px}px;line-height:1;white-space:pre;letter-spacing:${ls}em;`
  // T2 E3 fit (sound / design, rms 0.11 % H): from 143 px below at -1366 px/s for 43 ms, then a
  // bounce 6.76/s, 13.2 rad/s (top -2.9 % H at +170 ms, back +0.6 % H at +420 ms)
  const RISE2 = { from: 1, to: 0, v: -1366 / 143, ts: 0.043, d: 6.76, w: 13.17 }
  /** catmull-rom through keys [[frame, a, b, c ...], ...] at 30 fps; returns the values at tau */
  const track = (keys, tau) => {
    const f = tau * 30
    if (f <= keys[0][0]) return keys[0].slice(1)
    const n = keys.length
    if (f >= keys[n - 1][0]) return keys[n - 1].slice(1)
    let i = 0
    while (i < n - 2 && keys[i + 1][0] <= f) i++
    const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[i + 1], k3 = keys[Math.min(n - 1, i + 2)]
    const u = (f - k1[0]) / (k2[0] - k1[0])
    return k1.slice(1).map((_, j) => {
      const p0 = k0[j + 1], p1 = k1[j + 1], p2 = k2[j + 1], p3 = k3[j + 1]
      return 0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u * u * u)
    })
  }

  /* ------------------------------------------------------------------ T2: tGlow ------------------
     Glow word reveal (T2 E1 "Level up", E3 "sound design", E12 "Only on my"). Words sit on one
     line (s.size px, baseline s.y, centred at s.cx, gap s.gap px, per-word baseline shift w.dy px).
     Each word enters at w.t: either rising from w.from = [dx, dy] px (default [0, 143]) with the
     RISE2 bounce, or along measured keys w.keys = [[frame, cx %, cy %, scale], ...] (ink centre,
     30 fps frames since w.t). Colour, blur (w.blur px, default 7) and the cyan halo follow q. */
  reg('tGlow', (s, c) => {
    c.out = 0
    if (s.bg !== false) c.el('div', 'bg', null, c.root, `background:${s.bg || '#ffffff'}`)
    const ws = words(s.words)
    if (!ws.length) return () => {}
    const F = s.size || 116
    const rnd = roundFilter(c, s.round ?? 4 * (F / 116))
    const meas = c.el('div', null, null, c.root, ABS + ROUND(F) + 'visibility:hidden')
    const sp = ws.map((w, i) => {
      const e = c.el('span', null, M.esc(w.text), meas, 'display:inline-block')
      if (i < ws.length - 1) c.el('span', null, null, meas, `display:inline-block;width:${s.gap ?? 0.24 * F}px`)
      return e
    })
    const bl = c.el('span', null, null, meas, 'display:inline-block;width:0;height:0;vertical-align:baseline')
    const L = sp.map((e) => ({ x: e.offsetLeft, w: e.offsetWidth }))
    const baseY = bl.offsetTop
    meas.remove()
    const lineW = L[L.length - 1].x + L[L.length - 1].w - L[0].x
    const x0 = c.W * (0.5 + (s.cx ?? 0)) - lineW / 2 - L[0].x
    const top = c.H * (s.y ?? 0.533) - baseY
    const els = ws.map((w, k) => {
      const ib = inkOf(w.text, F)
      const icx = (ib.x0 + ib.x1) / 2, icy = baseY + (ib.y0 + ib.y1) / 2 // ink centre in the word box
      const wrap = c.el('div', null, null, c.root, ABS + `transform-origin:${M.f(icx, 1)}px ${M.f(icy, 1)}px`)
      // cyan halo: a soft stadium 60 px around the ink box (blur 60) plus a tight and a wide
      // blurred copy of the word; alpha above the word measured on f23: .44 at 10 px, .33 at 30,
      // .21 at 60, .13 at 100
      const pad = 60 * (F / 116)
      const halo = c.el('div', null, null, wrap, ABS + `left:${M.f(ib.x0 - pad, 1)}px;top:${M.f(baseY + ib.y0 - pad, 1)}px;width:${M.f(ib.x1 - ib.x0 + 2 * pad, 1)}px;height:${M.f(ib.y1 - ib.y0 + 2 * pad, 1)}px;border-radius:9999px;background:rgb(${CYAN.join(',')});filter:blur(${M.f(60 * (F / 116), 1)}px)`)
      const glow = c.el('div', null, M.esc(w.text), wrap, ABS + ROUND(F) + `color:rgb(${CYAN.join(',')});filter:blur(${M.f(16 * (F / 116), 1)}px)`)
      const glow2 = c.el('div', null, M.esc(w.text), wrap, ABS + ROUND(F) + `color:rgb(${CYAN.join(',')});filter:blur(${M.f(56 * (F / 116), 1)}px)`)
      const ink = c.el('div', null, M.esc(w.text), wrap, ABS + ROUND(F))
      ink.style.filter = rnd
      return { w, k, wrap, halo, glow, glow2, ink, icx, icy }
    })
    return (t) => {
      for (const e of els) {
        const { w, k } = e
        const tau = t - w.t
        const on = tau >= -1e-6 && !(Number.isFinite(w.out) && t >= w.out - 1e-6)
        e.wrap.style.display = on ? '' : 'none'
        if (!on) continue
        const q = Math.pow(M.clamp(tau / (w.snap ?? 0.1)), 2.2)
        let X = x0 + L[k].x, Y = top + (w.dy ?? 0), S = 1
        if (w.keys) {
          const [cx, cy, sc] = track(w.keys, tau)
          X = (cx / 100) * c.W - e.icx
          Y = (cy / 100) * c.H - e.icy
          S = sc
        } else {
          const fr = w.from || [0, 143]
          const b = bounce(tau, { ...RISE2, ...(s.rise || {}) })
          X += fr[0] * b
          Y += fr[1] * b
        }
        M.tf(e.wrap, `translate(${M.f(X, 2)}px,${M.f(Y, 2)}px) scale(${M.f(S, 4)})`)
        const col = mixA(CYAN, BLUE, q)
        e.ink.style.color = rgba(col)
        const bl0 = (w.blur ?? s.blur ?? 7) * (1 - q)
        e.ink.style.filter = bl0 > 0.05 ? `${rnd} blur(${M.f(bl0, 2)}px)` : rnd
        const ga = (w.glow ?? s.glow ?? 1) * (1 - q)
        e.glow.style.opacity = M.f(0.55 * ga, 4)
        e.glow2.style.opacity = M.f(0.75 * ga, 4)
        e.halo.style.opacity = M.f(0.42 * ga, 4)
        e.glow.style.display = e.glow2.style.display = e.halo.style.display = ga > 0.003 ? '' : 'none'
      }
    }
  })
  /* ------------------------------------------------------------------ T2: icons ------------------
     Drawn, never emoji: macOS-style folder (Finder / cycler), "files" folder with sfx sheets
     (E4-E6, E11), a yellow pointing hand (E2 stands in for the reference emoji), grab cursor (E11).
     Colours sampled on the 4K frames. */
  const FOLDER = {
    sky: { back: '#3fa6df', front: ['#7ad8f6', '#6ccff2'], edge: '#5bbbe6' }, // cycler "Crisp", Finder grid
    ember: { back: '#e0481e', front: ['#f5764c', '#ee6a40'], edge: '#d9542c' }, // "Punchy"
    petrol: { back: '#076f96', front: ['#0e9cca', '#0a8fbd'], edge: '#077ba5' }, // "Cinematic"
    blue: { back: '#5cc4f1', front: ['#25b0f0', '#2563e6'], edge: '#2563e6' }, // files folder E4/E5
    orange: { back: '#f3a640', front: ['#f2a028', '#ee8208'], edge: '#e07a06' },
    yellow: { back: '#f6cd4a', front: ['#f7c437', '#f19c10'], edge: '#e9920c' },
  }
  let gid = 0
  /** folder svg in a 100 x 82 box; style 'mac' (Finder) or 'files' (sheets peeking out) */
  const folderSvg = (name, style = 'mac', w = 100) => {
    const C = typeof name === 'object' ? name : FOLDER[name] || FOLDER.sky
    const id = `tfg${gid++}`
    const h = (w * 82) / 100
    const sheet = (x, r, txt) => `<g transform="translate(${x} 14) rotate(${r})"><rect x="-13" y="-12" width="26" height="30" rx="4" fill="#f4f4f2" stroke="#d6d6d2" stroke-width=".8"/><text x="-1" y="2" font-family="Georgia,serif" font-style="italic" font-size="10" fill="#8a8a86" text-anchor="middle">${txt}</text></g>`
    const back = style === 'mac'
      ? `<path d="M4 9 Q4 3 10 3 H33 Q36 3 38.5 5.5 L42 9 H92 Q97 9 97 14 V75 H4 Z" fill="${C.back}"/>`
      : `<path d="M6 10 Q6 3 13 3 H34 Q38 3 40.5 6 L44 10 H88 Q95 10 95 17 V72 H6 Z" fill="${C.back}"/>`
    const sheets = style === 'files' ? sheet(24, -16, 'sfx') + sheet(44, -6, 'Sfx') + sheet(64, 4, 'Sfx') : ''
    const front = style === 'mac'
      ? `<rect x="3" y="15" width="94" height="65" rx="6" fill="url(#${id})"/><rect x="3" y="74" width="94" height="6" rx="3" fill="${C.edge}" opacity=".55"/>`
      : `<rect x="4" y="20" width="92" height="60" rx="8" fill="url(#${id})"/>`
    return `<svg width="${w}" height="${M.f(h, 1)}" viewBox="0 0 100 82" style="overflow:visible" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.front[0]}"/><stop offset="1" stop-color="${C.front[1]}"/></linearGradient></defs>${back}${sheets}${front}</svg>`
  }
  /** yellow pointing hand (stands in for the reference's hand emoji; drawn, not an emoji glyph) */
  const handSvg = (w = 100) => {
    const id = `thd${gid++}`
    return `<svg width="${w}" height="${w}" viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe45c"/><stop offset="1" stop-color="#f5c400"/></linearGradient></defs><g fill="url(#${id})" stroke="#e0a800" stroke-width="2.5" stroke-linejoin="round"><rect x="22" y="34" width="50" height="44" rx="18"/><rect x="58" y="40" width="34" height="15" rx="7.5"/><rect x="50" y="54" width="22" height="12" rx="6"/><rect x="50" y="64" width="20" height="11" rx="5.5"/><rect x="14" y="40" width="20" height="30" rx="10" transform="rotate(-18 24 55)"/></g></svg>`
  }
  /** macOS grab cursor (white hand, black outline) */
  const grabSvg = (w = 60) => `<svg width="${w}" height="${w}" viewBox="0 0 60 60" aria-hidden="true"><path d="M14 30 V20 Q14 16 18 16 Q22 16 22 20 V14 Q22 10 26 10 Q30 10 30 14 V12 Q30 8 34 8 Q38 8 38 12 V16 Q38 12 42 12 Q46 12 46 16 V34 Q46 50 32 52 Q20 52 14 42 L8 32 Q6 28 10 27 Q13 26 14 30 Z" fill="#fff" stroke="#111" stroke-width="2.6" stroke-linejoin="round"/><path d="M22 20 V31 M30 14 V30 M38 16 V31" stroke="#111" stroke-width="2" stroke-linecap="round"/></svg>`

  /* ------------------------------------------------------------------ T2: tPop -------------------
     Icon pops (T2 E2 hand, E4 blue+orange folders, E5 blue, E6 yellow, E11 yellow + grab cursor).
     mode 'grow' (E2, E4): scale from 0.18 with a bounce (5.25/s for 17 ms, then 7.48/s, 11.8 rad/s:
       1.12 at +200 ms, 0.97 at +470 ms; fit rms 0.011). mode 'shrink' (E5, E6, E11): enters at
       s.from (about 2.05x) and settles with bezier(.253,.348,0,.971) over 924 ms (rms 0.004),
       anchored at (49.5 %, 42.3 %) of the frame. Optional warm glow (E6, E11), mosaic (E4),
       second icon 2 frames later in front (E4), cursor (E11). */
  const GROW = { from: 0.176, to: 1, v: 5.25, ts: 0.0169, d: 7.48, w: 11.83 }
  reg('tPop', (s, c) => {
    c.out = 0
    if (s.bg !== false) c.el('div', 'bg', null, c.root, `background:${s.bg || '#ffffff'}`)
    const W = c.W, H = c.H
    const mode = s.mode || 'shrink'
    const iw = s.w || 413 // rest width px (E5: 21.5 % W)
    const cx = W * (s.x ?? 0.5075), cy = H * (s.y ?? 0.498)
    const ax = mode !== 'shrink' ? cx : W * (s.ax ?? 0.495)
    const ay = mode !== 'shrink' ? cy : H * (s.ay ?? 0.423)
    const glow = s.glow ? c.el('div', null, null, c.root, ABS + `left:${M.f(cx - iw * 0.9, 1)}px;top:${M.f(cy - iw * 0.8, 1)}px;width:${M.f(iw * 1.8, 1)}px;height:${M.f(iw * 1.6, 1)}px;border-radius:50%;background:radial-gradient(closest-side,${s.glow} 0%,${s.glow} 38%,rgba(255,255,255,0) 100%);opacity:.75`) : null
    const mk = (kind, w) => (kind === 'hand' ? handSvg(w) : folderSvg(kind, s.style || 'files', w))
    const ih = s.icon === 'hand' ? iw : iw * 0.82
    const icon = c.el('div', null, mk(s.icon || 'blue', iw), c.root, ABS + `left:${M.f(cx - iw / 2, 1)}px;top:${M.f(cy - ih / 2, 1)}px`)
    const w2 = iw * (s.w2 ?? 0.8)
    const icon2 = s.icon2 ? c.el('div', null, mk(s.icon2, w2), c.root, ABS + `left:${M.f(cx - iw / 2 + iw * (s.dx2 ?? 0.32), 1)}px;top:${M.f(cy - ih / 2 + iw * (s.dy2 ?? 0.12), 1)}px`) : null
    if (s.mosaic) {
      // E4: blocky mosaic: rasterise the icons small, scale them up nearest-neighbour
      for (const e of [icon, icon2].filter(Boolean)) {
        const svg = e.querySelector('svg')
        const k = s.mosaic
        const sw = Math.max(1, Math.round(parseFloat(svg.getAttribute('width')) / k))
        const sh = Math.max(1, Math.round(parseFloat(svg.getAttribute('height')) / k))
        svg.setAttribute('width', sw)
        svg.setAttribute('height', sh)
        const img = new Image(sw, sh)
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.outerHTML.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '))
        img.style.cssText = `width:${sw * k}px;height:${sh * k}px;image-rendering:pixelated;display:block`
        svg.replaceWith(img)
      }
    }
    const cur = s.cursor ? c.el('div', null, grabSvg(s.cursorW || 120), c.root, ABS + `left:${M.f(W * s.cursor[0], 1)}px;top:${M.f(H * s.cursor[1], 1)}px`) : null
    const t0 = s.start + (s.lead ?? 0)
    const E = BZ(0.253, 0.348, 0, 0.971)
    const scaleAt = (tau) => {
      if (mode === 'keys') return track(s.keys, tau)[0] // measured [[frame, scale], ...] (E2)
      if (mode === 'grow') return Math.max(0, bounce(tau + 0.017, GROW))
      return 1 + ((s.from ?? 2.05) - 1) * (1 - E((tau - 0.011) / 0.924))
    }
    const place = (e, sc) => {
      e.style.transformOrigin = `${M.f(ax - parseFloat(e.style.left), 1)}px ${M.f(ay - parseFloat(e.style.top), 1)}px`
      M.tf(e, `scale(${M.f(sc, 4)})`)
    }
    return (t) => {
      const tau = t - t0
      const sc = scaleAt(tau)
      for (const e of [icon, cur, glow].filter(Boolean)) place(e, sc)
      if (icon2) {
        const d2 = s.delay2 ?? 0.0667
        const s2 = mode === 'grow' ? Math.max(0, bounce(tau + 0.017 - d2, GROW)) : sc
        place(icon2, s2)
        icon2.style.visibility = tau >= d2 - 0.017 ? '' : 'hidden'
      }
    }
  })

  /* ------------------------------------------------------------------ T2: Finder window ----------
     Window mock measured on frame 262 (1080p): 1813 x 995 at (53, 42), radius 22, sidebar 432 px
     #e3e3e3 with traffic lights, toolbar 115 px #f4f4f6, content white, folder grid 6 per row,
     pitch 233 px, folder 131 x 111 px, row centres y 252 / 485. */
  const finderWin = (c, parent, o = {}) => {
    const win = c.el('div', null, null, parent, ABS + 'left:53px;top:42px;width:1813px;height:995px;border-radius:22px;overflow:hidden;background:#fff;box-shadow:0 2px 6px rgba(0,0,0,.10),0 18px 40px -10px rgba(0,0,0,.22),0 40px 80px -30px rgba(0,0,0,.25)')
    c.el('div', null, null, win, ABS + 'width:432px;height:100%;background:#e3e3e3')
    c.el('div', null, null, win, ABS + 'left:432px;width:1381px;height:115px;background:#f4f4f6')
    ;[['#ed5f57', 53], ['#e8b942', 95], ['#52c43f', 137]].forEach(([col, x]) => c.el('div', null, null, win, ABS + `left:${x - 14}px;top:41px;width:28px;height:28px;border-radius:50%;background:${col}`))
    c.el('div', null, 'Favorites', win, ABS + "left:39px;top:115px;font:500 25px/1 'NInter',system-ui,sans-serif;color:#9b9b9b")
    ;(o.side || ['AirDrop', 'Recents', 'Applications', 'Desktop', 'Downloads']).forEach((tx, i) => {
      c.el('div', null, null, win, ABS + `left:44px;top:${163 + i * 60}px;width:26px;height:26px;border-radius:50%;border:3px solid #2f8cf0;box-sizing:border-box`)
      c.el('div', null, M.esc(tx), win, ABS + `left:90px;top:${161 + i * 60}px;font:500 28px/1 'NInter',system-ui,sans-serif;color:#3c3c3c`)
    })
    c.el('div', null, M.icon('arrow', 30, '#3c3c3c', 2.6), win, ABS + 'left:477px;top:40px;transform:scaleX(-1)')
    c.el('div', null, M.icon('arrow', 30, '#9b9b9b', 2.6), win, ABS + 'left:563px;top:40px')
    c.el('div', null, M.esc(o.title || 'Ui SFX'), win, ABS + "left:629px;top:41px;font:500 28px/1 'NInter',system-ui,sans-serif;color:#3c3c3c")
    c.el('div', null, M.icon('search', 38, '#3c3c3c', 2.4), win, ABS + 'left:1728px;top:36px')
    const labels = o.labels || ["ui's", 'Whooshes', 'Glitches']
    const folders = Array.from({ length: o.n ?? 9 }, (_, i) => {
      const col = i % 6, row = Math.floor(i / 6)
      const fx = 540 - 53 + col * 233.2 - 65.5, fy = (row ? 485 : 252) - 42 - 55.5
      const f = c.el('div', null, folderSvg('sky', 'mac', 131), win, ABS + `left:${M.f(fx, 1)}px;top:${M.f(fy, 1)}px`)
      if (labels[i]) c.el('div', null, M.esc(labels[i]), f, ABS + "left:-30px;top:120px;width:191px;text-align:center;font:700 17px/1 'NInter',system-ui,sans-serif;color:#111")
      return f
    })
    return { win, folders }
  }
  /** Finder grid folder pop: from 80 px below at -1027 px/s for 75 ms, then 8.6/s, 9.5 rad/s (rms 0.3 % H) */
  const FPOP = { from: 80, to: 0, v: -1027, ts: 0.0751, d: 8.59, w: 9.54 }

  /* ------------------------------------------------------------------ T2: tFinder ----------------
     T2 E7/E8: the window is cut in already moving (traffic light at 26.75 % W) and eases left to
     5.47 % (offset x 0.88 per frame, 3.8/s); its folders pop one per 100 ms (FPOP). */
  reg('tFinder', (s, c) => {
    c.out = 0
    if (s.bg !== false) c.el('div', 'bg', null, c.root, `background:${s.bg || '#ffffff'}`)
    const stage = c.el('div', null, null, c.root, ABS)
    const { win, folders } = finderWin(c, stage, s)
    const t0 = s.start
    const off0 = c.W * (s.from ?? 0.2128)
    return (t) => {
      const tau = t - t0
      M.tf(win, `translateX(${M.f(off0 * Math.exp(-3.8 * Math.max(0, tau)), 2)}px)`)
      folders.forEach((f, i) => {
        const tf = tau - (s.step ?? 0.1) * i
        f.style.visibility = tf >= -1e-6 ? '' : 'hidden'
        M.tf(f, `translateY(${M.f(bounce(tf, FPOP), 2)}px)`)
      })
    }
  })

  /* ------------------------------------------------------------------ T2: tCycler ----------------
     T2 E9: over the Finder window (blurred to 19 px in 100 ms), one big folder per item swaps
     colour every 733 ms; it rises from 143 px below (offset x 0.79 per frame, 7.1/s); the label
     types under it one character per 67-75 ms (centred at its final width), each character
     fading in light and tinted, then dark #4d4d4d; the scene fades to white in 133 ms (s.end). */
  reg('tCycler', (s, c) => {
    c.out = 0
    if (s.bg !== false) c.el('div', 'bg', null, c.root, `background:${s.bg || '#ffffff'}`)
    const back = c.el('div', null, null, c.root, ABS)
    finderWin(c, back, s)
    const items = (s.items || []).map((it) => (typeof it === 'string' ? { text: it } : it))
    const fw = s.fw || 367
    const fcx = c.W * (s.fx ?? 0.4955), fcy = c.H * (s.fy ?? 0.4315)
    const LF = s.labelSize || 112
    const rf = roundFilter(c, 3.2)
    const lab = items.map((it, i) => {
      const color = it.color || ['sky', 'ember', 'petrol'][i % 3]
      const f = c.el('div', null, folderSvg(color, 'mac', fw), c.root, ABS + `left:${M.f(fcx - fw / 2, 1)}px;top:${M.f(fcy - (fw * 0.82) / 2, 1)}px`)
      const row = c.el('div', null, null, c.root, ABS + ROUND(LF, 800, 0))
      const chars = [...M.clean(it.text)].map((ch) => c.el('span', null, M.esc(ch), row, 'display:inline-block;white-space:pre'))
      row.style.filter = rf
      const bw = row.offsetWidth
      row.style.left = M.f(c.W * (s.lx ?? 0.4995) - bw / 2, 1) + 'px'
      return { it, f, row, chars, tint: hex(FOLDER[color].back) }
    })
    const fid = `tcyc-mb-${c.i}`
    c.el('div', null, `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="${fid}" x="-10%" y="-60%" width="120%" height="220%"><feGaussianBlur stdDeviation="0 0"/></filter></svg>`, c.root)
    const fgb = c.root.querySelector(`#${fid} feGaussianBlur`)
    const fade = c.el('div', 'bg', null, c.root, 'background:#fff')
    const DARK = hex('#4d4d4d')
    const rise = (tau) => 143 * Math.exp(-7.1 * Math.max(0, tau))
    const labTop = c.H * (s.ly ?? 0.607) // cap top of the label at rest
    return (t) => {
      const tb = t - s.start
      back.style.filter = `blur(${M.f(19 * M.clamp(tb / 0.1), 2)}px)`
      let cur = -1
      lab.forEach((L, i) => {
        if (t >= L.it.t - 1e-6) cur = i
      })
      lab.forEach((L, i) => {
        const on = i === cur
        L.f.style.display = on ? '' : 'none'
        L.row.style.display = on ? '' : 'none'
        if (!on) return
        const tau = t - L.it.t
        const y = rise(tau)
        const v = (rise(tau - SHUT / 2) - rise(tau + SHUT / 2)) / 3.46
        M.tf(L.f, `translateY(${M.f(y, 2)}px)`)
        fgb.setAttribute('stdDeviation', `0 ${M.f(v, 2)}`)
        L.f.style.filter = v > 0.3 ? `url(#${fid})` : 'none'
        const tt = L.it.type ?? L.it.t + 0.083
        const cps = L.it.cps ?? 0.067
        const ly = rise(t - tt + 0.05)
        L.row.style.top = M.f(labTop - 0.2 * LF + ly, 2) + 'px'
        L.chars.forEach((ch, j) => {
          const tc = t - (tt + j * cps)
          ch.style.visibility = tc >= -1e-6 ? '' : 'hidden'
          if (tc < 0) return
          const a = M.clamp(tc / 0.033)
          const dk = M.clamp(tc / 0.4)
          ch.style.opacity = M.f(a, 3)
          ch.style.color = rgba(mixA(mixA(L.tint, [255, 255, 255], 0.25), DARK, dk))
        })
      })
      const fo = M.clamp((t - (s.end - 0.133)) / 0.133)
      fade.style.opacity = M.f(fo, 4)
      fade.style.display = fo > 0.002 ? '' : 'none'
    }
  })

  /* ------------------------------------------------------------------ T2: tBrand -----------------
     T2 E13: a badge fades and scales in (f408-f412), the wordmark builds letter by letter, each
     new letter arriving raised as a cyan blur and dropping onto the baseline (RISE2), then navy
     #282858. The reference is a third-party brand, so the badge is a neutral gradient tile with a
     drawn icon and the word is s.text. */
  reg('tBrand', (s, c) => {
    c.out = 0
    if (s.bg !== false) c.el('div', 'bg', null, c.root, `background:${s.bg || '#ffffff'}`)
    const W = c.W, H = c.H
    const F = s.size || 150
    const bs = s.badge || 230
    const bx = W * (s.bx ?? 0.268), by = H * (s.by ?? 0.522)
    const badge = c.el('div', null, M.icon(s.icon || 'check', bs * 0.5, '#ffffff', 3), c.root, ABS + `left:${M.f(bx - bs / 2, 1)}px;top:${M.f(by - bs / 2, 1)}px;width:${bs}px;height:${bs}px;border-radius:${M.f(bs * 0.22, 1)}px;background:linear-gradient(135deg,#4898d8,#7878e8);display:flex;align-items:center;justify-content:center`)
    const row = c.el('div', null, null, c.root, ABS + ROUND(F, 800, 0) + `color:#282858;left:${M.f(W * (s.tx ?? 0.375), 1)}px`)
    const chars = [...M.clean(s.text || 'nls')].map((ch) => c.el('span', null, M.esc(ch), row, 'display:inline-block;white-space:pre'))
    row.style.filter = roundFilter(c, 4)
    const bl = c.el('span', null, null, row, 'display:inline-block;width:0;height:0;vertical-align:baseline')
    row.style.top = M.f(H * (s.y ?? 0.545) - bl.offsetTop, 1) + 'px'
    const t0 = s.start
    const fade = c.el('div', 'bg', null, c.root, 'background:#000')
    return (t) => {
      const tau = t - t0
      const bp = M.ein(M.clamp(tau / 0.15))
      badge.style.opacity = M.f(bp, 3)
      M.tf(badge, `scale(${M.f(0.85 + 0.15 * bp, 4)})`)
      chars.forEach((ch, j) => {
        const tc = t - (t0 + (s.first ?? 0.1) + j * (s.cps ?? 0.1))
        ch.style.visibility = tc >= -1e-6 ? '' : 'hidden'
        if (tc < 0) return
        const q = Math.pow(M.clamp(tc / 0.1), 2.2)
        const off = bounce(tc, RISE2)
        ch.style.color = rgba(mixA(CYAN, hex('#282858'), q))
        ch.style.filter = q < 1 ? `blur(${M.f(6 * (1 - q), 2)}px)` : 'none'
        M.tf(ch, `translateY(${M.f(-F * 0.45 * off, 2)}px)`)
      })
      const fo = s.black ? M.clamp((t - s.black) / 0.15) : 0
      fade.style.opacity = M.f(fo, 4)
      fade.style.display = fo > 0.002 ? '' : 'none'
    }
  })
})()
