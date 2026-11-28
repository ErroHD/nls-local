/* Virtual camera for full-screen graphics (user 2026-11-14: "extrem langweilig, keine Kamerafahrten").
   Recipes measured on the references (docs/video-style/camera-refs-2026-11-14.md), all pure in u (s since start):
     entrance  depth  card flies in from the depth, tilted and blurred, lands flat (translateZ -520, rotateX 28,
                      rotateZ -6, blur 8 -> 0 over 12 f, expo ease-out)
               slam   scale 2.4 -> 1 in 3 f, accelerating into the landing, blur 12 -> 0, one bright frame
               pull   starts close (2.4x) on the graphic and pulls back to 1 over 8 f, expo ease-out
               tilt   lies tipped back (rotateX 55, rotateZ -8, scale 0.85) and rises flat over 12 f
     hold      the camera never stops: push 1 -> 1.06 (sine in-out) with a slow 1.5 deg roll and a 1.5 % drift
     exit      zoom-through: scale x4, blur 0 -> 16 over the last 5 f, accelerating (the speaker shot comes back in
               at 1.25x, see lib/justcut camera events)
   Values at 30 fps. Exposed as window.CAM.pose(wrap, s, u, W, H). */
;(function () {
  const clamp = (x) => Math.max(0, Math.min(1, x))
  const outExpo = (a) => (a >= 1 ? 1 : 1 - 2 ** (-10 * a))
  const inCubic = (a) => a * a * a
  const inOutCubic = (a) => (a < 0.5 ? 4 * a * a * a : 1 - (-2 * a + 2) ** 3 / 2)
  const inOutSine = (a) => -(Math.cos(Math.PI * a) - 1) / 2
  const f = (x, d = 3) => Number(x).toFixed(d)
  const F = 1 / 30

  function pose(wrap, s, u, W, H) {
    const D = Math.max(0.6, s.end - s.start)
    const style = s.cam || 'depth'
    let sc = 1
    let tx = 0
    let ty = 0
    let tz = 0
    let rx = 0
    let rz = 0
    let blur = 0
    let op = 1
    let bright = 1
    let inDur = 12 * F
    if (style === 'depth') {
      const a = clamp(u / (12 * F))
      const e = outExpo(a)
      tz = -520 * (1 - e)
      rx = 28 * (1 - e)
      rz = -6 * (1 - e)
      blur = 8 * (1 - e)
      op = Math.min(1, a * 3)
    } else if (style === 'slam') {
      inDur = 3 * F
      const a = clamp(u / inDur)
      const e = inCubic(a)
      sc = 2.4 - 1.4 * e
      blur = 12 * (1 - e)
      op = Math.min(1, a * 4)
      // one bright frame on landing
      if (u >= inDur && u < inDur + F) bright = 1.6
    } else if (style === 'pull') {
      inDur = 8 * F
      const a = clamp(u / inDur)
      const e = outExpo(a)
      sc = 2.4 - 1.4 * e
      blur = 6 * (1 - e)
      op = Math.min(1, a * 3)
    } else if (style === 'tilt') {
      const a = clamp(u / (12 * F))
      const e = inOutCubic(a)
      rx = 55 * (1 - e)
      rz = -8 * (1 - e)
      sc = 0.85 + 0.15 * e
      op = Math.min(1, a * 3)
    }
    // hold: slow push, roll and drift (never fully still)
    const hold = clamp((u - inDur) / Math.max(0.4, D - inDur - 5 * F))
    const h = inOutSine(hold)
    sc *= 1 + 0.06 * h
    rz += (s.roll ?? 1.5) * (h - 0.5)
    tx += W * 0.015 * (h - 0.5) * (s.drift ?? 1)
    // exit: zoom-through
    const b = clamp((u - (D - 5 * F)) / (5 * F))
    const eb = inCubic(b)
    sc *= 1 + 3 * eb
    blur += 16 * eb
    op *= 1 - b * b
    wrap.style.opacity = f(op)
    wrap.style.transform = `perspective(${Math.round(W * 1.3)}px) translate3d(${f(tx, 1)}px,${f(ty, 1)}px,${f(tz, 1)}px) rotateX(${f(rx, 2)}deg) rotateZ(${f(rz, 2)}deg) scale(${f(sc * Number(s.zoom ?? 1), 4)})`
    wrap.style.filter = blur > 0.3 || bright !== 1 ? `blur(${f(blur, 1)}px)${bright !== 1 ? ` brightness(${bright})` : ''}` : 'none'
    return true
  }
  window.CAM = { pose, outExpo, inCubic, inOutSine, inOutCubic }
})()
