/*
 * motion.js – Kern-Bewegungen der Nazareth-Grammatik für HyperFrames (HTML + GSAP)
 * Werte: docs/style_guide.md (Phase 0). [M] = an Einzelbildern gemessen, [E] = geschätzt.
 *
 * Einbinden (nach GSAP), in einem HyperFrames-Projekt per tools/sync-nls.mjs nach assets/nls/:
 *   <script src="https://cdn.jsdelivr.net/npm/gsap@3.14.2/dist/gsap.min.js"></script>
 *   <script src="assets/nls/motion.js"></script>
 *
 * HyperFrames-Vertrag (0.8.214):
 *   - pop/cut/hide (autoAlpha) NIE auf ein Element mit class="clip" anwenden. Szenen, Karten
 *     und Footage sind Clips mit data-start/data-duration; animiert wird nur ihr Inneres.
 *   - Kein CSS-transform auf Elementen, die hier bewegt werden (Startwerte stehen im fromTo).
 *   - Jede Szene registriert ihre eigene Timeline unter ihrer data-composition-id.
 *
 * Regeln, damit der Renderer jeden Frame deterministisch anspringen kann:
 *   - Nur Tweens und Sets mit expliziter Position auf EINER pausierten Timeline.
 *   - Keine onUpdate-Callbacks, die Inhalte ändern: HyperFrames seekt Frame für Frame,
 *     Callbacks können dabei unterdrückt werden. Text, der sich ändert (Scramble,
 *     Schreibmaschine), wird beim Aufbau als Einzel-Spans vorgerechnet und nur ein-/ausgeblendet.
 *   - Kein Math.random, kein Date, kein setTimeout. Zufall nur über rng(seed).
 *   - Nur transform, opacity und filter animieren.
 *   - Elemente, die später erscheinen, beim Aufbau mit M.hide() verstecken.
 *
 * Beispiel:
 *   const M = window.NLSMotion;
 *   const tl = gsap.timeline({ paused: true });
 *   const dims = M.dims(document.getElementById("root"));
 *   M.hide(".t-key, .t-filler");
 *   M.cam(tl, "#cam1", 0, 2.4);                       // Einstellung zoomt die ganze Zeit
 *   M.pop(tl, "#w-ability", 1.20);                    // Schlüsselwort auf seinem Zeitstempel
 *   M.settle(tl, "#w-to", 1.62, { dy: 0.04 * dims.short });
 *   M.blockOut(tl, ["#w-ability", "#w-to"], 2.35);
 *   M.register("main", tl);
 */
