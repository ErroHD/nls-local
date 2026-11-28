// giant word above a clean caption (storytelling layout check)
;(function (root) {
  root.NLS_FIXTURES = Object.assign(root.NLS_FIXTURES || {}, {
    giantcap: {
      seed: 1,
      look: { palette: 'navy-mint', fonts: 'A', transition: 'none' },
      scenes: [
        { type: 'giantWord', start: 0.2, end: 1.6, text: 'UNTERSCHIED', side: 'left', y: 0.27, size: 0.17 },
        { type: 'wordCluster', caption: true, clean: true, band: 'center', start: 0.25, end: 1.6, words: [['Das', 0.3], ['ist', 0.45], ['der', 0.6], ['Unterschied.', 0.75]], key: 3, motion: 'slide', fontSet: 'A' },
      ],
    },
  })
})(typeof window !== 'undefined' ? window : globalThis)
