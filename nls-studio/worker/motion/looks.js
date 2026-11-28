/* Looks: palettes (REFERENZEN §9, contrast measured: WCAG + APCA), font sets A/B/C, safe-zone
   placement (§4 + house rules §0b) and the per-scene context every scene builder receives. */
;(function () {
  const M = window.M

  // Semantic colours from the house rules (§0b): green rgb(34,197,94), red rgb(239,68,68).
  // Measured: #22c55e on #121216 8.2:1 / Lc 57 -> large text only; dark ink on it 8.5:1 / Lc 59 -> large.
  // #ef4444 as text on dark is Lc 37 (fails) -> red text uses #ff6b6b (6.7:1, Lc 49, large only);
  // red fills that carry white text use #dc2626 (4.8:1, Lc 77). On light cards: green #15803d, red #b91c1c.
  M.SEM = {
    green: '#22c55e', greenInk: '#0b0d10', greenOnLight: '#15803d',
    red: '#ef4444', redText: '#ff6b6b', redFill: '#dc2626', redOnLight: '#b91c1c',
    card: '#121216', cardInk: '#ffffff', cardMuted: '#b8b8c2', // muted 9.5:1 / Lc 64
    paper: '#ffffff', paperInk: '#141418', paperMuted: '#6b6b75', // muted 5.3:1 / Lc 76
  }

  // ground/ink = full card; fill/fillInk = accent as a surface; acGround = accent text on ground;
  // acDark = accent text on dark / over footage (large sizes only where noted); card = own tile.
  M.PALETTES = {
    'navy-mint': { ground: '#0b1526', ink: '#f6f9fb', fill: '#64ca88', fillInk: '#0b1526', acGround: '#64ca88', acDark: '#64ca88', card: '#0e1a2e', cardInk: '#f6f9fb', muted: '#9aa6b8', dark: true },
    'black-orange': { ground: '#0a0a0c', ink: '#f4f1ea', fill: '#d63c14', fillInk: '#ffffff', acGround: '#ff7a50', acDark: '#ff7a50', card: '#121214', cardInk: '#f4f1ea', muted: '#b8b4ab', dark: true },
    'white-navy': { ground: '#fdfdfd', ink: '#08223d', fill: '#6159fd', fillInk: '#ffffff', acGround: '#6159fd', acDark: '#a5a1ff', card: '#fdfdfd', cardInk: '#08223d', muted: '#5b6b7d', dark: false },
    lime: { ground: '#c9fe24', ink: '#030704', fill: '#c9fe24', fillInk: '#030704', acGround: '#030704', acDark: '#c9fe24', card: '#0b0d08', cardInk: '#f2f5ea', muted: '#b4b9a8', dark: false, serifAccent: true },
    'night-ember': { ground: '#0f0f11', ink: '#ffffff', fill: '#e0401a', fillInk: '#ffffff', acGround: '#ff8a6a', acDark: '#ff8a6a', card: '#141416', cardInk: '#ffffff', muted: '#b8b8c2', dark: true, glow: '#ff3311' },
    'paper-vermillion': { ground: '#ebe7de', ink: '#141412', fill: '#c8361b', fillInk: '#ffffff', acGround: '#c8361b', acDark: '#ff8a6a', card: '#ebe7de', cardInk: '#141412', muted: '#5e5a52', dark: false },
    'cream-red': { ground: '#f2eee6', ink: '#1c1a18', fill: '#d63b2f', fillInk: '#ffffff', acGround: '#d63b2f', acDark: '#ff8a6a', card: '#f2eee6', cardInk: '#1c1a18', muted: '#5e5a52', area: '#ddd7c8', dark: false },
  }

  // A "Klar": Inter Display Black + Inter · B "Laut": Anton + Inter + serif second voice ·
  // C: Inter + Instrument Serif italic as the accent voice (one word, robj1 "*viral*").
  M.FONTSETS = {
    A: { display: { family: 'NInter', weight: 900, tracking: -0.045, lh: 0.94, upper: false, vs: "'opsz' 32" }, num: { family: 'NInter', weight: 900, tracking: -0.04, vs: "'opsz' 32" }, accentSerif: false },
    B: { display: { family: 'NAnton', weight: 400, tracking: 0.004, lh: 0.96, upper: true, vs: 'normal' }, num: { family: 'NAnton', weight: 400, tracking: 0.01, vs: 'normal' }, accentSerif: true },
    C: { display: { family: 'NInter', weight: 800, tracking: -0.04, lh: 0.98, upper: false, vs: "'opsz' 32" }, num: { family: 'NInter', weight: 800, tracking: -0.04, vs: "'opsz' 32" }, accentSerif: true },
  }
  M.fontCss = (f) => `font-family:'${f.family}',system-ui,sans-serif;font-weight:${f.weight};letter-spacing:${f.tracking}em;font-variation-settings:${f.vs};`
  M.BODY = `font-family:'NInter',system-ui,sans-serif;font-weight:600;font-variation-settings:'opsz' 22;`
  M.LABEL = `font-family:'NInter',system-ui,sans-serif;font-weight:800;letter-spacing:.02em;font-variation-settings:'opsz' 28;text-transform:uppercase;`
  M.SERIF = `font-family:'NSerif',Georgia,serif;font-style:italic;font-weight:400;letter-spacing:-.01em;`

  /**
   * Text box per band. Portrait (1080 x 1920): house rule = one focus point at y 0.45-0.50, right
   * edge <= 898 below y 803 (TikTok) so the axis sits at x 495; top band y 280-620 (x 92-987);
   * lower band y 900-1200 (captions sit at 0.68), right <= 868. Landscape (1920 x 1080): title safe
   * x 192-1728 / y 108-972; left/right thirds opposite the speaker, kept inside title safe (x 10-44 % / 56-90 %).
   */
  M.box = (band, W, H) => {
    const portrait = H >= W
    if (portrait) {
      if (band === 'top') return { cx: 540, cy: 470, x0: 110, x1: 970, y0: 300, y1: 640, w: 860, h: 320 }
      if (band === 'lower') return { cx: 485, cy: 1050, x0: 110, x1: 860, y0: 900, y1: 1200, w: 750, h: 300 } // above captions at 0.68
      const cy = Math.round(H * 0.47)
      return { cx: 495, cy, x0: 110, x1: 880, y0: cy - 330, y1: cy + 330, w: 770, h: 660 }
    }
    const S = 1080
    if (band === 'left') return { cx: 521, cy: 540, x0: 192, x1: 850, y0: 260, y1: 820, w: 658, h: 560 }
    if (band === 'right') return { cx: 1399, cy: 540, x0: 1070, x1: 1728, y0: 260, y1: 820, w: 658, h: 560 }
    if (band === 'top') return { cx: W / 2, cy: 300, x0: 192, x1: W - 192, y0: 120, y1: 480, w: W - 384, h: 360 }
    if (band === 'lower') return { cx: W / 2, cy: 780, x0: 192, x1: W - 192, y0: 600, y1: 960, w: W - 384, h: 360 }
    return { cx: W / 2, cy: S / 2, x0: 192, x1: W - 192, y0: 120, y1: 960, w: W - 384, h: 840 }
  }

  /** Safe rectangle checks used by tests and by the fitter. */
  M.safeOk = (r, W, H) => {
    if (H >= W) {
      if (r.left < 92 || r.right > 987 || r.top < 279 || r.bottom > 1531) return false
      if (r.bottom > 803 && r.right > 898) return false
      if (r.bottom > 1149 && r.right > 868) return false
      return true
    }
    return r.left >= 192 && r.right <= W - 192 && r.top >= 108 && r.bottom <= H - 108
  }

  M.look = (look = {}, seed = 1) => {
    const rand = M.rng((seed >>> 0) * 2654435761)
    const names = Object.keys(M.PALETTES)
    const pname = M.PALETTES[look.palette] ? look.palette : names[Math.floor(rand() * 5)]
    const fname = M.FONTSETS[look.fonts] ? look.fonts : 'ABC'[Math.floor(rand() * 3)]
    return { palette: pname, pal: M.PALETTES[pname], fonts: fname, fs: M.FONTSETS[fname], transition: look.transition || 'iris' }
  }
})()
