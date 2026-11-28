/* ref-l: 1:1 rebuilds of the launch template L1-L3 (docs/video-style/specs/L1.md, L2.md, L3.md,
   measurements in docs/video-style/rebuild/l.md). Every scene draws its own full-frame background.
   lEnd      end card: name blur-in with tint/sweep/glow, claim word by word, line re-centres, icon
   Times inside a scene are seconds after s.start unless a field says otherwise. Curves are cubic-bezier
   arrays fitted to the reference frames (rebuild/l.md lists the fits). */
;(function () {
  const { reg } = window.SC
  // terminal face for the L2/L3 terminal shots (self-hosted like the overlay's own faces); loaded before setup measures
  if (!document.getElementById('nls-ref-l-fonts')) {
    const st = document.createElement('style')
    st.id = 'nls-ref-l-fonts'
    st.textContent = [400, 500, 600]
      .map((w) => `@font-face{font-family:'NMono';src:url('../../node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-${w}-normal.woff2') format('woff2');font-weight:${w};font-style:normal}`)
      .join('')
    document.head.append(st)
    ;[400, 500, 600].forEach((w) => document.fonts.load(`${w} 20px NMono`).catch(() => null))
  }
  const INTER = (wt, opsz = 14) => `font-family:'NInter',system-ui,sans-serif;font-weight:${wt};font-variation-settings:'opsz' ${opsz};`
  const hex = (h) => {
    h = String(h).replace('#', '')
    if (h.length === 3) h = h.split('').map((x) => x + x).join('')
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16))
  }
  const mixA = (a, b, u) => {
    const A = Array.isArray(a) ? a : hex(a), B = Array.isArray(b) ? b : hex(b)
    u = M.clamp(u)
    return A.map((v, i) => v + (B[i] - v) * u)
  }
  const css = (A) => `rgb(${A.map((v) => Math.round(v)).join(',')})`
  const mix = (a, b, u) => css(mixA(a, b, u))
  const curves = new Map()
  /** cubic-bezier array -> function (cached), 'linear' -> identity */
  const ease = (e, d = [0.25, 0.1, 0.25, 1]) => {
    const k = e == null ? d : e
    if (k === 'linear') return (x) => M.clamp(x)
    const key = String(k)
    if (!curves.has(key)) curves.set(key, M.bez(...k))
    return curves.get(key)
  }
  const blurCss = (px) => (px > 0.05 ? `blur(${M.f(px, 2)}px)` : 'none')

  // icons drawn at their 1080p size, centred on (0,0)
  const ICONS = {
    // L1 mascot: white disc, two dark capsules upper right (measured 106 px, eyes 10 / 7.6 px thick)
    mascot: (o) =>
      `<svg width="110" height="110" viewBox="-55 -55 110 110" aria-hidden="true"><circle r="52.6" fill="${o.color || '#f7f7f7'}"/>` +
      `<g stroke="${o.eye || '#0b0b0b'}" stroke-linecap="round" fill="none"><path d="M7 -29.5L15 -15" stroke-width="10"/><path d="M30 -33L38 -17.5" stroke-width="7.6"/></g></svg>`,
    // L2: coral slash, 134 px long, 13 px stroke, leaning 31 deg, centred 23 px below the frame centre
    slash: (o) => `<svg width="100" height="150" viewBox="-50 -75 100 150" aria-hidden="true"><path d="M31.5 -52L-31.5 52" stroke="${o.color || '#de7a59'}" stroke-width="${o.stroke || 13}" stroke-linecap="round"/></svg>`,
    // L3: pixel box (96 px, 9 px stroke, notched top-right and bottom-left corners) with a pixel V
    vbox: (o) =>
      `<svg width="96" height="96" viewBox="-48 -48 96 96" shape-rendering="crispEdges" aria-hidden="true"><g fill="${o.color || '#ffffff'}">` +
      '<rect x="-48" y="-48" width="9" height="86"/><rect x="-40" y="-48" width="68" height="9"/><rect x="28" y="-40" width="10" height="10"/>' +
      '<rect x="38" y="-30" width="10" height="78"/><rect x="-40" y="38" width="88" height="10"/>' +
      '<rect x="-14" y="-20" width="8" height="28"/><rect x="4" y="-20" width="8" height="28"/><rect x="-10" y="8" width="8" height="6"/><rect x="0" y="8" width="8" height="6"/><rect x="-6" y="14" width="10" height="5"/></g></svg>',
  }

  /* lEnd: full-frame end card (L1 "Grok Bot.", L2 "Skillry.", L3 "VibeCafé.").
     name, claim, dot (period after the name, revealed with the first claim word), size, font {opsz, name, claim}
     nameAt, nameDur, nameEase              name opacity (no movement, no scale)
     blurAt, blurDur, blur0, blurEase        name blur (px at 1080p) -> 0
     tint [left, right] colour of the name before it turns white; white; whiteAt, whiteDur, whiteEase
     sweep { x0At, rate, w, p, color }       warm band (plateau +-p, ramps w, in name widths): centre at x=0 at x0At, rate widths/s
     glow { color, alpha, r, offAt, offDur, offEase }
     claimAt, stagger | claimTimes[], wordDur, wordEase, wordBlur, wordBlurPow, claimColor
     dotWhiteAt, dotWhiteDur                 the period turns from claim grey to the name colour
     moveAt, moveDur, moveEase               whole line slides so it stays centred
     outAt, outDur, outEase, outBlur         line exit
     icon { kind, at, dur, ease, blur, blurDur, blurEase, from (brightness at start) } */
  reg('lEnd', (s, c) => {
    c.out = 0
    const o = s
    c.el('div', 'bg', null, c.root, `background:${o.bg || '#050505'}`)
    const size = o.size || 68
    const fo = { opsz: 14, name: 600, claim: 400, ...(o.font || {}) }
    const a = c.el('div', 'anchor', null, c.root, `left:${c.W / 2}px;top:${c.H / 2 + (o.dy || 0)}px`)
    const line = c.el('div', null, null, a, `position:absolute;left:0;top:0;white-space:pre;line-height:1;font-size:${size}px;letter-spacing:${o.tracking ?? 0}em;word-spacing:${o.wordSpacing ?? 0}em`)
    const nameWrap = c.el('span', null, null, line, 'position:relative;display:inline-block')
    const nameCss = INTER(fo.name, fo.opsz)
    const glow = c.el('span', null, M.esc(o.name), nameWrap, nameCss + `position:absolute;left:0;top:0;color:${(o.glow && o.glow.color) || '#f09a3c'}`)
    const name = c.el('span', null, M.esc(o.name), nameWrap, nameCss + 'position:relative;display:inline-block;color:transparent;-webkit-background-clip:text;background-clip:text')
    const dot = o.dot === false ? null : c.el('span', null, '.', line, nameCss + 'display:inline-block')
    const words = M.clean(o.claim || '').split(/\s+/).filter(Boolean)
    const claimCss = INTER(fo.claim, fo.opsz)
    const wEls = words.map((w) => {
      c.el('span', null, ' ', line, claimCss)
      return c.el('span', null, M.esc(w), line, claimCss + 'display:inline-block')
    })
    // measured once; the line only ever translates as a whole
    const wName = name.offsetWidth
    const wFull = line.offsetWidth
    const yTop = -line.offsetHeight / 2 + (o.baseShift || 0)
    const x0 = -wName / 2 // the name alone is centred
    const x1 = -wFull / 2 // the whole line is centred
    let icon = null
    if (o.icon && ICONS[o.icon.kind]) {
      const ia = c.el('div', 'anchor', null, c.root, `left:${c.W / 2 + (o.icon.dx || 0)}px;top:${c.H / 2 + (o.icon.dy || 0)}px`)
      icon = c.el('div', null, ICONS[o.icon.kind](o.icon), ia, `position:absolute;left:0;top:0;transform:translate(-50%,-50%) scale(${o.icon.scale || 1})`)
    }
    const st = s.start
    const tint = o.tint || ['#f4e2cf', '#f4e2cf']
    const white = o.white || '#f4f2f3'
    const claimColor = o.claimColor || '#cfced1'
    const times = o.claimTimes || words.map((_, k) => (o.claimAt ?? 1.62) + k * (o.stagger ?? 0.12))
    const g = o.glow
    return (t) => {
      const on = ease(o.nameEase)(M.p(t, st + (o.nameAt ?? 0.3), o.nameDur ?? 0.4))
      const bn = (1 - ease(o.blurEase)(M.p(t, st + (o.blurAt ?? o.nameAt ?? 0.3), o.blurDur ?? 0.8))) * (o.blur0 ?? 20)
      const qo = ease(o.outEase)(M.p(t, st + (o.outAt ?? 4), o.outDur ?? 0.4))
      const out = 1 - qo
      const ob = (o.outBlur || 0) * qo
      const pm = ease(o.moveEase)(M.p(t, st + (o.moveAt ?? 1.5), o.moveDur ?? 0.8))
      M.tf(line, `translate(${M.f(x0 + (x1 - x0) * pm, 2)}px,${M.f(yTop, 2)}px)`)
      // name colour: tint -> white, warm band on top
      const wq = ease(o.whiteEase, 'linear')(M.p(t, st + (o.whiteAt ?? 2), o.whiteDur ?? 0.6))
      const L = mixA(tint[0], white, wq), R = mixA(tint[1], white, wq)
      let grad = `linear-gradient(90deg,${css(L)} 0px,${css(R)} ${wName}px)`
      if (o.sweep) {
        const sw = o.sweep
        // band position/size in units of the name width (the band crosses every name in the same time per width)
        const w = (sw.w ?? 0.25) * wName, hp = (sw.p ?? 0.07) * wName
        const xb = (t - st - sw.x0At) * (sw.rate ?? 1.36) * wName
        if (xb > -w - hp && xb < wName + w + hp) {
          const at = (x) => css(mixA(L, R, M.clamp(x / wName)))
          const a0 = xb - hp - w, a1 = xb - hp, b1 = xb + hp, b0 = xb + hp + w
          grad = `linear-gradient(90deg,${css(L)} 0px,${at(a0)} ${M.f(a0, 1)}px,${sw.color} ${M.f(a1, 1)}px,${sw.color} ${M.f(b1, 1)}px,${at(b0)} ${M.f(b0, 1)}px,${css(R)} ${wName}px)`
        }
      }
      name.style.backgroundImage = grad
      M.op(nameWrap, on * out)
      nameWrap.style.filter = blurCss(bn + ob)
      if (g) {
        const ga = (g.alpha ?? 0.7) * (1 - ease(g.offEase, 'linear')(M.p(t, st + (g.offAt ?? 1.4), g.offDur ?? 1)))
        M.op(glow, ga)
        glow.style.filter = blurCss(g.r ?? 9.5)
      } else glow.style.visibility = 'hidden'
      // claim words: blur + fade, staggered; blur = wordBlur * (1 - eased opacity)
      const wd = o.wordDur ?? 0.43
      wEls.forEach((el, k) => {
        const q = ease(o.wordEase)(M.p(t, st + times[k], wd))
        M.op(el, q * out)
        el.style.color = claimColor
        el.style.filter = blurCss(Math.pow(1 - q, o.wordBlurPow ?? 1) * (o.wordBlur ?? 10) + ob)
      })
      if (dot) {
        const q = ease(o.wordEase)(M.p(t, st + (o.dotAt ?? times[0]), wd))
        M.op(dot, q * out)
        const pc = M.p(t, st + (o.dotWhiteAt ?? times[0] + 0.2), o.dotWhiteDur ?? 0.25)
        dot.style.color = css(mixA(claimColor, R, pc))
        dot.style.filter = blurCss(Math.pow(1 - q, o.wordBlurPow ?? 1) * (o.wordBlur ?? 10) + ob)
      }
      if (icon) {
        const ic = o.icon
        const pi = M.p(t, st + ic.at, ic.dur ?? 0.45)
        const qi = ease(ic.ease)(pi)
        const qb = ease(ic.blurEase || ic.ease)(M.p(t, st + ic.at, ic.blurDur ?? ic.dur ?? 0.45))
        M.op(icon, ic.from != null ? Math.min(1, pi * 50) : qi)
        let f = blurCss((1 - qb) * (ic.blur ?? 10))
        if (ic.from != null) f = (f === 'none' ? '' : f + ' ') + `brightness(${M.f(M.lerp(ic.from, 1, qi), 4)})`
        icon.style.filter = f || 'none'
      }
    }
  })

  /** camera channel {from, to, at, dur, ease} -> value at t (scene-relative at) */
  const chan = (ch, t, st, d0) => (ch ? M.lerp(ch.from, ch.to, ease(ch.ease)(M.p(t, st + ch.at, ch.dur))) : d0)
  // mascot faces in disc units (diameter 1): [eye centre x, y, rotation deg, length]; 'up' = "| \\" upper right,
  // 'down' = "/ /" lower left, 'pair' = "/ /" high, 'peek' = short "| |" upper right, 'side' = short "\ \\"
  const FACES = {
    up: [[-0.045, -0.15, 0], [0.165, -0.145, -25]],
    down: [[-0.28, 0.08, 30], [-0.095, 0.16, 30]],
    ghost: [[-0.053, -0.045, 0], [0.13, -0.045, -25]],
    pair: [[-0.02, -0.14, 8], [0.23, -0.14, 8]],
    peek: [[0.05, -0.12, 0, 0.14], [0.32, -0.15, 0, 0.14]],
    side: [[0.0, -0.09, -30, 0.14], [0.27, -0.13, -30, 0.14]],
  }
  // ghost silhouette traced from the reference (L1 1.5 s), unit = width, box 1 x 0.9725, centroid (0.503, 0.512)
  const GHOST = { path: 'M0.989 0.512L0.989 0.537L0.987 0.563L0.981 0.588L0.973 0.612L0.965 0.636L0.958 0.660L0.966 0.690L0.981 0.725L0.994 0.762L0.997 0.797L0.998 0.833L0.990 0.866L0.968 0.888L0.942 0.907L0.911 0.919L0.880 0.930L0.842 0.931L0.810 0.934L0.780 0.938L0.747 0.935L0.717 0.931L0.692 0.936L0.670 0.946L0.647 0.954L0.623 0.959L0.599 0.963L0.575 0.969L0.551 0.970L0.527 0.970L0.503 0.969L0.479 0.970L0.455 0.970L0.432 0.961L0.407 0.963L0.385 0.953L0.359 0.954L0.339 0.938L0.316 0.931L0.289 0.931L0.261 0.931L0.231 0.931L0.199 0.931L0.164 0.931L0.133 0.923L0.100 0.915L0.066 0.905L0.041 0.886L0.019 0.863L0.003 0.836L-0.001 0.803L0.003 0.766L0.010 0.731L0.027 0.695L0.042 0.661L0.043 0.635L0.035 0.611L0.027 0.587L0.027 0.562L0.019 0.537L0.019 0.512L0.019 0.486L0.019 0.461L0.019 0.435L0.027 0.411L0.026 0.384L0.035 0.360L0.042 0.335L0.050 0.310L0.057 0.285L0.070 0.262L0.082 0.238L0.097 0.217L0.113 0.196L0.129 0.175L0.144 0.153L0.167 0.139L0.183 0.117L0.204 0.101L0.226 0.086L0.248 0.070L0.270 0.054L0.296 0.046L0.318 0.030L0.344 0.023L0.370 0.016L0.396 0.007L0.422 0.002L0.449 -0.001L0.476 -0.001L0.503 -0.002L0.530 -0.001L0.557 -0.001L0.584 0.002L0.610 0.007L0.636 0.016L0.662 0.023L0.688 0.030L0.710 0.046L0.736 0.054L0.758 0.070L0.780 0.086L0.801 0.101L0.823 0.117L0.844 0.133L0.861 0.154L0.880 0.172L0.895 0.195L0.911 0.216L0.919 0.242L0.934 0.263L0.950 0.284L0.958 0.309L0.966 0.334L0.973 0.359L0.982 0.383L0.984 0.409L0.989 0.435L0.989 0.461L0.989 0.486Z', h: 0.9725, cx: 0.503, cy: 0.512, bottom: 0.4605 }

  /* lBubbles: row of mascot bubbles popping in on near-black (L1 row A with labels, row B without).
     items[{ color, label, x, y, d, shape: disc|ghost, face: up|down }]  x/y/d = layout at camera identity
     t0, stagger, popDur, popEase (overshoot bezier, origin = bubble bottom), fadeDur (linear opacity)
     cam { x, y, z: {from, to, at, dur, ease} }  pan/zoom about the frame centre
     fan { px, py, r0, k }  each disc is squashed toward the point (px,py): ratio = r0 - k*|x-px|/960 (3D look)
     wob { period, amp (deg), at }  every bubble rocks: rotation amp*sin(2pi (t-at-phase)/period); item rot/phase/dr tune one bubble
     label { at (after the bubble's t0), dur, size, color, dy (x d), spread, skew {ox, f} }
     vignette: alpha at the frame edge (radial, 0 inside 60 %) */
  reg('lBubbles', (s, c) => {
    c.out = 0
    const o = s
    c.el('div', 'bg', null, c.root, `background:${o.bg || '#050505'}`)
    const layer = c.el('div', null, null, c.root, 'position:absolute;left:0;top:0;width:0;height:0')
    const lab = o.label || null
    const items = (o.items || []).map((it, i) => {
      const d = it.d
      const ghost = it.shape === 'ghost'
      const w = d, h = ghost ? d * GHOST.h : d
      const ox = ghost ? GHOST.cx * d : d / 2, oy = ghost ? GHOST.cy * d : d / 2 // element origin = shape centroid
      const el = c.el('div', null, null, layer, `position:absolute;left:${M.f(-ox, 2)}px;top:${M.f(-oy, 2)}px;width:${M.f(w, 2)}px;height:${M.f(h, 2)}px;transform-origin:${M.f(ox, 2)}px ${M.f(oy, 2)}px`)
      if (ghost) el.innerHTML = `<svg width="${M.f(w, 2)}" height="${M.f(h, 2)}" viewBox="0 0 1 ${GHOST.h}" style="position:absolute;left:0;top:0;overflow:visible" aria-hidden="true"><path d="${GHOST.path}" fill="${it.color}"/></svg>`
      else el.style.cssText += `border-radius:50%;background:${it.color}`
      for (const [ex, ey, er, el2] of FACES[it.face || (ghost ? 'ghost' : 'up')]) {
        const ew = (o.eyeW ?? 0.085) * d, eh = (el2 ?? o.eyeH ?? 0.215) * d
        c.el('div', null, null, el, `position:absolute;left:${M.f(ox + ex * d - ew / 2, 2)}px;top:${M.f(oy + ey * d - eh / 2, 2)}px;width:${M.f(ew, 2)}px;height:${M.f(eh, 2)}px;border-radius:${M.f(ew, 2)}px;background:${o.eye || '#fbfbfb'};transform:rotate(${er}deg)`)
      }
      let lb = null
      if (lab && it.label) lb = c.el('div', null, M.esc(M.clean(it.label)), layer, INTER(lab.weight || 500) + `position:absolute;left:0;top:0;white-space:nowrap;font-size:${lab.size || 30}px;line-height:1;color:${lab.color || '#f2f2f2'}`)
      return { it, el, lb, i, bottom: ghost ? GHOST.bottom * d : d / 2, lw: lb ? lb.offsetWidth : 0, lh: lb ? lb.offsetHeight : 0 }
    })
    const vig = o.vignette ? c.el('div', 'bg', null, c.root, `background:radial-gradient(ellipse ${c.W / 2}px ${c.H / 2}px at 50% 50%,rgba(0,0,0,0) 60%,rgba(0,0,0,${o.vignette}) 90%,rgba(0,0,0,${M.f(o.vignette * 1.7, 3)}) 110%)`) : null
    const st = s.start
    const CX = c.W / 2, CY = c.H / 2
    const pop = ease(o.popEase || [0.25, 1.679, 0.818, 0.918])
    const fan = o.fan || { px: 950, py: 1500, r0: 0.98, k: 0.27 }
    const wob = o.wob || { period: 1.3, amp: 0.25, at: 2.7 }
    return (t) => {
      const tx = chan(o.cam && o.cam.x, t, st, 0), ty = chan(o.cam && o.cam.y, t, st, 0), z = chan(o.cam && o.cam.z, t, st, 1)
      const cam = (x, y) => [CX + tx + z * (x - CX), CY + ty + z * (y - CY)]
      if (vig) M.op(vig, M.p(t, st + (o.t0 ?? 0.35), 0.2))
      for (const b of items) {
        const { it, el, lb, i } = b
        const t0 = st + (o.t0 ?? 0.35) + i * (o.stagger ?? 0.2)
        const sc = pop(M.p(t, t0, o.popDur ?? 0.577))
        const op = M.p(t, t0, o.fadeDur ?? 0.2)
        if (op <= 0) {
          el.style.visibility = 'hidden'
          if (lb) lb.style.visibility = 'hidden'
          continue
        }
        el.style.visibility = ''
        // pop about the bubble bottom, in layout space
        const bx = it.x, by = it.y + b.bottom
        const [ex, ey] = cam(bx, by + sc * (it.y - by))
        // squash toward the fan point (3D tilt look) + per-bubble offset; the bubble rocks (rotation, face included)
        const ang = Math.atan2(ex - fan.px, fan.py - ey) + ((it.rot || 0) * Math.PI) / 180
        // the fan breathes: left bubbles turn one way, right ones the other (sign follows the fan angle)
        const side = M.clamp(ang / ((25 * Math.PI) / 180), -1, 1)
        const rock = side * (((wob.amp ?? 11) * Math.PI) / 180) * Math.sin((2 * Math.PI * (t - st - (wob.at ?? 2.375) - (it.phase || 0))) / (wob.period ?? 1.3))
        const r = Math.max(0.5, fan.r0 - (fan.k * Math.abs(ex - fan.px)) / 960 + (it.dr || 0))
        const sx = Math.sqrt(r), sy = 1 / sx // squash along the radial direction, area kept
        const ca = Math.cos(ang), sa = Math.sin(ang)
        // S = R(ang) diag(sy, sx) R(-ang); then rock: L = R(rock) S
        const s11 = ca * ca * sy + sa * sa * sx, s12 = ca * sa * (sy - sx), s22 = sa * sa * sy + ca * ca * sx
        const cr = Math.cos(rock), sr = Math.sin(rock)
        const a11 = cr * s11 - sr * s12, a12 = cr * s12 - sr * s22, a21 = sr * s11 + cr * s12, a22 = sr * s12 + cr * s22
        const k = z * sc
        el.style.transform = `matrix(${M.f(k * a11, 5)},${M.f(k * a21, 5)},${M.f(k * a12, 5)},${M.f(k * a22, 5)},${M.f(ex, 2)},${M.f(ey, 2)})`
        M.op(el, op)
        if (lb) {
          const pl = M.p(t, t0 + (lab.at ?? 0.37), lab.dur ?? 0.4)
          if (pl <= 0) {
            lb.style.visibility = 'hidden'
            continue
          }
          const lx = it.x + (lab.spread ?? 0.055) * (it.x - CX), ly = it.y + (lab.dy ?? 0.71) * it.d
          const [px, py] = cam(lx, ly)
          const sk = lab.skew ? Math.atan((lab.skew.ox - px) / lab.skew.f) : 0
          lb.style.visibility = ''
          M.op(lb, pl)
          lb.style.transform = `translate(${M.f(px - b.lw / 2, 2)}px,${M.f(py - b.lh / 2, 2)}px) scale(${M.f(z, 4)}) skewX(${M.f((-sk * 180) / Math.PI, 3)}deg)`
          lb.style.transformOrigin = '50% 50%'
        }
      }
    }
  })

  /* lPlane: an app screen on a 3D-tilted plane, filmed by a moving camera (L1 shots 2-6 and 8, L2/L3 UI shots).
     plane { w, h, bg, radius }   the flat screen in its own px
     blocks [{ k: rect|text|avatar|typing|win, x, y, ... , at?, fade? }]  screen content (data, see below)
     view { rx, rz, P }           tilt back (deg), roll (deg, negative = lines rise to the right), perspective px
     cam { fx, fy, s, rx?, rz? }  channels {from, to, at, dur, ease}: screen point at the frame centre, zoom
     vignette { x, y, stops[[r px, alpha]] }  spotlight centre (frame px) and its falloff (measured on L1 shot 3)
     dof { blur, mask }           blurred copy of the plane shown through a screen-space mask (far / near zones)
     fadeIn (s, dissolve over the previous scene), fadeOut { at, dur } to the scene background (fade to black)
     typing block: { k:'typing', x, y, size, text, at, cps | times[], placeholder, color, caret }
     wheel block: { k:'wheel', x, y, lead, leadX, items[], size, lineH, start, steps[{at, from, to, dur, ease}], fade[] }
     words block: { k:'words', x (centre), y, lines[[...]], size, w1{times|at,stagger,dur,color}, w2{...}, strike{i,at,dur,color,word} } */
  const MONO = "font-family:'NMono',ui-monospace,monospace;"
  const blockCss = (b) => `position:absolute;left:${b.x}px;top:${b.y}px;` + (b.w ? `width:${b.w}px;` : '') + (b.h ? `height:${b.h}px;` : '')
  function buildScreen(c, parent, o) {
    const pl = o.plane || {}
    const scr = c.el('div', null, null, parent, `position:absolute;left:0;top:0;width:${pl.w || 1920}px;height:${pl.h || 1200}px;background:${pl.bg || '#f6f6f4'};border-radius:${pl.radius ?? 28}px;overflow:hidden`)
    const live = []
    for (const b of o.blocks || []) {
      let el
      const font = (b.mono ? MONO : INTER(b.weight || 400, b.opsz || 14)) + `font-size:${b.size || 26}px;line-height:${b.lh || 1.3};color:${b.color || '#1d1d1f'};`
      if (b.k === 'rect') el = c.el('div', null, null, scr, blockCss(b) + `background:${b.fill || 'transparent'};border-radius:${b.r || 0}px;` + (b.stroke ? `border:${b.sw || 1.5}px solid ${b.stroke};` : '') + (b.shadow ? `box-shadow:${b.shadow};` : ''))
      else if (b.k === 'text') el = c.el('div', null, M.esc(M.clean(b.text)), scr, blockCss(b) + font + (b.w ? 'white-space:normal;' : 'white-space:pre;') + (b.ls != null ? `letter-spacing:${b.ls}em;` : '') + (b.align ? `text-align:${b.align};` : ''))
      else if (b.k === 'win') {
        el = c.el('div', null, null, scr, blockCss(b))
        ;['#ff5f57', '#febc2e', '#28c840'].forEach((col, i) => c.el('div', null, null, el, `position:absolute;left:${i * (b.gap || 26)}px;top:0;width:${b.d || 16}px;height:${b.d || 16}px;border-radius:50%;background:${col}`))
      } else if (b.k === 'avatar') {
        const d = b.d || 64
        el = c.el('div', null, null, scr, blockCss(b) + `width:${d}px;height:${d}px;border-radius:50%;background:${b.color}`)
        for (const [ex, ey, er, eh] of FACES[b.face || 'up']) {
          const ew = 0.085 * d, h = (eh ?? 0.215) * d
          c.el('div', null, null, el, `position:absolute;left:${M.f(d / 2 + ex * d - ew / 2, 2)}px;top:${M.f(d / 2 + ey * d - h / 2, 2)}px;width:${M.f(ew, 2)}px;height:${M.f(h, 2)}px;border-radius:${M.f(ew, 2)}px;background:#fbfbfb;transform:rotate(${er}deg)`)
        }
      } else if (b.k === 'typing') {
        el = c.el('div', null, null, scr, blockCss(b) + font + 'white-space:pre;')
        const ph = b.placeholder ? c.el('span', null, M.esc(b.placeholder), el, `color:${b.phColor || '#9a9a9e'}`) : null
        const tx = c.el('span', null, '', el)
        const caret = c.el('span', null, null, el, `display:inline-block;width:${b.caretW || 2.5}px;height:1.1em;margin-left:2px;vertical-align:-0.15em;background:${b.caretColor || b.color || '#1d1d1f'}`)
        live.push({ b, ph, tx, caret })
      } else if (b.k === 'wheel') {
        // word wheel (L2): fixed lead word + vertical list; the active slot is white, neighbours fade by distance
        el = c.el('div', null, null, scr, blockCss(b) + INTER(b.weight || 500) + `font-size:${b.size || 160}px;line-height:1;white-space:pre`)
        if (b.lead) c.el('div', null, M.esc(b.lead), el, `position:absolute;left:${b.leadX ?? -620}px;top:0;color:${b.leadColor || '#eba383'}`)
        const rows = (b.items || []).map((w) => c.el('div', null, M.esc(w), el, 'position:absolute;left:0;top:0'))
        live.push({ b, wheel: rows })
      } else if (b.k === 'words') {
        // two-line statement (L2 card): wave 1 fades words in grey, wave 2 turns them dark, optional strike
        el = c.el('div', null, null, scr, blockCss(b) + INTER(b.weight || 500) + `font-size:${b.size || 70}px;line-height:${b.lh || 1.5};white-space:pre;text-align:center;transform:translateX(-50%)`)
        const ws = []
        ;(b.lines || []).forEach((ln) => {
          const row = c.el('div', null, null, el, '')
          ln.forEach((w, k) => {
            if (k) c.el('span', null, ' ', row)
            ws.push(c.el('span', null, M.esc(w), row, 'position:relative;display:inline-block'))
          })
        })
        let bar = null
        if (b.strike) bar = c.el('span', null, null, ws[b.strike.i], `position:absolute;left:-6%;right:-8%;top:52%;height:${b.strike.thick || 0.075}em;border-radius:1em;background:${b.strike.color || '#e0876a'};transform-origin:0 50%;transform:rotate(${b.strike.rot ?? -4}deg) scaleX(0)`)
        live.push({ b, words: ws, bar })
      }
      if (el && b.at != null && !['typing', 'wheel', 'words'].includes(b.k)) live.push({ b, fadeEl: el })
      if (el && b.rot) el.style.transform = `rotate(${b.rot}deg)`
    }
    return (t, st) => {
      for (const L of live) {
        const b = L.b
        if (L.fadeEl) {
          const q = M.p(t, st + b.at, b.fade ?? 0.2)
          M.op(L.fadeEl, q)
          if (b.blurIn) L.fadeEl.style.filter = blurCss((1 - q) * b.blurIn)
          continue
        }
        if (L.wheel) {
          // index = start + sum of eased steps
          let idx = b.start || 0
          for (const sp of b.steps || []) idx += (sp.to - (sp.from ?? 0)) * ease(sp.ease)(M.p(t, st + sp.at, sp.dur))
          const fr = b.fade || [1, 0.55, 0.28, 0.12]
          L.wheel.forEach((row, k) => {
            const d = Math.abs(k - idx)
            const i0 = Math.min(fr.length - 1, Math.floor(d)), i1 = Math.min(fr.length - 1, i0 + 1)
            row.style.transform = `translateY(${M.f((k - idx) * (b.lineH || 190), 2)}px)`
            row.style.color = mix(b.active || '#ffffff', b.near || '#8a8384', Math.min(1, d))
            M.op(row, M.lerp(fr[i0], fr[i1], d - Math.floor(d)))
          })
          continue
        }
        if (L.words) {
          const w1 = b.w1 || {}, w2 = b.w2 || null
          const T1 = (k) => (w1.times ? w1.times[k] : (w1.at || 0) + k * (w1.stagger ?? 0.09))
          const T2 = (k) => (w2.times ? w2.times[k] : (w2.at || 0) + k * (w2.stagger ?? 0.1))
          L.words.forEach((sp, k) => {
            M.op(sp, M.p(t, st + T1(k), w1.dur ?? 0.12))
            let col = w1.color || '#c3bdb5'
            if (w2) col = mix(col, w2.color || '#141414', ease(w2.ease)(M.p(t, st + T2(k), w2.dur ?? 0.15)))
            if (b.strike && k === b.strike.i) col = mix(col, b.strike.word || '#deb099', M.p(t, st + b.strike.at, b.strike.dur ?? 0.3))
            sp.style.color = col
          })
          if (L.bar) {
            const q = ease(b.strike.ease || [0.16, 1, 0.3, 1])(M.p(t, st + b.strike.at, b.strike.dur ?? 0.3))
            L.bar.style.transform = `rotate(${b.strike.rot ?? -4}deg) scaleX(${M.f(q, 4)})`
          }
          continue
        }
        // typing: characters by fixed rate or explicit per-character times; caret blinks when idle
        const text = M.clean(b.text || '')
        const a0 = st + (b.at ?? 0)
        let n = 0
        if (b.times) n = b.times.filter((x) => t >= st + x).length
        else n = Math.max(0, Math.min(text.length, Math.floor((t - a0) * (b.cps || 20) + 1e-6)))
        if (t < a0) n = 0
        const cleared = b.clearAt != null && t >= st + b.clearAt
        L.tx.textContent = cleared ? '' : text.slice(0, n)
        if (L.ph) L.ph.style.display = (n === 0 || cleared) ? '' : 'none'
        const done = b.times ? st + b.times[b.times.length - 1] : a0 + text.length / (b.cps || 20)
        const idle = t < a0 || t > done + 0.05
        const blink = b.blink ?? 0.53
        L.caret.style.opacity = b.caret === false ? '0' : idle ? (Math.floor((t - st) / blink) % 2 === 0 ? '1' : '0') : '1'
      }
    }
  }

  reg('lPlane', (s, c) => {
    c.out = 0
    const o = s
    const st = s.start
    const wrap = c.el('div', null, null, c.root, 'position:absolute;inset:0')
    c.el('div', 'bg', null, wrap, `background:${o.bg || '#050505'}`)
    const v = o.view || { rx: 45, rz: -13.6, P: 1400 }
    const mkCam = (extra) => {
      const camEl = c.el('div', null, null, wrap, `position:absolute;inset:0;perspective:${v.P || 1400}px;perspective-origin:50% 50%;` + (extra || ''))
      const planeEl = c.el('div', null, null, camEl, 'position:absolute;left:0;top:0;transform-style:flat')
      const upd = buildScreen(c, planeEl, o)
      return { camEl, planeEl, upd }
    }
    const sharp = mkCam()
    let soft = null
    if (o.dof) {
      const m = o.dof.mask || 'linear-gradient(170deg,#000 0%,#000 18%,transparent 42%,transparent 70%,#000 100%)'
      soft = mkCam(`filter:blur(${o.dof.blur ?? 6}px);-webkit-mask-image:${m};mask-image:${m}`)
    }
    let vig = null
    if (o.vignette) {
      const g = o.vignette
      const stops = (g.stops || [[380, 0], [450, 0.1], [650, 0.27], [800, 0.43], [950, 0.55], [1150, 0.7], [1400, 0.85]]).map(([r, a]) => `rgba(0,0,0,${a}) ${r}px`).join(',')
      vig = c.el('div', 'bg', null, wrap, `background:radial-gradient(circle at ${g.x ?? 960}px ${g.y ?? 540}px,${stops})`)
    }
    const fo = o.fadeOut
    return (t) => {
      const cam = o.cam || {}
      const fx = chan(cam.fx, t, st, (o.plane && o.plane.w / 2) || 960)
      const fy = chan(cam.fy, t, st, (o.plane && o.plane.h / 2) || 600)
      const sc = chan(cam.s, t, st, 1)
      const rx = chan(cam.rx, t, st, v.rx), rz = chan(cam.rz, t, st, v.rz), ry = chan(cam.ry, t, st, v.ry || 0)
      const tf = `translate(${M.f(c.W / 2 - fx, 2)}px,${M.f(c.H / 2 - fy, 2)}px) rotateZ(${M.f(rz, 3)}deg) rotateX(${M.f(rx, 3)}deg) rotateY(${M.f(ry, 3)}deg) scale(${M.f(sc, 4)})`
      for (const k of soft ? [sharp, soft] : [sharp]) {
        k.planeEl.style.transformOrigin = `${M.f(fx, 2)}px ${M.f(fy, 2)}px`
        k.planeEl.style.transform = tf
        k.upd(t, st)
      }
      const op = fo ? 1 - ease(fo.ease, 'linear')(M.p(t, st + fo.at, fo.dur)) : 1
      // fade to black: the content fades over the scene's own background
      sharp.camEl.style.opacity = M.f(op, 4)
      if (soft) soft.camEl.style.opacity = M.f(op, 4)
      if (vig) vig.style.opacity = M.f(op, 4)
      wrap.style.opacity = o.fadeIn ? M.f(M.p(t, st, o.fadeIn), 4) : '1'
    }
  })

  // TEMP calibration: flat colour patches to measure the render pipeline's colour fidelity
  reg('lPatches', (s, c) => {
    c.out = 0
    c.el('div', 'bg', null, c.root, 'background:#050505')
    ;(s.colors || []).forEach((col, i) => c.el('div', null, null, c.root, `position:absolute;left:${(i % 6) * 320}px;top:${Math.floor(i / 6) * 270}px;width:320px;height:270px;background:${col}`))
    return () => {}
  })
})()
