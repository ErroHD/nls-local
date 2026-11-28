/* Transitions: iris (S10, dot grows to fill in 130-200 ms, then opens), whip (S11, 2-4 frame pixel
   glitch that hides the cut) with variant 'flash' (hard accent/white flash). No text unless the iris
   carries the next scene's word (s.text). */
;(function () {
  const { reg } = window.SC

  reg('iris', (s, c) => {
    c.out = 0
    const cx = c.box.cx, cy = c.box.cy
    const R = Math.hypot(Math.max(cx, c.W - cx), Math.max(cy, c.H - cy)) + 4
    const field = c.el('div', 'bg', null, c.root, `background:${c.pal.fill}`)
    let word = null
    if (s.text) {
      const a = c.el('div', 'anchor', null, field, `left:${cx}px;top:${cy}px`)
      const g = c.el('div', 'grp', null, a)
      word = c.el('div', 'm', null, g)
      const i = c.el('div', 'i', M.esc(M.clean(s.text)), word, c.display(`color:${c.pal.fillInk}`))
      i.setAttribute('data-txt', '')
      c.fit(i, c.box.w, c.portrait ? 250 : 280, 100, c.box.h * 0.7)
      word = i
    }
    const G = Math.min(0.2, c.dur * 0.45)
    const O = Math.min(0.16, c.dur * 0.42)
    return (t, lt) => {
      // dot holds 70 ms small, then bursts to fill the frame
      const dot = lt < 0.07 ? 16 * M.ein(lt / 0.07) : 16 + (R - 16) * M.ein(M.p(lt, 0.07, Math.max(0.06, G - 0.07)))
      const hole = M.ein(M.p(lt, c.dur - O, O)) * R
      field.style.clipPath = `circle(${M.f(dot)}px at ${cx}px ${cy}px)`
      const m = hole > 0.5 ? `radial-gradient(circle at ${cx}px ${cy}px, transparent ${M.f(hole)}px, #000 ${M.f(hole + 1)}px)` : 'none'
      field.style.maskImage = m
      field.style.webkitMaskImage = m
      if (word) M.tf(word, `translateY(${M.f((1 - M.ein(M.p(lt, G - 0.02, 0.2))) * 105)}%)`)
    }
  })

  reg('whip', (s, c) => {
    c.out = 0
    const mid = c.dur / 2
    const F = 1 / 30
    if (s.variant === 'flash') {
      const fl = c.el('div', 'bg', null, c.root)
      return (t, lt) => {
        const d = lt - mid
        let col = null, o = 1
        if (d >= -2 * F && d < -F) col = c.pal.fill
        else if (d >= -F && d < F) col = '#ffffff'
        else if (d >= F) { col = '#ffffff'; o = 1 - M.ein(M.p(d, F, 0.1)) }
        fl.style.background = col || 'transparent'
        M.op(fl, col ? o : 0)
      }
    }
    // pixel glitch (P4): grid-snapped blocks in palette colours plus white slices, only around
    // the cut (about +-3 frames), one full ground frame exactly on the cut
    const cell = Math.round(Math.min(c.W, c.H) / 20)
    const cols = [c.pal.ground, c.pal.ground, c.pal.fill, c.pal.ink, '#000000']
    const N = 26
    const blocks = Array.from({ length: N }, () => c.el('div', null, null, c.root, 'position:absolute;left:0;top:0;width:0;height:0'))
    const full = c.el('div', 'bg', null, c.root, `background:${c.pal.ground};visibility:hidden`)
    c.root.insertBefore(full, c.root.firstChild)
    const seed = M.hash(`${s.start}`)
    const reach = Math.min(mid, 3.5 * F)
    return (t, lt) => {
      const f = Math.floor(lt / F)
      const r = M.rng(seed + f * 7919)
      const d = Math.abs(lt - mid)
      const cover = Math.max(0, 1 - d / reach)
      full.style.visibility = d < F * 0.75 ? 'visible' : 'hidden'
      blocks.forEach((b, k) => {
        const on = r() < cover * 1.1
        const w = cell * (2 + Math.floor(r() * 14)), h = cell * (1 + Math.floor(r() * (k % 3 ? 2 : 5)))
        const x = cell * Math.floor(r() * (c.W / cell)) - w * 0.3, y = cell * Math.floor(r() * (c.H / cell))
        const inv = k % 5 === 0
        b.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;visibility:${on ? 'visible' : 'hidden'};` +
          `background:${inv ? '#ffffff' : cols[Math.floor(r() * cols.length)]}`
      })
    }
  })
})()
