/* Fixtures for the P family (scenes/ref-p.js): 'p1' recreates preview-1.mp4 0-15.8 s frame by frame,
   'p2' runs the same template with preview-2.mp4's texts and timings. Every scene window is given in
   60 fps frames of the reference (first and last visible frame), so cuts land on the same frame. */
;(function (root) {
  const F = (f) => +(f / 60 - 0.0015).toFixed(4) // a moment just before frame f
  const S = (f0, f1) => ({ start: Math.max(0, +((f0 - 0.25) / 60).toFixed(4)), end: +((f1 + 0.25) / 60).toFixed(4) })
  const shots = (list) => list.map(([f, v, n]) => (n == null ? [F(f), v] : [F(f), v, n]))
  const steps = (list) => list.map(([f, n]) => [F(f), n])

  const p1 = [
    { type: 'pType', ...S(0, 33), text: 'In 2024', times: [2, 5, 10, 10, 13, 16, 20].map(F), roll: [F(22), F(33), 1.294] },
    { type: 'pArc', ...S(34, 66), text: 'In 2026', dotAt: F(56) },
    { type: 'pGrid', variant: 'ui', ...S(67, 76) },
    { type: 'pGrid', variant: 'dash', ...S(77, 80) },
    {
      type: 'pPrompt', ...S(81, 171), text: 'Make my landing page look premium',
      shots: shots([[81, 0, 3], [86, 1, 6], [92, 2, 10], [98, 3, 13], [103, 4, 15], [109, 5, 19], [115, 6, 22], [120, 7, 25],
        [126, 0, 29], [132, 1, 33], [137, 2, 33], [143, 3, 33], [149, 4, 33], [155, 5, 33], [160, 6, 33], [166, 7, 33]]),
    },
    { type: 'pBurst', ...S(172, 206), text: 'Every agent can now learn new skills.', typeAt: F(172), counts: [3, 5, 9, 11, 15, 18, 21, 24, 27, 29, 34, 37] },
    { type: 'pGrid', variant: 'text', ...S(207, 211), text: 'Every agent can now learn new skills.' },
    { type: 'pWall', ...S(212, 281), text: 'Every agent can now learn new skills.' },
    { type: 'pGrid', variant: 'box', ...S(215, 219), text: 'Every agent can now learn new skills.' },
    { type: 'pSlam', ...S(282, 320), text: 'BUT', dotAt: F(301) },
    { type: 'pMosaic', ...S(321, 331) },
    {
      type: 'pCaption', ...S(326, 369), text: 'Most still ship the same slop.', x: 0.2302, y: 0.5278, size: 91.4,
      steps: steps([[326, 4], [337, 9], [340, 10], [341, 13], [342, 15], [343, 17], [344, 19], [345, 21], [346, 23], [347, 24], [348, 26], [349, 28], [350, 30]]),
      accent: [F(332), F(336) + 0.01, 0.448, 0.389], glitch: [[F(347), F(348) + 0.01], [F(353), F(354) + 0.01]],
    },
    { type: 'pDotWord', ...S(370, 408), text: 'slop', preUntil: F(375), preSteps: steps([[370, 2]]), invert: [[F(394), F(399) + 0.01], [F(406), F(408) + 0.01]] },
    {
      type: 'pIcons', ...S(409, 452), text: 'every site worth sharing',
      items: [
        { t: F(409), name: 'Orbit', glyph: 'ring', bg: '#16161a', fg: '#f2f2f2' },
        { t: F(413), name: 'Vertex', glyph: 'tri', bg: '#000000', fg: '#ffffff', rim: '#000' },
        { t: F(418), name: 'Frame', glyph: 'bolt', bg: '#0b0b0b', fg: '#ffffff' },
        { t: F(422), name: 'Palette', glyph: 'stack', bg: '#f4f4f4', fg: '#e5503a' },
        { t: F(427), name: 'Cube', glyph: 'cube', bg: '#f1f1f1', fg: '#1b1b1b' },
        { t: F(431), name: 'Notes', glyph: 'letter', letter: 'N', bg: '#fbfbfb', fg: '#111111' },
        { t: F(435), name: 'Spark', glyph: 'spark', bg: '#d97757', fg: '#ffffff' },
        { t: F(440), name: 'Lovely', glyph: 'heart', bg: '#141416', fg: '#ff5a8a' },
        { t: F(444), name: 'Prism', glyph: 'hex', bg: '#0e1b1d', fg: '#33c6cf' },
        { t: F(449), name: 'Replay', glyph: 'plus', bg: '#f4f4f4', fg: '#f05223' },
      ],
    },
    { type: 'pTunnel', ...S(453, 482), text: 'starts with', burstAt: F(470) },
    { type: 'pTube', ...S(483, 535), text: 'Great', italicFor: 0.06 },
    { type: 'pBeam', ...S(536, 589), text: 'Skill' },
    { type: 'pRing', ...S(590, 662), text: 'and every great skill', ringAt: F(594), phases: [[F(590), 'none'], [F(594), 'purple'], [F(622), 'flash'], [F(624), 'blue'], [F(652), 'fade']] },
    { type: 'pCaption', ...S(663, 695), text: 'lives on', x: 1006 / 1920, y: 572 / 1080, size: 91, fringe: false, steps: steps([[668, 2], [670, 3], [672, 4], [674, 5], [678, 8]]) },
    {
      type: 'pPosts', ...S(696, 783), text: 'Skillry.', steps: steps([[697, 1], [699, 2], [701, 3], [703, 4], [705, 5], [706, 6], [708, 7], [710, 8]]),
      posts: [
        { t: F(701), lines: 5, img: '#f4f4f6', seed: 1 }, { t: F(719), lines: 4, img: '#0b0b0b', seed: 2 }, { t: F(725), lines: 3, img: '#f2f2f2', label: 'Now in 20 languages', seed: 3 },
        { t: F(737), lines: 3, img: '#f2f2f2', label: 'Skills in English', seed: 4 }, { t: F(743), lines: 3, img: '#1f5cff', seed: 5 }, { t: F(749), lines: 6, img: '#c9c08a', seed: 6 },
        { t: F(755), lines: 2, img: '#0d0d0d', seed: 7 }, { t: F(760), lines: 4, img: '#f08a6a', seed: 8 }, { t: F(766), lines: 3, img: '#f2f2f2', label: 'Now in 15 languages', seed: 9 },
        { t: F(772), lines: 3, img: '#f2f2f2', label: 'Now in 9 languages', seed: 10 }, { t: F(778), lines: 3, img: '#e6e6e6', seed: 11 },
      ],
    },
    { type: 'pLogo', ...S(784, 948), glyph: '/', phases: { dash: F(784), disc: F(790), mark: F(796), light: F(856), black: F(946) } },
  ]

  root.NLS_FIXTURES = Object.assign(root.NLS_FIXTURES || {}, {
    p1: { seed: 1, look: { palette: 'navy-mint', fonts: 'A', transition: 'none' }, scenes: p1 },
  })
})(typeof window !== 'undefined' ? window : globalThis)