(function () {
  "use strict";

  const gsap = window.gsap;
  const FPS = 30;
  const FRAME = 1 / FPS;

  /* ---------- Tokens (Spiegel von tokens.css) ---------- */
  const T = {
    blockOut: 0.067,        // 2 Frames [M]
    rise: 0.18,             // [M] 0,15–0,2 s
    riseDist: 0.06,         // × kurze Bildseite [M]
    settle: 0.45,           // [M] 0,4–0,5 s
    whipOut: 0.10,          // [M]
    whipIn: 0.13,           // [M]
    whipDist: 0.08,         // × Bildbreite [M]
    whipBlur: 16,           // px stdDeviation horizontal [E]
    riseBlur: 10,           // px stdDeviation vertikal [E]
    blurIn: 0.25,           // [E]
    blurOut: 0.20,          // [E]
    blurPx: 10,             // [E]
    freezeGrow: 0.60,       // [M]
    freezeScale: 1.12,      // [M]
    strike: 0.20,           // [E]
    scramble: 0.40,         // [E]
    yearStep: 0.133,        // [M] 8 Frames bei 60 fps
    yearMove: 0.06,         // [M] 3–4 Frames bei 60 fps
    giantZoom: 0.25,        // [M]
    giantFrom: 4.5,         // [E]
    wordWheel: 0.27,        // [M]
    staggerPop: 0.20,       // [M] Abstand Geschwister
    popDur: 0.24,           // [M] 0,2–0,27 s
    bandOpen: 0.50,         // [M] Format B
    bandFrom: 0.86,         // [E]
    zoomRate: 0.026,        // [M] 2,3–3,8 %/s, Median 2,6
    cardLightRate: 0.04,    // [MP] 3–5 % Bildbreite pro s
    dim: 0.4,               // [E] Satz-Modus
    typeCps: 19,            // [M] Prompt-Tippen; Satz-Captions bis 90 cps
  };

  const EASE = {
    rise: "expo.out",
    settle: "expo.out",
    whipOut: "power2.in",
    whipIn: "expo.out",
    blur: "power2.out",
    freeze: "expo.out",
    strike: "power2.out",
    year: "expo.inOut",
    giant: "expo.out",
    wheel: "power3.out",
    pop: "back.out(1.7)",
    band: "power3.out",
    cam: "none",
  };

  /* ---------- Hilfen ---------- */
  /** Löst Selektor, Element, NodeList oder (verschachtelte) Listen davon in ein Element-Array auf. */
  const q = (t) => {
    if (t == null) return [];
    if (typeof t === "string") return Array.from(document.querySelectorAll(t));
    if (Array.isArray(t) || t instanceof NodeList) return Array.from(t).flatMap(q);
    return [t];
  };
  const one = (t) => q(t)[0];

  /** Abmessungen der Komposition aus dem Root (data-width/height) und der Formatklasse. */
  function dims(root) {
    const W = Number(root.dataset.width) || root.clientWidth;
    const H = Number(root.dataset.height) || root.clientHeight;
    const band = !!root.closest(".fmt-b") || document.body.classList.contains("fmt-b");
    return { W, H, short: band ? 608 : Math.min(W, H), bandTop: band ? 656 : 0 };
  }

  /** Deterministischer Zufall (mulberry32). Gleicher Seed → gleiche Folge. */
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hide(targets) {
    gsap.set(q(targets), { autoAlpha: 0 });
  }

  function register(id, tl) {
    window.__timelines = window.__timelines || {};
    window.__timelines[id] = tl;
    return tl;
  }

  /** Wortzeiten aus work/transcript.json (Whisper word_timestamps) in einem Bereich. */
  function words(transcript, from, count) {
    const all = transcript.segments
      ? transcript.segments.flatMap((s) => s.words || [])
      : transcript.words || [];
    return all.slice(from, from + count).map((w) => ({ text: w.word.trim(), start: w.start, end: w.end }));
  }

  /* ---------- Richtungs-Bewegungsunschärfe über SVG-Filter ---------- */
  let filterHost = null;
  let filterCount = 0;
  const SVGNS = "http://www.w3.org/2000/svg";

  /** Legt pro Element einen eigenen feGaussianBlur an und gibt ihn zurück. */
  function blurNode(target) {
    const el = one(target);
    if (el.__nlsBlur) return el.__nlsBlur;
    if (!filterHost) {
      filterHost = document.createElementNS(SVGNS, "svg");
      filterHost.setAttribute("width", "0");
      filterHost.setAttribute("height", "0");
      filterHost.setAttribute("aria-hidden", "true");
      filterHost.style.position = "absolute";
      filterHost.style.pointerEvents = "none";
      filterHost.appendChild(document.createElementNS(SVGNS, "defs"));
      document.body.appendChild(filterHost);
    }
    filterCount += 1;
    const id = "nls-mb-" + filterCount;
    const f = document.createElementNS(SVGNS, "filter");
    f.setAttribute("id", id);
    f.setAttribute("x", "-40%");
    f.setAttribute("y", "-60%");
    f.setAttribute("width", "180%");
    f.setAttribute("height", "220%");
    f.setAttribute("color-interpolation-filters", "sRGB");
    const b = document.createElementNS(SVGNS, "feGaussianBlur");
    b.setAttribute("stdDeviation", "0 0");
    f.appendChild(b);
    filterHost.firstChild.appendChild(f);
    el.style.filter = "url(#" + id + ")";
    el.__nlsBlur = b;
    return b;
  }

  /* ---------- Aufbau-Helfer für Text ---------- */

  /**
   * Zerlegt den Text eines Elements in Wort-Spans mit Block-Platzhalter:
   * <span class="w"><span class="txt">Wort</span><span class="blk"></span></span>
   * Gibt die .w-Elemente zurück.
   */
  function splitWords(target) {
    const el = one(target);
    const parts = el.textContent.trim().split(/\s+/);
    el.textContent = "";
    return parts.map((p, i) => {
      const w = document.createElement("span");
      w.className = "w";
      const txt = document.createElement("span");
      txt.className = "txt";
      txt.textContent = p;
      const blk = document.createElement("span");
      blk.className = "blk";
      blk.setAttribute("aria-hidden", "true");
      w.append(txt, blk);
      el.appendChild(w);
      if (i < parts.length - 1) el.appendChild(document.createTextNode(" "));
      return w;
    });
  }

  /* ======================================================================
   * KAMERA
   * ==================================================================== */

  /**
   * Durchgehender Zoom einer Einstellung [M]. Footage UND Text liegen in derselben .cam-Ebene.
   * dir: +1 Push-in (1 → 1+r·d), -1 Pull-out (1+r·d → 1). Linear, ohne Ease.
   */
  function cam(tl, target, start, dur, opts = {}) {
    const rate = opts.rate ?? T.zoomRate;
    const dir = opts.dir ?? 1;
    const end = Math.pow(1 + rate, dur);
    const [a, b] = dir > 0 ? [1, end] : [end, 1];
    tl.fromTo(one(target), { scale: a }, { scale: b, duration: dur, ease: EASE.cam, immediateRender: false }, start);
    return tl;
  }

  /** Gezielter Push-in auf ein Detail im Screen (eased, kein Dauer-Zoom) [E]. */
  function pushTo(tl, target, start, dur, opts = {}) {
    const el = one(target);
    tl.fromTo(el,
      { scale: opts.from ?? 1, xPercent: 0, yPercent: 0 },
      { scale: opts.to ?? 1.35, xPercent: opts.x ?? 0, yPercent: opts.y ?? 0, duration: dur, ease: "power2.inOut", immediateRender: false },
      start);
    return tl;
  }

  /** Format B: das 16:9-Band wächst ab Frame 1 auf volle Breite [M]. */
  function bandOpen(tl, target, opts = {}) {
    tl.fromTo(one(target), { scale: opts.from ?? T.bandFrom }, { scale: 1, duration: opts.dur ?? T.bandOpen, ease: EASE.band }, 0);
    return tl;
  }

  /* ======================================================================
   * TYPO-EINGÄNGE
   * ==================================================================== */

  /** Pop: Wort ist auf seinem Zeitstempel sofort voll da [M]. */
  function pop(tl, target, t) {
    tl.fromTo(q(target), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0, immediateRender: false }, t);
    return tl;
  }

  /** Rise: von unten mit vertikaler Bewegungsunschärfe, steht nach ~0,18 s [M]. */
  function rise(tl, target, t, opts = {}) {
    const el = one(target);
    const dist = opts.dist ?? T.riseDist * (opts.short ?? 1080);
    const dur = opts.dur ?? T.rise;
    const b = blurNode(el);
    pop(tl, el, t);
    tl.fromTo(el, { y: dist }, { y: 0, duration: dur, ease: EASE.rise, immediateRender: false }, t);
    tl.fromTo(b, { attr: { stdDeviation: "0 " + T.riseBlur } }, { attr: { stdDeviation: "0 0" }, duration: dur, ease: EASE.rise, immediateRender: false }, t);
    return tl;
  }

  /**
   * Settle: Füllwort erscheint versetzt (vom Schlüsselwort weg) und gleitet an seinen Platz [M].
   * dx/dy in px; Füllwort über dem Schlüsselwort → dy negativ, darunter → dy positiv.
   */
  function settle(tl, target, t, opts = {}) {
    const el = one(target);
    pop(tl, el, t);
    tl.fromTo(el, { x: opts.dx ?? 0, y: opts.dy ?? 40 }, { x: 0, y: 0, duration: opts.dur ?? T.settle, ease: EASE.settle, immediateRender: false }, t);
    return tl;
  }

  /** Blur-in: erstes Wort nach einem Schnitt, sparsam [E]. */
  function blurIn(tl, target, t, opts = {}) {
    const px = opts.px ?? T.blurPx;
    tl.fromTo(q(target),
      { autoAlpha: 0, filter: "blur(" + px + "px)" },
      { autoAlpha: 1, filter: "blur(0px)", duration: opts.dur ?? T.blurIn, ease: EASE.blur, immediateRender: false, stagger: opts.stagger ?? 0 },
      t);
    return tl;
  }

  /** Whip-in: Kartenwort kommt mit horizontaler Unschärfe von rechts (dir +1) [M]. */
  function whipIn(tl, target, t, opts = {}) {
    const el = one(target);
    const dist = (opts.dir ?? 1) * T.whipDist * (opts.W ?? 1080);
    const dur = opts.dur ?? T.whipIn;
    const b = blurNode(el);
    pop(tl, el, t);
    tl.fromTo(el, { x: dist }, { x: 0, duration: dur, ease: EASE.whipIn, immediateRender: false }, t);
    tl.fromTo(b, { attr: { stdDeviation: T.whipBlur + " 0" } }, { attr: { stdDeviation: "0 0" }, duration: dur, ease: EASE.whipIn, immediateRender: false }, t);
    return tl;
  }

  /** Gestaffelter Pop mit leichtem Überschwinger (Karten, Icons, Fotos) [M]. */
  function staggerPop(tl, targets, t, opts = {}) {
    tl.fromTo(q(targets),
      { autoAlpha: 0, scale: 0.6 },
      { autoAlpha: 1, scale: 1, duration: opts.dur ?? T.popDur, ease: EASE.pop, stagger: opts.stagger ?? T.staggerPop, immediateRender: false },
      t);
    return tl;
  }

  /* ======================================================================
   * TYPO-AUSGÄNGE
   * ==================================================================== */

  /** Harter Wechsel: weg im selben Frame wie der Schnitt [M]. */
  function cut(tl, target, t) {
    tl.fromTo(q(target), { autoAlpha: 1 }, { autoAlpha: 0, duration: 0, immediateRender: false }, t);
    return tl;
  }

  /**
   * Block-out: jedes Wort wird zu einem vollen Rechteck, 2 Frames, dann weg [M].
   * Erwartet die Struktur aus splitWords(). Gedimmte Wörter bleiben gedimmt (Deckkraft am .w).
   */
  function blockOut(tl, wordEls, t, opts = {}) {
    const ws = q(wordEls);
    const txt = ws.map((w) => w.querySelector(".txt")).filter(Boolean);
    const blk = ws.map((w) => w.querySelector(".blk")).filter(Boolean);
    tl.fromTo(txt, { opacity: 1 }, { opacity: 0, duration: 0, immediateRender: false }, t);
    tl.fromTo(blk, { opacity: 0 }, { opacity: 1, duration: 0, immediateRender: false }, t);
    cut(tl, ws, t + (opts.dur ?? T.blockOut));
    return tl;
  }

  /** Whip-out: nach links mit horizontaler Unschärfe, dann Schnitt [M]. */
  function whipOut(tl, target, t, opts = {}) {
    const el = one(target);
    const dist = (opts.dir ?? -1) * T.whipDist * (opts.W ?? 1080);
    const dur = opts.dur ?? T.whipOut;
    const b = blurNode(el);
    tl.fromTo(el, { x: 0 }, { x: dist, duration: dur, ease: EASE.whipOut, immediateRender: false }, t);
    tl.fromTo(b, { attr: { stdDeviation: "0 0" } }, { attr: { stdDeviation: T.whipBlur + " 0" }, duration: dur, ease: EASE.whipOut, immediateRender: false }, t);
    cut(tl, el, t + dur);
    return tl;
  }

  /** Blur-out: letzte Phrase vor einem Kapitelwechsel [E]. */
  function blurOut(tl, target, t, opts = {}) {
    const px = opts.px ?? T.blurPx;
    tl.fromTo(q(target),
      { autoAlpha: 1, filter: "blur(0px)" },
      { autoAlpha: 0, filter: "blur(" + px + "px)", duration: opts.dur ?? T.blurOut, ease: "power2.in", immediateRender: false },
      t);
    return tl;
  }

  /* ======================================================================
   * SATZ-MODUS
   * ==================================================================== */

  /**
   * Ganzer Satz steht gedimmt, das gesprochene Wort springt hart auf 100 % [M].
   * times[i] = Startzeit von Wort i. activeColor optional (helle Karte: Tiefblau).
   */
  function sentence(tl, wordEls, times, opts = {}) {
    const ws = q(wordEls);
    const dim = opts.dim ?? T.dim;
    tl.fromTo(ws, { autoAlpha: 0 }, { autoAlpha: dim, duration: 0, immediateRender: false }, times[0]);
    ws.forEach((w, i) => {
      const on = { opacity: 1, duration: 0, immediateRender: false };
      if (opts.activeColor) on.color = opts.activeColor;
      tl.fromTo(w, { opacity: dim }, on, times[i]);
      if (i > 0) {
        const off = { opacity: dim, duration: 0, immediateRender: false };
        if (opts.activeColor) off.color = opts.baseColor;
        tl.fromTo(ws[i - 1], { opacity: 1 }, off, times[i]);
      }
    });
    return tl;
  }

  /* ======================================================================
   * KARTEN
   * ==================================================================== */

  /** Lichtfleck wandert langsam über die Karte [MP 3–5 %/s]. */
  function cardLight(tl, spot, start, dur, opts = {}) {
    const W = opts.W ?? 1080;
    const dx = (opts.rate ?? T.cardLightRate) * W * dur;
    tl.fromTo(one(spot), { x: 0, y: 0 }, { x: dx, y: -dx * 0.35, duration: dur, ease: "none", immediateRender: false }, start);
    return tl;
  }

  /**
   * Karte → Karte [M]: altes Wort whipt in den letzten 0,1 s vor t nach links, neues Wort
   * whipt ab t von rechts herein. Die Karten selbst sind Clips: Karte A endet bei t,
   * Karte B beginnt bei t (data-start/data-duration im HTML), hier wird nur der Text bewegt.
   */
  function cardWhip(tl, wordA, wordB, t, opts = {}) {
    whipOut(tl, wordA, t - T.whipOut, opts);
    whipIn(tl, wordB, t, opts);
    return tl;
  }

  /* ======================================================================
   * SPEZIALMOMENTE
   * ==================================================================== */

  /**
   * Freeze-Foto [M]: 1 Frame Blitz, gerahmtes Standbild über S/W-Kopie, wächst um 12 % in 0,6 s.
   * parts = { flash, still, backdrop } (backdrop ist statisch S/W + abgedunkelt per CSS).
   */
  function freeze(tl, parts, t) {
    pop(tl, [parts.backdrop, parts.still], t);
    tl.fromTo(one(parts.flash), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0, immediateRender: false }, t);
    cut(tl, parts.flash, t + FRAME);
    tl.fromTo(one(parts.still), { scale: 1 }, { scale: T.freezeScale, duration: T.freezeGrow, ease: EASE.freeze, immediateRender: false }, t);
    return tl;
  }

  /** Durchstreichen: roter Strich zieht leicht schräg von links durch [M Farbe, E Dauer]. */
  function strike(tl, line, t, opts = {}) {
    const rot = opts.rotation ?? -1.5;
    tl.fromTo(one(line),
      { scaleX: 0, rotation: rot, autoAlpha: 1 },
      { scaleX: 1, rotation: rot, duration: opts.dur ?? T.strike, ease: EASE.strike, immediateRender: false },
      t);
    return tl;
  }

  /**
   * Buchstaben-Scramble → Wort [E]. Baut beim Aufbau `steps` Varianten als Spans vor
   * (deterministisch über seed) und blendet sie nacheinander ein. Seek-sicher.
   */
  function scramble(tl, target, t, opts = {}) {
    const el = one(target);
    const final = (opts.text ?? el.textContent).trim();
    const dur = opts.dur ?? T.scramble;
    const steps = Math.max(2, Math.round(dur * FPS));
    const chars = opts.charset ?? "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    const r = rng(opts.seed ?? 7);
    el.textContent = "";
    el.style.position = el.style.position || "relative";
    const layers = [];
    for (let s = 0; s <= steps; s++) {
      const resolved = Math.floor((s / steps) * final.length);
      let str = "";
      for (let i = 0; i < final.length; i++) {
        const c = final[i];
        str += i < resolved || c === " " ? c : chars[Math.floor(r() * chars.length)];
      }
      const span = document.createElement("span");
      span.textContent = str;
      if (s > 0) { span.style.position = "absolute"; span.style.left = "0"; span.style.top = "0"; }
      gsap.set(span, { autoAlpha: 0 });
      el.appendChild(span);
      layers.push(span);
    }
    layers.forEach((span, s) => {
      const at = t + (s / steps) * dur;
      pop(tl, span, at);
      if (s < steps) cut(tl, span, t + ((s + 1) / steps) * dur);
    });
    return tl;
  }

  /**
   * Schreibmaschine [M]: Zeichen erscheinen mit `cps` Zeichen pro Sekunde. Seek-sicher
   * (jedes Zeichen ist ein Span). Caret optional als eigenes Element mit opts.caret.
   */
  function typewriter(tl, target, t, opts = {}) {
    const el = one(target);
    const text = el.textContent;
    const cps = opts.cps ?? T.typeCps;
    el.textContent = "";
    const spans = Array.from(text).map((ch) => {
      const s = document.createElement("span");
      s.textContent = ch;
      gsap.set(s, { autoAlpha: 0 });
      el.appendChild(s);
      return s;
    });
    spans.forEach((s, i) => pop(tl, s, t + i / cps));
    if (opts.caret) el.appendChild(one(opts.caret));
    return t + spans.length / cps;
  }

  /**
   * Jahreszähler [M]: senkrechter Ziffernstreifen, nur die letzte Ziffer rollt.
   * strip enthält die Ziffern untereinander mit Abstand stepH px. Je Schritt 0,133 s:
   * erst halten, dann 0,06 s Bewegung (expo.inOut).
   */
  function yearCounter(tl, strip, t, opts = {}) {
    const el = one(strip);
    const steps = opts.steps ?? 2;
    const stepH = opts.stepH;
    const hold = T.yearStep - T.yearMove;
    for (let k = 1; k <= steps; k++) {
      tl.fromTo(el, { y: -(k - 1) * stepH }, { y: -k * stepH, duration: T.yearMove, ease: EASE.year, immediateRender: false }, t + (k - 1) * T.yearStep + hold);
    }
    return tl;
  }

  /** Riesenwort-Zoom-out [M]: Schnitt direkt ins Wort bei ~4,5×, zurück auf 1 in 0,25 s. */
  function giantZoomOut(tl, target, t, opts = {}) {
    const el = one(target);
    pop(tl, el, t);
    tl.fromTo(el, { scale: opts.from ?? T.giantFrom }, { scale: 1, duration: opts.dur ?? T.giantZoom, ease: EASE.giant, immediateRender: false }, t);
    return tl;
  }

  /** Wortrad [M]: Liste rollt um `steps` Einträge der Höhe itemH, 0,27 s. */
  function wordWheel(tl, list, t, opts = {}) {
    tl.fromTo(one(list), { y: 0 }, { y: -(opts.steps ?? 2) * opts.itemH, duration: opts.dur ?? T.wordWheel, ease: EASE.wheel, immediateRender: false }, t);
    return tl;
  }

  /** Harter Schnitt auf Schwarz am Ende [M]. */
  function endBlack(tl, black, t) {
    return pop(tl, black, t);
  }

  /* ======================================================================
   * TEXT AUF FLÄCHE (Monitor, Whiteboard): 4-Punkt-Corner-Pin als matrix3d
   * ==================================================================== */

  /**
   * Setzt el (Breite w, Höhe h, transform-origin 0 0) auf das Viereck quad =
   * [[x0,y0],[x1,y1],[x2,y2],[x3,y3]] (oben links, oben rechts, unten rechts, unten links).
   */
  function cornerPin(target, w, h, quad) {
    const src = [[0, 0], [w, 0], [w, h], [0, h]];
    const A = [];
    const B = [];
    for (let i = 0; i < 4; i++) {
      const [x, y] = src[i];
      const [u, v] = quad[i];
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); B.push(u);
      A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); B.push(v);
    }
    const hm = solve(A, B);
    const [a, b, c, d, e, f, g, k] = hm;
    const m = [a, d, 0, g, b, e, 0, k, 0, 0, 1, 0, c, f, 0, 1];
    const el = one(target);
    el.style.transformOrigin = "0 0";
    el.style.transform = "matrix3d(" + m.join(",") + ")";
  }

  function solve(A, B) {
    const n = B.length;
    const M = A.map((row, i) => row.concat(B[i]));
    for (let col = 0; col < n; col++) {
      let piv = col;
      for (let r = col + 1; r < n; r++) if (Math.abs(M[r][col]) > Math.abs(M[piv][col])) piv = r;
      [M[col], M[piv]] = [M[piv], M[col]];
      for (let r = 0; r < n; r++) {
        if (r === col) continue;
        const fct = M[r][col] / M[col][col];
        for (let c2 = col; c2 <= n; c2++) M[r][c2] -= fct * M[col][c2];
      }
    }
    return M.map((row, i) => row[n] / row[i]);
  }

  window.NLSMotion = {
    T, EASE, FPS, FRAME,
    dims, rng, hide, register, words, splitWords, blurNode,
    cam, pushTo, bandOpen,
    pop, rise, settle, blurIn, whipIn, staggerPop,
    cut, blockOut, whipOut, blurOut,
    sentence,
    cardLight, cardWhip,
    freeze, strike, scramble, typewriter, yearCounter, giantZoomOut, wordWheel, endBlack,
    cornerPin,
  };
})();
