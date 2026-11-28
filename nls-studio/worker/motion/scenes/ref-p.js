/* ref-p: the motion-design template P1-P4 (specs/P1.md ... P4.md, references Downloads/preview-1..4.mp4),
   rebuilt frame by frame (docs/video-style/rebuild/p.md). Full-frame designs draw their own ground;
   scenes that sit on stock footage in the reference (eye macro, icon backdrop, "lives on") draw only
   the graphic layer over the video. Every pose is a pure function of t: per-frame "noise" (glitch
   cells, flicker) comes from a hash of the frame number, never from Math.random or timers.
   Scene types (all text is a field, so the same template shows other words):
     pType     typewriter + underscore cursor + rolling last digit (E1)
     pArc      glyphs on a wave with design-tool boxes/labels, solid -> dot matrix (E2)
     pGrid     glyph-mosaic transitions: ui | dash | text | box (E3, grid glitch)
     pPrompt   3D-tilted prompt bar typing across light/dark app shots cut every ~100 ms (E4)
     pBurst    burst-typed sentence (3 chars per frame) on scanline grey (E5)
     pWall     the sentence on a curved wall of website cards, camera push-in (E5b)
     pSlam     zoom-slam word, hatch fill -> dot-matrix fill (E6)
     pMosaic   colour block glitch over footage (E7)
     pCaption  white caption over footage, typed in steps, optional L-bracket accent + slice glitch
     pDotWord  monospace dot-matrix word with construction lines + inversion strobe (E8)
     pIcons    app-icon tile cycler with a fixed line (E9)
     pTunnel   character tunnel / particle burst behind a 3D-tilted line
     pTube     word + vertical neon tube (enters italic, straightens)
     pBeam     word + dotted light cone
     pRing     particle ring with a centred line, colour phases + inversion flash
     pPosts    typed word left + post cards swapping right
     pLogo     logo sting: dash glitch, mark on black, hard cut to white end card */
