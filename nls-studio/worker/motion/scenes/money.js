/* moneyShow: one scene for every money display (user 2026-11-13: "Kontostand-Einblendungen ... ultra viel
   Variation"; families K01-K34 in docs/video-style/motion-refs-2026-11-13.md). The look comes from axes on s:
     box      bare | card | glass | bank | push | dashboard | chart | compare | stack | phone (full-screen 3D phone)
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

  /* phone (Erik 2026-12-06, TikTok ZGd4yRpva: "die Motion Graphics ... sind ganz gut"): a full-screen insert. A dark
     phone floats slightly turned on a dark warm stage and turns a little further while the revenue on its screen
     counts up, a gold line chart draws under it, gold coins drift around it at different depths (the far and the
     near ones soft), and when the number lands a white "Neuer Verkauf / gerade eben" push pops in beside it. */
  function phoneShow(s, c) {
    c.out = 0
    const W = c.W
    const H = c.H
    const gold = '#E8B04A'
    const v0 = Number(s.v0 ?? 0)
    const v1 = Number(s.v1 ?? 1000)
    const dec = s.dec ?? (Math.abs(v1) < 1000000 ? 2 : 0)
    const tc = Number(s.tc ?? 0.25)
    const te = Number(s.te ?? 1.4)
    const dur = Math.max(0.6, Number(s.end) - Number(s.start))
    const rnd = M.rng(M.hash('phone' + String(v1) + (s.seed ?? 1)))
    const ph = Math.round(c.portrait ? H * 0.56 : H * 0.82)
    const pw = Math.round(ph * 0.485)
    const u0 = pw / 100 // one hundredth of the phone width
    const stage = c.el('div', null, null, c.root, `position:absolute;left:0;top:0;width:${W}px;height:${H}px;overflow:hidden;background:radial-gradient(ellipse 70% 55% at 50% 48%, #2a1f12 0%, #120d07 55%, #050403 100%)`)
    // coins: [x, y, size, depth] in shares of the frame; depth 0 far (small, soft), 2 near (big, soft), 1 sharp
    const coins = Array.from({ length: 7 }, (_, i) => {
      const depth = i % 3
      const size = W * (depth === 0 ? 0.035 : depth === 1 ? 0.055 : 0.1) * (0.85 + rnd() * 0.3)
      const el = c.el('div', null, null, stage, `position:absolute;left:0;top:0;width:${M.f(size, 1)}px;height:${M.f(size, 1)}px;border-radius:50%;background:radial-gradient(circle at 35% 30%, #FFE9A8 0%, #F2C14E 38%, #B9851F 78%, #7A5410 100%);box-shadow:inset 0 0 0 ${M.f(size * 0.07, 1)}px rgba(122,84,16,.55), inset 0 0 0 ${M.f(size * 0.12, 1)}px rgba(255,233,168,.35), 0 ${M.f(size * 0.1, 1)}px ${M.f(size * 0.3, 1)}px rgba(0,0,0,.5);filter:blur(${depth === 1 ? 0 : depth === 0 ? 2.5 : 5}px);opacity:${depth === 0 ? 0.7 : 1}`)
      const side = i % 2 ? 1 : -1
      return { el, size, depth, x: 0.5 + side * (0.22 + rnd() * 0.22), y: 0.12 + rnd() * 0.76, sp: (0.3 + rnd() * 0.5) * (depth + 1), ph: rnd() * 6.28, rot: rnd() * 360 }
    })
    const wrap = c.el('div', null, null, stage, `position:absolute;left:${Math.round(W * 0.47 - pw / 2)}px;top:${Math.round(H * 0.5 - ph / 2)}px;width:${pw}px;height:${ph}px;transform-style:preserve-3d`)
    const phone = c.el('div', null, null, wrap, `position:absolute;inset:0;border-radius:${M.f(u0 * 15, 1)}px;background:#07080b;border:${M.f(u0 * 1.1, 1)}px solid #2b2e35;box-shadow:inset 0 0 0 ${M.f(u0 * 0.5, 1)}px #000, 0 ${M.f(u0 * 6, 1)}px ${M.f(u0 * 24, 1)}px rgba(0,0,0,.7), 0 0 ${M.f(u0 * 40, 1)}px rgba(232,176,74,.08);overflow:hidden;font-family:'NInter',sans-serif;color:#fff`)
    // glass reflection across the screen
    const glare = c.el('div', null, null, phone, `position:absolute;inset:0;background:linear-gradient(115deg, rgba(255,255,255,0) 30%, rgba(255,255,255,.07) 42%, rgba(255,255,255,0) 54%);pointer-events:none;z-index:3`)
    const scr = c.el('div', null, null, phone, `position:absolute;left:${M.f(u0 * 6, 1)}px;right:${M.f(u0 * 6, 1)}px;top:${M.f(u0 * 5, 1)}px;bottom:${M.f(u0 * 5, 1)}px;display:flex;flex-direction:column`)
    const bar = c.el('div', null, null, scr, `display:flex;justify-content:space-between;align-items:center;font-weight:600;font-size:${M.f(u0 * 3.6, 1)}px;color:rgba(255,255,255,.85)`)
    c.el('div', null, '9:41', bar)
    c.el('div', null, null, bar, `width:${M.f(u0 * 26, 1)}px;height:${M.f(u0 * 7, 1)}px;border-radius:99px;background:#000`)
    c.el('div', null, '&#9679;&#9679;&#9679;', bar, `font-size:${M.f(u0 * 2.4, 1)}px;letter-spacing:.1em`)
    const lab = c.el('div', null, null, scr, `margin-top:${M.f(u0 * 9, 1)}px;display:flex;align-items:center;gap:${M.f(u0 * 1.6, 1)}px;font-weight:600;font-size:${M.f(u0 * 3.8, 1)}px;color:rgba(255,255,255,.6)`)
    c.el('div', null, null, lab, `width:${M.f(u0 * 1.8, 1)}px;height:${M.f(u0 * 1.8, 1)}px;border-radius:50%;background:${gold}`)
    lab.append(String(s.label && s.label !== 'Kontostand' ? s.label : 'Umsatz'))
    const num = c.el('div', null, '', scr, `margin-top:${M.f(u0 * 1.5, 1)}px;font-weight:800;letter-spacing:-.03em;font-size:${M.f(u0 * 10.5, 1)}px;line-height:1.05;font-variant-numeric:tabular-nums;white-space:nowrap`)
    // a percentage only where the start value is real (from 0 it reads as nonsense, see the badge rule below)
    const pill = c.el('div', null, v0 >= 1 && v1 > v0 ? '+' + Math.round(((v1 - v0) / v0) * 100) + ' %' : 'Heute', scr, `align-self:flex-start;margin-top:${M.f(u0 * 3, 1)}px;padding:${M.f(u0 * 0.8, 1)}px ${M.f(u0 * 2.2, 1)}px;border-radius:${M.f(u0 * 1.5, 1)}px;background:rgba(232,176,74,.16);color:${gold};font-weight:700;font-size:${M.f(u0 * 3.2, 1)}px;opacity:0`)
    // the chart: a rising gold line with a soft gold area under it, drawn while the number counts
    const cw = pw - u0 * 12
    const ch = u0 * 46
    const pts = [0.95, 0.9, 0.92, 0.8, 0.83, 0.7, 0.74, 0.55, 0.6, 0.38, 0.3, 0.08].map((y, i, arr) => [M.f((i / (arr.length - 1)) * cw, 1), M.f(y * ch, 1)])
    const d = 'M' + pts.map((p) => p.join(',')).join(' L')
    const gid = 'phg' + Math.floor(rnd() * 1e6)
    const svg = c.el('div', null, `<svg width="${M.f(cw, 1)}" height="${M.f(ch, 1)}" viewBox="0 0 ${M.f(cw, 1)} ${M.f(ch, 1)}" style="overflow:visible"><defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${gold}" stop-opacity=".35"/><stop offset="1" stop-color="${gold}" stop-opacity="0"/></linearGradient></defs><path class="ar" d="${d} L${M.f(cw, 1)},${M.f(ch, 1)} L0,${M.f(ch, 1)} Z" fill="url(#${gid})" opacity="0"/><path class="ln" d="${d}" fill="none" stroke="${gold}" stroke-width="${M.f(u0 * 0.9, 2)}" stroke-linecap="round" stroke-linejoin="round" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"/></svg>`, scr, `margin-top:${M.f(u0 * 8, 1)}px`)
    const ln = svg.querySelector('.ln')
    const ar = svg.querySelector('.ar')
    const rows = c.el('div', null, null, scr, `margin-top:auto;display:flex;flex-direction:column;gap:${M.f(u0 * 2.4, 1)}px`)
    for (let i = 0; i < 3; i++) {
      const row = c.el('div', null, null, rows, `display:flex;align-items:center;gap:${M.f(u0 * 2.5, 1)}px;padding:${M.f(u0 * 2.6, 1)}px;border-radius:${M.f(u0 * 3, 1)}px;background:rgba(255,255,255,.045)`)
      c.el('div', null, null, row, `width:${M.f(u0 * 7, 1)}px;height:${M.f(u0 * 7, 1)}px;border-radius:${M.f(u0 * 2, 1)}px;background:rgba(255,255,255,.08)`)
      const col = c.el('div', null, null, row, `flex:1;display:flex;flex-direction:column;gap:${M.f(u0 * 1.2, 1)}px`)
      c.el('div', null, null, col, `width:${45 + i * 9}%;height:${M.f(u0 * 1.8, 1)}px;border-radius:9px;background:rgba(255,255,255,.22)`)
      c.el('div', null, null, col, `width:${28 + i * 6}%;height:${M.f(u0 * 1.4, 1)}px;border-radius:9px;background:rgba(255,255,255,.1)`)
      c.el('div', null, null, row, `width:${M.f(u0 * 11, 1)}px;height:${M.f(u0 * 3.6, 1)}px;border-radius:${M.f(u0 * 1.2, 1)}px;background:${gold};opacity:.85`)
    }
    // the push beside the phone (white card, gold icon)
    const push = c.el('div', null, null, stage, `position:absolute;left:${Math.round(Math.min(W * 0.47 + pw * 0.38, W * 0.97 - u0 * 72))}px;top:${Math.round(H * 0.5 - ph * 0.3)}px;display:flex;align-items:center;gap:${M.f(u0 * 1.5 * 3, 1)}px;padding:${M.f(u0 * 1.5 * 3.2, 1)}px ${M.f(u0 * 1.5 * 5.5, 1)}px ${M.f(u0 * 1.5 * 3.2, 1)}px ${M.f(u0 * 1.5 * 3.2, 1)}px;border-radius:${M.f(u0 * 1.5 * 4.5, 1)}px;background:rgba(250,248,243,.97);box-shadow:0 ${M.f(u0 * 1.5 * 2, 1)}px ${M.f(u0 * 1.5 * 4, 1)}px rgba(0,0,0,.25),0 ${M.f(u0 * 1.5 * 8, 1)}px ${M.f(u0 * 1.5 * 20, 1)}px rgba(0,0,0,.5);font-family:'NInter',sans-serif;white-space:nowrap;opacity:0;transform-origin:0 50%`)
    c.el('div', null, M.icon ? M.icon('check', Math.round(u0 * 1.5 * 5), '#141414') : '', push, `flex:none;width:${M.f(u0 * 1.5 * 9, 1)}px;height:${M.f(u0 * 1.5 * 9, 1)}px;border-radius:${M.f(u0 * 1.5 * 2.4, 1)}px;background:${gold};display:flex;align-items:center;justify-content:center`)
    const pcol = c.el('div', null, null, push, 'display:flex;flex-direction:column')
    c.el('div', null, M.esc(s.title || 'Neuer Verkauf'), pcol, `font-weight:700;font-size:${M.f(u0 * 1.5 * 4.2, 1)}px;color:#141414`)
    c.el('div', null, 'gerade eben', pcol, `font-weight:500;font-size:${M.f(u0 * 1.5 * 3.2, 1)}px;color:rgba(20,20,20,.55)`)

    return (t, local) => {
      const u = local
      const a = M.clamp(u / 0.35)
      const b = M.clamp((u - (dur - 0.25)) / 0.25)
      stage.style.opacity = M.f(Math.min(1, a / 0.6) * (1 - b), 3)
      // the phone turns a little further over the whole insert (the reference's slow orbit), rising in at the start
      const q = M.clamp(u / dur)
      const ry = -30 + 14 * q
      const rx = 9 - 4 * q
      const rise = (1 - (1 - a) ** 3) * 1
      wrap.style.transform = `perspective(${M.f(W * 2.2, 0)}px) translate3d(0,${M.f((1 - rise) * H * 0.06, 1)}px,0) rotateY(${M.f(ry, 2)}deg) rotateX(${M.f(rx, 2)}deg) rotateZ(${M.f(2 - 1.5 * q, 2)}deg) scale(${M.f(0.94 + 0.06 * q, 4)})`
      glare.style.transform = `translateX(${M.f((q - 0.5) * pw * 0.6, 1)}px)`
      // the value
      const p = M.clamp((u - tc) / Math.max(0.05, te - tc))
      const v = u >= te ? v1 : v0 + (v1 - v0) * M.ioc(p)
      num.innerHTML = M.esc(fmt(v, dec)) + `<span style="font-size:.62em;margin-left:.12em">€</span>`
      ln.setAttribute('stroke-dashoffset', M.f(1 - M.ioc(M.clamp((u - tc) / Math.max(0.3, te - tc))), 4))
      ar.setAttribute('opacity', M.f(M.clamp((u - tc) / Math.max(0.3, te - tc)), 3))
      const land = M.clamp((u - te) / 0.25)
      pill.style.opacity = M.f(land, 3)
      num.style.transform = u >= te ? `scale(${M.f(1 + 0.05 * (1 - land), 4)})` : 'none'
      num.style.color = u >= te ? gold : '#fff' // lands in gold, as in the reference
      num.style.transformOrigin = '0 70%'
      // the push pops in just after the number lands
      const pa = M.clamp((u - te - 0.15) / 0.35)
      push.style.opacity = M.f(Math.min(1, pa / 0.25), 3)
      push.style.transform = `translateX(${M.f((1 - pa) * W * 0.04, 1)}px) scale(${M.f(0.6 + 0.4 * backOut(pa), 4)})`
      // coins drift and turn
      for (const k of coins) {
        const x = k.x * W + Math.sin(u * 0.7 + k.ph) * W * 0.012 * (k.depth + 1) - (q - 0.5) * W * 0.04 * (k.depth - 1)
        const y = k.y * H - u * k.sp * H * 0.012 + Math.cos(u * 0.9 + k.ph) * H * 0.006
        const turn = Math.abs(Math.cos(u * 1.1 + k.ph))
        k.el.style.transform = `translate(${M.f(x - k.size / 2, 1)}px,${M.f(y - k.size / 2, 1)}px) rotate(${M.f(k.rot + u * 20, 1)}deg) scaleX(${M.f(0.35 + 0.65 * turn, 3)})`
      }
    }
  }

  reg('moneyShow', (s, c) => {
    if ((s.box || 'card') === 'phone') return phoneShow(s, c)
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
