/* Hook graphics (user 2026-11-13: "viel viel mehr und noch geilere Motion Graphics"; families F3, F6, F7,
   F10, F11, F12, F17, F18, F23 in docs/video-style/motion-refs-2026-11-13.md). Every scene shares one skin:
     surface  bare | dark | glass | paper
     face     inter | anton | montI | unbounded   (the big figure)
     accent   hex from the muted palette
     enter    pop | rise | drop | slide | flip | zoom
     y        centre of the graphic (share of the height)
   and adds its own axes (listed per scene). Pure in t. */
;(function () {
  const { reg } = window.SC
  const FACE = {
    inter: "font-family:'NInter',sans-serif;font-weight:800;letter-spacing:-.03em;",
    anton: "font-family:'NAnton',sans-serif;font-weight:400;letter-spacing:.01em;",
    montI: "font-family:'NMontI',sans-serif;font-style:italic;font-weight:800;",
    unbounded: "font-family:'NUnbounded',sans-serif;font-weight:700;letter-spacing:-.02em;",
    serif: "font-family:'NImbue',serif;font-weight:700;letter-spacing:-.01em;",
    mono: "font-family:'NMono',monospace;font-weight:700;letter-spacing:-.02em;",
    round: "font-family:'NFredoka',sans-serif;font-weight:700;letter-spacing:-.01em;",
  }
  // UI / CAPS follow the video's design pack (set in skin() before a scene builds its elements)
  let UI = "font-family:'NInter',sans-serif;"
  let CAPS = UI + 'font-weight:700;letter-spacing:.06em;text-transform:uppercase;'
  /* Design packs (user 2026-11-14: "die Motion Graphics sind halt alle immer noch gleich"): one per video, so the
     cards, pills, toasts and lists of one video share a material and the next video has another one.
       soft      dark rounded glass card (the house look)
       block     cream slab, hard black border and offset shadow, square corners
       editorial cream paper with a hairline, small radius, wide-tracked caps
       tech      near-black with an accent outline and glow, mono type
       capsule   white, very round, rounded type */
  const PACKS = {
    soft: null,
    block: { ui: "font-family:'NInter',sans-serif;", caps: 'font-weight:900;letter-spacing:.03em;text-transform:uppercase;', light: true, r: () => 0,
      plate: (W, pad) => `background:#f3f1ea;border:${Math.max(3, Math.round(W * 0.005))}px solid #111;border-radius:0;padding:${pad};box-shadow:${Math.round(W * 0.012)}px ${Math.round(W * 0.012)}px 0 #111;` },
    editorial: { ui: "font-family:'NOnest',sans-serif;", caps: 'font-weight:600;letter-spacing:.16em;text-transform:uppercase;', light: true, r: (W) => Math.round(W * 0.01),
      plate: (W, pad) => `background:rgba(250,247,240,.97);border:1.5px solid rgba(20,20,20,.16);border-radius:${Math.round(W * 0.01)}px;padding:${pad};box-shadow:0 1px 2px rgba(0,0,0,.12),0 18px 40px -16px rgba(0,0,0,.35);` },
    tech: { ui: "font-family:'NMono',monospace;", caps: 'font-weight:700;letter-spacing:.08em;text-transform:uppercase;', light: false, r: (W) => Math.round(W * 0.012),
      plate: (W, pad, acc) => `background:rgba(6,8,10,.84);border:2px solid ${acc};border-radius:${Math.round(W * 0.012)}px;padding:${pad};box-shadow:0 0 0 1px rgba(0,0,0,.45),0 0 ${Math.round(W * 0.035)}px ${acc}66;` },
    capsule: { ui: "font-family:'NFredoka',sans-serif;", caps: 'font-weight:700;letter-spacing:.02em;', light: true, r: (W) => Math.round(W * 0.07),
      plate: (W, pad) => `background:rgba(255,255,255,.96);border-radius:${Math.round(W * 0.07)}px;padding:${pad};box-shadow:0 2px 4px rgba(0,0,0,.18),0 14px 30px -10px rgba(0,0,0,.4);` },
  }
  const fmt = (v, dec = 0) => Number(v).toLocaleString('de-DE', { minimumFractionDigits: dec, maximumFractionDigits: dec })
  const backOut = (a) => 1 + 2.2 * (a - 1) ** 3 + 1.2 * (a - 1) ** 2
  const eo = (a) => 1 - (1 - a) ** 3
  const SHADOW = '0 2px 4px rgba(0,0,0,.25),0 12px 32px -8px rgba(0,0,0,.45)'
  const SCRIM = (W) => `position:absolute;left:0;top:0;width:${Math.round(W * 1.15)}px;height:${Math.round(W * 0.62)}px;transform:translate(-50%,-50%);background:radial-gradient(ellipse at center, rgba(0,0,0,.6) 0%, rgba(0,0,0,.42) 30%, rgba(0,0,0,.16) 56%, rgba(0,0,0,0) 76%);pointer-events:none`
  const HEART = (size, fill, stroke) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.1C.9 8.6 3 5 6.6 5c2.1 0 3.6 1.2 5.4 3.1C13.8 6.2 15.3 5 17.4 5 21 5 23.1 8.6 21.6 11.9 19.5 16.4 12 21 12 21Z" fill="${fill}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round"/></svg>`

  /** The shared frame: a wrap at (W/2, y·H) and a plate in the chosen surface. */
  function skin(s, c, css = '') {
    const W = c.W
    const H = c.H
    const surface = s.surface || 'dark'
    const P = PACKS[s.pack] || null
    UI = P ? P.ui : "font-family:'NInter',sans-serif;"
    CAPS = UI + (P ? P.caps : 'font-weight:700;letter-spacing:.06em;text-transform:uppercase;')
    // a pack replaces the plate's material; bare text stays bare
    const packed = P && surface !== 'bare'
    const light = packed ? P.light : surface === 'paper'
    const ink = light ? '#141414' : '#ffffff'
    const mute = light ? 'rgba(20,20,20,.58)' : 'rgba(255,255,255,.66)'
    const r = packed ? P.r(W) : Math.round(W * 0.04)
    const pad = `${Math.round(W * 0.038)}px ${Math.round(W * 0.048)}px`
    const surf = {
      bare: 'background:none;text-shadow:0 2px 6px rgba(0,0,0,.55),0 10px 30px rgba(0,0,0,.4);',
      dark: `background:rgba(16,16,20,.92);border-radius:${r}px;padding:${pad};box-shadow:${SHADOW};`,
      glass: `background:rgba(14,14,18,.74);border:1px solid rgba(255,255,255,.22);border-radius:${r}px;padding:${pad};box-shadow:${SHADOW};`,
      paper: `background:rgba(246,244,239,.97);border-radius:${r}px;padding:${pad};box-shadow:${SHADOW};`,
    }[surface]
    const surfCss = packed ? P.plate(W, pad, s.accent || '#9CC9F5') : surf
    const wrap = c.el('div', null, null, c.root, `position:absolute;left:${Math.round(W / 2)}px;top:${Math.round(H * Number(s.y ?? 0.34))}px;transform-origin:0 0`)
    const plate = c.el('div', null, null, wrap, `position:absolute;left:0;top:0;transform:translate(-50%,-50%);display:flex;flex-direction:column;gap:${Math.round(W * 0.014)}px;white-space:nowrap;color:${ink};${surfCss}${css}`)
    return { W, H, wrap, plate, light, ink, mute, acc: s.accent || '#9CC9F5', face: FACE[s.face] || FACE.inter, surface, r }
  }
  /** Entrance (0.35 s) and exit (last 0.2 s) of the whole graphic. */
  function pose(k, s, u) {
    // full screen: the virtual camera (cam.js) instead of the small entrance
    if (s.full && window.CAM) return window.CAM.pose(k.wrap, s, u, k.W, k.H)
    const { W, H, wrap } = k
    const a = M.clamp(u / 0.35)
    const e = eo(a)
    const b = M.clamp((u - (s.end - s.start - 0.2)) / 0.2)
    let tx = 0
    let ty = 0
    let sc = 1
    let rx = 0
    const en = s.enter || 'pop'
    if (en === 'pop') sc = 0.55 + 0.45 * backOut(a)
    else if (en === 'rise') ty = (1 - e) * H * 0.05
    else if (en === 'drop') ty = -(1 - e) * H * 0.05
    else if (en === 'slide') tx = (1 - e) * W * 0.18
    else if (en === 'flip') rx = (1 - e) * 85
    else if (en === 'zoom') sc = 1.35 - 0.35 * e
    sc *= Number(s.zoom ?? 1) // full-screen moments show the card large
    ty += b * b * H * 0.02
    wrap.style.opacity = M.f(Math.min(1, a / 0.3) * (1 - b), 3)
    wrap.style.transform = `translate(${M.f(tx, 1)}px,${M.f(ty, 1)}px) scale(${M.f(sc, 4)})${rx ? ` perspective(${W * 1.5}px) rotateX(${M.f(rx, 2)}deg)` : ''}`
  }
  const caps = (k, txt, px, parent, extra = '') => c0('div', null, M.esc(txt), parent, `${CAPS}font-size:${px}px;color:${k.mute};${extra}`)
  let c0 = null // set per scene to c.el

  /* liveKpi (F3, K12): a running figure. shape plain | pill | spark; curve fast (0.7 s, then a live drift) | slow
     (ease-in-out 2.5 s). Values: v, unit ("€ / Tag"), label. */
  reg('liveKpi', (s, c) => {
    c.out = 0
    c0 = c.el
    const shape = s.shape || 'plain'
    const k = skin(s, c, shape === 'pill' ? `border-radius:999px;flex-direction:row;align-items:center;gap:${Math.round(c.W * 0.03)}px;padding:${Math.round(c.W * 0.026)}px ${Math.round(c.W * 0.05)}px;` : '')
    const { W, acc } = k
    const head = c.el('div', null, null, k.plate, `display:flex;align-items:center;gap:${Math.round(W * 0.016)}px`)
    const dot = c.el('div', null, null, head, `width:${Math.round(W * 0.018)}px;height:${Math.round(W * 0.018)}px;border-radius:50%;background:${acc}`)
    if (shape !== 'pill') caps(k, s.label || 'Live', Math.round(W * 0.024), head)
    const row = c.el('div', null, null, k.plate, `display:flex;align-items:baseline;gap:${Math.round(W * 0.016)}px`)
    const num = c.el('div', null, '0', row, `${k.face}font-size:${Math.round(W * (shape === 'pill' ? 0.075 : 0.11))}px;line-height:1;font-variant-numeric:tabular-nums`)
    c.el('div', null, M.esc(s.unit || '€ / Tag'), row, `${UI}font-weight:700;font-size:${Math.round(W * 0.034)}px;color:${k.mute}`)
    let line = null
    let area = null
    const SW = Math.round(W * 0.56)
    const SH = Math.round(W * 0.11)
    if (shape === 'spark') {
      const r = M.rng(M.hash(String(s.v) + (s.unit || '')))
      const pts = Array.from({ length: 18 }, (_, i) => [(i / 17) * SW, SH - (0.15 + 0.7 * (i / 17) ** 1.6 + (r() - 0.5) * 0.18) * SH])
      const d = 'M' + pts.map(([x, y]) => `${x.toFixed(1)} ${Math.max(2, Math.min(SH - 2, y)).toFixed(1)}`).join(' L')
      const svg = c.el('div', null, `<svg width="${SW}" height="${SH}" viewBox="0 0 ${SW} ${SH}" aria-hidden="true"><path d="${d} L${SW} ${SH} L0 ${SH}Z" fill="${acc}" opacity=".18"/><path d="${d}" fill="none" stroke="${acc}" stroke-width="${Math.round(W * 0.006)}" stroke-linecap="round" stroke-linejoin="round" pathLength="1" stroke-dasharray="1 1"/></svg>`, k.plate, 'line-height:0')
      ;[area, line] = svg.querySelectorAll('path')
    }
    const v = Number(s.v ?? 1250)
    const step = Math.max(1, Math.round(v / 2500))
    return (t, u) => {
      pose(k, s, u)
      let val
      if ((s.curve || 'fast') === 'fast') {
        const q = M.clamp((u - 0.15) / 0.7)
        val = v * eo(q) + (q >= 1 ? Math.floor((u - 0.85) / 0.12) * step : 0)
      } else val = v * M.ioc(M.clamp((u - 0.15) / 2.5))
      num.textContent = fmt(Math.round(val))
      dot.style.opacity = u % 0.8 < 0.5 ? '1' : '.35'
      if (line) {
        const p = eo(M.clamp((u - 0.15) / 0.9))
        line.style.strokeDashoffset = M.f(1 - p, 4)
        area.style.opacity = M.f(0.18 * p, 3)
      }
    }
  })

  /* ringGauge (F7, K18/K32): a percentage. ring thin | thick | ticks; fill ioc | spring. Values: pct, label. */
  reg('ringGauge', (s, c) => {
    c.out = 0
    c0 = c.el
    const k = skin(s, c, 'align-items:center;')
    const { W, acc } = k
    const D = Math.round(W * 0.36)
    const ring = s.ring || 'thick'
    const sw = ring === 'thin' ? W * 0.012 : W * 0.032
    const R = D / 2 - sw
    const C = 2 * Math.PI * R
    const track = k.light ? 'rgba(20,20,20,.1)' : 'rgba(255,255,255,.14)'
    let svg
    if (ring === 'ticks') {
      const n = 48
      svg = Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2 - Math.PI / 2
        const r1 = D / 2 - W * 0.008
        const r2 = r1 - W * 0.038
        return `<line x1="${(D / 2 + r1 * Math.cos(a)).toFixed(1)}" y1="${(D / 2 + r1 * Math.sin(a)).toFixed(1)}" x2="${(D / 2 + r2 * Math.cos(a)).toFixed(1)}" y2="${(D / 2 + r2 * Math.sin(a)).toFixed(1)}" stroke="${track}" stroke-width="${(W * 0.008).toFixed(1)}" stroke-linecap="round"/>`
      }).join('')
    } else svg = `<circle cx="${D / 2}" cy="${D / 2}" r="${R}" fill="none" stroke="${track}" stroke-width="${sw}"/><circle cx="${D / 2}" cy="${D / 2}" r="${R}" fill="none" stroke="${acc}" stroke-width="${sw}" stroke-linecap="round" stroke-dasharray="${C.toFixed(1)} ${C.toFixed(1)}" stroke-dashoffset="${C.toFixed(1)}" transform="rotate(-90 ${D / 2} ${D / 2})"/>`
    const box = c.el('div', null, `<svg width="${D}" height="${D}" viewBox="0 0 ${D} ${D}" aria-hidden="true">${svg}</svg>`, k.plate, `position:relative;width:${D}px;height:${D}px;line-height:0`)
    const centre = c.el('div', null, null, box, `position:absolute;inset:0;display:flex;align-items:center;justify-content:center;${k.face}font-size:${Math.round(D * (s.face === 'anton' ? 0.27 : s.face === 'unbounded' ? 0.19 : 0.23))}px;line-height:1;font-variant-numeric:tabular-nums`)
    const ticks = ring === 'ticks' ? [...box.querySelectorAll('line')] : null
    const arc = ring === 'ticks' ? null : box.querySelectorAll('circle')[1]
    if (s.label) c.el('div', null, M.esc(s.label), k.plate, `${UI}font-weight:700;font-size:${Math.round(W * 0.034)}px;color:${k.mute};text-align:center`)
    const pct = M.clamp(Number(s.pct ?? 78) / 100)
    return (t, u) => {
      pose(k, s, u)
      const q = M.clamp((u - 0.2) / 1.1)
      const p = (s.fill === 'spring' ? Math.min(1.06, backOut(q)) : M.ioc(q)) * pct
      centre.textContent = Math.round(Math.min(p, pct) * 100) + '%'
      if (arc) arc.style.strokeDashoffset = M.f(C * (1 - p), 2)
      if (ticks) ticks.forEach((l, i) => l.setAttribute('stroke', i / ticks.length < p ? acc : track))
      centre.style.color = q >= 1 && !k.light ? acc : k.ink
    }
  })

  /* lineSpike (F6, K17): a curve that explodes. curve exp | step | spike; fill line | area; tag pinned to the tip.
     Values: tag ("+312 %"), label. */
  reg('lineSpike', (s, c) => {
    c.out = 0
    c0 = c.el
    const k = skin(s, c)
    const { W, acc } = k
    if (s.label) caps(k, s.label, Math.round(W * 0.024), k.plate)
    const SW = Math.round(W * 0.62)
    const SH = Math.round(W * 0.34)
    const r = M.rng(M.hash(String(s.tag) + (s.curve || '')))
    const N = 26
    const curve = s.curve || 'spike'
    const f = (x) => (curve === 'exp' ? x ** 3.4 : curve === 'step' ? Math.floor(x * 6) / 6 + (x > 0.96 ? 0.18 : 0) : x < 0.72 ? 0.08 + 0.05 * Math.sin(x * 19) : 0.08 + ((x - 0.72) / 0.28) ** 1.4 * 0.92)
    const pts = Array.from({ length: N }, (_, i) => {
      const x = i / (N - 1)
      const y = Math.min(1, Math.max(0, f(x) + (curve === 'step' ? 0 : (r() - 0.5) * 0.04)))
      return [x * SW, SH - 6 - y * (SH - 12)]
    })
    const d = 'M' + pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L')
    const id = 'ls' + M.hash(d).toString(36)
    const svgBox = c.el('div', null, `<svg width="${SW}" height="${SH}" viewBox="0 0 ${SW} ${SH}" aria-hidden="true" style="overflow:visible"><defs><clipPath id="${id}"><rect x="-10" y="-40" width="0" height="${SH + 80}"/></clipPath></defs><line x1="0" y1="${SH}" x2="${SW}" y2="${SH}" stroke="${k.light ? 'rgba(20,20,20,.15)' : 'rgba(255,255,255,.18)'}" stroke-width="2"/><g clip-path="url(#${id})">${s.fill === 'area' ? `<path d="${d} L${SW} ${SH} L0 ${SH}Z" fill="${acc}" opacity=".22"/>` : ''}<path d="${d}" fill="none" stroke="${acc}" stroke-width="${Math.round(W * 0.008)}" stroke-linecap="round" stroke-linejoin="round"/></g><circle r="${Math.round(W * 0.012)}" fill="${acc}" cx="0" cy="0" opacity="0"/></svg>`, k.plate, `position:relative;line-height:0;width:${SW}px;height:${SH}px`)
    const clip = svgBox.querySelector('rect')
    const tip = svgBox.querySelector('circle')
    const tag = c.el('div', null, M.esc(s.tag || '+312 %'), svgBox, `position:absolute;left:${SW}px;top:${pts.at(-1)[1]}px;${UI}font-weight:800;font-size:${Math.round(W * 0.036)}px;background:${acc};color:#141414;padding:${Math.round(W * 0.008)}px ${Math.round(W * 0.02)}px;border-radius:999px;line-height:1.2;opacity:0;text-shadow:none`)
    return (t, u) => {
      pose(k, s, u)
      const p = M.ioc(M.clamp((u - 0.2) / 1.0))
      clip.setAttribute('width', M.f(p * (SW + 20), 1))
      const i = Math.min(N - 1, Math.floor(p * (N - 1)))
      const [x, y] = pts[i]
      tip.setAttribute('cx', M.f(x, 1))
      tip.setAttribute('cy', M.f(y, 1))
      tip.setAttribute('opacity', p > 0.02 ? '1' : '0')
      const a = M.clamp((u - 1.2) / 0.3)
      tag.style.opacity = a > 0 ? '1' : '0'
      tag.style.transform = `translate(-60%,-150%) rotate(-4deg) scale(${M.f(0.4 + 0.6 * backOut(a), 4)})`
    }
  })

  /* badges (F18): numbered points popping in one by one. shape square | circle | pill (with its words);
     layout row | column | arc. Values: items (short labels) or n. */
  reg('badges', (s, c) => {
    c.out = 0
    c0 = c.el
    const W = c.W
    const H = c.H
    const acc = s.accent || '#9CC9F5'
    const items = (s.items && s.items.length ? s.items : Array.from({ length: s.n || 3 }, () => '')).slice(0, 5)
    const shape = s.shape || 'circle'
    const layout = s.layout || 'row'
    const light = s.surface === 'paper'
    const wrap = c.el('div', null, null, c.root, `position:absolute;left:${Math.round(W / 2)}px;top:${Math.round(H * Number(s.y ?? 0.32))}px;transform-origin:0 0`)
    if (s.scrim) c.el('div', null, null, wrap, SCRIM(W)) // bright footage behind: a soft dark ellipse (R3)
    const S = Math.round(W * (shape === 'pill' ? 0.07 : 0.12))
    const n = items.length
    const pos = items.map((_, i) => {
      if (layout === 'column') return [0, (i - (n - 1) / 2) * S * 1.35]
      if (layout === 'arc') {
        const a = Math.PI * (1.15 + (0.7 * i) / Math.max(1, n - 1))
        return [Math.cos(a) * W * 0.33, Math.sin(a) * W * 0.2 + W * 0.12]
      }
      return [(i - (n - 1) / 2) * (shape === 'pill' ? 0 : S * 1.35), shape === 'pill' ? (i - (n - 1) / 2) * S * 1.35 : 0]
    })
    const els = items.map((txt, i) => {
      const chip = c.el('div', null, null, wrap, `position:absolute;left:0;top:0;display:flex;align-items:center;gap:${Math.round(W * 0.022)}px;white-space:nowrap;${shape === 'pill' ? `background:${light ? 'rgba(246,244,239,.97)' : 'rgba(16,16,20,.92)'};border-radius:999px;padding:${Math.round(W * 0.012)}px ${Math.round(W * 0.036)}px ${Math.round(W * 0.012)}px ${Math.round(W * 0.012)}px;box-shadow:${SHADOW}` : ''}`)
      c.el('div', null, String(i + 1), chip, `width:${S}px;height:${S}px;flex:none;display:flex;align-items:center;justify-content:center;background:${acc};color:#141414;border-radius:${shape === 'square' ? Math.round(S * 0.26) : S}px;${FACE[s.face] || FACE.inter}font-size:${Math.round(S * 0.56)}px;line-height:1;box-shadow:${shape === 'pill' ? 'none' : SHADOW}`)
      if (txt && (shape === 'pill' || layout === 'column')) c.el('div', null, M.esc(txt), chip, `${UI}font-weight:700;font-size:${Math.round(W * 0.036)}px;color:${shape === 'pill' && light ? '#141414' : '#ffffff'};${shape === 'pill' ? '' : 'text-shadow:0 2px 6px rgba(0,0,0,.6)'}`)
      return chip
    })
    const gap = Number(s.gap ?? 0.16)
    return (t, u) => {
      const b = M.clamp((u - (s.end - s.start - 0.2)) / 0.2)
      wrap.style.opacity = M.f(1 - b, 3)
      els.forEach((el, i) => {
        const a = M.clamp((u - 0.1 - i * gap) / 0.32)
        const [x, y] = pos[i]
        el.style.opacity = a > 0 ? '1' : '0'
        el.style.transform = `translate(${M.f(x, 1)}px,${M.f(y, 1)}px) translate(-50%,-50%) scale(${M.f(s.pop === 'spring' ? 0.3 + 0.7 * M.spring(u, 0.1 + i * gap, M.POP) : 0.3 + 0.7 * backOut(a), 4)})`
      })
    }
  })

  /* chatToast (F10): something arrives. kind chat (typing dots, then the message) | toast (done) | calendar
     (date tile + event). Values: title, text, time, day, month. */
  reg('chatToast', (s, c) => {
    c.out = 0
    c0 = c.el
    const kind = s.kind || 'chat'
    const k = skin({ ...s, surface: s.surface === 'bare' ? 'dark' : s.surface }, c, `flex-direction:row;align-items:${kind === 'chat' ? 'flex-start' : 'center'};gap:${Math.round(c.W * 0.03)}px;min-width:${Math.round(c.W * 0.66)}px;max-width:${Math.round(c.W * 0.8)}px`)
    const { W, acc } = k
    const S = Math.round(W * 0.09)
    let dots = null
    let msg = null
    if (kind === 'calendar') {
      const tile = c.el('div', null, null, k.plate, `flex:none;width:${Math.round(W * 0.13)}px;border-radius:${Math.round(W * 0.022)}px;overflow:hidden;background:${k.light ? '#fff' : '#26262c'};text-align:center`)
      c.el('div', null, M.esc(s.month || 'NOV'), tile, `${CAPS}font-size:${Math.round(W * 0.022)}px;background:${acc};color:#141414;padding:${Math.round(W * 0.006)}px 0`)
      c.el('div', null, M.esc(String(s.day || 14)), tile, `${FACE.inter}font-size:${Math.round(W * 0.07)}px;line-height:1.25`)
    } else {
      const av = c.el('div', null, kind === 'toast' ? M.icon('check', Math.round(S * 0.55), '#141414') : M.esc((s.title || 'K').slice(0, 1).toUpperCase()), k.plate, `flex:none;width:${S}px;height:${S}px;border-radius:${kind === 'toast' ? Math.round(S * 0.28) : S}px;background:${acc};color:#141414;display:flex;align-items:center;justify-content:center;${UI}font-weight:800;font-size:${Math.round(S * 0.45)}px`)
      void av
    }
    const col = c.el('div', null, null, k.plate, `display:flex;flex-direction:column;gap:${Math.round(W * 0.008)}px;flex:1;min-width:0`)
    const head = c.el('div', null, null, col, `display:flex;align-items:baseline;gap:${Math.round(W * 0.02)}px`)
    c.el('div', null, M.esc(s.title || (kind === 'toast' ? 'Erledigt' : kind === 'calendar' ? 'Termin' : 'Kunde')), head, `${UI}font-weight:800;font-size:${Math.round(W * 0.036)}px;flex:1`)
    c.el('div', null, M.esc(s.time || 'jetzt'), head, `${UI}font-weight:500;font-size:${Math.round(W * 0.026)}px;color:${k.mute}`)
    if (kind === 'chat') {
      const bubble = c.el('div', null, null, col, `align-self:flex-start;background:${k.light ? '#e9e9ee' : '#2a2a31'};border-radius:${Math.round(W * 0.03)}px ${Math.round(W * 0.03)}px ${Math.round(W * 0.03)}px ${Math.round(W * 0.008)}px;padding:${Math.round(W * 0.018)}px ${Math.round(W * 0.026)}px;white-space:normal;${UI}font-weight:500;font-size:${Math.round(W * 0.034)}px;line-height:1.3`)
      dots = c.el('div', null, '<i></i><i></i><i></i>', bubble, `display:flex;gap:${Math.round(W * 0.01)}px;padding:${Math.round(W * 0.01)}px 0`)
      dots.querySelectorAll('i').forEach((i) => (i.style.cssText = `display:block;width:${Math.round(W * 0.014)}px;height:${Math.round(W * 0.014)}px;border-radius:50%;background:${k.mute}`))
      msg = c.el('div', null, M.esc(s.text || 'Wie viel kostet das?'), bubble, 'display:none')
    } else c.el('div', null, M.esc(s.text || ''), col, `${UI}font-weight:500;font-size:${Math.round(W * 0.03)}px;color:${k.mute};white-space:normal`)
    const typing = Number(s.typing ?? 0.7)
    return (t, u) => {
      pose(k, s, u)
      if (dots) {
        const on = u < 0.3 + typing
        dots.style.display = on ? 'flex' : 'none'
        msg.style.display = on ? 'none' : 'block'
        ;[...dots.children].forEach((i, n) => (i.style.transform = `translateY(${M.f(-Math.max(0, Math.sin((u * 7 - n * 0.9) % (Math.PI * 2))) * W * 0.008, 1)}px)`))
      }
    }
  })

  /* postMetric (F11): a post whose counter takes off. metric likes | comments; tag (e.g. "viral") pops at the end.
     Values: handle, text, v. */
  reg('postMetric', (s, c) => {
    c.out = 0
    c0 = c.el
    const k = skin({ ...s, surface: s.surface === 'bare' ? 'dark' : s.surface }, c, `width:${Math.round(c.W * 0.7)}px;white-space:normal`)
    const { W, acc } = k
    const head = c.el('div', null, null, k.plate, `display:flex;align-items:center;gap:${Math.round(W * 0.02)}px`)
    c.el('div', null, null, head, `width:${Math.round(W * 0.07)}px;height:${Math.round(W * 0.07)}px;border-radius:50%;background:linear-gradient(135deg, ${acc}, ${k.light ? '#d8d4ca' : '#3a3a42'})`)
    c.el('div', null, M.esc(s.handle || '@nls'), head, `${UI}font-weight:800;font-size:${Math.round(W * 0.032)}px`)
    c.el('div', null, '· 2 Std.', head, `${UI}font-weight:500;font-size:${Math.round(W * 0.028)}px;color:${k.mute}`)
    c.el('div', null, M.esc(s.text || ''), k.plate, `${UI}font-weight:500;font-size:${Math.round(W * 0.034)}px;line-height:1.35`)
    const foot = c.el('div', null, null, k.plate, `display:flex;align-items:center;gap:${Math.round(W * 0.045)}px;margin-top:${Math.round(W * 0.01)}px`)
    const metric = s.metric || 'likes'
    const heartBox = c.el('div', null, null, foot, `display:flex;align-items:center;gap:${Math.round(W * 0.014)}px`)
    const heart = c.el('div', null, HEART(Math.round(W * 0.05), 'none', k.ink), heartBox, 'line-height:0')
    const likes = c.el('div', null, '0', heartBox, `${UI}font-weight:800;font-size:${Math.round(W * (metric === 'likes' ? 0.042 : 0.03))}px;font-variant-numeric:tabular-nums`)
    const comBox = c.el('div', null, M.icon('chat', Math.round(W * 0.046), k.ink), foot, `display:flex;align-items:center;gap:${Math.round(W * 0.014)}px;line-height:0`)
    const coms = c.el('div', null, '0', comBox, `${UI}font-weight:800;font-size:${Math.round(W * (metric === 'comments' ? 0.042 : 0.03))}px;line-height:1;font-variant-numeric:tabular-nums`)
    const tag = s.tag ? c.el('div', null, M.esc(s.tag), foot, `margin-left:auto;${UI}font-weight:800;font-size:${Math.round(W * 0.028)}px;background:${acc};color:#141414;padding:${Math.round(W * 0.008)}px ${Math.round(W * 0.022)}px;border-radius:999px;opacity:0`) : null
    const v = Number(s.v ?? 48200)
    const short = (x) => (x >= 10000 ? fmt(x / 1000, 1) + 'K' : fmt(Math.round(x)))
    return (t, u) => {
      pose(k, s, u)
      const p = M.clamp((u - 0.35) / 1.3)
      const big = v * (1 - (1 - p) ** 4)
      const small = Math.round(big * 0.031)
      likes.textContent = short(metric === 'likes' ? big : small * 9)
      coms.textContent = short(metric === 'comments' ? big : small)
      const filled = u > 0.5
      heart.innerHTML = HEART(Math.round(W * 0.05), filled ? acc : 'none', filled ? acc : k.ink)
      const hp = M.clamp((u - 0.5) / 0.3)
      heart.style.transform = `scale(${M.f(filled ? 1 + 0.35 * Math.sin(hp * Math.PI) : 1, 3)})`
      if (tag) {
        const a = M.clamp((u - 1.7) / 0.3)
        tag.style.opacity = a > 0 ? '1' : '0'
        tag.style.transform = `scale(${M.f(0.4 + 0.6 * backOut(a), 4)}) rotate(-4deg)`
      }
    }
  })

  /* promptBar (F12): a question typed into a bar. submit dots (thinking + timer) | result (a card drops).
     Values: text, result. */
  reg('promptBar', (s, c) => {
    c.out = 0
    c0 = c.el
    const k = skin({ ...s, surface: s.surface === 'bare' ? 'glass' : s.surface }, c, `border-radius:999px;flex-direction:row;align-items:center;gap:${Math.round(c.W * 0.022)}px;padding:${Math.round(c.W * 0.018)}px ${Math.round(c.W * 0.018)}px ${Math.round(c.W * 0.018)}px ${Math.round(c.W * 0.036)}px;width:${Math.round(c.W * 0.8)}px`)
    const { W, acc } = k
    c.el('div', null, M.icon('search', Math.round(W * 0.042), k.mute), k.plate, 'line-height:0;flex:none')
    const txt = c.el('div', null, null, k.plate, `${UI}font-weight:600;font-size:${Math.round(W * 0.036)}px;flex:1;overflow:hidden;text-overflow:clip`)
    const caret = c.el('span', null, null, null, `display:inline-block;width:${Math.max(2, Math.round(W * 0.003))}px;height:1.1em;background:${acc};vertical-align:-.15em;margin-left:2px`)
    const btn = c.el('div', null, M.icon('arrow', Math.round(W * 0.042), '#141414'), k.plate, `flex:none;width:${Math.round(W * 0.085)}px;height:${Math.round(W * 0.085)}px;border-radius:50%;background:${acc};display:flex;align-items:center;justify-content:center;line-height:0`)
    const below = c.el('div', null, null, k.wrap, `position:absolute;left:0;top:${Math.round(W * 0.09)}px;transform:translateX(-50%);display:flex;align-items:center;gap:${Math.round(W * 0.016)}px;white-space:nowrap;opacity:0;${UI}font-weight:600;font-size:${Math.round(W * 0.03)}px;color:#fff;text-shadow:0 2px 6px rgba(0,0,0,.6)`)
    const result = s.submit === 'result'
    let timer = null
    let dots = null
    if (result) {
      below.style.cssText += `background:${k.light ? 'rgba(246,244,239,.97)' : 'rgba(16,16,20,.92)'};color:${k.ink};text-shadow:none;border-radius:${Math.round(W * 0.03)}px;padding:${Math.round(W * 0.022)}px ${Math.round(W * 0.03)}px;box-shadow:${SHADOW}`
      c.el('div', null, M.icon('check', Math.round(W * 0.036), acc), below, 'line-height:0')
      c.el('div', null, M.esc(s.result || 'Fertig'), below)
    } else {
      dots = c.el('div', null, '<i></i><i></i><i></i>', below, `display:flex;gap:${Math.round(W * 0.01)}px`)
      dots.querySelectorAll('i').forEach((i) => (i.style.cssText = `display:block;width:${Math.round(W * 0.013)}px;height:${Math.round(W * 0.013)}px;border-radius:50%;background:${acc}`))
      c.el('div', null, 'denkt nach', below)
      timer = c.el('div', null, '0,0 s', below, `font-family:'NMono','IBM Plex Mono',monospace;color:rgba(255,255,255,.7);font-variant-numeric:tabular-nums`)
    }
    const text = String(s.text || 'Wie verdiene ich online Geld?')
    const cps = Number(s.cps ?? 26)
    const tDone = 0.3 + text.length / cps
    return (t, u) => {
      pose(k, s, u)
      const n = Math.max(0, Math.min(text.length, Math.floor((u - 0.3) * cps)))
      txt.textContent = text.slice(0, n)
      if (u < tDone + 0.1) {
        txt.append(caret)
        caret.style.opacity = u % 0.6 < 0.35 ? '1' : '0'
      }
      const press = M.clamp((u - tDone - 0.1) / 0.18)
      btn.style.transform = `scale(${M.f(1 - 0.14 * Math.sin(press * Math.PI), 3)})`
      const a = M.clamp((u - tDone - 0.3) / 0.3)
      below.style.opacity = M.f(a, 3)
      below.style.transform = `translateX(-50%) translateY(${M.f((1 - eo(a)) * -W * 0.03, 1)}px)`
      if (timer) timer.textContent = fmt(Math.max(0, u - tDone - 0.3), 1) + ' s'
      if (dots) [...dots.children].forEach((i, m) => (i.style.opacity = M.f(0.35 + 0.65 * Math.max(0, Math.sin(u * 8 - m * 0.9)), 3)))
    }
  })

  /* weekGrid (F23, K28): every day of a week fills with an amount, then the total counts. Values: values (7),
     label. */
  reg('weekGrid', (s, c) => {
    c.out = 0
    c0 = c.el
    const k = skin({ ...s, surface: s.surface === 'bare' ? 'dark' : s.surface }, c, 'align-items:stretch;')
    const { W, acc } = k
    const vals = (s.values && s.values.length === 7 ? s.values : [120, 340, 210, 480, 260, 590, 410]).map(Number)
    const max = Math.max(...vals)
    const days = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']
    const grid = c.el('div', null, null, k.plate, `display:flex;gap:${Math.round(W * 0.012)}px`)
    const TW = Math.round(W * 0.088)
    const TH = Math.round(W * 0.2)
    const cells = vals.map((v, i) => {
      const tile = c.el('div', null, null, grid, `position:relative;width:${TW}px;height:${TH}px;border-radius:${Math.round(W * 0.018)}px;background:${k.light ? 'rgba(20,20,20,.06)' : 'rgba(255,255,255,.07)'};overflow:hidden`)
      const fill = c.el('div', null, null, tile, `position:absolute;left:0;right:0;bottom:0;height:${Math.round((v / max) * TH * 0.72)}px;background:${acc};opacity:.9;transform-origin:50% 100%;transform:scaleY(0)`)
      c.el('div', null, days[i], tile, `position:absolute;left:0;right:0;top:${Math.round(W * 0.012)}px;text-align:center;${UI}font-weight:700;font-size:${Math.round(W * 0.022)}px;color:${k.mute}`)
      const amt = c.el('div', null, fmt(v), tile, `position:absolute;left:0;right:0;bottom:${Math.round(W * 0.01)}px;text-align:center;${UI}font-weight:800;font-size:${Math.round(W * 0.022)}px;color:#141414;opacity:0`)
      return { fill, amt }
    })
    const foot = c.el('div', null, null, k.plate, `display:flex;align-items:baseline;justify-content:space-between;margin-top:${Math.round(W * 0.01)}px`)
    c.el('div', null, M.esc(s.label || 'Diese Woche'), foot, `${CAPS}font-size:${Math.round(W * 0.024)}px;color:${k.mute}`)
    const total = c.el('div', null, '0 €', foot, `${k.face}font-size:${Math.round(W * 0.07)}px;line-height:1;font-variant-numeric:tabular-nums`)
    const sum = vals.reduce((a, b) => a + b, 0)
    const gap = 0.12
    const tEnd = 0.25 + 7 * gap + 0.2
    return (t, u) => {
      pose(k, s, u)
      cells.forEach(({ fill, amt }, i) => {
        const a = M.clamp((u - 0.25 - i * gap) / 0.3)
        fill.style.transform = `scaleY(${M.f(Math.min(1.04, backOut(a)), 4)})`
        amt.style.opacity = a >= 1 ? '1' : '0'
      })
      const q = M.clamp((u - 0.25) / (tEnd - 0.25 + 0.3))
      total.textContent = fmt(Math.round(sum * M.ioc(q))) + ' €'
      total.style.color = q >= 1 && !k.light ? acc : k.ink
    }
  })

  /* serifWord (F17): one emotional word in a big serif italic. frame none | rects (three rounded frames breathe
     out) | ring; entrance tracking (letter-spacing collapses). Values: word, kicker (small line above). */
  reg('serifWord', (s, c) => {
    c.out = 0
    c0 = c.el
    const W = c.W
    const H = c.H
    const acc = s.accent || '#9CC9F5'
    const word = String(s.word || 'Freiheit')
    const size = Math.round(Math.min(W * 0.17, (W * 0.8) / Math.max(4, word.length * 0.48)))
    const wrap = c.el('div', null, null, c.root, `position:absolute;left:${Math.round(W / 2)}px;top:${Math.round(H * Number(s.y ?? 0.34))}px`)
    if (s.scrim) c.el('div', null, null, wrap, SCRIM(W)) // bright footage behind: a soft dark ellipse (R3)
    const frame = s.frame || 'rects'
    const fw = Math.round(word.length * size * 0.5 + W * 0.1)
    const fh = Math.round(size * 1.5)
    const rings = frame === 'none' ? [] : [0, 1, 2].map((i) => c.el('div', null, null, wrap, `position:absolute;left:0;top:0;width:${frame === 'ring' ? fh * 1.6 : fw}px;height:${frame === 'ring' ? fh * 1.6 : fh}px;border:${Math.max(2, Math.round(W * 0.003))}px solid ${i === 0 ? acc : 'rgba(255,255,255,.7)'};border-radius:${frame === 'ring' ? '50%' : Math.round(W * 0.03) + 'px'};opacity:0`))
    const kick = s.kicker ? c.el('div', null, M.esc(s.kicker), wrap, `position:absolute;left:0;top:${-Math.round(size * 0.78)}px;transform:translateX(-50%);white-space:nowrap;${CAPS}font-size:${Math.round(W * 0.026)}px;color:rgba(255,255,255,.85);text-shadow:0 2px 6px rgba(0,0,0,.6)`) : null
    const txt = c.el('div', null, M.esc(word), wrap, `position:absolute;left:0;top:0;transform:translate(-50%,-55%);white-space:nowrap;font-family:'NSerif',serif;font-style:italic;font-weight:400;font-size:${size}px;line-height:1;color:#fff;text-shadow:0 2px 8px rgba(0,0,0,.55),0 12px 34px rgba(0,0,0,.4)`)
    const under = c.el('div', null, null, wrap, `position:absolute;left:${-Math.round(fw * 0.32)}px;top:${Math.round(size * 0.5)}px;width:${Math.round(fw * 0.64)}px;height:${Math.max(3, Math.round(W * 0.005))}px;background:${acc};transform-origin:0 50%;transform:scaleX(0)`)
    return (t, u) => {
      const b = M.clamp((u - (s.end - s.start - 0.2)) / 0.2)
      const a = M.clamp(u / 0.45)
      wrap.style.opacity = M.f(Math.min(1, a / 0.4) * (1 - b), 3)
      txt.style.letterSpacing = M.f((1 - eo(a)) * 0.35, 3) + 'em'
      if (kick) kick.style.opacity = M.f(M.clamp((u - 0.15) / 0.3), 3)
      under.style.transform = `scaleX(${M.f(M.ioc(M.clamp((u - 0.45) / 0.4)), 4)})`
      rings.forEach((r, i) => {
        const q = M.clamp((u - 0.25 - i * 0.1) / 0.6)
        const sc = 0.85 + 0.15 * eo(q) + i * 0.09 * eo(q)
        r.style.opacity = M.f(q > 0 ? (1 - i * 0.3) * Math.min(1, q * 3) : 0, 3)
        r.style.transform = `translate(-50%,-50%) scale(${M.f(sc, 4)})`
      })
    }
  })
  /* versusCard (F9/F20): "Zeit gegen Geld", "nicht X, sondern Y". The loser is struck, the winner lands in the
     accent with a check. layout stack | side. Values: a (loser), b (winner), kicker. */
  reg('versusCard', (s, c) => {
    c.out = 0
    c0 = c.el
    const side = (s.layout || 'stack') === 'side'
    const k = skin(s, c, `align-items:center;${side ? `flex-direction:row;gap:${Math.round(c.W * 0.035)}px;` : ''}`)
    const { W, acc } = k
    if (s.kicker && !side) caps(k, s.kicker, Math.round(W * 0.024), k.plate)
    const big = Math.round(W * (side ? 0.06 : 0.075))
    const A = c.el('div', null, null, k.plate, `position:relative;${UI}font-weight:700;font-size:${Math.round(big * 0.8)}px;color:${k.mute};line-height:1.1`)
    A.textContent = String(s.a || 'Zeit')
    const line = c.el('div', null, null, A, `position:absolute;left:-4%;right:-4%;top:52%;height:${Math.max(3, Math.round(W * 0.006))}px;background:#E06C5E;transform-origin:0 50%;transform:scaleX(0);border-radius:3px`)
    const vs = c.el('div', null, side ? 'vs' : '↓', k.plate, `${UI}font-weight:800;font-size:${Math.round(W * 0.03)}px;color:${k.mute};opacity:0`)
    const B = c.el('div', null, null, k.plate, `display:flex;align-items:center;gap:${Math.round(W * 0.018)}px;${k.face}font-size:${big}px;line-height:1.05;opacity:0`)
    c.el('span', null, M.esc(String(s.b || 'Ergebnis')), B)
    const chk = c.el('span', null, M.icon('check', Math.round(big * 0.55), '#141414'), B, `display:inline-flex;align-items:center;justify-content:center;width:${Math.round(big * 0.8)}px;height:${Math.round(big * 0.8)}px;border-radius:50%;background:${acc};transform:scale(0)`)
    return (t, u) => {
      pose(k, s, u)
      line.style.transform = `scaleX(${M.f(M.ioc(M.clamp((u - 0.45) / 0.3)), 4)})`
      vs.style.opacity = M.f(M.clamp((u - 0.6) / 0.2), 3)
      const a = M.clamp((u - 0.75) / 0.35)
      B.style.opacity = M.f(Math.min(1, a / 0.3), 3)
      B.style.transform = `translateY(${M.f((1 - eo(a)) * W * 0.03, 1)}px)`
      B.style.color = a >= 1 && !k.light ? acc : k.ink
      chk.style.transform = `scale(${M.f(backOut(M.clamp((u - 1.05) / 0.3)), 4)})`
    }
  })

  /* noList (F19/F20): "kein Startkapital, kein Produkt": items pop in with a cross and get struck. Values: items,
     title. */
  reg('noList', (s, c) => {
    c.out = 0
    c0 = c.el
    const k = skin(s, c, 'align-items:flex-start;')
    const { W } = k
    if (s.title) caps(k, s.title, Math.round(W * 0.024), k.plate)
    const rows = (s.items || ['Startkapital', 'Produkt']).slice(0, 4).map((txt) => {
      const row = c.el('div', null, null, k.plate, `display:flex;align-items:center;gap:${Math.round(W * 0.022)}px;opacity:0`)
      c.el('div', null, M.icon('x', Math.round(W * 0.034), '#ffffff'), row, `flex:none;width:${Math.round(W * 0.06)}px;height:${Math.round(W * 0.06)}px;border-radius:50%;background:#D9574A;display:flex;align-items:center;justify-content:center;line-height:0`)
      const tx = c.el('div', null, M.esc(txt), row, `position:relative;${k.face}font-size:${Math.round(W * 0.056)}px;line-height:1.1`)
      const ln = c.el('div', null, null, tx, `position:absolute;left:-2%;right:-2%;top:54%;height:${Math.max(3, Math.round(W * 0.005))}px;background:${k.light ? 'rgba(20,20,20,.55)' : 'rgba(255,255,255,.75)'};transform-origin:0 50%;transform:scaleX(0)`)
      return { row, ln }
    })
    return (t, u) => {
      pose(k, s, u)
      rows.forEach(({ row, ln }, i) => {
        const a = M.clamp((u - 0.2 - i * 0.28) / 0.3)
        row.style.opacity = M.f(Math.min(1, a / 0.3), 3)
        row.style.transform = `translateX(${M.f((1 - eo(a)) * -W * 0.04, 1)}px)`
        ln.style.transform = `scaleX(${M.f(M.ioc(M.clamp((u - 0.45 - i * 0.28) / 0.25)), 4)})`
      })
    }
  })

  /* followCard (F14): profile with a follow button that gets pressed. Values: handle, sub. */
  reg('followCard', (s, c) => {
    c.out = 0
    c0 = c.el
    const k = skin({ ...s, surface: s.surface === 'bare' ? 'dark' : s.surface }, c, `flex-direction:row;align-items:center;gap:${Math.round(c.W * 0.03)}px;min-width:${Math.round(c.W * 0.68)}px`)
    const { W, acc } = k
    const S = Math.round(W * 0.11)
    c.el('div', null, M.esc((s.handle || '@nls').replace('@', '').slice(0, 1).toUpperCase()), k.plate, `flex:none;width:${S}px;height:${S}px;border-radius:50%;background:linear-gradient(135deg, ${acc}, ${k.light ? '#d8d4ca' : '#3a3a42'});display:flex;align-items:center;justify-content:center;${UI}font-weight:800;font-size:${Math.round(S * 0.42)}px;color:#141414`)
    const col = c.el('div', null, null, k.plate, `display:flex;flex-direction:column;gap:${Math.round(W * 0.006)}px;flex:1`)
    c.el('div', null, M.esc(s.handle || '@nls.studio'), col, `${UI}font-weight:800;font-size:${Math.round(W * 0.038)}px`)
    c.el('div', null, M.esc(s.sub || 'Teil 2 kommt morgen'), col, `${UI}font-weight:500;font-size:${Math.round(W * 0.028)}px;color:${k.mute}`)
    const btn = c.el('div', null, 'Folgen', k.plate, `flex:none;${UI}font-weight:800;font-size:${Math.round(W * 0.032)}px;padding:${Math.round(W * 0.016)}px ${Math.round(W * 0.036)}px;border-radius:999px;background:${acc};color:#141414`)
    return (t, u) => {
      pose(k, s, u)
      const press = M.clamp((u - 0.9) / 0.18)
      btn.style.transform = `scale(${M.f(1 - 0.12 * Math.sin(press * Math.PI), 3)})`
      const done = u > 1.0
      btn.textContent = done ? 'Gefolgt ✓' : 'Folgen'
      btn.style.background = done ? (k.light ? 'rgba(20,20,20,.08)' : 'rgba(255,255,255,.12)') : acc
      btn.style.color = done ? k.ink : '#141414'
    }
  })

  /* keyPill: one key word in a pill with an icon chip that fits it (money, time, spark). Values: word, icon. */
  /* fullBack (Benya 2026-11-14: "Motion Graphics über den ganzen Bildschirm, nicht so einblendend wie bei
     Storytelling"): a full-frame background under one graphic, in the video's design pack, always dark so white
     titles and light cards both read. enter wipe | zoom | cut. */
  reg('fullBack', (s, c) => {
    c.out = 0
    const W = c.W
    const H = c.H
    const acc = s.accent || '#9CC9F5'
    const g = Math.round(W * 0.06)
    const BG = {
      soft: `background:radial-gradient(ellipse at 50% 42%, ${acc}38 0%, #0d0d10 62%), #0d0d10;`,
      block: `background:linear-gradient(-12deg, #121212 0 38%, ${acc} 38% 62%, #121212 62% 100%);`,
      editorial: `background:#1b1814;box-shadow:inset 0 0 0 ${Math.round(W * 0.03)}px #1b1814, inset 0 0 0 ${Math.round(W * 0.033)}px rgba(246,240,228,.5);`,
      tech: `background-color:#06080a;background-image:linear-gradient(${acc}22 1px, transparent 1px),linear-gradient(90deg, ${acc}22 1px, transparent 1px),repeating-linear-gradient(0deg, rgba(255,255,255,.03) 0 2px, transparent 2px 4px);background-size:${g}px ${g}px,${g}px ${g}px,100% 4px;`,
      capsule: `background:linear-gradient(160deg, ${acc}cc 0%, #14141a 70%), #14141a;`,
    }[s.pack] || `background:radial-gradient(ellipse at 50% 42%, ${acc}38 0%, #0d0d10 62%), #0d0d10;`
    // the background is a layer of its own: it pushes in slowly during the hold (rack focus behind the sharp card)
    const el = c.el('div', null, null, c.root, `position:absolute;left:0;top:0;width:${W}px;height:${H}px;overflow:hidden`)
    const bg = c.el('div', null, null, el, `position:absolute;left:-4%;top:-4%;width:108%;height:108%;${BG}`)
    const en = s.enter || 'iris'
    const dur = s.end - s.start
    const F = 1 / 30
    return (t, u) => {
      const a = M.clamp(u / (5 * F))
      const ein = a * a * a
      const eout = 1 - (1 - a) ** 3
      const b = M.clamp((u - (dur - 5 * F)) / (5 * F))
      const eb = b * b * b
      el.style.clipPath = 'none'
      el.style.transform = 'none'
      if (en === 'iris') el.style.clipPath = `circle(${M.f(ein * 150, 2)}% at 50% ${Math.round((s.irisY ?? 0.5) * 100)}%)`
      else if (en === 'wipe') el.style.clipPath = `inset(0 ${M.f((1 - eout) * 100, 2)}% 0 0)`
      else if (en === 'whip') el.style.transform = `translateX(${M.f((1 - eout) * W * 0.6, 1)}px)`
      else if (en === 'zoom') el.style.transform = `scale(${M.f(1.25 - 0.25 * eout, 4)})`
      // hold push, exit push-through with blur
      const hold = M.clamp(u / Math.max(0.5, dur))
      bg.style.transform = `scale(${M.f((1 + 0.08 * hold) * (1 + 0.4 * eb), 4)})`
      bg.style.filter = en === 'whip' && a < 1 ? `blur(${M.f((1 - eout) * 20, 1)}px)` : eb > 0.01 ? `blur(${M.f(10 * eb, 1)}px)` : 'none'
      el.style.opacity = M.f((en === 'cut' ? 1 : Math.min(1, a * 2.5)) * (1 - b * b), 3)
    }
  })

  /* statCard (Erik 2026-12-06, TikTok ZGd4yRpva 0:22): a full-screen light card. A small tracked kicker (ZEIT), the
     figure huge in black, its unit beside it in grey, a hairline under it drawing in. The card fades in over the
     footage while the figure counts up from 1, holds, fades out. Values: n, unit, kicker. */
  reg('statCard', (s, c) => {
    c.out = 0
    const W = c.W
    const H = c.H
    const dur = s.end - s.start
    const n = Math.max(1, Math.round(Number(s.n ?? 10)))
    const unit = String(s.unit ?? 'Stunden')
    const el = c.el('div', null, null, c.root, `position:absolute;left:0;top:0;width:${W}px;height:${H}px;overflow:hidden;background:radial-gradient(ellipse 80% 60% at 50% 45%, #fbfbfa 0%, #efefed 70%, #e4e4e1 100%)`)
    const cy = Math.round(H * Number(s.y ?? 0.46))
    const big0 = Math.round(Math.min(W * 0.26, (W * 0.62) / Math.max(1, String(n).length * 0.62)))
    // Inter is wider: figure and unit together stay inside 86 % of the width
    const big = s.face === 'inter' ? Math.round(Math.min(big0, (W * 0.86) / (String(n).length * 0.68 + unit.length * 0.23))) : big0
    const blk = c.el('div', null, null, el, `position:absolute;left:50%;top:${cy}px;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center`)
    const kick = c.el('div', null, M.esc(String(s.kicker ?? 'ZEIT').toUpperCase()), blk, `font-family:'NInter',sans-serif;font-weight:600;letter-spacing:.22em;font-size:${Math.round(W * 0.022)}px;color:rgba(20,20,20,.55);margin-bottom:${Math.round(W * 0.03)}px`)
    const row = c.el('div', null, null, blk, `display:flex;align-items:baseline;white-space:nowrap;gap:${Math.round(W * 0.012)}px`)
    // face 'inter' (Just Cut clean, Erik 2026-12-08 reference): the figure in heavy Inter, the unit bold grey
    const inter = s.face === 'inter'
    const fig = c.el('div', null, '1', row, inter ? `font-family:'NInter',sans-serif;font-weight:800;letter-spacing:-.04em;font-size:${Math.round(big * 1.05)}px;line-height:.9;color:#111;font-variant-numeric:tabular-nums` : `font-family:'NAnton',sans-serif;font-weight:400;letter-spacing:-.01em;font-size:${Math.round(big * 1.25)}px;line-height:.9;color:#111;font-variant-numeric:tabular-nums`)
    const un = c.el('div', null, M.esc(unit), row, inter ? `font-family:'NInter',sans-serif;font-weight:700;letter-spacing:-.02em;font-size:${Math.round(big * 0.36)}px;color:#8a8a8a` : `font-family:'NAnton',sans-serif;font-weight:400;letter-spacing:0;font-size:${Math.round(big * 0.42)}px;color:#8a8a8a`)
    const line = c.el('div', null, null, blk, `margin-top:${Math.round(W * 0.06)}px;width:${Math.round(W * 0.42)}px;height:${Math.max(2, Math.round(W * 0.0025))}px;background:#222;transform-origin:50% 50%;transform:scaleX(0)`)
    return (t, u) => {
      const a = M.clamp(u / 0.3)
      const b = M.clamp((u - (dur - 0.3)) / 0.3)
      el.style.opacity = M.f(a * (1 - b), 3)
      const q = M.clamp((u - 0.1) / 0.55)
      fig.textContent = String(Math.max(1, Math.round(1 + (n - 1) * M.ioc(q))))
      blk.style.transform = `translate(-50%,-50%) scale(${M.f(1.06 - 0.06 * eo(M.clamp(u / 0.6)), 4)})`
      blk.style.filter = u < 0.3 ? `blur(${M.f((1 - u / 0.3) * 8, 1)}px)` : 'none'
      kick.style.opacity = M.f(M.clamp((u - 0.2) / 0.3), 3)
      un.style.opacity = M.f(M.clamp((u - 0.25) / 0.3), 3)
      line.style.transform = `scaleX(${M.f(M.ioc(M.clamp((u - 0.55) / 0.45)), 4)})`
    }
  })

  /* blueType (Erik 2026-12-06, TikTok ZGd4yRpva 0:30): a full-screen blue gradient; the sentence types in word by
     word in a small white line as it is said, its last word lands big and bold under it ("ihr werdet nicht von heute
     auf morgen / reichen,"). Values: words [[text, t]] (t from the scene start), the last one is the big word. */
  reg('blueType', (s, c) => {
    c.out = 0
    const W = c.W
    const H = c.H
    const dur = s.end - s.start
    const ws = (s.words || []).map((w) => (Array.isArray(w) ? { text: String(w[0]), t: Number(w[1]) } : w)).filter((w) => w.text)
    const bigW = ws.length > 1 ? ws.pop() : null
    const el = c.el('div', null, null, c.root, `position:absolute;left:0;top:0;width:${W}px;height:${H}px;overflow:hidden;background:linear-gradient(200deg, ${s.from || '#1F4FCC'} 0%, ${s.mid || '#3F74D8'} 45%, ${s.to || '#8FC0EA'} 100%)`)
    const cy = Math.round(H * Number(s.y ?? 0.42))
    const small = Math.round(W * 0.05)
    // face 'inter' (Just Cut clean, Erik 2026-12-08 reference): a small semibold Inter line, the last word heavy Inter
    const inter = s.face === 'inter'
    const lineEl = c.el('div', null, null, el, `position:absolute;left:50%;top:${cy}px;transform:translate(-50%,-100%);width:${Math.round(W * 0.9)}px;display:flex;flex-wrap:wrap;justify-content:center;gap:0 .24em;${inter ? "font-family:'NInter',sans-serif;font-weight:600;letter-spacing:-.01em;" : "font-family:'NAnton',sans-serif;font-weight:400;letter-spacing:0;"}font-size:${inter ? Math.round(small * 0.82) : small}px;line-height:1.2;color:#fff;text-shadow:0 2px 10px rgba(0,40,120,.25)`)
    const spans = ws.map((w) => ({ w, el: c.el('span', null, M.esc(w.text), lineEl, 'opacity:0') }))
    const bigPx = bigW ? Math.round(Math.min(W * 0.15, (W * 0.84) / Math.max(3, bigW.text.length * (inter ? 0.64 : 0.42)))) : 0
    const bigEl = bigW ? c.el('div', null, M.esc(bigW.text), el, `position:absolute;left:50%;top:${cy + Math.round(W * 0.02)}px;transform:translate(-50%,0);white-space:nowrap;${inter ? "font-family:'NInter',sans-serif;font-weight:800;letter-spacing:-.03em;" : "font-family:'NAnton',sans-serif;font-weight:400;letter-spacing:0;"}font-size:${Math.round(bigPx * (inter ? 1 : 1.2))}px;line-height:1;color:#fff;opacity:0;text-shadow:0 4px 18px rgba(0,40,120,.3)`) : null
    return (t, u) => {
      const a = M.clamp(u / 0.3)
      const b = M.clamp((u - (dur - 0.3)) / 0.3)
      el.style.opacity = M.f(a * (1 - b), 3)
      for (const sp of spans) {
        const q = M.clamp((u - Math.max(0.12, sp.w.t)) / 0.12)
        sp.el.style.opacity = M.f(q, 3)
      }
      if (bigEl) {
        const q = M.clamp((u - Math.max(0.3, bigW.t)) / 0.22)
        bigEl.style.opacity = M.f(Math.min(1, q * 2), 3)
        bigEl.style.transform = `translate(-50%,${M.f((1 - eo(q)) * W * 0.03, 1)}px) scale(${M.f(1.18 - 0.18 * eo(q), 4)})`
        bigEl.style.filter = q < 1 ? `blur(${M.f((1 - q) * 6, 1)}px)` : 'none'
      }
    }
  })

  /* bigWord (Erik 2026-12-08, TikTok ZGd4yRpva 0:28 "GUTE"): one said word huge and white on a full colour screen,
     arriving out of a short blur a touch too big and settling, a slow push while it holds. Values: word, from/mid/to. */
  reg('bigWord', (s, c) => {
    c.out = 0
    const W = c.W
    const H = c.H
    const dur = s.end - s.start
    const word = String(s.word || '').toUpperCase()
    const el = c.el('div', null, null, c.root, `position:absolute;left:0;top:0;width:${W}px;height:${H}px;overflow:hidden;background:linear-gradient(200deg, ${s.from || '#1F4FCC'} 0%, ${s.mid || '#3F74D8'} 45%, ${s.to || '#8FC0EA'} 100%)`)
    const px = Math.round(Math.min(H * 0.3, (W * 0.92) / Math.max(2, word.length * 0.52)))
    const tx = c.el('div', null, M.esc(word), el, `position:absolute;left:50%;top:${Math.round(H * Number(s.y ?? 0.47))}px;transform:translate(-50%,-50%);white-space:nowrap;font-family:'NAnton',sans-serif;font-weight:400;font-size:${px}px;line-height:1;color:#fff;letter-spacing:0;text-shadow:0 6px 30px rgba(0,20,70,.25)`)
    return (t, u) => {
      const a = M.clamp(u / 0.12)
      const b = M.clamp((u - (dur - 0.25)) / 0.25)
      el.style.opacity = M.f(a * (1 - b), 3)
      const q = eo(M.clamp(u / 0.45))
      tx.style.transform = `translate(-50%,-50%) scale(${M.f(1.14 - 0.14 * q + 0.03 * M.clamp(u / dur), 4)})`
      tx.style.filter = u < 0.16 ? `blur(${M.f((1 - u / 0.16) * 10, 1)}px)` : 'none'
    }
  })

  /* ctaPhone (Erik 2026-12-08, TikTok ZGd4yRpva 0:34 "Kommentiere ZUSAMMENARBEIT"): a dark warm stage with thin corner
     marks, a light phone card with the comments; the word types into the field, is sent, lands on top as "du · jetzt",
     then the card moves aside (right in landscape, down in portrait) and "Kommentiere „WORT“" stands beside it in
     white and gold. Values: word, title (the said verb), accent. */
  reg('ctaPhone', (s, c) => {
    c.out = 0
    const W = c.W
    const H = c.H
    const dur = s.end - s.start
    const port = H > W
    const word = String(s.word || 'SKILL').toUpperCase()
    const gold = s.accent || '#E8B04A'
    const UIF = "font-family:'NInter',sans-serif;"
    const el = c.el('div', null, null, c.root, `position:absolute;left:0;top:0;width:${W}px;height:${H}px;overflow:hidden;background:radial-gradient(ellipse 80% 60% at 50% 48%, #2b2219 0%, #16110c 60%, #0b0806 100%)`)
    const m = Math.round(Math.min(W, H) * 0.05)
    const L = Math.round(Math.min(W, H) * 0.045)
    for (const [x, y, top, left] of [[m, m, 1, 1], [W - m - L, m, 1, 0], [m, H - m - L, 0, 1], [W - m - L, H - m - L, 0, 0]]) {
      c.el('div', null, null, el, `position:absolute;left:${x}px;top:${y}px;width:${L}px;height:${L}px;border:0 solid rgba(255,255,255,.3);border-${top ? 'top' : 'bottom'}-width:2px;border-${left ? 'left' : 'right'}-width:2px`)
    }
    const pw = Math.round(port ? W * 0.62 : W * 0.28)
    const ph = Math.round(pw * 1.3)
    const fs = (k) => Math.round(pw * k)
    const phone = c.el('div', null, null, el, `position:absolute;left:${Math.round(W / 2)}px;top:${Math.round(H / 2)}px;width:${pw}px;height:${ph}px;margin:${-ph / 2}px 0 0 ${-pw / 2}px;border-radius:${fs(0.08)}px;background:linear-gradient(170deg,#fbf9f4,#ece8de);box-shadow:0 2px 4px rgba(0,0,0,.4),0 40px 90px -20px rgba(0,0,0,.75);display:flex;flex-direction:column;padding:${fs(0.07)}px;box-sizing:border-box;gap:${fs(0.05)}px`)
    c.el('div', null, 'Kommentare', phone, `${UIF}font-weight:700;font-size:${fs(0.05)}px;color:#2a2622;text-align:center`)
    const row = (mine) => {
      const r = c.el('div', null, null, phone, `display:flex;align-items:center;gap:${fs(0.04)}px`)
      c.el('div', null, null, r, `flex:none;width:${fs(0.09)}px;height:${fs(0.09)}px;border-radius:50%;background:${mine ? gold : '#d9d4ca'}`)
      const col = c.el('div', null, null, r, `display:flex;flex-direction:column;gap:${fs(0.015)}px;flex:1;min-width:0`)
      if (mine) {
        c.el('div', null, 'du · jetzt', col, `${UIF}font-weight:600;font-size:${fs(0.032)}px;color:#8a8478`)
        c.el('div', null, M.esc(word), col, `${UIF}font-weight:800;font-size:${fs(Math.min(0.075, 0.62 / Math.max(6, word.length)))}px;color:#141414;white-space:nowrap`)
      } else {
        c.el('div', null, null, col, `width:45%;height:${fs(0.022)}px;border-radius:9px;background:#d9d4ca`)
        c.el('div', null, null, col, `width:80%;height:${fs(0.022)}px;border-radius:9px;background:#e4dfd6`)
      }
      return r
    }
    const mineRow = row(true)
    const rows = [0, 1, 2, 3].map(() => row(false))
    c.el('div', null, null, phone, 'flex:1')
    const field = c.el('div', null, null, phone, `display:flex;align-items:center;justify-content:space-between;height:${fs(0.15)}px;border-radius:${fs(0.075)}px;background:#fff;box-shadow:inset 0 0 0 2px #e4dfd6;padding:0 ${fs(0.025)}px 0 ${fs(0.06)}px`)
    const typed = c.el('div', null, '', field, `${UIF}font-weight:800;font-size:${fs(Math.min(0.07, 0.6 / Math.max(6, word.length)))}px;color:#141414;white-space:nowrap;overflow:hidden`)
    const hint = c.el('div', null, 'Kommentar hinzufügen …', field, `${UIF}font-weight:500;font-size:${fs(0.042)}px;color:#a39d92;position:absolute`)
    const send = c.el('div', null, null, field, `flex:none;width:${fs(0.1)}px;height:${fs(0.1)}px;border-radius:50%;background:${gold}`)
    const head = c.el('div', null, null, el, `position:absolute;${port ? `left:50%;top:${Math.round(H * 0.17)}px;transform:translateX(-50%);align-items:center;text-align:center` : `left:${Math.round(W * 0.1)}px;top:${Math.round(H * 0.42)}px;align-items:flex-start`};display:flex;flex-direction:column;gap:${Math.round(W * 0.006)}px;opacity:0;white-space:nowrap`)
    const hp = Math.round(port ? W * 0.075 : W * 0.04)
    c.el('div', null, M.esc(s.title || 'Kommentiere'), head, `font-family:'NMont','NInter',sans-serif;font-weight:800;font-size:${hp}px;color:#fff;line-height:1.05`)
    c.el('div', null, `„${M.esc(word)}“`, head, `font-family:'NMont','NInter',sans-serif;font-weight:800;font-size:${Math.round(hp * Math.min(0.92, 9 / Math.max(9, word.length)))}px;color:${gold};line-height:1.05`)
    const T0 = 0.35
    const TT = Math.min(1.1, 0.07 * word.length + 0.25)
    const T1 = T0 + TT
    return (t, u) => {
      const a = M.clamp(u / 0.25)
      const b = M.clamp((u - (dur - 0.3)) / 0.3)
      el.style.opacity = M.f(a * (1 - b), 3)
      const n = Math.round(M.clamp((u - T0) / TT) * word.length)
      const sent = u >= T1 + 0.12
      typed.textContent = sent ? '' : word.slice(0, n)
      hint.style.opacity = n > 0 && !sent ? '0' : '1'
      send.style.transform = `scale(${M.f(sent && u < T1 + 0.3 ? 0.85 : 1, 3)})`
      const p = eo(M.clamp((u - T1 - 0.12) / 0.3))
      mineRow.style.opacity = M.f(p, 3)
      mineRow.style.transform = `translateY(${M.f((1 - p) * -pw * 0.05, 1)}px)`
      for (const r of rows) r.style.opacity = '1'
      const q = eo(M.clamp((u - T1 - 0.45) / 0.55))
      const sc = 1 - 0.18 * q
      phone.style.transform = port ? `translateY(${M.f(q * H * 0.1, 1)}px) scale(${M.f(sc, 4)}) rotate(${M.f(-2 * q, 3)}deg)` : `translateX(${M.f(q * W * 0.2, 1)}px) scale(${M.f(sc, 4)}) rotate(${M.f(-3 * q, 3)}deg)`
      head.style.opacity = M.f(q, 3)
      head.style.filter = q < 1 ? `blur(${M.f((1 - q) * 6, 1)}px)` : 'none'
    }
  })

  reg('keyPill', (s, c) => {
    c.out = 0
    c0 = c.el
    // the pill takes the pack's corners (block: square, tech / editorial: small, else round)
    const pr = { block: 'border-radius:0;', tech: `border-radius:${Math.round(c.W * 0.012)}px;`, editorial: `border-radius:${Math.round(c.W * 0.01)}px;` }[s.pack] || 'border-radius:999px;'
    const k = skin({ ...s, surface: s.surface === 'bare' ? 'dark' : s.surface }, c, `${pr}flex-direction:row;align-items:center;gap:${Math.round(c.W * 0.024)}px;padding:${Math.round(c.W * 0.016)}px ${Math.round(c.W * 0.045)}px ${Math.round(c.W * 0.016)}px ${Math.round(c.W * 0.016)}px`)
    const { W, acc } = k
    const S = Math.round(W * 0.085)
    const chip = c.el('div', null, M.icon(s.icon || 'spark', Math.round(S * 0.55), '#141414'), k.plate, `flex:none;width:${S}px;height:${S}px;border-radius:${s.pack === 'block' ? 0 : s.pack === 'tech' || s.pack === 'editorial' ? Math.round(S * 0.18) : S}px;background:${acc};display:flex;align-items:center;justify-content:center;line-height:0`)
    const word = String(s.word || 'Freiheit')
    const tx = c.el('div', null, '', k.plate, `${k.face}font-size:${Math.round(W * 0.06)}px;line-height:1.1`)
    return (t, u) => {
      pose(k, s, u)
      chip.style.transform = `rotate(${M.f((1 - eo(M.clamp(u / 0.5))) * -90, 2)}deg)`
      const n = Math.min(word.length, Math.ceil(M.clamp((u - 0.15) / 0.4) * word.length))
      tx.textContent = word.slice(0, n)
    }
  })
  const RED = '#D9574A'
  // caps width per character in em, measured per face (wide caps like DROPSHIPPING were cut off at 0.6)
