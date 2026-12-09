/* Cinema scenes from the 2026-11-07 references (docs/video-style/REFERENZEN.md §0c). Captions and word
   cards are 1:1 rebuilds of K1 / K2 / K4, measured frame by frame (docs/video-style/rebuild/kcap.md):
   wordCluster  caption: true  kinetic captions. Every word cuts in at its time and eases from an entrance
                offset (rise from below, slide in from the right, ...) into its place; all words of a phrase
                settle together just before the phrase ends, so late words travel faster. One big key word
                (optional strobe-in), small lines above-left / below-right of it, karaoke lines, the white
                block-out exit, the shot's slow zoom, centre-anchored growth (K2). Portrait: inside the 16:9
                band across the middle (K4), same proportions.
                caption: false  the older kinetic cluster beside the speaker (planCinema clusters: true)
   colorCard    full-frame blue / white plate (sampled from K1 or K2) with the spoken words landing the same
                way; variants: shout (UPPERCASE strobe-in + rise), stepped pair, title karaoke card, exit whip;
                legacy: huge word, red strike-through, icon tile
   chapterCard  paper note "#n" on a dark desk for numbered points ("Fehler Nummer 2")
   letterbox    K1 intro bars
   Words come as [text, t] / [text, t, dir | opts] / { text, t, ...opts } with absolute output seconds.
   Hard cut in, hard cut out: the references cut, they never fade a caption or a card. */
