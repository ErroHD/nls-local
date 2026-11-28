/* Data and UI scenes: count (S5), pill (S6), message (S7), list (S8), progress (S15),
   lowerThird (S14), endCard (S16). Numbers are tabular, counters ease in-out cubic. */
;(function () {
  const { reg } = window.SC
  const isMoney = (s) => /€|euro/i.test(String(s || ''))

  /** odometer row: every digit is a 1.3em window with a vertical strip, separators share the box so
      nothing shifts; a small € sits on the same baseline. Returns the digit columns. */
  window.SC.digitRow = (c, node, text, cycles = () => 0) => {
    node.textContent = ''
    node.style.display = 'flex'
    node.style.alignItems = 'flex-start'
    node.style.margin = '-.15em 0'
    const cols = []
    let di = 0
    const nd = [...text].filter((ch) => /\d/.test(ch)).length
    for (const ch of text) {
      if (/\d/.test(ch)) {
        const cyc = cycles(di, nd)
        const box = c.el('span', null, null, node, 'display:inline-block;height:1.3em;overflow:hidden;-webkit-mask-image:linear-gradient(transparent,#000 16%,#000 84%,transparent);mask-image:linear-gradient(transparent,#000 16%,#000 84%,transparent)')
        const strip = c.el('span', null, null, box, 'display:flex;flex-direction:column')
        for (let k = 0; k <= 10 * (cyc + 1); k++) c.el('span', null, String(k % 10), strip, 'display:block;height:1.3em;line-height:1.3em;text-align:center')
        cols.push({ strip, d: Number(ch), target: Number(ch) + 10 * cyc, i: di++ })
      } else if (/[€$]/.test(ch)) c.el('span', null, M.esc(ch), node, 'display:inline-block;font-size:.62em;height:2.097em;line-height:2.097em;position:relative;top:.224em;margin-left:.08em')
      else c.el('span', null, ch === ' ' ? '&nbsp;' : M.esc(ch), node, 'display:inline-block;height:1.3em;line-height:1.3em')
    }
    return cols
  }

  // split "5.000 €" into the numeric run and its affixes
  const numParts = (display) => {
    const m = String(display || '').match(/[\d][\d.,]*/)
    if (!m) return { pre: '', num: String(display || ''), post: '' }
    return { pre: display.slice(0, m.index), num: m[0], post: display.slice(m.index + m[0].length) }
  }

  // S5 count: ease (0.6-0.9 s easeInOutCubic) | roll (odometer columns) | stack (rows 250 ms apart)
  reg('count', (s, c) => {
    const v = s.variant || 'ease'
    c.out = 0.12
    c.bg()
    const display = M.clean(s.display || (Number.isFinite(s.value) ? Number(s.value).toLocaleString('de-DE') : ''))
    const money = isMoney(display)
    const endCol = money ? (c.over === 'fullbleed' && !c.pal.dark ? M.SEM.greenOnLight : M.SEM.green) : c.ink
    const g = c.group()
    const col = c.el('div', null, null, g, 'display:flex;flex-direction:column;align-items:center;gap:18px')
    const T0 = 0.16
    const cdur = M.clamp(c.dur - T0 - 0.4 - c.out, 0.6, 0.9)

    if (v === 'stack') {
      const rows = (Array.isArray(s.items) && s.items.length ? s.items : [display]).slice(0, 3)
      const els = rows.map((r, k) => {
        const row = c.el('div', null, null, col, c.num(`font-size:150px;color:${k === rows.length - 1 ? endCol : c.ink}`))
        row.setAttribute('data-txt', '')
        const txt = M.clean(r)
        row.innerHTML = `<span class="m"><span class="i">${/^\+/.test(txt) ? `<span style="color:${c.acc}">+</span>${M.esc(txt.slice(1))}` : M.esc(txt)}</span></span>`
        return row
      })
      const size = Math.min(...els.map((e) => c.fit(e, c.box.w, rows.length > 1 ? 132 : 210, 64, (c.box.h * 0.9) / rows.length)))
      els.forEach((e) => (e.style.fontSize = size + 'px'))
      const step = Math.min(0.25, (c.dur - 0.6) / Math.max(1, rows.length))
      return (t, lt, x) => {
        els.forEach((e, k) => {
          const p = M.ein(M.p(lt, k * step, 0.22))
          M.tf(e.firstChild.firstChild, `translateY(${M.f((1 - p) * 105)}%)`)
        })
        M.op(col, 1 - x)
      }
    }

    const { pre, num, post } = numParts(display)
    const node = c.el('div', null, null, col, c.num(`font-size:220px;color:${c.ink};display:flex;align-items:baseline`))
    node.setAttribute('data-txt', '')
    const preEl = c.el('span', null, M.esc(pre), node)
    const numEl = c.el('span', 'tab', M.esc(num), node, 'display:inline-flex')
    const postEl = c.el('span', null, M.esc(post), node, 'font-size:.62em;margin-left:.04em')
    let label = null
    if (s.text) {
      label = c.el('div', null, M.esc(M.clean(s.text)), col, M.LABEL + `font-size:52px;color:${c.over === 'fullbleed' ? c.pal.ink : '#fff'}`)
      label.setAttribute('data-txt', '')
      c.fit(label, c.box.w, 52, 36)
    }
    c.fit(node, c.box.w, c.portrait ? 210 : 230, 80, c.box.h * 0.62)
    numEl.style.minWidth = numEl.offsetWidth + 'px' // reserve the final width, nothing jumps
    numEl.style.justifyContent = 'flex-end'
    let cols = null
    if (v === 'roll') {
      cols = window.SC.digitRow(c, node, display, (i, nd) => 1 + Math.max(0, nd - 1 - i)) // right columns spin more
    }
    return (t, lt, x) => {
      const pin = M.ein(M.p(lt, 0, 0.2))
      M.tf(node, `translateY(${M.f((1 - pin) * 40)}px)`)
      M.op(col, Math.min(1, pin * 1.6) * (1 - x))
      M.blur(node, (1 - pin) * 6)
      const p = M.ioc(M.p(lt, T0, cdur))
      if (cols) cols.forEach((cc) => M.tf(cc.strip, `translateY(${M.f(-cc.target * p * 1.3, 3)}em)`))
      else numEl.textContent = M.countText(num, Number(s.value ?? Number(num.replace(/\./g, '').replace(',', '.'))), p)
      const done = M.p(lt, T0 + cdur, 0.12)
      node.style.color = M.mix(c.ink === '#ffffff' ? '#ffffff' : c.ink, endCol, done)
      if (label) M.op(label, M.ein(M.p(lt, 0.12, 0.2)))
      const punch = lt >= T0 + cdur ? 1 + 0.06 * Math.max(0, 1 - (lt - T0 - cdur) / 0.2) : 1
      node.style.scale = M.f(punch, 4)
    }
  })

  // S6 pill: one shape grows from a dot into the pill (spring, only on open), content 80 ms later
  reg('pill', (s, c) => {
    c.out = 0.15
    c.bg()
    const g = c.group({ lift: true })
    let text = M.clean(s.text || '')
    const check = /✓|✔/.test(text) || s.variant === 'check'
    const arrow = s.variant === 'arrow'
    text = text.replace(/[✓✔]/g, '').trim()
    const h = c.portrait ? 132 : 140
    const shape = c.el('div', null, null, g, `position:absolute;left:50%;top:50%;height:${h}px;border-radius:${h / 2}px;background:${c.pal.fill};box-shadow:0 1px 2px rgba(0,0,0,.2),0 10px 26px -8px rgba(0,0,0,.35)`)
    const content = c.el('div', null, null, g, `position:relative;display:flex;align-items:center;gap:22px;height:${h}px;padding:0 ${Math.round(h * 0.42)}px;color:${c.pal.fillInk};` + `font-family:'NInter',system-ui,sans-serif;font-weight:750;font-variation-settings:'opsz' 28;letter-spacing:-.01em;font-size:60px`)
    if (check) c.el('span', null, M.icon('check', 54, c.pal.fillInk, 3.2), content)
    const label = c.el('span', null, M.esc(text), content)
    label.setAttribute('data-txt', '')
    if (arrow) c.el('span', null, M.icon('arrow', 52, c.pal.fillInk, 3), content)
    c.fit(content, c.box.w, 60, 40)
    const sw = content.offsetWidth
    return (t, lt, x) => {
      const born = M.clamp(M.spring(t, s.start, M.POP), 0, 1.25)
      const morph = M.spring(t, s.start + 0.06, M.MORPH)
      const w = h + (sw - h) * M.clamp(morph, 0, 1.08) * (1 - x * 0.7)
      shape.style.width = M.f(w) + 'px'
      M.tf(shape, `translate(-50%,-50%) scale(${M.f(born * (1 - x), 4)})`)
      M.op(shape, Math.min(1, lt / 0.06))
      const v = M.ein(M.p(lt, 0.14, 0.2))
      M.op(content, v * (1 - Math.min(1, x * 2)))
      M.blur(content, (1 - v) * 8)
      M.tf(content, `scale(${M.f(0.94 + 0.06 * v, 4)})`)
    }
  })

  // S7 notification card: rises 24 px with a POP spring in 250 ms, own tile, max 2 lines
  reg('message', (s, c) => {
    c.out = 0.15
    c.bg()
    const g = c.group({ lift: false })
    const width = Math.min(c.portrait ? 860 : 760, c.box.w)
    const card = c.el('div', 'card', null, g, `width:${width}px;box-sizing:border-box;padding:30px 34px 34px;border-radius:36px;background:${c.pal.card};display:flex;gap:26px;white-space:normal`)
    c.el('div', null, M.icon('chat', 50, c.pal.fillInk, 2.6), card, `flex:none;width:92px;height:92px;border-radius:24px;background:${c.pal.fill};display:grid;place-items:center`)
    const colEl = c.el('div', null, null, card, 'flex:1;min-width:0;display:flex;flex-direction:column;gap:8px')
    const top = c.el('div', null, null, colEl, M.BODY + `display:flex;justify-content:space-between;font-size:36px;color:${c.pal.muted}`)
    const sub = c.el('span', null, M.esc(M.clean(s.sub || 'Neue Nachricht')), top)
    c.el('span', null, 'jetzt', top)
    const body = c.el('div', null, M.esc(M.clean(s.text || '')), colEl, `font-family:'NInter',system-ui,sans-serif;font-weight:650;font-variation-settings:'opsz' 22;font-size:46px;line-height:1.16;color:${c.pal.cardInk};display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden`)
    sub.setAttribute('data-txt', '')
    body.setAttribute('data-txt', '')
    return (t, lt, x) => {
      const y = M.spring(t, s.start, M.POP)
      M.tf(card, `translateY(${M.f((1 - y) * 24 + x * 10)}px) scale(${M.f(0.96 + 0.04 * M.clamp(y, 0, 1.1), 4)})`)
      M.op(card, Math.min(1, lt / 0.12) * (1 - x))
    }
  })

  // S8 list: cycle (one slot, mask swap) | flash (full frames, hard cuts, payoff holds) | stack (rows 250 ms apart)
  reg('list', (s, c) => {
    const v = s.variant || 'stack'
    const items = (s.items || []).map(M.clean).filter(Boolean).slice(0, v === 'flash' ? 12 : 5)
    const n = Math.max(1, items.length)
    if (v === 'flash') {
      c.out = 0
      const cols = [[c.pal.ground, c.pal.ink], [c.pal.fill, c.pal.fillInk], [c.pal.dark ? '#f4f2ee' : '#0d0d10', c.pal.dark ? '#111114' : '#f4f2ee']]
      const pay = Math.max(0.5, c.dur * 0.36)
      const step = M.clamp((c.dur - pay) / Math.max(1, n - 1), 0.133, 0.2)
      const frames = items.map((it, k) => {
        const [bgc, inkc] = cols[k % 3]
        const fr = c.el('div', 'bg', null, c.root, `background:${bgc};visibility:hidden`)
        const a = c.el('div', 'anchor', null, fr, `left:${c.box.cx}px;top:${c.box.cy}px`)
        const grp = c.el('div', 'grp', null, a)
        const txt = /[.!?]$/.test(it) ? it : it + '.'
        const node = c.el('div', null, M.esc(txt), grp, c.display(`color:${inkc};text-align:center`))
        node.setAttribute('data-txt', '')
        const big = c.portrait ? 170 : 190
        if (c.fit(node, c.box.w * 0.92, big, 64) < big * 0.7 && txt.includes(' ')) {
          // long payoff: two balanced lines instead of a tiny single line
          const ws = txt.split(' '), half = Math.ceil(ws.length / 2)
          node.innerHTML = `${M.esc(ws.slice(0, half).join(' '))}<br>${M.esc(ws.slice(half).join(' '))}`
          c.fit(node, c.box.w * 0.92, big, 64, c.box.h * 0.9)
        }
        return { fr, node, at: k < n - 1 ? k * step : Math.max((n - 1) * step, c.dur - pay) }
      })
      return (t, lt) => {
        let cur = 0
        frames.forEach((f, k) => { if (lt >= f.at) cur = k })
        frames.forEach((f, k) => {
          f.fr.style.visibility = k === cur ? 'visible' : 'hidden'
          if (k === cur) M.tf(f.node, `scale(${M.f(1.05 - 0.05 * M.ein(M.p(lt, f.at, 0.1)), 4)})`)
        })
      }
    }
    c.out = 0.12
    c.bg()
    if (v === 'cycle') {
      const g = c.group()
      const wrap = c.el('div', null, null, g, 'display:flex;flex-direction:column;align-items:center;gap:20px')
      const counter = c.el('div', null, null, wrap, M.LABEL + `font-size:40px;color:${c.acc};font-variant-numeric:tabular-nums`)
      counter.setAttribute('data-txt', '')
      const slot = c.el('div', null, null, wrap, 'display:grid')
      const els = items.map((it) => {
        const m = c.el('div', 'm', null, slot, 'grid-area:1/1;text-align:center')
        const i = c.el('div', 'i', M.esc(it), m, c.display(`color:${c.ink}`))
        i.setAttribute('data-txt', '')
        return i
      })
      const size = Math.min(...els.map((e) => c.fit(e, c.box.w, c.portrait ? 128 : 140, 56)))
      els.forEach((e) => (e.style.fontSize = size + 'px'))
      const step = c.dur / n
      return (t, lt, x) => {
        const k = Math.min(n - 1, Math.floor(lt / step))
        counter.textContent = `${String(k + 1).padStart(2, '0')} / ${String(n).padStart(2, '0')}`
        els.forEach((e, j) => {
          const pin = M.ein(M.p(lt, j * step, 0.16))
          const pout = j < n - 1 ? M.eout(M.p(lt, (j + 1) * step - 0.08, 0.08)) : 0
          M.tf(e, `translateY(${M.f((1 - pin) * 100 - pout * 100)}%)`)
          M.blur(e, (1 - pin) * 6)
          e.style.visibility = lt >= j * step && (j === n - 1 || lt < (j + 1) * step) ? '' : 'hidden'
        })
        M.op(wrap, 1 - x)
      }
    }
    const g = c.group({ align: 'left' })
    const wrap = c.el('div', null, null, g, 'display:flex;flex-direction:column;gap:14px')
    const rows = items.map((it, k) => {
      const row = c.el('div', null, null, wrap, 'display:flex;align-items:baseline;gap:26px')
      c.el('span', null, String(k + 1).padStart(2, '0'), row, M.LABEL + `font-size:40px;color:${c.acc};font-variant-numeric:tabular-nums;letter-spacing:.04em`)
      const m = c.el('span', 'm', null, row)
      const i = c.el('span', 'i', M.esc(it), m, c.display(`color:${c.ink}`))
      i.setAttribute('data-txt', '')
      return { row, i }
    })
    const avail = (c.box.h * 0.95) / n / 1.12
    const size = Math.min(...rows.map((r) => c.fit(r.i, c.box.w - 90, c.portrait ? 104 : 112, 48, avail)))
    rows.forEach((r) => (r.i.style.fontSize = size + 'px'))
    const step = Math.min(0.25, (c.dur - 0.5) / n)
    return (t, lt, x) => {
      rows.forEach((r, k) => {
        const p = M.ein(M.p(lt, k * step, 0.22))
        M.tf(r.i, `translateY(${M.f((1 - p) * 105)}%)`)
        M.op(r.row.firstChild, p)
      })
      M.op(wrap, 1 - x)
      M.tf(wrap, `translateY(${M.f(-x * 8)}px)`)
    }
  })

  // S15 progress: ring (default) | bar | steps ("03 / 10"), fills 0.5 s easeInOutCubic, number counts along
  reg('progress', (s, c) => {
    c.out = 0.12
    c.bg()
    const pr = s.progress || { from: 0, to: 1 }
    const steps = s.variant === 'steps' || pr.to > 1
    const total = pr.total || (steps ? Math.max(10, pr.to) : 1)
    const v = steps ? 'steps' : s.variant === 'bar' ? 'bar' : 'ring'
    const g = c.group()
    const wrap = c.el('div', null, null, g, 'display:flex;flex-direction:column;align-items:center;gap:26px')
    const track = c.over === 'fullbleed' ? (c.pal.dark ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.12)') : 'rgba(255,255,255,.24)'
    const fillCol = c.over === 'fullbleed' && !c.pal.dark ? c.pal.fill : c.acc
    let arc = null, barEl = null, segs = null
    const num = c.el('div', null, null, null, c.num(`font-size:96px;color:${c.ink}`))
    num.setAttribute('data-txt', '')
    if (v === 'ring') {
      const R = 118, SW = 24, L = 2 * Math.PI * R
      const ring = c.el('div', null, `<svg width="${2 * R + SW}" height="${2 * R + SW}" viewBox="0 0 ${2 * R + SW} ${2 * R + SW}"><circle cx="${R + SW / 2}" cy="${R + SW / 2}" r="${R}" fill="none" stroke="${track}" stroke-width="${SW}"/><circle cx="${R + SW / 2}" cy="${R + SW / 2}" r="${R}" fill="none" stroke="${fillCol}" stroke-width="${SW}" stroke-linecap="round" stroke-dasharray="${L} ${L}" transform="rotate(-90 ${R + SW / 2} ${R + SW / 2})"/></svg>`, wrap, 'position:relative;display:grid;place-items:center')
      arc = { el: ring.querySelectorAll('circle')[1], L }
      ring.append(num)
      num.style.cssText += 'position:absolute;font-size:84px'
    } else if (v === 'bar') {
      wrap.append(num)
      const bw = Math.min(680, c.box.w)
      const tr = c.el('div', null, null, wrap, `width:${bw}px;height:28px;border-radius:14px;background:${track};overflow:hidden`)
      barEl = c.el('div', null, null, tr, `width:100%;height:100%;border-radius:14px;background:${fillCol};transform-origin:0 50%`)
    } else {
      wrap.append(num)
      const sg = c.el('div', null, null, wrap, 'display:flex;gap:10px')
      segs = Array.from({ length: Math.min(12, total) }, () => c.el('div', null, null, sg, `width:${Math.floor(Math.min(680, c.box.w) / Math.min(12, total)) - 10}px;height:22px;border-radius:6px;background:${track};position:relative;overflow:hidden`))
      segs = segs.map((sgEl) => c.el('div', null, null, sgEl, `position:absolute;inset:0;background:${fillCol};transform-origin:0 50%`))
    }
    const lab = s.text || pr.label
    if (lab) {
      const l = c.el('div', null, M.esc(M.clean(lab)), wrap, M.LABEL + `font-size:46px;color:${c.over === 'fullbleed' ? c.pal.ink : '#fff'}`)
      l.setAttribute('data-txt', '')
      c.fit(l, c.box.w, 46, 36)
    }
    const T0 = 0.15, D = M.clamp(c.dur - 0.55, 0.4, 0.6)
    return (t, lt, x) => {
      const pin = M.ein(M.p(lt, 0, 0.2))
      M.op(wrap, Math.min(1, pin * 1.5) * (1 - x))
      M.tf(wrap, `translateY(${M.f((1 - pin) * 24)}px) scale(${M.f(0.96 + 0.04 * pin, 4)})`)
      const p = M.ioc(M.p(lt, T0, D))
      const val = pr.from + (pr.to - pr.from) * p
      if (v === 'steps') {
        num.textContent = `${String(Math.round(val)).padStart(2, '0')} / ${String(total).padStart(2, '0')}`
        segs.forEach((sgEl, k) => M.tf(sgEl, `scaleX(${M.f(M.clamp(val - k), 4)})`))
      } else {
        num.textContent = `${Math.round(val * 100)} %`
        if (arc) arc.el.style.strokeDashoffset = M.f(arc.L * (1 - val))
        if (barEl) M.tf(barEl, `scaleX(${M.f(val, 4)})`)
      }
    }
  })

  // S14 name + role: name rises from a mask (200 ms), role in serif italic 130 ms later
  reg('lowerThird', (s, c) => {
    c.out = 0.12
    c.bg()
    const left = c.portrait ? 110 : 192
    const top = c.portrait ? Math.round(c.H * 0.47) : Math.round(c.H * 0.78)
    const g = c.group({ align: 'left', left, top })
    const wrap = c.el('div', null, null, g, 'display:flex;gap:24px;align-items:stretch')
    const bar = c.el('div', null, null, wrap, `width:10px;border-radius:5px;background:${c.acc};transform-origin:50% 100%`)
    const col = c.el('div', null, null, wrap, 'display:flex;flex-direction:column;gap:6px')
    const nm = c.el('div', 'm', null, col)
    const name = c.el('div', 'i', M.esc(M.clean(s.text || '')), nm, c.display(`color:${c.ink};font-size:74px`))
    name.setAttribute('data-txt', '')
    c.fit(name, (c.portrait ? 760 : 900), 74, 44)
    let role = null
    if (s.sub) {
      const rm = c.el('div', 'm', null, col)
      role = c.el('div', 'i', M.esc(M.clean(s.sub)), rm, M.SERIF + `font-size:50px;line-height:1.05;color:${c.over === 'fullbleed' ? c.pal.ink : '#fff'}`)
      role.setAttribute('data-txt', '')
      c.fit(role, c.portrait ? 760 : 900, 50, 36)
    }
    return (t, lt, x) => {
      M.tf(bar, `scaleY(${M.f(M.ein(M.p(lt, 0, 0.22)), 4)})`)
      M.tf(name, `translateY(${M.f((1 - M.ein(M.p(lt, 0.04, 0.2))) * 105)}%)`)
      if (role) M.tf(role, `translateY(${M.f((1 - M.ein(M.p(lt, 0.17, 0.2))) * 105)}%)`)
      M.op(wrap, 1 - x)
    }
  })

  // S16 end card: wordmark blurs in (300 ms), accent dot lands, claim word by word grey -> white, CTA pill
  reg('endCard', (s, c) => {
    c.out = 0.15
    c.bg()
    const g = c.group({ top: c.portrait ? Math.round(c.H * 0.45) : c.H / 2 })
    const wrap = c.el('div', null, null, g, 'display:flex;flex-direction:column;align-items:center;gap:30px')
    const mark = c.el('div', null, null, wrap, c.display(`color:${c.ink};font-size:230px;display:flex;align-items:baseline`))
    mark.setAttribute('data-txt', '')
    const name = M.clean(s.text || 'NLS').replace(/\.$/, '')
    c.el('span', null, M.esc(name), mark)
    const dot = c.el('span', null, null, mark, `display:inline-block;width:.2em;height:.2em;border-radius:50%;background:${c.pal.glow || c.pal.fill};margin-left:.06em`)
    c.fit(mark, c.box.w * 0.9, c.portrait ? 230 : 250, 120)
    const norm = (x) => M.clean(x).toLowerCase().replace(/[^a-zäöüß0-9 ]/g, '')
    const claimWords = s.words && s.words.length ? window.SC.timedWords(s) : s.claim ? window.SC.timedWords({ ...s, words: null, text: s.claim }) : []
    const inPill = !!s.sub && claimWords.length > 0 && norm(s.sub) === norm(claimWords.map((w) => w.text).join(' '))
    let cta = null, ws = []
    if (!inPill && claimWords.length) {
      const claim = c.el('div', null, null, wrap, M.BODY + `font-size:54px;display:flex;gap:.26em;color:${c.ink}`)
      ws = claimWords.map((w) => c.el('span', null, M.esc(w.text), claim))
      claim.setAttribute('data-txt', '')
      c.fit(claim, c.box.w, 54, 36)
    }
    if (s.sub) {
      cta = c.el('div', null, null, wrap, `display:flex;align-items:center;gap:18px;height:108px;padding:0 46px;border-radius:54px;background:${c.pal.fill};color:${c.pal.fillInk};font-family:'NInter',system-ui,sans-serif;font-weight:750;font-variation-settings:'opsz' 28;font-size:50px`)
      const ct = c.el('span', null, null, cta, 'display:flex;gap:.26em')
      if (inPill) ws = claimWords.map((w) => c.el('span', null, M.esc(w.text), ct))
      else ct.textContent = M.clean(s.sub)
      ct.setAttribute('data-txt', '')
      c.el('span', null, M.icon('arrow', 46, c.pal.fillInk, 3), cta)
      c.fit(cta, c.box.w, 50, 36)
    }
    const lastWord = claimWords.length ? claimWords[claimWords.length - 1].t - s.start : 0.4
    const ctaAt = inPill ? claimWords[0].t - s.start - 0.12 : lastWord + 0.18
    const muted = inPill ? c.pal.fillInk : c.over === 'fullbleed' ? c.pal.muted : '#8d8d96'
    const wordInk = inPill ? c.pal.fillInk : c.ink
    return (t, lt, x) => {
      const p = M.ein(M.p(lt, 0, 0.3))
      M.op(mark, p)
      M.blur(mark, (1 - p) * 10)
      M.tf(mark, `scale(${M.f(1.06 - 0.06 * p, 4)})`)
      const d = M.clamp(M.spring(t, s.start + 0.24, M.POP), 0, 1.3)
      M.tf(dot, `scale(${M.f(d, 4)})`)
      ws.forEach((w, k) => {
        const q = M.p(t, claimWords[k].t, 0.15)
        w.style.color = M.mix(muted, wordInk, q)
        M.op(w, inPill ? 0.25 + 0.75 * M.ein(q) : Math.min(1, M.p(t, claimWords[k].t - 0.05, 0.08)))
      })
      if (cta) {
        const q = M.clamp(M.spring(t, s.start + ctaAt, M.POP), 0, 1.15)
        M.tf(cta, `scale(${M.f(q, 4)})`)
        M.op(cta, Math.min(1, q * 2))
      }
      M.op(wrap, 1 - x)
      M.tf(wrap.parentNode, `translate(-50%,-50%) scale(${M.f(1 - 0.1 * x, 4)})`)
    }
  })
})()
