/* Fixtures for the launch template L1-L3 (scenes/ref-l.js). Every scene starts at exactly the time of
   the reference (Downloads/preview-1 (1).mp4 = l1, preview-2 (1).mp4 = l2, preview-3 (1).mp4 = l3), so a
   render can be compared frame by frame with docs/video-style/tools/compare_strip.py. */
;(function (root) {
  const look = { palette: 'navy-mint', fonts: 'A', transition: 'none' }

  // L1 end card 28.4-34.8 (fitted, rebuild/l.md section "End card")
  const l1End = {
    type: 'lEnd', start: 28.4, end: 34.8, bg: '#050505',
    name: 'Grok Bot', claim: 'AI teammates that finish the work.',
    size: 68, font: { opsz: 14, name: 600, claim: 400 }, wordSpacing: -0.034, baseShift: -1,
    nameAt: 0.3, nameDur: 0.4, nameEase: [0.542, 0.845, 0.995, 1.086],
    blurAt: 0.308, blurDur: 0.802, blur0: 22.6, blurEase: [0, 0.06, 0.344, 0.91],
    tint: ['#f5e5d6', '#f5e5d6'], white: '#f5f4f6', whiteAt: 2.089, whiteDur: 0.535, whiteEase: [1, 0.596, 1, 0.809],
    sweep: { x0At: 1.084, rate: 1.38, w: 0.25, p: 0.07, color: '#f2a141' },
    glow: { color: '#f09a3c', alpha: 0.88, r: 9.5, offAt: 1.384, offDur: 1.062, offEase: [0.713, 0.294, 0.473, 0.692] },
    claimAt: 1.619, stagger: 0.12, wordDur: 0.431, wordEase: [0.375, 0.801, 0.639, 0.869], wordBlur: 10.5, wordBlurPow: 0.75, claimColor: '#d1d0d3',
    moveAt: 1.518, moveDur: 0.835, moveEase: [0.618, -0.031, 0.415, 1],
    outAt: 3.9985, outDur: 0.5376, outEase: [0.325, -0.021, 0.622, 1.066],
    icon: { kind: 'mascot', at: 4.259, dur: 0.752, ease: [0.343, 0.585, 0.46, 0.975], blur: 10.3, blurDur: 0.58, blurEase: [0.108, 0.346, 0.516, 0.862] },
  }

  // L2 / L3 end cards: the same template (identical entrance, sweep, word and re-centre curves), other data
  const endBase = {
    type: 'lEnd', size: 68, font: { opsz: 14, name: 600, claim: 400 }, wordSpacing: -0.034, baseShift: -1,
    nameAt: 0.3, nameDur: 0.4, nameEase: [0.542, 0.845, 0.995, 1.086],
    blurAt: 0.308, blurDur: 0.802, blur0: 22.6, blurEase: [0, 0.06, 0.344, 0.91],
    whiteEase: [1, 0.596, 1, 0.809], claimAt: 1.619, stagger: 0.12, wordDur: 0.431, wordEase: [0.375, 0.801, 0.639, 0.869],
    wordBlur: 10.5, wordBlurPow: 0.75, claimColor: '#d1d0d3', moveDur: 0.82, moveEase: [0.618, -0.031, 0.415, 1],
    outEase: [0.325, -0.021, 0.622, 1.066],
  }
  const l2End = {
    ...endBase, start: 33.2, end: 39.2, bg: '#000000', name: 'Skillry', claim: 'Give your agent taste.', size: 73.5,
    tint: ['#f8e6e1', '#f8e6e1'], white: '#f5f4f6', whiteAt: 2.15, whiteDur: 0.55,
    sweep: { x0At: 1.07, rate: 1.3, w: 0.25, p: 0.07, color: '#ea987a' },
    glow: { color: '#d2784e', alpha: 0.88, r: 9.5, offAt: 1.384, offDur: 1.062, offEase: [0.713, 0.294, 0.473, 0.692] },
    moveAt: 1.542, moveDur: 0.793, moveEase: [0.606, 0, 0.421, 0.969],
    outAt: 3.633, outDur: 0.4,
    icon: { kind: 'slash', dy: 23, at: 4.0, dur: 0.75, ease: [0.343, 0.585, 0.46, 0.975], blur: 10.3, blurDur: 0.58, blurEase: [0.108, 0.346, 0.516, 0.862] },
  }
  const l3End = {
    ...endBase, start: 27.4, end: 33.8, bg: '#000000', name: 'VibeCafé', claim: 'Keep Creating, Keep the Vibe!',
    tint: ['#f9f0e2', '#f9f0e2'], white: '#f5f4f6', whiteAt: 2.15, whiteDur: 0.55,
    sweep: { x0At: 1.09, rate: 1.32, w: 0.25, p: 0.07, color: '#ebcd8a' },
    glow: { color: '#d8ab5c', alpha: 0.88, r: 9.5, offAt: 1.384, offDur: 1.062, offEase: [0.713, 0.294, 0.473, 0.692] },
    moveAt: 1.515, moveDur: 0.8425, moveEase: [0.617, -0.038, 0.412, 1],
    outAt: 4.02, outDur: 0.45,
    icon: { kind: 'vbox', at: 4.38, dur: 0.6, ease: [0.343, 0.585, 0.46, 0.975], blur: 10.3, blurDur: 0.5, blurEase: [0.108, 0.346, 0.516, 0.862] },
  }

  // L1 bubble row A 0-4.6: layout = screen at 2.5 s (camera identity), camera + pop fitted (rebuild/l.md)
  const l1RowA = {
    type: 'lBubbles', start: 0, end: 4.6, bg: '#050505', vignette: 0.25,
    items: [
      { color: '#55b9a8', label: 'Chief', x: 73.5, y: 590.6, d: 256.3, rot: -5.6, phase: 0.15 },
      { color: '#f19d37', label: 'Sales Outbound', x: 433.7, y: 496.8, d: 241.5, face: 'down', rot: -10.5 },
      { color: '#6463ee', label: 'Inbox Manager', x: 774.4, y: 439.6, d: 240, shape: 'ghost', rot: -23, phase: 0.1, dr: 0.04 },
      { color: '#895bf5', label: 'Account Manager', x: 1107.6, y: 389.3, d: 231.2, rot: 6 },
      { color: '#3c80f6', label: 'Talent Scout', x: 1437.3, y: 363.8, d: 229.3, rot: 13 },
      { color: '#eb702e', label: 'Expense Manager', x: 1769.0, y: 356.4, d: 228.5, rot: 6, phase: 0.35, dr: 0.03 },
    ],
    t0: 0.36, stagger: 0.2007, popDur: 0.5772, popEase: [0.25, 1.679, 0.818, 0.918], fadeDur: 0.2,
    cam: {
      x: { from: 361.7, to: -248.41, at: 0.6626, dur: 3.9995, ease: [0.441, 0.531, 0.69, 1.013] },
      y: { from: -30.92, to: 30.64, at: 0.7689, dur: 2.9311, ease: [0.737, 0.254, 0.651, 1.028] },
      z: { from: 1.08, to: 0.95, at: 0.6355, dur: 3.6358, ease: [0.6, 0.763, 0.322, 0.443] },
    },
    fan: { px: 950, py: 1500, r0: 0.98, k: 0.27 }, wob: { period: 1.3, amp: 11, at: 2.375 },
    label: { at: 0.37, dur: 0.4, size: 30, weight: 500, color: '#f2f2f2', dy: 0.71, spread: 0.055, skew: { ox: 1175, f: 4610 } },
  }

  // L1 bubble row B 19.8-23.4: hard cut to black, 108 ms lead, 8 bubbles 90 ms apart, no labels, camera pulls back
  const l1RowB = {
    type: 'lBubbles', start: 19.8, end: 23.4, bg: '#050505', vignette: 0.25,
    items: [
      { color: '#b8357a', x: 93.2, y: 266.0, d: 171, face: 'peek', rot: 13 },
      { color: '#55b9a8', x: 318.0, y: 318.4, d: 172, face: 'pair', dr: -0.05 },
      { color: '#ea3e44', x: 547.1, y: 360.9, d: 178, face: 'peek', rot: -8 },
      { color: '#3c80f6', x: 786.5, y: 398.3, d: 182, rot: -15 },
      { color: '#f19d37', x: 1035.4, y: 428.4, d: 184, face: 'down', rot: 15 },
      { color: '#895bf5', x: 1290.8, y: 450.6, d: 188, rot: 12 },
      { color: '#5bc479', x: 1550.1, y: 464.0, d: 189, face: 'side' },
      { color: '#eb702e', x: 1806.4, y: 478.2, d: 189, rot: -5 },
    ],
    t0: 0.108, stagger: 0.09, popDur: 0.5772, popEase: [0.25, 1.679, 0.818, 0.918], fadeDur: 0.2,
    cam: {
      x: { from: 5.47, to: -4.55, at: 1.232, dur: 3.3219, ease: [0, -0.875, 0.055, 0.544] },
      z: { from: 1.1, to: 0.98, at: 1.1456, dur: 2.4645, ease: [0.053, -0.253, 0.484, 0.892] },
    },
    fan: { px: 950, py: 1300, r0: 0.98, k: 0.27 }, wob: { period: 1.3, amp: 8, at: 20.9 - 19.8 },
  }

  // L1 app screen (chat app with agents), flat layout in plane px; shots differ only in state and camera
  const GREY = '#8e8e93', INK = '#1d1d1f'
  const AGENTS = [
    ['Chief', 'booked the venue and sent the c...', 'Yesterday', '#55b9a8', 'up'],
    ['Sales Outbound', "Checking what's connected. He...", '4:18 AM', '#f19d37', 'down'],
    ['Inbox Manager', 'sent. inbox at zero, 5 drafts park...', '1:18 AM', '#6463ee', 'up'],
    ['Account Manager', "invite's out to vicky. globex note ...", 'Yesterday', '#895bf5', 'up'],
    ['Talent Scout', '3 intros drafted in your voice, hel...', 'Yesterday', '#3c80f6', 'up'],
    ['Expense Manager', 'report filed. 9 receipts, nothing o...', '12:18 AM', '#eb702e', 'up'],
  ]
  function l1App(st) {
    const B = []
    const at = (x) => (x == null ? undefined : x)
    B.push({ k: 'rect', x: 0, y: 0, w: 640, h: 2400, fill: '#efefed' })
    B.push({ k: 'rect', x: 639, y: 0, w: 2, h: 2400, fill: '#dededc' })
    B.push({ k: 'win', x: 36, y: 34, d: 20, gap: 32 })
    B.push({ k: 'text', x: 584, y: 22, text: '+', size: 40, weight: 300, color: '#3a3a3c' })
    B.push({ k: 'rect', x: 28, y: 84, w: 586, h: 58, r: 16, fill: '#e3e3e1' })
    B.push({ k: 'rect', x: 50, y: 103, w: 18, h: 18, r: 9, stroke: '#8e8e93', sw: 2.5 })
    B.push({ k: 'text', x: 84, y: 96, text: 'Search', size: 28, color: GREY })
    AGENTS.forEach(([n, p, tm, col, face], i) => {
      const y = 168 + i * 124
      if (i === 1) B.push({ k: 'rect', x: 18, y: y - 6, w: 604, h: 122, r: 20, fill: '#e2e2e0' })
      B.push({ k: 'avatar', x: 34, y: y + 18, d: 80, color: col, face })
      B.push({ k: 'text', x: 136, y: y + 14, text: n, size: 32, weight: 600, color: INK })
      B.push({ k: 'text', x: 136, y: y + 56, text: p, size: 28, color: GREY })
      B.push({ k: 'text', x: 470, y: y + 8, w: 140, text: tm, size: 26, color: GREY, align: 'right' })
    })
    // main column
    B.push({ k: 'avatar', x: 676, y: 30, d: 50, color: '#f19d37', face: 'down' })
    B.push({ k: 'text', x: 742, y: 36, text: 'Sales Outbound', size: 32, weight: 600, color: INK })
    B.push({ k: 'rect', x: 641, y: 108, w: 1700, h: 2, fill: '#e4e4e2' })
    B.push({ k: 'rect', x: 690, y: 150, w: 1180, h: 128, r: 30, fill: '#ececea' })
    B.push({ k: 'text', x: 724, y: 170, w: 1120, text: 'Hey Armand, good to meet you. What do you want me around for? Anything concrete, or more of a general sidekick?', size: 32, color: INK, lh: 1.32 })
    if (st.sent1 != null) {
      const a = st.sent1
      B.push({ k: 'rect', x: 1520, y: 312, w: 700, h: 66, r: 33, fill: '#1c1c1e', at: a, fade: 0.15 })
      B.push({ k: 'text', x: 1552, y: 326, text: 'Overnight pipeline generation and outbound.', size: 30, weight: 500, color: '#ffffff', at: a, fade: 0.15 })
      B.push({ k: 'text', x: 1260, y: 420, text: 'Renamed to Sales Outbound', size: 26, color: '#a1a1a6', at: a + 0.4 })
      B.push({ k: 'rect', x: 690, y: 480, w: 1180, h: 96, r: 30, fill: '#ececea', at: a + 0.6 })
      B.push({ k: 'text', x: 724, y: 504, w: 1130, text: "Checking what's connected. Hex, Gmail, and LinkedIn are already signed in. Salesforce isn't.", size: 30, color: INK, at: a + 0.6 })
      B.push({ k: 'rect', x: 1700, y: 600, w: 150, h: 46, r: 23, fill: '#f6ebc2', at: a + 0.8 })
      B.push({ k: 'text', x: 1740, y: 608, text: 'Working', size: 24, weight: 500, color: '#8a6d1a', at: a + 0.8 })
      B.push({ k: 'rect', x: 690, y: 670, w: 1180, h: 940, r: 34, fill: '#ececea', at: a + 0.8 })
      B.push({ k: 'text', x: 724, y: 694, text: 'Computer', size: 30, weight: 600, color: INK, at: a + 0.8 })
      B.push({ k: 'text', x: 724, y: 734, text: 'Sign in to Salesforce so I can see the accounts you own.', size: 30, color: INK, at: a + 0.8 })
      // the desktop screenshot: sky to warm horizon, green hills, white app window with a checklist
      B.push({ k: 'rect', x: 720, y: 790, w: 1120, h: 790, r: 26, fill: 'linear-gradient(180deg,#3f78b8 0%,#6f8fb8 22%,#c79a9a 46%,#e8885a 60%,#d0602e 68%,#3d5a2c 76%,#2a4220 100%)', at: a + 0.8 })
      B.push({ k: 'rect', x: 1010, y: 870, w: 560, h: 520, r: 18, fill: '#fbfbfa', shadow: '0 2px 4px rgba(0,0,0,.25),0 18px 40px rgba(0,0,0,.25)', at: a + 0.8 })
      for (let i = 0; i < 8; i++) {
        B.push({ k: 'rect', x: 1100, y: 960 + i * 42, w: 14, h: 14, r: 7, fill: '#3fb950', at: a + 0.8 })
        B.push({ k: 'rect', x: 1134, y: 962 + i * 42, w: 150 + ((i * 37) % 90), h: 10, r: 5, fill: '#e1e1e1', at: a + 0.8 })
        B.push({ k: 'rect', x: 1330, y: 962 + i * 42, w: 90, h: 10, r: 5, fill: '#e8e8e8', at: a + 0.8 })
      }
      B.push({ k: 'text', x: 1090, y: 1330, text: '52 accounts', size: 22, color: GREY, at: a + 0.8 })
      B.push({ k: 'text', x: 1430, y: 1300, text: '36 contacts', size: 22, color: GREY, at: a + 0.8 })
    }
    if (st.result != null) {
      const R = [['Salesforce', 'list pulled · 52 accounts'], ['Hex', '3 lookalike segments pulled'], ['LinkedIn', '4 profiles skipped · recently contacted'], ['Sequencer', '36 drafts queued · 0 sent']]
      B.push({ k: 'rect', x: 690, y: 1640, w: 1000, h: 230, r: 30, fill: '#ececea', at: st.result })
      R.forEach(([a, b], i) => B.push({ k: 'text', x: 724, y: 1662 + i * 48, text: `✓ ${a} → ${b}`, size: 31, color: INK, at: st.result }))
    }
    if (st.sent2 != null) {
      B.push({ k: 'rect', x: 1300, y: 1910, w: 900, h: 66, r: 33, fill: '#1c1c1e', at: st.sent2, fade: 0.15 })
      B.push({ k: 'text', x: 1332, y: 1924, text: 'The top 10 look good. Send it. Run this every week.', size: 30, weight: 500, color: '#ffffff', at: st.sent2, fade: 0.15 })
      B.push({ k: 'rect', x: 690, y: 2010, w: 600, h: 110, r: 26, fill: '#ececea', at: st.sent2 + 0.5 })
      B.push({ k: 'text', x: 724, y: 2030, text: 'Created routine', size: 30, weight: 600, color: INK, at: st.sent2 + 0.5 })
      B.push({ k: 'text', x: 724, y: 2070, text: 'Weekly · Sales Outbound', size: 26, color: GREY, at: st.sent2 + 0.5 })
    }
    // composer
    const cy = st.composerY ?? 2200
    B.push({ k: 'rect', x: 670, y: cy, w: 1300, h: 104, r: 52, fill: '#f9f9f8', stroke: '#e0e0de', sw: 2 })
    B.push({ k: 'rect', x: 690, y: cy + 18, w: 68, h: 68, r: 34, fill: '#e7e7e5' })
    B.push({ k: 'text', x: 707, y: cy + 16, text: '+', size: 50, weight: 300, color: '#3a3a3c' })
    B.push({ k: 'typing', x: 790, y: cy + 30, size: 34, weight: 400, color: INK, placeholder: 'Message Sales Outbound', phColor: '#a3a3a8', text: st.typed || '', at: st.typeAt ?? 99, cps: st.cps || 19.5, clearAt: at(st.clearAt), caretW: 3 })
    return B
  }
  const PLANE = { w: 2340, h: 2400, bg: '#f6f6f4', radius: 34 }
  const VIEW = { rx: 30, rz: -13.5, P: 1700 }
  const vig = (x, y) => ({ x, y })
  const DOF = { blur: 4, mask: 'linear-gradient(205deg,#000 0%,#000 8%,transparent 36%)' }
  const shot = (start, end, st, cam, extra = {}) => ({ type: 'lPlane', start, end, bg: '#050505', plane: PLANE, blocks: l1App(st), view: VIEW, cam, vignette: vig(1000, 540), dof: DOF, ...extra })
  const ch = (from, to, at, dur, ease) => ({ from, to, at, dur, ease: ease || [0.16, 1, 0.3, 1] })
  // shot 2 sidebar 4.6-8.2, shot 3 composer typing 8.2-11.2, shot 4 thread 11.2-13.633, shot 5 desktop card
  // (dissolve 13.3-13.633) to 16.0, shot 6 results 16.0-19.8, shot 8 typing #2 + send 23.4-28.7 (fade 28.0-28.4)
  const l1Shots = [
    shot(4.6, 8.2, {}, { fx: ch(300, 740, 0, 3.6), fy: ch(445, 400, 0, 3.6), s: ch(1.08, 1.1, 0, 3.6) }, { vignette: vig(1150, 520) }),
    shot(8.2, 11.2, { typed: 'Overnight pipeline generation and outbound.', typeAt: 0.25, cps: 19.5 }, { fx: ch(1060, 1620, 0, 3.0, [0.3, 0.1, 0.6, 1]), fy: ch(2238, 2238, 0, 3.0), s: ch(1.6, 1.52, 0, 3.0) }, { vignette: vig(760, 560) }),
    shot(11.2, 13.633, { sent1: -0.2 }, { fx: ch(1223, 1330, 0, 2.43), fy: ch(114, 180, 0, 2.43), s: ch(1.6, 1.5, 0, 2.43) }, { vignette: vig(1000, 600) }),
    shot(13.3, 16.0, { sent1: -2.2 }, { fx: ch(1250, 1300, 0, 2.7), fy: ch(1150, 1200, 0, 2.7), s: ch(1.1, 1.2, 0, 2.7) }, { fadeIn: 0.333, vignette: vig(900, 500) }),
    shot(16.0, 19.8, { sent1: -5, result: -0.1 }, { fx: ch(1180, 1260, 0, 3.8), fy: ch(1640, 1720, 0, 3.8), s: ch(1.3, 1.38, 0, 3.8) }, { vignette: vig(1050, 520) }),
    shot(23.4, 28.7, { sent1: -12, result: -8, typed: 'The top 10 look good. Send it. Run this every week.', typeAt: 0.25, cps: 20, clearAt: 3.5, sent2: 3.55 }, { fx: ch(1100, 1500, 0, 4.6, [0.3, 0.1, 0.6, 1]), fy: ch(2050, 1950, 0, 4.6), s: ch(1.4, 1.3, 0, 4.6) }, { fadeOut: { at: 4.6, dur: 0.4 }, vignette: vig(1000, 600) }),
  ]

  // L2 (Skillry launch): dark product page, terminals typing, the "film.mp4" window with the word wheel and the
  // statement cards, footage stand-in, end card. Contents are mocks of the client's screens; motion is measured.
  const T_INK = '#dcdbdd', T_DIM = '#77767a', T_BG = '#0b0b0b'
  const termPlane = { w: 2200, h: 1300, bg: T_BG, radius: 22 }
  const term = (lines, typing) => {
    const B = [{ k: 'rect', x: 0, y: 0, w: 2200, h: 54, fill: '#141414' }, { k: 'win', x: 28, y: 18, d: 16, gap: 26 }]
    lines.forEach(([x, y, text, col, wt, at]) => B.push({ k: 'text', x, y, text, size: 30, mono: true, weight: wt || 400, color: col || T_INK, at, fade: 0.12, blurIn: at != null ? 6 : 0 }))
    if (typing) B.push({ k: 'typing', mono: true, size: 34, color: T_INK, caretColor: '#e8e8e8', caretW: 18, ...typing })
    return B
  }
  const l2Cam = (fx0, fx1, fy0, fy1, s0, s1, dur, e) => ({ fx: ch(fx0, fx1, 0, dur, e), fy: ch(fy0, fy1, 0, dur, e), s: ch(s0, s1, 0, dur, e) })
  const darkShot = (start, end, plane, blocks, cam, extra = {}) => ({ type: 'lPlane', start, end, bg: '#000000', plane, blocks, view: { rx: 32, rz: -12, P: 1700 }, cam, vignette: { x: 960, y: 520, stops: [[420, 0], [700, 0.25], [1000, 0.55], [1400, 0.8]] }, dof: { blur: 4, mask: 'linear-gradient(205deg,#000 0%,#000 10%,transparent 38%)' }, ...extra })
  // product page 0-3.2
  const productBlocks = [
    { k: 'rect', x: 0, y: 0, w: 2200, h: 1300, fill: '#0f0f10' },
    { k: 'rect', x: 80, y: 220, w: 420, h: 520, r: 26, fill: 'linear-gradient(160deg,#e8e8e8,#9a9a9a)' },
    { k: 'rect', x: 600, y: 230, w: 120, h: 34, r: 17, fill: '#e9f274' },
    { k: 'text', x: 618, y: 234, text: 'New', size: 20, weight: 600, color: '#1a1a1a' },
    { k: 'text', x: 600, y: 286, text: 'Manus 2.0 Style Launch Video', size: 58, weight: 600, color: '#f2f2f2' },
    { k: 'text', x: 600, y: 368, text: 'Use this Skill to create explainer video.', size: 26, color: '#9b9b9e' },
    { k: 'text', x: 600, y: 470, text: '$4.99', size: 64, weight: 700, color: '#f4f4f4' },
    { k: 'rect', x: 600, y: 580, w: 980, h: 120, r: 28, fill: '#e9f274' },
    { k: 'text', x: 700, y: 600, text: 'Subscribe - All Skills, one subscription.', size: 30, weight: 600, color: '#1a1a1a' },
    { k: 'text', x: 700, y: 642, text: 'No exclusions. Curated, verified, and continuously updated.', size: 22, color: '#3a3a20' },
    { k: 'rect', x: 600, y: 730, w: 560, h: 80, r: 22, fill: '#e9f274' },
    { k: 'text', x: 700, y: 752, text: 'Copy install prompt', size: 28, weight: 600, color: '#1a1a1a' },
    { k: 'rect', x: 1190, y: 730, w: 390, h: 80, r: 22, fill: '#1c1c1d' },
    { k: 'text', x: 1260, y: 752, text: 'Download ZIP', size: 26, color: '#c9c9cc' },
    { k: 'rect', x: 1500, y: 280, w: 170, h: 60, r: 30, fill: '#f0f0f0' },
    { k: 'text', x: 1528, y: 293, text: 'Buy now', size: 24, weight: 600, color: '#1a1a1a' },
    { k: 'text', x: 600, y: 850, w: 1100, text: "Turn a product name or website URL into a Manus 2.0 style launch video: a 75-120 second film with kinetic type on a porcelain canvas, New-word slot dividers, the product's real interface with camera push-ins, glass cards on landscape plates and a One More Thing reveal, all cut to a beat-synced soundtrack.", size: 26, color: '#a9a9ad', lh: 1.5 },
  ]
  const l2Shots = [
    darkShot(0, 3.2, { w: 2200, h: 1300, bg: '#0f0f10', radius: 22 }, productBlocks, l2Cam(980, 1100, 620, 560, 1.25, 1.12, 3.2), { fadeIn: 0.5 }),
    darkShot(3.2, 10.36, termPlane, term([], { x: 120, y: 640, text: 'Install the Manus 2.0 launch video Skill from Skillry', at: 0.27, cps: 17.8, placeholder: '' }).concat([
      { k: 'text', x: 80, y: 640, text: '>', size: 34, mono: true, color: T_DIM },
      { k: 'text', x: 120, y: 712, text: '? for shortcuts', size: 26, mono: true, color: T_DIM },
      { k: 'rect', x: 60, y: 160, w: 1200, h: 210, r: 14, stroke: '#c96442', sw: 2, at: 5.9, fade: 0.15 },
      { k: 'text', x: 100, y: 185, text: '* Welcome to Claude Code!', size: 30, mono: true, weight: 600, color: T_INK, at: 5.9 },
      { k: 'text', x: 100, y: 245, text: '/help for help, /status for your current setup', size: 28, mono: true, color: T_DIM, at: 5.9 },
      { k: 'text', x: 100, y: 300, text: 'cwd: ~/projects/skillry-launch', size: 28, mono: true, color: T_DIM, at: 5.9 },
      { k: 'text', x: 80, y: 800, text: '● Bash(npx --yes skillry-cli@latest install bs-manus2-0-style-launch-video --agent claude-code)', size: 30, mono: true, color: T_INK, at: 6.1, blurIn: 6 },
      { k: 'text', x: 110, y: 850, text: '└ Installed bs-manus2-0-style-launch-video 1.0.0 to ~/.claude/skills/bs-manus2-0-style-launch-video', size: 28, mono: true, color: T_DIM, at: 6.2, blurIn: 6 },
    ]), l2Cam(500, 1700, 660, 660, 1.45, 1.4, 6.8, [0.3, 0.1, 0.6, 1]), { fadeOut: { at: 6.5, dur: 0.3 } }),
    darkShot(10.36, 17.46, termPlane, term([], { x: 120, y: 640, text: 'Install the Manus 2.0 launch video Skill from Skillry', at: 0.21, cps: 17.8, placeholder: 'Ask Codex to do anything', phColor: '#5c5c60' }).concat([
      { k: 'text', x: 80, y: 640, text: '>', size: 34, mono: true, color: T_DIM },
      { k: 'text', x: 120, y: 712, text: '⏎ send   ? for shortcuts', size: 26, mono: true, color: T_DIM },
      { k: 'rect', x: 60, y: 160, w: 900, h: 170, r: 14, stroke: '#3a3a3c', sw: 2, at: 4.6, fade: 0.2 },
      { k: 'text', x: 100, y: 185, text: '>_ OpenAI Codex', size: 30, mono: true, weight: 600, color: T_INK, at: 4.6 },
      { k: 'text', x: 100, y: 240, text: 'model: gpt-5.5   directory: ~/projects/skillry-launch', size: 26, mono: true, color: T_DIM, at: 4.6 },
    ]), l2Cam(500, 1500, 660, 520, 1.5, 1.05, 7.0, [0.3, 0.1, 0.6, 1])),
    darkShot(17.46, 20.0, termPlane, term([], { x: 120, y: 640, text: '/bs-manus2-0-style-launch-video make a film for skillry', at: 0.0, cps: 22, placeholder: '' }).concat([
      { k: 'text', x: 80, y: 640, text: '>', size: 34, mono: true, color: T_DIM },
    ]), l2Cam(700, 1650, 660, 660, 1.5, 1.45, 2.54, [0.3, 0.1, 0.6, 1])),
    darkShot(20.0, 22.9, termPlane, term([
      [100, 185, '* Welcome to Claude Code!', T_INK, 600], [100, 245, '/help for help, /status for your current setup', T_DIM], [80, 420, '> Install the Manus 2.0 launch video Skill from Skillry', T_DIM],
      [80, 480, '● Bash(npx --yes skillry-cli@latest install bs-manus2-0-style-launch-video --agent claude-code)', T_INK, 600], [80, 600, '> /bs-manus2-0-style-launch-video make a film for skillry', T_DIM],
      [80, 680, '● Update Todos', T_INK, 600, 0.1], [110, 740, '☑ Capture skillry.dev and its real interface', '#5fb672', 400, 0.5], [110, 790, '☑ Write the script from the site\'s own facts', '#5fb672', 400, 1.0], [110, 840, '☑ Build kinetic type and glass cards', '#5fb672', 400, 1.5], [110, 890, '☐ Render the film', T_DIM, 400, 2.0],
    ]).concat([{ k: 'rect', x: 60, y: 160, w: 1200, h: 150, r: 14, stroke: '#c96442', sw: 2 }]), l2Cam(900, 1150, 600, 720, 1.2, 1.25, 2.9)),
  ]
  // the "film.mp4" window: title bar, content, player bar
  const film = (content, light) => [
    { k: 'rect', x: 0, y: 0, w: 1920, h: 44, fill: '#1c1d20' },
    { k: 'text', x: 900, y: 10, text: 'film.mp4', size: 18, weight: 500, color: '#8e8e93' },
    { k: 'rect', x: 0, y: 44, w: 1920, h: 1080, fill: light ? 'radial-gradient(ellipse 70% 72% at 50% 46%,#f5f2eb 55%,#ece9e2 75%,#d6d3cd 100%)' : 'radial-gradient(ellipse 80% 80% at 50% 50%,#0e1114 60%,#090c0f 100%)' },
    ...content,
    { k: 'rect', x: 0, y: 1124, w: 1920, h: 56, fill: '#202124' },
    { k: 'rect', x: 40, y: 1148, w: 1840, h: 6, r: 3, fill: '#3a3b3e' },
  ]
  const filmPlane = { w: 1920, h: 1180, bg: '#1c1d20', radius: 18 }
  const filmShot = (start, end, blocks, cam, extra = {}) => ({ type: 'lPlane', start, end, bg: '#000000', plane: filmPlane, blocks, view: { rx: 24, rz: -9, P: 1800 }, cam, vignette: { x: 960, y: 520, stops: [[520, 0], [800, 0.3], [1100, 0.6], [1400, 0.8]] }, ...extra })
  const WHEEL = ['Taste', 'Library', 'Install', 'Agents', 'Free']
  const wheel = (steps) => film([{ k: 'wheel', x: 1000, y: 500, lead: 'New', leadX: -560, leadColor: '#eba383', items: WHEEL, size: 150, lineH: 189, weight: 500, start: 0, steps, active: '#ffffff', near: '#8a8384', fade: [1, 0.62, 0.32, 0.14] }])
  l2Shots.push(
    filmShot(22.9, 23.8, wheel([]), l2Cam(1150, 1180, 640, 650, 1.32, 1.3, 0.9)),
    filmShot(23.8, 26.77, film([{ k: 'words', x: 960, y: 450, lines: [['Keep', 'your', 'agent'], ['free', 'of', 'AI', 'slop']], size: 70, lh: 1.55, weight: 500,
      w1: { times: [0, 0.1, 0.15, 0.3, 0.35, 0.45, 0.55], dur: 0.12, color: '#c3bdb5' }, w2: { at: 0.4, stagger: 0.1, dur: 0.15, color: '#141414' },
      strike: { i: 6, at: 1.5, dur: 0.3, color: '#e0876a', word: '#deb099', rot: -4 } }], true), l2Cam(960, 1000, 560, 580, 0.92, 0.98, 2.97)),
    // footage stand-in 26.77-31.17 (the reference films a person at a desk; the monitor carries "Work you / can ship.")
    { type: 'lPlane', start: 26.77, end: 31.17, bg: '#271e15', plane: { w: 1920, h: 1080, bg: 'radial-gradient(ellipse 80% 90% at 70% 40%,#d8b07a 0%,#967751 45%,#271e15 100%)', radius: 0 },
      blocks: [{ k: 'rect', x: 120, y: 160, w: 760, h: 620, r: 10, fill: 'linear-gradient(160deg,#3d6fb0,#c45a9a 55%,#e8a070)' },
        { k: 'text', x: 180, y: 380, text: 'Work you', size: 84, weight: 700, color: '#ffffff', at: 0.23, fade: 0.2 }, { k: 'text', x: 180, y: 480, text: 'can ship.', size: 84, weight: 700, color: '#f2b49a', at: 0.6, fade: 0.2 }],
      view: { rx: 0, rz: 0, P: 2000 }, cam: { fx: ch(960, 600, 0.7, 3.7, [0.45, 0, 0.55, 1]), fy: ch(540, 480, 0.7, 3.7, [0.45, 0, 0.55, 1]), s: ch(1.0, 1.3, 0.7, 3.7, [0.45, 0, 0.55, 1]) } },
    filmShot(31.17, 32.67, wheel([{ at: 0.0, from: 0, to: 2, dur: 0.23, ease: [0.16, 1, 0.3, 1] }]), l2Cam(1130, 1160, 600, 610, 1.3, 1.28, 1.5)),
    filmShot(32.67, 33.23, film([{ k: 'words', x: 960, y: 450, lines: [['Install', 'with'], ['one', 'prompt']], size: 70, lh: 1.55, weight: 500, w1: { at: 0.03, stagger: 0.12, dur: 0.12, color: '#a9a49d' } }], true), l2Cam(960, 980, 560, 570, 0.92, 0.95, 0.56), { fadeOut: { at: 0.23, dur: 0.333 } }),
  )

  // L3 (VibeCafé): Claude Code input typing in bursts (first char 3.90, done 5.70, cleared on Enter 6.20),
  // terminal card whose new lines blur in (6.80, 120 ms), end card + pixel V icon
  const l3Type = (() => {
    const text = 'Sync my token usage to VibeCafé'
    const words = text.split(' '), out = []
    let t = 0.30 // 3.90 - 3.60
    words.forEach((w, wi) => {
      for (let i = 0; i < w.length + (wi < words.length - 1 ? 1 : 0); i += 3) {
        const n = Math.min(3, w.length + (wi < words.length - 1 ? 1 : 0) - i)
        for (let k = 0; k < n; k++) out.push(+(t + k * 0.033).toFixed(3))
        t += 0.105
      }
      t += 0.06
    })
    const k = (2.10 - 0.30) / (out[out.length - 1] - 0.30) // stretch to 1.80 s
    return out.map((x) => +(0.30 + (x - 0.30) * k).toFixed(3))
  })()
  const l3Shots = [
    darkShot(3.6, 6.35, termPlane, term([], { x: 120, y: 640, text: 'Sync my token usage to VibeCafé', times: l3Type, placeholder: 'Try "write a test for <filepath>"', phColor: '#5c5c60', clearAt: 2.6 }).concat([
      { k: 'text', x: 80, y: 640, text: '>', size: 34, mono: true, color: T_DIM },
      { k: 'text', x: 120, y: 712, text: '? for shortcuts', size: 26, mono: true, color: T_DIM },
    ]), l2Cam(560, 1180, 650, 650, 1.5, 1.45, 2.75, [0.3, 0.1, 0.6, 1])),
    darkShot(6.35, 9.6, termPlane, [
      { k: 'rect', x: 0, y: 0, w: 2200, h: 54, fill: '#141414' }, { k: 'win', x: 28, y: 18, d: 16, gap: 26 },
      { k: 'rect', x: 60, y: 120, w: 1300, h: 230, r: 14, stroke: '#c96442', sw: 2 },
      { k: 'text', x: 100, y: 145, text: '* Welcome to Claude Code!', size: 32, mono: true, weight: 600, color: T_INK },
      { k: 'text', x: 100, y: 210, text: '/help for help, /status for your current setup', size: 28, mono: true, color: T_DIM },
      { k: 'text', x: 100, y: 270, text: 'cwd: ~/projects/my-app', size: 28, mono: true, color: T_DIM },
      { k: 'text', x: 80, y: 420, text: '> Sync my token usage to VibeCafé', size: 30, mono: true, color: T_DIM },
      { k: 'text', x: 80, y: 500, text: '● Bash(npx @vibe-cafe/vibe-usage)', size: 32, mono: true, weight: 600, color: T_INK, at: 0.45, fade: 0.12, blurIn: 6 },
      { k: 'text', x: 110, y: 560, text: '└ ✓ 已同步 1,284 buckets · 96 sessions', size: 30, mono: true, color: T_INK, at: 1.65, fade: 0.12, blurIn: 6 },
      { k: 'text', x: 140, y: 610, text: '→ 前往 Dashboard 查看详情 https://vibecafe.ai/usage', size: 30, mono: true, color: '#5ec8e5', at: 1.95, fade: 0.12, blurIn: 6 },
    ], l2Cam(700, 900, 420, 520, 1.25, 1.3, 3.25)),
  ]

  const PATCH =['#050505', '#000000', '#ffffff', '#f4f2f3', '#d3d2d5', '#f4e2cf', '#f1a040', '#49a192', '#f19d37', '#6463ee', '#895bf5', '#3c80f6', '#e87030', '#f6f6f4', '#808080', '#eba383', '#0e1114', '#db7757', '#c3bdb5', '#141414', '#f5f2eb', '#5bc479', '#ea3f44', '#a7316d']

  root.NLS_FIXTURES = Object.assign(root.NLS_FIXTURES || {}, {
    l1: { seed: 1, look, scenes: [l1RowA, ...l1Shots.slice(0, 5), l1RowB, l1Shots[5], l1End] },
    l2: { seed: 1, look, scenes: [...l2Shots, l2End] },
    l3: { seed: 1, look, scenes: [...l3Shots, l3End] },
    lpatch: { seed: 1, look, scenes: [{ type: 'lPatches', start: 0, end: 0.3, colors: PATCH }] },
  })

})(typeof window !== 'undefined' ? window : globalThis)
