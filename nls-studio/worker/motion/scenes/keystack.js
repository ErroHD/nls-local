/* keyStack: the stacked keyword collage (Benya 2026-11-23, TikTok reference "deutlich / smarter / gemacht").
   Planned by lib/keystack.mjs: items [{ text, t, face 'script' | 'sans', role, size, x, base }] as fractions of
   the frame (size and base of its height, x of its width), the colours grad [top, bottom], glow, glowA, shade
   (dark drop for bright pictures) and alpha (the whole collage slightly see-through). Each word comes in on its
   spoken time: the script ones are written in (left-to-right wipe out of a short blur), the sans ones rise out
   of a blur; everything stands until the phrase ends and goes out together. */
;(function () {
  const { reg } = window.SC
  const rgba = (hex, a) => {
    const h = String(hex || '#ffffff').replace('#', '')
    const n = parseInt(h.length === 3 ? h.replace(/./g, '$&$&') : h.slice(0, 6), 16)
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${Math.max(0, Math.min(1, a)).toFixed(3)})`
  }
  const FACE = {
    script: "font-family:'NMeaCulpa',cursive;font-weight:400;letter-spacing:0;",
    sans: "font-family:'NInter',system-ui,sans-serif;font-weight:780;letter-spacing:-.045em;font-variation-settings:'opsz' 32;",
  }
  // room around the glyphs inside each span: background-clip:text paints nothing outside the padding box, and the
  // script's loops and swashes reach far past its line box
  const PAD = [0.4, 0.3, 0.5, 0.4] // top right bottom left, em

  reg('keyStack', (s, c) => {
    c.out = 0.14
    const W = c.W
    const H = c.H
    const items = (s.items || []).filter((it) => String(it.text || '').trim())
    if (!items.length) return () => {}
    const grad = Array.isArray(s.grad) && s.grad.length >= 2 ? s.grad : ['#ffffff', '#ece6df']
    // the sans words are lighter than the script (reference: cream sans in an orange halo, orange script strokes)
    const gradSans = Array.isArray(s.gradSans) && s.gradSans.length >= 2 ? s.gradSans : grad
    const glow = s.glow || '#ffffff'
    const glowA = Number(s.glowA ?? 0.4)
    const shade = Number(s.shade ?? 0.4)
    const g = c.el('div', null, null, c.root, `position:absolute;left:0;top:0;width:${W}px;height:${H}px;transform-origin:0 0`)
    const k = c.root.getBoundingClientRect().width / W || 1 // preview pages scale the stage
    const glowCss = `drop-shadow(0 0 .04em ${rgba(glow, glowA)}) drop-shadow(0 0 .16em ${rgba(glow, glowA * 0.7)}) drop-shadow(0 .035em .1em rgba(0,0,0,${shade.toFixed(3)}))`
    const els = items.map((it) => {
      const px = Number(it.size) * H
      const face = FACE[it.face] || FACE.sans
      const pad = PAD.map((p) => `${p}em`).join(' ')
      const el = c.el('span', null, M.esc(M.clean(it.text)), g,
        `${face}position:absolute;left:0;top:0;display:block;white-space:pre;line-height:1;font-size:${M.f(px, 2)}px;padding:${pad};` +
        '-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent;' +
        `filter:${glowCss};will-change:transform,opacity`)
      el.dataset.txt = '1'
      // the baseline inside the span: a zero-size inline block sits on it
      const probe = c.el('i', null, null, el, 'display:inline-block;width:0;height:0;vertical-align:baseline')
      const r = el.getBoundingClientRect()
      const baseIn = (probe.getBoundingClientRect().top - r.top) / k
      // the gradient runs over the glyphs themselves, measured from the baseline (em): script from its loops' tops to
      // the x-height, sans from its cap height to the baseline
      const B = baseIn / px
      const [g0, g1] = it.face === 'script' ? grad : gradSans
      const [a0, a1] = it.face === 'script' ? [B - 0.8, B - 0.18] : [B - 0.76, B + 0.04]
      el.style.backgroundImage = `linear-gradient(180deg,${g0} ${M.f(a0, 3)}em,${g1} ${M.f(a1, 3)}em)`
      const w = r.width / k - (PAD[1] + PAD[3]) * px
      const left = Number(it.x) * W - PAD[3] * px
      const top = Number(it.base) * H - baseIn
      el.style.left = M.f(left, 2) + 'px'
      el.style.top = M.f(top, 2) + 'px'
      return { el, it, px, x0: Number(it.x) * W, x1: Number(it.x) * W + w, script: it.face === 'script' }
    })
    // the measured words must stay inside the safe area the planner used (its widths are estimates): shift the whole
    // collage, and if it is still too wide, scale it around its left edge
    const portrait = H >= W
    const SL = (portrait ? 100 / 1080 : 210 / 1920) * W
    const SR = (portrait ? 860 / 1080 : 1710 / 1920) * W
    const minX = Math.min(...els.map((e) => e.x0))
    const maxX = Math.max(...els.map((e) => e.x1))
    let dx = 0
    if (maxX > SR) dx = -Math.min(maxX - SR, Math.max(0, minX - SL))
    else if (minX < SL) dx = Math.min(SL - minX, Math.max(0, SR - maxX))
    const sc = Math.min(1, (SR - SL) / Math.max(1, maxX - minX))
    const ox = minX // scale pivot in the collage's own coordinates (before the shift)
    const base0 = Math.min(...items.map((it) => Number(it.base) * H))
    g.style.transform = `translate(${M.f(dx, 2)}px,0)${sc < 1 ? ` translate(${M.f(ox, 2)}px,${M.f(base0, 2)}px) scale(${M.f(sc, 4)}) translate(${M.f(-ox, 2)}px,${M.f(-base0, 2)}px)` : ''}`
    const alpha = Number(s.alpha ?? 0.94)
    return (t, lt, x) => {
      for (const e of els) {
        const tin = Number(e.it.t) - 0.05
        const D = e.script ? 0.34 : 0.22
        const a = M.clamp((t - tin) / D)
        if (a <= 0) {
          e.el.style.opacity = '0'
          continue
        }
        const ea = 1 - Math.pow(1 - a, 3)
        const blur = (1 - ea) * (e.script ? 7 : 9) * (H / 1920) * (portrait ? 1 : 1.6)
        e.el.style.opacity = M.f(Math.min(1, a / 0.4) * alpha * (1 - x), 4)
        e.el.style.filter = (blur > 0.05 ? `blur(${M.f(blur, 2)}px) ` : '') + glowCss
        // script: written in from the left; sans: rises a little
        e.el.style.clipPath = e.script && a < 1 ? `inset(0 ${M.f((1 - ea) * 100, 2)}% 0 0)` : 'none'
        const dy = e.script ? 0 : (1 - ea) * 0.22 * e.px
        const s1 = e.script ? 1.04 - 0.04 * ea : 1
        e.el.style.transform = `translate(0,${M.f(dy, 2)}px) scale(${M.f(s1 * (1 + 0.02 * x), 4)})`
      }
    }
  })
})()