const CAPW = { inter: 0.78, anton: 0.52, montI: 0.8, unbounded: 0.92 }
  const fitSize = (W, txt, max = 0.16, k = 0.78) => Math.round(Math.min(W * max, (W * 0.84) / Math.max(3, String(txt).length * k)))

  /* titleSlam: Erik's big titles in seven entrances (user 2026-11-13: "sieht fast immer gleich aus").
     style slam | mask | split | box | outline | stretch | blur. Values: text, sub, hot (text in the accent), face. */
  reg('titleSlam', (s, c) => {
    c.out = 0
    c0 = c.el
    const W = c.W
    const H = c.H
    const acc = s.accent || '#9CC9F5'
    const style = s.style || 'slam'
    const text = String(s.text || '')
    const size = fitSize(W, text, s.max ?? (s.face === 'anton' ? 0.19 : 0.15), CAPW[s.face] ?? 0.78)
    const face = FACE[s.face] || FACE.inter
    const wrap = c.el('div', null, null, c.root, `position:absolute;left:${Math.round(W / 2)}px;top:${Math.round(H * Number(s.y ?? 0.46))}px`)
    if (s.scrim) c.el('div', null, null, wrap, SCRIM(W)) // bright footage behind: a soft dark ellipse (R3)
    const box = c.el('div', null, null, wrap, `position:absolute;left:0;top:0;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;gap:${Math.round(W * 0.012)}px;white-space:nowrap`)
    const line = c.el('div', null, null, box, `position:relative;overflow:${style === 'mask' ? 'hidden' : 'visible'};padding:${style === 'box' ? `${Math.round(size * 0.08)}px ${Math.round(size * 0.22)}px` : '0'}`)
    const bg = style === 'box' ? c.el('div', null, null, line, `position:absolute;inset:0;background:${acc};border-radius:${Math.round(W * 0.012)}px;transform-origin:0 50%;transform:scaleX(0)`) : null
    const shadow = style === 'box' ? 'none' : '0 2px 8px rgba(0,0,0,.55),0 12px 34px rgba(0,0,0,.4)'
    const col = style === 'box' ? '#141414' : s.hot ? acc : '#ffffff'
    const mk = (extra = '') => c.el('div', null, M.esc(text), line, `position:relative;${face}font-size:${size}px;line-height:1.05;color:${col};text-shadow:${shadow};${extra}`)
    const t1 = mk()
    const t2 = style === 'split' ? mk('position:absolute;left:0;top:0;clip-path:inset(50% 0 0 0)') : null
    if (t2) t1.style.clipPath = 'inset(0 0 50% 0)'
    if (style === 'outline') t1.style.cssText += `-webkit-text-stroke:${Math.max(2, Math.round(size * 0.025))}px ${s.hot ? acc : '#ffffff'};`
    const sub = s.sub ? c.el('div', null, M.esc(s.sub), box, `${CAPS}font-size:${Math.round(W * 0.03)}px;color:rgba(255,255,255,.9);text-shadow:0 2px 6px rgba(0,0,0,.6);opacity:0`) : null
    const jit = (u) => Math.sin(u * 97.3) * 0.5
    return (t, u) => {
      const end = s.end - s.start
      const b = M.clamp((u - (end - 0.2)) / 0.2)
      wrap.style.opacity = M.f(1 - b, 3)
      const a = M.clamp(u / 0.3)
      let tf = ''
      let op = 1
      if (style === 'slam') {
        const q = M.clamp(u / 0.16)
        const sh = u > 0.16 && u < 0.26 ? jit(u) * W * 0.012 : 0
        tf = `translate(${M.f(sh, 1)}px,${M.f(sh * 0.6, 1)}px) scale(${M.f(1.6 - 0.6 * q * q, 4)})`
        op = Math.min(1, q * 2)
      } else if (style === 'mask') tf = `translateY(${M.f((1 - eo(a)) * 110, 2)}%)`
      else if (style === 'split') {
        const q = eo(M.clamp(u / 0.32))
        t1.style.transform = `translateX(${M.f((1 - q) * -W * 0.25, 1)}px)`
        t2.style.transform = `translateX(${M.f((1 - q) * W * 0.25, 1)}px)`
        op = Math.min(1, q * 2)
      } else if (style === 'box') {
        bg.style.transform = `scaleX(${M.f(eo(M.clamp(u / 0.22)), 4)})`
        op = u > 0.12 ? 1 : 0
      } else if (style === 'outline') {
        const f = M.clamp((u - 0.35) / 0.2)
        t1.style.color = f > 0 ? (s.hot ? acc : '#ffffff') : 'transparent'
        tf = `scale(${M.f(0.9 + 0.1 * eo(a), 4)})`
        op = Math.min(1, u / 0.12)
      } else if (style === 'stretch') {
        const q = eo(M.clamp(u / 0.26))
        tf = `scale(${M.f(0.6 + 0.4 * q, 4)},${M.f(2.2 - 1.2 * q, 4)})`
        op = Math.min(1, q * 2)
      } else if (style === 'blur') {
        const q = eo(M.clamp(u / 0.35))
        t1.style.filter = q < 1 ? `blur(${M.f((1 - q) * 14, 2)}px)` : 'none'
        tf = `scale(${M.f(1.12 - 0.12 * q, 4)})`
        op = q
      }
      if (style !== 'split') t1.style.transform = tf
      t1.style.opacity = M.f(op, 3)
      if (t2) t2.style.opacity = M.f(op, 3)
      if (sub) {
        const q = M.clamp((u - 0.3) / 0.25)
        sub.style.opacity = M.f(q, 3)
        sub.style.transform = `translateY(${M.f((1 - eo(q)) * W * 0.02, 1)}px)`
      }
    }
  })

  /* verdict: the word that judges ("SCAM", "BETRUG", "DAS PROBLEM"). style stamp | tape | circle | glitch | slash.
     Values: text. */
  reg('verdict', (s, c) => {
    c.out = 0
    c0 = c.el
    const W = c.W
    const H = c.H
    const style = s.style || 'stamp'
    const text = String(s.text || 'SCAM').toUpperCase()
    const size = fitSize(W, text, 0.14, CAPW[s.face || 'anton'] ?? 0.78)
    const face = FACE[s.face] || FACE.anton
    const wrap = c.el('div', null, null, c.root, `position:absolute;left:${Math.round(W / 2)}px;top:${Math.round(H * Number(s.y ?? 0.46))}px`)
    if (s.scrim) c.el('div', null, null, wrap, SCRIM(W)) // bright footage behind: a soft dark ellipse (R3)
    let el
    let deco = null
    let layers = null
    if (style === 'stamp') {
      el = c.el('div', null, M.esc(text), wrap, `position:absolute;left:0;top:0;white-space:nowrap;${face}font-size:${size}px;line-height:1;color:${RED};border:${Math.round(W * 0.009)}px solid ${RED};border-radius:${Math.round(W * 0.018)}px;padding:${Math.round(size * 0.12)}px ${Math.round(size * 0.25)}px;background:rgba(255,255,255,.1)`)
    } else if (style === 'tape') {
      el = c.el('div', null, M.esc(`${text}  ·  ${text}  ·  ${text}  ·  ${text}`), wrap, `position:absolute;left:0;top:0;white-space:pre;${face}font-size:${Math.round(size * 0.55)}px;line-height:1;color:#141414;background:${s.color || '#F2C94C'};padding:${Math.round(W * 0.022)}px ${Math.round(W * 0.3)}px;box-shadow:0 10px 30px rgba(0,0,0,.45)`)
    } else {
      if (style === 'glitch') layers = ['rgba(255,40,60,.85)', 'rgba(40,220,255,.85)'].map((col) => c.el('div', null, M.esc(text), wrap, `position:absolute;left:0;top:0;white-space:nowrap;${face}font-size:${size}px;line-height:1;color:${col};mix-blend-mode:screen`))
      el = c.el('div', null, M.esc(text), wrap, `position:absolute;left:0;top:0;white-space:nowrap;${face}font-size:${size}px;line-height:1;color:#fff;text-shadow:0 2px 8px rgba(0,0,0,.6),0 12px 34px rgba(0,0,0,.45)`)
      if (style === 'circle') {
        const w = Math.round(text.length * size * 0.62 + W * 0.12)
        const h = Math.round(size * 1.7)
        deco = c.el('div', null, `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="overflow:visible" aria-hidden="true"><path d="M${w * 0.55} ${h * 0.04} C ${w * 1.02} ${h * 0.02}, ${w * 1.04} ${h * 0.96}, ${w * 0.5} ${h * 0.97} S ${-w * 0.04} ${h * 0.7}, ${w * 0.08} ${h * 0.3} S ${w * 0.4} ${h * 0.02}, ${w * 0.62} ${h * 0.1}" fill="none" stroke="${s.color || RED}" stroke-width="${Math.round(W * 0.008)}" stroke-linecap="round" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="1"/></svg>`, wrap, 'position:absolute;left:0;top:0;transform:translate(-50%,-50%);line-height:0')
      } else if (style === 'slash') {
        deco = c.el('div', null, null, wrap, `position:absolute;left:0;top:0;width:${Math.round(text.length * size * 0.66 + W * 0.08)}px;height:${Math.max(6, Math.round(W * 0.012))}px;background:${RED};border-radius:6px;transform-origin:0 50%`)
      }
    }
    const jit = (u, k) => Math.sin(u * (61.7 + k * 13.1)) * 0.5
    return (t, u) => {
      const end = s.end - s.start
      const b = M.clamp((u - (end - 0.2)) / 0.2)
      wrap.style.opacity = M.f(1 - b, 3)
      const q = M.clamp(u / 0.16)
      if (style === 'stamp') {
        const sh = u > 0.16 && u < 0.26 ? jit(u, 0) * W * 0.01 : 0
        el.style.transform = `translate(-50%,-50%) translate(${M.f(sh, 1)}px,0) rotate(-8deg) scale(${M.f(1.7 - 0.7 * q * q, 4)})`
        el.style.opacity = M.f(Math.min(1, q * 2), 3)
      } else if (style === 'tape') {
        const a = eo(M.clamp(u / 0.3))
        el.style.transform = `translate(-50%,-50%) rotate(-7deg) translateX(${M.f((1 - a) * -W * 1.2 - u * W * 0.04, 1)}px)`
      } else {
        el.style.transform = `translate(-50%,-50%) scale(${M.f(1.25 - 0.25 * eo(M.clamp(u / 0.22)), 4)})`
        el.style.opacity = M.f(Math.min(1, u / 0.12), 3)
        if (style === 'circle') deco.querySelector('path').style.strokeDashoffset = M.f(1 - M.ioc(M.clamp((u - 0.25) / 0.45)), 4)
        if (style === 'slash') {
          const w = Number(deco.style.width.replace('px', ''))
          deco.style.transform = `translate(${-w / 2}px,-50%) rotate(-12deg) scaleX(${M.f(eo(M.clamp((u - 0.3) / 0.18)), 4)})`
          deco.style.transformOrigin = '50% 50%'
        }
        if (layers) {
          const live = u < 0.45
          layers.forEach((l, i) => {
            const dx = live ? jit(u, i + 1) * W * 0.03 : (i ? 1 : -1) * W * 0.003
            l.style.transform = `translate(-50%,-50%) translate(${M.f(dx, 1)}px,${M.f(live ? jit(u, i + 3) * W * 0.01 : 0, 1)}px)`
            l.style.opacity = M.f(Math.min(1, u / 0.12), 3)
          })
          const cut = Math.floor(u * 30) % 3
          el.style.clipPath = live && cut === 1 ? `inset(${Math.round(30 + jit(u, 5) * 40)}% 0 ${Math.round(20 + jit(u, 6) * 30)}% 0)` : 'none'
        }
      }
    }
  })

  /* ctaEnd: the call to comment at the end, never the same twice in a row (user 2026-11-13: "dieses Skill in die
     Kommentare ist bei jedem Video gleich"). style comment | arrow | wall | button | letters | pill.
     Values: word, sub. */
  reg('ctaEnd', (s, c) => {
    c.out = 0
    c0 = c.el
    const style = s.style || 'comment'
    const word = String(s.word || 'SKILL').toUpperCase()
    const subTxt = s.sub || 'in die Kommentare'
    const k = skin({ ...s, surface: ['arrow', 'letters'].includes(style) ? 'bare' : s.surface === 'bare' ? 'dark' : s.surface, y: s.y ?? 0.46 }, c, 'align-items:center;')
    const { W, acc } = k
    const parts = {}
    if (style === 'comment') {
      k.plate.style.cssText += `align-items:stretch;width:${Math.round(W * 0.74)}px`
      const bub = c.el('div', null, null, k.plate, `display:flex;align-items:center;gap:${Math.round(W * 0.02)}px;opacity:0`)
      c.el('div', null, 'D', bub, `width:${Math.round(W * 0.07)}px;height:${Math.round(W * 0.07)}px;border-radius:50%;background:${acc};color:#141414;display:flex;align-items:center;justify-content:center;${UI}font-weight:800;font-size:${Math.round(W * 0.032)}px`)
      const col = c.el('div', null, null, bub, 'display:flex;flex-direction:column;flex:1')
      c.el('div', null, 'du · jetzt', col, `${UI}font-weight:600;font-size:${Math.round(W * 0.024)}px;color:${k.mute}`)
      c.el('div', null, M.esc(word), col, `${k.face}font-size:${Math.round(W * 0.06)}px;line-height:1.1`)
      parts.heart = c.el('div', null, HEART(Math.round(W * 0.05), acc, acc), bub, 'line-height:0;transform:scale(0)')
      parts.bub = bub
      const field = c.el('div', null, null, k.plate, `display:flex;align-items:center;gap:${Math.round(W * 0.02)}px;border-radius:999px;background:${k.light ? 'rgba(20,20,20,.07)' : 'rgba(255,255,255,.1)'};padding:${Math.round(W * 0.014)}px ${Math.round(W * 0.014)}px ${Math.round(W * 0.014)}px ${Math.round(W * 0.03)}px`)
      parts.txt = c.el('div', null, '', field, `${UI}font-weight:700;font-size:${Math.round(W * 0.036)}px;flex:1;min-height:1.2em`)
      parts.btn = c.el('div', null, M.icon('arrow', Math.round(W * 0.036), '#141414'), field, `width:${Math.round(W * 0.07)}px;height:${Math.round(W * 0.07)}px;border-radius:50%;background:${acc};display:flex;align-items:center;justify-content:center;line-height:0`)
      c.el('div', null, M.esc(subTxt), k.plate, `${UI}font-weight:600;font-size:${Math.round(W * 0.026)}px;color:${k.mute};text-align:center`)
    } else if (style === 'arrow') {
      c.el('div', null, M.esc(word), k.plate, `${k.face}font-size:${fitSize(W, word, 0.17, 0.55)}px;line-height:1;color:${acc}`)
      c.el('div', null, M.esc(subTxt), k.plate, `${CAPS}font-size:${Math.round(W * 0.03)}px;color:#fff`)
      parts.arrow = c.el('div', null, `<svg width="${Math.round(W * 0.09)}" height="${Math.round(W * 0.09)}" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>`, k.plate, 'line-height:0;filter:drop-shadow(0 2px 6px rgba(0,0,0,.6))')
    } else if (style === 'wall') {
      k.plate.style.cssText += `align-items:stretch;width:${Math.round(W * 0.7)}px`
      c.el('div', null, M.esc(subTxt), k.plate, `${CAPS}font-size:${Math.round(W * 0.022)}px;color:${k.mute}`)
      const names = ['lena.k', 'mo_22', 'jonas.biz', 'aylin']
      parts.rows = names.map((n, i) => {
        const row = c.el('div', null, null, k.plate, `display:flex;align-items:center;gap:${Math.round(W * 0.02)}px;opacity:0`)
        c.el('div', null, n[0].toUpperCase(), row, `width:${Math.round(W * 0.055)}px;height:${Math.round(W * 0.055)}px;border-radius:50%;background:${i % 2 ? (k.light ? '#d8d4ca' : '#3a3a42') : acc};color:#141414;display:flex;align-items:center;justify-content:center;${UI}font-weight:800;font-size:${Math.round(W * 0.026)}px`)
        c.el('div', null, `<b>${n}</b>&nbsp;&nbsp;${M.esc(word)}`, row, `${UI}font-weight:600;font-size:${Math.round(W * 0.032)}px`)
        return row
      })
    } else if (style === 'button') {
      k.plate.style.cssText += `width:${Math.round(W * 0.7)}px`
      c.el('div', null, 'Kostenlose Anleitung', k.plate, `${k.face}font-size:${Math.round(W * 0.056)}px;line-height:1.1`)
      c.el('div', null, M.esc(subTxt), k.plate, `${UI}font-weight:600;font-size:${Math.round(W * 0.028)}px;color:${k.mute}`)
      parts.btn = c.el('div', null, `Kommentiere &bdquo;${M.esc(word)}&ldquo;`, k.plate, `margin-top:${Math.round(W * 0.012)}px;${UI}font-weight:800;font-size:${Math.round(W * 0.036)}px;padding:${Math.round(W * 0.02)}px ${Math.round(W * 0.05)}px;border-radius:999px;background:${acc};color:#141414`)
    } else if (style === 'letters') {
      const row = c.el('div', null, null, k.plate, `display:flex;gap:${Math.round(W * 0.014)}px`)
      const T = Math.round(Math.min(W * 0.13, (W * 0.84) / word.length - W * 0.014))
      parts.tiles = [...word].map((ch) => c.el('div', null, M.esc(ch), row, `width:${T}px;height:${Math.round(T * 1.15)}px;border-radius:${Math.round(T * 0.18)}px;background:${acc};color:#141414;display:flex;align-items:center;justify-content:center;${k.face}font-size:${Math.round(T * 0.7)}px;box-shadow:${SHADOW};opacity:0`))
      c.el('div', null, M.esc(subTxt), k.plate, `${CAPS}font-size:${Math.round(W * 0.03)}px;color:#fff;margin-top:${Math.round(W * 0.012)}px`)
    } else {
      k.plate.style.cssText += `border-radius:999px;flex-direction:row;gap:${Math.round(W * 0.024)}px;padding:${Math.round(W * 0.02)}px ${Math.round(W * 0.045)}px ${Math.round(W * 0.02)}px ${Math.round(W * 0.02)}px`
      c.el('div', null, M.icon('chat', Math.round(W * 0.045), '#141414'), k.plate, `width:${Math.round(W * 0.085)}px;height:${Math.round(W * 0.085)}px;border-radius:50%;background:${acc};display:flex;align-items:center;justify-content:center;line-height:0`)
      c.el('div', null, `Kommentiere <span style="background:${acc};color:#141414;padding:0 .25em;border-radius:.2em">${M.esc(word)}</span>`, k.plate, `${UI}font-weight:800;font-size:${Math.round(W * 0.048)}px`)
    }
    const n = word.length
    return (t, u) => {
      pose(k, s, u)
      if (style === 'comment') {
        const m = Math.min(n, Math.floor(M.clamp((u - 0.3) / 0.5) * (n + 0.99)))
        parts.txt.textContent = u < 1.05 ? word.slice(0, m) : ''
        const press = M.clamp((u - 0.9) / 0.15)
        parts.btn.style.transform = `scale(${M.f(1 - 0.14 * Math.sin(press * Math.PI), 3)})`
        const a = M.clamp((u - 1.05) / 0.3)
        parts.bub.style.opacity = M.f(Math.min(1, a / 0.3), 3)
        parts.bub.style.transform = `translateY(${M.f((1 - eo(a)) * W * 0.03, 1)}px)`
        parts.heart.style.transform = `scale(${M.f(backOut(M.clamp((u - 1.5) / 0.3)), 4)})`
      } else if (style === 'arrow') parts.arrow.style.transform = `translateY(${M.f(Math.abs(Math.sin(u * 5)) * W * 0.02, 1)}px)`
      else if (style === 'wall') parts.rows.forEach((row, i) => {
        const a = M.clamp((u - 0.3 - i * 0.3) / 0.25)
        row.style.opacity = M.f(a, 3)
        row.style.transform = `translateY(${M.f((1 - eo(a)) * W * 0.03, 1)}px)`
      })
      else if (style === 'button') {
        const press = M.clamp((u - 1.0) / 0.18)
        parts.btn.style.transform = `scale(${M.f(1 - 0.1 * Math.sin(press * Math.PI), 3)})`
      } else if (style === 'letters') parts.tiles.forEach((el, i) => {
        const a = M.clamp((u - 0.15 - i * 0.09) / 0.25)
        el.style.opacity = a > 0 ? '1' : '0'
        el.style.transform = `translateY(${M.f((1 - eo(a)) * -W * 0.12, 1)}px) rotate(${M.f((1 - a) * (i % 2 ? 12 : -12), 2)}deg)`
      })
    }
  })
})()
