/* moneyShow: one scene for every money display (user 2026-11-13: "Kontostand-Einblendungen ... ultra viel
   Variation"; families K01-K34 in docs/video-style/motion-refs-2026-11-13.md). The look comes from axes on s:
     box      bare | card | glass | bank | push | dashboard | chart | compare | stack
              (receipt 'Beleg' and the small price pill dropped 2026-11-14: "Beleg klingt so scammy", "Dieses Layout ... Kacke")
     counter  count | roll | slot | live
     face     inter | anton | montI | unbounded
     accent   hex (muted palette), theme dark | light (card colours)
     enter    pop | rise | drop | slide | flip | zoom
     badge    none | delta | mult
     y        centre of the graphic (share of the height)
   Values: v0 -> v1 counting from tc to te (seconds from the scene start), label / sub text. Pure in t. */
;(function () {
  const { reg } = window.SC
  const FACE = {
    inter: "font-family:'NInter',sans-serif;font-weight:800;letter-spacing:-.03em;",
    anton: "font-family:'NAnton',sans-serif;font-weight:400;letter-spacing:.01em;",
    montI: "font-family:'NMontI',sans-serif;font-style:italic;font-weight:800;",
    unbounded: "font-family:'NUnbounded',sans-serif;font-weight:700;letter-spacing:-.02em;",
  }
  const LABEL = "font-family:'NInter',sans-serif;font-weight:700;letter-spacing:.06em;text-transform:uppercase;"
  const fmt = (v, dec) => Number(v).toLocaleString('de-DE', { minimumFractionDigits: dec, maximumFractionDigits: dec })
  let sparkId = 0
  const backOut = (a) => 1 + 2.2 * (a - 1) ** 3 + 1.2 * (a - 1) ** 2

  reg('moneyShow', (s, c) => {
    c.out = 0
    const W = c.W
    const H = c.H
    const box = s.box || 'card'
    const counter = s.counter || 'count'
    const acc = s.accent || '#F2C94C'
    const light = s.theme === 'light'
    // the stack's total sits on the footage, not on a plate: always white with a shadow
    const ink = light && box !== 'stack' ? '#141414' : '#ffffff'
    const mute = light ? 'rgba(20,20,20,.55)' : 'rgba(255,255,255,.62)'
    const v0 = Number(s.v0 ?? 0)
    const v1 = Number(s.v1 ?? 1000)
    const dec = s.dec ?? (Math.abs(v1) < 100000 && box !== 'bare' ? 2 : 0)
    const tc = Number(s.tc ?? 0.25)
    const te = Number(s.te ?? 1.2)
    const big = Math.round(W * (box === 'bare' ? 0.15 : box === 'push' ? 0.062 : 0.1) * (s.face === 'anton' ? 1.12 : s.face === 'unbounded' ? 0.82 : 1))
    const face = FACE[s.face] || FACE.inter
    const cx = Math.round(W * 0.47)
    const cy = Math.round(H * Number(s.y ?? 0.5))

    // the frame of the graphic, centred on (cx, cy); everything else sits inside
    const wrap = c.el('div', null, null, c.root, `position:absolute;left:${cx}px;top:${cy}px;transform-origin:0 0`)
    // bright footage behind a plate-less number: a soft dark ellipse (voice memo R3)
    if (s.scrim) c.el('div', null, null, wrap, `position:absolute;left:0;top:0;width:${Math.round(W * 0.95)}px;height:${Math.round(W * 0.6)}px;transform:translate(-50%,-50%);background:radial-gradient(ellipse at center, rgba(0,0,0,.66) 0%, rgba(0,0,0,.42) 42%, rgba(0,0,0,0) 74%);pointer-events:none`)
    const plate = c.el('div', null, null, wrap, 'position:absolute;left:0;top:0;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;gap:' + Math.round(W * 0.012) + 'px;white-space:nowrap')
    const shadow = '0 2px 4px rgba(0,0,0,.25),0 12px 32px -8px rgba(0,0,0,.45)'
    const pad = `${Math.round(W * 0.035)}px ${Math.round(W * 0.05)}px`
    const boxCss = {
      bare: 'background:none;',
      card: `background:${light ? 'rgba(246,244,239,.97)' : 'rgba(16,16,20,.92)'};border-radius:${Math.round(W * 0.035)}px;padding:${pad};box-shadow:${shadow};`,
      glass: `background:${light ? 'rgba(250,250,250,.86)' : 'rgba(14,14,18,.58)'};border:1px solid rgba(255,255,255,.24);border-radius:${Math.round(W * 0.04)}px;padding:${pad};box-shadow:${shadow};`,
      bank: `background:${light ? 'rgba(246,244,239,.98)' : 'rgba(14,16,22,.95)'};border-radius:${Math.round(W * 0.04)}px;padding:${pad};box-shadow:${shadow};align-items:flex-start;min-width:${Math.round(W * 0.62)}px;`,
      push: `background:${light ? 'rgba(246,246,248,.96)' : 'rgba(28,28,32,.94)'};border-radius:${Math.round(W * 0.04)}px;padding:${Math.round(W * 0.03)}px ${Math.round(W * 0.035)}px;box-shadow:${shadow};flex-direction:row;align-items:center;gap:${Math.round(W * 0.03)}px;min-width:${Math.round(W * 0.7)}px;`,
      dashboard: `background:${light ? 'rgba(246,246,248,.97)' : 'rgba(12,14,20,.94)'};border:1px solid ${light ? 'rgba(20,20,20,.08)' : 'rgba(255,255,255,.08)'};border-radius:${Math.round(W * 0.035)}px;padding:${pad};box-shadow:${shadow};align-items:flex-start;min-width:${Math.round(W * 0.68)}px;`,
      compare: `background:${light ? 'rgba(246,244,239,.97)' : 'rgba(16,16,20,.9)'};border-radius:${Math.round(W * 0.035)}px;padding:${pad};box-shadow:${shadow};`,
      stack: 'background:none;align-items:stretch;',
      chart: `background:${light ? 'rgba(246,244,239,.97)' : 'rgba(16,16,20,.92)'};border-radius:${Math.round(W * 0.035)}px;padding:${pad};box-shadow:${shadow};align-items:flex-start;min-width:${Math.round(W * 0.62)}px;`,
    }[box]
    plate.style.cssText += boxCss
    let stackRows = null
    let liveDot = null
    let spark = null
    let bars = null
    const lab = (txt, px, extra = '') => c.el('div', null, M.esc(txt), null, `${LABEL}font-size:${px}px;color:${mute};${extra}`)

    // per box: the header around the number
    const label = String(s.label ?? (v1 < v0 ? 'Kontostand' : 'Kontostand'))
    if (box === 'bank') {
      const head = c.el('div', null, null, plate, `display:flex;align-items:center;gap:${Math.round(W * 0.022)}px`)
      c.el('div', null, 'NL', head, `width:${Math.round(W * 0.075)}px;height:${Math.round(W * 0.075)}px;border-radius:50%;background:${acc};color:#141414;display:flex;align-items:center;justify-content:center;font:800 ${Math.round(W * 0.03)}px 'NInter',sans-serif`)
      const meta = c.el('div', null, null, head, 'display:flex;flex-direction:column')
      c.el('div', null, 'Girokonto', meta, `font:700 ${Math.round(W * 0.03)}px 'NInter',sans-serif;color:${ink}`)
      c.el('div', null, 'DE•• •••• 4821', meta, `font:500 ${Math.round(W * 0.022)}px 'NInter',sans-serif;color:${mute};letter-spacing:.04em`)
      plate.append(lab(label, Math.round(W * 0.022), `margin-top:${Math.round(W * 0.02)}px`))
    } else if (box === 'push') {
      c.el('div', null, M.icon ? M.icon('check', Math.round(W * 0.05), '#141414') : '', plate, `flex:none;width:${Math.round(W * 0.085)}px;height:${Math.round(W * 0.085)}px;border-radius:${Math.round(W * 0.02)}px;background:${acc};display:flex;align-items:center;justify-content:center`)
    } else if (box === 'dashboard') {
      // a sales dashboard: title row with a live dot, then the KPI label
      const head = c.el('div', null, null, plate, `display:flex;align-items:center;justify-content:space-between;width:100%;gap:${Math.round(W * 0.04)}px`)
      c.el('div', null, 'Dashboard', head, `font:700 ${Math.round(W * 0.03)}px 'NInter',sans-serif;color:${ink}`)
      const live = c.el('div', null, null, head, `display:flex;align-items:center;gap:${Math.round(W * 0.01)}px;font:600 ${Math.round(W * 0.022)}px 'NInter',sans-serif;color:${mute}`)
      liveDot = c.el('div', null, null, live, `width:${Math.round(W * 0.016)}px;height:${Math.round(W * 0.016)}px;border-radius:50%;background:${acc}`)
      live.append('Live')
      plate.append(lab(s.label && s.label !== 'Kontostand' ? s.label : 'Umsatz', Math.round(W * 0.022), `margin-top:${Math.round(W * 0.018)}px`))
    } else if (box === 'compare') {
      plate.append(lab(s.label0 || 'Vorher', Math.round(W * 0.022)))
      c.el('div', null, M.esc(fmt(v0, 0) + ' €'), plate, `${face}font-size:${Math.round(big * 0.55)}px;line-height:1;color:${mute};text-decoration:line-through;text-decoration-color:#E5484D;text-decoration-thickness:.09em`)
      plate.append(lab(s.label1 || 'Heute', Math.round(W * 0.022), `margin-top:${Math.round(W * 0.015)}px`))
    } else if (box === 'stack') {
      // three payment pushes, staircase, popping in 0.25 s apart before the total counts
      const parts = [0.22, 0.33, 0.45].map((f) => Math.round((v1 - v0) * f))
      parts.push(Math.max(0, v1 - v0 - parts.reduce((a, b) => a + b, 0)))
      stackRows = parts.slice(0, 3).map((amt, k) => {
        const row = c.el('div', null, null, plate, `display:flex;align-items:center;gap:${Math.round(W * 0.025)}px;background:${light ? 'rgba(246,246,248,.96)' : 'rgba(28,28,32,.94)'};border-radius:${Math.round(W * 0.03)}px;padding:${Math.round(W * 0.022)}px ${Math.round(W * 0.03)}px;box-shadow:${shadow};margin-left:${k * Math.round(W * 0.03)}px;opacity:0`)
        c.el('div', null, M.icon('check', Math.round(W * 0.034), '#141414'), row, `flex:none;width:${Math.round(W * 0.06)}px;height:${Math.round(W * 0.06)}px;border-radius:${Math.round(W * 0.015)}px;background:${acc};display:flex;align-items:center;justify-content:center`)
        // the rows have their own plate: dark ink on a light row, the accent only on a dark one
        c.el('div', null, 'Zahlung eingegangen', row, `font:700 ${Math.round(W * 0.026)}px 'NInter',sans-serif;color:${light ? '#141414' : '#ffffff'};flex:1`)
        c.el('div', null, '+' + fmt(amt, 0) + ' €', row, `font:800 ${Math.round(W * 0.03)}px 'NInter',sans-serif;color:${light ? '#141414' : acc}`)
        return row
      })
      plate.append(lab(label, Math.round(W * 0.022), `margin-top:${Math.round(W * 0.02)}px;align-self:center;color:rgba(255,255,255,.85);text-shadow:0 1px 4px rgba(0,0,0,.6)`))
    } else {
      plate.append(lab(label, Math.round(W * 0.024)))
    }
    const col = box === 'push' ? c.el('div', null, null, plate, 'display:flex;flex-direction:column') : plate
    if (box === 'push') {
      const top = c.el('div', null, null, col, `display:flex;justify-content:space-between;gap:${Math.round(W * 0.04)}px`)
      c.el('div', null, M.esc(s.title || 'Zahlung eingegangen'), top, `font:700 ${Math.round(W * 0.03)}px 'NInter',sans-serif;color:${ink}`)
      c.el('div', null, 'jetzt', top, `font:500 ${Math.round(W * 0.024)}px 'NInter',sans-serif;color:${mute}`)
    }

    // the number: one span per character so 'roll' can move each digit on its own
    const final = (v1 < 0 ? '−' : '') + fmt(Math.abs(v1), dec)
    const numRow = c.el('div', null, null, col, `display:flex;align-items:baseline;${box === 'stack' ? 'align-self:center;' : ''}${face}font-size:${big}px;line-height:1;color:${box === 'push' ? ink : ink};font-variant-numeric:tabular-nums;${box === 'bare' || box === 'stack' ? 'text-shadow:0 2px 6px rgba(0,0,0,.6),0 10px 30px rgba(0,0,0,.45);' : ''}`)
    const prefix = box === 'push' ? c.el('span', null, v1 >= v0 ? '+' : '−', numRow) : null
    void prefix
    const cells = []
    for (const ch of final) {
      const isD = /\d/.test(ch)
      const cell = c.el('span', null, null, numRow, `display:inline-block;position:relative;overflow:hidden;height:1em;line-height:1em;${isD ? 'width:.62em;text-align:center;' : ''}`)
      if (isD && counter === 'roll') {
        // an invisible digit gives the cell a text baseline, so the separators sit where they belong
        c.el('span', null, '0', cell, 'visibility:hidden')
        const strip = c.el('span', null, '0<br>1<br>2<br>3<br>4<br>5<br>6<br>7<br>8<br>9<br>0', cell, 'position:absolute;left:0;right:0;top:0;line-height:1em')
        cells.push({ cell, strip, isD })
      } else {
        cell.textContent = ch
        cells.push({ cell, isD })
      }
    }
    c.el('span', null, '€', numRow, `font-size:.55em;margin-left:.12em;opacity:.9`)
    if (box === 'dashboard') {
      // the revenue line under the number, drawing in while the number counts
      const sw = Math.round(W * 0.6), sh = Math.round(W * 0.13)
      const pts = [0.92, 0.84, 0.88, 0.7, 0.74, 0.55, 0.6, 0.38, 0.42, 0.12].map((y, i, a) => [Math.round((i / (a.length - 1)) * sw), Math.round(y * sh)])
      const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join(' ')
      const g = `spk${++sparkId}`
      const svg = c.el('div', null, `<svg width="${sw}" height="${sh + 6}" viewBox="0 -3 ${sw} ${sh + 6}" aria-hidden="true"><defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${acc}" stop-opacity=".35"/><stop offset="1" stop-color="${acc}" stop-opacity="0"/></linearGradient></defs><path class="ar" d="${d} L${sw} ${sh} L0 ${sh} Z" fill="url(#${g})" opacity="0"/><path class="ln" d="${d}" fill="none" stroke="${acc}" stroke-width="${Math.max(3, Math.round(W * 0.005))}" stroke-linecap="round" stroke-linejoin="round" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"/></svg>`, col, `margin-top:${Math.round(W * 0.025)}px;line-height:0`)
      spark = { ln: svg.querySelector('.ln'), ar: svg.querySelector('.ar') }
    } else if (box === 'chart') {
      // seven days as bars, growing one after the other; today in the accent
      const row = c.el('div', null, null, col, `display:flex;align-items:flex-end;gap:${Math.round(W * 0.018)}px;height:${Math.round(W * 0.14)}px;margin-top:${Math.round(W * 0.03)}px`)
      const hs = [0.32, 0.45, 0.38, 0.58, 0.52, 0.74, 1]
      bars = hs.map((h, k) => {
        const cell = c.el('div', null, null, row, `display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;gap:${Math.round(W * 0.008)}px`)
        const bar = c.el('div', null, null, cell, `width:${Math.round(W * 0.06)}px;height:${Math.round(h * W * 0.11)}px;border-radius:${Math.round(W * 0.01)}px;background:${k === 6 ? acc : light ? 'rgba(20,20,20,.16)' : 'rgba(255,255,255,.18)'};transform-origin:50% 100%;transform:scaleY(0)`)
        c.el('div', null, ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'][k], cell, `font:600 ${Math.round(W * 0.018)}px 'NInter',sans-serif;color:${mute}`)
        return bar
      })
    }
    const deltaRow = box === 'bank' ? c.el('div', null, `↑ +${fmt(Math.max(0, v1 - v0), 2)} € heute`, plate, `font:700 ${Math.round(W * 0.026)}px 'NInter',sans-serif;color:${acc};opacity:0`) : null

    // badge: the gain or the multiplier, springing in when the count lands
    let badge = null
    // a multiplier only where the start value is real (×950 on a count from 0, ×25 on the opener read as nonsense)
    if (s.badge === 'mult' && (s.made || !(v0 >= 1) || v1 / v0 < 1.5)) s.badge = s.made ? 'none' : 'delta'
    if (s.made && s.badge === 'delta') s.badge = 'none'
    if (s.badge === 'delta' || s.badge === 'mult') {
      const txt = s.badge === 'mult' ? `×${Math.max(2, Math.round(v1 / Math.max(1, v0)))}` : `+${fmt(Math.max(0, v1 - v0), 0)} €`
      badge = c.el('div', null, M.esc(txt), wrap, `position:absolute;left:0;top:0;font:800 ${Math.round(W * 0.034)}px 'NInter',sans-serif;color:#141414;background:${acc};padding:${Math.round(W * 0.008)}px ${Math.round(W * 0.02)}px;border-radius:999px;box-shadow:${shadow};opacity:0;white-space:nowrap`)
    }

    const digitsOf = (str) => [...str].filter((ch) => /\d/.test(ch))
    const rnd = M.rng(M.hash(String(v1) + (s.seed ?? 1)))
    const jitter = Array.from({ length: 64 }, () => Math.floor(rnd() * 10))

    return (t, local) => {
      const u = local
      // entrance (0.35 s) and exit (last 0.2 s)
      const D = 0.35
      const a = M.clamp(u / D)
      const e = 1 - (1 - a) ** 3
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
      ty += b * b * H * 0.02
      const op = Math.min(1, a / 0.3) * (1 - b)
      // full screen: the virtual camera (cam.js) moves the card instead of the small pop
      if (s.full && window.CAM) window.CAM.pose(wrap, s, u, W, H)
      else {
        wrap.style.opacity = M.f(op, 3)
        wrap.style.transform = `translate(${M.f(tx, 1)}px,${M.f(ty, 1)}px) scale(${M.f(sc * Number(s.zoom ?? 1), 4)})${rx ? ` perspective(${W * 1.5}px) rotateX(${M.f(rx, 2)}deg)` : ''}`
      }

      // the value at this moment
      const p = M.clamp((u - tc) / Math.max(0.05, te - tc))
      let v
      if (counter === 'live') {
        const q = M.clamp((u - tc) / 0.7)
        v = v0 + (v1 - v0) * (1 - (1 - q) ** 3) + (u > tc + 0.7 ? Math.floor((u - tc - 0.7) / 0.1) * Math.max(1, Math.round(Math.abs(v1) / 4000)) : 0)
      } else v = v0 + (v1 - v0) * M.ioc(p)
      const landed = u >= te
      const now = (v < 0 ? '−' : '') + fmt(Math.abs(counter === 'live' ? v : landed ? v1 : v), dec)

      if (counter === 'slot') {
        // every digit spins until it locks, left to right, 0.15 s apart
        const ds = digitsOf(final)
        let k = 0
        cells.forEach((cl, i) => {
          if (!cl.isD) return
          const lockAt = tc + 0.2 + k * 0.15
          const j = jitter[(k * 7 + Math.floor(u * 30)) % jitter.length]
          // the first digit never spins through 0 ('+077,35' read as a bug)
          cl.cell.textContent = u >= lockAt || u < tc ? ds[k] : String(k === 0 && j === 0 ? 1 + (Math.floor(u * 30) % 9) : j)
          k++
          void i
        })
      } else if (counter === 'roll') {
        // each digit column rolls to its place value (smooth, so the right digits spin fastest)
        const val = Math.round(Math.abs(landed ? v1 : v) * 10 ** dec * 1000) / 1000
        const digits = cells.filter((cl) => cl.isD)
        digits.forEach((cl, i) => {
          const place = digits.length - 1 - i
          // whole digits; only the lowest one carries the fraction, so every column lands exactly on its digit
          const d = (Math.floor(val / 10 ** place) % 10) + (place === 0 ? val % 1 : 0)
          cl.strip.style.transform = `translateY(${M.f(-d, 4)}em)`
          cl.cell.style.opacity = val < 10 ** place && place > dec ? '0' : '1'
        })
        // a separator only shows once a digit left of it does
        let shown = false
        for (const cl of cells) {
          if (cl.isD) shown = shown || cl.cell.style.opacity === '1'
          else cl.cell.style.opacity = shown ? '1' : '0'
        }
      } else {
        // count / live: the text itself; shorter numbers keep their slots so nothing jumps
        const chars = [...now]
        const off = cells.length - chars.length
        cells.forEach((cl, i) => (cl.cell.textContent = i - off >= 0 ? chars[i - off] : ''))
      }

      if (spark) {
        const q = M.ioc(M.clamp((u - tc) / Math.max(0.3, te - tc)))
        spark.ln.setAttribute('stroke-dashoffset', M.f(1 - q, 4))
        spark.ar.setAttribute('opacity', M.f(q, 3))
      }
      if (bars) bars.forEach((bar, k) => {
        const q = M.clamp((u - tc - k * 0.07) / 0.35)
        bar.style.transform = `scaleY(${M.f(backOut(q) * (q > 0 ? 1 : 0), 4)})`
      })
      if (liveDot) liveDot.style.opacity = M.f(0.45 + 0.55 * Math.abs(Math.cos(u * 3.2)), 3)
      if (stackRows) stackRows.forEach((r, k) => {
        const a2 = M.clamp((u - 0.15 - k * 0.25) / 0.25)
        r.style.opacity = M.f(Math.min(1, a2 / 0.4), 3)
        r.style.transform = `translateY(${M.f((1 - (1 - (1 - a2) ** 3)) * -W * 0.05, 1)}px)`
      })
      // landing: the number turns to the accent and punches 6 %
      const land = M.clamp((u - te) / 0.25)
      // on a light plate the pale accent would vanish: the number stays dark, the accent lives in badge and dot
      const flip = s.flip !== false && (!light || box === 'stack') && u >= te
      numRow.style.color = flip ? acc : ink
      numRow.style.transform = u >= te ? `scale(${M.f(1 + 0.06 * (1 - land), 4)})` : 'none'
      if (deltaRow) deltaRow.style.opacity = u >= te ? '1' : '0'
      if (badge) {
        const r = plate.getBoundingClientRect()
        const k = c.root.getBoundingClientRect().width / c.W || 1
        const bx = r.width / k / 2 - W * 0.04
        const by = -r.height / k / 2 - W * 0.03
        const ba = M.clamp((u - te) / 0.3)
        badge.style.opacity = u >= te ? '1' : '0'
        badge.style.transform = `translate(${M.f(bx, 1)}px,${M.f(by, 1)}px) rotate(-6deg) scale(${M.f(0.4 + 0.6 * backOut(ba), 4)})`
      }
    }
  })
})()
