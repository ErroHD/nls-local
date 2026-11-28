/* ref-k: 1:1 rebuilds of the special graphics of the cinematic storytelling references K1-K3
   (docs/video-style/specs/K1.md - K3.md, measurements and residuals in docs/video-style/rebuild/kgfx.md).

   giantWord    K1 "BUT" / "CHASING"+"WOMEN.": huge caps over the footage, strobe-in, optional black caption on top
   scrambleWord K2 "BILLION": random letters every frame, locked one by one, label row under it, white card
   iconTile     K2 "$" tile: drawn icon tile on one side of a blue/white card, phrase builds word by word
   giantCard    K2 "ANYWAYS" / "RIGHT?": one word stretched to fill ~85 % W, strobe-in, slow zoom-in
   splitHuge    K3 "THEN/THIS/VIDEO/IS FOR/YOU": one huge stretched word per card, white/blue runs, run zoom
   strikeList   K3 "paid courses, / upsells, / bullsh*t": one struck-through item per card, slides in
   framedSerif  K3 "Absolute": serif italic word in a thin frame over the footage, flicker-in, label word
   flashBurst   single-frame full-frame flashes (K3 2.433 s) or a word strobe (K1 "SUCCESSFUL" 5.083 s)

   Every pose is a pure function of t. Text is drawn as SVG <text> so the ink box measured with canvas
   (measureText actualBoundingBox*) maps 1:1 onto the frame: words can be stretched into a box exactly
   like the references do (non-uniform scale). Times: absolute output seconds. */
