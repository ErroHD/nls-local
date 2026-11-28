/* frameWindow: the "Frame Overlays" look (Downloads/Frame Overlays by @harrisonniap, Plain black)
   and reference K4: the picture shows through a rounded window, everything around it is black.
   Portrait: a 16:9 window (or 2.35:1) in the middle of the 9:16 frame; landscape: cinematic
   2.35:1 bars. The window opens with a short iris (scale 0.9 -> 1 in 220 ms, expo-out) and cuts
   out hard. Fields: s.aspect ('16:9' | '2.35:1' | '4:3' | '3:4' | '1:1'), s.y (window centre, portrait, default 0.46). */
;(function () {
  const { reg } = window.SC
  reg('frameWindow', (s, c) => {
    c.out = 0
    c.root.style.zIndex = '-1' // under captions and cards, which stay readable on the black
    const portrait = c.portrait
    // the pack's windows: 16:9, 2.35:1, 4:3, 3:4, 1:1 (portrait clips keep their subject in 3:4 / 1:1)
    const ratio = { '2.35:1': 2.35, '4:3': 4 / 3, '3:4': 3 / 4, '1:1': 1 }[s.aspect] ?? 16 / 9
    const w = portrait ? Math.round(c.W * (ratio < 1 ? 0.8 : ratio === 1 ? 0.86 : 0.92)) : c.W
    const h = Math.round(w / ratio)
    const cy = portrait ? Math.round(c.H * (s.y ?? 0.46)) : Math.round(c.H / 2)
    const radius = portrait ? Math.round(w * 0.035) : 0
    // the window: transparent inside, a huge black spread shadow outside (one element, no gaps)
    const win = c.el('div', null, null, c.root, `position:absolute;left:${Math.round((c.W - w) / 2)}px;top:${cy - Math.round(h / 2)}px;width:${w}px;height:${h}px;border-radius:${radius}px;box-shadow:0 0 0 ${Math.max(c.W, c.H) * 2}px #000;transform-origin:50% 50%`)
    return (t, lt) => {
      const q = 1 - Math.pow(1 - M.clamp(lt / 0.22), 4)
      M.tf(win, `scale(${M.f(0.9 + 0.1 * q, 4)})`)
    }
  })
})()
