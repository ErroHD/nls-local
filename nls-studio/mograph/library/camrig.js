      // ---- MGC: the camera rig (owner 2026-12-01: "die Motion Graphics hast du nur kopiert, 1-2 Sachen und die Farbe
      // geändert ... es soll KOMPLETT was anderes sein, mit Kamerafahrten, Keyframes, Kamerabewegungen"). Not a variant of
      // the library cards: every graphic is a small 3D WORLD (perspective, depth, a floor or a rail) and a keyframed
      // CAMERA that travels through it. Seven grammars, each its own way of moving:
      //   tunnel  fly forward through planes in depth, every phrase on its own plane, a runway grid underneath
      //   track   a sideways tracking shot along a rail, stop-and-go with a bank and a pull-back arc between stations
      //   crane   a crane shot down a tilted sheet, then the camera tilts up front-on and pulls back over the whole list
      //   orbit   the camera stays, the world turns: items on a ring around a centre swing to the front one by one
      //   reveal  starts in an extreme close-up on one detail and pulls out to the whole composition (pull-out reveal)
      //   iso     an isometric stage: blocks rise while the camera orbits from above down to a front view
      //   portal  the camera flies through a hole in the first statement into the next one behind it
      // HARD rules kept here: no blur, no flash, no shake, no grain, no glitch (owner 2026-11-30); never a box, plate or
      // band behind text (owner 2026-11-29): text stands on the stage, emphasis is colour and weight; texts only from the
      // slots (what was said). The FRAME is never zoomed (data-dk-cam 1.0): depth comes from moving through the world.
      function MGC(id) {
        const K = DK(id, { min: 1.8 });
        const { V, W, H, U, F, DUR, tl, mix, root, bp } = K;
        // no grain: the kit's dither layer is a film texture (owner 2026-11-30 "keine Filter")
        root.querySelectorAll(".dk-dith").forEach((e) => e.remove());
        const C = V.camrig || {};
        const G = String(C.g || "tunnel"), KIND = String(C.k || "statement"), VAR = Math.abs(Number(C.v) || 0);
        let sd = (Number(C.s) >>> 0) || 0x6a1d;
        const rr = () => ((sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0) / 4294967296);
        const pickR = (a) => a[Math.floor(rr() * a.length) % a.length];
        const str = (x) => String(x ?? "").replace(/\s+/g, " ").trim();
        const S0 = V.slots || {};
        const S = {
          value: Number.isFinite(Number(S0.value)) && S0.value !== "" && S0.value != null ? Number(S0.value) : null,
          unit: str(S0.unit), label: str(S0.label), phrase: str(S0.phrase), word: str(S0.word),
          items: (Array.isArray(S0.items) ? S0.items : []).map(str).filter(Boolean).slice(0, 5),
          vals: (Array.isArray(S0.vals) ? S0.vals : []).map(Number),
          a: S0.a && str(S0.a.t) ? { t: str(S0.a.t), v: Number.isFinite(Number(S0.a.v)) && S0.a.v != null ? Number(S0.a.v) : null } : null,
          b: S0.b && str(S0.b.t) ? { t: str(S0.b.t), v: Number.isFinite(Number(S0.b.v)) && S0.b.v != null ? Number(S0.b.v) : null } : null,
          neg: !!S0.neg,
        };
        // ---- look: the video's theme. Display and body faces from the theme, the accent only as colour (no plates)
        const FD = str(V.mgDisplay) || "Montserrat", FB = str(V.mgBody) || "Inter";
        const INK = K.INK, ACC = K.ACCT, SUB = K.LAB, BG = K.BG;
        const LINE = mix(K.INK, K.BG, 0.5), FAINT = mix(K.INK, K.BG, K.LIGHT ? 0.2 : 0.22);
        root.style.setProperty("--crd", '"' + FD + '"');
        root.style.setProperty("--crb", '"' + FB + '"');
        if (!document.getElementById("cr-style")) {
          const st = document.createElement("style");
          st.id = "cr-style";
          st.textContent = ".cr-view{position:absolute;inset:0;overflow:hidden}.cr-world,.cr-n{position:absolute;left:0;top:0;width:0;height:0;transform-style:preserve-3d}" +
            ".cr-in{position:absolute;left:0;top:0;width:0;height:0;transform-style:preserve-3d}" +
            ".cr-d{font-family:var(--crd),sans-serif;font-weight:var(--dw);letter-spacing:-0.025em;line-height:1.04}.cr-b{font-family:var(--crb),sans-serif;font-weight:600}" +
            ".cr-cap{text-transform:uppercase;letter-spacing:0.28em;font-weight:700;font-family:var(--crb),sans-serif}.cr-num{font-variant-numeric:tabular-nums}" +
            ".cr-mask .dk-w{overflow:hidden;vertical-align:top;padding-bottom:0.14em;margin-bottom:-0.14em}.cr-mask .cr-wi{display:inline-block}" +
            ".cr-line{position:absolute;left:0;top:0;transform-origin:0 50%}.cr-face,.cr-face .dk-t,.cr-face .cr-line{backface-visibility:hidden}";
          document.head.appendChild(st);
        }
        // ---- the world: a perspective view, a world the camera moves, nodes placed in it
        const P = 1.15 * H;
        const view = K.mk("div", "cr-view", bp);
        view.style.perspective = P.toFixed(0) + "px";
        view.style.perspectiveOrigin = "50% 50%";
        const world = K.mk("div", "cr-world", view);
        const nodes = [], texts = [], fixes = [], counters = [];
        const place = (e) => { const p = e.__p; e.style.transform = "translate3d(" + p.x.toFixed(1) + "px," + p.y.toFixed(1) + "px," + p.z.toFixed(1) + "px) rotateX(" + p.rx + "deg) rotateY(" + p.ry + "deg) rotateZ(" + p.rz + "deg)"; };
        const node = (x, y, z, o) => {
          o = o || {};
          const e = K.mk("div", "cr-n", o.par || world);
          e.__p = { x, y, z, rx: o.rx || 0, ry: o.ry || 0, rz: o.rz || 0 };
          e.__fade = o.fade !== false && !o.par;
          place(e);
          e.inner = K.mk("div", "cr-in", e);
          nodes.push(e);
          return e;
        };
        // ---- type: measured with the real font (dk text), centred on its node, the said key word in the accent
        const keyOf = (w) => String(w).toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
        const KEY = keyOf(S.word);
        const T = (n, content, o) => {
          o = o || {};
          const e = K.text(content, (o.cls || "cr-d") + (o.mask ? " cr-mask" : ""), { par: n.inner, words: true, size: o.size ?? 9, max: o.max ?? 0.78, lines: o.lines ?? 2, x: 0, y: o.y ?? 0, ax: o.ax ?? 0.5, ay: o.ay ?? 0.5, color: o.color || INK, floor: 0.35 });
          if (o.num) e.classList.add("cr-num");
          const ws = [...e.querySelectorAll(".dk-w")];
          if (o.mask) ws.forEach((w) => { const t = w.textContent; w.textContent = ""; const i = document.createElement("span"); i.className = "cr-wi"; i.textContent = t; w.appendChild(i); });
          if (KEY && o.hi !== false) ws.forEach((w) => { if (keyOf(w.textContent) === KEY) w.style.color = ACC; });
          e.__ws = ws;
          texts.push(e);
          return e;
        };
        const fmt = (v) => K.fmt(v, K.decOf(v));
        // number and unit stay one word (a non-breaking space): the counter rewrites the whole word, the unit never gets lost
        const valueText = (v, unit) => fmt(v) + (unit && unit.length <= 2 ? (unit === "%" ? "%" : " " + unit) : "");
        // a thin line (a rail, a rule, a strike): a div with a 2D transform inside a node, drawn by scaleX
        const line = (n, x, y, len, o) => {
          o = o || {};
          const e = K.mk("div", "cr-line", n.inner);
          const th = (o.th ?? 0.32) * U * K.SW;
          e.style.cssText += "width:" + len.toFixed(1) + "px;height:" + th.toFixed(2) + "px;background:" + (o.color || LINE) + ";border-radius:" + th + "px;left:" + x.toFixed(1) + "px;top:" + (y - th / 2).toFixed(1) + "px;" + (o.rot ? "transform:rotate(" + o.rot + "deg);" : "");
          return e;
        };
        // a vertical line, grown from its top by scaleY
        const vline = (n, x, y, len, o) => {
          o = o || {};
          const e = K.mk("div", "cr-line", n.inner);
          const th = (o.th ?? 0.32) * U * K.SW;
          e.style.cssText += "width:" + th.toFixed(2) + "px;height:" + len.toFixed(1) + "px;background:" + (o.color || LINE) + ";border-radius:" + th + "px;left:" + (x - th / 2).toFixed(1) + "px;top:" + y.toFixed(1) + "px;transform-origin:50% 0";
          return e;
        };
        const dot = (n, x, y, r, col, ring) => {
          const e = K.mk("div", "cr-line", n.inner);
          e.style.cssText += "width:" + 2 * r + "px;height:" + 2 * r + "px;left:" + (x - r).toFixed(1) + "px;top:" + (y - r).toFixed(1) + "px;border-radius:50%;transform-origin:50% 50%;" + (ring ? "border:" + (0.3 * U * K.SW).toFixed(2) + "px solid " + col + ";" : "background:" + col + ";");
          return e;
        };
        // a floor / wall grid as one plane (a CSS pattern, no images): lines or dots, faint
        const grid = (x, y, z, w, h, o) => {
          o = o || {};
          const n = node(x, y, z, { rx: o.rx ?? 90, ry: o.ry ?? 0, fade: false });
          const g = K.mk("div", "cr-line", n.inner);
          const step = (o.step ?? 7) * U, c = o.color || FAINT, th = Math.max(1, 0.16 * U);
          const pat = o.dots ? "radial-gradient(circle," + c + " " + (0.28 * U).toFixed(1) + "px,transparent " + (0.32 * U).toFixed(1) + "px)" : "linear-gradient(" + c + " " + th + "px,transparent " + th + "px),linear-gradient(90deg," + c + " " + th + "px,transparent " + th + "px)";
          g.style.cssText += "width:" + w.toFixed(0) + "px;height:" + h.toFixed(0) + "px;left:" + (-w / 2).toFixed(0) + "px;top:" + (-h / 2).toFixed(0) + "px;background-image:" + pat + ";background-size:" + step + "px " + step + "px;" +
            // the grid fades out at its far edges instead of ending on a hard border
            "-webkit-mask-image:radial-gradient(ellipse 50% 50% at 50% 50%,#000 55%,transparent 100%);mask-image:radial-gradient(ellipse 50% 50% at 50% 50%,#000 55%,transparent 100%)";
          return n;
        };
        // ---- the camera: a state the keyframes move (fromTo from the last key: seeking any frame gives the same picture)
        const cam = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 };
        const cur = Object.assign({}, cam);
        let ringEl = null;
        const ring = { ry: 0 };
        const apply = () => {
          world.style.transform = "translate3d(" + (W / 2).toFixed(1) + "px," + (H / 2).toFixed(1) + "px,0) rotateX(" + cam.rx.toFixed(3) + "deg) rotateY(" + cam.ry.toFixed(3) + "deg) rotateZ(" + cam.rz.toFixed(3) + "deg) translate3d(" + (-cam.x).toFixed(1) + "px," + (-cam.y).toFixed(1) + "px," + (-cam.z).toFixed(1) + "px)";
          if (ringEl) ringEl.style.transform = "rotateY(" + ring.ry.toFixed(3) + "deg)";
          // a plane the camera flies through fades before it fills the frame (no blur: it simply gets out of the way)
          for (const e of nodes) {
            if (!e.__fade) continue;
            const d = e.__p.z - cam.z;
            e.style.opacity = d > 0.42 * P ? Math.max(0, 1 - (d - 0.42 * P) / (0.22 * P)).toFixed(3) : "1";
            e.style.visibility = d > 0.66 * P ? "hidden" : "visible";
          }
        };
        const key = (at, d, ease, to) => {
          const from = {};
          for (const k in to) { from[k] = cur[k]; cur[k] = to[k]; }
          tl.fromTo(cam, from, Object.assign({ duration: Math.max(F, d), ease: ease, immediateRender: false, onUpdate: apply }, to), Math.max(0, at));
        };
        const set0 = (to) => { Object.assign(cam, to); Object.assign(cur, to); };
        const turn = (at, d, ease, ry) => { const from = ring.ry0 ?? 0; ring.ry0 = ry; tl.fromTo(ring, { ry: from }, { ry, duration: d, ease, immediateRender: false, onUpdate: apply }, at); };
        // ---- entrances: no blur. A mask rise per word, a scale settle, a slide or letters typed, one per graphic
        const ENT = ["mask", "settle", "slide", "type"][Math.floor(VAR / 7) % 4];
        const enter = (e, at, o) => {
          o = o || {};
          const ws = e.__ws && e.__ws.length ? e.__ws : [e];
          if (ENT === "mask" && e.classList.contains("cr-mask")) {
            const inn = ws.map((w) => w.firstChild).filter(Boolean);
            tl.fromTo(inn, { yPercent: 105 }, { yPercent: 0, duration: 9 * F, ease: "power4.out", stagger: 2.5 * F, immediateRender: true }, at);
          } else if (ENT === "settle") {
            tl.fromTo(ws, { opacity: 0, scale: 0.72, transformOrigin: "50% 70%" }, { opacity: 1, scale: 1, duration: 10 * F, ease: "back.out(1.6)", stagger: 2 * F, immediateRender: true }, at);
          } else if (ENT === "slide") {
            tl.fromTo(ws, { opacity: 0, x: (o.dir ?? 1) * 3 * U }, { opacity: 1, x: 0, duration: 8 * F, ease: "power3.out", stagger: 2 * F, immediateRender: true }, at);
          } else {
            // typed: the words appear one after the other on whole frames, no cursor block
            ws.forEach((w, i) => tl.fromTo(w, { opacity: 0 }, { opacity: 1, duration: F, ease: "none", immediateRender: true }, at + i * 3 * F));
          }
        };
        const drawIn = (e, at, d, o) => { o = o || {}; tl.fromTo(e, { scaleX: 0 }, { scaleX: 1, duration: d, ease: o.ease || "power3.inOut", immediateRender: true, transformOrigin: o.origin || "0% 50%" }, at); };
        const popIn = (e, at) => tl.fromTo(e, { scale: 0, opacity: 0 }, { scale: 1, opacity: 1, duration: 8 * F, ease: "back.out(2.4)", immediateRender: true }, at);
        // ---- the content: what was said, as beats (nothing invented)
        // a said phrase in beats of whole word groups (customer 2026-12-01: "müssen glaub" alone made no sense): at least
        // 3 words per beat, split at a comma when there is one, never more beats than the time allows
        const SMALL = /^(und|oder|aber|ich|du|er|sie|es|wir|ihr|der|die|das|den|dem|ein|eine|einen|in|im|an|am|auf|zu|mit|von|für|ist|so|wie|was|nicht|glaub|mal|ja|dann|wenn|dass|weil|auch)$/i;
        const chunks = (phrase, max) => {
          const ws = phrase.split(" ").filter(Boolean);
          const k = Math.max(1, Math.min(max, Math.floor(ws.length / 3)));
          if (k === 1) return [ws.join(" ")];
          const cuts = [];
          for (let c = 1; c < k; c++) {
            const ideal = Math.round((c * ws.length) / k);
            let best = ideal, bs = 1e9;
            for (let p = Math.max((cuts.at(-1) || 0) + 3, 3); p <= ws.length - 3 * (k - c); p++) {
              const sc = Math.abs(p - ideal) - (/[,;:.!?]$/.test(ws[p - 1]) ? 2.5 : 0) + (SMALL.test(ws[p - 1].replace(/[^\p{L}]/gu, "")) ? 1.5 : 0);
              if (sc < bs) { bs = sc; best = p; }
            }
            cuts.push(best);
          }
          const out = [];
          let a = 0;
          for (const c of cuts.concat(ws.length)) { if (c > a) out.push(ws.slice(a, c).join(" ")); a = c; }
          return out;
        };
        const TRAVEL = G === "portal" ? 0.8 : G === "orbit" ? 0.62 : 0.55;
        const maxBeats = Math.max(1, Math.min(4, 1 + Math.floor((DUR - 0.25 - 0.45 - 0.7) / (TRAVEL + 0.42))));
        const beats = (() => {
          const num = S.value != null ? { t: valueText(S.value, S.unit), v: S.value, role: "value" } : null;
          const unitLine = S.value != null && S.unit && S.unit.length > 2 ? S.unit : "";
          if ((KIND === "number" || KIND === "growth") && num) {
            const lab = S.label || S.word;
            return (lab && maxBeats > 1 ? [{ t: lab, role: "label" }] : []).concat([Object.assign(num, { sub: unitLine })]);
          }
          if (KIND === "comparison" && S.a && S.b) return [{ t: S.a.t, v: S.a.v, role: "item" }, { t: S.b.t, v: S.b.v, role: "item", hi: true }].slice(0, Math.max(2, maxBeats));
          if ((KIND === "steps" || KIND === "negation") && S.items.length) return S.items.slice(0, Math.max(2, maxBeats)).map((t, i) => ({ t, role: "item", i, strike: KIND === "negation" }));
          if (KIND === "call") return (S.label && maxBeats > 1 ? [{ t: S.label, role: "label" }] : []).concat([{ t: S.word || S.phrase, role: "value" }]);
          const ph = S.phrase || S.word || S.label;
          return chunks(ph, Math.min(maxBeats, G === "portal" ? 2 : 4)).map((t) => ({ t, role: "word" }));
        })();
        const N = beats.length;
        // beat times: the first lands by 0.45 s (something on screen from frame 0), the last holds >= 0.7 s, exit in 0.25 s
        const t0 = 0.45, tEnd = DUR - 0.25;
        const land = beats.map((_, i) => (N === 1 ? t0 : t0 + (i * (tEnd - 0.7 - t0)) / (N - 1)));
        const big = (b) => (b.role === "value" ? 19 : b.role === "label" ? 7.2 : b.t.length > 14 ? 12 : 15.5);
        const EASE = pickR(["power3.inOut", "expo.inOut", "power4.inOut", "circ.inOut"]);
        const dir = VAR % 2 ? -1 : 1;
        const content = (n, b, o) => {
          o = o || {};
          const e = T(n, b.t, { size: o.size ?? big(b), max: o.max ?? 0.8, lines: b.role === "value" ? 1 : o.lines ?? (b.t.length > 22 ? 3 : 2), num: b.role === "value", mask: true, ax: o.ax, color: b.role === "label" ? SUB : b.hi ? ACC : INK, cls: b.role === "label" ? "cr-b" : "cr-d" });
          if (b.role === "value" && b.v != null) fixes.push(() => { e.style.width = e.offsetWidth + 2 + "px"; e.style.textAlign = o.ax === 0 ? "left" : "center"; e.style.left = (o.ax === 0 ? 0 : -e.offsetWidth / 2).toFixed(1) + "px"; });
          return e;
        };
        const countUp = (e, b, at) => {
          if (b.role !== "value" || b.v == null || !Number.isFinite(b.v)) return;
          const unit = S.unit && S.unit.length <= 2 ? (S.unit === "%" ? "%" : " " + S.unit) : "";
          const c = { v: 0 }, dec = K.decOf(b.v), sp = e.querySelector(".cr-wi") || e;
          const parts = e.__ws;
          // the number counts in its own word; the unit word stays
          const tgt = parts && parts.length ? (parts[0].querySelector(".cr-wi") || parts[0]) : sp;
          // layout always measures the final number (a re-layout mid-count would size the line for "5.2")
          counters.push({ tgt, final: tgt.textContent });
          tl.fromTo(c, { v: 0 }, { v: b.v, duration: Math.min(0.9, Math.max(0.4, DUR * 0.25)), ease: "expo.out", immediateRender: false, onUpdate: () => (tgt.textContent = K.fmt(c.v, dec) + (parts && parts.length > 1 ? "" : unit)) }, at);
        };
        // a negated item: a strike-through in the accent, drawn when it has landed (a line, never a box)
        const strike = (n, e, at) => {
          const l = line(n, 0, 0, 10, { color: ACC, th: 0.55 });
          drawIn(l, at, 7 * F);
          fixes.push(() => { l.style.left = (-e.offsetWidth / 2 - 0.6 * U).toFixed(1) + "px"; l.style.top = (parseFloat(e.style.top) + e.offsetHeight * 0.55 - l.offsetHeight / 2).toFixed(1) + "px"; l.style.width = (e.offsetWidth + 1.2 * U).toFixed(1) + "px"; });
        };
        const LOG = [];
        // ================================================================================ the grammars
        const GR = {
          tunnel() {
            const Dz = 0.95 * P;
            const ns = beats.map((b, i) => {
              // every plane sits off the last one (up / down, sideways): the waiting plane never hides behind the current text
              const n = node(i ? dir * (i % 2 ? 0.14 : -0.1) * W : 0, i ? (i % 2 ? 0.3 : -0.3) * H * (VAR % 3 === 0 ? -1 : 1) : 0, -i * Dz, { ry: i ? -dir * (i % 2 ? 7 : -5) : 0 });
              const e = content(n, b);
              if (b.sub) T(n, b.sub, { cls: "cr-b", size: 4.2, y: 0.11 * H, color: SUB, hi: false });
              return { n, e, b };
            });
            // the runway: a grid floor under all planes, receding to the last one
            const depth = (N + 1.5) * Dz;
            grid(0, 0.3 * H, -depth / 2 + 0.6 * P, 2.6 * W, depth + 1.2 * P, { dots: VAR % 3 === 1, step: 8 });
            set0({ x: ns[0].n.__p.x, y: ns[0].n.__p.y - 0.03 * H, z: 0.62 * P, rx: 6 });
            key(0, t0, "power3.out", { z: 0, y: ns[0].n.__p.y, rx: 0 });
            ns.forEach(({ n, e, b }, i) => {
              if (i) key(land[i] - TRAVEL, TRAVEL, EASE, { x: n.__p.x, y: n.__p.y, z: n.__p.z, rz: (i % 2 ? 1.2 : -1.2) * dir });
              // the next plane is already waiting in the distance: the depth the camera then flies through
              enter(e, i ? land[i - 1] + 0.15 : 0);
              countUp(e, b, land[i] - 0.05);
              if (b.strike) strike(n, e, land[i] + 0.25);
            });
            key(tEnd - 0.05, 0.3, "power2.in", { z: cur.z - 0.6 * P, rz: 0 });
          },
          track() {
            const Sx = 0.92 * W;
            const ns = beats.map((b, i) => {
              const n = node(i * Sx * dir, 0, 0);
              const e = content(n, b, { max: 0.74 });
              T(n, String(i + 1).padStart(2, "0"), { cls: "cr-cap", size: 3.2, y: -0.12 * H, color: ACC, hi: false });
              dot(n, 0, 0.13 * H, 0.9 * U, ACC);
              if (b.sub) T(n, b.sub, { cls: "cr-b", size: 4.2, y: 0.075 * H, color: SUB, hi: false });
              return { n, e, b };
            });
            // the rail the camera runs along, drawn as it travels; ticks in front for parallax, dots far behind
            const railN = node(0, 0, 0, { fade: false });
            const x0 = dir > 0 ? -0.5 * W : -(N - 1) * Sx - 0.5 * W, len = (N - 1) * Sx + W;
            const rail = line(railN, x0, 0.13 * H, len, { color: LINE, th: 0.28 });
            tl.fromTo(rail, { scaleX: 0 }, { scaleX: 1, duration: tEnd, ease: "none", immediateRender: true, transformOrigin: dir > 0 ? "0% 50%" : "100% 50%" }, 0);
            const fg = node(0, 0, 0.32 * P, { fade: false });
            for (let k = -2; k < N * 5 + 3; k++) vline(fg, k * 0.21 * W * dir, 0.34 * H, 4.5 * U, { color: FAINT, th: 0.32 });
            grid((N - 1) * Sx * dir / 2, 0, -1.1 * P, (N + 3) * 2 * W, 3 * H, { rx: 0, dots: true, step: 9 });
            set0({ x: -0.42 * W * dir, y: 0.01 * H, z: 0.1 * P, rz: 0 });
            key(0, t0, "power3.out", { x: 0, z: 0 });
            ns.forEach(({ n, e, b }, i) => {
              if (i) {
                const a = land[i] - TRAVEL;
                key(a, TRAVEL, EASE, { x: n.__p.x });
                key(a, TRAVEL / 2, "sine.out", { z: 0.24 * P, rz: 1.3 * dir });
                key(a + TRAVEL / 2, TRAVEL / 2, "sine.in", { z: 0, rz: 0 });
              }
              enter(e, Math.max(0, land[i] - (i ? 0.1 : 0.3)), { dir });
              popIn(n.inner.querySelector(".cr-line"), Math.max(0, land[i] - 0.15));
              countUp(e, b, land[i] - 0.05);
              if (b.strike) strike(n, e, land[i] + 0.25);
            });
            key(tEnd - 0.05, 0.3, "power2.in", { x: cur.x + 0.55 * W * dir });
          },
          crane() {
            const Sy = 0.3 * H, dy = VAR % 3 === 2 ? -1 : 1;
            const ns = beats.map((b, i) => {
              const n = node(-0.36 * W, i * Sy * dy, 0);
              const e = content(n, b, { ax: 0, max: 0.74, size: Math.min(big(b), 12) });
              T(n, String(i + 1).padStart(2, "0"), { cls: "cr-cap", size: 2.8, y: -0.06 * H, ax: 0, color: ACC, hi: false });
              return { n, e, b };
            });
            const spine = node(-0.42 * W, 0, 0, { fade: false });
            const top = Math.min(0, (N - 1) * Sy * dy) - 0.12 * H, h = (N - 1) * Sy + 0.24 * H;
            const sp = vline(spine, 0, top, h, { color: LINE, th: 0.3 });
            if (dy < 0) sp.style.transformOrigin = "50% 100%";
            tl.fromTo(sp, { scaleY: 0 }, { scaleY: 1, duration: tEnd * 0.9, ease: "none", immediateRender: true }, 0);
            beats.forEach((_, i) => popIn(dot(spine, 0, i * Sy * dy, 0.85 * U, ACC), Math.max(0, land[i] - 0.2)));
            grid(0, (N - 1) * Sy * dy / 2, -0.5 * P, 2.4 * W, h + 2 * H, { rx: 0, step: 8, dots: VAR % 2 === 0 });
            set0({ x: 0, y: -0.26 * H * dy, z: 0.08 * P, rx: 26 * dy });
            key(0, t0, "power3.out", { y: 0, z: 0 });
            ns.forEach(({ n, e, b }, i) => {
              if (i) { key(land[i] - TRAVEL, TRAVEL, EASE, { y: n.__p.y }); }
              enter(e, Math.max(0, land[i] - (i ? 0.1 : 0.3)));
              countUp(e, b, land[i] - 0.05);
              if (b.strike) strike(n, e, land[i] + 0.25);
            });
            // the end: tilt up front-on and pull back over the whole list (when it stays readable), else front-on
            const span = (N - 1) * Sy + 0.3 * H, s = Math.min(1, (0.66 * H) / span);
            const at = land[N - 1] + 0.18, d = Math.max(0.3, Math.min(0.75, tEnd - at - 0.15));
            if (N > 1 && s > 0.55) key(at, d, "power3.inOut", { rx: 0, y: ((N - 1) * Sy * dy) / 2, z: P * (1 / s - 1) });
            else key(at, d, "power3.inOut", { rx: 0 });
          },
          orbit() {
            const R = 0.62 * W;
            const host = node(0, 0, 0, { fade: false });
            ringEl = K.mk("div", "cr-in", host.inner);
            const step = N === 2 ? 180 : 360 / Math.max(3, N);
            const ns = beats.map((b, i) => {
              const n = node(0, 0, 0, { par: ringEl });
              n.style.transform = "rotateY(" + (i * step * dir) + "deg) translateZ(" + R.toFixed(1) + "px)";
              n.classList.add("cr-face");
              n.inner.style.backfaceVisibility = "hidden";
              const e = content(n, b, { max: 0.72 });
              if (b.sub) T(n, b.sub, { cls: "cr-b", size: 4.2, y: 0.1 * H, color: SUB, hi: false });
              return { n, e, b, a: i * step * dir };
            });
            // the floor ring turns with them: the depth cue of the turn
            const fl = node(0, 0.2 * H, 0, { rx: 90, fade: false });
            const rg = dot(fl, 0, 0, R, LINE, true);
            rg.style.opacity = "0.55";
            beats.forEach((_, i) => { const a = (i * step * dir * Math.PI) / 180; dot(fl, Math.sin(a) * R, -Math.cos(a) * R, 0.9 * U, ACC); });
            set0({ z: R, rx: -9, y: 0.02 * H });
            ringEl.style.transformStyle = "preserve-3d";
            ring.ry = 28 * dir; ring.ry0 = 28 * dir;
            turn(0, t0, "power3.out", 0);
            key(0, t0, "power3.out", { rx: -5 });
            ns.forEach(({ e, b, a }, i) => {
              if (i) turn(land[i] - TRAVEL, TRAVEL, EASE, -a);
              enter(e, Math.max(0, land[i] - (i ? 0.15 : 0.3)));
              countUp(e, b, land[i] - 0.05);
            });
            key(land[N - 1], tEnd - land[N - 1], "sine.inOut", { rx: -2, y: 0 });
          },
          reveal() {
            const n = node(0, -0.03 * H, 0);
            const main = beats[beats.length - 1], lab = beats.length > 1 ? beats[0] : null;
            const e = content(n, main, { size: main.role === "value" ? 20 : 13, lines: 3 });
            let le = null;
            if (lab) le = T(n, lab.t, { cls: "cr-b", size: 5, y: -0.12 * H, color: SUB, hi: false });
            if (main.sub) T(n, main.sub, { cls: "cr-b", size: 4.4, y: 0.1 * H, color: SUB, hi: false });
            // the composition the pull-out uncovers: a drawn curve (growth), a ruler (number) or an underline (words)
            const g = node(0, 0.19 * H, 0);
            if (KIND === "growth" || KIND === "number") {
              const w = 0.64 * W, k = 8;
              const ru = line(g, -w / 2, 0, w, { color: LINE, th: 0.26 });
              drawIn(ru, 0.75, 0.6);
              for (let i = 0; i <= k; i++) { const t = vline(g, -w / 2 + (i * w) / k, -1.2 * U, 1.2 * U, { color: i === k ? ACC : LINE, th: 0.26 }); tl.fromTo(t, { scaleY: 0 }, { scaleY: 1, duration: 5 * F, ease: "power2.out", immediateRender: true }, 0.8 + i * 1.5 * F); }
              popIn(dot(g, w / 2, 0, 1.1 * U, ACC), 0.8 + k * 1.5 * F);
            } else {
              const ul = line(g, -0.3 * W, -0.035 * H, 0.6 * W, { color: ACC, th: 0.5 });
              drawIn(ul, 0.85, 0.5);
            }
            grid(0, 0, -0.9 * P, 4 * W, 4 * H, { rx: 0, dots: true, step: 7 });
            // start in the detail: very close on one side of the main line, then the pull-out uncovers the rest
            // close on the main line itself (never on empty stage: the first frame already shows part of it)
            set0({ x: -0.06 * W * dir, y: -0.03 * H, z: -0.6 * P, rz: 5 * dir, rx: -8 });
            tl.set(e.__ws.map((w) => w.firstChild || w), { yPercent: 0, opacity: 1, scale: 1, x: 0 }, 0);
            const pd = Math.min(1.25, Math.max(0.7, DUR * 0.38));
            key(0.12, pd, "expo.inOut", { x: 0, y: 0, z: 0, rz: 0, rx: 0 });
            if (le) enter(le, 0.12 + pd * 0.6);
            countUp(e, main, 0);
            key(0.12 + pd, tEnd - 0.12 - pd, "sine.out", { z: 0.05 * P });
          },
          iso() {
            const n0 = node(0, 0.16 * H, 0, { fade: false });
            const M = Math.min(4, Math.max(2, N));
            const vals = beats.map((b, i) => (Number.isFinite(b.v) && b.v > 0 ? b.v : i + 1));
            const mx = Math.max(...vals);
            const bw = Math.min(0.17 * W, (0.62 * W) / M), gap = (0.7 * W) / M;
            const cols = [ACC, mix(ACC, BG, 0.62), mix(ACC, "#ffffff", 0.55)];
            beats.slice(0, M).forEach((b, i) => {
              const x = (i - (M - 1) / 2) * gap, hgt = (0.1 + 0.3 * (vals[i] / mx)) * H;
              const bar = node(x, 0.16 * H, 0, { fade: false });
              const grp = K.mk("div", "cr-in", bar.inner);
              grp.style.transformStyle = "preserve-3d";
              const face = (w, h, tr, col) => { const f = K.mk("div", "cr-line", grp); f.style.cssText += "width:" + w.toFixed(1) + "px;height:" + h.toFixed(1) + "px;background:" + col + ";transform-origin:0 0;transform:" + tr + ";"; return f; };
              face(bw, hgt, "translate3d(" + (-bw / 2).toFixed(1) + "px," + (-hgt).toFixed(1) + "px," + (bw / 2).toFixed(1) + "px)", cols[0]);
              face(bw, hgt, "translate3d(" + (bw / 2).toFixed(1) + "px," + (-hgt).toFixed(1) + "px," + (bw / 2).toFixed(1) + "px) rotateY(90deg)", cols[1]);
              face(bw, bw, "translate3d(" + (-bw / 2).toFixed(1) + "px," + (-hgt).toFixed(1) + "px," + (-bw / 2).toFixed(1) + "px) rotateX(90deg)", cols[2]);
              grp.style.transformOrigin = "50% 0";
              tl.fromTo(grp, { scaleY: 0.001 }, { scaleY: 1, duration: 0.55, ease: "power3.out", immediateRender: true }, 0.25 + i * 0.22);
              // the label stands in front of its block (no plate), the value on top
              const ln = node(x, 0.16 * H + 0.055 * H, 0.6 * bw, { fade: false });
              const le = T(ln, b.t, { cls: b.role === "value" ? "cr-d" : "cr-b", size: b.role === "value" ? 5.6 : 3.6, max: Math.min(0.3, gap / W * 0.98), lines: 2, color: b.hi ? ACC : INK, num: b.role === "value" });
              enter(le, 0.45 + i * 0.22);
            });
            grid(0, 0.16 * H, 0, 3 * W, 3 * W, { rx: 90, step: 6, dots: VAR % 2 === 1 });
            const title = S.label && KIND !== "steps" ? S.label : "";
            if (title) { const tn = node(0, -0.3 * H, 0); enter(T(tn, title, { cls: "cr-b", size: 4.6, color: SUB, hi: false, mask: true }), 0.3); }
            set0({ x: 0, y: 0.02 * H, z: -0.12 * P, rx: -38, ry: 34 * dir, rz: 0 });
            key(0, Math.min(DUR * 0.62, 1.6), "power2.inOut", { rx: -16, ry: 14 * dir, z: 0.04 * P });
            key(Math.min(DUR * 0.62, 1.6), Math.max(0.3, tEnd - Math.min(DUR * 0.62, 1.6)), "sine.inOut", { rx: -10, ry: 6 * dir, z: 0.08 * P });
            void n0;
          },
          portal() {
            const A = beats[0], B = beats[beats.length - 1];
            const hy = 0.14 * H, hr = 0.15 * W, Dz = 1.55 * P;
            // the far room first (behind), then the near wall with the hole
            const far = node(0, hy, -Dz);
            const fe = content(far, B, { size: B.role === "value" ? 15 : 10.5 });
            if (B.sub) T(far, B.sub, { cls: "cr-b", size: 4.2, y: 0.1 * H, color: SUB, hi: false });
            // the room behind the hole: its own ground (the accent, faint) and a grid, so the hole reads as a window
            const roomN = node(0, hy, -Dz - 0.25 * P, { fade: false });
            const room = K.mk("div", "cr-line", roomN.inner);
            room.style.cssText += "width:" + (7 * W).toFixed(0) + "px;height:" + (7 * H).toFixed(0) + "px;left:" + (-3.5 * W).toFixed(0) + "px;top:" + (-3.5 * H).toFixed(0) + "px;background:" + mix(K.ACC, BG, K.LIGHT ? 0.1 : 0.16);
            grid(0, hy, -Dz - 0.2 * P, 6 * W, 6 * H, { rx: 0, dots: true, step: 8 });
            const wall = node(0, 0, 0);
            const pane = K.mk("div", "cr-line", wall.inner);
            const pw = 2.6 * W, ph = 2.6 * H;
            const hole = "radial-gradient(circle at " + (pw / 2).toFixed(0) + "px " + (ph / 2 + hy).toFixed(0) + "px,transparent " + hr.toFixed(0) + "px,#000 " + (hr + 1).toFixed(0) + "px)";
            pane.style.cssText += "width:" + pw + "px;height:" + ph + "px;left:" + (-pw / 2) + "px;top:" + (-ph / 2) + "px;background:" + BG + ";-webkit-mask-image:" + hole + ";mask-image:" + hole;
            const rimN = node(0, hy, 1, { fade: true });
            const rim = dot(rimN, 0, 0, hr, ACC, true);
            const ae = A !== B ? T(wall, A.t, { size: Math.max(big(A), 11), y: -0.17 * H, max: 0.8, lines: 2, mask: true, color: INK, cls: "cr-d" }) : null;
            set0({ x: 0, y: 0, z: 0.16 * P });
            key(0, t0, "power3.out", { z: 0 });
            if (ae) enter(ae, 0.05);
            popIn(rim, 0.2);
            const go = Math.max(t0 + 0.55, Math.min(land[N - 1] - TRAVEL, DUR * 0.45));
            key(go, TRAVEL, EASE, { y: hy, z: -Dz });
            rimN.__fade = true; rimN.__p.z = 1;
            enter(fe, go + TRAVEL * 0.55);
            countUp(fe, B, go + TRAVEL * 0.6);
            key(go + TRAVEL, Math.max(0.2, tEnd - go - TRAVEL), "sine.out", { z: -Dz + 0.04 * P });
          },
        };
        // the portal's wall is the stage itself: a flat ground, so the wall never reads as a panel
        if (G === "portal") root.style.background = BG;
        // a portal needs two contents (the wall and the room behind it); with one it would be an empty ring: reveal instead
        const GG = G === "portal" && N < 2 ? "reveal" : G;
        if (GG !== "portal") root.style.background = "";
        (GR[GG] || GR.tunnel)();
        LOG.push(G);
        // ---- layout once visible (HyperFrames mounts hidden clips with display:none) and again when the fonts are in
        const unhide = () => { const undo = []; for (let n = root; n && n.nodeType === 1; n = n.parentElement) if (getComputedStyle(n).display === "none") { undo.push([n, n.style.getPropertyValue("display"), n.style.getPropertyPriority("display")]); n.style.setProperty("display", "block", "important"); } return () => undo.forEach(([n, v, pr]) => (v ? n.style.setProperty("display", v, pr) : n.style.removeProperty("display"))); };
        const relayout = () => { const undo = unhide(); const now = counters.map((c) => c.tgt.textContent); counters.forEach((c) => (c.tgt.textContent = c.final)); try { texts.forEach((e) => e.dkFit && e.dkFit()); fixes.forEach((f) => f()); } finally { counters.forEach((c, i) => (c.tgt.textContent = now[i])); undo(); } apply(); };
        relayout();
        const clock = { t: 0 };
        tl.fromTo(clock, { t: 0 }, { t: DUR, duration: DUR, ease: "none", immediateRender: false, onUpdate: apply }, 0);
        tl.set({}, {}, DUR);
        root.setAttribute("data-dk-cam", "1.0000");
        root.setAttribute("data-cam-grammar", GG);
        const again = () => { relayout(); root.setAttribute("data-dk-ready", "1"); if (V.camDebug) { const d = K.mk("div", "", root); d.style.cssText = "position:absolute;left:10px;bottom:10px;font:28px monospace;color:red;z-index:9"; d.textContent = "W" + W + " U" + U.toFixed(1) + " " + texts.map((e) => (e.dkSize | 0) + "/" + e.offsetWidth).join(" "); } };
        const faces = ['800 20px "' + FD + '"', '600 20px "' + FB + '"', '700 20px "' + FB + '"'];
        if (document.fonts && document.fonts.load) Promise.all(faces.map((f) => document.fonts.load(f).catch(() => 0))).then(() => document.fonts.ready).then(again, again);
        else again();
        window.__timelines[id] = tl;
        return tl;
      }