;(function () {
  const { reg } = window.SC
  const words = (arr) =>
    (arr || [])
      .map((w) => (Array.isArray(w) ? { text: w[0], t: w[1] } : w))
      .filter((w) => w && String(w.text || '').trim())
      .map((w) => ({ text: M.clean(w.text), t: Number(w.t) }))
  const TIGHT = (px, wt = 850) => `font-family:'NInter',system-ui,sans-serif;font-weight:${wt};font-variation-settings:'opsz' 32;letter-spacing:-.035em;line-height:1.02;font-size:${px}px;`
  const RED = '#e5322d'

  // ------------------------------------------------------------------ K engine (kcap.md)
  // Inter at 790 / opsz 20 / -0.05 em matches the references' Helvetica-Now-like Bold: stem 0.24 of the
  // cap height, width / height of "Here", "habits", "serious", "SUCCESSFUL" within 2 % (measured in Chrome;
  // Inter runs ~2 % wider than the reference face at the -0.04 em the specs give, so it is set 0.01 em tighter).
  const KW = 790
  const KASC = 0.865 // baseline below the top of a line-height:1 Inter box (measured)
  const KCAP = 0.73 // cap height and lowercase ascenders (h, b, l) of Inter, em
  const KX = 0.546 // x-height, em
  const KGAP = 0.13 // word gap, em: ink to ink 0.14-0.15 em as in K1 ("Here are six", "Your parents,")
  const KTRACK = -0.05
  const KDIM = 0.27 // karaoke: words not spoken right now (white 0.28 in K1, #0346B6 0.25 in K2)
  // caption faces per look (user 2026-11-10: really different captions): 'montI' the bold italic of the NLS
  // reference (Montserrat ExtraBold Italic), 'anton' narrow poster caps, 'unbounded' wide geometric,
  // 'fredoka' rounded; anything else is Inter
  const FACES = {
    montI: `font-family:'NMontI',sans-serif;font-style:italic;`,
    mont: `font-family:'NMont',sans-serif;`,
    anton: `font-family:'NAnton',sans-serif;`,
    unbounded: `font-family:'NUnbounded',sans-serif;`,
    fredoka: `font-family:'NFredoka',sans-serif;`,
    serif: `font-family:'NSerif',serif;font-style:italic;`,
    play: `font-family:'NPlay',serif;font-style:italic;`,
    // luxury captions (Erik 2026-12-07): a Didone serif, a quiet grotesk and the upright Instrument Serif
    imbue: `font-family:'NImbue',serif;font-variation-settings:'opsz' 40;`,
    onest: `font-family:'NOnest',sans-serif;`,
    serifUp: `font-family:'NSerif',serif;font-style:normal;`,
    inter: `font-family:'NInter',system-ui,sans-serif;font-variation-settings:'opsz' 20;`,
  }
  const kfont = (px, wt = KW, tr = KTRACK, fam = null) => (FACES[fam] ?? `font-family:'NInter',system-ui,sans-serif;font-variation-settings:'opsz' 20;`) + `font-weight:${wt};letter-spacing:${tr}em;line-height:1;white-space:pre;font-variant-numeric:proportional-nums;font-size:${M.f(px, 2)}px;` // proportional figures like the references ("16", "20s,"), nothing counts in place
  // Each word eases along (1 - e^(-3u)) / (1 - e^(-3)), u running from its own cut-in to the phrase's settle
  // time (fit on 33 words of K1 / K2: rms 0.6 px at 1080)
  const kease = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : (1 - Math.exp(-3 * u)) / (1 - Math.exp(-3)))
  // strobe-in: visible 33 ms, hidden 33, visible 33, hidden 33, then steady (2 frames each at 60 fps)
  const strobeOff = (st) => {
    const ph = Math.floor((st + 0.004) * 30)
    return ph === 1 || ph === 3
  }
  // entrance offsets as (x, y) unit vectors: 'up' rises from below, 'left' slides in from the right
  const DIR = { up: [0, 1], down: [0, -1], left: [1, 0], right: [-1, 0] }
  // measured offsets: rise 0.085-0.10 H (K1 0.096, K2 0.083), slide 0.079-0.086 W
  const BY = { v: 0.09, h: 0.081 }

  /** the picture the layout lives in: the frame, or in 9:16 the 16:9 band across the middle (K4) */
  const kframe = (s, c) => {
    if (!c.portrait || s.full) return { x: 0, y: 0, w: c.W, h: c.H }
    const h = Math.round((c.W * 9) / 16)
    return { x: 0, y: Math.round((c.H - h) / 2), w: c.W, h }
  }
  const kwords = (arr) =>
    (arr || [])
      .map((w) => {
        if (!Array.isArray(w)) return { ...w }
        const o = w[2] && typeof w[2] === 'object' ? w[2] : w[2] ? { dir: w[2] } : {}
        return { ...o, text: w[0], t: w[1] }
      })
      .filter((w) => w && String(w.text || '').trim())
      .map((w, i) => ({ ...w, i, text: M.clean(w.text).replace(/'/g, '’'), t: Number(w.t) })) // typographic apostrophe (you’re) as in the references
  /** [from, to] linear over the scene, or [from, to, p]: ease-out 1 - (1 - u)^p (K1's inset shot zoom) */
  const lerp2 = (v, a, b) => {
    if (!Array.isArray(v)) return 1
    const u = M.clamp(a / Math.max(1e-6, b))
    return M.lerp(Number(v[0]), Number(v[1]), v[2] ? 1 - Math.pow(1 - u, Number(v[2])) : u)
  }

  // Card plates: K1 / K2 backgrounds with the text masked out, fitted smooth (residual < 1 level mean)
  // and sampled on a 17 x 10 grid whose corners are the frame corners; the browser interpolates between.
  const PLATES = {
    k1blue:
      '5c88c23e73bc2865b81a5bb51055b30951b2054eb1034db1024cb0014bb0004ab0004ab00049b00049af0048af0148ae0148ad4578bd2d68b91e5eb61458b40d53b30951b20750b1064fb1054eb1044db1034db0024cb0014bb0004ab00049af0049af0048af346dbb2362b8195bb61357b40f55b40d54b30c53b30b52b30a52b30951b20850b2064fb1044eb1024cb0014bb0004ab00049af2b68ba2060b81a5cb7175ab61559b61459b61458b61358b61257b51156b50f55b40c53b30951b2064fb2044db1024cb0014bb02967ba2363b92061b91f60b91f60b91f60b91f60b91e60b91d5fb81b5db8185bb71458b61056b40c53b30851b2054eb1034db02d6abc2b69bc2b69bd2b69bd2c6abd2d6abe2d6abd2c69bd2967bc2665bb2262ba1e5fb9195cb71358b50e55b40a52b2064fb13670c03771c03872c13a73c23c74c23c75c23c74c23a73c23771c1336ebf2f6bbe2967bc2363ba1c5eb8165ab61056b40b52b34279c4457bc5487dc64a7fc74c80c74c80c74c80c7497ec6467cc54179c43c75c23570c02e6bbe2766bc1f60b9185bb71156b55184c95587ca5989cb5b8bcc5c8ccc5d8ccc5b8bcc5989cb5587ca5083c84a7fc64379c43b74c2326ebf2967bc2061b9175bb76290cd6793cf6a95d06c97d16d97d16d97d16b96d16894d06491cf5f8dcd5889cb5183c9487dc63f76c3346fc02a68bc1e60b9',
    k1white:
      'd4e1f1d0ddf0d5e1f1dfe7f5eaeff8f4f7fbfafbfdfdfdfefbfcfef5f7fcebf0f9dfe8f5d2def1c6d6edbccfeab6cbe8b6cbe8ccdbefd2dff1dce6f4e7eef7f2f5fbfafbfdfefefffefefffbfbfdf3f6fbe9eff8dee7f4d2dff1c8d8edc1d3ebbdd0eabfd2ebd1def0dbe5f3e6edf7f0f4faf8fafdfefefffffffffefefef9fafdf1f5fae8eef7dee7f4d4e0f1ccdaefc6d7edc5d6edc8d7eedbe5f4e6edf7f0f4faf8f9fdfdfdfefffffffffffffdfdfef8f9fcf0f4fae7eef7dfe7f5d7e2f2d0ddf0ccdbefccdaefcedbf0e8eef7f1f4faf8fafdfdfdfefffffffffffffffffffcfcfef6f8fcf0f3fae8eef7e1e9f5dae4f3d5e1f1d1def1d0ddf0d1ddf1f2f5fbf9fafdfdfdfefffffffffffffffffffefefffbfcfdf6f8fcf0f4faeaeff8e3ebf6dde7f4d8e3f3d4e0f1d2def1d0ddf0f9fafdfdfdfefffffffffffffffffffffffffdfdfefafbfdf6f8fcf2f5faecf1f9e6edf7e0e9f5dbe5f3d5e1f2d0ddf0cbdaeffdfdfefffffffffffffffffffffffffefefffdfdfefbfbfdf8f9fcf4f6fbeff3f9e9eef8e2eaf6dbe5f3d4e0f1ccdbefc4d5ecfefefffffffffffffffffffffffffffefefffdfefefcfcfef9fafdf6f8fcf0f4faeaeff8e2eaf6d9e4f3d0ddf0c6d6edbccfeafffffffffffffffffffffffffffffffffffffffffffdfdfefbfcfdf7f8fcf0f4fae9eef8dfe8f5d5e0f2cad9eebfd1ebb5cae8',
    k2blue:
      '82a6d05688c83771c32261be1556bb0c4eb9064ab70347b60145b50045b50044b50044b40044b40044b40144b40244b40243b45f8fca3d76c42665bf1859bc0e51ba094cb80649b70448b70347b60346b60246b60145b50145b50044b40044b40044b40044b4467cc62d6ac11c5dbe1355bb0d50ba0a4db9094cb9084bb8084bb8074ab80649b70448b70347b60245b50145b50044b40044b43570c32463c0195bbe1456bd1154bc1053bc1052bc0f52bb0f51bb0d50bb0b4fba094cb9074ab80448b70246b60145b50145b52d6bc32263c11d5fc01a5dc01a5cc01a5cc01a5cc01a5cbf185bbf1659be1356bd1053bc0c4fbb094cb90649b80347b60246b52c6cc42768c42667c42667c42768c42869c52869c52768c42566c42263c21e60c1195bbf1456be0f52bc0a4eba074ab80548b73372c73271c83472c93674c93876ca3977ca3977ca3775ca3473c9306fc72a6ac52465c31d5fc11659bf1053bc0b4fba084bb83f7bcb427dcd4580ce4983cf4b84d04c85d04b85d04983cf4580ce407ccc3976ca3170c82969c52062c2185bbf1154bd0c4eba5087d0558bd25a8fd45e91d56093d56194d66093d55d91d4588dd35188d14982cf407ccc3674c92c6cc62264c3195bbf1053bc6396d6699bd86f9eda73a1db75a2db75a2db73a1db709ed96a9ad86395d65b8fd45188d14580ce3a78cb2d6ec72164c31658bf',
    k2white:
      'ebeef6dbe4f4d7e2f4dbe5f5e5ecf8eff3faf8f9fdfefdfefefdfefafafdf0f3fbe3eaf7d4e1f3c7d8efbdd1ecb8ceebbccfebd9e4f2d8e3f4dce6f6e4ebf8eef2faf6f8fcfdfcfefffdfefdfcfef7f8fcedf1fae1e9f7d4e1f3cadbf1c3d6efc2d6efc8d9f0d4e1f2dce6f5e4ebf8ecf1faf4f7fcfbfbfdfffdfefffdfefcfbfef5f6fcecf0f9e1eaf7d7e3f4cfdef2cbdcf1cdddf2d3e1f4d8e4f4e4ebf8ecf1faf4f6fcfafafdfdfdfefffefefefdfefafafdf4f6fbecf0f9e3ebf7dbe6f5d6e2f3d3e1f3d5e2f4dbe5f6e2e9f7edf1faf4f6fcf9fafdfdfcfdfffefefffefefdfcfef9fafdf4f6fbedf1f9e6ecf7e0e8f6dbe5f5d9e4f4d9e5f5dce6f5ecf0faf5f7fcfafafdfdfdfdfefefefffefefefdfefcfcfdf9f9fdf4f6fbeff2fae9eef8e3eaf6dee8f5dbe6f5d9e4f4d7e3f4f4f5fcfbfafdfefdfefefefdfefefdfefefdfdfdfdfcfcfdf9fafdf6f7fcf1f3faebf0f9e5ecf7dfe8f6dae5f5d4e1f3ccdcf1f8f8fdfdfcfefefefdfefefdfdfdfdfdfdfdfdfcfdfcfcfdfafafdf7f8fcf3f5fbedf1fae6ecf8dee8f6d5e2f4cbdbf1bed3edfaf9fdfdfdfefdfdfdfdfdfdfcfdfdfcfdfdfdfcfdfdfcfefcfbfef9f9fdf4f6fcedf1fae5ecf7dae5f5ceddf2c0d4eeafc8e9fbfafefdfdfefdfdfdfcfdfdfdfdfdfdfdfdfefefefffdfefdfcfefafafdf4f6fbebf0f9e0e9f6d3e0f3c4d6efb3cbeaa0bde5',
  }
  const GW = 17
  const GH = 10
  /** full-frame card plate: a 17 x 10 canvas stretched so its pixel centres sit on the grid points */
  const plateEl = (root, name, c) => {
    const hex = PLATES[name] || PLATES.k1blue
    const bg = c.el('div', 'bg', null, root, 'overflow:hidden;background:#' + hex.slice(0, 6))
    const cv = c.el('canvas', null, null, bg, `position:absolute;left:${M.f(-c.W / (2 * (GW - 1)), 3)}px;top:${M.f(-c.H / (2 * (GH - 1)), 3)}px;width:${M.f((c.W * GW) / (GW - 1), 3)}px;height:${M.f((c.H * GH) / (GH - 1), 3)}px`)
    cv.width = GW
    cv.height = GH
    const ctx = cv.getContext('2d')
    const img = ctx.createImageData(GW, GH)
    for (let k = 0; k < GW * GH; k++) {
      img.data[k * 4] = parseInt(hex.substr(k * 6, 2), 16)
      img.data[k * 4 + 1] = parseInt(hex.substr(k * 6 + 2, 2), 16)
      img.data[k * 4 + 2] = parseInt(hex.substr(k * 6 + 4, 2), 16)
      img.data[k * 4 + 3] = 255
    }
    ctx.putImageData(img, 0, 0)
    return bg
  }

  /**
   * Builds a K text block (captions and card text) and returns pose(t). o carries the defaults of the caller:
   * size / keySize (font size as a fraction of the frame height), ink, dir, by, x / y / align (auto layout),
   * base (baseline of the key line), lines (explicit layout), zoomAt ('frame' | 'text').
   */
  function kblock(s, c, o) {
    const F = kframe(s, c)
    const ws = kwords(s.words)
    if (!ws.length) return () => {}
    const key = Number.isInteger(s.key) && s.key >= 0 && s.key < ws.length ? s.key : -1
    const karaoke = !!(s.karaoke ?? o.karaoke)
    const upper = !!(s.upper ?? o.upper)
    const ink = s.ink || o.ink || '#ffffff'
    const small = Number(s.size ?? o.size ?? 0.051)
    const big = Number(s.keySize ?? o.keySize ?? 0.165)
    const gapEm = Number(s.gap ?? KGAP)
    // the root group carries the shot zoom and the exit whip; words are absolutely placed inside it
    const g = c.el('div', null, null, o.parent || c.root, `position:absolute;left:${F.x}px;top:${F.y}px;width:${F.w}px;height:${F.h}px;transform-origin:0 0`)
    // clean captions stay readable on white walls and sky: soft layered shadow, lit from straight above
    if (s.clean) g.style.textShadow = '0 1px 2px rgba(0,0,0,.55),0 3px 10px rgba(0,0,0,.4),0 0 22px rgba(0,0,0,.25)'
    // bright footage behind the caption (voice memo R3): a soft dark ellipse under the words, colour unchanged
    // bright picture behind: a soft dark halo around the letters themselves (the ellipse read as a grey smudge band)
    if (s.scrim) g.style.filter = s.scrim === 'strong' ? 'drop-shadow(0 0 10px rgba(0,0,0,.72)) drop-shadow(0 0 30px rgba(0,0,0,.5)) drop-shadow(0 3px 3px rgba(0,0,0,.6))' : 'drop-shadow(0 0 7px rgba(0,0,0,.6)) drop-shadow(0 0 18px rgba(0,0,0,.35)) drop-shadow(0 2px 2px rgba(0,0,0,.5))'
    // contrast captions (user 2026-11-09): a hard black edge and a hard drop shadow straight down, so the
    // words read on any picture; on a bright picture the plain words turn black and only the key word keeps
    // its colour with the black edge
    const EDGE = (r) => `${r}px 0 0 #000,-${r}px 0 0 #000,0 ${r}px 0 #000,0 -${r}px 0 #000,${r}px ${r}px 0 #000,-${r}px ${r}px 0 #000,${r}px -${r}px 0 #000,-${r}px -${r}px 0 #000`
    const k = c.root.getBoundingClientRect().width / c.W || 1 // preview pages scale the stage
    const span = (w, px) => {
      const isKey = s.keyInk && w.i === key
      const color = w.ink || (isKey ? s.keyInk : ink)
      let shade = ''
      if (s.contrast) {
        const r = Math.max(2, Math.round(px * 0.045))
        const drop = `0 ${Math.round(px * 0.09)}px 0 rgba(0,0,0,.85)`
        shade = isKey || !s.light ? `text-shadow:${EDGE(r)},${drop};` : 'text-shadow:0 1px 0 rgba(255,255,255,.6);'
      } else if (s.light && isKey) {
        // house look on a bright picture: the yellow key word gets the black edge, the rest stays as it is
        const r = Math.max(2, Math.round(px * 0.03))
        shade = `text-shadow:${EDGE(r)},0 ${Math.round(px * 0.05)}px 0 rgba(0,0,0,.6);`
      }
      // caption systems (caption-fx capSystem): the key word on a box in the key colour, or in a large italic serif
      const boxed = s.keyBox && isKey
      const serifKey = s.keySerif && isKey
      if (boxed) shade = 'text-shadow:none;'
      // the serif key word is set a size up (an italic serif reads smaller than the sans next to it)
      const font = w.face ? kfont(px, w.weight ?? 700, Number(w.track ?? -0.01), w.face) : serifKey ? kfont(px * Number(s.serifScale ?? 1), 400, -0.01, 'serif') : kfont(px, w.weight ?? s.weight ?? KW, Number(s.track ?? KTRACK), s.font)
      // SuperX look (references robj3d3 2026-11-13): the key word glows in its colour
      if (s.keyGlow && isKey) shade = `text-shadow:0 0 .18em ${s.keyInk}cc,0 0 .6em ${s.keyInk}66,0 0 1.4em ${s.keyInk}33;`
      // reference 16.39.52: a glow in the word's own colour plus a soft dark drop, or only the drop
      if (w.glow) shade = `text-shadow:0 0 .3em ${color}99,0 0 .9em ${color}55,0 .07em .2em rgba(0,0,0,.6);`
      else if (w.shadow) shade = 'text-shadow:0 .07em .2em rgba(0,0,0,.6),0 0 .5em rgba(0,0,0,.25);'
      const boxCss = boxed ? `background:${s.keyInk};padding:.05em .16em .02em;border-radius:.12em;box-shadow:0 2px 3px rgba(0,0,0,.3),0 10px 24px -8px rgba(0,0,0,.45);` : ''
      const el = c.el('span', null, M.esc(upper ? w.text.toUpperCase() : s.lower ? w.text.toLowerCase() : w.text), g, font + shade + boxCss + `position:absolute;left:0;top:0;color:${boxed ? '#141414' : color}`)
      el.dataset.txt = '1'
      return { el, w: el.getBoundingClientRect().width / k, px }
    }

    // lines: explicit (fixtures, exact) or automatic around the key word (planner)
    let lines
    // a flat (one-line) look wins over a planned line layout: the look decides how captions are set
    const planned = Array.isArray(s.lines) && s.lines.length && !s.flat
    if (planned) {
      lines = s.lines.map((L) => ({ idx: (L.w || L.words || []).filter((i) => ws[i]), size: Number(L.size ?? small), align: L.align || 'left', x: L.x, base: L.base, dx: Number(L.dx ?? 0), gap: Number(L.gap ?? gapEm) }))
    } else if (s.flat) {
      // one line, every word the same size, the key word only in colour (NLS reference captions)
      lines = [{ idx: ws.map((w) => w.i), size: Number(s.flatSize ?? 0.034), align: 'left', role: 'key', dx: 0, gap: gapEm }]
    } else if (key < 0 || karaoke || ws.length === 1) {
      lines = [{ idx: ws.map((w) => w.i), size: key >= 0 && ws.length === 1 ? big : small, align: 'left', role: 'key', dx: 0, gap: gapEm }]
    } else if (s.motion === 'rise') {
      // K2: the key word on top, every other word in one small line under its left edge ("revealing" /
      // "why I'm")
      lines = [
        { idx: [key], size: big, align: 'left', role: 'key', dx: 0, gap: gapEm },
        { idx: ws.filter((w) => w.i !== key).map((w) => w.i), size: small, align: 'left', role: 'below', dx: 0, gap: gapEm },
      ]
    } else {
      // K1 / K4: small line above-left (indented 0.25 % W), the key word, small line below flush right
      lines = [
        { idx: ws.slice(0, key).map((w) => w.i), size: small, align: 'left', role: 'pre', dx: 0.0025 * F.w, gap: gapEm },
        { idx: [key], size: big, align: 'left', role: 'key', dx: 0, gap: gapEm },
        { idx: ws.slice(key + 1).map((w) => w.i), size: small, align: 'right', role: 'post', dx: 0, gap: gapEm },
      ].filter((L) => L.idx.length)
    }
    const items = new Array(ws.length)
    for (const L of lines) {
      L.items = L.idx.map((i) => {
        const w = ws[i]
        const it = { ...span(w, Number(w.size ?? L.size) * F.h), word: w, line: L }
        items[i] = it
        return it
      })
      // width of the first n words (for centre-anchored growth) and of the whole line
      L.widths = [0]
      let acc = 0
      L.items.forEach((it, j) => {
        acc += (j ? L.gap * it.px : 0) + it.w
        L.widths.push(acc)
      })
      L.width = acc
    }
    // vertical stack (auto): measured K1 / K4 rhythm, baselines relative to the key line
    const keyLine = lines.find((L) => L.role === 'key') || lines[0]
    const kpx = keyLine.items[0]?.px ?? big * F.h
    if (!planned) {
      let top = Infinity
      let bottom = -Infinity
      // keep the block inside 5-95 % of the frame: shrink every line together (widths scale with the size)
      const align0 = s.align || o.align || 'left'
      const ax0 = Number(s.x ?? o.x ?? 0.5) * F.w
      const room = align0 === 'center' ? 0.9 * F.w : align0 === 'right' ? ax0 - 0.05 * F.w : 0.95 * F.w - ax0
      const fitK = Math.min(1, room / Math.max(1, ...lines.map((L) => L.width)))
      if (fitK < 1) {
        for (const L of lines) {
          for (const it of L.items) {
            it.px *= fitK
            it.w *= fitK
            it.el.style.fontSize = M.f(it.px, 2) + 'px'
          }
          L.widths = L.widths.map((wd) => wd * fitK)
          L.width *= fitK
        }
      }
      const bw = Math.max(...lines.map((L) => L.width))
      for (const L of lines) {
        const px = L.items[0].px
        // clean captions have bigger small words: more air so no line touches the key word (descenders)
        const air = s.clean ? 0.18 : 0
        L.b = L.role === 'pre' ? -(KX * kpx + (0.4 + air) * px) : L.role === 'post' || L.role === 'below' ? (0.84 + air * 1.6) * px : 0
        L.l = L.role === 'post' ? Math.max(0, keyLine.width - L.width) : L.dx
        top = Math.min(top, L.b - KCAP * px)
        bottom = Math.max(bottom, L.b)
      }
      const align = s.align || o.align || 'left'
      const ax = Number(s.x ?? o.x ?? 0.5) * F.w
      const left = align === 'center' ? ax - bw / 2 : align === 'right' ? ax - bw : ax
      const dy = s.base != null || o.base != null ? Number(s.base ?? o.base) * F.h : Number(s.y ?? o.y ?? 0.45) * F.h - (top + bottom) / 2
      for (const L of lines) {
        L.left = left + L.l
        L.baseY = L.b + dy
        if (align === 'center' && lines.length === 1) L.left = ax - L.width / 2
      }
    } else {
      for (const L of lines) {
        const ax = Number(L.x ?? 0.5) * F.w + L.dx
        L.left = L.align === 'center' ? ax - L.width / 2 : L.align === 'right' ? ax - L.width : ax
        L.baseY = Number(L.base ?? 0.5) * F.h
        L.ax = ax
      }
    }
    // final places (left / baseline in frame px)
    const grow = (s.grow ?? o.grow) === 'center'
    for (const L of lines) {
      L.items.forEach((it, j) => {
        it.x = L.left + L.widths[j] + (j ? L.gap * it.px : 0)
        it.base = L.baseY
        it.el.style.left = M.f(it.x, 2) + 'px'
        it.el.style.top = M.f(it.base - KASC * it.px, 2) + 'px'
      })
      if (grow) {
        // K2: the line re-centres on its centre every time a word is added (hard jump, no motion)
        const cx = L.ax ?? L.left + L.width / 2
        L.growLeft = L.widths.map((wd) => cx - wd / 2)
      }
    }

    // white block-out (K1, K2 "3 bars"): each word becomes a solid box of its own size
    const blockMode = s.blockOut === 'strobe' ? 'strobe' : s.blockOut || s.bars ? 'solid' : null
    const bb = Array.isArray(s.blockBox) ? s.blockBox : [0.84, 0.215]
    if (blockMode) {
      for (const it of items) {
        if (!it) continue
        it.block = c.el('div', null, null, g, `position:absolute;background:${s.blockInk || '#ffffff'};left:${M.f(it.x + 0.035 * it.px, 2)}px;width:${M.f(Math.max(2, it.w - 0.005 * it.px), 2)}px;top:${M.f(it.base - bb[0] * it.px, 2)}px;height:${M.f((bb[0] + bb[1]) * it.px, 2)}px;display:none`)
      }
    }
    const blockDur = blockMode === 'strobe' ? 0.1333 : 0.1
    // zoom centre: the frame centre (shot zoom) or the text block (card text)
    let zc = [F.w / 2, F.h / 2]
    if (Array.isArray(s.zoomAt)) zc = [Number(s.zoomAt[0]) * F.w, Number(s.zoomAt[1]) * F.h]
    else if ((s.zoomAt ?? o.zoomAt) === 'text') {
      const xs = items.filter(Boolean).map((it) => [it.x, it.x + it.w])
      const x0 = Math.min(...xs.map((v) => v[0]))
      const x1 = Math.max(...xs.map((v) => v[1]))
      const y0 = Math.min(...items.filter(Boolean).map((it) => it.base - KCAP * it.px))
      const y1 = Math.max(...items.filter(Boolean).map((it) => it.base))
      zc = [(x0 + x1) / 2, (y0 + y1) / 2]
    }
    const lead = Number(s.lead ?? o.lead ?? 0.1) // key words show ~100 ms before they are said (K1)
    const leadAll = Number(s.leadAll ?? o.leadAll ?? 0)
    const settle = Number(s.settle ?? s.end - (blockMode ? blockDur : 0) - 0.04)
    // entrance per word: explicit (word.dir), else one direction for the scene (s.dir), else the pattern of
    // s.motion: 'slide' (K1, default): the line above the key word slides in from the right, the key word and
    // the line below rise, a lone word slides (with strobe it rises); 'rise' (K2): every word rises, a key
    // word sitting above its small line drops in from above; 'cut': no motion. Karaoke lines stand still.
    const motion = s.motion === 'cut' ? 'none' : s.dir ?? o.dir
    const autoDir = (it) => {
      if (karaoke) return 'none'
      if (s.motion === 'rise') return it.line.role === 'key' && lines.length > 1 ? 'down' : 'up'
      if (ws.length === 1) return s.strobe || it.word.strobe ? 'up' : 'left'
      return it.line.role === 'pre' ? 'left' : 'up'
    }
    const byS = s.by ?? o.by
    const zoom = s.zoom ?? o.zoom
    const ex = s.exit ?? o.exit
    const exit = !ex ? null : typeof ex === 'string' ? { dir: ex } : ex
    const dim = Number(s.dim ?? o.dim ?? KDIM)
    const tins = items.map((it) => (it ? Math.max(s.start, it.word.t - (it.word.i === key ? lead : leadAll)) : Infinity))

    // lower third (user 2026-11-15): a thin line left of the caption block that grows in as the group starts
    let bar = null
    if (s.bar) {
      const its = items.filter(Boolean)
      const x0 = Math.min(...its.map((it) => it.x)), y0 = Math.min(...its.map((it) => it.base - KCAP * it.px)), y1 = Math.max(...its.map((it) => it.base))
      bar = c.el('div', null, null, g, `position:absolute;left:${M.f(x0 - 0.014 * F.w, 2)}px;top:${M.f(y0 - 0.22 * (y1 - y0), 2)}px;width:${Math.max(3, Math.round(F.w * 0.003))}px;height:${M.f(1.44 * (y1 - y0), 2)}px;background:${s.bar};transform-origin:50% 100%;box-shadow:0 1px 6px rgba(0,0,0,.35)`)
    }
    return (t) => {
      if (bar) bar.style.transform = `scaleY(${M.f(M.eo(M.p(t, s.start, 0.13)), 3)})`
      // shot zoom (linear over the scene) and exit whip move the whole block
      const z = zoom ? lerp2(zoom, t - s.start, s.end - s.start) : 1
      let tx = 0
      let ty = 0
      if (exit) {
        const d = Number(exit.dur ?? 0.1)
        const u = M.clamp((t - (s.end - d)) / d)
        if (u > 0) {
          const off = Number(exit.by ?? 0.057) * Math.pow(u, Number(exit.pow ?? 1))
          const v = DIR[exit.dir] || DIR.left
          tx = -v[0] * off * F.w
          ty = -v[1] * off * F.h
        }
      }
      g.style.transform = z !== 1 || tx || ty ? `translate(${M.f(tx + zc[0] * (1 - z), 2)}px,${M.f(ty + zc[1] * (1 - z), 2)}px) scale(${M.f(z, 5)})` : 'none'
      // block-out phase: solid for the last 100 ms, or 2 frames on / 2 off twice (133 ms)
      let blocks = false
      let hideAll = false
      if (blockMode && t >= s.end - blockDur - 1e-6) {
        if (blockMode === 'solid') blocks = true
        else {
          const ph = Math.floor((t - (s.end - blockDur) + 0.004) * 30)
          blocks = ph % 2 === 0
          hideAll = !blocks
        }
      }
      // karaoke: the word spoken last is bright, every other one dimmed
      let cur = -1
      if (karaoke) for (let i = 0; i < items.length; i++) if (items[i] && t >= tins[i] - 1e-6) cur = i
      if (karaoke && cur < 0) cur = 0
      // typed captions (Erik 2026-12-08 reference): the next word already stands faintly in its place
      const ghostI = s.ghost ? items.findIndex((it, i) => it && t < tins[i] - 1e-6) : -1
      for (let i = 0; i < items.length; i++) {
        const it = items[i]
        if (!it) continue
        const w = it.word
        const tin = tins[i]
        // weight karaoke (Iman Gadzhi captions, user 2026-11-15): the whole line stands in Light, each word turns
        // Bold as it is said; laid out at Bold width so nothing shifts
        const wk = !!s.weightKaraoke
        const shown = karaoke || wk || t >= tin - 1e-6
        const strobe = (w.strobe ?? (i === key && s.strobe)) && !karaoke && shown && strobeOff(t - tin)
        if (it.block) it.block.style.display = blocks && shown ? '' : 'none'
        if (!shown && i === ghostI && !blocks && !hideAll) {
          it.el.style.opacity = M.f(Number(s.ghost), 3)
          it.el.style.filter = `blur(${M.f(1.2 * (c.H / 1080), 2)}px)`
          it.el.style.transform = 'none'
          it.el.style.clipPath = 'none'
          continue
        }
        if (!shown || strobe || blocks || hideAll) {
          it.el.style.opacity = '0'
          continue
        }
        it.el.style.opacity = karaoke && i !== cur ? M.f(dim, 3) : '1'
        if (wk) it.el.style.fontWeight = t >= tin - 1e-6 ? String(s.weight ?? 700) : '400'
        // entrance: from the offset into place, finishing at the phrase's settle time (a karaoke line
        // moves as one block from the scene start)
        // motion 'cut' (the contrast looks): every word appears in place, a planned per-word direction too
        const dir = s.motion === 'cut' ? 'none' : (w.dir ?? (i === key ? s.keyDir : null) ?? motion ?? autoDir(it))
        const v = DIR[dir]
        let dx = 0
        let dy = 0
        if (v) {
          const t0 = karaoke ? s.start : tin
          const span = settle - t0
          const rem = span > 0.01 ? 1 - kease((t - t0) / span) : 0
          const by = Number(w.by ?? (Array.isArray(byS) ? byS[v[0] ? 0 : 1] : byS) ?? (v[0] ? BY.h : BY.v))
          dx = v[0] * by * rem * F.w
          dy = v[1] * by * rem * F.h
        }
        if (grow) {
          const L = it.line
          const n = L.items.reduce((a, x) => a + (t >= tins[x.word.i] - 1e-6 ? 1 : 0), 0)
          dx += L.growLeft[Math.max(1, n)] - L.left
        }
        let pop = 1
        if (s.pop && !karaoke) {
          const a = (t - tin) / 0.133
          pop = a >= 1 ? 1 : a < 0.75 ? 0.94 + 0.09 * Math.max(0, a / 0.75) : 1.03 - 0.03 * ((a - 0.75) / 0.25)
        }
        // more entrances inside the K1 look (user 2026-11-13: "die Untertitel haben alle die gleichen Effekte"):
        // each word arrives in 0.2-0.3 s and then stands; nothing loops, nothing flickers
        let rx = 0
        let sy = 1
        let clip = ''
        if (s.anim && !karaoke) {
          const D = { rise: 0.24, drop: 0.24, zoom: 0.2, flip: 0.26, stretch: 0.24, wipe: 0.2, type: Math.min(0.4, 0.04 * w.text.length), blur: 0.22, riseblur: i === key ? 0.33 : 0.17, ref: 18 / 30, jo: w.wipe ? 12 / 30 : 4 / 30 }[s.anim] ?? 0.22
          const a = M.clamp((t - tin) / D)
          const e = 1 - (1 - a) ** 3
          const back = 1 + 2.2 * (a - 1) ** 3 + 1.2 * (a - 1) ** 2
          const em = it.px
          if (s.anim === 'rise') dy += (1 - e) * 0.45 * em
          else if (s.anim === 'riseblur') {
            // rises out of a short blur, no overshoot (references 15.59.05 / 15.58.51: y +4 % H small, +8 % H key, blur 6-8 px)
            dy += (1 - e) * 0.6 * em
            it.el.style.filter = a < 1 ? `blur(${M.f((1 - e) * 8 * (c.H / 1080), 2)}px)` : ''
          }
          else if (s.anim === 'ref') {
            // reference 16.39.52: the word is there at once at 45 %, 0.4 % H low, and settles in 5 frames (power1.out)
            // AE breakdown: y +0.9 % H and opacity, 18 frames, ~80 % of the way after 5 frames
            const e1 = 1 - (1 - a) ** 5
            dy += (1 - e1) * 0.009 * c.H
            it.el.style.opacity = M.f(0.45 + 0.55 * e1, 3)
          }
          else if (s.anim === 'jo') {
            // Joseph Look A: each word from half-blurred / transparent into place in 4 frames (power2.out); the accent
            // word wipes in left to right with blur over 12 frames
            const e2 = 1 - (1 - a) ** 2
            if (w.wipe) {
              if (e2 < 1) clip = `inset(-20% ${M.f((1 - e2) * 100, 2)}% -20% -10%)`
              it.el.style.filter = e2 < 1 ? `blur(${M.f((1 - e2) * 8 * (c.H / 1080), 2)}px)` : ''
            } else {
              dy += (1 - e2) * 0.25 * em
              it.el.style.opacity = M.f(e2, 3)
              it.el.style.filter = e2 < 1 ? `blur(${M.f((1 - e2) * 6 * (c.H / 1080), 2)}px)` : ''
            }
          }
          else if (s.anim === 'drop') dy -= (1 - e) * 0.5 * em
          else if (s.anim === 'zoom') pop = 0.7 + 0.3 * e
          else if (s.anim === 'flip') rx = (1 - e) * 80
          else if (s.anim === 'stretch') sy = 0.3 + 0.7 * back
          else if (s.anim === 'wipe' && a < 1) clip = `inset(-20% ${M.f((1 - e) * 100, 2)}% -20% -10%)`
          else if (s.anim === 'type' && a < 1) {
            const n = Math.max(1, w.text.length)
            clip = `inset(-20% ${M.f(100 - (100 * Math.ceil(a * n)) / n, 2)}% -20% -10%)`
          }
          if (s.anim !== 'type' && s.anim !== 'wipe' && s.anim !== 'ref' && s.anim !== 'jo') it.el.style.opacity = M.f(Math.min(1, a / 0.35) * Number(it.el.style.opacity || 1), 3)
        }
        it.el.style.clipPath = clip || 'none'
        it.el.style.transformOrigin = s.anim === 'stretch' ? '50% 92%' : '50% 60%'
        const tf = []
        if (dx || dy) tf.push(`translate(${M.f(dx, 2)}px,${M.f(dy, 2)}px)`)
        if (pop !== 1) tf.push(`scale(${M.f(pop, 4)})`)
        if (sy !== 1) tf.push(`scale(1,${M.f(sy, 4)})`)
        if (rx) tf.push(`perspective(${M.f(it.px * 6, 1)}px) rotateX(${M.f(rx, 2)}deg)`)
        it.el.style.transform = tf.length ? tf.join(' ') : 'none'
      }
    }
  }

  // ------------------------------------------------------------------ colorCard
  reg('colorCard', (s, c) => {
    c.out = 0
    const ws = words(s.words)
    const variant = s.variant === 'blue' ? 'blue' : s.variant === 'huge' ? 'huge' : 'light'
    if (variant === 'huge') {
      // legacy giant single word (planCinema "100 Prozent", "mit 17")
      c.out = 0.04
      const pal = variant === 'huge' && s.dark ? 'blue' : 'light'
      const bg = plateEl(c.root, (s.plate === 'k2' ? 'k2' : 'k1') + (pal === 'blue' ? 'blue' : 'white'), c)
      const cy = Math.round(c.H * (c.portrait ? 0.5 : 0.545))
      const a = c.el('div', 'anchor', null, c.root, `left:${c.W / 2}px;top:${cy}px`)
      const g = c.el('div', 'grp', null, a, 'width:max-content;display:flex;flex-wrap:nowrap;justify-content:center;align-items:baseline')
      const base = c.portrait ? 420 : 640
      g.style.cssText += (M.fontCssFor?.(s, base) ?? TIGHT(base, 900)) + `color:${s.dark ? '#ffffff' : '#3f73d0'};text-transform:uppercase;letter-spacing:-.045em;line-height:.9;`
      const els = ws.map((w) => ({ span: c.el('span', null, M.esc(w.text), g, 'position:relative;display:inline-block'), w }))
      c.fit(g, c.portrait ? 960 : 1700, base, 120, c.H * (c.portrait ? 0.4 : 0.78))
      return (t, lt, x) => {
        M.op(bg, 1 - x)
        els.forEach(({ span, w }) => {
          const t0w = Number.isFinite(w.t) ? Math.max(s.start, w.t - 0.03) : s.start
          const q = 1 - Math.pow(1 - M.p(t, t0w, 0.5), 4)
          span.style.opacity = t >= t0w ? M.f(1 - x, 4) : '0'
          M.tf(span, `translateY(${M.f((1 - q) * 0.08 * c.H, 2)}px)`)
        })
      }
    }
    const plate = s.plate === 'k2' ? 'k2' : 'k1'
    plateEl(c.root, plate + (variant === 'blue' ? 'blue' : 'white'), c)
    const title = !!s.title
    const shout = !!s.shout
    // ink: white on blue; on white K1 #6391CE, K2 #0044B4 (glyph cores sampled)
    const ink = s.ink || (variant === 'blue' ? '#ffffff' : plate === 'k2' ? '#0044b4' : '#6391ce')
    const F = kframe(s, c)
    const size = Number(s.size ?? (title ? 0.066 : shout ? 0.18 : 0.178))
    // one line centred; shrink when it would leave the frame (planner phrases can be long)
    const probe = c.el('span', null, M.esc(ws.map((w) => (title || shout || s.upper ? w.text.toUpperCase() : w.text)).join(' ')), c.root, kfont(size * F.h, KW, Number(s.track ?? KTRACK)) + 'position:absolute;visibility:hidden')
    const k = c.root.getBoundingClientRect().width / c.W || 1
    const fitK = Math.min(1, (F.w * (s.icon && !c.portrait ? 0.5 : 0.9)) / Math.max(1, probe.getBoundingClientRect().width / k))
    probe.remove()
    const px = size * fitK
    const keyIdx = Number.isInteger(s.key) ? s.key : -1
    const dirs = ws.map((w, i) => (s.stepped ? (i % 2 ? 'down' : 'up') : null))
    const strike = new Set(s.strike || [])
    const spec = {
      ...s,
      words: (s.words || []).map((w, i) => {
        const o = Array.isArray(w) ? { text: w[0], t: w[1], ...(w[2] && typeof w[2] === 'object' ? w[2] : w[2] ? { dir: w[2] } : {}) } : { ...w }
        if (dirs[i] && !o.dir) o.dir = dirs[i]
        if (o.dir === 'down' && o.by == null) o.by = 0.07
        if (i === keyIdx && !title) o.weight = 900
        if (i === keyIdx && !title) o.size = px * 1.32
        if ((shout || s.strobe) && o.strobe == null) o.strobe = keyIdx < 0 || i === keyIdx
        return o
      }),
      key: undefined,
      size: px,
      upper: s.upper ?? (title || shout),
      karaoke: title,
    }
    const cx = s.icon && !c.portrait ? 0.36 : Number(s.x ?? 0.5)
    const base = Number(s.base ?? (title ? 0.5 + (KCAP * px) / 2 : 0.5 + (KCAP * px) / 2 + 0.006))
    if (!Array.isArray(s.lines)) spec.lines = [{ w: ws.map((_, i) => i), size: px, align: 'center', x: cx, base }]
    const pose = kblock(spec, c, {
      ink,
      by: s.by ?? 0.094,
      dir: s.dir ?? (title ? 'none' : 'up'), // the title line stands still (K2), card words rise (K1)
      lead: 0,
      zoom: s.zoom ?? (title ? [1, 1 + 0.037 * (s.end - s.start)] : shout ? [1.02, 1] : null),
      zoomAt: title ? 'frame' : 'text',
      exit: s.exit ?? (title ? { dir: 'left', dur: 0.233, by: 0.0227, pow: 2 } : null),
      dim: title ? 0.25 : KDIM,
    })
    // legacy red strike-through on the struck words (K3), drawn on after 220 ms
    const bars = []
    if (strike.size) {
      for (const sp of c.root.querySelectorAll('span[data-txt]')) {
        const i = bars.length
        if (strike.has(i)) bars.push(c.el('span', null, null, sp, `position:absolute;left:-.04em;right:-.04em;top:54%;height:.085em;border-radius:.05em;background:${RED};transform-origin:0 50%;transform:rotate(-2deg) scaleX(0)`))
        else bars.push(null)
      }
    }
    let icon = null
    if (s.icon && M.IC[s.icon]) {
      const side = c.portrait ? 360 : 440
      const cy = F.y + F.h * 0.5
      icon = c.el('div', 'card', M.icon(s.icon, side * 0.62, '#111114', 3), c.root, `position:absolute;width:${side}px;height:${side}px;border-radius:28px;background:#fbfbfa;display:flex;align-items:center;justify-content:center;` + (c.portrait ? `left:${(c.W - side) / 2}px;top:${cy - 260 - side}px` : `right:180px;top:${cy - side / 2}px`))
    }
    return (t) => {
      pose(t)
      ws.forEach((w, i) => {
        if (bars[i]) M.tf(bars[i], `rotate(-2deg) scaleX(${M.f(M.ein(M.p(t, (w.t || s.start) + 0.22, 0.18)), 4)})`)
      })
      if (icon) {
        const q = M.clamp(M.spring(t, s.start + 0.08, M.POP), 0, 1.15)
        M.op(icon, Math.min(1, (t - s.start) / 0.08))
        M.tf(icon, `scale(${M.f(0.6 + 0.4 * q, 4)}) rotate(${M.f(-4 + 4 * Math.min(1, q), 2)}deg)`)
      }
    }
  })

  // ------------------------------------------------------------------ wordCluster
  reg('wordCluster', (s, c) => {
    if (s.caption) {
      // K captions: hard swap to the next phrase, no fade, no shadow, no blur (the references have none)
      c.out = 0
      const right = s.band === 'right'
      const left = s.band === 'left'
      // free side of the frame: K1 talking head block from x 0.49-0.56, K2 line centre x 0.70, K4 right of
      // the speaker inside the band; 'center' for b-roll (K1 "that you need to quit": centre 0.50, y 0.75)
      return kblock(s, c, {
        // clean (storytelling, user 2026-11-08): every word readable, small words at ~65 % of the key word
        size: s.clean ? (Number.isInteger(s.key) ? 0.105 : 0.125) : Number.isInteger(s.key) && (s.words || []).length > 1 ? 0.051 : 0.062,
        keySize: s.clean ? 0.16 : (s.words || []).length === 1 ? 0.147 : 0.165,
        align: right || left ? 'left' : 'center',
        x: right ? 0.52 : left ? 0.06 : 0.5,
        y: s.y ?? (right || left ? 0.45 : 0.5),
        zoomAt: 'frame',
      })
    }
    // older kinetic cluster beside the speaker (not a caption): connector words small, keyword big
    c.out = 0.1
    const ws = words(s.words)
    const key = Number.isInteger(s.key) ? Math.min(Math.max(0, s.key), ws.length - 1) : ws.reduce((b, w, k) => (w.text.length > ws[b].text.length ? k : b), 0)
    const left = !c.portrait && s.band !== 'center'
    const g = c.group({ align: left ? 'left' : undefined, ...(c.portrait ? { left: 510, top: Math.round(c.H * (s.y ?? 0.66)) } : {}) })
    g.style.cssText += `display:flex;flex-direction:column;align-items:${left ? 'flex-start' : 'center'};gap:4px`
    // readable on white walls and sky too: a soft layered shadow under every word (clean captions)
    if (s.clean) g.style.cssText += ';text-shadow:0 1px 2px rgba(0,0,0,.55),0 3px 10px rgba(0,0,0,.45),0 0 24px rgba(0,0,0,.25)'
    // clean captions (storytelling): every word readable, small words at ~60 % of the key word
    const big = s.clean ? (c.portrait ? 128 : 140) : c.portrait ? 160 : 176
    const small = s.clean ? (c.portrait ? 78 : 80) : c.portrait ? 54 : 56
    const line = (arr, align) => {
      const row = c.el('div', null, null, g, `display:flex;gap:.26em;align-self:${align};` + TIGHT(small, 760) + 'color:#fff')
      const els = arr.map((w) => ({ el: c.el('span', null, M.esc(w.text), row, 'display:inline-block'), w }))
      if (arr.length) c.fit(row, c.portrait ? 860 : c.box.w, small, 34)
      return els
    }
    const pre = line(ws.slice(0, key), left ? 'flex-start' : 'center')
    const kEl = c.el('div', null, M.esc(ws[key]?.text || ''), g, (M.fontCssFor?.(s, big) ?? TIGHT(big, 900)) + `color:#fff;transform-origin:${left ? '0' : '50%'} 70%`)
    c.fit(kEl, c.portrait ? 860 : c.box.w, big, 64)
    const post = line(ws.slice(key + 1), left ? 'flex-end' : 'center')
    const kt = ws[key]?.t ?? s.start
    return (t, lt, x) => {
      M.op(g, 1 - x)
      for (const { el, w } of [...pre, ...post]) {
        const said = M.ein(M.p(t, w.t - 0.02, 0.1))
        el.style.opacity = M.f(Math.min(1, Math.min(1, lt / 0.1) * (0.3 + 0.7 * said)), 4)
      }
      const p = M.ein(M.p(t, kt - 0.03, 0.16))
      const pop = 1.16 - 0.16 * M.clamp(M.spring(t, kt - 0.03, M.SNAP), 0, 1.05)
      M.op(kEl, p)
      M.blur(kEl, (1 - p) * 8)
      M.tf(kEl, `scale(${M.f(pop, 4)})`)
    }
  })

  // K1 intro: black bars of 32.9 % H top and bottom retract from the first frame to 0 at the scene end
  // (1.017 s in K1) along cubic-bezier(.09,.23,.40,.76) (fit on 62 frames, rms 0.5 px)
  const LB = M.bez(0.0878, 0.2321, 0.4024, 0.7622)
  reg('letterbox', (s, c) => {
    c.out = 0
    const top = c.el('div', null, null, c.root, 'position:absolute;left:0;right:0;top:0;background:#000')
    const bot = c.el('div', null, null, c.root, 'position:absolute;left:0;right:0;bottom:0;background:#000')
    // 'line' (user 2026-11-15: "die schwarzen Balken müssen geiler sein"): black frame, a white hairline draws across
    // the middle (6 frames), the bars open from it (expo.out) to a 2.39:1 strip with hairlines on their edges, hold,
    // then slide out; the footage itself is untouched
    const line = s.style === 'line'
    const mk = () => c.el('div', null, null, c.root, 'position:absolute;left:0;right:0;height:2px;background:#fff;transform-origin:0 50%')
    const l1 = line ? mk() : null, l2 = line ? mk() : null
    const eo = (u) => (u >= 1 ? 1 : 1 - Math.pow(2, -10 * Math.max(0, u)))
    return (t) => {
      if (!line) {
        const q = LB(M.p(t, s.start, s.end - s.start))
        const h = M.f(c.H * 0.329 * (1 - q), 2) + 'px'
        top.style.height = h
        bot.style.height = h
        return
      }
      const lt = t - s.start, D = s.end - s.start
      const draw = M.clamp(lt / 0.2)
      const open = eo((lt - 0.2) / 0.55)
      const out = M.clamp((lt - (D - 0.4)) / 0.4)
      const strip = 0.5 - 0.5 * (1 / 2.39) * (c.W / c.H) // bar height of a 2.39:1 strip
      const hh = Math.max(0, (0.5 - (0.5 - Math.max(0.06, strip)) * open) * (1 - out * out * (3 - 2 * out)))
      top.style.height = M.f(c.H * hh, 2) + 'px'
      bot.style.height = M.f(c.H * hh, 2) + 'px'
      l1.style.top = M.f(c.H * hh - 1, 2) + 'px'
      l2.style.top = M.f(c.H * (1 - hh) - 1, 2) + 'px'
      const a = M.f(Math.min(1, lt / 0.03) * (1 - out) * (1 - 0.65 * open), 3)
      for (const l of [l1, l2]) {
        l.style.opacity = a
        l.style.transform = `scaleX(${M.f(1 - Math.pow(1 - draw, 3), 4)})`
      }
    }
  })

  reg('chapterCard', (s, c) => {
    c.out = 0.05
    const bg = c.el('div', 'bg', null, c.root, 'background:radial-gradient(90% 75% at 46% 42%,#4a3626 0%,#2a1d13 48%,#0e0906 100%)')
    const vig = c.el('div', 'bg', null, c.root, 'background:radial-gradient(120% 90% at 50% 50%,transparent 55%,rgba(0,0,0,.55) 100%)')
    const pw = c.portrait ? 560 : 470, ph = Math.round(pw * 1.16)
    const a = c.el('div', 'anchor', null, c.root, `left:${c.W / 2}px;top:${c.portrait ? Math.round(c.H * 0.46) : c.H / 2}px`)
    const paper = c.el('div', 'grp', null, a, `width:${pw}px;height:${ph}px;border-radius:6px;background:linear-gradient(160deg,#fbf9f4,#ece8de);box-shadow:0 2px 3px rgba(0,0,0,.35),0 14px 28px -8px rgba(0,0,0,.45),0 40px 80px -20px rgba(0,0,0,.55);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:${Math.round(pw * 0.04)}px;white-space:normal`)
    if (s.label) c.el('div', null, M.esc(M.clean(s.label)), paper, `font-family:'NSerif',serif;font-style:italic;font-size:${Math.round(pw * 0.11)}px;color:#2a2622;border-bottom:3px solid #2a2622;padding:0 .2em .05em;transform:rotate(-3deg)`)
    c.el('div', null, '#' + M.esc(String(s.n ?? 1)), paper, TIGHT(Math.round(pw * 0.5), 900) + 'color:#141414;letter-spacing:-.06em')
    return (t, lt, x) => {
      const o = Math.min(1, lt / 0.02) * (1 - x)
      M.op(bg, o)
      M.op(vig, o)
      const q = M.clamp(M.spring(t, s.start, M.SNAP), 0, 1.06)
      const push = 1 + 0.035 * M.p(t, s.start, c.dur)
      M.op(paper, o * Math.min(1, lt / 0.05))
      M.tf(paper, `translate(-50%,-50%) translateY(${M.f((1 - q) * -60, 2)}px) rotate(${M.f(-7 + 2 * q, 3)}deg) scale(${M.f((1.22 - 0.22 * q) * push, 4)})`)
    }
  })
  // ------------------------------------------------------------------ refPill
  // reference 16.39.52 (A3 / A6 / A7): a rounded pill that grows out of a thin line, then either counts an amount
  // linearly (red, 3-frame grow, 39-frame count) or carries one CTA word (blue, 5-frame scaleY grow); hard cut out
  reg('refPill', (s, c) => {
    c.out = 0
    const W = c.W
    const H = c.H
    const count = s.kind === 'count'
    const fill = s.fill || (count ? '#E13133' : '#381DF1')
    const edge = s.edge || (count ? '#B5232A' : '#2A15C0')
    const pw = Math.round(W * Number(s.w ?? 0.4))
    const ph = Math.round(H * Number(s.h ?? 0.064))
    const top = Math.round(Number(s.y ?? 0.3) * H - ph / 2)
    const box = c.el('div', null, null, c.root, `position:absolute;left:${Math.round(Number(s.x ?? 0.5) * W - pw / 2)}px;top:${top}px;width:${pw}px;height:${ph}px;border-radius:${M.f(ph * 0.16, 1)}px;background:linear-gradient(90deg,${edge} 0%,${fill} 24%,${fill} 76%,${edge} 100%);box-shadow:inset 0 ${M.f(-ph * 0.07, 1)}px ${M.f(ph * 0.14, 1)}px rgba(0,0,0,.22),0 2px 3px rgba(0,0,0,.22),0 12px 30px -10px rgba(0,0,0,.5);transform-origin:50% 50%;display:flex;align-items:center;justify-content:center;overflow:hidden`)
    const font = count
      ? `font-family:'NInter',system-ui,sans-serif;font-weight:800;letter-spacing:-.02em;font-variant-numeric:tabular-nums;font-size:${M.f(ph * 0.5, 1)}px;`
      : s.serif === false
        ? `font-family:'NInter',system-ui,sans-serif;font-weight:600;letter-spacing:-.01em;font-size:${M.f(ph * 0.5, 1)}px;`
        : `font-family:'NPlay',serif;font-style:italic;font-weight:700;font-size:${M.f(ph * 0.62, 1)}px;`
    const txt = c.el('div', null, M.esc(s.text ?? ''), box, font + 'color:#fff;line-height:1;white-space:nowrap;text-shadow:0 2px 4px rgba(0,0,0,.35)')
    const to = Math.max(0, Math.round(Number(s.value ?? 0)))
    const fmt = (v) => String(v).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (s.suffix ?? '€')
    const t0 = Number(s.countAt ?? 0.07) // the count starts with the full pill
    const cd = Number(s.countDur ?? 39 / 30)
    // grow, per frame: count = thin wide bar -> thicker -> full; label = height 21 / 42 / 65 / 86 / 100 %
    // AE breakdown 16.39.52 (all three pills): scaleY spring, width constant: 22 % -> 122 % overshoot at +6 f -> 91 % at
    // +13 f -> settled by +26 f (elastic.out(1, 0.45)); the label rises 11 px (circ.out, 16 f) from frame 3
    const SY = [[0, 0.22], [3, 0.9], [6, 1.22], [9, 1.08], [13, 0.91], [17, 0.99], [20, 1.03], [26, 1]]
    const sAt = (f) => {
      if (f >= 26) return 1
      for (let k = 1; k < SY.length; k++) if (f <= SY[k][0]) { const [f0, v0] = SY[k - 1], [f1, v1] = SY[k]; return v0 + ((v1 - v0) * (f - f0)) / (f1 - f0) }
      return 1
    }
    return (t, u) => {
      const f = u * 30
      box.style.transform = `scaleY(${M.f(sAt(Math.max(0, f)), 4)})`
      const q = M.clamp((f - 3) / 16)
      const circ = Math.sqrt(1 - (1 - q) * (1 - q))
      txt.style.opacity = f >= 3 ? '1' : '0'
      txt.style.transform = `translateY(${M.f((1 - circ) * 11 * (H / 1024), 2)}px)`
      if (count) txt.textContent = fmt(Math.round(to * M.clamp((u - t0) / cd)))
    }
  })
})()
