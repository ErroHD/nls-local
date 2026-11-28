;(function (root) {
  const W = (start, text) => text.split(' ').map((w, i) => [w, +(start + 0.08 + i * 0.22).toFixed(2)])
  root.NLS_FIXTURES = Object.assign(root.NLS_FIXTURES || {}, {
    frames: {
      seed: 2,
      look: { palette: 'navy-mint', fonts: 'A', transition: 'none' },
      scenes: [
        { type: 'frameWindow', start: 0.2, end: 2.6, aspect: '16:9' },
        { type: 'wordCluster', caption: true, start: 0.3, end: 2.5, band: 'right', words: W(0.3, 'ganz ohne Startkapital'), key: 2, fontSet: 'A' },
        { type: 'frameWindow', start: 3.0, end: 5.2, aspect: '2.35:1' },
        { type: 'wordCluster', caption: true, start: 3.1, end: 5.1, band: 'right', words: W(3.1, 'jeden einzelnen Monat'), key: 2, fontSet: 'B', accent: true },
      ],
    },
  })
})(typeof window !== 'undefined' ? window : globalThis)
