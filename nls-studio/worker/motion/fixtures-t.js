/* Fixtures for the T1/T2 rebuilds (worker/motion/scenes/ref-t.js), placed on the reference
   timelines so a render lines up frame by frame with the source clip:
     t1 = Downloads/SnapTik.Net_7614891874532199694_hd.mp4 (29.97 fps)
     t2 = Downloads/SnapTik.Net_7682138111425400078_hd.mp4 (30 fps)
   Times: first visible frame of the reference minus 5 ms (so the frame itself is inside). */
;(function (root) {
  const f1 = (n) => +((n * 1001) / 30000 - 0.005).toFixed(4) // T1 frame n -> s
  const e1 = (n) => +((n * 1001) / 30000 + 0.01).toFixed(4) // last visible T1 frame n -> end
  const look = { palette: 'navy-mint', fonts: 'A', transition: 'none' }

  const t1 = [
    { type: 'tPaper', start: 0, end: 16.2 },
    // E1 word ticker: lacking entered ~2 frames before the clip starts
    {
      type: 'tLine', start: 0, end: e1(50), size: 82, y: 0.5194, cx: 0.0042, from: 0.2211, ticker: true, hold: 0.083,
      words: [
        { text: 'lacking', t: -0.1, out: f1(15), hold: 0.197, ghold: 0.063 },
        { text: 'Ideas', t: f1(8), out: f1(21) },
        { text: 'for', t: f1(12), out: f1(26) },
        { text: 'your', t: f1(17), out: f1(31) },
        { text: 'next', t: f1(21), out: f1(36) },
        { text: 'edit', t: f1(25) },
      ],
    },
    // E2 rising word
    { type: 'tLine', start: f1(51), end: e1(64), size: 82, y: 0.5255, cx: 0.0035, hold: 0.12, rise: { from: 91.5, v: -744, ts: 0.0971, d: 5.3, w: 10.7 }, words: [{ text: 'meet', t: f1(51) }] },
    // E3 mark build -> red disc fills the frame -> white iris (the UI board of E4-E7 is video content)
    { type: 'tMark', start: f1(65), end: e1(104) },
    // E8 save -> card collapses into a line -> red pill "Pined" -> sink, hard cut
    { type: 'tPill', start: f1(357), end: e1(406), text: 'Pined', card: [0.3177, 0.1481, 0.65, 0.6759] },
    // E9 payoff word after the pill
    { type: 'tLine', start: f1(407), end: e1(424), size: 92.5, y: 0.5296, cx: 0, hold: 0, rise: { from: 87.8, v: -679.7, ts: 0.0751, d: 5.065, w: 12.11 }, words: [{ text: 'Pinterest', t: f1(407) }] },
    // E10 phrase flashes (634 ms period, hard swaps), second word +100 ms
    { type: 'tLine', start: f1(425), end: e1(443), size: 92.5, y: 0.528, right: 0.567, hold: 0, rise: true, words: [{ text: 'Find', t: f1(425) }, { text: 'it', t: f1(428) }] },
    { type: 'tLine', start: f1(444), end: e1(462), size: 92.5, y: 0.528, right: 0.567, hold: 0, rise: true, words: [{ text: 'Pin', t: f1(444) }, { text: 'it', t: f1(447) }] },
    {
      type: 'tLine', start: f1(463), end: e1(484), size: 92.5, y: 0.528, cx: 0.009, from: 0.0485, ticker: { step: 'last', lead: 0.039, dur: 0.463, ease: [0.885, 0.105, 0, 0.972] }, hold: 0, rise: true,
      words: [{ text: 'Get', t: f1(463), out: f1(474) }, { text: 'Inspired', t: f1(467) }],
    },
  ]

  // T2 (30 fps): measured ink centres (% of W/H) per frame for the fly-ins, see rebuild/t.md
  const f2 = (n) => +(n / 30 - 0.005).toFixed(4)
  const e2 = (n) => +(n / 30 + 0.01).toFixed(4)
  const LV = [[0, 41.2, 20.4, 1.68], [1, 41.7, 30.6, 1.48], [2, 41.9, 41.2, 1.4], [3, 42.4, 49.5, 1.17], [4, 43.0, 52.85, 1.1], [5, 43.4, 54.25, 1], [6, 43.7, 54.15, 0.95], [7, 44.1, 53.05, 0.916], [8, 44.35, 51.7, 0.874], [9, 44.6, 50.3, 0.824], [10, 44.8, 49.15, 0.8]]
  const UP = [[0, 66, 18, 1.48], [1, 65, 32, 1.4], [2, 64, 43, 1.17], [3, 63.2, 52.7, 1.1], [4, 62.4, 56.5, 1], [5, 61.75, 57.85, 0.95], [6, 61.1, 57.5, 0.916], [7, 60.55, 56.1, 0.874], [8, 60.1, 54.35, 0.824], [9, 59.7, 52.7, 0.8]]
  const ONLY = [[0, 32.6, 39.7, 1], [1, 35.2, 43.4, 1], [2, 36.8, 47.2, 1], [3, 37.8, 50.5, 1], [4, 38.5, 52.1, 1], [5, 38.9, 52.9, 1], [6, 39.3, 52.9, 1], [7, 39.6, 52.4, 1], [8, 39.9, 51.7, 1], [9, 40.1, 50.9, 1], [10, 40.3, 50.2, 1], [11, 40.35, 49.7, 1], [12, 40.55, 49.4, 1], [13, 40.55, 49.35, 1], [14, 40.6, 49.4, 1], [15, 40.6, 49.7, 1], [16, 40.6, 50.3, 1], [17, 40.6, 50.9, 1], [18, 40.6, 51.8, 1]]
  const ON = [[0, 48.3, 39.6, 1], [1, 49.3, 43.3, 1], [2, 50.0, 47.0, 1], [3, 50.5, 50.4, 1], [4, 50.9, 52.0, 1], [5, 51.2, 52.7, 1], [6, 51.5, 52.75, 1], [7, 51.7, 52.25, 1], [8, 51.8, 51.45, 1], [9, 51.95, 50.75, 1], [10, 52.0, 50.0, 1], [11, 52.1, 49.65, 1], [12, 52.1, 49.35, 1], [13, 52.15, 49.45, 1], [14, 52.15, 49.85, 1], [15, 52.15, 50.35, 1], [16, 52.15, 51.25, 1]]
  const MY = [[0, 59.5, 40.5, 1], [1, 60.0, 44.3, 1], [2, 60.4, 48.0, 1], [3, 60.8, 51.4, 1], [4, 61.0, 53.05, 1], [5, 61.15, 53.7, 1], [6, 61.35, 53.7, 1], [7, 61.45, 53.25, 1], [8, 61.55, 52.5, 1], [9, 61.6, 51.75, 1], [10, 61.65, 51.1, 1], [11, 61.7, 50.75, 1], [12, 61.7, 50.75, 1], [13, 61.7, 51.2, 1], [14, 61.7, 51.95, 1]]
  const t2 = [
    { type: 'tPaper', start: 0, end: 15.6 },
    // E1 glow fly-in "Level up" (cut at f11 into the pop)
    { type: 'tGlow', start: f2(0), end: e2(10), size: 175, blur: 12, words: [{ text: 'Level', t: f2(0), keys: LV }, { text: 'up', t: f2(1), keys: UP }] },
    // E3 "sound" rises sharp, "design" follows 57 ms later, 8.6 px higher at rest
    { type: 'tGlow', start: f2(23), end: e2(59), size: 116, y: 0.533, gap: 21, words: [{ text: 'sound', t: 0.7569 }, { text: 'design', t: 0.8136, dy: -8.6 }] },
    // E12 "Only on my": each word drops in from the upper left, 2 frames apart
    // E2 hand pop out of the point where "Level up" vanished (drawn hand, measured scale per frame)
    { type: 'tPop', start: f2(11), end: e2(22), mode: 'keys', icon: 'hand', w: 294, x: 0.498, y: 0.5, glow: 'rgba(250,214,96,.85)', keys: [[0, 0.046], [1, 0.235], [2, 0.44], [3, 0.63], [4, 0.83], [5, 0.93], [6, 0.99], [7, 1], [8, 1], [9, 0.96], [10, 0.915], [11, 0.86]] },
    // E4 blue + orange folder pop (mosaic look), orange 2 frames later in front
    { type: 'tPop', start: f2(60), end: e2(108), mode: 'grow', icon: 'blue', icon2: 'orange', w: 300, x: 0.447, y: 0.5, dx2: 0.5, dy2: 0.06, w2: 1.15, mosaic: 10 },
    // E5 / E6 / E11 enter big and settle (bezier .253,.348,0,.971 over 924 ms)
    { type: 'tPop', start: f2(109), end: e2(147), icon: 'blue', from: 2.09, w: 413, x: 0.5075, y: 0.498 },
    { type: 'tPop', start: f2(148), end: e2(187), icon: 'yellow', from: 1.98, w: 461, x: 0.5015, y: 0.496, glow: 'rgba(248,206,130,.9)' },
    // E7/E8 Finder window cut in moving, folders pop every 100 ms
    { type: 'tFinder', start: f2(188), end: e2(267) },
    // E9/E10 list cycler over the blurred window, white fade at the end
    { type: 'tCycler', start: f2(268), end: e2(347), items: [{ text: 'Crisp', t: f2(272), type: 9.128, cps: 0.0667 }, { text: 'Punchy', t: f2(294), type: 9.862, cps: 0.0667 }, { text: 'Cinematic', t: f2(316), type: 10.595, cps: 0.075 }] },
    { type: 'tPop', start: f2(349), end: e2(388), icon: 'yellow', from: 2.1, w: 413, x: 0.5075, y: 0.498, glow: 'rgba(248,206,130,.9)', cursor: [0.475, 0.255], cursorW: 150 },
    { type: 'tGlow', start: f2(389), end: e2(407), size: 116, words: [{ text: 'Only', t: f2(389), keys: ONLY }, { text: 'on', t: f2(391), keys: ON }, { text: 'my', t: f2(393), keys: MY }] },
    // E13 logo build (neutral badge and word instead of the sponsor's mark), black from f458
    { type: 'tBrand', start: f2(408), end: e2(465), text: 'studio', size: 150, black: 15.27 },
  ]

  root.NLS_FIXTURES = Object.assign(root.NLS_FIXTURES || {}, {
    t1: { seed: 1, look, scenes: t1 },
    t2: { seed: 1, look, scenes: t2 },
  })
})(typeof window !== 'undefined' ? window : globalThis)
