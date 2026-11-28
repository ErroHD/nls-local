/* House effects (REFERENZEN §0b, Erik's proven inserts, see docs/video-style/erik-overlay.py):
   balanceCard, slotNumber, bigTitle, checklist, chips, stamp, commentCard, wordPop, barCompare,
   splitLabels, plus stackTitle and strikeTitle. Field names follow erik-EFFEKTE.md; per-item times
   are absolute output seconds (`t`). Tuples like ["Produkt", 41.04, false] are accepted too.
   Portrait default: one focus point at y 0.45-0.50 directly above the captions (0.68). */
;(function () {
  const { reg } = window.SC
  const SEM = M.SEM
  const num = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d)
  /** Erik colours: [34,197,94] green, [239,68,68] red, else white; returns a text-safe colour */
  const colOf = (v, fallback = '#ffffff') => {
    if (v == null) return fallback
    if (Array.isArray(v)) {
      const [r, g, b] = v
      if (g > 150 && r < 120) return SEM.green
      if (r > 200 && g < 120) return SEM.redText
      return `rgb(${r},${g},${b})`
    }
    if (v === 'green') return SEM.green
    if (v === 'red') return SEM.redText
    if (v === 'white') return '#ffffff'
    return String(v)
  }
  const items = (arr, keys) =>
    (arr || [])
      .map((it) => (Array.isArray(it) ? Object.fromEntries(keys.map((k, i) => [k, it[i]])) : typeof it === 'string' ? { [keys[0]]: it } : it))
      .filter(Boolean)
  /** anchor: portrait y from s.y (default 0.47) at axis x 495, landscape the band box */
  const at = (s, c) => {
    if (c.portrait && !['top', 'lower'].includes(s.band)) return { left: 495, top: Math.round(c.H * num(s.y, 0.47)) }
    return {}
  }
  const LBL = (px, col) => `font-family:'NInter',system-ui,sans-serif;font-weight:800;font-variation-settings:'opsz' 28;letter-spacing:.01em;font-size:${px}px;color:${col};`
  const BLACK = (px, col) => `font-family:'NInter',system-ui,sans-serif;font-weight:900;font-variation-settings:'opsz' 32;letter-spacing:-.025em;font-size:${px}px;color:${col};line-height:1;`
  const darkCard = (c) => (c.pal.dark ? c.pal.card : SEM.card)

  // BalanceCard: shows v0, counts to v1 between t_count and t_end, turns green, badge springs in
  reg('balanceCard', (s, c) => {
    c.out = 0.12
    const v0 = num(s.v0, 0), v1 = num(s.v1, v0)
    const tc = num(s.t_count ?? s.tCount, s.start + (s.end - s.start) * 0.35)
    const te = Math.max(tc + 0.3, num(s.t_end ?? s.tEnd, tc + 0.9))
    const g = c.group({ ...at(s, c), lift: false })
    const card = c.el('div', 'card', null, g, `box-sizing:border-box;min-width:640px;padding:36px 44px 40px;border-radius:36px;background:${darkCard(c)};display:flex;flex-direction:column;gap:14px`)
    const labs = c.el('div', null, null, card, 'display:grid;overflow:hidden;padding-bottom:.1em')
    const l0 = c.el('div', null, M.esc(M.clean(s.label0 ?? 'KONTOSTAND')), labs, LBL(36, SEM.cardMuted) + 'grid-area:1/1;text-transform:uppercase')
    const l1 = c.el('div', null, M.esc(M.clean(s.label1 ?? '')), labs, LBL(36, SEM.cardMuted) + 'grid-area:1/1;text-transform:uppercase')
    l0.setAttribute('data-txt', '')
    const val = c.el('div', 'tab', M.esc(M.money(v1)), card, BLACK(100, '#ffffff') + 'transform-origin:0 70%')
    val.setAttribute('data-txt', '')
    c.fit(val, Math.min(c.box.w, 900) - 88, 100, 56)
    val.style.minWidth = val.offsetWidth + 'px'
    let badge = null
    if (s.badge) {
      badge = c.el('div', null, M.esc(M.clean(s.badge)), g, BLACK(48, SEM.greenInk) + `position:absolute;right:34px;top:-30px;padding:10px 22px 12px;border-radius:32px;background:${SEM.green}`)
      badge.setAttribute('data-txt', '')
    }
    return (t, lt, x) => {
      const pop = M.clamp(M.spring(t, s.start, M.POP), 0, 1.2)
      M.tf(card, `scale(${M.f(0.55 + 0.45 * pop, 4)})`)
      M.op(g, Math.min(1, lt / 0.12) * (1 - x))
      const p = M.ioc(M.p(t, tc, te - tc))
      val.textContent = M.money(v0 + (v1 - v0) * p)
      const green = M.p(t, te, 0.1)
      val.style.color = M.mix('#ffffff', SEM.green, green)
      const punch = t >= te ? 1 + 0.12 * Math.max(0, 1 - (t - te) / 0.25) : 1
      M.tf(val, `scale(${M.f(punch, 4)})`)
      const sw = M.ein(M.p(t, tc, 0.22))
      M.tf(l0, `translateY(${M.f(-sw * 110)}%)`)
      M.tf(l1, `translateY(${M.f((1 - sw) * 110)}%)`)
      if (badge) {
        const b = M.clamp(M.spring(t, te, M.POP), 0, 1.25)
        M.tf(badge, `scale(${M.f(b, 4)}) rotate(${M.f(-6 * b)}deg)`)
        M.op(badge, Math.min(1, b * 3))
      }
    }
  })

  // SlotNumber: digits spin like a slot machine and lock left to right from lock0, every lock_dt
  reg('slotNumber', (s, c) => {
    c.out = 0.12
    const text = M.clean(s.text || '0')
    const lock0 = num(s.lock0, s.start + 0.6)
    const dt = num(s.lock_dt ?? s.lockDt, 0.15)
    const endCol = colOf(s.col_end ?? s.colEnd, SEM.green)
    const g = c.group(at(s, c))
    const wrap = c.el('div', null, null, g, 'display:flex;flex-direction:column;align-items:center;gap:16px')
    const node = c.el('div', 'tab', null, wrap, c.num(`font-size:${num(s.size, 170)}px;color:#ffffff;display:flex;align-items:baseline`))
    node.setAttribute('data-txt', '')
    node.textContent = text
    c.fit(node, c.box.w, num(s.size, 170), 80, c.box.h * 0.6)
    const cols = window.SC.digitRow(c, node, text).map((cc) => ({ ...cc, lt: lock0 + dt * cc.i, phase: cc.i * 0.37 + c.rand() }))
    const done = lock0 + dt * Math.max(0, cols.length - 1)
    let sub = null
    if (s.sub) {
      sub = c.el('div', null, M.esc(M.clean(s.sub)), wrap, LBL(54, '#ffffff'))
      sub.setAttribute('data-txt', '')
    }
    return (t, lt, x) => {
      const pin = M.ein(M.p(lt, 0, 0.16))
      M.op(wrap, Math.min(1, pin * 1.5) * (1 - x))
      M.tf(wrap, `scale(${M.f(0.92 + 0.08 * pin, 4)})`)
      cols.forEach((cc) => {
        let pos
        if (t < cc.lt) { const v = t * 22 + cc.phase * 10; pos = (Math.floor(v) % 10) + ((v % 1) - 0.5) * 0.22 }
        else pos = cc.d - 0.22 * (1 - M.ein(M.p(t, cc.lt, 0.14)))
        if (pos < 0) pos += 10
        M.tf(cc.strip, `translateY(${M.f(-pos * 1.3, 3)}em)`)
      })
      node.style.color = M.mix('#ffffff', endCol.startsWith('#') ? endCol : '#ffffff', M.p(t, done, 0.1))
      const punch = t >= done ? 1 + 0.08 * Math.max(0, 1 - (t - done) / 0.2) : 1
      node.style.scale = M.f(punch, 4)
      if (sub) { const q = M.ein(M.p(t, done, 0.2)); M.op(sub, q); M.tf(sub, `translateY(${M.f((1 - q) * 14)}px)`) }
    }
  })

  // BigTitle: a big number or claim pops (back ease 250 ms), sub follows, optional punch
  reg('bigTitle', (s, c) => {
    c.out = 0.12
    const col = colOf(s.col, '#ffffff')
    const g = c.group(at(s, c))
    const wrap = c.el('div', null, null, g, 'display:flex;flex-direction:column;align-items:center;gap:18px')
    const node = c.el('div', 'tab', M.esc(M.clean(s.text || '')), wrap, c.num(`font-size:${num(s.size, 150)}px;color:${col};${c.fs.display.upper ? 'text-transform:uppercase;' : ''}`))
    node.setAttribute('data-txt', '')
    c.fit(node, c.box.w, num(s.size, 150), 70, c.box.h * 0.55)
    let sub = null
    if (s.sub) {
      sub = c.el('div', null, M.esc(M.clean(s.sub)), wrap, LBL(54, '#ffffff') + 'text-transform:uppercase')
      sub.setAttribute('data-txt', '')
      c.fit(sub, c.box.w, 54, 36)
    }
    const punch = s.punch != null ? num(s.punch) : null
    return (t, lt, x) => {
      let sc = M.back(M.p(lt, 0, 0.25))
      if (punch != null && t >= punch) sc *= 1 + 0.15 * Math.max(0, 1 - (t - punch) / 0.2)
      M.tf(node, `scale(${M.f(Math.max(0, sc), 4)})`)
      M.op(wrap, Math.min(1, lt / 0.12) * (1 - x))
      if (sub) M.op(sub, M.ein(M.p(lt, 0.25, 0.2)))
    }
  })

  // Checklist: rows slide in at their times, red cross or green tick
  reg('checklist', (s, c) => {
    c.out = 0.12
    const rows = items(s.items, ['text', 't', 'ok']).slice(0, 5)
    const g = c.group({ ...at(s, c), lift: false })
    const wrap = c.el('div', null, null, g, 'display:flex;flex-direction:column;gap:20px')
    const els = rows.map((r) => {
      const row = c.el('div', 'card', null, wrap, `display:flex;align-items:center;gap:28px;height:96px;box-sizing:border-box;padding:0 40px 0 20px;border-radius:24px;background:${SEM.paper}`)
      const ic = c.el('div', null, M.icon(r.ok ? 'check' : 'x', 40, r.ok ? SEM.greenInk : '#ffffff', 4), row, `flex:none;width:62px;height:62px;border-radius:50%;display:grid;place-items:center;background:${r.ok ? SEM.green : SEM.redFill}`)
      const tx = c.el('div', null, M.esc(M.clean(r.text).toUpperCase()), row, BLACK(54, SEM.paperInk) + 'letter-spacing:-.01em')
      tx.setAttribute('data-txt', '')
      c.fit(tx, Math.min(c.box.w, 760) - 150, 54, 36)
      return { row, ic, t: num(r.t, s.start) }
    })
    const wmax = Math.max(560, ...els.map((e) => e.row.offsetWidth))
    els.forEach((e) => (e.row.style.width = Math.min(c.box.w, wmax) + 'px'))
    return (t, lt, x) => {
      els.forEach((e) => {
        const p = M.back(M.p(t, e.t, 0.2))
        e.row.style.visibility = t >= e.t - 0.02 ? '' : 'hidden'
        M.tf(e.row, `translateX(${M.f((1 - M.clamp(p)) * -80)}px)`)
        M.op(e.row, M.clamp(M.p(t, e.t - 0.02, 0.08)))
        M.tf(e.ic, `scale(${M.f(M.clamp(M.spring(t, e.t + 0.08, M.POP), 0, 1.25), 4)})`)
      })
      M.op(wrap, 1 - x)
    }
  })

  // Chips: chips pop in one by one, a red line strikes them, a label lands (green by default)
  reg('chips', (s, c) => {
    c.out = 0.12
    const list = items(s.items, ['text', 't'])
    const strike = s.strike != null ? num(s.strike) : null
    const g = c.group(at(s, c))
    const wrap = c.el('div', null, null, g, 'display:flex;flex-direction:column;align-items:center;gap:22px')
    const flow = c.el('div', null, null, wrap, `display:flex;flex-wrap:wrap;justify-content:center;gap:18px 16px;max-width:${Math.min(720, c.box.w)}px;white-space:normal`)
    const els = list.map((it) => {
      const chip = c.el('div', null, null, flow, `position:relative;height:80px;box-sizing:border-box;padding:0 26px;border-radius:40px;background:rgba(15,15,18,.9);display:flex;align-items:center`)
      const tx = c.el('span', null, M.esc(M.clean(it.text).toUpperCase()), chip, LBL(44, '#ffffff') + 'white-space:nowrap')
      tx.setAttribute('data-txt', '')
      const line = c.el('div', null, null, chip, `position:absolute;left:14px;right:14px;top:50%;height:7px;margin-top:-3px;border-radius:4px;background:${SEM.red};transform-origin:0 50%;transform:scaleX(0)`)
      return { chip, line, t: num(it.t, s.start) }
    })
    let label = null
    if (s.label) {
      label = c.el('div', null, M.esc(M.clean(s.label)), wrap, BLACK(56, colOf(s.label_col ?? s.labelCol, SEM.green)) + 'text-transform:uppercase')
      label.setAttribute('data-txt', '')
      c.fit(label, c.box.w, 56, 36)
    }
    return (t, lt, x) => {
      els.forEach((e, k) => {
        const p = M.back(M.p(t, e.t, 0.2))
        M.op(e.chip, M.clamp(M.p(t, e.t, 0.06)))
        M.tf(e.chip, `translateY(${M.f((1 - M.clamp(p)) * 24)}px) scale(${M.f(0.9 + 0.1 * p, 4)})`)
        if (strike != null) M.tf(e.line, `scaleX(${M.f(M.ein(M.p(t, strike + k * 0.04, 0.25)), 4)})`)
      })
      if (label) {
        const q = strike != null ? M.back(M.p(t, strike + 0.15, 0.2)) : 0
        M.op(label, M.clamp(q * 2))
        M.tf(label, `translateY(${M.f((1 - M.clamp(q)) * 20)}px) scale(${M.f(Math.max(0, q), 4)})`)
      }
      M.op(wrap, 1 - x)
    }
  })

  // Stamp: rubber stamp slams down (2.2 -> 1 in 130 ms), rotated, with a short impact shake
  reg('stamp', (s, c) => {
    c.out = 0.12
    const g = c.group(at(s, c))
    const red = SEM.redText // #ff6b6b: 6.7:1, Lc 49 on dark, stamp text is large
    const st = c.el('div', null, null, g, `display:flex;flex-direction:column;align-items:center;gap:6px;padding:26px 48px 30px;border:12px solid ${red};border-radius:24px;background:rgba(0,0,0,.36)`)
    const tx = c.el('div', null, M.esc(M.clean(s.text || 'SCAM').toUpperCase()), st, BLACK(96, red) + 'letter-spacing:.02em')
    tx.setAttribute('data-txt', '')
    c.fit(tx, Math.min(c.box.w, 720) - 140, 96, 56)
    if (s.sub) {
      const sb = c.el('div', null, M.esc(M.clean(s.sub)), st, LBL(42, '#ffffff'))
      sb.setAttribute('data-txt', '')
    }
    const ang = num(s.ang, -8)
    return (t, lt, x) => {
      const p = M.eo(M.p(lt, 0, 0.13))
      const sc = 2.2 - 1.2 * p
      const sh = lt > 0.13 ? Math.max(0, 1 - (lt - 0.13) / 0.14) : 0
      const dx = Math.sin(lt * 140) * 7 * sh, dy = Math.cos(lt * 120) * 5 * sh
      M.tf(st, `translate(${M.f(dx)}px,${M.f(dy)}px) rotate(${ang}deg) scale(${M.f(sc, 4)})`)
      M.op(st, Math.min(1, lt / 0.06) * (1 - x))
    }
  })

  // CommentCard: generic comment bubbles (no real names) slide in from the left
  reg('commentCard', (s, c) => {
    c.out = 0.12
    const list = items(s.items, ['user', 'text', 't']).slice(0, 3)
    const left = c.portrait ? 110 : c.box.x0
    const g = c.group({ ...at(s, c), align: 'left', left, lift: false })
    const wrap = c.el('div', null, null, g, 'display:flex;flex-direction:column;gap:20px;align-items:flex-start')
    const els = list.map((it) => {
      const card = c.el('div', 'card', null, wrap, `display:flex;align-items:center;gap:22px;box-sizing:border-box;padding:22px 40px 24px 22px;border-radius:30px;background:${SEM.paper}`)
      const user = M.clean(it.user || 'Kommentar')
      c.el('div', null, M.esc(user[0].toUpperCase()), card, BLACK(34, '#ffffff') + 'flex:none;width:68px;height:68px;border-radius:50%;background:#78788a;display:grid;place-items:center')
      const col = c.el('div', null, null, card, `display:flex;flex-direction:column;gap:6px;max-width:${Math.min(c.box.w, 760) - 160}px;white-space:normal`)
      const u = c.el('div', null, M.esc(user), col, LBL(34, SEM.paperMuted) + 'font-weight:700')
      const tx = c.el('div', null, M.esc(M.clean(it.text)), col, BLACK(44, SEM.paperInk) + 'letter-spacing:-.015em;line-height:1.1')
      u.setAttribute('data-txt', '')
      tx.setAttribute('data-txt', '')
      c.fit(tx, Math.min(c.box.w, 760) - 160, 44, 36)
      return { card, t: num(it.t, s.start) }
    })
    return (t, lt, x) => {
      els.forEach((e) => {
        const p = M.back(M.p(t, e.t, 0.22))
        e.card.style.visibility = t >= e.t ? '' : 'hidden'
        M.tf(e.card, `translateX(${M.f((1 - M.clamp(p)) * -120)}px)`)
        M.op(e.card, M.clamp(M.p(t, e.t, 0.08)))
      })
      M.op(wrap, 1 - x)
    }
  })

  // WordPop: one big word after another, punch-in on each change (Anton in the original)
  reg('wordPop', (s, c) => {
    c.out = 0.1
    const src = s.words && s.words.length ? s.words : s.items || []
    const n0 = Math.max(1, src.length)
    const ws = items(src.map((w, k) => (typeof w === 'string' ? { text: w, t: s.start + (k * (s.end - s.start)) / n0 } : w)), ['text', 't'])
      .map((w, k) => ({ text: M.clean(w.text), t: num(w.t, s.start + (k * (s.end - s.start)) / n0) }))
    const g = c.group(at(s, c))
    const slot = c.el('div', null, null, g, 'display:grid;place-items:center')
    const accent = new Set(s.accent || [])
    const els = ws.map((w, k) => {
      const n = c.el('div', null, M.esc(w.text.toUpperCase()), slot, `grid-area:1/1;font-family:'NAnton',sans-serif;font-weight:400;letter-spacing:.005em;line-height:1;color:${accent.has(k) ? c.acc : '#ffffff'}`)
      n.setAttribute('data-txt', '')
      c.fit(n, c.box.w * 0.88, num(s.size, 170), 70, c.box.h * 0.5) // room for the punch-in
      return n
    })
    return (t, lt, x) => {
      let cur = -1
      ws.forEach((w, k) => { if (t >= w.t) cur = k })
      els.forEach((n, k) => {
        n.style.visibility = k === cur ? '' : 'hidden'
        if (k === cur) M.tf(n, `scale(${M.f(1.14 - 0.14 * M.eo(M.p(t, ws[k].t, 0.12)), 4)})`)
      })
      M.op(slot, 1 - x)
    }
  })

  // BarCompare: before (small, grey) vs now (tall, green); bars grow from the base in 450 ms
  reg('barCompare', (s, c) => {
    c.out = 0.12
    const ta = num(s.t_a ?? s.tA, s.start + 0.1), tb = num(s.t_b ?? s.tB, s.start + 0.5)
    const ratio = M.clamp(num(s.ratio, 0.1), 0.04, 1)
    const g = c.group({ ...at(s, c), lift: false })
    const panel = c.el('div', 'card', null, g, `width:660px;height:560px;border-radius:36px;background:rgba(15,15,18,.86);position:relative`)
    const maxh = 330, base = 440, bw = 180
    const bars = [
      { lab: s.l0 ?? 'VORHER', val: s.v0txt ?? '', t: ta, h: maxh * ratio, col: '#96969f', x: 110 },
      { lab: s.l1 ?? 'HEUTE', val: s.v1txt ?? '', t: tb, h: maxh, col: SEM.green, x: 370 },
    ].map((b) => {
      const bar = c.el('div', null, null, panel, `position:absolute;left:${b.x}px;top:${base - b.h}px;width:${bw}px;height:${b.h}px;border-radius:16px;background:${b.col};transform-origin:50% 100%`)
      const lab = c.el('div', null, M.esc(M.clean(b.lab).toUpperCase()), panel, LBL(34, '#dcdce6') + `position:absolute;left:${b.x + bw / 2}px;top:${base + 22}px;transform:translateX(-50%);white-space:nowrap`)
      const val = c.el('div', 'tab', M.esc(M.clean(b.val)), panel, BLACK(46, '#ffffff') + `position:absolute;left:${b.x + bw / 2}px;top:${base - b.h - 66}px;white-space:nowrap`)
      lab.setAttribute('data-txt', '')
      val.setAttribute('data-txt', '')
      return { ...b, bar, lab, val }
    })
    return (t, lt, x) => {
      const pin = M.ein(M.p(lt, 0, 0.2))
      M.op(panel, Math.min(1, pin * 1.5) * (1 - x))
      M.tf(panel, `translateY(${M.f((1 - pin) * 30)}px)`)
      bars.forEach((b) => {
        const p = M.ein(M.p(t, b.t, 0.45))
        M.tf(b.bar, `scaleY(${M.f(Math.max(0.02, p), 4)})`)
        b.bar.style.visibility = t >= b.t ? '' : 'hidden'
        M.op(b.lab, M.p(t, b.t, 0.12))
        const vy = (1 - p) * b.h
        M.tf(b.val, `translate(-50%,${M.f(vy)}px)`)
        M.op(b.val, M.p(p, 0.6, 0.3))
      })
    }
  })

  // SplitLabels: FRÜHER / HEUTE for a split frame, divider + two labels growing out
  reg('splitLabels', (s, c) => {
    c.out = 0.12
    const tb = num(s.t_bottom ?? s.tBottom, s.start)
    const wrap = c.el('div', 'bg', null, c.root, 'filter:drop-shadow(0 2px 2px rgba(0,0,0,.3)) drop-shadow(0 8px 18px rgba(0,0,0,.3))')
    const vertical = !c.portrait
    const line = c.el('div', null, null, wrap, vertical ? `position:absolute;left:${c.W / 2 - 4}px;top:0;width:8px;height:100%;background:#fff;transform-origin:50% 0` : `position:absolute;left:0;top:${c.H / 2 - 4}px;height:8px;width:100%;background:#fff;transform-origin:0 50%`)
    const mk = (txt, fill, ink, cx, cy) => {
      const a = c.el('div', 'anchor', null, wrap, `left:${cx}px;top:${cy}px`)
      const p = c.el('div', 'grp', null, a, `height:88px;padding:0 34px;border-radius:22px;display:flex;align-items:center;background:${fill}`)
      const tx = c.el('span', null, M.esc(M.clean(txt).toUpperCase()), p, BLACK(56, ink) + 'letter-spacing:.01em')
      tx.setAttribute('data-txt', '')
      return { p, tx }
    }
    const top = vertical ? mk(s.top ?? 'FRÜHER', SEM.redFill, '#ffffff', c.W / 4, c.H * 0.2) : mk(s.top ?? 'FRÜHER', SEM.redFill, '#ffffff', 495, c.H / 2 - 86)
    const bot = vertical ? mk(s.bottom ?? 'HEUTE', SEM.green, SEM.greenInk, (c.W * 3) / 4, c.H * 0.2) : mk(s.bottom ?? 'HEUTE', SEM.green, SEM.greenInk, 495, c.H / 2 + 86)
    return (t, lt, x) => {
      M.tf(line, vertical ? `scaleY(${M.f(M.ein(M.p(lt, 0, 0.25)), 4)})` : `scaleX(${M.f(M.ein(M.p(lt, 0, 0.25)), 4)})`)
      ;[[top, s.start], [bot, tb]].forEach(([o, t0]) => {
        const p = M.back(M.p(t, t0, 0.2))
        o.p.style.clipPath = `inset(0 ${M.f((1 - M.clamp(p)) * 100)}% 0 0 round 22px)`
        M.op(o.tx, M.p(p, 0.6, 0.3))
        o.p.style.visibility = t >= t0 ? '' : 'hidden'
      })
      M.op(wrap, 1 - x)
    }
  })

  // StackTitle: lines stack in one after another (MARKETING / VERTRIEB)
  reg('stackTitle', (s, c) => {
    c.out = 0.12
    const lines = items(s.lines, ['text', 't']).map((l, k) => (typeof l === 'string' ? { text: l, t: s.start + k * 0.25 } : l))
    const g = c.group(at(s, c))
    const wrap = c.el('div', null, null, g, 'display:flex;flex-direction:column;align-items:center;gap:6px')
    const els = lines.map((l) => {
      const n = c.el('div', null, M.esc(M.clean(l.text).toUpperCase()), wrap, `font-family:'NAnton',sans-serif;line-height:1;color:#fff`)
      n.setAttribute('data-txt', '')
      return { n, t: num(l.t, s.start) }
    })
    const size = Math.min(...els.map((e) => c.fit(e.n, c.box.w, num(s.size, 120), 60, (c.box.h * 0.9) / Math.max(1, els.length))))
    els.forEach((e) => (e.n.style.fontSize = size + 'px'))
    return (t, lt, x) => {
      els.forEach((e) => {
        const p = M.ein(M.p(t, e.t, 0.18))
        M.op(e.n, p)
        M.tf(e.n, `translateX(${M.f(-(1 - p) * 140)}px)`)
      })
      M.op(wrap, 1 - x)
    }
  })

  // StrikeTitle: huge title pops, a red bar slashes through it (anti-hook)
  reg('strikeTitle', (s, c) => {
    c.out = 0.12
    const tStrike = num(s.strike, s.start + (s.end - s.start) * 0.5)
    const g = c.group(at(s, c))
    const wrap = c.el('div', null, null, g, 'display:flex;flex-direction:column;align-items:center;gap:22px')
    const node = c.el('div', null, M.esc(M.clean(s.text || '')), wrap, c.num(`position:relative;font-size:${num(s.size, 150)}px;color:#fff;${c.fs.display.upper ? 'text-transform:uppercase;' : ''}`))
    node.setAttribute('data-txt', '')
    const size = c.fit(node, c.box.w * 0.9, num(s.size, 150), 64)
    const bar = c.el('div', null, null, node, `position:absolute;left:-6%;right:-6%;top:50%;height:${Math.max(8, Math.round(size * 0.13))}px;border-radius:8px;background:${SEM.red};transform-origin:0 50%;transform:rotate(-6deg) scaleX(0)`)
    let sub = null
    if (s.sub) { sub = c.el('div', null, M.esc(M.clean(s.sub)), wrap, LBL(50, '#ffffff')); sub.setAttribute('data-txt', '') }
    return (t, lt, x) => {
      let sc = M.back(M.p(lt, 0, 0.22))
      if (t >= tStrike) sc *= 1 - 0.06 * Math.max(0, 1 - (t - tStrike) / 0.15)
      M.tf(node, `scale(${M.f(Math.max(0, sc), 4)})`)
      node.style.color = t >= tStrike ? '#e1e1e1' : '#ffffff'
      M.tf(bar, `rotate(-6deg) scaleX(${M.f(M.eo(M.p(t, tStrike, 0.14)), 4)})`)
      if (sub) M.op(sub, M.ein(M.p(lt, 0.2, 0.2)))
      M.op(wrap, Math.min(1, lt / 0.1) * (1 - x))
    }
  })
})()
