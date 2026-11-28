/* openFlash: the flash every video opens with (voice memo 2026-11-13, R1: "diesen Blitz am Anfang", then a
   camera click). One flash, never a flicker: up in 2 frames, gone in ~0.3 s. Tones per video (R5):
     white      a camera flash, plain white
     warm       orange-red light leak from one corner (reference 01)
     cool       blue-white leak
     burn       film burn: warm edge that sweeps across
     double     a camera's pre-flash, a short dark beat, then the main flash
     flare      a horizontal anamorphic streak through the frame centre with a soft bloom
   Pure in t. */
;(function () {
  const { reg } = window.SC
  reg('openFlash', (s, c) => {
    c.out = 0
    const W = c.W
    const H = c.H
    const tone = s.tone || 'white'
    const corner = Number(s.corner ?? 0) % 4
    const cx = corner % 2 ? W * 0.85 : W * 0.15
    const cy = corner > 1 ? H * 0.85 : H * 0.15
    const layer = c.el('div', null, null, c.root, 'position:absolute;inset:0;pointer-events:none')
    const bg = {
      white: 'background:#ffffff;',
      warm: `background:radial-gradient(circle at ${cx}px ${cy}px, rgba(255,214,150,1) 0%, rgba(255,120,40,.85) 28%, rgba(220,40,20,.45) 55%, rgba(0,0,0,0) 80%);mix-blend-mode:screen;`,
      cool: `background:radial-gradient(circle at ${cx}px ${cy}px, rgba(235,245,255,1) 0%, rgba(140,190,255,.8) 30%, rgba(60,90,200,.35) 60%, rgba(0,0,0,0) 85%);mix-blend-mode:screen;`,
      burn: 'background:linear-gradient(100deg, rgba(0,0,0,0) 0%, rgba(255,150,60,.9) 42%, rgba(255,240,210,1) 50%, rgba(255,120,40,.85) 58%, rgba(0,0,0,0) 100%);mix-blend-mode:screen;',
      double: 'background:#ffffff;',
      flare: `background:radial-gradient(ellipse 70% 9% at 50% ${Math.round(cy > H / 2 ? 46 : 42)}%, rgba(255,255,255,1) 0%, rgba(210,230,255,.85) 30%, rgba(120,170,255,.25) 65%, rgba(0,0,0,0) 100%), radial-gradient(circle at 50% ${Math.round(cy > H / 2 ? 46 : 42)}%, rgba(255,250,240,.75) 0%, rgba(255,250,240,0) 45%);mix-blend-mode:screen;`,
    }[tone]
    layer.style.cssText += bg
    const dur = Math.max(0.2, s.end - s.start)
    return (t, u) => {
      const up = Math.min(1, u / 0.066)
      const down = Math.max(0, 1 - Math.max(0, u - 0.066) / (dur - 0.066))
      const a = up * down * down
      if (tone === 'burn') layer.style.transform = `translateX(${(-0.6 + 1.2 * Math.min(1, u / dur)) * W}px)`
      if (tone === 'double') {
        // pre-flash (2 frames at 60 %), a dark beat, then the full flash fading out
        const pre = u < 0.05 ? 0.6 : 0
        const main = u < 0.12 ? 0 : Math.min(1, (u - 0.12) / 0.033) * Math.max(0, 1 - Math.max(0, u - 0.153) / (dur - 0.153)) ** 2
        layer.style.opacity = Math.max(pre, main).toFixed(3)
        return
      }
      if (tone === 'flare') layer.style.transform = `scaleX(${M.f(0.6 + 0.6 * Math.min(1, u / dur), 3)})`
      layer.style.opacity = a.toFixed(3)
    }
  })
})()
