/* Type scenes: wordTicker (S1), twoLine (S2), slam (S3), strike (S4), titleLine (S13), typing (S9),
   note (handwritten annotation). Timings from REFERENZEN §6; entrances expo.out, exits shorter. */
;(function () {
  const { reg } = window.SC
  const R = window.SC
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
  M.mix = (a, b, u) => {
    const x = hex(a), y = hex(b)
    return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * M.clamp(u))).join(',')})`
  }
  /** words with times: s.words, else split s.text and space them like speech (~0.2 s) */
  R.timedWords = (s, step = 0.2, lead = 0.04) => {
    if (Array.isArray(s.words) && s.words.length) return s.words.map((w) => ({ t: Number(w.t), text: M.clean(w.text) })).filter((w) => w.text)
    const ws = M.clean(s.text || (s.lines || []).join(' ')).split(/\s+/).filter(Boolean)
    const span = Math.max(0.1, (s.end - s.start) * 0.6)
    const dt = Math.min(step, span / Math.max(1, ws.length))
    return ws.map((text, k) => ({ t: s.start + lead + k * dt, text }))
  }

  // S1 word ticker (T1): each word on its spoken start, glows in accent, sharpens to ink in 170 ms,
  // max 3 visible, older words slide out to the left.
  reg('wordTicker', (s, c) => {
    const words = R.timedWords(s).slice(0, 14)
    c.bg()
    const g = c.group()
    g.style.transform = 'translate(0,-50%)'
    let size = c.portrait ? 96 : 100
    const row = c.el('div', null, null, g, c.display(`font-size:${size}px;color:${c.ink};display:flex;gap:.24em;align-items:baseline`))
    const spans = words.map((w) => c.el('span', 'w', M.esc(w.text), row))
    spans.forEach((sp) => sp.setAttribute('data-txt', ''))
    const geo = () => spans.map((sp) => [sp.offsetLeft, sp.offsetLeft + sp.offsetWidth])
    let G = geo()
    const win = (k) => [Math.max(0, k - 2), k]
    const widest = () => Math.max(...words.map((_, k) => { const [a, b] = win(k); return G[b][1] - G[a][0] }))
    const maxW = c.box.w * 0.96
    if (widest() > maxW) {
      size = Math.max(48, Math.floor(size * maxW / widest()))
      row.style.fontSize = size + 'px'
      G = geo()
    }
    const center = (k) => { const [a, b] = win(k); return (G[a][0] + G[b][1]) / 2 }
    const IN = 0.17
    const glow = c.pal.glow || (c.over === 'fullbleed' ? c.pal.fill : c.pal.acDark)
    return (t, lt, x) => {
      let off = -center(0)
      for (let j = 1; j < words.length; j++) off += (center(j - 1) - center(j)) * M.ein(M.p(t, words[j].t, IN))
      M.tf(row, `translateX(${M.f(off)}px) translateY(${M.f(-x * 10)}px)`)
      M.op(row, 1 - x)
      spans.forEach((sp, j) => {
        const p = M.ein(M.p(t, words[j].t, IN))
        const leave = j + 3 < words.length ? M.ein(M.p(t, words[j + 3].t, 0.15)) : 0
        M.op(sp, Math.min(1, p * 1.8) * (1 - leave))
        M.blur(sp, (1 - p) * 10)
        sp.style.color = p < 1 ? M.mix(glow, c.ink, p) : c.ink
        sp.style.textShadow = p < 0.999 ? `0 0 ${M.f(30 * (1 - p))}px ${glow}, 0 0 ${M.f(8 * (1 - p))}px ${glow}` : 'none'
        M.tf(sp, `translateX(${M.f((1 - p) * 40)}px)`)
      })
    }
  })

  // S2 two lines word by word (deedy): line 2 in accent, words in speech rhythm, block holds.
  reg('twoLine', (s, c) => {
    c.bg()
    const lines = (s.lines && s.lines.length ? s.lines : [s.text || '']).slice(0, 2).map(M.clean)
    const g = c.group({ align: 'left' })
    const block = c.el('div', null, null, g, c.display(`color:${c.ink};display:flex;flex-direction:column;gap:.06em`))
    const all = []
    lines.forEach((ln, li) => {
      const row = c.el('div', null, null, block, `display:flex;gap:.22em;font-size:100px;color:${li === 1 ? c.acc : c.ink}`)
      row.setAttribute('data-txt', '')
      ln.split(/\s+/).filter(Boolean).forEach((w) => all.push({ el: c.el('span', 'w', M.esc(w), row), li }))
      c.fit(row, c.box.w, c.portrait ? 100 : 112, 52)
    })
    const min = Math.min(...[...block.children].map((r) => parseFloat(r.style.fontSize)))
    ;[...block.children].forEach((r) => (r.style.fontSize = min + 'px'))
    const tw = R.timedWords({ ...s, text: lines.join(' ') }, 0.22)
    const times = all.map((_, k) => (tw[k] ? tw[k].t : s.start + 0.1 + k * 0.2))
    ;(s.accent || []).forEach((k) => all[k] && (all[k].el.style.color = c.ink, c.fs.accentSerif && (all[k].el.style.cssText += M.SERIF + 'font-size:1.06em')))
    return (t, lt, x) => {
      all.forEach((w, k) => {
        const p = M.ein(M.p(t, times[k], 0.12))
        M.op(w.el, p)
        M.tf(w.el, `translateY(${M.f((1 - p) * 12)}px)`)
      })
      M.op(block, 1 - x)
      M.tf(block, `translateY(${M.f(-x * 8)}px)`)
    }
  })

  // S3 hero word: cut (0 ms) / rise (mask, 200 ms, letters 18 ms apart) / slam (160 -> 100 % in 330 ms)
  reg('slam', (s, c) => {
    const v = s.variant || 'slam'
    c.bg()
    const g = c.group()
    const text = M.clean(s.text || '')
    const node = c.el('div', null, null, g, c.display(`color:${c.ink};font-size:280px`))
    node.setAttribute('data-txt', '')
    const dot = /[.!?]$/.test(text)
    const core = dot ? text.slice(0, -1) : text
    const letters = [...core].map((ch) => `<span class="m"><span class="i">${ch === ' ' ? '&nbsp;' : M.esc(ch)}</span></span>`).join('')
    node.innerHTML = letters + (dot ? `<span class="m"><span class="i" style="color:${c.acc}">${M.esc(text.slice(-1))}</span></span>` : '')
    c.fit(node, c.box.w * 0.96, c.portrait ? 270 : 300, 120, c.box.h * 0.8)
    const ls = [...node.querySelectorAll('.i')]
    c.out = v === 'cut' ? 0 : 0.1
    return (t, lt, x) => {
      const push = 1 + 0.025 * M.p(lt, 0, c.dur) // the held word keeps breathing forward
      if (v === 'cut') {
        M.tf(node, `scale(${M.f(push, 4)})`)
        return
      }
      if (v === 'rise') {
        ls.forEach((l, k) => {
          const p = M.ein(M.p(lt, k * 0.018, 0.2))
          M.tf(l, `translateY(${M.f((1 - p) * 105)}%)`)
        })
        M.tf(node, `scale(${M.f(push * (1 - 0.03 * x), 4)})`)
        M.op(node, 1 - x)
        return
      }
      const p = M.ein(M.p(lt, 0, 0.33))
      M.tf(node, `scale(${M.f((1.6 - 0.6 * p) * push * (1 - 0.03 * x), 4)})`)
      M.op(node, Math.min(1, lt / 0.06) * (1 - x))
      M.blur(node, (1 - p) * 8)
    }
  })

  // S4 strike: wrong rises, red bar draws left -> right (250 ms, slightly slanted), right cuts in on a fill
  reg('strike', (s, c) => {
    const k = M.clamp(c.dur / 1.4, 0.75, 1.15)
    const T = { inW: 0.2 * k, strike: 0.42 * k, sDur: 0.25, right: 0.82 * k }
    c.out = 0.1
    c.bg()
    const g = c.group()
    const wrap = c.el('div', null, null, g, 'position:relative;display:grid;place-items:center')
    const wrong = c.el('div', null, null, wrap, c.display(`color:${c.ink};position:relative;grid-area:1/1`))
    wrong.innerHTML = c.wordsHtml(s.wrong || '', [], { dot: false }).join('<span class="w"> </span>')
    wrong.setAttribute('data-txt', '')
    const size = c.fit(wrong, c.box.w * 0.95, c.portrait ? 132 : 150, 64)
    const bar = c.el('div', null, null, wrong, `position:absolute;left:-4%;right:-4%;top:52%;height:${Math.round(size * 0.11)}px;background:${M.SEM.red};border-radius:${Math.round(size * 0.06)}px;transform-origin:0 50%`)
    const fullFill = c.over === 'fullbleed'
    const right = c.el('div', null, null, wrap, c.display(`grid-area:1/1;color:${c.pal.fillInk};padding:.14em .32em .18em;border-radius:${fullFill ? 0 : 28}px;background:${fullFill ? 'transparent' : c.pal.fill}`))
    right.innerHTML = M.esc(M.clean(s.right || ''))
    right.setAttribute('data-txt', '')
    c.fit(right, c.box.w * 0.92, Math.round(size * 1.05), 64)
    let flood = null
    if (fullFill) {
      flood = c.el('div', 'bg', null, c.root, `background:${c.pal.fill}`)
      c.root.insertBefore(flood, c.root.children[1])
    }
    const ws = [...wrong.querySelectorAll('.i')]
    return (t, lt, x) => {
      const showRight = lt >= T.right
      ws.forEach((w, j) => M.tf(w, `translateY(${M.f((1 - M.ein(M.p(lt, j * 0.03, T.inW))) * 105)}%)`))
      const sp = M.ein(M.p(lt, T.strike, T.sDur))
      M.tf(bar, `rotate(-3deg) scaleX(${M.f(sp, 4)})`)
      bar.style.visibility = sp > 0 ? '' : 'hidden'
      wrong.style.visibility = showRight ? 'hidden' : ''
      right.style.visibility = showRight ? '' : 'hidden'
      if (flood) flood.style.visibility = showRight ? '' : 'hidden'
      const pr = M.ein(M.p(lt, T.right, 0.12))
      M.tf(right, `scale(${M.f((1.06 - 0.06 * pr) * (1 - 0.03 * x), 4)})`)
      M.op(wrap, 1 - x)
    }
  })

  // S13 line from the centre (330 ms), letters rise out of the line 42 ms apart, wave out 150 ms
  reg('titleLine', (s, c) => {
    c.out = 0.15
    c.bg()
    const g = c.group()
    const text = M.clean(s.text || '')
    const node = c.el('div', null, null, g, c.display(`color:${c.ink};position:relative;padding-top:.18em`))
    node.setAttribute('data-txt', '')
    const words = text.split(/\s+/).filter(Boolean)
    const acc = new Set(s.accent && s.accent.length ? s.accent : [words.length - 1])
    let html = ''
    words.forEach((w, wi) => {
      const style = acc.has(wi) ? `color:${c.acc};${c.look.fonts === 'C' ? M.SERIF + 'font-size:1.12em;letter-spacing:0;' : ''}` : ''
      html += `<span class="w" style="${style}">${[...w].map((ch) => `<span class="m"><span class="i">${M.esc(ch)}</span></span>`).join('')}</span>`
      if (wi < words.length - 1) html += '<span class="w"> </span>'
    })
    node.innerHTML = html
    const size = c.fit(node, c.box.w * 0.94, c.portrait ? 118 : 132, 56)
    const line = c.el('div', null, null, node, `position:absolute;left:-3%;right:-3%;top:0;height:${Math.max(4, Math.round(size * 0.045))}px;background:${c.acc};border-radius:4px`)
    const ls = [...node.querySelectorAll('.i')]
    const n = ls.length
    return (t, lt, x) => {
      const lp = M.ein(M.p(lt, 0, 0.33))
      M.tf(line, `scaleX(${M.f(lp * (1 - x), 4)})`)
      ls.forEach((l, k) => {
        const p = M.ein(M.p(lt, 0.16 + k * 0.042, 0.3))
        const xo = M.clamp(x * 1.7 - (k / Math.max(1, n)) * 0.7)
        M.tf(l, `translateY(${M.f((1 - p) * 110 - xo * 110)}%)`)
      })
    }
  })

  // S9 search bar: dot -> bar (spring, 200 ms), then 65 ms per character with a caret (in sequence)
  reg('typing', (s, c) => {
    c.out = 0.12
    c.bg()
    const text = M.clean(s.text || '').slice(0, 26)
    const g = c.group({ lift: c.over === 'footage' })
    const h = 116
    const bar = c.el('div', 'card', null, g, `height:${h}px;border-radius:${h / 2}px;background:#ffffff;display:flex;align-items:center;gap:22px;padding:0 44px 0 36px;transform-origin:50% 50%`)
    const icon = c.el('div', null, M.icon('search', 46, '#141418', 2.6), bar)
    const field = c.el('div', null, null, bar, M.BODY + `font-size:52px;color:#141418;position:relative;white-space:pre`)
    field.setAttribute('data-txt', '')
    field.textContent = text
    c.fit(field, c.box.w - 180, 52, 38)
    field.style.minWidth = field.offsetWidth + 'px'
    const caret = c.el('span', null, null, field, `display:inline-block;width:4px;height:1.05em;margin-left:3px;vertical-align:-.16em;background:${c.pal.dark ? c.pal.fill : c.pal.ink}`)
    const txt = document.createTextNode('')
    field.textContent = ''
    field.append(txt, caret)
    const W0 = bar.offsetWidth
    const T0 = 0.22, CH = 0.065
    return (t, lt, x) => {
      const m = M.spring(t, s.start, M.MORPH)
      const w = h + (W0 - h) * M.clamp(m)
      bar.style.width = M.f(w) + 'px'
      M.tf(bar, `scale(${M.f(M.clamp(M.spring(t, s.start, M.POP), 0, 1.2) * (1 - 0.04 * x), 4)})`)
      M.op(bar, Math.min(1, lt / 0.05) * (1 - x))
      M.op(icon, M.ein(M.p(lt, 0.12, 0.15)))
      const n = Math.max(0, Math.min(text.length, Math.floor((lt - T0) / CH) + 1))
      txt.data = lt >= T0 ? text.slice(0, n) : ''
      const done = lt >= T0 + text.length * CH
      M.op(caret, lt < T0 ? 0 : !done ? 1 : Math.floor((lt - T0 - text.length * CH) / 0.45) % 2 === 0 ? 1 : 0)
    }
  })

  // handwritten note (himan): serif italic note + a hand-drawn arrow that draws in 250-400 ms
  reg('note', (s, c) => {
    c.out = 0.12
    c.bg()
    const g = c.group()
    const col = s.variant === 'wrong' ? M.SEM.redText : c.acc
    const wrap = c.el('div', null, null, g, 'position:relative;display:flex;align-items:flex-end;gap:18px')
    const r = c.rand
    const wob = (v) => M.f(v + (r() - 0.5) * 8, 1)
    const svg = c.el('div', null, `<svg width="150" height="120" viewBox="0 0 150 120"><path d="M8 ${wob(14)} C ${wob(52)} ${wob(6)}, ${wob(104)} ${wob(38)}, ${wob(126)} ${wob(98)}" fill="none" stroke="${col}" stroke-width="8" stroke-linecap="round"/><path d="M${wob(102)} ${wob(88)} L 128 102 L ${wob(140)} ${wob(78)}" fill="none" stroke="${col}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></svg>`, wrap)
    const note = c.el('div', null, null, wrap, M.SERIF + `font-size:96px;line-height:1;color:${col};white-space:nowrap;padding:0 .08em .1em`)
    note.setAttribute('data-txt', '')
    note.textContent = M.clean(s.text || '')
    c.fit(note, c.box.w - 170, 96, 48)
    const paths = [...svg.querySelectorAll('path')]
    const lens = paths.map((p) => p.getTotalLength())
    paths.forEach((p, k) => (p.style.strokeDasharray = `${lens[k]} ${lens[k]}`))
    return (t, lt, x) => {
      const a = M.ein(M.p(lt, 0, 0.3)), b = M.ein(M.p(lt, 0.26, 0.12))
      paths[0].style.strokeDashoffset = M.f(lens[0] * (1 - a))
      paths[1].style.strokeDashoffset = M.f(lens[1] * (1 - b))
      const w = M.ein(M.p(lt, 0.08, 0.34))
      note.style.clipPath = `inset(-20% ${M.f((1 - w) * 100)}% -20% -4%)`
      M.op(wrap, 1 - x)
    }
  })
})()
