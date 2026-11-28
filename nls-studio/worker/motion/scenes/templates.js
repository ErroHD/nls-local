/* Templates (REFERENZEN §6): logoSting (T-A, glowing ball bounces, draws its path with bezier
   handles, lands as the dot of the wordmark, rings + sparks, handle types), posterQuote (T-B,
   camera over a Swiss poster, one word per snap, pull back), stairChart (T-C, step curve with a
   glowing leading dot). Full-frame scenes on their own ground with fine grain. */
;(function () {
  const { reg } = window.SC
  const NS = 'http://www.w3.org/2000/svg'
  const svgEl = (tag, attrs, parent) => {
    const n = document.createElementNS(NS, tag)
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v)
    if (parent) parent.append(n)
    return n
  }
  // fine grain, re-seeded every frame on 12 fps (deterministic)
  const grain = (c, opacity = 0.07) => {
    const host = c.el('div', 'bg', null, c.root, `opacity:${opacity};mix-blend-mode:${c.pal.dark ? 'screen' : 'multiply'}`)
    const svg = svgEl('svg', { width: c.W, height: c.H, viewBox: `0 0 ${c.W} ${c.H}` }, host)
    const f = svgEl('filter', { id: `gr${c.i}` }, svg)
    const turb = svgEl('feTurbulence', { type: 'fractalNoise', baseFrequency: '0.85', numOctaves: '2', seed: '1' }, f)
    svgEl('feColorMatrix', { type: 'saturate', values: '0' }, f)
    svgEl('rect', { width: c.W, height: c.H, filter: `url(#gr${c.i})` }, svg)
    return (lt) => turb.setAttribute('seed', String(1 + (Math.floor(lt * 12) % 97)))
  }

  reg('logoSting', (s, c) => {
    c.out = 0.15
    const D = c.dur
    const k = Math.min(1, D / 8)
    const T = { bounceEnd: 4.5 * k, land: 5.0 * k, type: 5.5 * k }
    const glow = c.pal.glow || c.pal.fill
    c.el('div', 'bg', null, c.root, `background:${c.pal.dark ? c.pal.ground : '#0f0f11'}`)
    const ink = c.pal.dark ? c.pal.ink : '#ffffff'
    const regrain = grain(c, 0.08)
    // wordmark with an empty slot where the ball lands
    const g = c.group({ lift: false })
    const wrap = c.el('div', null, null, g, 'display:flex;flex-direction:column;align-items:center;gap:30px')
    const mark = c.el('div', null, null, wrap, c.display(`color:${ink};font-size:240px;display:flex;align-items:baseline`))
    mark.setAttribute('data-txt', '')
    c.el('span', null, M.esc(M.clean(s.text || 'NLS').replace(/\.$/, '')), mark)
    const slot = c.el('span', null, null, mark, 'display:inline-block;width:.2em;height:.2em;margin-left:.06em')
    c.fit(mark, c.box.w * 0.88, c.portrait ? 240 : 260, 120)
    const handle = c.el('div', null, null, wrap, M.BODY + `font-size:46px;color:${c.pal.dark ? c.pal.muted : '#b8b8c2'};height:1.2em;letter-spacing:.01em`)
    const handleText = M.clean(s.sub || '')
    if (handleText) handle.setAttribute('data-txt', '')
    // landing point = centre of the slot (in stage coordinates)
    const sr = slot.getBoundingClientRect(), st = c.root.getBoundingClientRect()
    const L = { x: sr.left - st.left + sr.width / 2, y: sr.top - st.top + sr.height / 2 }
    const ballR = sr.width / 2
    const floor = Math.min(c.H - 140, L.y + (c.portrait ? 520 : 300))
    const xs = c.portrait ? [120, 330, 620, 860] : [260, 620, 1120, 1560]
    const P = [{ x: xs[0] - 160, y: c.portrait ? 360 : 140 }, { x: xs[1], y: floor }, { x: xs[2], y: floor }, { x: xs[3], y: floor }, L]
    const H = [0, c.portrait ? 380 : 260, c.portrait ? 300 : 210, c.portrait ? 520 : 360]
    const segT = [0, 1.6 * k, 2.9 * k, 3.9 * k, T.land]
    const pos = (lt) => {
      if (lt <= 0) return { ...P[0] }
      for (let i = 0; i < 4; i++) {
        if (lt <= segT[i + 1]) {
          const u = (lt - segT[i]) / (segT[i + 1] - segT[i])
          const a = P[i], b = P[i + 1]
          const ue = i === 0 ? u * u : u // first drop accelerates (gravity)
          const apex = i === 0 ? 0 : H[i]
          return { x: M.lerp(a.x, b.x, u), y: M.lerp(a.y, b.y, ue) - 4 * apex * u * (1 - u) }
        }
      }
      return { ...L }
    }
    // path trace + bezier handles at each apex (vector editor look)
    const svg = svgEl('svg', { width: c.W, height: c.H, style: 'position:absolute;inset:0' })
    c.root.insertBefore(svg, g.parentNode)
    const trail = svgEl('polyline', { fill: 'none', stroke: 'rgba(255,255,255,.55)', 'stroke-width': '3', 'stroke-dasharray': '2 10', 'stroke-linecap': 'round' }, svg)
    const handles = [1, 2, 3].map((i) => {
      const tm = (segT[i] + segT[i + 1]) / 2
      const p = pos(tm)
      const gEl = svgEl('g', {}, svg)
      svgEl('line', { x1: p.x - 90, y1: p.y, x2: p.x + 90, y2: p.y, stroke: 'rgba(255,255,255,.5)', 'stroke-width': '2' }, gEl)
      ;[-90, 90].forEach((dx) => svgEl('rect', { x: p.x + dx - 7, y: p.y - 7, width: 14, height: 14, fill: '#0f0f11', stroke: '#fff', 'stroke-width': '2' }, gEl))
      svgEl('circle', { cx: p.x, cy: p.y, r: 6, fill: '#fff' }, gEl)
      return { gEl, at: tm }
    })
    const rings = [1, 2, 3].map((i) => ({ el: svgEl('ellipse', { cx: P[i + 1 > 3 ? 3 : i].x, cy: floor + ballR * 0.6, rx: 10, ry: 4, fill: 'none', stroke: glow, 'stroke-width': '4' }, svg), at: segT[i] }))
    const landRings = [0, 1].map((j) => ({ el: svgEl('circle', { cx: L.x, cy: L.y, r: 10, fill: 'none', stroke: glow, 'stroke-width': String(6 - j * 2) }, svg), at: T.land + j * 0.08 }))
    const sparks = Array.from({ length: 10 }, (_, j) => {
      const a = (j / 10) * Math.PI * 2 + c.rand() * 0.3
      return { el: svgEl('line', { stroke: j % 2 ? '#ffffff' : glow, 'stroke-width': '5', 'stroke-linecap': 'round' }, svg), a, len: 60 + c.rand() * 70 }
    })
    const ball = c.el('div', null, null, c.root, `position:absolute;left:0;top:0;width:${ballR * 2}px;height:${ballR * 2}px;margin:${-ballR}px 0 0 ${-ballR}px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#ffd2b8,${glow} 55%,${c.pal.fill});box-shadow:0 0 30px 6px ${glow},0 0 90px 20px ${glow}66`)
    c.root.append(g.parentNode)
    const pts = []
    for (let u = 0; u <= T.land; u += 1 / 60) pts.push(pos(u))
    return (t, lt, x) => {
      regrain(lt)
      const b = pos(Math.min(lt, T.land))
      // squash on each floor contact
      const near = [segT[1], segT[2], segT[3]].map((tc) => Math.abs(lt - tc)).reduce((a, v) => Math.min(a, v), 9)
      const sq = near < 0.06 ? 1 - (0.06 - near) * 5 : 1
      M.tf(ball, `translate(${M.f(b.x)}px,${M.f(b.y)}px) scale(${M.f(2 - sq, 3)},${M.f(sq, 3)})`)
      M.op(ball, Math.min(1, lt / 0.1) * (1 - x))
      const n = Math.max(2, Math.min(pts.length, Math.round(lt * 60)))
      trail.setAttribute('points', pts.slice(0, n).map((p) => `${M.f(p.x, 1)},${M.f(p.y, 1)}`).join(' '))
      const fade = 1 - M.ein(M.p(lt, T.land, 0.4))
      M.op(trail, fade)
      handles.forEach((h) => M.op(h.gEl, M.ein(M.p(lt, h.at, 0.2)) * fade))
      rings.forEach((r) => {
        const p = M.p(lt, r.at, 0.6)
        r.el.setAttribute('rx', M.f(10 + p * 170))
        r.el.setAttribute('ry', M.f(4 + p * 40))
        r.el.style.opacity = lt >= r.at ? M.f(1 - M.ein(p), 3) : '0'
      })
      landRings.forEach((r) => {
        const p = M.p(lt, r.at, 0.7)
        r.el.setAttribute('r', M.f(10 + M.ein(p) * (c.portrait ? 420 : 520)))
        r.el.style.opacity = lt >= r.at ? M.f(1 - p, 3) : '0'
      })
      sparks.forEach((sp) => {
        const p = M.ein(M.p(lt, T.land, 0.35))
        const r0 = 30 + p * sp.len * 1.6, r1 = r0 + sp.len * (1 - p)
        sp.el.setAttribute('x1', M.f(L.x + Math.cos(sp.a) * r0)); sp.el.setAttribute('y1', M.f(L.y + Math.sin(sp.a) * r0))
        sp.el.setAttribute('x2', M.f(L.x + Math.cos(sp.a) * r1)); sp.el.setAttribute('y2', M.f(L.y + Math.sin(sp.a) * r1))
        sp.el.style.opacity = lt >= T.land && p < 1 ? '1' : '0'
      })
      // wordmark slams in on the landing (160 -> 100 % in 330 ms)
      const m = M.ein(M.p(lt, T.land - 0.05, 0.33))
      M.tf(mark, `scale(${M.f(1.6 - 0.6 * m, 4)})`)
      M.op(mark, lt >= T.land - 0.05 ? Math.min(1, m * 3) : 0)
      M.blur(mark, (1 - m) * 8)
      const nch = Math.max(0, Math.min(handleText.length, Math.floor((lt - T.type) / 0.065) + 1))
      handle.textContent = lt >= T.type ? handleText.slice(0, nch) : ''
      M.op(wrap, 1 - x)
    }
  })

  reg('posterQuote', (s, c) => {
    c.out = 0.12
    const ground = c.pal.dark ? '#ebe7de' : c.pal.ground
    const ink = c.pal.dark ? '#141412' : c.pal.ink
    const red = '#e64124' // large only (3.3:1, Lc 53)
    c.el('div', 'bg', null, c.root, `background:${ground}`)
    const words = window.SC.timedWords(s, 0.6, 0.02)
    const n = words.length
    const cam = c.el('div', null, null, c.root, 'position:absolute;left:0;top:0;transform-origin:0 0')
    const PW = c.portrait ? 1000 : 1500
    const poster = c.el('div', null, null, cam, `position:absolute;left:0;top:0;width:${PW}px;display:flex;flex-direction:column;align-items:flex-start;gap:0`)
    const redFrom = Math.max(0, n - 2)
    const els = words.map((w, k) => {
      const outline = k % 3 === 1
      const e = c.el('div', null, M.esc(w.text.toUpperCase()), poster, `font-family:'NAnton',sans-serif;line-height:1.06;white-space:nowrap;margin-left:${k % 2 ? Math.round(PW * 0.12) : 0}px;` + (outline ? `color:transparent;-webkit-text-stroke:5px ${ink};text-shadow:12px 12px 0 ${k >= redFrom ? red : 'rgba(20,20,18,.18)'}` : `color:${k >= redFrom ? red : ink}`))
      c.fit(e, PW * (k % 2 ? 0.88 : 1), 420, 120)
      return e
    })
    const src = c.el('div', null, null, c.root, M.BODY + `position:absolute;left:${c.box.x0}px;top:${c.portrait ? 1420 : 960}px;font-size:46px;color:${ink}`)
    const srcText = M.clean(s.sub || '')
    if (srcText) src.setAttribute('data-txt', '')
    const rects = els.map((e) => ({ x: e.offsetLeft, y: e.offsetTop, w: e.offsetWidth, h: e.offsetHeight }))
    const PH = poster.offsetHeight
    const view = (k) => {
      const r = rects[k]
      const z = Math.min(c.box.w / r.w, (c.box.h * 0.8) / r.h, 3)
      return { z, x: c.box.cx - (r.x + r.w / 2) * z, y: c.box.cy - (r.y + r.h / 2) * z }
    }
    const back = (() => {
      const z = Math.min(c.box.w / PW, (c.portrait ? 980 : 760) / PH)
      return { z, x: c.box.cx - (PW / 2) * z, y: (c.portrait ? 380 : 140) }
    })()
    const pull = Math.max(words[n - 1] ? words[n - 1].t - s.start + 0.7 : 0, c.dur - 1.6)
    const regrain = grain(c, 0.1)
    return (t, lt, x) => {
      regrain(lt)
      let cur = 0
      words.forEach((w, k) => { if (t >= w.t) cur = k })
      let v = view(0)
      for (let k = 1; k <= cur; k++) {
        const a = view(k - 1), b = view(k), p = M.ein(M.p(t, words[k].t, 0.1))
        if (k === cur) v = { z: M.lerp(a.z, b.z, p), x: M.lerp(a.x, b.x, p), y: M.lerp(a.y, b.y, p) }
        else v = b
      }
      const pb = M.ein(M.p(lt, pull, 0.6))
      const z = M.lerp(v.z, back.z, pb), tx = M.lerp(v.x, back.x, pb), ty = M.lerp(v.y, back.y, pb)
      M.tf(cam, `translate(${M.f(tx)}px,${M.f(ty)}px) scale(${M.f(z, 4)})`)
      els.forEach((e, k) => M.op(e, k <= cur ? 1 : 0.12 + 0.88 * pb))
      const nch = Math.max(0, Math.min(srcText.length, Math.floor((lt - pull - 0.5) / 0.065) + 1))
      src.textContent = lt >= pull + 0.5 && srcText ? srcText.slice(0, nch) : ''
      M.op(c.root, 1 - x)
    }
  })

  reg('stairChart', (s, c) => {
    c.out = 0.12
    const ground = c.pal.dark ? '#f2eee6' : c.pal.ground
    const ink = '#1c1a18', red = '#d63b2f', area = '#ddd7c8'
    c.el('div', 'bg', null, c.root, `background:${ground}`)
    const vals = (s.values || [0, 300, 300, 900, 1400, 3000]).map(Number)
    const n = vals.length
    const max = Math.max(...vals, 1)
    const b = c.box
    const cw = b.w - (c.portrait ? 24 : 0), ch = Math.min(b.h, c.portrait ? 560 : 520)
    const x0 = b.x0, y0 = b.cy + ch / 2
    const X = (i) => x0 + (i / (n - 1)) * cw
    const Y = (v) => y0 - (v / max) * ch * 0.86
    const svg = svgEl('svg', { width: c.W, height: c.H, style: 'position:absolute;inset:0' }, c.root)
    svgEl('line', { x1: x0, y1: y0, x2: x0 + cw, y2: y0, stroke: ink, 'stroke-width': '3' }, svg)
    for (let i = 0; i < n; i++) svgEl('line', { x1: X(i), y1: y0, x2: X(i), y2: y0 + 14, stroke: ink, 'stroke-width': '3' }, svg)
    const fillPath = svgEl('path', { fill: area }, svg)
    const line = svgEl('path', { fill: 'none', stroke: red, 'stroke-width': '7', 'stroke-linejoin': 'round' }, svg)
    const dot = svgEl('circle', { r: 13, fill: red, style: `filter:drop-shadow(0 0 12px ${red}) drop-shadow(0 0 28px ${red})` }, svg)
    const label = c.el('div', null, null, c.root, c.num(`position:absolute;left:${x0}px;top:${y0 - ch - 40}px;font-size:120px;color:${ink}`))
    label.setAttribute('data-txt', '')
    const cap = c.el('div', null, M.esc(M.clean(s.text || 'Monatsumsatz')), c.root, M.LABEL + `position:absolute;left:${x0}px;top:${y0 + 34}px;font-size:40px;color:${ink}`)
    cap.setAttribute('data-txt', '')
    const month = c.el('div', null, null, c.root, M.LABEL + `position:absolute;left:${x0 + cw - 260}px;top:${y0 + 34}px;width:260px;text-align:right;font-size:40px;color:${ink};font-variant-numeric:tabular-nums`)
    month.setAttribute('data-txt', '')
    if (s.example) {
      const ex = c.el('div', null, 'Beispiel', c.root, M.LABEL + `position:absolute;left:${x0}px;top:${y0 - ch - 96}px;font-size:36px;color:${red}`)
      ex.setAttribute('data-txt', '')
    }
    const suffix = /€/.test(s.display || '€') ? ' €' : ''
    const run = Math.max(0.6, c.dur - 0.7)
    return (t, lt, xo) => {
      // linear creep along the time axis, instant vertical jumps at each step
      const u = M.p(lt, 0.15, run) * (n - 1)
      const i = Math.floor(u), f = u - i
      let d = `M${X(0)},${Y(vals[0])}`
      for (let k = 1; k <= Math.min(i, n - 1); k++) d += ` H${X(k)} V${Y(vals[k])}`
      const cur = { x: i < n - 1 ? X(i) + f * (X(i + 1) - X(i)) : X(n - 1), v: vals[Math.min(i, n - 1)] }
      if (i < n - 1) d += ` H${M.f(cur.x)}`
      line.setAttribute('d', d)
      fillPath.setAttribute('d', `${d} V${y0} H${X(0)} Z`)
      dot.setAttribute('cx', M.f(cur.x)); dot.setAttribute('cy', M.f(Y(cur.v)))
      label.textContent = Math.round(cur.v).toLocaleString('de-DE') + suffix
      month.textContent = `Monat ${Math.min(n - 1, i) + 1}`
      M.op(c.root, Math.min(1, lt / 0.12) * (1 - xo))
    }
  })
})()
