/* Time-pure motion helpers for the overlay scenes. Every style is a function of t inside seek(t):
   no CSS transitions, no timers, so headless Chrome can render any frame in any order.
   Spring + visibility functions adapted from motion-kit (MIT), see LICENSE-motion-kit.txt. */
;(function () {
  const M = (window.M = {})
  const clamp = (M.clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)))
  M.lerp = (a, b, u) => a + (b - a) * u
  M.eo = (x) => 1 - Math.pow(1 - clamp(x), 3)
  /** progress of t through [t0, t0 + dur], clamped */
  M.p = (t, t0, dur) => (dur <= 0 ? (t >= t0 ? 1 : 0) : clamp((t - t0) / dur))

  // cubic-bezier like CSS, solved by bisection (robust for steep curves such as expo.out)
  M.bez = (x1, y1, x2, y2) => {
    const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx
    const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by
    const sx = (u) => ((ax * u + bx) * u + cx) * u
    const sy = (u) => ((ay * u + by) * u + cy) * u
    return (x) => {
      x = clamp(x)
      if (x === 0 || x === 1) return x
      let lo = 0, hi = 1, u = x
      for (let i = 0; i < 28; i++) {
        const v = sx(u)
        if (Math.abs(v - x) < 1e-6) break
        if (v < x) lo = u
        else hi = u
        u = (lo + hi) / 2
      }
      return sy(u)
    }
  }
  M.ein = M.bez(0.16, 1, 0.3, 1) // entrances (expo.out)
  M.eout = M.bez(0.7, 0, 0.84, 0) // exits (expo.in), always shorter than the entrance
  M.ioc = (x) => ((x = clamp(x)), x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2) // counters
  M.back = (x) => {
    // overshoot ease for pops (Erik's ease_back), only on open
    x = clamp(x)
    const c1 = 1.70158, c3 = 2.70158
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2)
  }

  // closed-form spring step response 0 -> 1 (zero initial velocity)
  const S = (M.S = (tau, w, z) => {
    if (tau <= 0) return 0
    if (!isFinite(w)) return 1
    if (z < 1) {
      const wd = w * Math.sqrt(1 - z * z)
      return 1 - Math.exp(-z * w * tau) * (Math.cos(wd * tau) + ((z * w) / wd) * Math.sin(wd * tau))
    }
    return 1 - Math.exp(-w * tau) * (1 + w * tau)
  })
  M.MORPH = [15, 0.84]
  M.FAST = [27, 0.86]
  M.POP = [18, 0.62]
  M.SNAP = [34, 0.72]
  M.spring = (t, t0, sp = M.MORPH) => S(t - t0, sp[0], sp[1])

  // content swap: enter waits, then blurs in; exit blurs out faster (asymmetric on purpose)
  M.vis = (t, tin, tout, o = {}) => {
    const din = o.din ?? 0.07, lin = o.lin ?? 0.26, lout = o.lout ?? 0.14, bl = o.blur ?? 10
    const a = tin == null ? 1 : M.eo((t - tin - din) / lin)
    const b = tout == null ? 0 : M.eo((t - tout) / lout)
    return { o: a * (1 - b), blur: (1 - a) * bl + b * bl * 0.6, s: (0.94 + 0.06 * a) * (1 - 0.03 * b), a, b }
  }
  M.apply = (el, v, extra = '') => {
    if (v.o < 0.002) {
      el.style.display = 'none'
      return false
    }
    el.style.display = ''
    el.style.opacity = v.o.toFixed(4)
    el.style.filter = v.blur > 0.05 ? `blur(${v.blur.toFixed(2)}px)` : 'none'
    el.style.transform = `${extra} scale(${v.s.toFixed(4)})`
    return true
  }

  /** style helpers: always write fixed decimals so frames are byte-stable */
  M.op = (el, o) => {
    el.style.opacity = clamp(o).toFixed(4)
    el.style.visibility = o < 0.002 ? 'hidden' : ''
  }
  M.blur = (el, px) => (el.style.filter = px > 0.05 ? `blur(${Math.min(10, px).toFixed(2)}px)` : 'none')
  M.tf = (el, s) => (el.style.transform = s)
  M.f = (x, d = 2) => Number(x).toFixed(d)

  // 24-grid stroke icons (drawn, never emoji)
  M.IC = {
    arrow: ['M5 12h14', 'M13 5l7 7-7 7'],
    coin: ['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z', 'M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8', 'M12 18V6'],
    clock: ['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z', 'M12 6v6l4 2'],
    spark: ['M12 3v4', 'M12 17v4', 'M3 12h4', 'M17 12h4', 'm5.6 5.6 2.8 2.8', 'm15.6 15.6 2.8 2.8', 'm5.6 18.4 2.8-2.8', 'm15.6 8.4 2.8-2.8'],
    check: ['M5 12.5l4.5 4.5L19 7.5'],
    x: ['M6.5 6.5l11 11', 'M17.5 6.5l-11 11'],
    search: ['M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15Z', 'M16 16l5 5'],
    chat: ['M4 5h16v11H9l-5 4Z'],
  }
  M.icon = (name, size, color, sw = 2.4) =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${((sw * 24) / size).toFixed(3)}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${M.IC[name].map((d) => `<path d="${d}"/>`).join('')}</svg>`

  // deterministic RNG so a seed always gives the same look
  M.rng = (seed) => {
    let a = seed >>> 0
    return () => {
      a = (a + 0x6d2b79f5) >>> 0
      let x = a
      x = Math.imul(x ^ (x >>> 15), x | 1)
      x ^= x + Math.imul(x ^ (x >>> 7), x | 61)
      return ((x ^ (x >>> 14)) >>> 0) / 4294967296
    }
  }
  M.hash = (s) => {
    let h = 2166136261
    for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
    return h >>> 0
  }
  M.esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
  /** never show em-dashes in rendered text */
  M.clean = (s) => String(s ?? '').replace(/—/g, '-').trim()

  /** "5.000 €" with value 5000 -> the same string with the digits counted up to p */
  M.countText = (display, value, p) => {
    const m = String(display || '').match(/[\d][\d.,]*/)
    if (!m || !isFinite(value)) return display || ''
    const dec = /,\d{1,2}$/.test(m[0]) ? m[0].split(',')[1].length : 0
    const cur = value * p
    const s = cur.toLocaleString('de-DE', { minimumFractionDigits: dec, maximumFractionDigits: dec })
    return display.replace(m[0], s)
  }
  M.money = (v, dec = 2) => Number(v).toLocaleString('de-DE', { minimumFractionDigits: dec, maximumFractionDigits: dec }) + ' €'
})()
