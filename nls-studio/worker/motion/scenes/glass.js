/* glass: Apple-style liquid glass for storytelling (docs/video-style/rebuild/glass.md).
   glassCard          big number or short statement + small label ("80.000 €" / "IM MONAT")
   glassPill          one strong phrase in a capsule
   glassNotification  iOS-like banner sliding in from the top (icon square, title, one line)
   glassList          a glass panel, 2-4 items appear one by one with a check
   glassStat          two values side by side, before -> after
   The overlay cannot see the video, so it only draws the glass itself: tint, rim, sheen, specular sweep,
   shadow and the content. The frosted picture under each plate is blurred by ffmpeg
   (worker/lib/glass.mjs, glassBlurFilter), with the SAME geometry and motion: both read NLS_GLASS below
   (glass.mjs evaluates this file in a vm), so the plate and its blur can never drift apart.
   Time-pure: every style is a function of t. */
;(function (root) {
  // ------------------------------------------------------------------ shared core (no DOM)
  const G = (root.NLS_GLASS = {})
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
  G.TYPES = ['glassCard', 'glassPill', 'glassNotification', 'glassList', 'glassStat']
  G.N = 4 // superellipse exponent of the corners: continuous ("squircle") corners, 2 would be a circle
  G.CORNER = 1.8 // corner extent R = 1.8 x the nominal radius (same 45-degree cut as a circular radius)
  G.SPRING = [18, 0.72] // entrance spring: ~4 % overshoot, settled after ~420 ms
  G.SPRING_N = [17, 0.78] // notification slide: ~2 % overshoot
  G.FADE_IN = 0.16 // plate opacity 0 -> 1, linear (ffmpeg's fade is linear too)
  G.BLUR_IN = [0.05, 0.2] // frosted layer: delay, duration (linear), so it is full once the scale has settled
  G.OUT = 0.22 // exit, faster than the entrance

  /** closed-form spring step response 0 -> 1 (the same formula is written as an ffmpeg expression) */
  G.spring = (tau, sp) => {
    if (tau <= 0) return 0
    const [w, z] = sp
    const wd = w * Math.sqrt(1 - z * z)
    return 1 - Math.exp(-z * w * tau) * (Math.cos(wd * tau) + ((z * w) / wd) * Math.sin(wd * tau))
  }
  /** exit progress: ease-in quad over the last OUT seconds */
  G.exitQ = (s, t) => Math.pow(clamp((t - (s.end - G.OUT)) / G.OUT), 2)

  // Inter advance widths in em at weights 650-900 (measured in Chrome within ~4 %); only used to size
  // the plates, the scene shrinks the real text to fit
  const cw = (ch) => {
    if (/[0-9]/.test(ch)) return 0.64
    if (ch === ' ') return 0.25
    if (/[.,:;]/.test(ch)) return 0.27
    if (ch === '€') return 0.66
    if (ch === '%') return 0.86
    if (/[!|'’"„“]/.test(ch)) return 0.3
    if (/[-–+]/.test(ch)) return 0.5
    if (/[ijlIíì]/.test(ch)) return 0.3
    if (/[ftr]/.test(ch)) return 0.4
    if (/[mwMW]/.test(ch)) return 0.9
    if (/[A-ZÄÖÜ]/.test(ch)) return 0.72
    return 0.58
  }
  G.textW = (text, px, track = 0) => [...String(text ?? '')].reduce((a, ch) => a + cw(ch) + track, 0) * px

  const list = (s) =>
    (Array.isArray(s.items) ? s.items : [])
      .map((it) => (typeof it === 'string' ? { text: it } : it))
      .filter((it) => it && String(it.text || '').trim())
      .slice(0, 4)
  G.items = list

  /**
   * Plate geometry at rest in stage px (short side 1080): { x, y, w, h, r, R, n, band, ...type sizes }.
   * Portrait: one focus point at y 0.46 with the axis at x 495 (right edge <= 898 below y 803, TikTok UI),
   * banners at the top (y 300, under the app's header). Landscape: centred inside title safe, or the
   * left / right third.
   */
  G.geom = (s, W, H) => {
    const P = H >= W
    const type = s.type
    const band = s.band || (type === 'glassNotification' ? 'top' : 'center')
    let cx, cy, maxW
    if (P) {
      if (band === 'top') [cx, cy, maxW] = [540, 470, 860]
      else if (band === 'lower') [cx, cy, maxW] = [485, 1050, 750]
      else [cx, cy, maxW] = [495, Math.round(H * 0.46), 770]
    } else {
      if (band === 'left') [cx, cy, maxW] = [521, 540, 658]
      else if (band === 'right') [cx, cy, maxW] = [1399, 540, 658]
      else if (band === 'top') [cx, cy, maxW] = [W / 2, 300, 1000]
      else if (band === 'lower') [cx, cy, maxW] = [W / 2, 780, 1000]
      else [cx, cy, maxW] = [W / 2, 540, 1000]
    }
    const g = { band, n: G.N }
    let top = null
    if (type === 'glassCard') {
      const label = String(s.label || '').trim()
      const padX = 68
      let num = P ? 168 : 156
      const text = String(s.display ?? s.text ?? '')
      const nw = G.textW(text, num, -0.035)
      if (nw > maxW - 2 * padX) num = Math.floor((num * (maxW - 2 * padX)) / nw)
      const lab = P ? 34 : 32
      const lw = label ? G.textW(label.toUpperCase(), lab, 0.12) : 0
      Object.assign(g, { num, lab, padX, padTop: 50 })
      g.w = Math.round(clamp(Math.max(G.textW(text, num, -0.035), lw) + 2 * padX, 440, maxW))
      g.h = Math.round(50 + num * 0.98 + (label ? 14 + lab * 1.2 : 0) + 54)
      g.r = 34
    } else if (type === 'glassPill') {
      let px = P ? 58 : 54
      const icon = s.icon ? 1 : 0
      const h = Math.round(px * 2.05)
      const padX = Math.round(px * 0.95)
      const iconW = icon ? Math.round(h * 0.5) + 22 : 0
      const tw = G.textW(String(s.text || ''), px, -0.02)
      if (tw + 2 * padX + iconW > maxW) px = Math.floor((px * (maxW - 2 * padX - iconW)) / tw)
      Object.assign(g, { px, padX, iconW, h })
      g.w = Math.round(clamp(G.textW(String(s.text || ''), px, -0.02) + 2 * padX + iconW, h * 2, maxW))
      g.r = Math.round(h * 0.34)
    } else if (type === 'glassNotification') {
      g.w = Math.min(maxW, P ? 860 : 820)
      g.h = P ? 196 : 180
      g.icon = P ? 116 : 106
      g.pad = Math.round((g.h - g.icon) / 2)
      g.title = P ? 40 : 37
      g.body = P ? 36 : 33
      g.r = 46
      if (band === 'top') top = P ? 300 : 108
    } else if (type === 'glassList') {
      const items = list(s)
      const nItems = Math.max(1, items.length)
      let px = P ? 46 : 44
      const padX = 44, padY = 38
      const check = Math.round(px * 1.3)
      const longest = Math.max(0, ...items.map((it) => G.textW(it.text, px, -0.02)))
      const fixed = 2 * padX + check + 26
      if (longest + fixed > maxW) px = Math.floor((px * (maxW - fixed)) / longest)
      const title = String(s.title || '').trim()
      const titlePx = P ? 30 : 28
      const titleH = title ? Math.round(titlePx * 1.2 + 18) : 0
      const rowH = Math.round((P ? 46 : 44) * 2)
      Object.assign(g, { px, padX, padY, check, rowH, gap: 4, titlePx, titleH })
      g.w = Math.round(clamp(Math.max(longest * (px / (P ? 46 : 44)), title ? G.textW(title.toUpperCase(), titlePx, 0.12) : 0) + fixed, 520, maxW))
      g.h = Math.round(2 * padY + titleH + nItems * rowH + (nItems - 1) * 4)
      g.r = 38
    } else {
      // glassStat
      const b = s.before || {}, a = s.after || {}
      let val = P ? 100 : 116
      const lab = P ? 28 : 28
      const padX = 50, arrow = P ? 60 : 64, colGap = 30
      const colW = (v) => Math.max(G.textW(b.display ?? '', v, -0.035), G.textW(a.display ?? '', v, -0.035))
      const labW = Math.max(G.textW(String(b.label || '').toUpperCase(), lab, 0.12), G.textW(String(a.label || '').toUpperCase(), lab, 0.12))
      const fixed = 2 * padX + arrow + 2 * colGap
      if (2 * Math.max(colW(val), labW) + fixed > maxW) val = Math.floor((val * (maxW - fixed) / 2) / Math.max(1, colW(val)))
      const col = Math.max(colW(val), labW)
      Object.assign(g, { val, lab, padX, arrow, colGap, col })
      g.w = Math.round(clamp(2 * col + fixed, 560, maxW))
      g.h = Math.round(46 + lab * 1.2 + 14 + val * 0.98 + 50)
      g.r = 34
    }
    g.R = Math.min(g.h / 2, g.w / 2, g.r * G.CORNER)
    g.x = Math.round(cx - g.w / 2)
    g.y = top != null ? top : Math.round(cy - g.h / 2)
    return g
  }

  /** motion parameters of a scene: spring, entrance offset / scale, exit offset / scale */
  G.motion = (s, g) => {
    if (s.type === 'glassNotification') {
      const off = -(g.y + g.h + 40) // fully above the frame
      return { sp: G.SPRING_N, dy0: off, s0: 1, dyOut: off, sOut: 1, fadeIn: 0.1, fadeOut: false, blurIn: [0, 0.1], blurOut: false }
    }
    return { sp: G.SPRING, dy0: 30, s0: 0.9, dyOut: 14, sOut: 0.97, fadeIn: G.FADE_IN, fadeOut: true, blurIn: G.BLUR_IN, blurOut: true }
  }
  /** y offset of the plate at time t (stage px) */
  G.dy = (s, g, t) => {
    const m = G.motion(s, g)
    return m.dy0 * (1 - G.spring(t - s.start, m.sp)) + m.dyOut * G.exitQ(s, t)
  }
  G.scale = (s, g, t) => {
    const m = G.motion(s, g)
    return m.s0 + (1 - m.s0) * G.spring(t - s.start, m.sp) - (1 - m.sOut) * G.exitQ(s, t)
  }
  /** plate opacity (linear ramps, like ffmpeg's fade) */
  G.alpha = (s, g, t) => {
    const m = G.motion(s, g)
    const a = clamp((t - s.start) / m.fadeIn)
    return m.fadeOut ? a * (1 - clamp((t - (s.end - G.OUT)) / G.OUT)) : a
  }
  /** frosted layer opacity windows (absolute seconds), read by glass.mjs */
  G.blurFade = (s, g) => {
    const m = G.motion(s, g)
    return { inStart: s.start + m.blurIn[0], inDur: m.blurIn[1], outStart: m.blurOut ? s.end - G.OUT : null, outDur: m.blurOut ? G.OUT : null }
  }

  /** superellipse-cornered rectangle as polygon points (the ffmpeg mask uses the exact same curve) */
  G.points = (w, h, R, n = G.N, k = 18) => {
    const pts = []
    const e = 2 / n
    const corner = (cx, cy, sx, sy, from) => {
      for (let i = 0; i <= k; i++) {
        const th = ((from ? i : k - i) / k) * (Math.PI / 2)
        pts.push([cx + sx * R * Math.pow(Math.cos(th), e), cy + sy * R * Math.pow(Math.sin(th), e)])
      }
    }
    corner(w - R, R, 1, -1, true) // top right: from (w, R) up to (w - R, 0)
    corner(R, R, -1, -1, false) // top left
    corner(R, h - R, -1, 1, true) // bottom left
    corner(w - R, h - R, 1, 1, false) // bottom right
    return pts
  }
  G.path = (w, h, R, n = G.N) =>
    'M' + G.points(w, h, R, n).map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join('L') + 'Z'

  // ------------------------------------------------------------------ overlay scenes (browser only)
  const SC = root.SC
  const M = root.M
  if (!SC || !M) return
  const { reg } = SC

  const INK = '#ffffff'
  // labels on the frosted plate: 88 % white keeps >= 4.5:1 on a plate toned to FROST_MAX (glass.mjs glassTone)
  const SOFT = 'rgba(255,255,255,.88)'
  // white text on the frosted (darkened, see glass.mjs TONE) video: a soft halo keeps it legible on bright footage
  const TSHADOW = 'text-shadow:0 1px 1px rgba(0,0,0,.16),0 2px 14px rgba(0,0,0,.20);'
  const font = (px, wt, track = -0.02, opsz = 32) =>
    `font-family:'NInter',system-ui,sans-serif;font-weight:${wt};font-variation-settings:'opsz' ${opsz};letter-spacing:${track}em;font-size:${px}px;line-height:1;white-space:nowrap;font-variant-numeric:tabular-nums;`
  const LABEL = (px) => font(px, 650, 0.12, 20) + 'text-transform:uppercase;'

  // extra 24-grid glyphs for the notification icons (stroke icons, never emoji)
  const IC = {
    user: ['M12 12a4.2 4.2 0 1 0 0-8.4 4.2 4.2 0 0 0 0 8.4Z', 'M4.5 20.2c1.2-3.6 4-5.4 7.5-5.4s6.3 1.8 7.5 5.4'],
    bag: ['M5 8h14l-1.2 12H6.2Z', 'M9 8V6.5a3 3 0 0 1 6 0V8'],
    bell: ['M6 16.5V11a6 6 0 1 1 12 0v5.5l1.5 1.5h-15Z', 'M10 20.5a2.2 2.2 0 0 0 4 0'],
    euro: ['M17.5 6.6A7 7 0 1 0 17.5 17.4', 'M4.5 10.5h9', 'M4.5 13.5h9'],
  }
  const glyph = (name, size, color, sw = 2.2) => {
    const d = IC[name] || M.IC[name] || M.IC.chat
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d.map((p) => `<path d="${p}"/>`).join('')}</svg>`
  }
  // icon square fills (iOS app-icon style gradients, light from the top)
  const ICON_FILL = {
    chat: ['#6ef08a', '#16b83a'],
    coin: ['#5be38a', '#0f9d58'],
    euro: ['#5be38a', '#0f9d58'],
    user: ['#62c4ff', '#0a74f0'],
    bag: ['#ffb44d', '#f2700f'],
    bell: ['#ff7b72', '#e8332a'],
    check: ['#6ef08a', '#16b83a'],
  }

  /**
   * The glass plate: layered shadow (outside the shape only), white tint, top sheen, 1.3 px rim brighter
   * at the top, a soft inner edge light (thickness), and one specular sweep on entrance. Returns
   * { wrap, body, pose(t) }; body is the content layer.
   */
  function plate(s, c, g) {
    const id = `gl${c.i}`
    const d = G.path(g.w, g.h, g.R)
    const wrap = c.el('div', null, null, c.root, `position:absolute;left:${g.x}px;top:${g.y}px;width:${g.w}px;height:${g.h}px;transform-origin:50% 50%`)
    const big = 260
    wrap.innerHTML = `<svg width="${g.w}" height="${g.h}" viewBox="0 0 ${g.w} ${g.h}" style="position:absolute;left:0;top:0;overflow:visible" aria-hidden="true">
<defs>
<clipPath id="${id}c"><path d="${d}"/></clipPath>
<mask id="${id}m" maskUnits="userSpaceOnUse" x="${-big}" y="${-big}" width="${g.w + 2 * big}" height="${g.h + 2 * big}"><rect x="${-big}" y="${-big}" width="${g.w + 2 * big}" height="${g.h + 2 * big}" fill="#fff"/><path d="${d}" fill="#000"/></mask>
<filter id="${id}b1" x="-20%" y="-20%" width="140%" height="160%"><feGaussianBlur stdDeviation="1.5"/></filter>
<filter id="${id}b2" x="-30%" y="-40%" width="160%" height="200%"><feGaussianBlur stdDeviation="9"/></filter>
<filter id="${id}b3" x="-40%" y="-60%" width="180%" height="240%"><feGaussianBlur stdDeviation="26"/></filter>
<filter id="${id}bi" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="5"/></filter>
<linearGradient id="${id}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".17"/><stop offset=".45" stop-color="#fff" stop-opacity=".10"/><stop offset="1" stop-color="#fff" stop-opacity=".08"/></linearGradient>
<radialGradient id="${id}h" cx=".5" cy="0" r=".75" gradientTransform="translate(0 0) scale(1 ${M.f(Math.min(1, (g.w / g.h) * 0.35), 3)})"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<linearGradient id="${id}r" x1="0" y1="0" x2=".25" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".2" stop-color="#fff" stop-opacity=".42"/><stop offset=".62" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#fff" stop-opacity=".5"/></linearGradient>
<linearGradient id="${id}s" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".26"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
</defs>
<g mask="url(#${id}m)">
<path d="${d}" transform="translate(0 1)" fill="#000" fill-opacity=".16" filter="url(#${id}b1)"/>
<path d="${d}" transform="translate(0 8)" fill="#000" fill-opacity=".20" filter="url(#${id}b2)"/>
<path d="${d}" transform="translate(0 24)" fill="#000" fill-opacity=".24" filter="url(#${id}b3)"/>
</g>
<path d="${d}" fill="url(#${id}f)"/>
<path d="${d}" fill="url(#${id}h)"/>
<g clip-path="url(#${id}c)">
<path d="${d}" fill="none" stroke="#fff" stroke-opacity=".10" stroke-width="16" filter="url(#${id}bi)"/>
<rect data-sweep="1" x="0" y="${-g.h}" width="${Math.round(Math.max(g.h * 1.1, g.w * 0.28))}" height="${g.h * 3}" fill="url(#${id}s)"/>
<path d="${d}" fill="none" stroke="url(#${id}r)" stroke-width="2.6"/>
</g>
</svg>`
    const sweep = wrap.querySelector('[data-sweep]')
    const sw = Number(sweep.getAttribute('width'))
    const body = c.el('div', null, null, wrap, 'position:absolute;inset:0')
    const pose = (t) => {
      const a = G.alpha(s, g, t)
      M.op(wrap, a)
      M.tf(wrap, `translate3d(0,${M.f(G.dy(s, g, t), 2)}px,0) scale(${M.f(G.scale(s, g, t), 4)})`)
      // one sweep across, light from the upper left, on the way in
      const u = M.ioc(M.clamp((t - s.start - 0.16) / 0.8))
      const x = M.lerp(-sw * 1.6, g.w + sw * 0.6, u)
      sweep.setAttribute('transform', `translate(${M.f(x, 1)} 0) skewX(-22)`)
      sweep.style.visibility = u <= 0 || u >= 1 ? 'hidden' : ''
    }
    return { wrap, body, pose }
  }

  /** a content element that rises in at t0: opacity, 16 px up, blur 6 -> 0 (entrance only) */
  const rise = (el, t, t0, o = {}) => {
    const v = M.eo((t - t0) / (o.dur ?? 0.34))
    M.op(el, v)
    M.blur(el, (1 - v) * (o.blur ?? 6))
    M.tf(el, `${o.base || ''} translateY(${M.f((1 - v) * (o.dy ?? 16), 2)}px)`)
  }
  /** spring pop (scale) of an element at t0 */
  const pop = (el, t, t0, from = 0.5, base = '') => {
    const k = M.spring(t, t0, M.POP)
    M.op(el, M.clamp((t - t0) / 0.1))
    M.tf(el, `${base} scale(${M.f(from + (1 - from) * k, 4)})`)
  }
  const fmt = (display, v) => {
    const m = String(display || '').match(/\d[\d.,]*/)
    if (!m) return display
    const dec = /,\d{1,2}$/.test(m[0]) ? m[0].split(',')[1].length : 0
    return display.replace(m[0], Number(v).toLocaleString('de-DE', { minimumFractionDigits: dec, maximumFractionDigits: dec }))
  }

  // ------------------------------------------------------------------ glassCard
  reg('glassCard', (s, c) => {
    c.out = G.OUT
    const g = G.geom(s, c.W, c.H)
    const P = plate(s, c, g)
    const display = M.clean(s.display ?? s.text ?? '')
    const label = M.clean(s.label || '')
    const num = c.el('div', null, M.esc(display), P.body, font(g.num, 800, -0.035) + `position:absolute;left:50%;top:${g.padTop}px;color:${INK};${TSHADOW}`)
    c.fit(num, g.w - 2 * g.padX, g.num, 40)
    const numTop = g.padTop + (g.num - parseFloat(num.style.fontSize)) / 2
    num.style.top = `${M.f(numTop, 1)}px`
    const lab = label ? c.el('div', null, M.esc(label), P.body, LABEL(g.lab) + `position:absolute;left:50%;top:${Math.round(g.padTop + g.num * 0.98 + 14)}px;color:${SOFT};${TSHADOW}`) : null
    if (lab) c.fit(lab, g.w - 2 * g.padX, g.lab, 20)
    const count = Number.isFinite(Number(s.value)) && s.count !== false && /\d/.test(display)
    return (t) => {
      P.pose(t)
      if (count) num.textContent = fmt(display, Number(s.value) * M.ein(M.clamp((t - s.start - 0.06) / 0.9)))
      rise(num, t, s.start + 0.05, { base: 'translateX(-50%)', dy: 22 })
      if (lab) rise(lab, t, s.start + 0.17, { base: 'translateX(-50%)', dy: 12, blur: 4 })
    }
  })

  // ------------------------------------------------------------------ glassPill
  reg('glassPill', (s, c) => {
    c.out = G.OUT
    const g = G.geom(s, c.W, c.H)
    const P = plate(s, c, g)
    const row = c.el('div', null, null, P.body, `position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);display:flex;align-items:center;gap:22px`)
    let ic = null
    if (s.icon) {
      const sz = Math.round(g.h * 0.5)
      ic = c.el('div', null, `<svg width="${sz}" height="${sz}" viewBox="0 0 ${sz} ${sz}" aria-hidden="true"><path d="${G.path(sz, sz, sz / 2, 2)}" fill="#fff" fill-opacity=".92"/></svg><div style="position:absolute;left:0;top:0;width:${sz}px;height:${sz}px;display:grid;place-items:center">${glyph(s.icon === true ? 'check' : s.icon, Math.round(sz * 0.6), '#111', 2.8)}</div>`, row, `position:relative;width:${sz}px;height:${sz}px;flex:none`)
    }
    const words = M.clean(String(s.text || '').replace(/[.]$/, '')).split(/\s+/).filter(Boolean)
    const txt = c.el('div', null, words.map((w) => `<span style="display:inline-block">${M.esc(w)}</span>`).join(' '), row, font(g.px, 750, -0.02) + `color:${INK};${TSHADOW}`)
    c.fit(txt, g.w - 2 * g.padX - g.iconW, g.px, 30)
    const spans = [...txt.children]
    return (t) => {
      P.pose(t)
      if (ic) pop(ic, t, s.start + 0.08, 0.4)
      spans.forEach((sp, k) => rise(sp, t, s.start + 0.08 + k * 0.07, { dy: 14, blur: 5 }))
    }
  })

  // ------------------------------------------------------------------ glassNotification
  reg('glassNotification', (s, c) => {
    c.out = G.OUT
    const g = G.geom(s, c.W, c.H)
    const P = plate(s, c, g)
    const icon = ICON_FILL[s.icon] ? s.icon : 'chat'
    const [c0, c1] = ICON_FILL[icon]
    const isz = g.icon
    const ip = G.path(isz, isz, Math.min(isz / 2, isz * 0.2237 * G.CORNER))
    const ic = c.el('div', null, `<svg width="${isz}" height="${isz}" viewBox="0 0 ${isz} ${isz}" aria-hidden="true"><defs><linearGradient id="gl${c.i}i" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c0}"/><stop offset="1" stop-color="${c1}"/></linearGradient></defs><path d="${ip}" fill="url(#gl${c.i}i)"/><path d="${ip}" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="2"/></svg><div style="position:absolute;inset:0;display:grid;place-items:center">${glyph(icon === 'coin' ? 'euro' : icon, Math.round(isz * 0.56), '#fff', 2.1)}</div>`, P.body, `position:absolute;left:${g.pad}px;top:${g.pad}px;width:${isz}px;height:${isz}px;transform-origin:50% 50%`)
    const tx = g.pad + isz + 26
    const tw = g.w - tx - 34
    const title = c.el('div', null, M.esc(M.clean(s.title || 'Neue Nachricht')), P.body, font(g.title, 700, -0.015, 24) + `position:absolute;left:${tx}px;top:${Math.round(g.h / 2 - g.title * 1.12)}px;color:${INK};${TSHADOW}`)
    const when = c.el('div', null, M.esc(M.clean(s.time || 'jetzt')), P.body, font(Math.round(g.body * 0.84), 550, 0, 20) + `position:absolute;right:30px;top:${Math.round(g.h / 2 - g.title * 1.06)}px;color:${SOFT};${TSHADOW}`)
    c.fit(title, tw - when.offsetWidth - 16, g.title, 24)
    // one line: shrink a little, then ellipsis
    const bodyText = M.clean(s.text || '')
    const body = c.el('div', null, M.esc(bodyText), P.body, font(g.body, 500, -0.01, 20) + `position:absolute;left:${tx}px;top:${Math.round(g.h / 2 + g.body * 0.18)}px;width:${tw}px;overflow:hidden;text-overflow:ellipsis;color:rgba(255,255,255,.92);${TSHADOW}`)
    body.style.width = 'auto'
    c.fit(body, tw, g.body, Math.round(g.body * 0.86))
    body.style.width = `${tw}px`
    return (t) => {
      P.pose(t)
      pop(ic, t, s.start + 0.1, 0.7)
      rise(title, t, s.start + 0.14, { dy: 10, blur: 4 })
      rise(when, t, s.start + 0.18, { dy: 8, blur: 3 })
      rise(body, t, s.start + 0.22, { dy: 10, blur: 4 })
    }
  })

  // ------------------------------------------------------------------ glassList
  reg('glassList', (s, c) => {
    c.out = G.OUT
    const g = G.geom(s, c.W, c.H)
    const P = plate(s, c, g)
    const items = G.items(s)
    const title = M.clean(s.title || '')
    const ttl = title ? c.el('div', null, M.esc(title), P.body, LABEL(g.titlePx) + `position:absolute;left:${g.padX}px;top:${g.padY}px;color:${SOFT};${TSHADOW}`) : null
    const step = Math.min(0.55, (s.end - s.start - 1.4) / Math.max(1, items.length))
    const rows = items.map((it, k) => {
      const at = Number.isFinite(Number(it.t)) ? Number(it.t) : s.start + 0.3 + k * step
      const y = g.padY + g.titleH + k * (g.rowH + g.gap)
      const sz = g.check
      const ring = c.el('div', null, `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.6" fill="none" stroke="#fff" stroke-opacity=".34" stroke-width="1.5"/></svg>`, P.body, `position:absolute;left:${g.padX}px;top:${Math.round(y + (g.rowH - sz) / 2)}px;width:${sz}px;height:${sz}px`)
      const chk = c.el('div', null, `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11.4" fill="#30d158"/><path d="M7 12.4l3.3 3.3L17.2 8.8" fill="none" stroke="#fff" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"/></svg>`, P.body, `position:absolute;left:${g.padX}px;top:${Math.round(y + (g.rowH - sz) / 2)}px;width:${sz}px;height:${sz}px;transform-origin:50% 50%`)
      const tick = chk.querySelector('path')
      const txt = c.el('div', null, M.esc(M.clean(it.text)), P.body, font(g.px, 700, -0.02) + `position:absolute;left:${g.padX + sz + 26}px;top:${Math.round(y + (g.rowH - g.px) / 2)}px;color:${INK};${TSHADOW}`)
      c.fit(txt, g.w - g.padX * 2 - sz - 26, g.px, 26)
      if (k < items.length - 1) c.el('div', null, null, P.body, `position:absolute;left:${g.padX + sz + 26}px;right:${g.padX}px;top:${Math.round(y + g.rowH + g.gap / 2)}px;height:1px;background:rgba(255,255,255,.14)`)
      return { at, ring, chk, tick, txt }
    })
    return (t) => {
      P.pose(t)
      if (ttl) rise(ttl, t, s.start + 0.08, { dy: 10, blur: 4 })
      for (const r of rows) {
        M.op(r.ring, M.clamp((t - s.start - 0.1) / 0.25) * (1 - M.clamp((t - r.at) / 0.12)))
        pop(r.chk, t, r.at, 0.4)
        r.tick.setAttribute('stroke-dashoffset', M.f(1 - M.eo((t - r.at - 0.06) / 0.24), 4))
        rise(r.txt, t, r.at + 0.03, { dy: 14, blur: 5 })
      }
    }
  })

  // ------------------------------------------------------------------ glassStat
  reg('glassStat', (s, c) => {
    c.out = G.OUT
    const g = G.geom(s, c.W, c.H)
    const P = plate(s, c, g)
    const b = s.before || {}, a = s.after || {}
    const colX = [g.padX, g.w - g.padX - g.col]
    const labY = 46, valY = Math.round(46 + g.lab * 1.2 + 14)
    const col = (side, o, ink, k) => {
      const lab = c.el('div', null, M.esc(M.clean(o.label || '')), P.body, LABEL(g.lab) + `position:absolute;left:${colX[k] + g.col / 2}px;top:${labY}px;color:${SOFT};${TSHADOW}`)
      const val = c.el('div', null, M.esc(M.clean(o.display || '')), P.body, font(g.val, 800, -0.035) + `position:absolute;left:${colX[k] + g.col / 2}px;top:${valY}px;color:${ink};${TSHADOW}`)
      c.fit(val, g.col + g.colGap * 0.5, g.val, 34)
      return { lab, val }
    }
    const L = col('before', b, 'rgba(255,255,255,.84)', 0)
    const R = col('after', a, INK, 1)
    // the arrow: a small glass disc with a chevron, between the columns at the value line
    const az = g.arrow
    const arrow = c.el('div', null, `<svg width="${az}" height="${az}" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11.3" fill="#fff" fill-opacity=".16" stroke="#fff" stroke-opacity=".45" stroke-width=".6"/><path d="M7.2 12h9.2M12.8 7.9l4.1 4.1-4.1 4.1" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"/></svg>`, P.body, `position:absolute;left:${Math.round(g.w / 2 - az / 2)}px;top:${Math.round(valY + g.val * 0.5 - az / 2)}px;width:${az}px;height:${az}px;transform-origin:50% 50%`)
    const chev = arrow.querySelector('path')
    const tB = Number.isFinite(Number(b.t)) ? Number(b.t) : s.start + 0.06
    const tA = Number.isFinite(Number(a.t)) ? Math.max(Number(a.t), tB + 0.35) : s.start + 0.62
    const from = Number(b.value), to = Number(a.value)
    const count = Number.isFinite(from) && Number.isFinite(to) && a.count !== false && /\d/.test(a.display || '')
    return (t) => {
      P.pose(t)
      rise(L.lab, t, tB, { base: 'translateX(-50%)', dy: 10, blur: 4 })
      rise(L.val, t, tB + 0.06, { base: 'translateX(-50%)', dy: 18 })
      pop(arrow, t, tA - 0.18, 0.5)
      chev.setAttribute('stroke-dashoffset', M.f(1 - M.eo((t - tA + 0.14) / 0.28), 4))
      rise(R.lab, t, tA, { base: 'translateX(-50%)', dy: 10, blur: 4 })
      rise(R.val, t, tA + 0.05, { base: 'translateX(-50%)', dy: 18 })
      if (count) R.val.textContent = fmt(a.display, M.lerp(from, to, M.ein(M.clamp((t - tA - 0.05) / 0.9))))
    }
  })
})(typeof window !== 'undefined' ? window : globalThis)
