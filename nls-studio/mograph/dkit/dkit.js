      // ---- dkit: the shared grammar of the design-variant scenes (mograph/compositions/d*.html). ONE source:
      // mograph/dkit/dkit.js, inlined where a scene says /*@dkit*/ by worker/lib/mgdesign.mjs sceneSource() (render,
      // tests and the sheet all read the scene through it). Owner 2026-11-28: "die Motion Graphics sehen ja immer noch
      // gleich aus" -> each scene kind (number, negation, steps, growth, comparison, call, statement) has several
      // DESIGNS that carry the same planner content; the theme (palette, stage, fonts, stroke, glow) dresses all of them.
      // The kit gives every design the same quality floor as the approved line scenes: footage-free stage with dust and
      // grain, text measured with the real font and kept inside 12-88 % of the width, a gentle camera (scale <= 1.04),
      // something on screen from the first frame, a punch-through exit.
      function DK(id, o) {
        o = o || {};
        const V = (window.__hyperframes && window.__hyperframes.getVariables && window.__hyperframes.getVariables()) || {};
        const root = document.getElementById(id);
        const host = root.parentElement && root.parentElement.closest("[data-duration]");
        const W = window.innerWidth, H = window.innerHeight, LAND = W > H, U = Math.min(W, H) / 100, F = 1 / 30;
        const DUR = Math.max(o.min || 1.6, Number(V.dur ?? (host && host.getAttribute("data-duration")) ?? o.dur ?? 3));
        const esc = (s) => String(s ?? "").replace(/[<&>]/g, (c) => ({ "<": "&lt;", "&": "&amp;", ">": "&gt;" })[c]);
        const c01 = (v) => Math.max(0, Math.min(1, v));
        const hx = (c) => (/^#[0-9a-f]{6}$/i.test(c || "") ? c : null);
        const mix = (a, b, p) => { const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16); return "#" + [16, 8, 0].map((s) => Math.round(((A >> s) & 255) * p + ((B >> s) & 255) * (1 - p)).toString(16).padStart(2, "0")).join(""); };
        const lum = (c) => { const n = parseInt(c.slice(1), 16), f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)); return 0.2126 * f((n >> 16) & 255) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255); };
        const cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
        // ---- palette: the video's theme (lib/mgtheme.mjs) or black + gold
        const BG = hx(V.bg) || "#08080a", BG2 = hx(V.bg2) || "#151517", INK = hx(V.ink) || "#f4f4f2";
        const DIM = hx(V.dim) || mix(INK, BG, 0.56), ACC = hx(V.accent) || "#E0B062", ACC2 = hx(V.accent2) || "#A9E4FF";
        const LIGHT = lum(BG) > 0.35;
        // a colour as text: pulled toward the ink until it reads 4.5:1 on the lightest part of the stage
        const legible = (c, min) => { let k = 0, out = c; while (cr(out, BG2) < (min || 4.6) && k < 20) { k++; out = mix(INK, c, k / 20); } return out; };
        const ACCT = legible(ACC), ACC2T = legible(ACC2), LAB = legible(mix(INK, BG, 0.62));
        const INK60 = mix(INK, BG, 0.6), INK40 = mix(INK, BG, 0.4), INK25 = mix(INK, BG, 0.25), INK10 = mix(INK, BG, 0.1);
        const GLOW = (V.mgGlow == null ? 1 : Number(V.mgGlow)) && !LIGHT ? 1 : 0;
        const SW = Number(V.mgStroke) > 0 ? Number(V.mgStroke) : 1;
        const FD = String(V.mgDisplay || ""), SERIF = /Playfair|Instrument|Serif/i.test(FD), MONO = /Mono/i.test(FD), COND = /Oswald|Gothic/i.test(FD);
        const DW = /Instrument/i.test(FD) ? 400 : SERIF ? 700 : COND ? 700 : 800;
        Object.entries({ bg: BG, bg2: BG2, ink: INK, dim: DIM, acc: ACC, acc2: ACC2, acct: ACCT, acc2t: ACC2T, lab: LAB, ink60: INK60, ink40: INK40, ink25: INK25, ink10: INK10, u: U + "px", dw: DW }).forEach(([k, v]) => root.style.setProperty("--" + k, v));
        if (!document.getElementById("dk-style")) {
          const st = document.createElement("style");
          st.id = "dk-style";
          st.textContent = '.dk-root{position:absolute;inset:0;overflow:hidden;color:var(--ink);font-family:"Inter",sans-serif;background:radial-gradient(ellipse 75% 70% at 50% 46%,var(--bg2) 0%,color-mix(in srgb,var(--bg2) 40%,var(--bg)) 55%,var(--bg) 100%)}' +
            ".dk-bp{position:absolute;inset:0;transform-origin:50% 50%}.dk-l{position:absolute;inset:0;pointer-events:none}.dk-a{position:absolute;left:0;top:0}" +
            '.dk-t{position:absolute;left:0;top:0;white-space:nowrap;line-height:1.02}.dk-d{font-family:"Montserrat",sans-serif;font-weight:var(--dw);letter-spacing:-0.01em}' +
            '.dk-b{font-family:"Inter",sans-serif;font-weight:600}.dk-i{font-family:"Playfair Display",serif;font-style:italic;font-weight:500}' +
            ".dk-cap{text-transform:uppercase;letter-spacing:0.34em;font-weight:700}.dk-num{font-variant-numeric:tabular-nums}.dk-w{display:inline-block;white-space:pre}" +
            ".dk-speck{position:absolute;border-radius:50%;background:var(--ink)}" +
            ".dk-dith{position:absolute;inset:0;pointer-events:none;opacity:0.55;mix-blend-mode:overlay;background-size:256px 256px;background-image:url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='256' height='256'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' seed='7' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/></filter><rect width='256' height='256' filter='url(%23n)'/></svg>\")}";
          document.head.appendChild(st);
        }
        root.classList.add("dk-root");
        const bp = root.querySelector(".dk-bp") || root.appendChild(Object.assign(document.createElement("div"), { className: "dk-bp" }));
        const dith = document.createElement("div");
        dith.className = "dk-dith";
        root.appendChild(dith);
        let seed = 0x2f6b ^ (String(id).length * 7919) ^ Math.round(Number(V.value) || 0);
        const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
        const blur = (n) => "blur(" + (n * U).toFixed(1) + "px)";
        // ---- elements
        const mk = (tag, cls, par, txt) => { const e = document.createElement(tag || "div"); if (cls) e.className = cls; if (txt != null) e.textContent = txt; (par || bp).appendChild(e); return e; };
        const NS = "http://www.w3.org/2000/svg";
        // an SVG element; stroke widths are in U and wear the theme's weight here (marked, so lib/mgtheme.mjs leaves them)
        const s = (tag, at, par) => {
          const e = document.createElementNS(NS, tag);
          for (const k in at || {}) { if (at[k] == null) continue; let v = at[k]; if (k === "stroke-width") v = (Number(v) * U * SW).toFixed(2); e.setAttribute(k, v); }
          if (at && at["stroke-width"] != null) e.__mg = 1;
          if (par) par.appendChild(e);
          return e;
        };
        // a full-frame SVG layer in px (0..W, 0..H); glow filter only when the theme glows
        const svg = (par, z) => {
          const e = s("svg", { width: W, height: H, viewBox: "0 0 " + W + " " + H, style: "position:absolute;left:0;top:0;overflow:visible" + (z != null ? ";z-index:" + z : "") }, par || bp);
          const defs = s("defs", {}, e);
          const f = s("filter", { id: id + "-glow" + (svgN++), x: "-50%", y: "-50%", width: "200%", height: "200%" }, defs);
          s("feGaussianBlur", { stdDeviation: (0.8 * U).toFixed(1), result: "b" }, f);
          const m = s("feMerge", {}, f);
          s("feMergeNode", { in: "b" }, m);
          s("feMergeNode", { in: "SourceGraphic" }, m);
          e.glow = GLOW ? "url(#" + f.id + ")" : null;
          return e;
        };
        let svgN = 0;
        const glowText = (c, k) => (GLOW ? "0 0 " + (1.2 * (k || 1) * U).toFixed(1) + "px " + c + ", 0 0 " + (3.2 * (k || 1) * U).toFixed(1) + "px " + mix(c, BG, 0.45) : "none");
        // ---- type: measured with the real font, kept inside `max` (share of the width), wrapped to `lines` or shrunk
        const fits = [], afters = [];
        const TXT = Number(V.mgText) > 0 ? Number(V.mgText) : 0.78, TXT_MAX = 0.66;
        const text = (content, cls, p) => {
          p = p || {};
          const e = p.el || mk("div", "dk-t " + (cls || ""), p.par);
          if (p.words) e.innerHTML = String(content).split(/(\s+)/).filter((w) => w !== "").map((w) => (/^\s+$/.test(w) ? " " : '<span class="dk-w">' + esc(w) + "</span>")).join("");
          else if (p.html) e.innerHTML = content;
          else if (content != null) e.textContent = content;
          if (p.color) e.style.color = p.color;
          const fit = () => {
            // owner 2026-12-03 "die Schrift ist überall zu groß ... nicht an den Rand, rechts ist das Profilbild": every
            // text a size smaller and never wider than the TikTok-safe middle (17-83 % when centred)
            const max = Math.min(TXT_MAX, typeof p.max === "function" ? p.max() : p.max ?? 0.76) * W;
            const size = (typeof p.size === "function" ? p.size() : p.size ?? 4) * U * TXT;
            const lines = p.lines || 1;
            e.style.fontSize = size + "px";
            e.style.whiteSpace = "nowrap"; e.style.width = "auto";
            e.style.textAlign = (p.ax ?? 0.5) === 0 ? "left" : (p.ax ?? 0.5) === 1 ? "right" : "center";
            const lock = p.lock ? e.innerHTML : null;
            if (lock != null) e.innerHTML = p.lock;
            let fs = size;
            const floor = Math.max(size * (p.floor ?? 0.3), 1.9 * U);
            if (e.offsetWidth > max) {
              if (lines > 1 && /\s/.test(e.textContent.trim())) {
                e.style.whiteSpace = "normal"; e.style.width = max + "px"; e.style.textWrap = "balance";
                const lh = () => parseFloat(getComputedStyle(e).lineHeight) || fs * 1.05;
                while (fs > floor && (e.scrollWidth > max + 1 || e.offsetHeight > lines * lh() * 1.2)) { fs = Math.max(floor, fs * 0.95); e.style.fontSize = fs + "px"; }
              } else { fs = Math.max(floor, ((size * max) / e.offsetWidth) * 0.99); e.style.fontSize = fs + "px"; }
            }
            if (lock != null) { e.style.width = e.offsetWidth + 1 + "px"; e.innerHTML = lock; }
            e.dkSize = fs;
            if (p.x != null) {
              const X = typeof p.x === "function" ? p.x() : p.x, Y = typeof p.y === "function" ? p.y() : p.y;
              e.style.left = (X - e.offsetWidth * (p.ax ?? 0.5)).toFixed(1) + "px";
              e.style.top = (Y - e.offsetHeight * (p.ay ?? 0.5)).toFixed(1) + "px";
            }
          };
          e.dkFit = fit;
          fits.push(fit);
          fit();
          return e;
        };
        const box = (e) => ({ x: e.offsetLeft, y: e.offsetTop, w: e.offsetWidth, h: e.offsetHeight, r: e.offsetLeft + e.offsetWidth, b: e.offsetTop + e.offsetHeight, cx: e.offsetLeft + e.offsetWidth / 2, cy: e.offsetTop + e.offsetHeight / 2 });
        const after = (fn) => { afters.push(fn); fn(); };
        // ---- numbers: German grouping, counted on the timeline
        const fmt = (v, dec) => { const q = Math.abs(v).toFixed(dec || 0).split("."); return (v < 0 ? "-" : "") + q[0].replace(/\B(?=(\d{3})+(?!\d))/g, ".") + (q[1] ? "," + q[1] : ""); };
        const decOf = (v) => Math.min(2, (String(v ?? "").split(".")[1] || "").length);
        const tl = gsap.timeline({ paused: true });
        const count = (el, to, at, dur, p) => { p = p || {}; const c = { v: p.from || 0 }, dec = p.dec ?? decOf(to); el.textContent = fmt(c.v, dec); tl.fromTo(c, { v: p.from || 0 }, { v: to, duration: dur, ease: p.ease || "expo.out", immediateRender: false, onUpdate: () => (el.textContent = fmt(c.v, dec)) }, at); return c; };
        // ---- times from the plan, made safe (customer test 2026-11-28: words planned late left seconds of empty stage and
        // the last word fell after the end): the first by 0.25 s, the last by DUR - 0.8 s, order and rhythm kept (only
        // compressed when they do not fit). `col` = index (arrays) or key (objects) of the time; non-numbers stay.
        const early = (list, col) => {
          col = col ?? 1;
          const arr = (Array.isArray(list) ? list : []).map((x) => (Array.isArray(x) ? [...x] : x && typeof x === "object" ? { ...x } : [x, NaN]));
          const ts = arr.map((x) => Number(x[col])).filter((t) => Number.isFinite(t));
          if (!ts.length) return arr;
          const lo = Math.min(...ts), hi = Math.max(...ts), a = Math.max(0, Math.min(lo, 0.25)), b = Math.max(a + 0.2, DUR - 0.8);
          const k = hi - lo > b - a ? (b - a) / (hi - lo) : 1;
          arr.forEach((x) => { const t = Number(x[col]); if (Number.isFinite(t)) x[col] = a + (t - lo) * k; });
          return arr;
        };
        // ---- entrances in the approved register (out of blur in 3-5 frames, draw-ons, pops with overshoot)
        const blurIn = (t, at, p) => { p = p || {}; return tl.fromTo(t, { opacity: p.from ?? 0, scale: p.scale ?? 1.08, filter: blur(p.blur ?? 1), y: p.y ?? 0 }, { opacity: p.to ?? 1, scale: 1, filter: "blur(0px)", y: 0, duration: (p.f ?? 5) * F, ease: p.ease || "power2.out", stagger: p.stagger ? p.stagger * F : 0, immediateRender: p.ir ?? true }, at); };
        const rise = (t, at, p) => { p = p || {}; return tl.fromTo(t, { opacity: 0, yPercent: p.yp ?? 60, rotationX: p.rx ?? 70, filter: blur(0.7), transformPerspective: 60 * U, transformOrigin: "50% 100%" }, { opacity: 1, yPercent: 0, rotationX: 0, filter: "blur(0px)", duration: (p.f ?? 7) * F, ease: "power3.out", stagger: (p.stagger ?? 2.5) * F }, at); };
        const pop = (t, at, p) => { p = p || {}; return tl.fromTo(t, { opacity: 0, scale: p.scale ?? 0.4, filter: blur(0.8) }, { opacity: 1, scale: 1, filter: "blur(0px)", duration: (p.f ?? 8) * F, ease: "back.out(" + (p.back ?? 2.2) + ")", stagger: p.stagger ? p.stagger * F : 0, transformOrigin: p.origin || "50% 50%" }, at); };
        const draw = (t, at, f, p) => { p = p || {}; gsap.set(t, { attr: { pathLength: 1 }, strokeDasharray: "1 1", strokeDashoffset: 1 }); return tl.fromTo(t, { strokeDashoffset: 1 }, { strokeDashoffset: p.to ?? 0, duration: (f || 12) * F, ease: p.ease || "power2.out", stagger: p.stagger ? p.stagger * F : 0, immediateRender: false }, at); };
        const punch = (t, at, k) => tl.fromTo(t, { scale: 1 + (k ?? 0.1) }, { scale: 1, duration: 8 * F, ease: "back.out(2)", immediateRender: false }, at);
        // ---- ambient: drifting specks behind, a few big out-of-focus ones in front (as the approved line scenes)
        const dust = (n, big, par) => Array.from({ length: n }, () => {
          const d = mk("div", "dk-speck", par || bp);
          const sz = (big ? 0.9 + rnd() * 1.4 : 0.18 + rnd() * 0.24) * U;
          d.style.cssText += "left:" + (rnd() * 100).toFixed(2) + "%;top:" + (rnd() * 100).toFixed(2) + "%;width:" + sz + "px;height:" + sz + "px;opacity:" + (big ? 0.05 + rnd() * 0.06 : 0.1 + rnd() * 0.16).toFixed(3) + ";" + (big ? "filter:blur(" + (0.5 * U).toFixed(1) + "px);" : "");
          const vx = (rnd() - 0.5) * 2 * (big ? 3 : 1), vy = -(0.5 + rnd()) * (big ? 3 : 1.4);
          tl.fromTo(d, { x: 0, y: 0 }, { x: vx * U * DUR, y: vy * U * DUR, duration: DUR, ease: "none", immediateRender: true }, 0);
          return d;
        });
        // ---- camera: a slow drift and push (<= 1.03) plus one soft punch on the key beat (<= 1.012); never more than 1.04
        let camKey = null, maxCam = 1;
        const cami = V.cam != null && V.cam !== "" && isFinite(Number(V.cam)) ? Math.abs(Math.round(Number(V.cam))) % 4 : o.cam ?? 0;
        const DIR = [[1, 0.5, 0.35], [-1, 0.4, -0.3], [0.6, -0.6, 0.25], [-0.5, -0.5, -0.35]][cami];
        const si = (x) => 0.5 - Math.cos(Math.PI * c01(x)) / 2;
        const pose = (t) => {
          const p = si(t / DUR), k = camKey == null ? 0 : t < camKey ? 0 : 0.012 * Math.exp(-(t - camKey) * 5) * c01((t - camKey) / 0.06);
          return { s: 1 + 0.026 * p + k, x: DIR[0] * 0.004 * W * p, y: DIR[1] * 0.004 * H * p, r: DIR[2] * p };
        };
        const apply = (t) => { const q = pose(t); bp.style.transform = "translate3d(" + q.x.toFixed(1) + "px," + q.y.toFixed(1) + "px,0) rotate(" + q.r.toFixed(3) + "deg) scale(" + q.s.toFixed(4) + ")"; };
        // HyperFrames mounts a clip that is not on screen yet with display:none: nothing can be measured there. For the
        // measuring pass the hidden ancestors are laid out, then put back.
        const unhide = () => { const undo = []; for (let n = root; n && n.nodeType === 1; n = n.parentElement) if (getComputedStyle(n).display === "none") { undo.push([n, n.style.getPropertyValue("display"), n.style.getPropertyPriority("display")]); n.style.setProperty("display", "block", "important"); } return () => undo.forEach(([n, v, pr]) => (v ? n.style.setProperty("display", v, pr) : n.style.removeProperty("display"))); };
        const layout = () => { const undo = unhide(); const keep = bp.style.transform; bp.style.transform = "none"; try { for (let k = 0; k < 2; k++) fits.forEach((f) => f()); afters.forEach((f) => f()); } finally { bp.style.transform = keep; undo(); } };
        // ---- the end: camera clock, way in (something visible on frame 0) and out, fonts measured again when loaded
        const done = (p) => {
          p = p || {};
          camKey = p.key ?? null;
          for (let t = 0; t <= DUR; t += F) maxCam = Math.max(maxCam, pose(t).s);
          root.setAttribute("data-dk-cam", maxCam.toFixed(4));
          const clock = { t: 0 };
          layout(); apply(0);
          tl.fromTo(clock, { t: 0 }, { t: DUR, duration: DUR, ease: "none", immediateRender: false, onUpdate: () => apply(clock.t) }, 0);
          tl.fromTo(bp, { opacity: 0.55, filter: blur(0.7) }, { opacity: 1, filter: "blur(0px)", duration: 4 * F, ease: "power2.out" }, 0);
          tl.to(bp, { opacity: 0, filter: blur(0.9), duration: 0.16, ease: "power3.in" }, DUR - 0.16);
          tl.set({}, {}, DUR);
          const again = () => { layout(); apply(tl.time()); root.setAttribute("data-dk-ready", "1"); };
          const faces = ['800 20px "Montserrat"', '600 20px "Inter"', '700 20px "Inter"', 'italic 500 20px "Playfair Display"'];
          if (document.fonts && document.fonts.load) Promise.all(faces.map((f) => document.fonts.load(f).catch(() => 0))).then(() => document.fonts.ready).then(again, again);
          else again();
          window.__timelines[id] = tl;
          return tl;
        };
        return { early, V, root, bp, W, H, LAND, U, F, DUR, BG, BG2, INK, DIM, ACC, ACC2, ACCT, ACC2T, LAB, INK60, INK40, INK25, INK10, LIGHT, GLOW, SW, SERIF, MONO, COND, DW, esc, c01, mix, cr, legible, rnd, blur, mk, s, svg, glowText, text, box, after, fmt, decOf, tl, count, blurIn, rise, pop, draw, punch, dust, done };
      }
