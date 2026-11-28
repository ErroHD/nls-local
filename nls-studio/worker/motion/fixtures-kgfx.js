/* K-family special graphics (scenes/ref-k.js) at exactly the times of the references, for frame-by-frame
   comparison (docs/video-style/rebuild/kgfx.md):
   kgfx-k1  K1 = SnapTik 7703759827226430728 (60 fps): SUCCESSFUL strobe 5.083, BUT 7.85, CHASING / WOMEN. 42.10
   kgfx-k2  K2 = SnapTik 7685482107677723922 (60 fps): $ tile 14.167, RIGHT? 18.717, BILLION 34.233, ANYWAYS 49.767
   kgfx-k3  K3 = SnapTik 7704194801708600594 (30 fps): Absolute 2.433, THEN..YOU 9.333, FOR/100%/FREE. 29.833,
            strike list 34.767
   Frame alignment: motion.mjs renders a segment from start - 0.02 s at the video rate and stamps the PNGs
   with integer pts (setpts truncates), so a video frame at T shows seek(T + frac((start - 0.02) * fps) / fps).
   With every start 5 ms before the first reference frame that is seek(T + 8.3 ms) at 60 and at 30 fps:
   the first frame is exact, and each scene ends 10 ms after the last reference frame (end(t)). */
;(function (root) {
  const at60 = (t) => +(t - 0.005).toFixed(4)
  const at30 = at60
  const end = (t) => +(t + 0.01).toFixed(4)
  const look = { palette: 'navy-mint', fonts: 'A', transition: 'none' }

  const k1 = [
    // 5.083: "SUCCESSFUL" strobes in over the money b-roll (the "flash burst" of the spec), steady from 5.150
    { type: 'flashBurst', start: at60(5.0833), end: end(5.8333), text: 'SUCCESSFUL' },
    // 7.850: BUT in the empty right half, strobe-in; 8.283 the black caption "yourself." slides in on top
    { type: 'giantWord', start: at60(7.85), end: end(9.0333), text: 'BUT', side: 'right',
      words: [{ text: 'yourself.', t: at60(8.2833), x: 0.6362, y: 0.3852, size: 0.1055 }] },
    // 42.100: CHASING strobes in across the full width, WOMEN. strobes in below it at 42.733
    { type: 'giantWord', start: at60(42.1), end: end(43.15), lines: [{ text: 'CHASING', t: at60(42.1) }, { text: 'WOMEN.', t: at60(42.7333) }] },
  ]

  const k2 = [
    // 14.167-15.917: blue card, "$" tile right, phrase builds word by word on the left
    { type: 'iconTile', start: at60(14.1667), end: end(15.9), icon: 'dollar', bg: 'blue',
      words: [['an', at60(14.1667)], ['arm', at60(14.3333)], ['and', at60(14.4833)], ['a', at60(14.65)], ['leg', at60(14.7333)], ['for', at60(15.0)], ['a', at60(15.1667)], ['course.', at60(15.2667)]] },
    // 18.717-19.133: RIGHT? stretched over the footage, strobe-in
    { type: 'giantCard', start: at60(18.7167), end: end(19.1333), text: 'RIGHT?', bg: 'none', box: [0.864, 0.6417], x: 0.5026, y: 0.4806 },
    // 34.233-35.817: white card, WITH, BILLION scrambles from 34.550 (locked 35.100), DOLLAR 34.983, COMPANIES 35.283
    { type: 'scrambleWord', start: at60(34.2333), end: end(35.8167), text: 'BILLION', t: at60(34.55), order: [5, 6, 2, 0, 1, 3, 4],
      labels: [['WITH', at60(34.2333), { x: 0.18667, sq: 0.875 }], ['DOLLAR', at60(34.9833), { x: 0.36224, sq: 0.965 }], ['COMPANIES', at60(35.2833), { x: 0.58375 }]] },
    // 49.767-50.483: ANYWAYS strobes in on the blue card under the photo tile of the previous card
    { type: 'giantCard', start: at60(49.7667), end: end(50.4833), text: 'ANYWAYS', bg: 'blue', box: [0.8323, 0.7806], x: 0.4992, y: 0.5139, tile: true },
  ]

  const k3 = [
    // 2.433-3.367: frame + "Absolute" (flicker from 2.467), "freedom" at 3.000; the first frame is washed out
    // by a one-frame white flash (flashBurst on top, n 1)
    { type: 'framedSerif', start: at30(2.4333), end: end(3.3667), text: 'Absolute', flash: false, wordAt: at30(2.4667), label: { text: 'freedom', t: at30(3.0) } },
    { type: 'flashBurst', start: at30(2.4333), end: end(2.4333), n: 1, on: 1 / 30, alpha: 0.88 },
    // 9.333-10.633: THEN / THIS / VIDEO (white run, zooming out) / IS FOR / YOU (blue run, zooming in)
    { type: 'splitHuge', start: at30(9.3333), end: end(10.6333), words: [
      { text: 'THEN', t: at30(9.3333), bg: 'white', zoom: 0.1822, zoomT: 0.799, box: [0.8059, 0.6605], y: 0.519, x: 0.4964 },
      { text: 'THIS', t: at30(9.5667), bg: 'white', box: [0.8043, 0.6879] },
      { text: 'VIDEO', t: at30(9.8), bg: 'white', strobe: 'flicker', box: [0.783, 0.6906] },
      { text: 'IS FOR', t: at30(10.1), bg: 'blue', zoom: -0.1051, zoomT: 0.67, box: [0.8611, 0.7406], y: 0.5205, x: 0.5025 },
      { text: 'YOU', t: at30(10.3333), bg: 'blue', box: [0.8643, 0.7431], x: 0.4956 },
    ] },
    // 29.833-31.267: FOR / 100% (flicker) / FREE. on white
    { type: 'splitHuge', start: at30(29.8333), end: end(31.2667), words: [
      { text: 'FOR', t: at30(29.8333), bg: 'white', zoom: 0.2473, zoomT: 1.315, box: [0.7815, 0.6618], y: 0.5135, x: 0.505 },
      { text: '100%', t: at30(30.1), bg: 'white', strobe: 'flicker', box: [0.7853, 0.6666], y: 0.5103 },
      { text: 'FREE.', t: at30(30.8667), bg: 'white', box: [0.8177, 0.6323], y: 0.5102 },
    ] },
    // 34.767-37.667: paid courses, (blue, from below) / upsells, (white, from the right) / bullsh*t (blue, from above)
    { type: 'strikeList', start: at30(34.7667), end: end(37.6667), items: [
      { text: 'paid courses,', t: at30(34.7667), bg: 'blue', from: 'below', h: 0.1139, w: 0.4193, dy: -0.0055, barDy: 0.0137, settle: 0.096 },
      { text: 'upsells,', t: at30(35.8667), bg: 'white', from: 'right', h: 0.2037, w: 0.4219, dy: 0.0055, settle: 0.22 },
      { text: 'bullsh*t', t: at30(36.7667), bg: 'blue', from: 'above', h: 0.1537, w: 0.3911, barDy: 0.004, settle: 0.129 },
    ] },
  ]

  root.NLS_FIXTURES = Object.assign(root.NLS_FIXTURES || {}, {
    'kgfx-k1': { seed: 1, look, scenes: k1 },
    'kgfx-k2': { seed: 1, look, scenes: k2 },
    'kgfx-k3': { seed: 1, look, scenes: k3 },
  })
})(typeof window !== 'undefined' ? window : globalThis)