;(function () {
  const { reg } = window.SC
  const M = window.M
  const FPS = 60

  // ---------- fonts (Inter text cut = opsz 14 matches the reference glyphs exactly; Plex Mono for labels)
  const st = document.createElement('style')
  st.textContent =
    "@font-face{font-family:'PInter';src:url('../../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2') format('woff2');font-weight:100 900;font-style:normal}" +
    "@font-face{font-family:'PInter';src:url('../../node_modules/@fontsource-variable/inter/files/inter-latin-wght-italic.woff2') format('woff2');font-weight:100 900;font-style:italic}" +
    "@font-face{font-family:'PMono';src:url('../../node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2') format('woff2');font-weight:400}" +
    "@font-face{font-family:'PMono';src:url('../../node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2') format('woff2');font-weight:500}" +
    "@font-face{font-family:'PMono';src:url('../../node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-600-normal.woff2') format('woff2');font-weight:600}"
  document.head.append(st)
  for (const f of ['500 40px PInter', 'italic 600 40px PInter', '400 20px PMono', '500 20px PMono', '600 20px PMono']) document.fonts.load(f).catch(() => null)
  const FAM = 'PInter,NInter,system-ui,sans-serif'
  const MONO = "PMono,'IBM Plex Mono',ui-monospace,monospace"

  // ---------- helpers
  const frameOf = (t) => Math.floor(t * FPS + 1e-3)
  const hash = (a, b = 0, c = 0, d = 0) => {
    let h = 2166136261 ^ Math.imul(a | 0, 374761393)
    h = Math.imul(h ^ (b | 0), 668265263) ^ Math.imul(c | 0, 2246822519) ^ Math.imul(d | 0, 3266489917)
    h = Math.imul(h ^ (h >>> 15), 2246822507)
    h = Math.imul(h ^ (h >>> 13), 3266489909)
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296
  }
  /** piecewise-linear lookup of a curve sampled at equal steps, u in 0..1 */
  const lut = (a, u) => {
    u = M.clamp(u) * (a.length - 1)
    const i = Math.min(a.length - 2, Math.floor(u))
    return a[i] + (a[i + 1] - a[i]) * (u - i)
  }
  /** keyframes [[t, a, b, ...], ...] -> interpolated [a, b, ...] at t (clamped) */
  const keyAt = (ks, t) => {
    if (t <= ks[0][0]) return ks[0].slice(1)
    for (let i = 1; i < ks.length; i++) {
      if (t <= ks[i][0]) {
        const u = (t - ks[i - 1][0]) / (ks[i][0] - ks[i - 1][0])
        return ks[i].slice(1).map((v, j) => ks[i - 1][j + 1] + (v - ks[i - 1][j + 1]) * u)
      }
    }
    return ks[ks.length - 1].slice(1)
  }
  const abs = (c, parent, css = '', html = null, tag = 'div') => c.el(tag, null, html, parent || c.root, 'position:absolute;' + css)
  const plate = (c, bg) => c.el('div', 'bg', null, c.root, `background:${bg}`)
  const scan = (c, a, parent) =>
    c.el('div', 'bg', null, parent || c.root, `background:repeating-linear-gradient(180deg,rgba(0,0,0,0) 0 2px,rgba(0,0,0,${a}) 2px 4px)`)
  const vig = (stops) => `radial-gradient(ellipse farthest-corner at 50% 50%,${stops})`
  const svgNS = 'http://www.w3.org/2000/svg'
  const svgEl = (tag, attrs = {}, parent) => {
    const n = document.createElementNS(svgNS, tag)
    for (const k in attrs) n.setAttribute(k, attrs[k])
    if (parent) parent.append(n)
    return n
  }
  const stageSvg = (c, parent) => {
    const s = svgEl('svg', { width: c.W, height: c.H, viewBox: `0 0 ${c.W} ${c.H}` })
    s.style.cssText = 'position:absolute;left:0;top:0;overflow:visible'
    ;(parent || c.root).append(s)
    return s
  }
  const canvas = (c, parent) => {
    const cv = c.el('canvas', null, null, parent || c.root, `position:absolute;left:0;top:0;width:${c.W}px;height:${c.H}px`)
    const dpr = window.devicePixelRatio || 1
    cv.width = Math.max(1, Math.round(c.W * dpr))
    cv.height = Math.max(1, Math.round(c.H * dpr))
    const g = cv.getContext('2d')
    const clear = () => {
      g.setTransform(1, 0, 0, 1, 0, 0)
      g.clearRect(0, 0, cv.width, cv.height)
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    clear()
    return { cv, g, dpr, clear }
  }
  const mctx = document.createElement('canvas').getContext('2d')
  const meas = (txt, font) => {
    mctx.font = font
    return mctx.measureText(txt)
  }
  /** offscreen coverage raster: draw(g) paints white; returns cov(x0, y0, x1, y1) = mean alpha in the box */
  const raster = (w, h, draw) => {
    w = Math.max(1, Math.ceil(w))
    h = Math.max(1, Math.ceil(h))
    const cv = document.createElement('canvas')
    cv.width = w
    cv.height = h
    const g = cv.getContext('2d')
    g.fillStyle = '#fff'
    g.strokeStyle = '#fff'
    draw(g)
    const d = g.getImageData(0, 0, w, h).data
    const W1 = w + 1
    const I = new Float64Array(W1 * (h + 1))
    for (let y = 0; y < h; y++) {
      let row = 0
      for (let x = 0; x < w; x++) {
        row += d[(y * w + x) * 4 + 3] / 255
        I[(y + 1) * W1 + x + 1] = I[y * W1 + x + 1] + row
      }
    }
    return (x0, y0, x1, y1) => {
      x0 = Math.max(0, Math.min(w, Math.round(x0)))
      x1 = Math.max(0, Math.min(w, Math.round(x1)))
      y0 = Math.max(0, Math.min(h, Math.round(y0)))
      y1 = Math.max(0, Math.min(h, Math.round(y1)))
      const area = (x1 - x0) * (y1 - y0)
      if (area <= 0) return 0
      return (I[y1 * W1 + x1] - I[y0 * W1 + x1] - I[y1 * W1 + x0] + I[y0 * W1 + x0]) / area
    }
  }
  /** baseline offset of a line-height:1 block at font size px (Inter: ascender .96875, descender .2421875) */
  const BASE = (px) => px * (0.5 + (0.96875 - 0.2421875) / 2)
  const times = (s, n, step = 0.05, lead = 0.033) =>
    Array.isArray(s.times) && s.times.length >= n ? s.times.map(Number) : Array.from({ length: n }, (_, i) => s.start + lead + i * step)
  /** count of visible chars from [[t, n], ...] steps (absolute times) */
  const stepCount = (steps, t, dflt = 0) => {
    let n = dflt
    for (const [ts, k] of steps) if (t >= ts - 1e-4) n = k
    return n
  }
  /** fixed screen layout for landscape; portrait keeps the composition and shrinks to the width */
  const fitK = (c, need, margin = 90) => Math.min(1, (c.W - 2 * margin) / Math.max(1, need))

  // ---------- glyph-mosaic cell painter (shared by pGrid, pSlam dots, pLogo dashes)
  const cellGlyph = (g, kind, x, y, s, stroke, fill, lw = 2) => {
    const i = lw / 2
    if (fill) {
      g.fillStyle = fill
      g.fillRect(x, y, s, s)
    }
    g.strokeStyle = stroke
    g.lineWidth = lw
    g.beginPath()
    if (kind === 'circle') {
      g.arc(x + s / 2, y + s / 2, s * 0.43, 0, Math.PI * 2)
    } else if (kind === 'xbox' || kind === 'diag' || kind === 'dot' || kind === 'box') {
      g.rect(x + i + 1, y + i + 1, s - lw - 2, s - lw - 2)
      if (kind === 'xbox') {
        g.moveTo(x + 2, y + 2)
        g.lineTo(x + s - 2, y + s - 2)
        g.moveTo(x + s - 2, y + 2)
        g.lineTo(x + 2, y + s - 2)
      } else if (kind === 'diag') {
        g.moveTo(x + 2, y + s - 2)
        g.lineTo(x + s - 2, y + 2)
      }
    } else if (kind === 'x') {
      g.moveTo(x + 2, y + 2)
      g.lineTo(x + s - 2, y + s - 2)
      g.moveTo(x + s - 2, y + 2)
      g.lineTo(x + 2, y + s - 2)
    }
    g.stroke()
    if (kind === 'dot') {
      g.fillStyle = stroke
      const d = Math.max(2, s * 0.14)
      g.fillRect(x + s / 2 - d / 2, y + s / 2 - d / 2, d, d)
    }
    if (kind === 'tri' || kind === 'trid') {
      g.fillStyle = kind === 'tri' ? stroke : '#2e2e2e'
      g.beginPath()
      g.moveTo(x + s - 2, y + 3)
      g.lineTo(x + s - 2, y + s - 2)
      g.lineTo(x + 3, y + s - 2)
      g.closePath()
      g.fill()
    }
  }

  // =====================================================================================
  // pType: "In 2024_" typewriter, hard-on characters, underscore cursor, last digit as a reel
  // measured P1: Inter 500 (text cut) 290 px, tracking -1.17 %, ink #141414, I at x 22.1 % W,
  // baseline 59.6 % H; reel digits 112 %, pitch 326 px, neighbours 27 % ink + 1.5 px blur,
  // roll curve sampled per frame (f22..f33 of preview-1), cursor 145 x 20 px on the baseline.
  const ROLL = [0, 0.007, 0.04, 0.111, 0.235, 0.429, 0.661, 0.822, 0.924, 0.976, 0.998, 1]
  const PLATE_E1 = vig('#eeeeee 0%,#ebebeb 40%,#eaeaea 50%,#e5e5e5 60%,#dddddd 70%,#d7d7d7 80%,#d0d0d0 87%,#c5c5c5 100%')
  reg('pType', (s, c) => {
    c.out = 0
    plate(c, s.bg || PLATE_E1)
    const text = M.clean(s.text ?? 'In 2024')
    const reelOn = s.reel !== false && /\d$/.test(text)
    const pre = reelOn ? text.slice(0, -1) : text
    const tm = times(s, text.length)
    const wt = s.weight ?? 500
    const ink = s.ink ?? '#141414'
    const R = s.reelScale ?? 1.12
    let F = s.size ?? 290
    const font = (px) => `${wt} ${px}px PInter`
    const need = (px) => meas(pre, font(px)).width + pre.length * (s.ls ?? -0.0117) * px + meas('0', font(px * R)).width + 0.62 * px
    F *= fitK(c, need(F), c.portrait ? 70 : 150)
    const lay = abs(c, c.root, 'left:0;top:0')
    const line = abs(c, lay, `left:0;top:0;white-space:pre;font-family:${FAM};font-weight:${wt};font-size:${F}px;line-height:1;letter-spacing:${s.ls ?? -0.0117}em;color:${ink}`)
    const spans = [...pre].map((ch) => c.el('span', null, ch === ' ' ? ' ' : M.esc(ch), line, 'visibility:hidden'))
    const lsb = -meas(pre[0] || '0', font(F)).actualBoundingBoxLeft
    const inkX = c.portrait ? (c.W - need(F)) / 2 + 20 : c.W * (s.x ?? 0.2208)
    const x0 = inkX - lsb
    const base = c.H * (s.y ?? (c.portrait ? 0.5 + 0.0567 * (F / 290) * (1080 / 1920) : 0.5963))
    line.style.left = M.f(x0, 2) + 'px'
    line.style.top = M.f(base - BASE(F), 2) + 'px'
    const preW = line.offsetWidth
    const k = F / 290
    const F2 = F * R
    const pitch = F2 * 1.003
    const reelX = x0 + preW + (s.reelDx ?? -6) * k
    const activeBase = base + (s.reelDy ?? 10) * k
    const col = abs(c, lay, `left:${M.f(reelX, 2)}px;top:0;font-family:${FAM};font-weight:${wt};font-size:${F2}px;line-height:1;color:${ink};white-space:pre;display:none`)
    const cells = Array.from({ length: 7 }, () => abs(c, col, 'left:0;top:0', '0'))
    const d0 = reelOn ? +text.slice(-1) : 0
    const curX = reelX + meas(String(d0), font(F2)).actualBoundingBoxRight + (s.cursorGap ?? 10) * k
    const cur = abs(c, lay, `left:${M.f(curX, 2)}px;top:${M.f(base - 0.069 * F, 2)}px;width:${M.f(0.5 * F, 2)}px;height:${M.f(0.069 * F, 2)}px;background:${ink};display:none`)
    const roll = Array.isArray(s.roll) ? s.roll : null
    return (t) => {
      spans.forEach((sp, i) => (sp.style.visibility = t >= tm[i] - 1e-4 ? 'visible' : 'hidden'))
      const on = reelOn && t >= tm[text.length - 1] - 1e-4
      col.style.display = on ? '' : 'none'
      cur.style.display = on && s.cursor !== false ? '' : 'none'
      if (!on) return
      let p = d0
      let v = 0
      if (roll) {
        const u = (t - roll[0]) / (roll[1] - roll[0])
        p += roll[2] * lut(ROLL, u)
        v = Math.abs(roll[2] * (lut(ROLL, u + 0.5 / 11 / 1) - lut(ROLL, u - 0.5 / 11))) * pitch / ((roll[1] - roll[0]) / 11 * FPS)
      }
      const b0 = Math.floor(p)
      cells.forEach((el, i) => {
        const d = b0 - 3 + i
        const y = activeBase + (d - p) * pitch
        const dist = Math.abs(d - p) * pitch
        el.textContent = String(((d % 10) + 10) % 10)
        el.style.top = M.f(y - BASE(F2), 2) + 'px'
        const act = dist < pitch / 2
        // measured falloff: 27 % ink at one pitch, ~21 % at 1.3 pitches, gone by 1.6 pitches
        const dp = dist / pitch
        const a = act ? 1 : Math.min(0.5, 0.27 * Math.pow(1 / Math.max(0.01, dp), 0.9)) * M.clamp((1.62 - dp) / 0.32)
        el.style.opacity = M.f(a, 3)
        el.style.visibility = a < 0.01 || y < -pitch || y > c.H + pitch ? 'hidden' : ''
        const mb = Math.min(6, v * 0.06)
        el.style.filter = act ? 'none' : `blur(${M.f(1.5 + mb, 2)}px)`
      })
    }
  })

  // =====================================================================================
  // pArc: glyphs on a moving wave with design-tool annotation (red boxes, green anchors, mono
  // labels, dashed guide ellipse) on black; the glyph fill switches to a 16 px dot matrix at dotAt.
  // Tracks measured on preview-1 f34-f66 (every 4th frame): [cx, cy, angle] per glyph.
  const ARC_KEYS = [0, 4, 8, 12, 16, 20, 24, 28, 32]
  const ARC_P1 = [
    { ch: 'I', box: [-48, 70], k: [211, 453.7, 29, 214.9, 457.7, 32, 218.4, 463, 34.25, 222, 469.2, 35.5, 225.6, 476.6, 35.75, 229.1, 484.5, 35.5, 233, 493.2, 34.75, 236.3, 502, 34.5, 240.2, 511.3, 34.5] },
    { ch: 'n', box: [-118, 131], k: [400, 539.1, 18, 403.6, 546.3, 18.25, 407, 554.4, 17.75, 410.9, 563.2, 17.25, 414.3, 572.2, 17.25, 418, 581.5, 17.5, 421.6, 590.8, 18.25, 425.1, 599.5, 19.25, 429, 607.9, 19.5] },
    { ch: '2', box: [-123, 131], k: [778, 590.7, 12.75, 782, 599.8, 13.5, 785.3, 608.2, 13.25, 788.8, 615.8, 12, 792.7, 622.7, 10.25, 796.1, 628.5, 7, 799.9, 633.1, 4.25, 803.3, 636.8, 1.5, 806.9, 638.7, -0.25] },
    { ch: '0', box: [-131, 135], k: [1050.5, 624.8, 10.25, 1054.2, 630.3, 7.25, 1058, 634.5, 4.5, 1061.3, 637.6, 1, 1065, 639.2, -1, 1068.8, 639.5, -2.25, 1072.5, 638.1, -3.75, 1076.2, 635.7, -4, 1080, 631.8, -4.5] },
    { ch: '2', box: [-129, 126], k: [1323.1, 639.4, -1.5, 1326.9, 639.2, -3.75, 1330.2, 637.4, -4.75, 1334, 634.4, -5.25, 1337.7, 630.2, -5.75, 1341, 624.6, -6.25, 1344.8, 618.2, -7.25, 1348.6, 610.8, -9.25, 1352.2, 602.5, -11] },
    { ch: '6', box: [-134, 126], k: [1592.3, 628.9, -7, 1596, 622.9, -7.25, 1599.4, 616.2, -7.75, 1603.1, 608.4, -9, 1606.6, 600.1, -10.5, 1610.4, 591.2, -12.5, 1613.9, 582, -14, 1617.7, 572.6, -14.75, 1620.9, 563.7, -14.5] },
  ]
  // guide ellipse (fitted per frame): [frame, cx, cy, rx, ry, rotDeg]
  const ARC_ELL = [
    [0, 979, 614, 664, 396, 0.5],
    [16, 994, 615, 664, 395, -3],
    [32, 1012, 615, 664, 394, -7.5],
  ]
  reg('pArc', (s, c) => {
    c.out = 0
    plate(c, '#000')
    const k = c.portrait ? c.W / 1920 : 1
    const oy = c.portrait ? (c.H - 1080 * k) / 2 : 0
    const F = 393
    const text = M.clean(s.text ?? 'In 2026')
    // glyph tracks: the measured six for "In 2026", otherwise spread along the measured wave by advance
    let G = ARC_P1
    if (text !== 'In 2026') {
      const chars = [...text]
      const adv = chars.map((ch) => meas(ch, `500 ${F}px PInter`).width)
      const total = adv.reduce((a, b) => a + b, 0)
      const span = [ARC_P1[0].k[0], ARC_P1[5].k[0]]
      let acc = 0
      G = []
      const kx = (span[1] - span[0]) / Math.max(1, total - adv[0] / 2 - adv[adv.length - 1] / 2)
      chars.forEach((ch, i) => {
        const cx = span[0] + (acc + adv[i] / 2 - adv[0] / 2) * kx
        acc += adv[i]
        if (ch === ' ') return
        const kk = []
        for (let j = 0; j < ARC_KEYS.length; j++) {
          // interpolate y/angle between measured tracks at this x (key 0 positions as the abscissa)
          const xs = ARC_P1.map((g) => g.k[0])
          let a = 0
          while (a < xs.length - 2 && cx > xs[a + 1]) a++
          const u = M.clamp((cx - xs[a]) / (xs[a + 1] - xs[a]), -0.5, 1.5)
          const A = ARC_P1[a].k, B = ARC_P1[a + 1].k
          kk.push(A[j * 3] + (B[j * 3] - A[j * 3]) * u, A[j * 3 + 1] + (B[j * 3 + 1] - A[j * 3 + 1]) * u, A[j * 3 + 2] + (B[j * 3 + 2] - A[j * 3 + 2]) * u)
        }
        const w = meas(ch, `500 ${F}px PInter`).width
        G.push({ ch, box: [-w / 2 - 14, w / 2 + 14], k: kk })
      })
    }
    const lay = abs(c, c.root, `left:0;top:0;width:${c.W}px;height:${c.H}px;transform-origin:0 0;transform:translateY(${oy}px) scale(${k})`)
    const svg = stageSvg({ W: 1920, H: 1080 }, lay)
    const guide = svgEl('g', { fill: 'none', stroke: '#d4d4d4', 'stroke-width': 2, 'stroke-dasharray': '9 7' }, svg)
    const ellUp = svgEl('path', {}, guide)
    const ellLo = svgEl('path', {}, guide)
    const wave = svgEl('path', {}, guide)
    const tail = svgEl('path', {}, guide)
    const arrows = svgEl('path', { fill: 'none', stroke: '#d4d4d4', 'stroke-width': 2, 'stroke-dasharray': 'none', 'stroke-linecap': 'round' }, svg)
    const glyphs = G.map((g, i) => {
      const grp = svgEl('g', {}, svg)
      const b = g.box
      svgEl('rect', { x: b[0], y: -149, width: b[1] - b[0], height: 320, fill: 'none', stroke: '#d7324c', 'stroke-width': 2 }, grp)
      const txt = svgEl('text', { x: (b[0] + b[1]) / 2 + (g.dx ?? 0), y: 163.5, 'text-anchor': 'middle', fill: '#f6f6f6' }, grp)
      txt.style.cssText = `font-family:${FAM};font-weight:500;font-size:${F}px`
      txt.textContent = g.ch
      const lx = svgEl('text', { x: b[0] + 10, y: -158, fill: '#ececec' }, grp)
      const ly = svgEl('text', { x: b[0] + 110, y: -158, fill: '#ececec' }, grp)
      lx.style.cssText = ly.style.cssText = `font-family:${MONO};font-size:21px`
      return { g, grp, txt, lx, ly, i }
    })
    const dots = svgEl('g', { fill: '#33cd62' }, svg)
    const dotEls = G.map(() => svgEl('circle', { r: 6, cx: 0, cy: 0 }, dots))
    // dot-matrix coverage per glyph (16 px cells in the glyph frame, gaps at u = 16k, v = 3.6 + 16k)
    const CELL = 16
    const covs = G.map((g) => {
      const cx0 = 220, cy0 = 220
      const cov = raster(440, 440, (q) => {
        q.font = `500 ${F}px PInter`
        q.textAlign = 'center'
        q.textBaseline = 'alphabetic'
        q.fillText(g.ch, cx0 + (g.box[0] + g.box[1]) / 2 + (g.dx ?? 0), cy0 + 163.5)
      })
      const cells = []
      for (let v = -144 + 3.6; v < 175; v += CELL)
        for (let u = Math.floor(g.box[0] / CELL) * CELL; u < g.box[1]; u += CELL) {
          const cv = cov(cx0 + u, cy0 + v, cx0 + u + CELL, cy0 + v + CELL)
          if (cv > 0.12) cells.push([u, v, cv])
        }
      return cells
    })
    const cvs = canvas({ W: 1920, H: 1080, el: c.el, root: lay }, lay)
    cvs.cv.style.display = 'none'
    scan(c, s.scan ?? 0.08)
    const dotAt = s.dotAt ?? s.start + 0.367
    const pose = (t) => {
      const fr = (t - s.start) * FPS
      const kf = M.clamp(fr, 0, 32) // measured window; longer scenes hold the drift rate
      const extra = Math.max(0, fr - 32)
      const P = G.map((g) => {
        const j = Math.min(ARC_KEYS.length - 2, Math.floor(kf / 4))
        const u = (kf - ARC_KEYS[j]) / 4
        const a = g.k.slice(j * 3, j * 3 + 3), b = g.k.slice(j * 3 + 3, j * 3 + 6)
        const r = a.map((v, q) => v + (b[q] - v) * u)
        if (extra > 0) {
          const A = g.k.slice(21, 24), B = g.k.slice(24, 27)
          r[0] += (B[0] - A[0]) / 4 * extra
          r[1] += (B[1] - A[1]) / 4 * extra
          r[2] += (B[2] - A[2]) / 4 * extra
        }
        return r
      })
      const [ex, ey, erx, ery, erot] = keyAt(ARC_ELL, kf)
      const rad = (erot * Math.PI) / 180
      const ept = (phi) => {
        const p = (phi * Math.PI) / 180
        const x = erx * Math.cos(p), y = ery * Math.sin(p)
        return [ex + x * Math.cos(rad) - y * Math.sin(rad), ey + x * Math.sin(rad) + y * Math.cos(rad)]
      }
      const arcD = (a0, a1) => {
        let d = ''
        for (let a = a0; a <= a1 + 1e-6; a += 3) {
          const [x, y] = ept(a)
          d += (d ? 'L' : 'M') + M.f(x, 1) + ' ' + M.f(y, 1)
        }
        return d
      }
      ellUp.setAttribute('d', arcD(214, 342))
      // lower guide: ellipse arc plus a lead-in that rises to the second glyph's box (bottom-left corner)
      const g1 = P[Math.min(1, P.length - 1)], gb = G[Math.min(1, G.length - 1)].box
      const r1 = (g1[2] * Math.PI) / 180
      const cxn = g1[0] + (gb[0] + 30) * Math.cos(r1) - 171 * Math.sin(r1), cyn = g1[1] + (gb[0] + 30) * Math.sin(r1) + 171 * Math.cos(r1)
      const [lx0, ly0] = ept(132)
      ellLo.setAttribute('d', `M${M.f(cxn, 1)} ${M.f(cyn, 1)}Q${M.f(lx0 - 40, 1)} ${M.f(ly0 - 20, 1)} ${M.f(lx0, 1)} ${M.f(ly0, 1)}` + arcD(24, 132).replace(/^M/, 'L').split('L').reverse().filter(Boolean).map((p) => 'L' + p).join(''))
      // wave through anchors (Catmull-Rom)
      const pts = P.map((p) => [p[0], p[1]])
      let d = `M${M.f(pts[0][0], 1)} ${M.f(pts[0][1], 1)}`
      const mids = []
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)]
        const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
        const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
        d += `C${M.f(c1[0], 1)} ${M.f(c1[1], 1)} ${M.f(c2[0], 1)} ${M.f(c2[1], 1)} ${M.f(p2[0], 1)} ${M.f(p2[1], 1)}`
        // midpoint + tangent of the cubic at 0.5
        const q = 0.5
        const mx = (1 - q) ** 3 * p1[0] + 3 * (1 - q) ** 2 * q * c1[0] + 3 * (1 - q) * q * q * c2[0] + q ** 3 * p2[0]
        const my = (1 - q) ** 3 * p1[1] + 3 * (1 - q) ** 2 * q * c1[1] + 3 * (1 - q) * q * q * c2[1] + q ** 3 * p2[1]
        const tx = 0.75 * (c2[0] - p1[0]) + 0.75 * (p2[0] - c1[0]), ty = 0.75 * (c2[1] - p1[1]) + 0.75 * (p2[1] - c1[1])
        mids.push([mx, my, Math.atan2(ty, tx)])
      }
      wave.setAttribute('d', d)
      const last = pts[pts.length - 1]
      const [tx1, ty1] = ept(22)
      tail.setAttribute('d', `M${M.f(last[0], 1)} ${M.f(last[1], 1)}Q${M.f(last[0] - 30, 1)} ${M.f((last[1] + ty1) / 2 + 40, 1)} ${M.f(tx1, 1)} ${M.f(ty1, 1)}`)
      // chevrons on the wave (pointing along it) and on the ellipse (top: left, bottom: right)
      const chev = ([x, y, a]) => {
        const L = 11, s1 = a + Math.PI - 0.6, s2 = a + Math.PI + 0.6
        return `M${M.f(x + L * Math.cos(s1), 1)} ${M.f(y + L * Math.sin(s1), 1)}L${M.f(x, 1)} ${M.f(y, 1)}L${M.f(x + L * Math.cos(s2), 1)} ${M.f(y + L * Math.sin(s2), 1)}`
      }
      const top = ept(268), top2 = ept(266)
      const bot = ept(92), bot2 = ept(94)
      arrows.setAttribute('d', mids.map(chev).join('') + chev([top2[0], top2[1], Math.atan2(top2[1] - top[1], top2[0] - top[0])]) + chev([bot2[0], bot2[1], Math.atan2(bot2[1] - bot[1], bot2[0] - bot[0])]))
      const dotsOn = t >= dotAt - 1e-4
      glyphs.forEach(({ grp, txt, lx, ly }, i) => {
        const [x, y, a] = P[i]
        grp.setAttribute('transform', `translate(${M.f(x, 2)} ${M.f(y, 2)}) rotate(${M.f(a, 3)})`)
        txt.style.visibility = dotsOn ? 'hidden' : 'visible'
        lx.textContent = 'x: ' + Math.round(0.62 * x + 140)
        ly.textContent = 'y: ' + Math.round(0.56 * y + 104)
        dotEls[i].setAttribute('cx', M.f(x, 2))
        dotEls[i].setAttribute('cy', M.f(y, 2))
      })
      cvs.cv.style.display = dotsOn ? '' : 'none'
      if (dotsOn) {
        const g = cvs.g
        cvs.clear()
        g.fillStyle = '#f2f2f2'
        const f = frameOf(t)
        G.forEach((gl, i) => {
          const [x, y, a] = P[i]
          const r = (a * Math.PI) / 180
          const co = Math.cos(r), si = Math.sin(r)
          g.setTransform(cvs.dpr * co, cvs.dpr * si, -cvs.dpr * si, cvs.dpr * co, cvs.dpr * x, cvs.dpr * y)
          for (const [u, v, cv] of covs[i]) {
            const n = hash(i * 977 + u, v * 13, f >> 1)
            if (cv > 0.5 + (n - 0.5) * 0.55) g.fillRect(u + 0.75, v + 0.75, CELL - 1.5, CELL - 1.5)
          }
        })
        g.setTransform(cvs.dpr, 0, 0, cvs.dpr, 0, 0)
      }
    }
    return pose
  })

  // =====================================================================================
  // pGrid: glyph-mosaic transition. Each cell shows the mean colour of a source picture plus a
  // glyph picked by luminance (dark: circle, mid: X-box, light-mid: diagonal box, light: box + dot),
  // with a few random accent cells, re-rolled every 2 frames.
  //   variant 'ui'   30 px cells over a coarse UI layout (rects in fractions, P1 1117-1267 ms)
  //   variant 'dash' black with bars of 14 px hatch cells (P1 1283-1333 ms, logo intro)
  //   variant 'text' 18 px light cells, the sentence as black blocks (P1 3450-3517 ms)
  //   variant 'box'  'text' plus a black code box top-left (P1 3583-3650 ms)
  const UI_P1 = [
    [0, 0, 1, 1, '#141414'],
    [0.328, 0.03, 0.672, 0.39, '#7c7c7c'],
    [0.344, 0.06, 0.656, 0.36, '#868686'],
    [0.25, 0.39, 1, 0.42, '#6a6a6c'],
    [0.25, 0.42, 1, 0.64, '#f4f4f4'],
    [0, 0.47, 0.25, 0.64, '#8e8e8e'],
    [0, 0.64, 1, 0.667, '#6a6b6d'],
    [0.56, 0.64, 1, 0.695, '#b4b5ba'],
    [0, 0.667, 0.56, 0.695, '#111113'],
    [0, 0.695, 1, 1, '#8a8e97'],
    [0.15, 0.72, 0.85, 0.98, '#979ba4'],
  ]
  const lum = (hex) => {
    const n = parseInt(hex.slice(1), 16)
    return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255
  }
  reg('pGrid', (s, c) => {
    c.out = 0
    const variant = s.variant || 'ui'
    const cv = canvas(c)
    const seed = s.seed ?? 7
    const W = c.W, H = c.H
    // text mask for 'text' / 'box'
    let tcov = null
    let bandMid = H * 0.5
    if (variant === 'text' || variant === 'box') {
      const tx = M.clean(s.text ?? 'Every agent can now learn new skills.')
      const px = s.size ?? 74
      const x = W * (s.x ?? 0.0604) - 6, y = H * (s.y ?? 0.524)
      tcov = raster(W, H, (q) => {
        q.font = `${s.weight ?? 400} ${px}px PInter`
        q.textBaseline = 'alphabetic'
        q.fillText(tx, x, y)
      })
      bandMid = y - 0.27 * px
    }
    const band0 = bandMid - 9, band1 = bandMid + 9
    const rects = s.rects || UI_P1
    const colorAt = (fx, fy) => {
      let col = '#000'
      for (const r of rects) if (fx >= r[0] && fx < r[2] && fy >= r[1] && fy < r[3]) col = r[4]
      return col
    }
    return (t) => {
      const g = cv.g
      cv.clear()
      const f = frameOf(t)
      const roll = f >> 1
      if (variant === 'ui') {
        const C = s.cell ?? 30
        for (let j = 0; j * C < H; j++)
          for (let i = 0; i * C < W; i++) {
            const col = colorAt((i + 0.5) * C / W, (j + 0.5) * C / H)
            const L = lum(col)
            const n = hash(i, j, seed, roll)
            let kind = L < 0.2 ? 'circle' : L < 0.42 ? 'xbox' : L < 0.62 ? 'diag' : 'dot'
            if (n > 0.965) kind = 'tri'
            else if (n > 0.93) kind = L < 0.42 ? 'xbox' : 'diag'
            const stroke = L < 0.62 ? `rgba(210,210,210,${L < 0.2 ? 0.85 : 0.6})` : 'rgba(40,40,40,0.85)'
            cellGlyph(g, kind, i * C, j * C, C, stroke, col, 2)
          }
      } else if (variant === 'dash') {
        g.fillStyle = '#000'
        g.fillRect(0, 0, W, H)
        const C = s.cell ?? 14
        const n = s.bars ?? 30
        for (let b = 0; b < n; b++) {
          const len = 3 + Math.floor(hash(b, 1, seed, roll) * 12)
          const x = Math.floor(hash(b, 2, seed, roll) * (W / C)) * C
          const y = Math.floor(hash(b, 3, seed, roll) * (H / C)) * C
          for (let q = 0; q < len; q++) {
            const kk = hash(b, q, seed, roll + 99)
            cellGlyph(g, kk > 0.93 ? 'xbox' : 'tri', x + q * C, y, C, '#9a9a9a', '#3a3a3a', 1.2)
          }
        }
      } else {
        const C = s.cell ?? 18
        g.fillStyle = '#8e8e8e'
        g.fillRect(0, 0, W, H)
        const gy = (((bandMid - C / 2) % C) + C) % C
        for (let j = -1; j * C < H; j++)
          for (let i = 0; i * C < W; i++) {
            const x = i * C, y = j * C + gy
            const n = hash(i, j, seed, roll)
            const dark = tcov && y + C > band0 && y < band1 && tcov(x, Math.max(y, band0), x + C, Math.min(y + C, band1)) > (s.thr ?? 0.34)
            if (dark) {
              g.fillStyle = '#050505'
              g.fillRect(x, y, C, C)
              continue
            }
            const shade = n > 0.97 ? '#e8e8e8' : '#d2d2d2'
            g.fillStyle = shade
            g.fillRect(x + 1.5, y + 1.5, C - 3, C - 3)
            g.strokeStyle = 'rgba(60,60,60,.85)'
            g.lineWidth = 1.2
            g.beginPath()
            if (n > 0.955 && n <= 0.975) {
              g.moveTo(x + 3, y + 3)
              g.lineTo(x + C - 3, y + C - 3)
              g.moveTo(x + C - 3, y + 3)
              g.lineTo(x + 3, y + C - 3)
            } else {
              g.moveTo(x + 2, y + C - 2)
              g.lineTo(x + C - 2, y + 2)
            }
            g.stroke()
            if (n < 0.022) {
              g.fillStyle = '#2b2b2b'
              g.beginPath()
              g.moveTo(x + C - 2, y + 3)
              g.lineTo(x + C - 2, y + C - 2)
              g.lineTo(x + 3, y + C - 2)
              g.closePath()
              g.fill()
            }
          }
        if (variant === 'box') {
          const bx = s.box || [0, 0, 0.344, 0.36]
          const x0 = bx[0] * W, y0 = bx[1] * H, x1 = bx[2] * W, y1 = bx[3] * H
          g.fillStyle = '#000'
          g.fillRect(x0, y0, x1 - x0, y1 - y0)
          const C2 = 18
          for (let r = 0; r < 16; r++) {
            if (hash(r, 6, seed, roll) < 0.25) continue
            const y = y0 + 18 + r * 22
            if (y > y1 - 24) break
            const sx = x0 + 20 + Math.floor(hash(r, 4, seed, roll) * 16) * C2
            const len = 3 + Math.floor(hash(r, 5, seed, roll) * 14)
            for (let q = 0; q < len && sx + q * C2 < x1 - 10; q++) cellGlyph(g, 'dot', sx + q * C2, y, C2, '#8a8a8a', null, 1.4)
          }
        }
      }
      if (s.scan !== 0) {
        g.fillStyle = `rgba(0,0,0,${s.scan ?? 0.05})`
        for (let y = 2; y < H; y += 4) g.fillRect(0, y, W, 2)
      }
    }
  })

  // =====================================================================================
  // pPrompt: one typing string across a cycle of prompt-bar shots (hard cuts every ~100 ms).
  // Each shot preset = an app UI close-up: ground, blurred headline, 3D-tilted card or pill, the
  // typed text in focus and depth blur below. s.shots = [[t, variant, chars?], ...].
  // Geometry measured per shot on preview-1 (f81..f171). The camera pushes in ~0.75 % per frame
  // around (zx, zy) inside each shot; depth of field = the whole shot blurred, a sharp copy masked
  // to the band around the typed line.
  const PV = [
    { // 0 light gradient, white card ("Bring a new product")
      bg: 'radial-gradient(60% 70% at 70% 12%,#eef1f8 0%,#cdd7f2 32%,rgba(170,186,238,0) 64%),radial-gradient(50% 55% at 0% 100%,#c24a90 0%,rgba(194,74,144,0) 72%),linear-gradient(100deg,#4a6ad8 0%,#6e86e2 40%,#aebbec 70%,#dfe2ea 100%)',
      vig: 0.4, scan: 0.08, blur: 13, focus: [-760, 70, 260],
      head: { text: 'Bring a new product, interface', x: 712, y: 214, size: 96, wt: 500, color: '#5c5f6b', rot: -4.3, blur: 0.8 },
      top: { text: 'Build something', x: 650, y: 48, size: 210, wt: 700, color: '#3b3e48', rot: -4.3, blur: 6 },
      card: { x: 374, y: 436, w: 1700, h: 760, r: 78, bg: '#fbfbfb', rot: -0.7, ry: -5 },
      type: { x: 459, y: 627, size: 79, wt: 500, color: '#1b1b1b' },
      plus: { x: 487, y: 782, size: 42, color: '#a3a3a3' },
      zoom: [900, 600, 0.0055, -1.6, 0.3],
    },
    { // 1 black, dark card ("What do you want to create?")
      bg: '#000', vig: 0, scan: 0.06, blur: 12, focus: [-760, 60, 240],
      head: { text: 'What do you want to create?', x: 1085, y: 300, size: 166, wt: 700, color: '#e2e2e2', rot: -1, blur: 1.6 },
      card: { x: 388, y: 450, w: 1700, h: 700, r: 64, bg: '#141414', border: '#2e2e2e', rot: -0.5, ry: -5 },
      type: { x: 440, y: 585, size: 63, wt: 500, color: '#ececec' },
      chip: { text: 'Pro Max', x: 458, y: 885, size: 58, color: '#5f5f5f' },
      zoom: [900, 580, 0.0075, 0, 0],
    },
    { // 2 blue, dark card ("Create stunning apps")
      bg: 'radial-gradient(60% 60% at 15% 100%,#04307a 0%,rgba(4,48,122,0) 75%),linear-gradient(180deg,#0b5bd2 0%,#0a56c6 45%,#0548aa 100%)',
      vig: 0.32, scan: 0.06, blur: 12, focus: [-760, 60, 240],
      head: { text: 'Create stunning apps & websites by chatting', x: 792, y: 192, size: 110, wt: 500, color: '#a6c6fb', rot: -2, blur: 1.4 },
      card: { x: 368, y: 408, w: 1700, h: 760, r: 62, bg: '#1b1c1f', rot: -0.8, ry: -5 },
      type: { x: 444, y: 592, size: 64, wt: 500, color: '#efefef' },
      dots: { x: 428, y: 955, color: '#3c3d42' },
      zoom: [900, 600, 0.0075, 0, 0],
    },
    { // 3 light grey, white card ("own words. Get ahead")
      bg: 'linear-gradient(180deg,#e4e3e1 0%,#d9d8d6 60%,#cbcac8 100%)', vig: 0.42, scan: 0.08, blur: 13, focus: [-760, 60, 250],
      head: { text: 'own words. Get ahead - and', x: 420, y: 192, size: 124, wt: 500, color: '#3b3b3b', rot: -1.9, blur: 0.8 },
      top: { text: 'Build your own apps, websites', x: 340, y: 26, size: 70, wt: 600, color: '#777', rot: -1.9, blur: 5 },
      card: { x: 358, y: 404, w: 1700, h: 760, r: 44, bg: '#fafafa', rot: -0.9, ry: -5 },
      type: { x: 444, y: 600, size: 80, wt: 500, color: '#1d1d1d' },
      dots: { x: 448, y: 960, color: '#b8b8b8' },
      zoom: [895, 570, 0.0074, 0, 0],
    },
    { // 4 black, dark pill ("Where")
      bg: '#000', vig: 0, scan: 0.05, blur: 12, focus: [-760, 70, 230],
      head: { text: 'Where', x: 1462, y: 92, size: 124, wt: 600, color: '#d8d8d8', rot: -1.5, blur: 1.6 },
      pill: { x: 200, y: 424, w: 1800, h: 258, bg: 'linear-gradient(180deg,#2b2b2b,#1d1d1d)', rot: 1, ry: -9 },
      type: { x: 430, y: 590, size: 74, wt: 500, color: '#ececec' },
      plus: { x: 306, y: 546, size: 54, color: '#e6e6e6', thick: true },
      zoom: [900, 560, 0.0075, 0, 0],
    },
    { // 5 sky, white card ("with code")
      bg: 'radial-gradient(40% 30% at 70% 26%,rgba(255,255,255,.5) 0%,rgba(255,255,255,0) 70%),radial-gradient(35% 25% at 34% 22%,rgba(255,255,255,.38) 0%,rgba(255,255,255,0) 70%),radial-gradient(30% 30% at 2% 100%,#c4535c 0%,rgba(196,83,92,0) 70%),linear-gradient(180deg,#86a9c6 0%,#7398b6 50%,#7a93a2 100%)',
      vig: 0.42, scan: 0.08, blur: 14, focus: [-760, 70, 250],
      head: { text: 'with code. Ask', x: 1410, y: 100, size: 92, wt: 600, color: '#e6edf2', rot: 1.5, blur: 6 },
      card: { x: 366, y: 424, w: 1700, h: 760, r: 28, bg: '#f8f8f8', rot: 1.3, ry: -5 },
      type: { x: 440, y: 600, size: 69, wt: 500, color: '#1d1d1d', rot: 1.3 },
      zoom: [870, 580, 0.0075, 0, 0],
    },
    { // 6 navy, dark pill ("Meet ... your personal")
      bg: 'radial-gradient(80% 70% at 40% 100%,#1d3180 0%,rgba(29,49,128,0) 70%),linear-gradient(180deg,#0b0f22 0%,#0d1634 55%,#15255c 100%)', vig: 0.28, scan: 0.05, blur: 12, focus: [-760, 70, 230],
      head: { text: 'Meet Lumen, your personal', x: 272, y: 150, size: 128, wt: 500, color: '#dcdde4', rot: -2.6, blur: 2.2 },
      pill: { x: 200, y: 412, w: 1800, h: 300, bg: 'linear-gradient(180deg,#292b31,#1d1e22)', rot: 1.2, ry: -8 },
      type: { x: 440, y: 590, size: 70, wt: 500, color: '#ededed', rot: 1.2 },
      plus: { x: 336, y: 552, size: 60, color: '#e8e8e8', thick: true },
      zoom: [900, 560, 0.0075, 0, 0],
    },
    { // 7 dark grey, dark card ("Create mobile apps by chatting")
      bg: 'linear-gradient(180deg,#1b1b1b 0%,#161616 60%,#121212 100%)', vig: 0.22, scan: 0.05, blur: 13, focus: [-760, 70, 240],
      head: { text: 'Create mobile apps by chatting', x: 528, y: 160, size: 88, wt: 500, color: '#8a8a8a', rot: -2.5, blur: 1.8 },
      card: { x: 398, y: 400, w: 1700, h: 760, r: 64, bg: '#1d1d1d', border: '#272727', rot: 1.6, ry: -6 },
      type: { x: 452, y: 600, size: 70, wt: 500, color: '#dcdcdc', rot: 1.6 },
      plus: { x: 512, y: 776, size: 44, color: '#8a8a8a', circle: '#2b2b2b' },
      zoom: [900, 590, 0.0075, 0, 0],
    },
  ]
  reg('pPrompt', (s, c) => {
    c.out = 0
    const text = M.clean(s.text ?? 'Make my landing page look premium')
    const presets = (s.variants || []).length ? s.variants.map((v, i) => ({ ...PV[i % PV.length], ...v })) : PV
    const shots = (s.shots || []).length ? s.shots : PV.map((_, i) => [s.start + i * 0.1, i])
    const k = c.portrait ? c.W / 1920 : 1
    const oy = c.portrait ? (c.H - 1080 * k) / 2 : 0
    // one copy of a shot's content (ground, headline, card, typed line) inside a 1920 x 1080 camera
    const content = (v, parent) => {
      const cam = abs(c, parent, `left:0;top:${oy}px;width:1920px;height:1080px;transform-origin:0 0;background:${v.bg}`)
      const txt = (o) =>
        abs(c, cam, `left:${o.x}px;top:${M.f(o.y - BASE(o.size), 1)}px;white-space:pre;font-family:${FAM};font-weight:${o.wt ?? 500};font-size:${o.size}px;line-height:1;color:${o.color};letter-spacing:-0.01em;transform-origin:0 ${M.f(BASE(o.size), 1)}px;transform:rotate(${o.rot ?? 0}deg);${o.blur ? `filter:blur(${o.blur}px);` : ''}`, M.esc(M.clean(o.text)))
      if (v.top) txt(v.top)
      if (v.head) txt(v.head)
      const card = v.card || v.pill
      const g = abs(c, cam, `left:0;top:0;width:1920px;height:1080px;transform-origin:${card.x}px ${card.y + 150}px;transform:perspective(1700px) rotateY(${card.ry ?? 0}deg) rotate(${card.rot ?? 0}deg)`)
      const r = v.pill ? card.h / 2 : card.r
      abs(c, g, `left:${card.x}px;top:${card.y}px;width:${card.w}px;height:${card.h}px;border-radius:${r}px;background:${card.bg};${card.border ? `box-shadow:inset 0 2px 0 ${card.border},0 2px 3px rgba(0,0,0,.25),0 18px 40px -10px rgba(0,0,0,.45);` : 'box-shadow:0 2px 3px rgba(0,0,0,.18),0 22px 44px -12px rgba(0,0,0,.35);'}`)
      const typed = abs(c, g, `left:${v.type.x}px;top:${M.f(v.type.y - BASE(v.type.size), 1)}px;white-space:pre;font-family:${FAM};font-weight:${v.type.wt};font-size:${v.type.size}px;line-height:1;color:${v.type.color};letter-spacing:-0.005em;transform-origin:0 ${M.f(BASE(v.type.size), 1)}px;transform:rotate(${(v.type.rot ?? 0) - (card.rot ?? 0)}deg)`, '')
      if (v.plus) {
        const p = v.plus
        const pl = abs(c, g, `left:${p.x - p.size / 2}px;top:${p.y - p.size / 2}px;width:${p.size}px;height:${p.size}px;${p.circle ? `background:${p.circle};border-radius:50%;` : ''}`)
        const lw = p.thick ? 5 : 2.5
        abs(c, pl, `left:${p.size * 0.1}px;top:${p.size / 2 - lw / 2}px;width:${p.size * 0.8}px;height:${lw}px;background:${p.color}`)
        abs(c, pl, `left:${p.size / 2 - lw / 2}px;top:${p.size * 0.1}px;width:${lw}px;height:${p.size * 0.8}px;background:${p.color}`)
      }
      if (v.chip) {
        const ch = v.chip
        const cp = abs(c, g, `left:${ch.x}px;top:${ch.y - ch.size}px;display:flex;align-items:center;gap:22px;font-family:${FAM};font-weight:500;font-size:${ch.size}px;color:${ch.color}`)
        abs(c, cp, `position:relative;width:${ch.size * 1.1}px;height:${ch.size * 1.1}px;border-radius:14px;border:5px solid ${ch.color}`)
        c.el('span', null, M.esc(ch.text), cp)
      }
      if (v.dots) for (let q = 0; q < 2; q++) abs(c, g, `left:${v.dots.x + q * 92}px;top:${v.dots.y}px;width:34px;height:34px;border-radius:50%;background:${v.dots.color}`)
      return { cam, typed }
    }
    const built = presets.map((v) => {
      const sh = abs(c, c.root, `left:0;top:0;width:${c.W}px;height:${c.H}px;overflow:hidden;display:none;background:${v.bg}`)
      const soft = abs(c, sh, `left:0;top:0;width:${c.W}px;height:${c.H}px;filter:blur(${(v.blur ?? 12) * k}px)`)
      const sharpWrap = abs(c, sh, `left:0;top:0;width:${c.W}px;height:${c.H}px`)
      const A = content(v, soft)
      const B = content(v, sharpWrap)
      // focus band around the typed line: fully sharp from by+f0 .. by+f1, soft beyond (f2 = fade length)
      const by = oy + v.type.y * k
      const [f0, f1, f2] = v.focus || [-260, 60, 240]
      const m = `linear-gradient(180deg,transparent ${M.f(by + (f0 - 120) * k, 1)}px,#000 ${M.f(by + f0 * k, 1)}px,#000 ${M.f(by + f1 * k, 1)}px,transparent ${M.f(by + (f1 + f2) * k, 1)}px)`
      sharpWrap.style.webkitMaskImage = m
      sharpWrap.style.maskImage = m
      if (v.vig) abs(c, sh, `left:0;top:0;width:100%;height:100%;background:radial-gradient(ellipse farthest-corner at 50% 45%,rgba(0,0,0,0) 45%,rgba(0,0,0,${v.vig}) 100%)`)
      scan(c, v.scan ?? 0.06, sh)
      return { sh, cams: [A.cam, B.cam], typed: [A.typed, B.typed], v }
    })
    const cps = s.cps ?? 1 / 0.0283
    return (t) => {
      let cur = 0
      for (let i = 0; i < shots.length; i++) if (t >= shots[i][0] - 1e-4) cur = i
      const [t0, vi, n0] = shots[cur]
      const b = built[vi % built.length]
      built.forEach((x) => (x.sh.style.display = x === b ? '' : 'none'))
      const n = Math.min(text.length, n0 ?? Math.max(1, Math.round((t0 - (s.typeAt ?? s.start)) * cps) + (s.lead ?? 3)))
      for (const el of b.typed) el.textContent = text.slice(0, n)
      const fr = Math.max(0, (t - t0) * FPS)
      const [zx, zy, rate, dx, dy] = b.v.zoom || [900, 580, 0.0075, 0, 0]
      const sc = 1 + rate * fr
      const tr = `translate(${M.f(zx * k * (1 - sc) + dx * fr * k, 2)}px,${M.f(zy * k * (1 - sc) + dy * fr * k, 2)}px) scale(${M.f(k * sc, 5)})`
      for (const cam of b.cams) cam.style.transform = tr
    }
  })

  // =====================================================================================
  // pBurst: the sentence types in a burst (about 3 characters per 60 fps frame) on scanline grey.
  // measured P1: Inter 400 74 px (cap 54 = 5 % H), ink #141414, left ink edge 6.04 % W, baseline 52.4 % H.
  const PLATE_E5 = vig('#e8e8e8 0%,#e6e6e6 35%,#e2e2e2 50%,#d8d8d8 62%,#c8c8c8 72%,#b9b9b9 82%,#a8a8a8 100%')
  reg('pBurst', (s, c) => {
    c.out = 0
    plate(c, s.bg || PLATE_E5)
    const text = M.clean(s.text ?? 'Every agent can now learn new skills.')
    let F = s.size ?? 74
    const wt = s.weight ?? 400
    if (c.portrait) F = Math.min(F * 1.25, F * fitK(c, meas(text, `${wt} ${F}px PInter`).width, 70))
    const lsb = -meas(text[0] || 'E', `${wt} ${F}px PInter`).actualBoundingBoxLeft
    const x = (c.portrait ? 70 : c.W * (s.x ?? 0.0604)) - lsb
    const y = c.H * (s.y ?? 0.524)
    const el = abs(c, c.root, `left:${M.f(x, 2)}px;top:${M.f(y - BASE(F), 2)}px;white-space:pre;font-family:${FAM};font-weight:${wt};font-size:${F}px;line-height:1;color:${s.ink ?? '#141414'};letter-spacing:${s.ls ?? -0.005}em`, '')
    scan(c, s.scan ?? 0.035)
    const counts = Array.isArray(s.counts) ? s.counts : null
    const t0 = s.typeAt ?? s.start
    const cpf = s.cpf ?? 3
    return (t) => {
      const fr = Math.floor((t - t0) * FPS + 1e-3)
      const n = fr < 0 ? 0 : counts ? (fr < counts.length ? counts[fr] : text.length) : Math.min(text.length, (fr + 1) * cpf)
      el.textContent = text.slice(0, n)
    }
  })

  // =====================================================================================
  // pWall: the sentence (Inter 500, 78 px) between two rows of website cards on a concave wall.
  // Each card is a quad measured on preview-1 f222 (corners TL, TR, BR, BL), drawn with a homography
  // (matrix3d). The wall and the sentence zoom separately (parallax): wall 0.86 -> 1.37 about the frame
  // centre with a left shift (pivot ~ x 1740), sentence 1.00 -> 1.28 about (1440, 540), both measured
  // per frame (P1 f212..f281). Cards are procedural: the reference shows third-party screenshots.
  const WALL_CARDS = {
    company: { bg: '#2f5fe0', ink: '#ffffff', title: 'Company profile', img: '#9ab4ff', layout: 'split' },
    desk: { bg: '#dcecf4', ink: '#22384a', title: 'Service Desk Playbook', img: '#a9c2cf', layout: 'split' },
    plan: { bg: '#101215', ink: '#f2f2f2', title: 'A plan to earn attention.', img: '#3b3fe0', serif: true, layout: 'orb' },
    report: { bg: '#f7f7f7', ink: '#2b2bd1', title: 'Community report.', img: '#8d8d8d', layout: 'split' },
    clear: { bg: '#0d0f0d', ink: '#f2f2f2', title: 'Clear by design.', img: '#e8a33b', layout: 'toys' },
    market: { bg: '#0c0d10', ink: '#f2f2f2', title: 'Every market, every channel.', img: '#1f3b33', layout: 'center' },
    faces: { bg: '#f6f6f6', ink: '#111111', title: 'Skills in English', img: '#d9534f', layout: 'faces' },
    bubbles: { bg: '#0a0a0a', ink: '#f2f2f2', title: '', img: '#7b5cff', layout: 'bubbles' },
    taste: { bg: '#fafafa', ink: '#111111', title: 'Agent Skills with taste.', img: '#3d6bff', layout: 'center' },
    earth: { bg: '#e3eedd', ink: '#1d2a18', title: 'On Earth, a fox asks to be tamed.', img: '#6fae4b', layout: 'land' },
    ideas: { bg: '#fbf7ef', ink: '#1b1b1b', title: 'Small ideas. Big adventures.', img: '#f2c94c', layout: 'split' },
    avatar: { bg: '#f4f4f4', ink: '#111111', title: '', img: '#d94f3d', layout: 'faces' },
  }
  const WALL_QUADS = [
    ['company', [-160, 228, 52, 236, 56, 470, -160, 482]],
    ['desk', [76, 238, 431, 285, 433, 475, 93, 478]],
    ['plan', [489, 310, 759, 322, 763, 483, 499, 490]],
    ['report', [804, 318, 1051, 309, 1050, 474, 812, 487]],
    ['clear', [1095, 308, 1355, 280, 1360, 450, 1106, 482]],
    ['market', [1406, 240, 1740, 200, 1743, 418, 1410, 438]],
    ['avatar', [1807, 180, 1990, 140, 1990, 420, 1806, 422]],
    ['market', [-60, 652, 300, 636, 300, 812, -60, 930]],
    ['faces', [349, 638, 639, 607, 649, 791, 366, 842]],
    ['bubbles', [689, 594, 940, 584, 940, 735, 696, 762]],
    ['taste', [977, 592, 1237, 606, 1235, 750, 989, 755]],
    ['earth', [1276, 601, 1573, 618, 1569, 754, 1281, 738]],
    ['ideas', [1623, 592, 1990, 600, 1990, 880, 1631, 802]],
  ]
  /** CSS matrix3d that maps a w x h box onto the quad p = [x0,y0, x1,y1, x2,y2, x3,y3] (TL, TR, BR, BL) */
  const quadM = (w, h, p) => {
    const [x0, y0, x1, y1, x2, y2, x3, y3] = p
    const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3
    const dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3
    const den = dx1 * dy2 - dx2 * dy1
    const g = (dx3 * dy2 - dx2 * dy3) / den, hh = (dx1 * dy3 - dx3 * dy1) / den
    const a = x1 - x0 + g * x1, b = x3 - x0 + hh * x3, d = y1 - y0 + g * y1, e = y3 - y0 + hh * y3
    const m = [a / w, d / w, 0, g / w, b / h, e / h, 0, hh / h, 0, 0, 1, 0, x0, y0, 0, 1]
    return `matrix3d(${m.map((v) => +v.toFixed(7)).join(',')})`
  }
  const wallCard = (c, parent, d, w, h) => {
    const el = abs(c, parent, `left:0;top:0;width:${w}px;height:${h}px;border-radius:9px;overflow:hidden;background:${d.bg};transform-origin:0 0;box-shadow:0 2px 3px rgba(0,0,0,.14),0 10px 22px -6px rgba(0,0,0,.24)`)
    abs(c, el, `left:0;top:0;width:100%;height:${h * 0.07}px;background:#1d1d1d`)
    for (let q = 0; q < 3; q++) abs(c, el, `left:${8 + q * 9}px;top:${h * 0.022}px;width:5px;height:5px;border-radius:50%;background:#5a5a5a`)
    const font = `font-family:${d.serif ? 'NSerif,Georgia,serif' : FAM};font-weight:${d.serif ? 400 : 650};color:${d.ink};line-height:1.02;white-space:normal;letter-spacing:-.01em`
    if (d.layout === 'bubbles') {
      for (let q = 0; q < 5; q++) abs(c, el, `left:${w * (0.1 + q * 0.17)}px;top:${h * 0.4}px;width:${h * 0.2}px;height:${h * 0.2}px;border-radius:50%;background:${['#e8833a', '#6d5cff', '#8a5cff', '#3d8bff', '#f06a3a'][q]}`)
    } else if (d.layout === 'center') {
      abs(c, el, `left:${w * 0.12}px;top:${h * 0.3}px;width:${w * 0.76}px;text-align:center;${font};font-size:${h * 0.12}px`, M.esc(d.title))
      abs(c, el, `left:${w * 0.38}px;top:${h * 0.66}px;width:${w * 0.24}px;height:${h * 0.07}px;border-radius:20px;background:${d.ink};opacity:.85`)
    } else if (d.layout === 'faces') {
      if (d.title) abs(c, el, `left:${w * 0.18}px;top:${h * 0.18}px;width:${w * 0.64}px;text-align:center;${font};font-size:${h * 0.11}px`, M.esc(d.title))
      for (let q = 0; q < 7; q++) abs(c, el, `left:${w * (0.08 + q * 0.12)}px;top:${h * (d.title ? 0.46 : 0.3)}px;width:${w * 0.09}px;height:${w * 0.09}px;border-radius:${q % 2 ? '4px' : '50%'};border:2px solid #333;background:${['#fff', '#d94f3d', '#fff', '#3d7bd9', '#222', '#e8b23a', '#999'][q]}`)
    } else if (d.layout === 'land') {
      abs(c, el, `left:0;top:${h * 0.55}px;width:100%;height:${h * 0.45}px;background:linear-gradient(180deg,#8cc46a,#4e8a34)`)
      abs(c, el, `left:${w * 0.06}px;top:${h * 0.16}px;width:${w * 0.5}px;${font};font-size:${h * 0.09}px`, M.esc(d.title))
      abs(c, el, `left:${w * 0.78}px;top:${h * 0.12}px;width:${h * 0.16}px;height:${h * 0.16}px;border-radius:50%;background:#f2b84a`)
    } else if (d.layout === 'orb') {
      abs(c, el, `left:${w * 0.06}px;top:${h * 0.4}px;width:${w * 0.52}px;${font};font-size:${h * 0.13}px`, M.esc(d.title))
      abs(c, el, `left:${w * 0.6}px;top:${h * 0.24}px;width:${h * 0.5}px;height:${h * 0.5}px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#7d82ff,${d.img} 55%,#0b0c30)`)
    } else if (d.layout === 'toys') {
      abs(c, el, `left:${w * 0.06}px;top:${h * 0.34}px;width:${w * 0.4}px;${font};font-size:${h * 0.14}px`, M.esc(d.title))
      for (const [x, y, s2, col] of [[0.55, 0.3, 0.16, '#e8e2d2'], [0.72, 0.28, 0.18, '#3fa36b'], [0.52, 0.55, 0.22, '#e8662e'], [0.74, 0.55, 0.2, '#f2c230']]) abs(c, el, `left:${w * x}px;top:${h * y}px;width:${h * s2}px;height:${h * s2}px;border-radius:30%;background:${col}`)
    } else {
      abs(c, el, `left:${w * 0.07}px;top:${h * 0.3}px;width:${w * 0.48}px;${font};font-size:${h * 0.13}px`, M.esc(d.title))
      abs(c, el, `left:${w * 0.6}px;top:${h * 0.16}px;width:${w * 0.34}px;height:${h * 0.72}px;border-radius:6px;background:${d.img}`)
    }
    return el
  }
  reg('pWall', (s, c) => {
    c.out = 0
    plate(c, s.bg || vig('#e8e8e8 0%,#e4e4e4 35%,#dcdcdc 55%,#cdcdcd 72%,#b9b9b9 88%,#acacac 100%'))
    const text = M.clean(s.text ?? 'Every agent can now learn new skills.')
    const k = c.portrait ? c.W / 1920 : 1
    const oy = c.portrait ? (c.H - 1080 * k) / 2 : 0
    const world = abs(c, c.root, `left:0;top:${oy}px;width:1920px;height:1080px;transform-origin:0 0;transform:scale(${k})`)
    const wall = abs(c, world, 'left:0;top:0;width:1920px;height:1080px;transform-origin:960px 540px')
    for (const [key, q] of s.quads || WALL_QUADS) {
      const d = WALL_CARDS[key] || WALL_CARDS.report
      const w = 520, h = 312
      const el = wallCard(c, wall, d, w, h)
      el.style.transform = quadM(w, h, q)
    }
    const txtL = abs(c, world, 'left:0;top:0;width:1920px;height:1080px;transform-origin:1440px 540px')
    const F = s.size ?? 78
    abs(c, txtL, `left:${s.x ?? 58}px;top:${M.f(568 - BASE(F), 1)}px;white-space:pre;font-family:${FAM};font-weight:${s.weight ?? 500};font-size:${F}px;line-height:1;color:${s.ink ?? '#161616'};letter-spacing:-0.012em`, M.esc(text))
    scan(c, s.scan ?? 0.035)
    // [frame from start, scale, dx, dy]
    const WALLK = s.wallCam || [[0, 0.86, 104, -4], [9, 0.98, 12, 0], [10, 1, 0, 0], [12, 1.03, -24, 0], [15, 1.08, -60, 4], [18, 1.12, -92, 4], [21, 1.16, -124, 4], [24, 1.19, -152, 4], [27, 1.23, -180, 8], [30, 1.26, -208, 8], [33, 1.29, -232, 12], [39, 1.33, -268, 12], [42, 1.35, -284, 12], [48, 1.37, -308, 12], [54, 1.37, -316, 12], [69, 1.37, -320, 12]]
    const TXTK = s.cam || [[0, 1, 10], [10, 1, 0], [18, 1.018, -3], [22, 1.035, 0], [26, 1.053, 7], [30, 1.07, 17], [34, 1.12, 32], [38, 1.158, 52], [42, 1.205, 68], [46, 1.232, 77], [50, 1.258, 82], [54, 1.272, 83], [58, 1.28, 81], [62, 1.28, 76], [69, 1.28, 66]]
    return (t) => {
      const fr = (t - s.start) * FPS
      const [ws, wdx, wdy] = keyAt(WALLK, fr)
      wall.style.transform = `translate(${M.f(wdx, 2)}px,${M.f(wdy, 2)}px) scale(${M.f(ws, 4)})`
      const [ts, tdx] = keyAt(TXTK, fr)
      txtL.style.transform = `translateX(${M.f(tdx, 2)}px) scale(${M.f(ts, 4)})`
    }
  })

  // =====================================================================================
  // pSlam: word zooms in from ~5.7x (cubic-out 295 ms, anchor at 48 % / 52 %), fill = 45 deg hatch
  // in screen space plus hatch debris; on dotAt the fill swaps hard to a 15 px dot-matrix
  // (light X cells). measured P1: Inter 700, cap 668 px (62 % H), x 4.4-96.9 % W.
  reg('pSlam', (s, c) => {
    c.out = 0
    plate(c, '#000')
    const text = M.clean(s.text ?? 'BUT')
    const k = c.portrait ? c.W / 1920 : 1
    let F = (s.size ?? 919) * k
    const ls = (s.ls ?? -9) * k
    const font = `700 ${F}px PInter`
    const widthOf = (px) => [...text].reduce((a, ch) => a + meas(ch, `700 ${px}px PInter`).width + ls, -ls)
    const want = c.W * (s.width ?? 0.925)
    F *= want / Math.max(1, widthOf(F) * 0.98)
    const lsb = -meas(text[0], `700 ${F}px PInter`).actualBoundingBoxLeft
    const x0 = (c.W - want) / 2 - lsb + (s.dx ?? -12) * k
    const base = c.portrait ? c.H * 0.5 + F * 0.3635 : c.H * (s.y ?? 0.7407)
    const ax = c.W * (s.ax ?? 0.482), ay = c.portrait ? c.H * 0.5 : c.H * (s.ay ?? 0.519)
    const svg = stageSvg(c)
    const defs = svgEl('defs', {}, svg)
    const uid = 'ps' + (s.start * 1000).toFixed(0)
    const pat = svgEl('pattern', { id: uid + 'h', width: 12, height: 12, patternUnits: 'userSpaceOnUse' }, defs)
    svgEl('rect', { x: 0.75, y: 0.75, width: 10.5, height: 10.5, fill: '#e9e9e9' }, pat)
    const stripes = svgEl('pattern', { id: uid + 's', width: 24, height: 24, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(-45)' }, defs)
    svgEl('rect', { x: 0, y: 0, width: 24, height: 7, fill: '#000' }, stripes)
    const mask = svgEl('mask', { id: uid + 'm', maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: c.W, height: c.H }, defs)
    const word = svgEl('text', { x: M.f(x0, 2), y: M.f(base, 2), fill: '#fff' }, mask)
    word.style.cssText = `font-family:${FAM};font-weight:700;font-size:${F}px;letter-spacing:${ls}px`
    word.textContent = text
    // debris: hatch blobs at fixed screen spots
    const rnd = M.rng(s.seed ?? 11)
    const deb = svgEl('g', {}, mask)
    for (let i = 0; i < (s.debris ?? 26); i++) {
      const x = rnd() * c.W, y = rnd() * c.H, r = (8 + rnd() * 26) * (c.portrait ? 1.3 : 1)
      if (rnd() < 0.55) svgEl('circle', { cx: M.f(x, 1), cy: M.f(y, 1), r: M.f(r, 1), fill: '#fff' }, deb)
      else svgEl('rect', { x: M.f(x, 1), y: M.f(y, 1), width: M.f(r * 1.6, 1), height: M.f(r * 1.4, 1), fill: '#fff' }, deb)
    }
    const hatchG = svgEl('g', { mask: `url(#${uid}m)` }, svg)
    svgEl('rect', { x: 0, y: 0, width: c.W, height: c.H, fill: `url(#${uid}h)` }, hatchG)
    svgEl('rect', { x: 0, y: 0, width: c.W, height: c.H, fill: `url(#${uid}s)` }, hatchG)
    // design-tool annotation (cyan handle, magenta anchors, live label) during the slam
    const ann = svgEl('g', {}, svg)
    const hx = c.W * 0.343, hy = c.H * 0.369
    svgEl('rect', { x: -14, y: -24, width: 28, height: 48, fill: 'none', stroke: '#3bd1d6', 'stroke-width': 2, transform: `translate(${M.f(hx + 10, 1)} ${M.f(hy - 8, 1)}) rotate(-30)` }, ann)
    svgEl('circle', { cx: M.f(hx, 1), cy: M.f(hy, 1), r: 7, fill: '#e83aa0' }, ann)
    svgEl('circle', { cx: M.f(c.W * 0.75, 1), cy: M.f(c.H * 0.38, 1), r: 5, fill: '#e83aa0' }, ann)
    const lab = svgEl('text', { x: 0, y: 0, fill: '#f0f0f0', transform: `translate(${M.f(hx - 175, 1)} ${M.f(hy - 80, 1)}) rotate(-30)` }, ann)
    lab.style.cssText = `font-family:${MONO};font-size:30px`
    // dot phase: 15 px screen cells where the final word covers > 50 %
    const C = s.cell ?? 15
    const cov = raster(c.W, c.H, (q) => {
      q.font = font.replace(/\d+(\.\d+)?px/, `${F}px`)
      q.letterSpacing = `${ls}px`
      q.fillText(text, x0, base)
    })
    const cellsOn = []
    for (let y = 0; y < c.H; y += C) for (let x = 0; x < c.W; x += C) if (cov(x, y, x + C, y + C) > 0.5) cellsOn.push([x, y])
    const cv = canvas(c)
    cv.cv.style.display = 'none'
    scan(c, s.scan ?? 0.07)
    const dotAt = s.dotAt ?? s.start + 0.317
    const S0 = s.from ?? 5.73
    const zoomEase = M.bez(0.33, 1, 0.68, 1)
    const zt0 = s.start + (s.lead ?? 0.0075), zd = s.dur ?? 0.295
    return (t) => {
      const dots = t >= dotAt - 1e-4
      hatchG.style.display = dots ? 'none' : ''
      ann.style.display = dots ? 'none' : ''
      cv.cv.style.display = dots ? '' : 'none'
      if (!dots) {
        const sc = 1 + (S0 - 1) * (1 - zoomEase((t - zt0) / zd))
        word.setAttribute('transform', `translate(${M.f(ax, 2)} ${M.f(ay, 2)}) scale(${M.f(sc, 5)}) translate(${M.f(-ax, 2)} ${M.f(-ay, 2)})`)
        lab.textContent = `x: ${Math.round(504 + 90 * M.clamp((t - s.start) / 0.3))}   y: 404`
        return
      }
      const g = cv.g
      cv.clear()
      const f = frameOf(t)
      for (const [x, y] of cellsOn) {
        const n = hash(x, y, f >> 2)
        g.fillStyle = n > 0.985 ? '#f6f6f6' : '#cfcfcf'
        g.fillRect(x, y, C, C)
        g.strokeStyle = '#8c8c8c'
        g.lineWidth = 2
        g.strokeRect(x + 1, y + 1, C - 2, C - 2)
        g.strokeStyle = 'rgba(40,40,40,.75)'
        g.lineWidth = 1
        g.beginPath()
        g.moveTo(x + 3, y + 3)
        g.lineTo(x + C - 3, y + C - 3)
        g.moveTo(x + C - 3, y + 3)
        g.lineTo(x + 3, y + C - 3)
        g.stroke()
        if (n < 0.012) {
          g.fillStyle = '#3a3a3a'
          g.beginPath()
          g.moveTo(x + C - 2, y + 2)
          g.lineTo(x + C - 2, y + C - 2)
          g.lineTo(x + 2, y + C - 2)
          g.closePath()
          g.fill()
        }
      }
    }
  })

  // =====================================================================================
  // pMosaic: colour block glitch over footage (magenta / violet / white / dark blocks jumping every
  // frame, 1-4 cells of 33 x 27 px). The pixelation of the footage itself needs the video pixels.
  reg('pMosaic', (s, c) => {
    c.out = 0
    const n = s.blocks ?? 11
    const cols = s.colors || ['#e0408a', '#6a40e0', '#e8e8e8', '#e0408a', '#1a1a1a', '#7040e0', '#e8e8e8']
    if (s.dim) abs(c, c.root, `left:0;top:0;width:100%;height:100%;background:rgba(0,0,0,${s.dim})`)
    const els = Array.from({ length: n }, () => abs(c, c.root, 'left:0;top:0'))
    const CW = 33, CH = 27
    return (t) => {
      const f = frameOf(t)
      els.forEach((el, i) => {
        const r = (q) => hash(i, q, f, s.seed ?? 5)
        const w = (1 + Math.floor(r(1) * 4)) * CW
        const h = (r(2) < 0.65 ? 1 : 2) * CH
        el.style.cssText = `position:absolute;left:${Math.floor(r(3) * (c.W / CW)) * CW}px;top:${Math.floor(r(4) * (c.H / CH)) * CH}px;width:${w}px;height:${h}px;background:${cols[Math.floor(r(5) * cols.length)]};${r(6) < 0.2 ? 'display:none' : ''}`
      })
    }
  })

  // =====================================================================================
  // pCaption: white caption over footage, typed in steps ([[t, chars], ...]) or at cps, with a
  // red/cyan fringe like the reference, optional magenta + cream L-bracket accent (accent: [t0, t1,
  // x, y]) and horizontal slice glitch frames (glitch: [[t0, t1], ...]).
  // measured P1: Inter 600 91.4 px, tracking -1 %, ink #f4f4f5, left ink edge 23 % W, baseline 52.8 % H.
  reg('pCaption', (s, c) => {
    c.out = 0
    const text = M.clean(s.text ?? 'Most still ship the same slop.')
    let F = s.size ?? 91.4
    const wt = s.weight ?? 600
    const need = meas(text, `${wt} ${F}px PInter`).width
    if (c.portrait) F *= fitK(c, need, 80)
    const align = s.align || 'left'
    const lsb = -meas(text[0] || 'M', `${wt} ${F}px PInter`).actualBoundingBoxLeft
    const x = c.portrait ? (c.W - meas(text, `${wt} ${F}px PInter`).width) / 2 : align === 'center' ? c.W / 2 : c.W * (s.x ?? 0.2302) - lsb
    const y = c.portrait ? c.H * 0.5 : c.H * (s.y ?? 0.5278)
    const wrap = abs(c, c.root, `left:0;top:0;width:${c.W}px;height:${c.H}px`)
    const mk = (color, dx, op) =>
      abs(c, wrap, `left:${M.f(x + dx, 2)}px;top:${M.f(y - BASE(F), 2)}px;white-space:pre;font-family:${FAM};font-weight:${wt};font-size:${F}px;line-height:1;color:${color};opacity:${op};letter-spacing:-0.01em;${align === 'center' && !c.portrait ? 'transform:translateX(-50%);' : ''}`, '')
    const fr1 = s.fringe === false ? null : mk('#ff3a4a', -2, 0.5)
    const fr2 = s.fringe === false ? null : mk('#36d6ff', 2, 0.4)
    const main = mk(s.ink ?? '#f4f4f5', 0, 1)
    const layers = [fr1, fr2, main].filter(Boolean)
    let acc = null
    if (s.accent) {
      const [, , ax, ay] = s.accent
      acc = abs(c, wrap, `left:${c.W * ax}px;top:${c.H * ay}px;width:0;height:0`)
      abs(c, acc, 'left:-60px;top:50px;width:70px;height:58px;background:#e0306f;opacity:.92')
      abs(c, acc, 'left:0;top:0;width:35px;height:225px;background:#f1eadc')
      abs(c, acc, 'left:0;top:193px;width:260px;height:32px;background:#f1eadc')
    }
    const steps = Array.isArray(s.steps) ? s.steps : null
    const cps = s.cps ?? 60
    return (t) => {
      const n = steps ? stepCount(steps, t) : Math.min(text.length, Math.floor((t - (s.typeAt ?? s.start)) * cps + 1e-3))
      const str = text.slice(0, Math.max(0, n))
      for (const l of layers) l.textContent = str
      if (acc) acc.style.display = t >= s.accent[0] - 1e-4 && t <= s.accent[1] + 1e-4 ? '' : 'none'
      let gx = 0
      for (const [g0, g1] of s.glitch || []) if (t >= g0 - 1e-4 && t <= g1 + 1e-4) gx = (hash(frameOf(t), 3) - 0.5) * 60
      wrap.style.transform = gx ? `translateX(${M.f(gx, 1)}px)` : ''
      wrap.style.clipPath = gx ? `inset(${M.f(c.H * 0.47 + hash(frameOf(t), 9) * 40, 1)}px 0 0 0)` : 'none'
    }
  })

  // =====================================================================================
  // glyph shader (the reference's ASCII look over many shots): a procedural picture is sampled per
  // C px cell; each cell is filled with its colour and gets a glyph by luminance (dark: circle,
  // mid: X box, light: box with a centre dot). Strokes are batched per class.
  const shader = (c, C, parent) => {
    const cols = Math.ceil(c.W / C), rows = Math.ceil(c.H / C)
    const cv = canvas(c, parent)
    const small = document.createElement('canvas')
    small.width = cols
    small.height = rows
    const sg = small.getContext('2d')
    const img = sg.createImageData(cols, rows)
    const L = new Float32Array(cols * rows)
    return {
      cv,
      paint(fn, o = {}) {
        const d = img.data
        for (let j = 0; j < rows; j++)
          for (let i = 0; i < cols; i++) {
            const p = fn((i + 0.5) * C, (j + 0.5) * C, i, j)
            const q = (j * cols + i) * 4
            d[q] = p[0]
            d[q + 1] = p[1]
            d[q + 2] = p[2]
            d[q + 3] = 255
            L[j * cols + i] = (0.299 * p[0] + 0.587 * p[1] + 0.114 * p[2]) / 255
          }
        sg.putImageData(img, 0, 0)
        const g = cv.g
        cv.clear()
        g.imageSmoothingEnabled = false
        g.drawImage(small, 0, 0, cols * C, rows * C)
        const t1 = o.t1 ?? 0.2, t2 = o.t2 ?? 0.55
        const circ = new Path2D(), xb = new Path2D(), db = new Path2D(), dots = new Path2D()
        const r = C * 0.42
        for (let j = 0; j < rows; j++)
          for (let i = 0; i < cols; i++) {
            const l = L[j * cols + i]
            const x = i * C, y = j * C
            if (l < t1) {
              if (o.circle === null) continue
              circ.moveTo(x + C / 2 + r, y + C / 2)
              circ.arc(x + C / 2, y + C / 2, r, 0, Math.PI * 2)
            } else if (l < t2) {
              xb.rect(x + 1, y + 1, C - 2, C - 2)
              xb.moveTo(x + 1.5, y + 1.5)
              xb.lineTo(x + C - 1.5, y + C - 1.5)
              xb.moveTo(x + C - 1.5, y + 1.5)
              xb.lineTo(x + 1.5, y + C - 1.5)
            } else {
              db.rect(x + 1, y + 1, C - 2, C - 2)
              const dd = Math.max(1.5, C * 0.14)
              dots.rect(x + C / 2 - dd / 2, y + C / 2 - dd / 2, dd, dd)
            }
          }
        g.lineWidth = o.lw ?? 1
        g.strokeStyle = o.circle ?? 'rgba(255,255,255,.18)'
        g.stroke(circ)
        g.strokeStyle = o.xbox ?? 'rgba(255,255,255,.32)'
        g.stroke(xb)
        g.strokeStyle = o.dbox ?? 'rgba(0,0,0,.28)'
        g.stroke(db)
        g.fillStyle = o.dot ?? 'rgba(0,0,0,.45)'
        g.fill(dots)
      },
    }
  }
  const mix = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]
  const radial = (x, y, W, H, inner, outer) => {
    const dx = (x - W / 2) / (W / 2), dy = (y - H / 2) / (H / 2)
    return mix(inner, outer, M.clamp((Math.sqrt(dx * dx + dy * dy) - 0.25) / 1.1))
  }

  // =====================================================================================
  // pDotWord: lowercase monospace word as a dot matrix (21 px pitch, rounded 14 px dots) with
  // construction boxes, anchor dots, a dashed bezier through the letters and coordinate labels.
  // 'pre' frames show the word typed plain and centred over footage; invert: [[t0, t1], ...] flips
  // to a light ground with grey dots. measured P1: letter pitch 400 px, boxes 256 px from x 334.
  reg('pDotWord', (s, c) => {
    c.out = 0
    const text = M.clean(s.text ?? 'slop')
    const bg = plate(c, '#000')
    const n = Math.max(1, text.length)
    const k = Math.min(1, (c.W - 120) / (n * (s.pitch ?? 400)))
    const P = (s.pitch ?? 400) * k
    const F = P / 0.6
    const cx0 = c.W / 2 - (n * P) / 2 + P / 2 + (c.portrait ? 0 : c.W * (s.dx ?? 0.0531))
    const base = c.portrait ? c.H * 0.56 : c.H * (s.y ?? 0.7287)
    const D = (s.cell ?? 21) * k
    const ox = (s.gx ?? 12) % D, oy0 = (s.gy ?? 18) % D
    const sy = s.stretch ?? 1.07
    const cov = raster(c.W, c.H, (q) => {
      q.font = `400 ${F}px PMono`
      q.textAlign = 'center'
      q.setTransform(1, 0, 0, sy, 0, base * (1 - sy))
      ;[...text].forEach((ch, i) => q.fillText(ch, cx0 + i * P, base))
    })
    const dotsOn = []
    for (let y = oy0 - D; y < c.H; y += D) for (let x = ox - D; x < c.W; x += D) {
      const v = cov(x, y, x + D, y + D)
      if (v > 0.42) dotsOn.push([x, y, v])
    }
    // plain mono word typed centred before the dot version (over footage)
    const preF = (s.preSize ?? 310) * (c.portrait ? 0.8 : 1)
    const pre = abs(c, c.root, `left:${c.W * (s.preX ?? 0.5026)}px;top:${M.f(c.H * (s.preY ?? 0.667) - BASE(preF), 1)}px;white-space:pre;font-family:${MONO};font-weight:500;font-size:${preF}px;line-height:1;color:#dedede;transform:translateX(-50%);display:none`, '')
    const svg = stageSvg(c)
    const boxes = svgEl('g', { fill: 'none', 'stroke-width': 1.6 }, svg)
    const guide = svgEl('g', { fill: 'none', 'stroke-width': 2, 'stroke-dasharray': '8 6' }, svg)
    const marks = svgEl('g', {}, svg)
    const labels = []
    const lab = (x, y, str) => {
      const l = svgEl('text', { x: M.f(x, 1), y: M.f(y, 1) }, svg)
      l.style.cssText = `font-family:${MONO};font-size:${M.f(20 * k, 1)}px`
      l.textContent = str
      labels.push(l)
    }
    const bw = 256 * k
    ;[...text].forEach((ch, i) => {
      const bx = cx0 + i * P - bw / 2 - 8 * k
      const top = i === 0 ? base - 524 * k : base - 369 * k
      svgEl('rect', { x: M.f(bx, 1), y: M.f(top, 1), width: M.f(bw, 1), height: M.f(base + 173 * k - top, 1) }, boxes)
      lab(bx, top - 9 * k, `x: ${Math.round(bx)}  y: ${Math.round(top - 8 * k)}`)
    })
    const ax = (i) => cx0 + i * P
    const A = [[ax(0), base - 487 * k], [ax(1), base - 87 * k], [ax(2), base - 87 * k], [ax(Math.min(3, n - 1)), base - 87 * k]]
    for (const [x, y] of A.slice(0, Math.min(4, n))) svgEl('circle', { cx: M.f(x, 1), cy: M.f(y, 1), r: 4.5 * k, fill: '#33cd62' }, marks)
    if (n > 1) {
      const d = `M${A[0][0]} ${A[0][1]}C${A[0][0] + 28 * k} ${A[0][1] + 150 * k} ${A[0][0] + 98 * k} ${A[0][1] + 300 * k} ${A[0][0] + 148 * k} ${A[0][1] + 330 * k}C${A[0][0] + 238 * k} ${A[0][1] + 400 * k} ${A[1][0] - 62 * k} ${A[1][1] + 10 * k} ${A[1][0]} ${A[1][1]}` +
        (n > 2 ? `C${A[1][0] + 88 * k} ${A[1][1] - 60 * k} ${A[2][0] - 202 * k} ${A[2][1] - 100 * k} ${A[2][0]} ${A[2][1]}C${A[2][0] - 112 * k} ${A[2][1] + 80 * k} ${A[1][0] + 138 * k} ${A[1][1] + 90 * k} ${A[1][0] + 38 * k} ${A[1][1] + 60 * k}` : '')
      svgEl('path', { d }, guide)
      svgEl('path', { d: `M${A[0][0] - 60 * k} ${base + 85 * k}C${A[0][0] - 40 * k} ${base - 20 * k} ${A[0][0] - 10 * k} ${base - 110 * k} ${A[0][0] + 68 * k} ${base - 262 * k}` }, guide)
      lab(A[0][0] - 60 * k, base + 94 * k, `x: ${Math.round(A[0][0] - 60 * k)}  y: ${Math.round(base - 88 * k)}`)
    }
    const cv = canvas(c)
    scan(c, s.scan ?? 0.05)
    const preT = s.preUntil ?? s.start
    const rr = 3 * k, dw = 14 * k
    return (t) => {
      const f = frameOf(t)
      let inv = false
      for (const [a, b] of s.invert || []) if (t >= a - 1e-4 && t <= b + 1e-4) inv = true
      const isPre = t < preT - 1e-4
      bg.style.background = isPre ? 'transparent' : inv ? vig('#f2f2f2 0%,#ececec 45%,#d6d6d6 75%,#a6a6a6 100%') : '#000'
      pre.style.display = isPre ? '' : 'none'
      if (isPre) pre.textContent = text.slice(0, stepCount(s.preSteps || [[s.start, Math.min(2, n)]], t))
      svg.style.display = isPre ? 'none' : ''
      boxes.setAttribute('stroke', inv ? '#b9b9cf' : '#3d3d86')
      guide.setAttribute('stroke', inv ? '#9a9a9a' : '#d8d8d8')
      for (const l of labels) l.setAttribute('fill', inv ? '#7a7a7a' : '#f0f0f0')
      cv.clear()
      if (isPre) return
      const g = cv.g
      const on = inv ? '#a3a3a5' : '#f4f4f6'
      const off = inv ? '#cdcdcf' : '#6b6b6b'
      for (const [x, y, v] of dotsOn) {
        const h = hash(Math.round(x), Math.round(y), f >> 1)
        if (v < 0.62 && h < 0.45) continue
        g.beginPath()
        g.roundRect(x + (D - dw) / 2, y + (D - dw) / 2, dw, dw, rr)
        if (inv) {
          g.fillStyle = '#e4e4e6'
          g.fill()
          g.strokeStyle = h > 0.955 ? off : on
          g.lineWidth = 1.6
          g.stroke()
        } else {
          g.fillStyle = h > 0.955 ? off : on
          g.fill()
        }
      }
    }
  })

  // =====================================================================================
  // pIcons: big app-icon tile left (3D tilt, dark rim, soft shadow), the name with a badge under it
  // (cut by the frame, blurred), a fixed white line right; the lower half is black ground over the
  // footage. items: [{ t, name, glyph, bg, fg }] swap on hard cuts.
  const ICON_GLYPHS = {
    ring: (fg) => `<svg viewBox="0 0 100 100" width="100%" height="100%"><circle cx="50" cy="50" r="31" fill="none" stroke="${fg}" stroke-width="12"/></svg>`,
    tri: (fg) => `<svg viewBox="0 0 100 100" width="100%" height="100%"><path d="M50 20 84 80H16Z" fill="${fg}"/></svg>`,
    bolt: (fg) => `<svg viewBox="0 0 100 100" width="100%" height="100%"><path d="M30 14h40v24H52l18 24H50v24L30 62h20L30 38Z" fill="${fg}"/></svg>`,
    stack: (fg) => `<svg viewBox="0 0 100 100" width="100%" height="100%"><circle cx="38" cy="26" r="13" fill="#f24e1e"/><circle cx="62" cy="26" r="13" fill="#ff7262"/><circle cx="38" cy="50" r="13" fill="#a259ff"/><circle cx="62" cy="50" r="13" fill="#1abcfe"/><circle cx="38" cy="74" r="13" fill="#0acf83"/></svg>`,
    spark: (fg) => `<svg viewBox="0 0 100 100" width="100%" height="100%"><path d="M50 12v76M12 50h76M23 23l54 54M77 23 23 77" stroke="${fg}" stroke-width="8" stroke-linecap="round"/></svg>`,
    cube: (fg) => `<svg viewBox="0 0 100 100" width="100%" height="100%"><path d="M50 14 82 32v36L50 86 18 68V32Z" fill="${fg}"/><path d="M50 50 82 32M50 50v36M50 50 18 32" stroke="#fff" stroke-width="4" opacity=".55"/></svg>`,
    heart: (fg) => `<svg viewBox="0 0 100 100" width="100%" height="100%"><defs><linearGradient id="ph" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff8a3d"/><stop offset=".5" stop-color="#ff3d8b"/><stop offset="1" stop-color="#6a5cff"/></linearGradient></defs><path d="M50 84 18 52a18 18 0 0 1 32-26 18 18 0 0 1 32 26Z" fill="url(#ph)"/></svg>`,
    hex: (fg) => `<svg viewBox="0 0 100 100" width="100%" height="100%"><path d="M50 10v80M18 26l32 24 32-24M18 74l32-24 32 24M18 26v48M82 26v48" fill="none" stroke="${fg}" stroke-width="7"/></svg>`,
    plus: (fg) => `<svg viewBox="0 0 100 100" width="100%" height="100%"><path d="M34 18h22v20h20v24H56v20H34V62h22V38H34Z" fill="${fg}"/></svg>`,
    letter: (fg, l) => `<svg viewBox="0 0 100 100" width="100%" height="100%"><rect x="16" y="16" width="68" height="68" rx="8" fill="none" stroke="${fg}" stroke-width="6"/><text x="50" y="72" text-anchor="middle" font-family="NSerif,Georgia,serif" font-size="64" fill="${fg}">${M.esc(l || 'A')}</text></svg>`,
  }
  reg('pIcons', (s, c) => {
    c.out = 0
    const items = (s.items || []).length ? s.items : [{ t: s.start, name: 'Studio', glyph: 'ring', bg: '#101012', fg: '#f2f2f2' }]
    const k = c.portrait ? 0.62 : 1
    abs(c, c.root, `left:0;top:${c.H * (c.portrait ? 0.5 : s.ground ?? 0.477)}px;width:100%;height:${c.H}px;background:#000`)
    abs(c, c.root, 'left:0;top:0;width:100%;height:100%;background:radial-gradient(ellipse farthest-corner at 40% 40%,rgba(0,0,0,0) 40%,rgba(0,0,0,.55) 100%)')
    const side = (s.tile ?? 765) * k
    const tx = c.portrait ? c.W / 2 - side / 2 : c.W * (s.tileX ?? 0.055)
    const ty = c.portrait ? c.H * 0.2 : c.H * (s.tileY ?? 0.093)
    const tile = abs(c, c.root, `left:${tx}px;top:${ty}px;width:${side}px;height:${side}px;border-radius:${side * 0.1}px;border:${side * 0.016}px solid #0c0c0c;transform:perspective(1600px) rotateY(9deg) rotateX(5deg) rotate(1deg);box-shadow:0 2px 4px rgba(0,0,0,.35),0 24px 48px -12px rgba(0,0,0,.6),0 60px 120px -30px rgba(0,0,0,.6)`)
    const inner = abs(c, tile, `left:${side * 0.15}px;top:${side * 0.12}px;width:${side * 0.7}px;height:${side * 0.7}px`)
    const name = abs(c, c.root, `left:${tx - side * 0.02}px;top:${ty + side * 1.205}px;display:flex;align-items:center;gap:${side * 0.06}px;font-family:${FAM};font-weight:700;font-size:${side * 0.16}px;line-height:1;color:rgba(215,215,215,.7);filter:blur(2.5px)`)
    const nameT = c.el('span', null, '', name)
    abs(c, name, `position:relative;width:${side * 0.1}px;height:${side * 0.1}px;border-radius:50%;background:#c9962e`)
    const line = M.clean(s.text ?? 'every site worth sharing')
    const F = (s.size ?? 76.5) * (c.portrait ? 0.8 : 1)
    const lsb = -meas(line[0] || 'e', `600 ${F}px PInter`).actualBoundingBoxLeft
    abs(c, c.root, `left:${c.portrait ? c.W / 2 : c.W * (s.textX ?? 0.5094) - lsb}px;top:${c.portrait ? c.H * 0.7 : c.H * (s.textY ?? 0.523) - BASE(F)}px;white-space:pre;font-family:${FAM};font-weight:600;font-size:${F}px;line-height:1;color:#f4f4f4;letter-spacing:-0.01em;${c.portrait ? 'transform:translateX(-50%);' : ''}`, M.esc(line))
    scan(c, s.scan ?? 0.05)
    return (t) => {
      let it = items[0]
      for (const x of items) if (t >= x.t - 1e-4) it = x
      tile.style.background = it.bg || '#111'
      const gl = ICON_GLYPHS[it.glyph] || ICON_GLYPHS.letter
      inner.innerHTML = gl(it.fg || '#fff', it.letter || (it.name || 'A')[0])
      nameT.textContent = M.clean(it.name || '')
    }
  })

  // =====================================================================================
  // pTunnel: tunnel of red mono characters streaming out of a vanishing point near the top (rays in
  // perspective, larger and brighter near the camera), then a frame-filling radial burst of rainbow
  // streaks around a black hole (burstAt; hue follows the angle: orange right, green bottom, cyan
  // left, violet top); a big white bold line with a stepped grey extrusion and design-tool marks.
  reg('pTunnel', (s, c) => {
    c.out = 0
    plate(c, '#000')
    const cv = canvas(c)
    const rnd = M.rng(s.seed ?? 3)
    const CH = '0123456789ABEHKQRSTXZ$%#&!=*+'
    const rays = []
    for (let i = 0; i < 72; i++) {
      const a = (-30 + (240 * i) / 71 + (rnd() - 0.5) * 2.2) * (Math.PI / 180)
      rays.push({ a, ph: rnd() * 6, ch: Array.from({ length: 120 }, () => CH[Math.floor(rnd() * CH.length)]), w: Array.from({ length: 120 }, () => rnd()) })
    }
    const text = M.clean(s.text ?? 'starts with')
    const F = (s.size ?? 166) * (c.portrait ? 0.62 : 1)
    const capW = abs(c, c.root, `left:${c.W / 2}px;top:${c.H * (s.y ?? 0.533)}px;width:0;height:0`)
    const cap = abs(c, capW, `left:0;top:0;white-space:pre;font-family:${FAM};font-weight:800;font-size:${F}px;line-height:1;color:#f2f2f2;letter-spacing:-0.012em;transform:translate(-50%,-50%) rotate(-1.6deg);text-shadow:2px 3px 0 #9a9a9a,4px 6px 0 #6e6e6e,6px 9px 0 #4a4a4a`, '')
    ;[...text].forEach((ch, i) => {
      const sp = c.el('span', null, ch === ' ' ? ' ' : M.esc(ch), cap, 'display:inline-block')
      sp.style.transform = `translateY(${M.f(Math.sin(i * 0.7) * 6, 1)}px) rotate(${M.f(Math.sin(i * 0.9 + 1) * 2.5, 2)}deg)`
    })
    const svg = stageSvg(c)
    const kk = c.portrait ? 0.62 : 1
    const X = (v) => c.W / 2 + (v - 960) * kk, Y = (v) => c.H * (s.y ?? 0.533) + (v - 576) * kk
    svgEl('path', { d: `M${X(580)} ${Y(530)}Q${X(955)} ${Y(330)} ${X(1335)} ${Y(505)}`, fill: 'none', stroke: '#d0d0d0', 'stroke-width': 1.6, 'stroke-dasharray': '7 6' }, svg)
    svgEl('path', { d: `M${X(560)} ${Y(622)}Q${X(960)} ${Y(648)} ${X(1385)} ${Y(598)}`, fill: 'none', stroke: '#d0d0d0', 'stroke-width': 1.6, 'stroke-dasharray': '7 6' }, svg)
    for (const [x, y, l] of [[572, 593, 'x: 576  y: 507'], [811, 565, 'x: 779  y: 507'], [1257, 566, 'x: 1159  y: 507'], [1340, 571, 'x: 1229  y: 507']]) {
      svgEl('rect', { x: X(x) - 9, y: Y(y) - 14, width: 18, height: 28, fill: 'none', stroke: '#5a7cff', 'stroke-width': 1.2 }, svg)
      svgEl('circle', { cx: X(x), cy: Y(y), r: 4.5, fill: '#ff2a3a' }, svg)
      const tl = svgEl('text', { x: X(x) - 34, y: Y(y) - 72, fill: '#f0f0f0' }, svg)
      tl.style.cssText = `font-family:${MONO};font-size:17px`
      tl.textContent = l
    }
    const burstAt = s.burstAt ?? Infinity
    const vx = c.W * 0.5, vy = c.H * 0.13
    const hole = { x: c.W * 0.5, y: c.H * 0.555, rx: c.W * 0.172, ry: c.H * 0.165 }
    return (t) => {
      const g = cv.g
      cv.clear()
      const lt = t - s.start
      if (t < burstAt - 1e-4) {
        for (const ray of rays) {
          const ca = Math.cos(ray.a), sa = Math.sin(ray.a)
          for (let q = 0; q < 110; q++) {
            const u = q + ray.ph + lt * 9
            const r = 22 * Math.pow(1.042, u)
            const x = vx + ca * r * 1.3, y = vy + sa * r * 1.05
            if (x < -40 || x > c.W + 40 || y < -40 || y > c.H + 40) continue
            const z = M.clamp(r / 1000)
            const sz = 5 + r * 0.034
            const wv = ray.w[(q + Math.floor(ray.ph * 20)) % 120]
            const white = wv > 0.94
            const a = 0.18 + 0.7 * Math.pow(z, 0.7)
            g.fillStyle = white ? `rgba(205,205,210,${M.f(a, 3)})` : `rgba(${(120 + 110 * z) | 0},${(24 + 36 * z) | 0},${(52 + 40 * z) | 0},${M.f(a, 3)})`
            g.font = `600 ${M.f(sz, 1)}px ${MONO}`
            g.fillText(ray.ch[q % 120], x, y)
          }
        }
        g.fillStyle = '#000'
        g.beginPath()
        g.ellipse(vx, vy - 34, 130, 48, 0, 0, Math.PI * 2)
        g.fill()
      } else {
        const bt = t - burstAt
        g.lineWidth = 4.5
        for (let i = 0; i < 9000; i++) {
          const a = hash(i, 1) * Math.PI * 2
          const rr = 1 + ((hash(i, 2) + bt * 0.5) % 1) * 3.2
          const x = hole.x + Math.cos(a) * hole.rx * rr, y = hole.y + Math.sin(a) * hole.ry * rr
          if (x < -20 || x > c.W + 20 || y < -20 || y > c.H + 20) continue
          const deg = ((a * 180) / Math.PI + 360) % 360
          const hue = (deg + 30 + 10 * (hash(i, 6) - 0.5)) % 360
          g.strokeStyle = `hsla(${hue.toFixed(0)},${(66 + 22 * hash(i, 3)).toFixed(0)}%,${(42 + 16 * hash(i, 4)).toFixed(0)}%,${M.f(0.5 + 0.45 * hash(i, 5), 3)})`
          const d = 9 + 8 * hash(i, 7)
          g.beginPath()
          g.moveTo(x, y)
          g.lineTo(x + Math.cos(a + 0.45) * d, y + Math.sin(a + 0.45) * d * 0.7)
          g.stroke()
        }
        g.fillStyle = '#000'
        g.beginPath()
        g.ellipse(hole.x, hole.y, hole.rx, hole.ry, 0, 0, Math.PI * 2)
        g.fill()
      }
    }
  })

  // =====================================================================================
  // pTube: dark violet ground in the glyph shader (12 px cells), a vertical neon tube (white core,
  // coloured lower end, glow) with a dark trail below; the word (Inter 600, 118 px) pops in from 70 %
  // with an italic slant that rights itself after two frames.
  reg('pTube', (s, c) => {
    c.out = 0
    const col = (s.color || '#e05cc0').match(/\w\w/g).map((h) => parseInt(h, 16))
    const k = c.portrait ? c.W / 1920 : 1
    const tx = c.W * (s.tubeX ?? 0.707), top = c.H * (s.tubeTop ?? 0.208), bot = c.H * (s.tubeBot ?? 0.662)
    const R = (s.tubeW ?? 76) * k / 2
    const pinkFrom = bot - (s.pinkH ?? 105) * k
    const sh = shader(c, s.cell ?? 12)
    const BG = [17, 16, 24], BGO = [11, 10, 16]
    sh.paint((x, y) => {
      let p = radial(x, y, c.W, c.H, BG, BGO)
      const dy = y < top + R ? top + R - y : y > bot - R ? y - (bot - R) : 0
      const d = Math.hypot(x - tx, dy) - R
      if (y > bot) p = mix(p, [7, 7, 10], M.clamp((y - bot) / 80) * 0.6 * M.clamp(1 - Math.abs(x - tx) / (R * 2.2)))
      if (d > 0) {
        const lowW = M.clamp((y - (top + (bot - top) * 0.35)) / ((bot - top) * 0.5))
        const gl = Math.exp(-Math.pow(d / ((26 + 30 * lowW) * k), 2)) * (0.35 + 0.5 * lowW)
        p = mix(p, mix([120, 40, 130], col, 0.7), gl)
      } else p = y > pinkFrom ? col.map((v) => Math.min(255, v + 10)) : [244, 242, 246]
      return p
    }, { t1: 0.17, t2: 0.62, circle: 'rgba(255,255,255,.2)', xbox: 'rgba(255,255,255,.28)', dbox: 'rgba(120,110,130,.55)', dot: 'rgba(90,80,100,.7)' })
    const text = M.clean(s.text ?? 'Great')
    const F = (s.size ?? 118.4) * (c.portrait ? 0.8 : 1)
    const wx = c.portrait ? c.W * 0.5 : c.W * (s.x ?? 0.3345)
    const wy = c.portrait ? c.H * 0.4 : c.H * (s.y ?? 0.4986)
    const word = abs(c, c.root, `left:${wx}px;top:${wy}px;white-space:pre;font-family:${FAM};font-weight:600;font-size:${F}px;line-height:1;color:#efeff1;letter-spacing:-0.01em`, M.esc(text))
    scan(c, s.scan ?? 0.06)
    return (t) => {
      const fr = Math.max(0, (t - s.start) * FPS)
      const sc = 1 - 0.3 * Math.exp(-0.65 * fr)
      const sk = fr < (s.italicFrames ?? 2) - 0.01 ? -13 : 0
      word.style.transform = `translate(-50%,-62%) scale(${M.f(sc, 4)}) skewX(${sk}deg)`
    }
  })

  // =====================================================================================
  // pBeam: warm dark ground in the glyph shader (16 px cells), a white light cone from the bottom
  // left with magenta edge cells, white word right of it (Inter 600, 120 px).
  reg('pBeam', (s, c) => {
    c.out = 0
    const pts = (s.cone || [[0.471, 0.507], [0.483, 0.507], [0.484, 0.54], [0.404, 1.0], [0.138, 1.0]]).map(([x, y]) => [x * c.W, y * c.H])
    const inside = (x, y) => {
      let o = false
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i], [xj, yj] = pts[j]
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) o = !o
      }
      return o
    }
    const edgeD = (x, y) => {
      let m = Infinity
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [x1, y1] = pts[j], [x2, y2] = pts[i]
        const dx = x2 - x1, dy = y2 - y1
        const u = M.clamp(((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy))
        m = Math.min(m, Math.hypot(x - x1 - u * dx, y - y1 - u * dy))
      }
      return m
    }
    const col = (s.color || '#d8418f').match(/\w\w/g).map((h) => parseInt(h, 16))
    const C = s.cell ?? 16
    const sh = shader(c, C)
    sh.paint((x, y) => {
      const p = radial(x, y, c.W, c.H, [29, 20, 17], [18, 12, 10])
      const inn = inside(x, y)
      const d = edgeD(x, y)
      if (d < C * 0.9 && y < c.H - 1) return inn || d < C * 0.5 ? col : mix(p, col, 0.45)
      return inn ? [240, 240, 240] : p
    }, { t1: 0.2, t2: 0.58, circle: 'rgba(255,255,255,.26)', xbox: 'rgba(255,255,255,.45)', dbox: 'rgba(110,110,110,.6)', dot: 'rgba(90,90,90,.75)' })
    const text = M.clean(s.text ?? 'Skill')
    const F = (s.size ?? 119.7) * (c.portrait ? 0.8 : 1)
    const lsb = -meas(text[0] || 'S', `600 ${F}px PInter`).actualBoundingBoxLeft
    abs(c, c.root, `left:${c.portrait ? c.W * 0.5 : c.W * (s.x ?? 0.6484) - lsb}px;top:${(c.portrait ? c.H * 0.35 : c.H * (s.y ?? 0.54)) - BASE(F)}px;white-space:pre;font-family:${FAM};font-weight:600;font-size:${F}px;line-height:1;color:#f3f1f1;letter-spacing:-0.01em;${c.portrait ? 'transform:translateX(-50%);' : ''}`, M.esc(text))
    scan(c, s.scan ?? 0.06)
    return () => {}
  })

  // =====================================================================================
  // pRing: an elliptical field of short vertical streaks (a torus seen from above, slowly turning)
  // around a centred line (Inter 500, 91 px); phases [[t, 'none'|'purple'|'flash'|'blue'|'fade'], ...].
  // The hole opens while it turns (filled disc in the purple phase, ring in the blue phase).
  reg('pRing', (s, c) => {
    c.out = 0
    const bg = plate(c, '#000')
    const cv = canvas(c)
    const text = M.clean(s.text ?? 'and every great skill')
    const F = (s.size ?? 91.3) * (c.portrait ? 0.7 : 1)
    const cap = abs(c, c.root, `left:${c.W / 2}px;top:${c.H * (s.y ?? 0.508)}px;white-space:pre;font-family:${FAM};font-weight:500;font-size:${F}px;line-height:1;color:#f2f2f2;letter-spacing:-0.01em;transform:translate(-50%,-50%)`, M.esc(text))
    const phases = s.phases || [[s.start, 'purple']]
    const cx = c.W / 2, cy = c.H * (c.portrait ? 0.5 : 0.6)
    const RX = c.W * (c.portrait ? 0.47 : 0.445), RY = c.portrait ? c.W * 0.32 : c.H * 0.43
    const N = s.count ?? 5200
    return (t) => {
      let ph = 'none', p0 = s.start
      for (const [ts, name] of phases) if (t >= ts - 1e-4) { ph = name; p0 = ts }
      const g = cv.g
      cv.clear()
      const on = ph !== 'none'
      cap.style.display = on ? '' : 'none'
      bg.style.background = ph === 'flash' ? vig('#f6f6f6 0%,#eeeeee 60%,#d8d8d8 100%') : '#000'
      cap.style.color = ph === 'flash' ? '#111' : '#f2f2f2'
      cap.style.fontStyle = ph === 'flash' ? 'italic' : 'normal'
      if (!on) return
      const lt = t - (s.ringAt ?? s.start)
      const fade = ph === 'fade' ? Math.max(0.08, 1 - (t - p0) / 0.3) : 1
      const inner = ph === 'purple' || ph === 'flash' ? 0 : M.clamp(0.46 + (t - p0) * 0.2, 0, 0.6)
      for (let i = 0; i < N; i++) {
        const a = hash(i, 11) * Math.PI * 2 + lt * 0.5
        const rad = inner + Math.sqrt(hash(i, 12)) * (1 - inner)
        const x = cx + Math.cos(a) * RX * rad
        const y = cy + Math.sin(a) * RY * rad
        const front = (Math.sin(a) + 1) / 2
        const len = 14 + hash(i, 14) * 46
        const v = hash(i, 15)
        const alpha = (0.3 + 0.7 * front) * (0.45 + 0.55 * v) * fade
        if (ph === 'flash') g.strokeStyle = `rgba(6,6,6,${M.f(Math.min(1, 0.55 + alpha), 3)})`
        else if (ph === 'purple') {
          const u = (Math.cos(a) + 1) / 2 // 0 left .. 1 right
          const hue = 335 - 60 * u + 20 * v
          g.strokeStyle = `hsla(${hue.toFixed(0)},${(72 + 18 * v).toFixed(0)}%,${(50 + 22 * v - 8 * (1 - u)).toFixed(0)}%,${M.f(alpha, 3)})`
        } else {
          if (v < 0.35) continue
          g.strokeStyle = `hsla(${(208 + 14 * v).toFixed(0)},${(70 + 20 * v).toFixed(0)}%,${(30 + 34 * (v - 0.35)).toFixed(0)}%,${M.f(alpha, 3)})`
        }
        g.lineWidth = 2.5 + hash(i, 16) * 3
        g.beginPath()
        g.moveTo(x, y - len / 2)
        g.lineTo(x, y + len / 2)
        g.stroke()
      }
    }
  })

  // =====================================================================================
  // pPosts: word typed left ([[t, chars], ...], Inter 600 92 px) on a dark glyph-shader ground;
  // dark social-post cards (avatar, name, text lines, media block) swap on hard cuts on the right.
  reg('pPosts', (s, c) => {
    c.out = 0
    const sh = shader(c, s.cell ?? 13)
    sh.paint((x, y) => radial(x, y, c.W, c.H, [20, 20, 20], [9, 9, 9]), { t1: 0.3, circle: 'rgba(255,255,255,.075)' })
    const text = M.clean(s.text ?? 'Skillry.')
    const F = (s.size ?? 92) * (c.portrait ? 1.0 : 1)
    const lsb = -meas(text[0] || 'S', `600 ${F}px PInter`).actualBoundingBoxLeft
    const word = abs(c, c.root, `left:${(c.portrait ? c.W * 0.08 : c.W * (s.x ?? 0.0651)) - lsb}px;top:${(c.portrait ? c.H * 0.2 : c.H * (s.y ?? 0.5306)) - BASE(F)}px;white-space:pre;font-family:${FAM};font-weight:600;font-size:${F}px;line-height:1;color:#ebebeb;letter-spacing:-0.01em`, '')
    const cw = c.portrait ? c.W * 0.84 : c.W * (s.cardW ?? 0.5), ch = c.portrait ? c.H * 0.52 : c.H * (s.cardH ?? 0.8)
    const card = abs(c, c.root, `left:${c.portrait ? c.W * 0.08 : c.W * (s.cardX ?? 0.475)}px;top:${c.portrait ? c.H * 0.3 : c.H * (s.cardY ?? 0.167)}px;width:${cw}px;height:${ch}px;border-radius:16px;background:#000;border:1px solid #2a2a2a;overflow:hidden;box-shadow:0 2px 4px rgba(0,0,0,.4),0 20px 50px -14px rgba(0,0,0,.7)`)
    const posts = (s.posts || []).length ? s.posts : [{ t: s.start, lines: 4, img: '#f2f2f2' }]
    const build = (p) => {
      card.innerHTML = ''
      const u = cw / 100
      abs(c, card, `left:${3 * u}px;top:${3 * u}px;width:${4.2 * u}px;height:${4.2 * u}px;border-radius:50%;background:${p.avatar || '#d94f3d'}`)
      abs(c, card, `left:${9 * u}px;top:${3.4 * u}px;width:${7 * u}px;height:${1.4 * u}px;border-radius:3px;background:#f2f2f2`)
      abs(c, card, `left:${17 * u}px;top:${3.4 * u}px;width:${16 * u}px;height:${1.4 * u}px;border-radius:3px;background:#6c6c6c`)
      const L = p.lines ?? 4
      for (let i = 0; i < L; i++) abs(c, card, `left:${9 * u}px;top:${(7 + i * 3) * u}px;width:${(84 - (i === L - 1 ? 30 : hash(i, p.seed ?? 1) * 14)) * u}px;height:${1.3 * u}px;border-radius:3px;background:#d6d6d6`)
      const iy = (9 + L * 3) * u
      const ih = Math.max(40, ch - iy - 8 * u)
      const media = abs(c, card, `left:${9 * u}px;top:${iy}px;width:${86 * u}px;height:${ih}px;border-radius:${1.6 * u}px;background:${p.img || '#ececec'};overflow:hidden`)
      if (p.label) abs(c, media, `left:0;top:${ih * 0.18}px;width:100%;text-align:center;font-family:${FAM};font-weight:700;font-size:${4.2 * u}px;color:#111`, M.esc(M.clean(p.label)))
      if (p.label) for (let q = 0; q < 8; q++) abs(c, media, `left:${(6 + q * 11) * u}px;top:${ih * 0.45}px;width:${8 * u}px;height:${8 * u}px;border-radius:${q % 2 ? '1px' : '50%'};border:2px solid #222;background:${['#fff', '#d94f3d', '#fff', '#3d7bd9', '#222', '#e8b23a', '#fff', '#999'][q]}`)
      for (let i = 0; i < 5; i++) abs(c, card, `left:${(9 + i * 18) * u}px;top:${ch - 4.5 * u}px;width:${3 * u}px;height:${1.2 * u}px;border-radius:3px;background:#5a5a5a`)
    }
    let cur = -1
    const steps = Array.isArray(s.steps) ? s.steps : [[s.start, text.length]]
    scan(c, s.scan ?? 0.04)
    return (t) => {
      word.textContent = text.slice(0, stepCount(steps, t))
      let idx = -1
      posts.forEach((p, i) => { if (t >= p.t - 1e-4) idx = i })
      card.style.display = idx < 0 ? 'none' : ''
      if (idx >= 0 && idx !== cur) {
        cur = idx
        build(posts[idx])
      }
      if (idx >= 0) card.style.transform = `translateY(${M.f((hash(idx, 7) - 0.5) * 18, 1)}px)`
    }
  })

  // =====================================================================================
  // pLogo: dash glitch on black, the mark on a dark glyph-shader ground with a black disc, then the
  // mark alone with a design-tool box/label, hard cut to a light end card where the mark turns ~4 deg
  // steeper and grows ~3 % (ease-out). phases: { dash, disc, mark, light, black } (absolute times).
  reg('pLogo', (s, c) => {
    c.out = 0
    const bg = plate(c, '#000')
    const k = c.portrait ? c.W / 1920 : 1
    const discSh = shader(c, 12)
    const DR = c.H * 0.49
    discSh.paint((x, y) => {
      const d = Math.hypot(x - c.W / 2, y - c.H / 2)
      return d < DR ? [0, 0, 0] : mix([7, 7, 7], [12, 12, 12], M.clamp((d - DR) / 300))
    }, { t1: 0.5, circle: 'rgba(255,255,255,.13)' })
    const lightSh = shader(c, 12)
    lightSh.paint((x, y) => radial(x, y, c.W, c.H, [250, 250, 250], [236, 236, 236]), { t1: 0, t2: 0, dbox: 'rgba(0,0,0,.035)', dot: 'rgba(0,0,0,.05)' })
    const svg = stageSvg(c)
    const mark = svgEl('g', {}, svg)
    const glyph = s.glyph || '/'
    let shape
    if (glyph === '/') shape = svgEl('line', { x1: 0, y1: 144.5, x2: 0, y2: -144.5, 'stroke-width': 27, 'stroke-linecap': 'round' }, mark)
    else {
      shape = svgEl('text', { x: 0, y: 0, 'text-anchor': 'middle', 'dominant-baseline': 'central' }, mark)
      shape.style.cssText = `font-family:${FAM};font-weight:600;font-size:${c.H * 0.2}px`
      shape.textContent = glyph
    }
    const ann = svgEl('g', {}, svg)
    svgEl('rect', { x: -40, y: -75, width: 80, height: 150, fill: 'none', stroke: '#b8283a', 'stroke-width': 2 }, ann)
    const lab = svgEl('text', { x: -40, y: -84, fill: '#eaeaea' }, ann)
    lab.style.cssText = `font-family:${MONO};font-size:19px`
    svgEl('circle', { cx: 0, cy: 0, r: 4, fill: '#33cd62' }, ann)
    const dash = canvas(c)
    const ph = s.phases || {}
    const T = (k2, d) => (ph[k2] != null ? ph[k2] : d)
    const tDash = T('dash', s.start), tDisc = T('disc', s.start + 0.1), tMark = T('mark', s.start + 0.2), tLight = T('light', s.start + 1.2), tBlack = T('black', s.end + 1)
    const cx = c.W * (s.x ?? 0.4995), cy = c.H * (s.y ?? 0.505)
    const ease = M.bez(0.25, 0.8, 0.3, 1)
    scan(c, s.scan ?? 0.02)
    return (t) => {
      const light = t >= tLight - 1e-4 && t < tBlack - 1e-4
      const black = t >= tBlack - 1e-4
      const disc = t >= tDisc - 1e-4 && t < tMark - 1e-4
      const showMark = t >= tDisc - 1e-4 && !black
      discSh.cv.cv.style.display = disc ? '' : 'none'
      lightSh.cv.cv.style.display = light ? '' : 'none'
      bg.style.background = '#000'
      mark.style.display = showMark ? '' : 'none'
      ann.style.display = t >= tMark - 1e-4 && !light && !black ? '' : 'none'
      shape.setAttribute(glyph === '/' ? 'stroke' : 'fill', light ? '#0c0c0c' : '#f4f4f4')
      let ang = s.angle ?? 30.2
      let L = disc ? 1.12 : 1
      if (light) {
        const u = ease(M.clamp((t - tLight) / (s.turnDur ?? 0.75)))
        ang = (s.angleLight ?? 27.2) - (s.turn ?? 4.1) * u
        L = 1.023 + (s.grow ?? 0.034) * M.clamp((t - tLight) / 1.5)
      }
      mark.setAttribute('transform', `translate(${M.f(cx, 1)} ${M.f(cy, 1)}) rotate(${M.f(ang, 3)}) scale(${M.f(L * k * (c.portrait ? 1.6 : 1), 4)})`)
      ann.setAttribute('transform', `translate(${M.f(cx - 5, 1)} ${M.f(cy - 5, 1)})`)
      lab.textContent = `x: ${945 + Math.min(4, Math.max(0, Math.floor((t - tMark) * 6)))}   y: 497`
      dash.clear()
      if (t >= tDash - 1e-4 && t < tDisc - 1e-4) {
        const g = dash.g
        const f = frameOf(t) >> 1
        for (let b = 0; b < 16; b++) {
          const len = 2 + Math.floor(hash(b, 1, f) * 9)
          const x = Math.floor(hash(b, 2, f) * (c.W / 10)) * 10
          const y = Math.floor(hash(b, 3, f) * (c.H / 10)) * 10
          for (let q = 0; q < len; q++) cellGlyph(g, 'dot', x + q * 9, y, 9, '#6e6e6e', null, 1)
        }
      }
    }
  })
})()