;(function () {
  const { reg } = window.SC
  const M = window.M
  const NS = 'http://www.w3.org/2000/svg'

  // ---------------------------------------------------------------- timing
  // Hidden windows (s, relative to the element's first frame), measured frame by frame:
  //  strobe  K1 BUT / CHASING / WOMEN. / SUCCESSFUL, K2 RIGHT? / ANYWAYS (60 fps): on 33 off 33 on 33 off 33, steady
  //  flicker K3 VIDEO / 100% / Absolute (30 fps): on 67 off 33 on 33 off 33, steady
  const PAT = { strobe: [[1 / 30, 2 / 30], [3 / 30, 4 / 30]], flicker: [[2 / 30, 3 / 30], [4 / 30, 5 / 30]], none: [] }
  const hidden = (pat, lt) => {
    const w = Array.isArray(pat) ? pat : PAT[pat ?? 'strobe'] || []
    return lt < 0 || w.some(([a, b]) => lt >= a && lt < b)
  }
  // K-card ease, fitted on the K3 strike items and the K3 frame: E(x) = 1 - (1 - x)^3.22,
  // every element eases from its own appearance to a shared end (card end + about 80 ms)
  const KE = (x) => 1 - Math.pow(1 - M.clamp(x), 3.22)
  const ke = (t, t0, t1) => KE(t1 > t0 ? (t - t0) / (t1 - t0) : 1)
  // K2 cards (WITH/DOLLAR/COMPANIES, BILLION, the "$" phrase): normalised exponential settle that ends on
  // the card cut, E(x) = (1 - e^(-3.2x)) / (1 - e^(-3.2)); fitted rms 0.33 px (BILLION) and 0.49 px (phrase)
  const EXK = 3.2, EXN = 1 - Math.exp(-EXK)
  const ex = (t, t0, t1) => (t1 > t0 ? (1 - Math.exp(-EXK * M.clamp((t - t0) / (t1 - t0)))) / EXN : 1)
  // K3 run zoom (THEN/THIS/VIDEO ...): cubic-bezier fitted over three runs, rms 1.6 px
  const RUNZ = M.bez(0.11, 1.0, 0.916, 0.985)

  // ---------------------------------------------------------------- text (SVG + canvas ink box)
  const ctx2d = document.createElement('canvas').getContext('2d')
  const FAM = {
    grotesk: "NInter, system-ui, sans-serif",
    serif: "'Bodoni MT', NSerif, Georgia, serif", // didone italic like K3 "Absolute" (local font, NSerif fallback)
  }
  const fstr = (f) => `${f.italic ? 'italic ' : ''}${f.weight} ${f.size}px ${f.family}`
  /** ink box of text relative to (advance origin, baseline): x0..x1, y0 (top, negative)..y1 */
  const ink = (text, f) => {
    ctx2d.font = fstr(f)
    try { ctx2d.letterSpacing = `${(f.ls || 0) * f.size}px` } catch (e) { /* older canvas */ }
    const m = ctx2d.measureText(text)
    return { x0: -m.actualBoundingBoxLeft, x1: m.actualBoundingBoxRight, y0: -m.actualBoundingBoxAscent, y1: m.actualBoundingBoxDescent, adv: m.width }
  }
  // measureText's ink box is quantised to 1/64 em (6 px at 400 px); for words that get stretched into a box
  // the ink is scanned from a canvas render instead (50 % coverage edge, the edge the references are measured with)
  const scanCv = document.createElement('canvas')
  const scanCtx = scanCv.getContext('2d', { willReadFrequently: true })
  const inkCache = new Map()
  const inkPx = (text, f) => {
    const key = `${fstr(f)}|${f.ls || 0}|${text}`
    if (inkCache.has(key)) return inkCache.get(key)
    const m = ink(text, f)
    // generous canvas: the quantised measureText box can be off by a whole glyph part (e.g. "%")
    const pad = Math.ceil(f.size * 0.6)
    const ox = pad, oy = Math.ceil(f.size * 1.4)
    const w = Math.ceil(Math.max(m.adv, m.x1) + 2 * pad), h = Math.ceil(f.size * 2.2)
    scanCv.width = w
    scanCv.height = h
    scanCtx.font = fstr(f)
    try { scanCtx.letterSpacing = `${(f.ls || 0) * f.size}px` } catch (e) { /* older canvas */ }
    scanCtx.fillStyle = '#fff'
    scanCtx.textBaseline = 'alphabetic'
    scanCtx.fillText(text, ox, oy)
    const d = scanCtx.getImageData(0, 0, w, h).data
    let x0 = w, x1 = -1, y0 = h, y1 = -1
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (d[(y * w + x) * 4 + 3] >= 128) {
          if (x < x0) x0 = x
          if (x > x1) x1 = x
          if (y < y0) y0 = y
          y1 = y
        }
      }
    }
    const r = x1 < 0 ? m : { x0: x0 - ox, x1: x1 + 1 - ox, y0: y0 - oy, y1: y1 + 1 - oy, adv: m.adv }
    inkCache.set(key, r)
    return r
  }
  const tcss = (f, fill) =>
    `font-family:${f.family};font-weight:${f.weight};font-size:${f.size}px;letter-spacing:${M.f((f.ls || 0) * f.size, 3)}px;` +
    // the stage sets tabular-nums + kerning normal; reset both so the SVG glyphs advance exactly like the canvas
    // that measured them (tabular digits made "100%" 10 % wider, the tnum space widened "IS FOR")
    `${f.italic ? 'font-style:italic;' : ''}fill:${fill};white-space:pre;font-kerning:auto;font-variant-numeric:normal;font-feature-settings:normal`
  /** one SVG text node; place(x, y, sx, sy) puts its advance origin/baseline at (x, y) with a scale */
  const svgText = (parent, text, f, fill) => {
    const svg = document.createElementNS(NS, 'svg')
    svg.setAttribute('width', '1')
    svg.setAttribute('height', '1')
    svg.setAttribute('aria-hidden', 'true')
    svg.style.cssText = 'position:absolute;left:0;top:0;overflow:visible'
    const g = document.createElementNS(NS, 'g')
    const t = document.createElementNS(NS, 'text')
    t.setAttribute('x', '0')
    t.setAttribute('y', '0')
    t.style.cssText = tcss(f, fill)
    t.textContent = text
    g.append(t)
    svg.append(g)
    parent.append(svg)
    let last = ''
    return {
      svg, g, t,
      set(txt) { if (t.textContent !== txt) t.textContent = txt },
      place(x, y, sx = 1, sy = sx) {
        const tr = `translate(${M.f(x, 2)} ${M.f(y, 2)}) scale(${M.f(sx, 5)} ${M.f(sy, 5)})`
        if (tr !== last) g.setAttribute('transform', (last = tr))
      },
      show(on) { svg.style.visibility = on ? '' : 'hidden' },
    }
  }
  const words = (arr, t0) =>
    (arr || [])
      .map((w) => (Array.isArray(w) ? { text: w[0], t: w[1], ...(w[2] && typeof w[2] === 'object' ? w[2] : {}) } : typeof w === 'string' ? { text: w } : w))
      .filter((w) => w && String(w.text ?? '').trim())
      .map((w) => ({ ...w, text: M.clean(w.text), t: Number.isFinite(+w.t) ? +w.t : t0 }))

  // ---------------------------------------------------------------- card backgrounds
  // Fitted to the empty reference cards (PIL samples on a 96x54 grid, mean abs error 0.75-1.4 / 255):
  // base colour + elliptical radial layers [colour, cx, cy, rx, ry (frame fractions), a0, m, rotation deg],
  // alpha a0 at the centre, a0*m at half radius, 0 at the rim; layer 0 is on top.
  const BG = {
    k2blue: { base: '#0044b5', layers: [['#8fbee7', 0.2622, 1.1842, 0.9395, 0.8339, 1, 0.495, 0], ['#6da0d2', -0.0653, -0.0806, 0.383, 0.7694, 1, 0.241, 0], ['#266bc8', 0.4021, 0.405, 0.9517, 0.4516, 0.4856, 0.2809, 0]] },
    k2white: { base: '#d1dff2', layers: [['#fefdfe', 0.043, 1.5557, 0.7113, 3, 1, 0.948, 33.61], ['#fffdff', 0.554, -0.2192, 3, 0.4774, 1, 0.702, -55.96], ['#8cb1e2', 0.6071, 0.0224, 3, 0.7982, 0.566, 1, -38.73]] },
    k3white: { base: '#adc4e4', layers: [['#fffefe', 0.031, 1.3448, 0.4589, 3, 1, 0.951, 31.61], ['#e4ecf6', 0.2859, -1, 1.5125, 0.3468, 0.762, 0.788, -58.82], ['#fffefe', 0.3961, 1.2804, 1.2219, 0.6054, 1, 0.511, -41.22]] },
    k3blue: { base: '#0049ab', layers: [['#b8cbe7', 0.2895, 1.4802, 1.0064, 1.2345, 1, 0.485, 1.32], ['#4e7dbc', 0.0027, 0.0189, 1.3799, 0.4701, 1, 0.297, -54.87], ['#2461b8', 0.3939, 0.2738, 1.3299, 0.3633, 0.432, 0.417, 12.16]] },
  }
  BG.blue = BG.k2blue
  BG.white = BG.k2white
  // ink on each card, sampled: K2 white #0346b6 (glyph core), K3 white #638fcc, blue cards #fdfdfd / #ffffff
  const INK = { k2blue: '#ffffff', k2white: '#0346b6', k3blue: '#fdfdfd', k3white: '#638fcc' }
  INK.blue = INK.k2blue
  INK.white = INK.k2white
  const rgba = (hex, a) => {
    const n = parseInt(hex.slice(1), 16)
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${M.f(M.clamp(a), 4)})`
  }
  /** full-frame card plate; returns its wrapper (scale it for a camera zoom about the frame centre) */
  const cardBg = (c, kind, parent) => {
    const def = BG[kind] || BG.k2blue
    const wrap = c.el('div', null, null, parent, `position:absolute;left:0;top:0;width:${c.W}px;height:${c.H}px;transform-origin:50% 50%`)
    c.el('div', null, null, wrap, `position:absolute;left:-30%;top:-30%;width:160%;height:160%;background:${def.base}`)
    for (let i = def.layers.length - 1; i >= 0; i--) {
      const [col, cx, cy, rx, ry, a0, m, rot] = def.layers[i]
      const w = 2 * rx * c.W, h = 2 * ry * c.H
      c.el('div', null, null, wrap,
        `position:absolute;left:${M.f(cx * c.W - w / 2, 1)}px;top:${M.f(cy * c.H - h / 2, 1)}px;width:${M.f(w, 1)}px;height:${M.f(h, 1)}px;` +
        `transform:rotate(${rot}deg);background:radial-gradient(50% 50% at 50% 50%,${rgba(col, a0)} 0%,${rgba(col, a0 * m)} 50%,${rgba(col, 0)} 100%)`)
    }
    return wrap
  }

  // ---------------------------------------------------------------- drawn icons (no emoji)
  /** K2 "an arm and a leg": a heavy black dollar sign (thin dark track lines inside the S, two bars) with a
      white glove at the upper end and a sneaker at the lower end, on the light grey tile */
  const DOLLAR = (() => {
    const S = 'M69 27C66 13 35 11 31 27C27 42 43 46 51 50C61 55 72 61 68 77C64 92 34 93 30 77'
    let bands = ''
    const ws = [25, 18.6, 17.8, 11.6, 10.8, 4.6, 3.8]
    ws.forEach((w, i) => { bands += `<path d="${S}" fill="none" stroke="${i % 2 ? '#3a3a3a' : '#151515'}" stroke-width="${w}" stroke-linecap="butt"/>` })
    return `<svg viewBox="0 0 100 104" width="100%" height="100%" aria-hidden="true">` +
      `<rect x="42.6" y="3.5" width="6.2" height="96" rx="2.6" fill="#151515"/><rect x="51.4" y="3.5" width="6.2" height="96" rx="2.6" fill="#151515"/>` +
      bands +
      // glove at the upper end (palm up), sneaker with a white sock at the lower end
      `<path d="M72 33l6-5 10 0c3 0 3 3 1 4l-4 1 6 1c2 1 1 3-1 3l-5 0 4 2c1 1 0 3-2 2l-5-1 3 2c1 1 0 2-1 2l-7-2c-3-1-5-3-5-6z" fill="#ffffff" stroke="#151515" stroke-width="1.3" stroke-linejoin="round"/>` +
      `<path d="M79 33.5c2 1 4 1 6 0" fill="none" stroke="#151515" stroke-width="0.9"/>` +
      `<path d="M33 70l-8 2-13 6c-3 1-2 4 1 4l15-1 9-4z" fill="#151515"/><path d="M27 71.5l3.4-1.2 1.6 4.4-3.4 1.2z" fill="#f2f2f2"/>` +
      `</svg>`
  })()
  const iconHtml = (name, size) => (name === 'dollar' || !name ? DOLLAR : M.IC[name] ? M.icon(name, size * 0.62, '#141414', 3) : DOLLAR)

  // ---------------------------------------------------------------- giantWord (K1)
  // Single word (BUT 7.85-9.05): ink 0.289 H tall, centred at (0.748 W, 0.517 H) in the empty half.
  // Lines (CHASING / WOMEN. 42.10-43.17): every line fills 0.952 W, lines 0.01 H apart, block centre y 0.387.
  // The references blend the word as overlay/colour-dodge (out = min(255, 2 x video)): needs the video
  // pixels, so white at alpha 0.65 is used (least error over both K1 shots).
  reg('giantWord', (s, c) => {
    c.out = 0
    const multi = Array.isArray(s.lines) && s.lines.length > 0
    const lines = words(multi ? s.lines : [s.text], s.start).map((l) => ({ ...l, text: l.text.toUpperCase() }))
    const F = { family: FAM.grotesk, weight: s.weight ?? 900, size: 400, ls: s.ls ?? (multi ? -0.035 : -0.045) }
    const layer = c.el('div', null, null, c.root, 'position:absolute;inset:0')
    const color = s.color || '#ffffff'
    const alpha = s.alpha ?? 0.65
    const it = lines.map((l) => ({ ...l, m: inkPx(l.text, F), o: svgText(layer, l.text, F, color) }))
    if (multi || s.side === 'full') {
      const fitW = (s.fit ?? 0.952) * c.W, sq = s.squeeze ?? 0.94, gap = (s.gap ?? 0.01) * c.H
      it.forEach((l) => {
        const w = l.m.x1 - l.m.x0
        l.sy = fitW / (w * sq)
        l.sx = l.sy * sq
        l.h = (l.m.y1 - l.m.y0) * l.sy
      })
      const total = it.reduce((a, l) => a + l.h, 0) + gap * (it.length - 1)
      let top = (s.y ?? 0.387) * c.H - total / 2
      const cx = (s.x ?? 0.5) * c.W
      it.forEach((l) => {
        l.o.place(cx - l.sx * (l.m.x0 + l.m.x1) / 2, top - l.sy * l.m.y0, l.sx, l.sy)
        top += l.h + gap
      })
    } else {
      const l = it[0]
      const sq = s.squeeze ?? 1
      const half = !c.portrait && s.side !== 'center'
      // ink height 0.287 H, never wider than its half (0.46 W) or the frame (0.9 W in portrait / centred)
      const k = Math.min(((s.size ?? 0.287) * c.H) / (l.m.y1 - l.m.y0), ((half ? 0.46 : 0.9) * c.W) / (sq * (l.m.x1 - l.m.x0)))
      const cx = (s.x ?? (!half ? 0.5 : s.side === 'left' ? 0.252 : 0.748)) * c.W
      const cy = (s.y ?? 0.517) * c.H
      l.o.place(cx - k * sq * (l.m.x0 + l.m.x1) / 2, cy - k * (l.m.y0 + l.m.y1) / 2, k * sq, k)
      l.box = { x0: cx - k * sq * (l.m.x1 - l.m.x0) / 2, top: cy - k * (l.m.y1 - l.m.y0) / 2, h: k * (l.m.y1 - l.m.y0) }
    }
    layer.style.opacity = M.f(alpha, 3)
    // K1 "yourself." on top of BUT: black, slides in from +0.074 W, exponential settle (tau 0.2 s)
    const cap = words(s.words, s.start).map((w) => {
      const f = { family: FAM.grotesk, weight: 800, size: (w.size ?? s.wordsSize ?? 0.1) * c.H, ls: -0.04 }
      const m = inkPx(w.text, f)
      const b = it[0].box || { x0: 0.5 * c.W, top: 0.4 * c.H, h: 0.29 * c.H }
      const x0 = w.x != null ? w.x * c.W : b.x0 + 0.093 * c.W
      const top = w.y != null ? w.y * c.H : b.top + 0.04 * c.H
      return { ...w, m, o: svgText(c.root, w.text, f, s.wordsColor || '#000000'), x0, top }
    })
    return (t) => {
      it.forEach((l) => l.o.show(t >= l.t && !hidden(s.strobe ?? 'strobe', t - l.t)))
      cap.forEach((w) => {
        const on = t >= w.t
        w.o.show(on)
        if (!on) return
        const dx = (w.dx ?? 0.074) * c.W * Math.exp(-(t - w.t) / (w.tau ?? 0.2))
        w.o.place(w.x0 + dx - w.m.x0, w.top - w.m.y0)
      })
    }
  })

  // ---------------------------------------------------------------- giantCard (K2)
  // ANYWAYS 49.767-50.483: ink 0.832 W x 0.781 H centred (0.499, 0.514) on the blue card; RIGHT? 18.717-19.133:
  // 0.864 W x 0.642 H at (0.503, 0.481) over the footage. A bold grotesk stretched into the box (non-uniform),
  // strobe-in, zoom-in 3 %/s about the word centre.
  reg('giantCard', (s, c) => {
    c.out = 0
    const text = M.clean(s.text || '').toUpperCase()
    const kind = s.bg === undefined ? 'k2blue' : s.bg
    if (kind && kind !== 'none') cardBg(c, kind, c.root)
    const F = { family: FAM.grotesk, weight: s.weight ?? 700, size: 400, ls: s.ls ?? -0.01 }
    const box = s.box || (c.portrait ? [0.86, 0.42] : [0.832, 0.781])
    const cx = (s.x ?? 0.499) * c.W, cy = (s.y ?? 0.514) * c.H
    const holder = c.el('div', null, null, c.root, `position:absolute;inset:0;transform-origin:${M.f(cx, 1)}px ${M.f(cy, 1)}px`)
    const m = inkPx(text, F)
    const o = svgText(holder, text, F, s.color || (kind && kind !== 'none' ? INK[kind] : '#ffffff'))
    const sx = (box[0] * c.W) / (m.x1 - m.x0), sy = (box[1] * c.H) / (m.y1 - m.y0)
    o.place(cx - sx * (m.x0 + m.x1) / 2, cy - sy * (m.y0 + m.y1) / 2, sx, sy)
    holder.style.opacity = M.f(s.alpha ?? 1, 3)
    // K2: the photo tile of the previous card stays on top of ANYWAYS (0.195 W x 0.313 H at 0.4997, 0.482)
    if (s.tile) {
      const tl = s.tile === true ? {} : s.tile
      const w = (tl.w ?? 0.1958) * c.W, h = (tl.h ?? 0.3130) * c.H
      c.el('div', null, tl.icon ? iconHtml(tl.icon, Math.min(w, h)) : null, c.root,
        `position:absolute;left:${M.f((tl.x ?? 0.4997) * c.W - w / 2, 1)}px;top:${M.f((tl.y ?? 0.4819) * c.H - h / 2, 1)}px;width:${M.f(w, 1)}px;height:${M.f(h, 1)}px;background:${tl.color || '#0b0b0d'};display:flex;align-items:center;justify-content:center`)
    }
    const rate = s.zoom ?? 0.03
    return (t, lt) => {
      o.show(!hidden(s.strobe ?? 'strobe', lt))
      M.tf(holder, `scale(${M.f(1 + rate * lt, 5)})`)
    }
  })

  // ---------------------------------------------------------------- splitHuge (K3)
  // One word per card, stretched into the card box (white run 0.797 W x 0.667 H, blue run 0.8625 W x 0.742 H,
  // centre y 0.517). Consecutive cards of one colour form a run that zooms about the frame centre:
  // white runs from x(1 + 0.21) down to 1 (zoom out), blue runs from 0.895 up to 1, eased over the run.
  // Stressed words flicker in (K3 pattern). Hard cut between cards, no fades.
  reg('splitHuge', (s, c) => {
    c.out = 0
    const ws = words(s.words, s.start).sort((a, b) => a.t - b.t)
    const pal = s.palette || 'k3'
    if (s.layout === 'halves') {
      // not in the references (K3 always uses one full card per word): two words side by side, white left half,
      // blue right half, each stretched into its half and zooming like a run of its colour
      const F = { family: FAM.grotesk, weight: s.weight ?? 700, size: 400, ls: s.ls ?? -0.02 }
      const halves = ws.slice(0, 2).map((w, i) => {
        const col = w.bg || (i ? 'blue' : 'white')
        const kind = `${pal}${col === 'blue' ? 'blue' : 'white'}`
        const half = c.el('div', null, null, c.root, `position:absolute;inset:0;clip-path:inset(0 ${i ? 0 : 50}% 0 ${i ? 50 : 0}%)`)
        cardBg(c, kind, half)
        const m = inkPx(w.text.toUpperCase(), F)
        const o = svgText(half, w.text.toUpperCase(), F, w.color || INK[kind])
        const box = w.box || [0.42, 0.6]
        return { ...w, col, half, m, o, cx: (i ? 0.75 : 0.25) * c.W, sx: (box[0] * c.W) / (m.x1 - m.x0), sy: (box[1] * c.H) / (m.y1 - m.y0), A: w.zoom ?? (col === 'blue' ? -0.105 : 0.21) }
      })
      const cy = (s.y ?? 0.517) * c.H
      return (t) => {
        halves.forEach((h) => {
          h.half.style.visibility = t >= h.t ? '' : 'hidden'
          h.o.show(t >= h.t && !hidden(h.strobe || 'none', t - h.t))
          const Z = 1 + h.A * (1 - RUNZ((t - h.t) / Math.max(0.2, s.end - h.t)))
          h.o.place(h.cx - h.sx * Z * (h.m.x0 + h.m.x1) / 2, cy - h.sy * Z * (h.m.y0 + h.m.y1) / 2, h.sx * Z, h.sy * Z)
        })
      }
    }
    const kindOf = (w) => `${pal}${w.bg === 'blue' ? 'blue' : 'white'}`
    const plates = {}
    for (const w of ws) if (!plates[kindOf(w)]) plates[kindOf(w)] = cardBg(c, kindOf(w), c.root)
    const layer = c.el('div', null, null, c.root, 'position:absolute;inset:0')
    const F = { family: FAM.grotesk, weight: s.weight ?? 700, size: 400, ls: s.ls ?? -0.02 }
    const BOX = { white: s.boxWhite || (c.portrait ? [0.86, 0.4] : [0.797, 0.667]), blue: s.boxBlue || (c.portrait ? [0.9, 0.44] : [0.8625, 0.742]) }
    // runs of one colour
    const runs = []
    ws.forEach((w, i) => {
      const col = w.bg === 'blue' ? 'blue' : 'white'
      const last = runs[runs.length - 1]
      if (!last || last.col !== col) runs.push({ col, t0: w.t, words: [i], zoom: w.zoom, T: w.zoomT, y: w.y })
      else last.words.push(i)
      w.run = runs.length - 1
      w.cy = (w.y ?? runs[w.run].y ?? s.y ?? 0.517) * c.H
    })
    runs.forEach((r, k) => {
      r.t1 = k + 1 < runs.length ? runs[k + 1].t0 : s.end + 1 / 30
      r.A = r.zoom ?? (r.col === 'blue' ? -0.105 : 0.21)
      r.T = r.T ?? r.t1 - r.t0
    })
    const items = ws.map((w) => {
      const m = inkPx(w.text.toUpperCase(), F)
      const kind = kindOf(w)
      const o = svgText(layer, w.text.toUpperCase(), F, w.color || s.color || INK[kind])
      const box = w.box || BOX[w.bg === 'blue' ? 'blue' : 'white']
      return { ...w, kind, m, o, sx: (box[0] * c.W) / (m.x1 - m.x0), sy: (box[1] * c.H) / (m.y1 - m.y0) }
    })
    const X = c.W / 2, Y = c.H / 2
    return (t) => {
      let k = -1
      for (let i = 0; i < items.length; i++) if (t >= items[i].t) k = i
      const cur = items[Math.max(0, k)]
      for (const [kind, el] of Object.entries(plates)) el.style.visibility = cur && kind === cur.kind ? '' : 'hidden'
      items.forEach((w, i) => {
        const on = i === k && !hidden(w.strobe || 'none', t - w.t)
        w.o.show(on)
        if (i !== k) return
        const r = runs[w.run]
        const Z = 1 + r.A * (1 - RUNZ((t - r.t0) / r.T))
        const sx = w.sx * Z, sy = w.sy * Z
        const icx = X + Z * ((w.x ?? s.x ?? 0.5) * c.W - X), icy = Y + Z * (w.cy - Y)
        w.o.place(icx - sx * (w.m.x0 + w.m.x1) / 2, icy - sy * (w.m.y0 + w.m.y1) / 2, sx, sy)
      })
    }
  })

  // ---------------------------------------------------------------- strikeList (K3)
  // One item per card (blue / white / blue), heavy grotesk lowercase fitted to 0.4195 W (max 0.21 H font size),
  // x-height centre at 0.528 H, red marker bar #f72a26 through the x-height, present from the first frame.
  // Entrance from below (+0.236 H) / right (+0.189 W) / above (-0.18 H), K-ease until the item end + 0.15 s;
  // the last 210 ms push the item out in the direction the next one comes from (510 px/s, 300 px/s).
  const BAR = (len, th) => {
    // marker stroke rising 0.8 deg to the right, tapering to 55 %, frayed parallel streaks at both edges
    const h = th * 1.6
    const y = (u, s) => M.f(h / 2 - u * len * 0.014 + s, 2)
    const top = (u) => -th / 2 * (1 - 0.45 * u * u)
    const bot = (u) => th / 2 * (1 - 0.45 * u * u)
    const pts = []
    for (let i = 0; i <= 12; i++) { const u = i / 12; pts.push(`${M.f(u * len, 1)},${y(u, top(u))}`) }
    for (let i = 12; i >= 0; i--) { const u = i / 12; pts.push(`${M.f(u * len, 1)},${y(u, bot(u))}`) }
    const streak = (u0, u1, off, w, o) => `<path d="M${M.f(u0 * len, 1)} ${y(u0, off)}L${M.f(u1 * len, 1)} ${y(u1, off)}" stroke="#f72a26" stroke-width="${M.f(w, 2)}" stroke-linecap="round" opacity="${o}"/>`
    return `<svg width="${M.f(len, 1)}" height="${M.f(h, 1)}" viewBox="0 0 ${M.f(len, 1)} ${M.f(h, 1)}" style="overflow:visible;display:block" aria-hidden="true">` +
      `<polygon points="${pts.join(' ')}" fill="#f72a26"/>` +
      streak(0.04, 0.93, -th * 0.56, th * 0.09, 0.75) + streak(0.0, 0.62, th * 0.55, th * 0.1, 0.8) + streak(0.1, 0.99, th * 0.42, th * 0.06, 0.7) +
      streak(0.02, 0.4, -th * 0.4, th * 0.08, 0.6) + `</svg>`
  }
  reg('strikeList', (s, c) => {
    c.out = 0
    const FROM = ['below', 'right', 'above', 'left']
    const items = words(s.items, s.start).sort((a, b) => a.t - b.t)
    items.forEach((w, i) => {
      w.bg = w.bg || (i % 2 ? 'white' : 'blue')
      w.from = w.from || FROM[i % 3]
      w.kind = `${s.palette || 'k3'}${w.bg === 'white' ? 'white' : 'blue'}`
    })
    const plates = {}
    for (const w of items) if (!plates[w.kind]) plates[w.kind] = cardBg(c, w.kind, c.root)
    const fitW = (s.fit ?? (c.portrait ? 0.78 : 0.4195)) * c.W, maxF = (s.maxSize ?? (c.portrait ? 0.11 : 0.21)) * c.H
    const th = (s.bar ?? 0.028) * c.H
    const it = items.map((w, i) => {
      const f0 = { family: FAM.grotesk, weight: s.weight ?? 800, size: 200, ls: s.ls ?? -0.035 }
      const m0 = inkPx(w.text, f0)
      // font size: fit the ink width (max 0.21 H), or the item's own ink box (w.h height, w.w width, as measured)
      let size = Math.min(maxF, (fitW / (m0.x1 - m0.x0)) * 200)
      if (w.h) size = ((w.h * c.H) / (m0.y1 - m0.y0)) * 200
      const f = { ...f0, size }
      const m = inkPx(w.text, f)
      const sq = w.w ? (w.w * c.W) / (m.x1 - m.x0) : w.sq ?? 1
      const g = c.el('div', null, null, c.root, 'position:absolute;left:0;top:0;width:0;height:0')
      const o = svgText(g, w.text, f, w.color || s.color || INK[w.kind])
      // rest pose: ink centre x 0.5 W, x-height centre (0.273 em above the baseline) at 0.528 H
      const ymid = (s.y ?? 0.528) * c.H + (w.dy ?? 0) * c.H
      const base = ymid + 0.273 * size
      const x = (s.x ?? 0.5) * c.W - sq * (m.x0 + m.x1) / 2
      o.place(x, base, sq, 1)
      const left = x + sq * m.x0, inkW = sq * (m.x1 - m.x0)
      const len = inkW + 0.0115 * c.W + 0.002 * c.W
      const bar = c.el('div', null, BAR(len, th), g, `position:absolute;left:${M.f(left - 0.0115 * c.W, 1)}px;top:${M.f(ymid - th * 0.8 + ((w.barDy ?? 0) + 0.001) * c.H, 1)}px`)
      const next = items[i + 1]
      // entrance settles (K ease) about 0.15 s after the item is cut away (fitted 0.10 / 0.22 / 0.13 s)
      const tEnd = (next ? next.t : s.end) + (w.settle ?? s.settle ?? 0.15)
      return { ...w, g, o, bar, next, tEnd }
    })
    const D = { below: [0, 0.236], above: [0, -0.18], right: [0.189, 0], left: [-0.189, 0] }
    const V = { right: [-0.266, 0], left: [0.266, 0], above: [0, 0.278], below: [0, -0.278] } // exit push by next.from
    return (t) => {
      let k = -1
      for (let i = 0; i < it.length; i++) if (t >= it[i].t) k = i
      const cur = it[Math.max(0, k)]
      for (const [kind, el] of Object.entries(plates)) el.style.visibility = cur && kind === cur.kind ? '' : 'hidden'
      it.forEach((w, i) => {
        const on = i === k
        w.g.style.visibility = on ? '' : 'hidden'
        if (!on) return
        const e = 1 - ke(t, w.t, w.tEnd)
        let dx = D[w.from][0] * c.W * e, dy = D[w.from][1] * c.H * e
        if (w.next) {
          const p = Math.max(0, t - (w.next.t - 0.21))
          const v = V[w.next.from] || [0, 0]
          dx += v[0] * c.W * p
          dy += v[1] * c.H * p
        }
        M.tf(w.g, `translate(${M.f(dx, 2)}px,${M.f(dy, 2)}px)`)
      })
    }
  })

  // ---------------------------------------------------------------- scrambleWord (K2)
  // BILLION 34.233-35.833: white card, label WITH at once; at s.t the huge word scrambles (new random A-Z
  // every frame, one letter locks every 83 ms in random order, the last at 550 ms) and drifts down from
  // -0.083 H; labels rise from +0.091 H into one row under the word; all settle (exponential K2 ease) on
  // the card cut. Whole card (plate included) zooms out 2.64 %/s about the frame centre and slides
  // 0.054 W left in the last 0.265 s.
  reg('scrambleWord', (s, c) => {
    c.out = 0
    const text = M.clean(s.text || 'BILLION').toUpperCase()
    const kind = s.bg === 'blue' ? (s.palette === 'k3' ? 'k3blue' : 'k2blue') : s.palette === 'k3' ? 'k3white' : 'k2white'
    const cam = c.el('div', null, null, c.root, `position:absolute;inset:0;transform-origin:50% 50%`)
    cardBg(c, kind, cam)
    const color = s.color || INK[kind]
    const F = { family: FAM.grotesk, weight: s.weight ?? 700, size: 300, ls: s.ls ?? -0.03 }
    const mF = inkPx(text, F)
    const sq = s.squeeze ?? 1
    const k = Math.min(((s.size ?? 0.2325) * c.H) / (mF.y1 - mF.y0), (0.9 * c.W) / (sq * (mF.x1 - mF.x0)))
    const cx = (s.x ?? 0.4885) * c.W, top = (s.y ?? 0.3125) * c.H
    const big = svgText(cam, text, F, color)
    const t0 = Number.isFinite(+s.t) ? +s.t : s.start
    const n = text.length
    const rnd = M.rng(M.hash(`${s.text}|${s.seed ?? 1}`))
    let order = Array.isArray(s.order) && s.order.length === n ? s.order.slice() : null
    if (!order) {
      order = [...Array(n).keys()]
      for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]] }
    }
    const lockAll = s.lock ?? 0.55, step = s.step ?? 1 / 12, tick = s.tick ?? 1 / 60
    const lockAt = Array(n)
    order.forEach((ix, r) => { lockAt[ix] = r === n - 1 ? lockAll : Math.min((r + 1) * step, lockAll) })
    const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
    const scrambled = (lt) => {
      const f = Math.floor(lt / tick + 1e-6)
      let out = ''
      for (let i = 0; i < n; i++) {
        if (text[i] === ' ' || lt >= lockAt[i]) { out += text[i]; continue }
        // digits scramble through digits, punctuation stays (a number never shows letters: "8A.00S" read as a bug)
        if (/[.,]/.test(text[i])) { out += text[i]; continue }
        out += /\d/.test(text[i]) ? String(M.hash(`${s.text}|${i}|${f}`) % 10) : AZ[M.hash(`${s.text}|${i}|${f}`) % 26]
      }
      return out
    }
    // label row: one line justified across the final word's ink width (or each label at its own x)
    const bigW = (mF.x1 - mF.x0) * k * sq
    const LF = { family: FAM.grotesk, weight: s.labelWeight ?? 700, size: (s.labelSize ?? 0.0705) * c.H, ls: -0.01 }
    const lsq = s.labelSqueeze ?? 0.92 // the reference caps are narrower than Inter's (WITH 168 px vs 190 px)
    const labs = words(s.labels, s.start).map((l) => ({ ...l, text: l.text.toUpperCase() }))
    labs.forEach((l) => { l.m = inkPx(l.text, LF); l.o = svgText(cam, l.text, LF, color) })
    labs.forEach((l) => { l.sq = l.sq ?? lsq })
    const sumW = labs.reduce((a, l) => a + (l.m.x1 - l.m.x0) * l.sq, 0)
    // planner labels can be wider than the word: keep a real gap and squeeze the row into 0.9 W
    const minGap = 0.035 * c.W
    const fitK = Math.min(1, (0.9 * c.W - minGap * Math.max(0, labs.length - 1)) / Math.max(1, sumW))
    if (fitK < 1) labs.forEach((l) => { l.sq *= fitK })
    const sumF = sumW * fitK
    const rowW = Math.max(bigW, sumF + minGap * Math.max(0, labs.length - 1))
    const gapL = labs.length > 1 ? Math.max(minGap, (rowW - sumF) / (labs.length - 1)) : 0
    let lx = cx - rowW / 2
    labs.forEach((l) => {
      const x0 = l.x != null ? l.x * c.W : lx
      l.px = x0 - l.m.x0 * l.sq
      lx = x0 + (l.m.x1 - l.m.x0) * l.sq + gapL
    })
    const base = (s.labelY ?? 0.5975) * c.H
    const tEnd = s.end + (s.settle ?? 0)
    // exit: the whole card slides 0.054 W left in the last 0.265 s (cubic-bezier fitted, rms 0.24 px)
    const SL = M.bez(0.74, 0, 0.48, 0.75)
    return (t, lt) => {
      const z = 1 - (s.zoom ?? 0.0264) * lt
      const sl = (s.slide ?? -0.0542) * c.W * SL(M.p(t, s.end - 0.229, 0.265))
      M.tf(cam, `translate(${M.f(sl, 2)}px,0px) scale(${M.f(z, 5)})`)
      const on = t >= t0
      big.show(on)
      if (on) {
        const str = scrambled(t - t0)
        big.set(str)
        const m = str === text ? mF : ink(str, F)
        const dy = (s.drop ?? -0.0827) * c.H * (1 - ex(t, t0, tEnd))
        big.place(cx - k * sq * (m.x0 + m.x1) / 2, top - k * mF.y0 + dy, k * sq, k)
      }
      labs.forEach((l) => {
        const vis = t >= l.t
        l.o.show(vis)
        if (!vis) return
        const dy = (s.rise ?? 0.0925) * c.H * (1 - ex(t, l.t, tEnd))
        l.o.place(l.px, base + dy, l.sq, 1)
      })
    }
  })

  // ---------------------------------------------------------------- iconTile (K2)
  // "$" tile 14.167-15.917: light grey tile (#e8e8e8, 0.268 W x 0.498 H, centre 0.7617 W / 0.498 H) with a
  // drawn black icon; the phrase builds word by word from x 0.0872 W (baseline 0.525 H, bold 0.0625 H),
  // each word rising from +0.0855 H with the exponential K2 settle that ends on the card cut; the whole
  // card zooms out 2.66 %/s about the frame centre.
  reg('iconTile', (s, c) => {
    c.out = 0
    const kind = s.bg === 'white' ? (s.palette === 'k3' ? 'k3white' : 'k2white') : s.palette === 'k3' ? 'k3blue' : 'k2blue'
    const cam = c.el('div', null, null, c.root, 'position:absolute;inset:0;transform-origin:50% 50%')
    cardBg(c, kind, cam)
    const left = s.side === 'left'
    const P = c.portrait // portrait: tile centred in the upper half, phrase under it
    const tw = (s.tileW ?? (P ? 0.52 : 0.2682)) * c.W, th = (s.tileH ?? (P ? 0.304 : 0.4981)) * c.H
    const tcx = (s.tileX ?? (P ? 0.5 : left ? 0.2383 : 0.7617)) * c.W, tcy = (s.tileY ?? (P ? 0.36 : 0.4981)) * c.H
    c.el('div', null, iconHtml(s.icon, Math.min(tw, th)), cam,
      `position:absolute;left:${M.f(tcx - tw / 2, 1)}px;top:${M.f(tcy - th / 2, 1)}px;width:${M.f(tw, 1)}px;height:${M.f(th, 1)}px;background:${s.tileColor || '#e8e8e8'};display:flex;align-items:center;justify-content:center;overflow:hidden`)
    const F = { family: FAM.grotesk, weight: s.weight ?? 700, size: (s.size ?? (P ? 0.034 : 0.0625)) * c.H, ls: s.ls ?? -0.035 }
    const space = ink('a a', F).adv - ink('aa', F).adv
    let x = (s.x ?? (P ? 0.1 : left ? 0.555 : 0.0872)) * c.W
    const base = (s.y ?? (P ? 0.6 : 0.525)) * c.H
    const ws = words(s.words, s.start).map((w) => {
      const m = inkPx(w.text, F)
      const o = svgText(cam, w.text, F, s.color || INK[kind])
      const it = { ...w, m, o, x: x - m.x0 }
      x += m.x1 - m.x0 + space * (s.gap ?? 1.3)
      return it
    })
    const tEnd = s.end + (s.settle ?? 0)
    return (t, lt) => {
      M.tf(cam, `scale(${M.f(1 - (s.zoom ?? 0.0266) * lt, 5)})`)
      ws.forEach((w) => {
        const on = t >= w.t
        w.o.show(on)
        if (on) w.o.place(w.x, base + (s.rise ?? 0.0855) * c.H * (1 - ex(t, w.t, tEnd)))
      })
    }
  })

  // ---------------------------------------------------------------- framedSerif (K3)
  // "Absolute" 2.433-3.400 over the Dubai shot: frame #babcb7 8 px (final rect 0.0898-0.9266 W x 0.1028-0.9162 H)
  // grows from 0.935 to 1 about (0.508 W, 0.5095 H); the didone italic word (ink 0.1296 H, centre x 0.3065 W,
  // final top 0.4305 H) rises 0.105 H in the same group and flickers in one frame after a single washed-out
  // flash frame; small bold label above it on its own time. Both settle with the exponential K ease.
  reg('framedSerif', (s, c) => {
    c.out = 0
    const flashD = s.flash === false ? 0 : typeof s.flash === 'number' ? s.flash : 1 / 30
    const grp = c.el('div', null, null, c.root, `position:absolute;inset:0;transform-origin:${M.f((s.zx ?? 0.5082) * c.W, 1)}px ${M.f((s.zy ?? 0.5095) * c.H, 1)}px`)
    const R = s.rect || [0.0898, 0.1028, 0.9266, 0.9162]
    const lw = (s.line ?? 0.0074) * c.H
    c.el('div', null, null, grp,
      `position:absolute;left:${M.f(R[0] * c.W - lw / 2, 1)}px;top:${M.f(R[1] * c.H - lw / 2, 1)}px;width:${M.f((R[2] - R[0]) * c.W + lw, 1)}px;height:${M.f((R[3] - R[1]) * c.H + lw, 1)}px;box-sizing:border-box;border:${M.f(lw, 2)}px solid ${s.lineColor || '#babcb7'}`)
    const F = { family: s.font || FAM.serif, weight: 400, size: 200, ls: 0, italic: true }
    const text = M.clean(s.text || '')
    const m = inkPx(text, F)
    const k = Math.min(((s.size ?? 0.1296) * c.H) / (m.y1 - m.y0), (0.8 * c.W) / (m.x1 - m.x0))
    const word = svgText(grp, text, { ...F }, s.color || '#ffffff')
    const wx = (s.x ?? (c.portrait ? 0.5 : 0.3065)) * c.W - k * (m.x0 + m.x1) / 2
    const wtop = (s.y ?? 0.4305) * c.H
    let lab = null
    if (s.label) {
      const L = typeof s.label === 'string' ? { text: s.label } : s.label
      const LF = { family: FAM.grotesk, weight: 700, size: (L.size ?? 0.0405) * c.H, ls: -0.03 }
      const lm = inkPx(M.clean(L.text), LF)
      lab = { t: Number.isFinite(+L.t) ? +L.t : s.start, o: svgText(grp, M.clean(L.text), LF, '#ffffff') }
      lab.o.place((L.x ?? 0.2526) * c.W - lm.x0, (L.y ?? 0.4602) * c.H - lm.y0)
    }
    const flash = flashD > 0 ? c.el('div', null, null, c.root, `position:absolute;inset:0;background:#ffffff`) : null
    // fitted on the reference (exponential K settle, from the first word frame): frame zoom 0.935 -> 1
    // ending 70 ms before the shot end (rms 1.0 px), word rise 0.105 H ending 50 ms after it (rms 0.4 px).
    // s.wordAt: first frame of the word's flicker (default one flash frame after the start; the word is
    // already there, washed out, under the flash)
    const t0 = Number.isFinite(+s.wordAt) ? +s.wordAt : s.start + (s.flash === false ? 0 : 1 / 30)
    const zEnd = s.end + (s.settle ?? -0.072), wEnd = s.end + (s.settleWord ?? 0.049)
    const z0 = s.z0 ?? 0.9349
    return (t, lt) => {
      const Z = z0 + (1 - z0) * ex(t, t0, zEnd)
      M.tf(grp, `scale(${M.f(Z, 5)})`)
      const rise = (s.rise ?? 0.1053) * c.H * (1 - ex(t, t0, wEnd))
      word.place(wx, wtop - k * m.y0 + rise, k)
      word.show(t < t0 || !hidden(s.strobe ?? 'flicker', t - t0))
      if (lab) {
        lab.o.show(t >= lab.t)
        M.tf(lab.o.svg, `translateY(${M.f(rise, 2)}px)`)
      }
      if (flash) M.op(flash, lt < flashD ? (s.flashAlpha ?? 0.88) : 0)
    }
  })

  // ---------------------------------------------------------------- flashBurst
  // Full-frame flashes as a transition: n flashes of `on` s, `off` s apart (default 2 x 33 ms in 133 ms,
  // the K1/K2 strobe rhythm; K3 2.433 s is one washed-out frame = n 1, on 1/30, alpha 0.88).
  // With s.text it strobes a word instead (K1 "SUCCESSFUL" 5.083: caps 0.118 H centred, strobe-in, then
  // steady, rising 0.087 H with the K-ease to s.end + 0.08 and zooming in 2.5 %/s).
  reg('flashBurst', (s, c) => {
    c.out = 0
    if (s.text) {
      const F = { family: FAM.grotesk, weight: s.weight ?? 800, size: 300, ls: s.ls ?? -0.035 }
      const txt = M.clean(s.text).toUpperCase()
      const m = inkPx(txt, F)
      const k = Math.min(((s.size ?? 0.118) * c.H) / (m.y1 - m.y0), (0.9 * c.W) / (m.x1 - m.x0))
      const cx = (s.x ?? 0.4997) * c.W, top = (s.y ?? 0.4500) * c.H
      const holder = c.el('div', null, null, c.root, `position:absolute;inset:0`)
      const o = svgText(holder, txt, F, s.color || '#ffffff')
      const tEnd = s.end + (s.settle ?? 0.08)
      return (t, lt) => {
        o.show(!hidden(s.strobe ?? 'strobe', lt))
        const z = 1 + (s.zoom ?? 0.025) * lt
        const dy = (s.rise ?? 0.087) * c.H * (1 - ke(t, s.start, tEnd))
        const h = k * (m.y1 - m.y0)
        // zoom about the word centre
        o.place(cx - k * z * (m.x0 + m.x1) / 2, top + h / 2 + dy - k * z * ((m.y0 + m.y1) / 2), k * z)
      }
    }
    const fl = c.el('div', null, null, c.root, `position:absolute;inset:0;background:${s.color || '#ffffff'}`)
    const n = Math.max(1, s.n ?? 2), on = s.on ?? 1 / 30, gap = s.off ?? 1 / 30
    return (t, lt) => {
      const per = on + gap
      const i = Math.floor(lt / per)
      M.op(fl, i < n && lt - i * per < on ? (s.alpha ?? 1) : 0)
    }
  })
})()
