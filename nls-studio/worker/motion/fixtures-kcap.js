/* K captions + word cards, 1:1 against the references (docs/video-style/rebuild/kcap.md):
     kcap-k1  K1 (SnapTik 7703759827226430728) 0.0-12.0 s: letterbox, every caption phrase, chapter card #1,
              the blue / white card run "Your parents, your city, your school, your upbringing,"
     kcap-k2  K2 (SnapTik 7685482107677723922) 0.0-6.4 s and 12.0-13.0 s: centre-anchored line + block bars,
              rising / descending key words with strobe, EVERYTHING shout card, "for free." stepped pair,
              single-word b-roll captions, title karaoke card, "Seriously," card
   Every time is a native frame of the 60 fps reference (n / 60), so renders line up frame by frame with
   tools/compare_strip.py. Positions, sizes, offsets and settle times are the fitted values (kcap.md).
   Not in this family (left to the base picture): K1 inset frame, BUT giant word, money strobe cuts. */
;(function (root) {
  const f = (n) => n / 60
  const e = (n) => (n + 0.5) / 60 // scene end between the last frame shown and the next one
  const look = { palette: 'navy-mint', fonts: 'A', transition: 'none' }
  const cap = (o) => ({ type: 'wordCluster', caption: true, lead: 0, ...o })

  const k1 = [
    { type: 'letterbox', start: 0, end: f(61) },
    // talking head, one line left-aligned, every word rises 0.097 H into place, white block-out 100 ms
    cap({ start: 0, end: e(44), words: [['Here', f(0)], ['are', f(8)], ['six', f(18)]], lines: [{ w: [0, 1, 2], size: 0.0742, x: 0.5529, base: 0.418 }], dir: 'up', by: 0.0967, settle: 0.7, blockOut: true }),
    // lone key word slides in from the right (0.084 W)
    cap({ start: f(45), end: e(67), words: [['habits', f(45)]], lines: [{ w: [0], size: 0.1436, x: 0.544, base: 0.4505 }], dir: 'left', by: 0.0835, settle: 1.122 }),
    // b-roll: centred line, rising words, strobing block-out, the shot's zoom-out carries the captions
    cap({ start: f(68), end: e(147), words: [['that', f(68)], ['you', f(77)], ['need', f(94)], ['to', f(104)], ['quit', f(112)]], lines: [{ w: [0, 1, 2, 3, 4], size: 0.0616, align: 'center', x: 0.5, base: 0.7672 }], dir: 'up', by: 0.1002, settle: 2.28, blockOut: 'strobe', zoom: [1.0912, 0.9896] }),
    // inset shot: karaoke line, the spoken word bright, the others at 27 %, ease-out zoom of the shot
    cap({ start: f(148), end: e(198), karaoke: true, words: [['in', f(148)], ['your', f(157)], ['20s,', f(167)]], lines: [{ w: [0, 1, 2], size: 0.085, align: 'center', x: 0.5, base: 0.776 }], zoom: [0.8724, 1.0081, 2.5] }),
    // cluster: small line slides in, key word strobes in and rises, small line below rises
    cap({
      start: f(199),
      end: e(304),
      words: [['if', f(199), { dir: 'left', by: 0.0785 }], ["you're", f(209), { dir: 'left', by: 0.0789 }], ['serious', f(222), { dir: 'up', by: 0.0911, strobe: true }], ['about', f(257), { dir: 'up', by: 0.0913 }], ['becoming', f(269), { dir: 'up', by: 0.0913 }]],
      lines: [
        { w: [0, 1], size: 0.053, x: 0.4871, base: 0.3834 },
        { w: [2], size: 0.1676, x: 0.4832, base: 0.494 },
        { w: [3, 4], size: 0.053, align: 'right', x: 0.7945, base: 0.5369 },
      ],
      settle: 5.05,
      zoom: [0.9556, 1.002],
    }),
    cap({ start: f(305), end: e(350), words: [['SUCCESSFUL', f(305), { strobe: true }]], track: -0.04, lines: [{ w: [0], size: 0.1603, align: 'center', x: 0.4974, base: 0.5683 }], dir: 'up', by: 0.0848, settle: 5.78, zoom: [0.982, 1] }),
    { type: 'chapterCard', start: f(351), end: e(394), n: 1, label: 'Six Habits' },
    cap({
      start: f(395),
      end: e(470),
      words: [['blaming', f(395), { dir: 'left', by: 0.0787 }], ['everything', f(428), { dir: 'up', by: 0.0907 }]],
      lines: [
        { w: [0], size: 0.0525, x: 0.0392, base: 0.4303 },
        { w: [1], size: 0.136, x: 0.0392, base: 0.5261 },
      ],
      settle: 7.81,
      zoom: [0.9724, 1.0022],
    }),
    // black caption on the (not rebuilt) giant BUT
    cap({ start: f(497), end: e(542), words: [['yourself.', f(497)]], ink: '#000000', lines: [{ w: [0], size: 0.103, x: 0.6384, base: 0.4634 }], dir: 'left', by: 0.073, settle: 9.0 }),
    // card run: blue / white K1 plates, words rise or slide, 100 ms exit whip at 0.57 frame / s
    { type: 'colorCard', variant: 'blue', start: f(543), end: e(590), words: [['Your', f(543)], ['parents,', f(552)]], size: 0.178, track: -0.063, base: 0.5758, dir: 'up', by: 0.0945, settle: 9.81, exit: { dir: 'left', dur: 0.0917, by: 0.0523 } },
    { type: 'colorCard', variant: 'light', start: f(591), end: e(631), words: [['your', f(591)], ['city,', f(601)]], size: 0.175, track: -0.058, base: 0.5765, dir: 'left', by: 0.085, settle: 10.54, exit: { dir: 'up', dur: 0.0917, by: 0.0523 } },
    { type: 'colorCard', variant: 'blue', start: f(632), end: e(665), words: [['your', f(632)], ['school,', f(641)]], size: 0.181, track: -0.055, base: 0.5776, dir: 'up', by: 0.0975, settle: 11.065, exit: { dir: 'right', dur: 0.069, by: 0.039 } },
    { type: 'colorCard', variant: 'light', start: f(666), end: e(714), words: [['your', f(666), { dir: 'right', by: 0.081 }], ['upbringing,', f(680), { dir: 'up', by: 0.0896 }]], size: 0.166, base: 0.57, settle: 11.86 },
    cap({ start: f(715), end: e(721), words: [['your', f(715)]], lines: [{ w: [0], size: 0.0513, x: 0.5827, base: 0.3565 }], dir: 'left', by: 0.075, settle: 13.21 }),
  ]

  const k2 = [
    // centre-anchored line: words cut in without motion, the line re-centres on x 0.70; then 3 white bars
    cap({ start: 0, end: e(58), words: [['Everyone', f(0)], ['keeps', f(27)], ['asking', f(41)]], lines: [{ w: [0, 1, 2], size: 0.0585, align: 'center', x: 0.6985, base: 0.4489 }], gap: 0.23, motion: 'cut', grow: 'center', bars: true, blockBox: [0.8, 0.24] }),
    cap({ start: f(59), end: e(76), words: [['me', f(59)]], lines: [{ w: [0], size: 0.145, x: 0.6369, base: 0.485 }], dir: 'up', by: 0.0839, settle: 1.247 }),
    cap({
      start: f(77),
      end: e(141),
      words: [['why', f(77), { dir: 'up', by: 0.0806 }], ["I'm", f(95), { dir: 'up', by: 0.0787 }], ['revealing', f(104), { dir: 'down', by: 0.0755, strobe: true }]],
      lines: [
        { w: [2], size: 0.168, x: 0.4963, base: 0.494 },
        { w: [0, 1], size: 0.053, x: 0.5007, base: 0.541 },
      ],
      gap: 0.25,
      settle: 2.35,
    }),
    // shout card: UPPERCASE, strobe-in, rise 0.082 H, 2 % shrink, K2 blue plate
    { type: 'colorCard', variant: 'blue', plate: 'k2', shout: true, start: f(142), end: e(177), words: [['everything', f(142)]], size: 0.18, track: -0.062, x: 0.497, base: 0.568, by: 0.0816, settle: 2.886, zoom: [1.017, 1] },
    // stepped pair: "for" rises, "free." drops in from above onto the same baseline
    { type: 'colorCard', variant: 'light', plate: 'k2', stepped: true, start: f(178), end: e(212), words: [['for', f(178), { by: 0.079 }], ['free.', f(189), { by: 0.0684 }]], size: 0.138, track: -0.06, x: 0.501, base: 0.537, settle: 3.505 },
    // b-roll: one word at a time, centred, no motion
    ...[
      ['Why', 213, 224],
      ['is', 225, 231],
      ['my', 232, 240],
      ['course', 241, 260],
      ['free?', 261, 278],
    ].map(([w, a, b]) => cap({ start: f(a), end: e(b), words: [[w, f(a)]], lines: [{ w: [0], size: 0.053, align: 'center', x: 0.5, base: 0.522 }], motion: 'cut' })),
    // title card: small UPPERCASE karaoke line, slow zoom-in, ease-in drift left at the end
    {
      type: 'colorCard',
      variant: 'light',
      plate: 'k2',
      title: true,
      start: f(279),
      end: e(377),
      words: [['Why', f(279)], ['did', f(290)], ['I', f(297)], ['shut', f(302)], ['down', f(317)], ['a', f(325)], ['profitable', f(331)], ['business', f(358)]],
      size: 0.0603,
      gap: 0.235,
      x: 0.4932,
      base: 0.524,
    },
    { type: 'colorCard', variant: 'blue', plate: 'k2', title: true, upper: false, start: f(378), end: e(384), words: [['making', f(378)], ['over', 6.62]], size: 0.065, gap: 0.25, lines: [{ w: [0, 1], size: 0.065, x: 0.3085, base: 0.5272 }], dir: 'left', by: 0.086, settle: 8.09, zoom: [1, 1], exit: false },
    // not a scene type: keeps 6.4-12.0 inside one render segment so every frame time stays exact
    { type: 'kcapGap', start: e(384), end: f(720) },
    cap({ start: f(720), end: e(729), karaoke: true, upper: true, words: [["I'm", f(700)], ['already', f(705)], ['rich.', f(710)]], lines: [{ w: [0, 1, 2], size: 0.0575, align: 'center', x: 0.497, base: 0.522 }], gap: 0.21 }),
    { type: 'colorCard', variant: 'light', plate: 'k2', start: f(730), end: e(768), words: [['Seriously,', f(730), { strobe: true }]], size: 0.18, track: -0.073, x: 0.4955, base: 0.574, by: 0.0873, settle: 12.737, zoom: [1.026, 1] },
    cap({ start: f(769), end: e(780), words: [['I', f(769)], ["don't", f(776)]], lines: [{ w: [0, 1], size: 0.0548, x: 0.1785, base: 0.4645 }], gap: 0.22, dir: 'up', by: 0.08, settle: 14.13, zoom: [1, 1.0057] }),
  ]


  // K4 (SnapTik 7650887429414571285, 9:16, 30 fps) 0-2 s: the same engine inside the 16:9 band across the
  // middle (y 656-1264 here, 654-1266 in K4); positions and sizes are fractions of the band
  const g = (n) => n / 30
  const ge = (n) => (n + 0.5) / 30
  const k4 = [
    cap({
      start: 0,
      end: ge(36),
      words: [['If', g(0), { dir: 'left', by: 0.0306 }], ["you're", g(4), { dir: 'left', by: 0.0285 }], ['between', g(8), { dir: 'up', by: 0.0577 }], ['the', g(19), { dir: 'up', by: 0.0236 }], ['age', g(27), { dir: 'up', by: 0.0236 }], ['of', g(30), { dir: 'up', by: 0.0236 }]],
      lines: [
        { w: [0, 1], size: 0.0534, x: 0.5758, base: 0.4507 },
        { w: [2], size: 0.16, x: 0.5751, base: 0.5665 },
        { w: [3, 4, 5], size: 0.052, align: 'right', x: 0.913, base: 0.6066 },
      ],
      settle: 1.35,
    }),
    cap({ start: g(37), end: ge(59), words: [['16', g(37), { dir: 'left', by: 0.0945 }]], lines: [{ w: [0], size: 0.26, x: 0.6895, base: 0.6135 }], settle: 1.905 }),
  ]

  // planner path (no explicit layout): planCaptions() output for a German sample, plus cards with the
  // fields planCinema sends, to check the automatic layout in both orientations
  const W = (start, text, step = 0.24) => text.split(' ').map((w, i) => [w, +(start + 0.06 + i * step).toFixed(3)])
  const cards = [
    { type: 'colorCard', variant: 'light', start: 10.0, end: 11.2, words: W(10.0, 'Deine Eltern, deine Stadt,') },
    { type: 'colorCard', variant: 'blue', start: 11.3, end: 12.6, words: W(11.3, 'kein Kurs, kein Coaching,'), strike: [1, 3] },
    { type: 'colorCard', variant: 'blue', plate: 'k2', shout: true, start: 12.7, end: 13.3, words: W(12.7, 'alles') },
    { type: 'colorCard', variant: 'light', plate: 'k2', stepped: true, start: 13.4, end: 14.0, words: W(13.4, 'für immer.', 0.18) },
    { type: 'colorCard', variant: 'light', plate: 'k2', title: true, start: 14.1, end: 15.7, words: W(14.1, 'warum ich mein Business geschlossen habe', 0.2) },
  ]

  root.NLS_FIXTURES = Object.assign(root.NLS_FIXTURES || {}, {
    'kcap-k1': { seed: 1, look, scenes: k1 },
    'kcap-k2': { seed: 1, look, scenes: k2 },
    'kcap-k4': { seed: 1, look, scenes: k4 },
    'kcap-auto': { seed: 1, look, scenes: [...[{"type":"wordCluster","caption":true,"band":"right","start":0.26,"end":1.415,"words":[["Ich",0.3],["habe",0.59],["mit",0.88],["17",1.17]],"motion":"slide","key":3},{"type":"wordCluster","caption":true,"band":"right","start":1.42,"end":1.865,"words":[["angefangen,",1.46]],"motion":"slide","key":0,"strobe":true},{"type":"wordCluster","caption":true,"band":"right","start":1.87,"end":3.185,"words":[["online",1.91],["Geld",2.2],["zu",2.49],["verdienen.",2.78]],"motion":"slide","key":1},{"type":"wordCluster","caption":true,"band":"right","start":3.19,"end":4.345,"words":[["Mein",3.23],["erster",3.52],["Monat",3.81],["brachte",4.1]],"motion":"slide","key":2,"blockOut":true},{"type":"wordCluster","caption":true,"band":"right","start":4.35,"end":5.085,"words":[["fünftausend",4.39],["Euro,",4.68]],"motion":"slide","key":0},{"type":"wordCluster","caption":true,"band":"right","start":5.09,"end":6.245,"words":[["und",5.13],["dann",5.42],["kam",5.71],["der",6]],"motion":"slide","key":2},{"type":"wordCluster","caption":true,"band":"right","start":6.25,"end":6.695,"words":[["Moment,",6.29]],"motion":"slide","key":0},{"type":"wordCluster","caption":true,"band":"right","start":6.7,"end":8.015,"words":[["der",6.74],["alles",7.03],["verändert",7.32],["hat.",7.61]],"motion":"slide","key":2},{"type":"wordCluster","caption":true,"band":"right","start":8.02,"end":9.79,"words":[["Disziplin",8.06],["schlägt",8.35],["Talent.",8.64]],"motion":"slide","key":2}], ...cards] },
    'kcap-auto-k2': { seed: 1, look, scenes: [{"type":"wordCluster","caption":true,"band":"right","start":0.26,"end":1.415,"words":[["Ich",0.3],["habe",0.59],["mit",0.88],["17",1.17]],"motion":"rise","key":3,"lead":0,"align":"center","x":0.7,"y":0.43},{"type":"wordCluster","caption":true,"band":"right","start":1.42,"end":1.865,"words":[["angefangen,",1.46]],"motion":"rise","key":0,"lead":0,"align":"center","x":0.7,"y":0.43,"strobe":true},{"type":"wordCluster","caption":true,"band":"right","start":1.87,"end":3.185,"words":[["online",1.91],["Geld",2.2],["zu",2.49],["verdienen.",2.78]],"motion":"rise","key":1,"lead":0,"align":"center","x":0.7,"y":0.43},{"type":"wordCluster","caption":true,"band":"right","start":3.19,"end":4.345,"words":[["Mein",3.23],["erster",3.52],["Monat",3.81],["brachte",4.1]],"motion":"rise","key":2,"lead":0,"align":"center","x":0.7,"y":0.43},{"type":"wordCluster","caption":true,"band":"right","start":4.35,"end":5.085,"words":[["fünftausend",4.39],["Euro,",4.68]],"motion":"rise","key":0,"lead":0,"align":"center","x":0.7,"y":0.43},{"type":"wordCluster","caption":true,"band":"right","start":5.09,"end":6.245,"words":[["und",5.13],["dann",5.42],["kam",5.71],["der",6]],"motion":"rise","key":2,"lead":0,"align":"center","x":0.7,"y":0.43},{"type":"wordCluster","caption":true,"band":"right","start":6.25,"end":6.695,"words":[["Moment,",6.29]],"motion":"rise","key":0,"lead":0,"align":"center","x":0.7,"y":0.43},{"type":"wordCluster","caption":true,"band":"right","start":6.7,"end":8.015,"words":[["der",6.74],["alles",7.03],["verändert",7.32],["hat.",7.61]],"motion":"rise","key":2,"lead":0,"align":"center","x":0.7,"y":0.43},{"type":"wordCluster","caption":true,"band":"right","start":8.02,"end":9.79,"words":[["Disziplin",8.06],["schlägt",8.35],["Talent.",8.64]],"motion":"rise","key":2,"lead":0,"align":"center","x":0.7,"y":0.43}] },
  })
})(typeof window !== 'undefined' ? window : globalThis)
