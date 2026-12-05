      // ---- nkit: the shared grammar of the "n" line scenes (stage, footage palette, type voices, entrances, counters,
      // camera). ONE source: mograph/kit/nkit.js. worker/tools/build-nscenes.mjs inlines it into every scene of
      // mograph/kit/scenes/ and writes mograph/compositions/<scene>.html; scenes-new.test.mjs fails when a copy drifts.
      function NK(id, o) {
        o = o || {};
        const V = (window.__hyperframes && window.__hyperframes.getVariables && window.__hyperframes.getVariables()) || {};
        const root = document.querySelector('[data-nk="' + id + '"]');
        const host = root.parentElement && root.parentElement.closest("[data-duration]");
        const W = window.innerWidth, H = window.innerHeight, LAND = W > H, U = Math.min(W, H) / 100, F = 1 / 30;
        const DUR = Math.max(o.min || 1.4, Number(V.dur ?? (host && host.getAttribute("data-duration")) ?? o.dur ?? 2.4));
        const esc = (s) => String(s ?? "").replace(/[<&>]/g, (c) => ({ "<": "&lt;", "&": "&amp;", ">": "&gt;" })[c]);
        const c01 = (v) => Math.max(0, Math.min(1, v));
        // ---- palette from the footage (lib/palette.mjs): all optional, black + gold is the fallback
        const hx = (c) => (/^#[0-9a-f]{6}$/i.test(c || "") ? c : null);
        const mix = (a, b, p) => { const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16); return "#" + [16, 8, 0].map((s) => Math.round(((A >> s) & 255) * p + ((B >> s) & 255) * (1 - p)).toString(16).padStart(2, "0")).join(""); };
        const lum = (c) => { const n = parseInt(c.slice(1), 16), f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)); return 0.2126 * f((n >> 16) & 255) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255); };
        const cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
        const BG = hx(V.bg) || "#000000", BG2 = hx(V.bg2) || "#0d0d0d";
        const INK = hx(V.ink) && cr(hx(V.ink), BG2) >= 7 ? hx(V.ink) : "#f6f6f6";
        // any colour that carries text reads at least 4.5:1 on the lit centre of the stage (lifted towards the ink)
        const legible = (c, min) => { let k = 0, r = c; while (cr(r, BG2) < (min || 4.5) && k < 20) r = mix(INK, c, ++k / 20); return r; };
        const DIM = legible(hx(V.dim) || mix(INK, BG, 0.56)), ACC = legible(hx(V.accent) || "#D9B26A"), ACC2 = legible(hx(V.accent2) || "#C0525F");
        const INK60 = mix(INK, BG, 0.6), INK40 = mix(INK, BG, 0.4), INK25 = mix(INK, BG, 0.25), INK10 = mix(INK, BG, 0.1);
        Object.entries({ bg: BG, bg2: BG2, ink: INK, dim: DIM, acc: ACC, acc2: ACC2, ink60: INK60, ink40: INK40, ink25: INK25, fill: mix(BG2, BG, 0.55) }).forEach(([n, v]) => root.style.setProperty("--" + n, v));
        root.style.setProperty("--ly", ((Array.isArray(o.ly) ? o.ly[LAND ? 0 : 1] : o.ly) ?? (LAND ? 58 : 48)) + "%"); // the lit centre of the stage sits behind the graphic
        let seed = (0x9e3779b9 ^ [...(id + "|" + (V.seed ?? ""))].reduce((h, ch) => (Math.imul(h, 31) + ch.charCodeAt(0)) | 0, 7)) >>> 0;
        const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
        const fmt = (v, d) => { const s = Math.abs(v).toFixed(d || 0).split("."); return (v < 0 ? "-" : "") + s[0].replace(/\B(?=(\d{3})+(?!\d))/g, ".") + (s[1] ? "," + s[1] : ""); };
        const str = (n, d) => String(V[n] ?? d ?? "").trim();
        const num = (n, d) => (V[n] != null && V[n] !== "" && isFinite(Number(V[n])) ? Number(V[n]) : d);
        // step times: the spoken times when they are given and rising, else `a + i * gap`; all inside the scene
        const times = (list, a, gap, col) => { let last = -1; return list.map((it, i) => { const raw = Array.isArray(it) ? it[col ?? 1] : null; let t = raw == null || raw === "" ? NaN : Number(raw); if (!isFinite(t) || t < 0.3 || t <= last + 0.1) t = Math.max(a + i * gap, last + Math.min(gap, 0.2)); t = Math.min(t, DUR - 0.55 - (list.length - 1 - i) * 0.12); last = t; return Math.max(0.1, t); }); };
        // ---- stage: dust (back) / world (content, inside the camera) / out-of-focus specks (front) / dither
        const NS = "http://www.w3.org/2000/svg";
        const mk = (tag, cls, par, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; (par || world).appendChild(e); return e; };
        const bp = mk("div", "nk-bp", root), dustL = mk("div", "nk-layer", bp), world = mk("div", "nk-world", bp), frontL = mk("div", "nk-layer", bp);
        mk("div", "nk-dith", root);
        const newSvg = (par) => { const e = document.createElementNS(NS, "svg"); e.setAttribute("width", W); e.setAttribute("height", H); e.setAttribute("viewBox", "0 0 " + W + " " + H); e.setAttribute("class", "nk-svg"); (par || world).appendChild(e); return e; };
        const svg = newSvg();
        const s = (tag, at, par) => { const e = document.createElementNS(NS, tag); for (const n in at) if (at[n] != null) e.setAttribute(n, at[n]); (par || svg).appendChild(e); return e; };
        const defs = s("defs", {});
        const gf = s("filter", { id: id + "-glow", x: "-60%", y: "-60%", width: "220%", height: "220%" }, defs);
        s("feGaussianBlur", { stdDeviation: (0.7 * U).toFixed(1), result: "b" }, gf);
        const gm = s("feMerge", {}, gf); s("feMergeNode", { in: "b" }, gm); s("feMergeNode", { in: "SourceGraphic" }, gm);
        const glow = "url(#" + id + "-glow)";
        // a hairline: stroke only, round caps; w in % S (standard 0.3, accent 0.5)
        const line = (d, p, par) => s("path", { d, fill: "none", stroke: (p && p.c) || INK, "stroke-width": (((p && p.w) ?? 0.3) * U).toFixed(2), "stroke-linecap": "round", "stroke-linejoin": "round", ...((p && p.at) || {}) }, par);
        const grp = (x, y, par) => s("g", {}, s("g", { transform: "translate(" + x.toFixed(1) + " " + y.toFixed(1) + ")" }, par));
        const tl = gsap.timeline({ paused: true });
        const blur = (n) => "blur(" + (n * U).toFixed(1) + "px)";
        // ---- type: every text is measured with the real font and kept inside `max` (wrap first, then shrink)
        const fits = [], texts = [], keeps = [];
        const text = (content, cls, x, y, p) => {
          p = p || {};
          const e = mk("div", "nk-t " + cls.split(" ").map((c) => "nk-" + c).join(" "), p.par);
          if (p.html) e.innerHTML = content;
          else if (p.kw) e.innerHTML = String(content).split(/(\s+)/).map((w) => (!w ? "" : /^\s+$/.test(w) ? " " : '<span class="nk-kw">' + esc(w) + "</span>")).join("");
          else e.textContent = content;
          if (p.color) e.style.color = p.color;
          const orig = e.innerHTML, ax = p.a ?? 0.5, ay = p.v ?? 0.5, lines = p.lines || 1;
          const fit = () => {
            const cur = e.innerHTML;
            if (p.lock) e.innerHTML = orig; // a counter is measured at its final value and keeps that width
            // owner 2026-12-03: every text a size smaller, never wider than the TikTok-safe middle (see dkit.js)
            const max = Math.min(0.66 * W, typeof p.max === "function" ? p.max() : p.max ?? 0.7 * W);
            e.style.fontSize = p.size ? p.size * U + "px" : "";
            const css = parseFloat(getComputedStyle(e).fontSize), base = Math.max(css * 0.78, Math.min(css, 2.05 * U)), floor = Math.max(base * (p.floor ?? 0.45), 2.05 * U);
            let fs = base;
            e.style.fontSize = base + "px";
            e.style.whiteSpace = "nowrap"; e.style.width = "auto"; e.style.textAlign = ax === 0 ? "left" : ax === 1 ? "right" : "center";
            if (e.offsetWidth > max) {
              if (lines > 1 && /\s/.test(e.textContent.trim())) {
                e.style.whiteSpace = "normal"; e.style.width = max + "px"; e.style.textWrap = "balance";
                const lh = () => parseFloat(getComputedStyle(e).lineHeight) || fs * 1.1;
                while (fs > floor && (e.scrollWidth > max + 1 || e.offsetHeight > lines * lh() * 1.15)) { fs = Math.max(floor, fs * 0.95); e.style.fontSize = fs + "px"; }
              } else { fs = Math.max(floor, ((base * max) / e.offsetWidth) * 0.99); e.style.fontSize = fs + "px"; }
            }
            if (p.lock) { e.style.width = e.offsetWidth + 1 + "px"; e.innerHTML = cur; }
            const X = typeof x === "function" ? x() : x, Y = typeof y === "function" ? y() : y;
            e.style.left = (X - e.offsetWidth * ax).toFixed(1) + "px"; e.style.top = (Y - e.offsetHeight * ay).toFixed(1) + "px";
          };
          fits.push(fit); fit();
          if (!p.free) texts.push(e);
          return e;
        };
        const refit = (fn) => { fits.push(fn); fn(); };
        // ---- entrances (SPEC 2026-11-17 A1 soft, A2 slam, A3 pop, A4 draw-on, A5 counters, kinetic words)
        const stg = (p) => (p && p.stagger ? p.stagger * F : 0);
        const org = (p) => (p && p.svg ? { svgOrigin: p.svg === true ? "0 0" : p.svg } : { transformOrigin: (p && p.origin) || "50% 50%" });
        const blurIn = (t, at, p) => { p = p || {}; return tl.fromTo(t, { opacity: 0, scale: p.scale ?? 1.1, filter: blur(p.blur ?? 1.1), ...org(p), ...(p.from || {}) }, { opacity: p.to ?? 1, scale: 1, filter: "blur(0px)", duration: (p.f ?? 5) * F, ease: p.ease || "power2.out", stagger: stg(p), ...org(p), ...(p.end || {}) }, at); };
        const pop = (t, at, p) => { p = p || {}; const f = p.f ?? 8; tl.fromTo(t, { scale: 0, opacity: 0, ...org(p) }, { scale: 1, opacity: p.to ?? 1, duration: f * F, ease: "back.out(" + (p.back ?? 2) + ")", stagger: stg(p), ...org(p) }, at); return tl.fromTo(t, { filter: blur(p.blur ?? 0.9) }, { filter: "blur(0px)", duration: f * 0.6 * F, ease: "power2.out", stagger: stg(p) }, at); };
        const slam = (t, at, p) => { p = p || {}; const r = p.rot ?? -5; gsap.set(t, { opacity: 0 }); tl.fromTo(t, { scale: p.scale ?? 1.6, opacity: 0.5, rotation: r - 3, filter: blur(1.2), ...org(p) }, { scale: 1, opacity: 1, rotation: r, filter: "blur(0px)", duration: 4 * F, ease: "power3.in", immediateRender: false, ...org(p) }, at); return tl.to(t, { rotation: r - 1, duration: Math.max(0.1, DUR - at - 4 * F), ease: "none", ...org(p) }, at + 4 * F); };
        const draw = (t, at, f, ease, p) => { const a = gsap.utils.toArray(t); a.forEach((e) => { e.setAttribute("pathLength", "1"); e.setAttribute("stroke-dasharray", "1 1"); }); return tl.fromTo(a, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: (f ?? 8) * F, ease: ease || "power2.out", stagger: stg(p) }, at); };
        // a dashed or dotted line cannot draw by its dash offset: a solid twin in a mask draws instead
        let mN = 0;
        const dashed = (d, p, at, f, ease, par) => { const mid = id + "-m" + ++mN, m = s("mask", { id: mid, maskUnits: "userSpaceOnUse", x: -W, y: -H, width: 3 * W, height: 3 * H }, defs); const mp = s("path", { d, fill: "none", stroke: "#fff", "stroke-width": (((p && p.w) ?? 0.3) * U * 3).toFixed(1), "stroke-linecap": "round" }, m); const g = s("g", { mask: "url(#" + mid + ")" }, par); const e = line(d, p, g); draw(mp, at, f, ease); return e; };
        const count = (e, to, at, dur, p) => { p = p || {}; const c = { v: p.from ?? 0 }, put = () => { (e.querySelector(".nk-v") || e).textContent = (p.pre || "") + fmt(c.v, p.dec) + (p.post || ""); }; put(); tl.fromTo(c, { v: p.from ?? 0 }, { v: to, duration: dur, ease: p.ease || "expo.out", immediateRender: false, onUpdate: put }, at); return c; };
        const kwIn = (e, at, p) => { const w = [...e.querySelectorAll(".nk-kw")]; if (!w.length) return blurIn(e, at); gsap.set(w, { transformPerspective: 60 * U, transformOrigin: "50% 100%" }); return tl.fromTo(w, { opacity: 0, yPercent: 60, rotationX: 70, filter: blur(0.75) }, { opacity: 1, yPercent: 0, rotationX: 0, filter: "blur(0px)", duration: 7 * F, ease: "power3.out", stagger: ((p && p.stagger) ?? 2.5) * F }, at); };
        // the kicker stack every scene opens with: tracked caps label over the serif italic feeling word. Its zone
        // differs from scene to scene (top centre, top left on the graphic's edge, under the graphic), so two scenes
        // in one video never set their type in the same place.
        const kicker = (label, word, p) => {
          p = p || {};
          const hasW = !!word, zone = p.zone || "top", a = p.a ?? (zone === "tl" ? 0 : 0.5), x = p.x ?? (zone === "tl" ? 0.13 * W : W / 2), max = p.max ?? (a === 0 ? Math.min(0.72 * W, 0.87 * W - x) : 0.72 * W);
          const yl = (p.y ?? (zone === "bottom" ? (LAND ? (hasW ? 0.785 : 0.85) : hasW ? 0.725 : 0.76) : LAND ? (hasW ? 0.085 : 0.13) : hasW ? 0.155 : 0.19)) * H, yw = yl + (LAND ? 8.4 : 9) * U;
          const lab = label ? text(label, "lab", x, yl, { kw: true, max, a }) : null, ln = p.lines || 1, wrd = hasW ? text(word, "word", x, yw - (ln > 1 ? 4.8 * U : 0), { kw: true, max, a, lines: ln, v: ln > 1 ? 0 : 0.5 }) : null;
          if (lab) kwIn(lab, 1 * F);
          if (wrd) kwIn(wrd, 5 * F);
          return { lab, wrd };
        };
        // graphic-layer punch on the key action (+2 to 3.8 %, 1 f attack, expo.out decay)
        const punch = (at, amt) => tl.fromTo(world, { scale: 1 + (amt ?? 0.03) }, { scale: 1, duration: 0.37, ease: "expo.out", immediateRender: false }, at);
        const focus = (x, y) => { world.style.transformOrigin = x.toFixed(0) + "px " + y.toFixed(0) + "px"; };
        // ---- line icons on a 24 grid around (0,0); an unknown name gives null (the scene shows the initial instead)
        const ICONS = {
          euro: "M6.1 -6.1 A8 8 0 1 0 6.1 6.1 M-9.5 -2.4 H2.6 M-9.5 2.4 H1.2",
          phone: "M-5.5 -11 h11 a2.5 2.5 0 0 1 2.5 2.5 v17 a2.5 2.5 0 0 1 -2.5 2.5 h-11 a2.5 2.5 0 0 1 -2.5 -2.5 v-17 a2.5 2.5 0 0 1 2.5 -2.5 Z M-2 7.6 h4",
          user: "M4.2 -5 A4.2 4.2 0 1 1 -4.2 -5 A4.2 4.2 0 1 1 4.2 -5 M-8.6 10 a8.6 8 0 0 1 17.2 0",
          chat: "M-9 -8.5 h18 a2.5 2.5 0 0 1 2.5 2.5 v9 a2.5 2.5 0 0 1 -2.5 2.5 h-10 l-5 4.6 v-4.6 h-3 a2.5 2.5 0 0 1 -2.5 -2.5 v-9 a2.5 2.5 0 0 1 2.5 -2.5 Z",
          check: "M-8 0.6 L-2.6 6 L8.4 -6",
          cross: "M-7 -7 L7 7 M7 -7 L-7 7",
          video: "M-11 -7 h12.5 a2.5 2.5 0 0 1 2.5 2.5 v9 a2.5 2.5 0 0 1 -2.5 2.5 h-12.5 a2.5 2.5 0 0 1 -2.5 -2.5 v-9 a2.5 2.5 0 0 1 2.5 -2.5 Z M4 -1.6 l7 -4 v11.2 l-7 -4",
          clock: "M10 0 A10 10 0 1 1 -10 0 A10 10 0 1 1 10 0 M0 -5.6 V0 L4.2 2.6",
          doc: "M-7.5 -11 h9 l6 6 v16 h-15 Z M1.5 -11 v6 h6 M-3.6 1 h7.4 M-3.6 5.4 h7.4",
          bolt: "M2 -11 L-7 1.8 H-0.4 L-2 11 L7 -1.8 H0.4 Z",
          star: "M0 -10.5 L3.1 -3.6 L10.6 -2.8 L5 2.3 L6.5 9.7 L0 6 L-6.5 9.7 L-5 2.3 L-10.6 -2.8 L-3.1 -3.6 Z",
          chart: "M-10 -10 V10 H10 M-6 5 L-1.4 -0.6 L2.6 2.8 L8.6 -6.4",
          laptop: "M-8 -7.5 h16 v11 h-16 Z M-11.5 7 h23",
          pin: "M0 11 C-5.5 4 -8 0.4 -8 -3.2 A8 8 0 0 1 8 -3.2 C8 0.4 5.5 4 0 11 Z M2.8 -3.2 A2.8 2.8 0 1 1 -2.8 -3.2 A2.8 2.8 0 1 1 2.8 -3.2",
          bag: "M-8.5 -4 h17 l-1.6 14.5 h-13.8 Z M-4 -4 v-2.5 a4 4 0 0 1 8 0 v2.5",
          home: "M-10 0 L0 -9.5 L10 0 M-7 -2.4 V10 H7 V-2.4",
        };
        const icon = (name, x, y, size, p, par) => { const d = ICONS[name]; if (!d) return null; const k = size / 24, g = s("g", {}, s("g", { transform: "translate(" + x.toFixed(1) + " " + y.toFixed(1) + ") scale(" + k.toFixed(3) + ")" }, par)); g._p = s("path", { d, fill: "none", stroke: (p && p.c) || INK, "stroke-width": ((((p && p.w) ?? 0.36) * U) / k).toFixed(2), "stroke-linecap": "round", "stroke-linejoin": "round" }, g); return g; };
        // a badge like the approved orbit's: stage-filled disc with a hairline rim, an icon or the initial inside
        const badge = (x, y, r, what, p, par) => { p = p || {}; const g = grp(x, y, par); s("circle", { r: r.toFixed(1), fill: p.fill || mix(BG2, BG, 0.6), stroke: p.c || INK, "stroke-width": ((p.w ?? 0.3) * U).toFixed(2) }, g); if (!icon(what, 0, 0, r * 1.05, { c: p.ic || p.c || INK, w: p.iw }, g)) { const t = s("text", { x: 0, y: 0, "text-anchor": "middle", "dominant-baseline": "central", fill: p.ic || p.c || INK, "font-family": '"NK Mont", "Montserrat", sans-serif', "font-weight": 900, "font-size": (r * 0.95).toFixed(1) }, g); t.textContent = String(what || "").trim().charAt(0).toUpperCase(); } return g; };
        // ---- ambient: fine dust behind, a few large out-of-focus specks in front, drifting all the time
        const specks = (hostL, cnt, big) => Array.from({ length: cnt }, () => { const d = mk("div", "nk-speck", hostL), sz = (big ? 0.9 + rnd() * 1.4 : 0.18 + rnd() * 0.24) * U; d.style.cssText += "left:" + (rnd() * 100).toFixed(2) + "%;top:" + (rnd() * 100).toFixed(2) + "%;width:" + sz + "px;height:" + sz + "px;opacity:" + (big ? 0.05 + rnd() * 0.06 : 0.1 + rnd() * 0.18).toFixed(3) + ";" + (big ? "filter:blur(" + (0.5 * U).toFixed(1) + "px);" : ""); return { d, vx: (rnd() - 0.5) * 2, vy: -(0.5 + rnd()) * (big ? 3 : 1.4) }; });
        specks(dustL, 54, false).forEach((q) => tl.fromTo(q.d, { x: 0, y: 0 }, { x: q.vx * U * DUR, y: q.vy * U * DUR, duration: DUR, ease: "none" }, 0));
        specks(frontL, 5, true).forEach((q) => tl.fromTo(q.d, { x: 0, y: 0 }, { x: q.vx * 3 * U * DUR, y: q.vy * 2 * U * DUR, duration: DUR, ease: "none" }, 0));
        // ---- camera: a keyframed 3D path on the whole blueprint (angled start -> expo.out to frontal -> zoom on the key
        // element -> back out -> sine drift to a second angle), `cam` 0-3 picks the path. Its amplitude is cut until every
        // text box stays inside 10-90 % of the width at every moment of the scene.
        const done = (c) => {
          c = c || {};
          const key = Math.max(0.5, Math.min(DUR - 0.6, c.key ?? DUR * 0.55)), fx = (c.fx ?? W / 2) - W / 2, fy = (c.fy ?? H / 2) - H / 2, PULL = c.pull ?? 0.35;
          const P = 1.1 * Math.max(W, H);
          root.style.perspective = P.toFixed(0) + "px"; root.style.perspectiveOrigin = "50% 50%"; bp.style.transformOrigin = "50% 50%";
          const kI = V.cam != null && V.cam !== "" && isFinite(Number(V.cam)) ? Math.abs(Math.round(Number(V.cam))) % 4 : c.def ?? 0, m = V.mir ? -1 : 1;
          const [A, B] = [
            [{ ry: -13, rx: 7, rz: 0, s: 1.1, x: 0.022, y: 0.008 }, { ry: 6, rx: -3, rz: 0, s: 1.035, x: -0.008, y: 0 }],
            [{ ry: 12, rx: -6, rz: 1.2, s: 1.09, x: -0.02, y: -0.01 }, { ry: -6, rx: 3, rz: 0, s: 1.04, x: 0.007, y: 0.004 }],
            [{ ry: -8, rx: 9, rz: -1.6, s: 1.12, x: 0.01, y: 0.024 }, { ry: 7, rx: -2, rz: 0.6, s: 1.035, x: -0.007, y: -0.004 }],
            [{ ry: -14, rx: 5, rz: 2, s: 1.09, x: 0.026, y: -0.008 }, { ry: 8, rx: 3, rz: -0.8, s: 1.04, x: -0.01, y: 0.005 }],
          ][kI];
          const xo = gsap.parseEase("expo.out"), p3 = gsap.parseEase("power3.inOut"), si = gsap.parseEase("sine.inOut");
          const TI = Math.max(0.35, Math.min(0.6, key - 0.45)), z0 = Math.max(TI, key - 0.3), z1 = z0 + 0.45, h1 = z1 + 0.22;
          let amp = 1, zamp = 1;
          const ZM = c.zoom ?? 1.16;
          const pose = (t) => {
            const pi = xo(c01(t / TI)), pd = si(c01((t - h1) / Math.max(0.3, DUR - h1))), q = {};
            for (const n in A) { const idn = n === "s" ? 1 : 0; q[n] = idn + amp * (A[n] + (idn - A[n]) * pi + (B[n] - idn) * pd - idn); }
            q.s *= 1 + 0.008 * t;
            const a = t > z0 ? (t < z1 ? p3((t - z0) / 0.45) : t < h1 ? 1 : 1 - xo(c01((t - h1) / 0.6))) : 0;
            q.sz = 1 + (ZM - 1) * zamp * a; q.tx = fx * (1 - q.sz - a * PULL * zamp); q.ty = fy * (1 - q.sz - a * PULL * zamp);
            return q;
          };
          // where a stage point lands on screen under a pose (the same matrix order as the CSS below)
          const project = (q, px, py) => {
            let x = (q.sz * (px - W / 2) + q.tx) * q.s, y = (q.sz * (py - H / 2) + q.ty) * q.s, z = 0;
            const rz = (m * q.rz * Math.PI) / 180, ry = (m * q.ry * Math.PI) / 180, rx = (q.rx * Math.PI) / 180;
            [x, y] = [x * Math.cos(rz) - y * Math.sin(rz), x * Math.sin(rz) + y * Math.cos(rz)];
            [x, z] = [x * Math.cos(ry) + z * Math.sin(ry), -x * Math.sin(ry) + z * Math.cos(ry)];
            [y, z] = [y * Math.cos(rx) - z * Math.sin(rx), y * Math.sin(rx) + z * Math.cos(rx)];
            x += m * q.x * W; y += q.y * H;
            const k = P / (P - z);
            return [W / 2 + x * k, H / 2 + y * k];
          };
          const box = () => {
            const b = [Infinity, Infinity, -Infinity, -Infinity], add = (x0, y0, x1, y1) => { b[0] = Math.min(b[0], x0); b[1] = Math.min(b[1], y0); b[2] = Math.max(b[2], x1); b[3] = Math.max(b[3], y1); };
            texts.forEach((e) => { let x = 0, y = 0; for (let n = e; n && n !== world; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; } add(x, y, x + e.offsetWidth, y + e.offsetHeight); });
            keeps.forEach((r) => add(r[0], r[1], r[2], r[3]));
            return b;
          };
          const pad = c.pad ?? 0.015, LX0 = (0.1 + pad) * W, LX1 = (0.9 - pad) * W, LY0 = 0.035 * H, LY1 = 0.965 * H; // room kept free for the punch on the graphic layer (and a landing bump of a wide number: pad)
          const inside = (b) => { for (let t = 0; t <= DUR - 0.2; t += 1 / 15) { const q = pose(t); for (const [px, py] of [[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]], [b[0], (b[1] + b[3]) / 2], [b[2], (b[1] + b[3]) / 2]]) { const [sx, sy] = project(q, px, py); if (sx < LX0 || sx > LX1 || sy < LY0 || sy > LY1) return false; } } return true; };
          const tame = () => { amp = 1; zamp = 1; const b = box(); if (!isFinite(b[0])) return; while (zamp > 0 && !inside(b)) zamp = Math.max(0, zamp - 0.125); while (amp > 0.05 && !inside(b)) amp = Math.max(0.05, amp - 0.08); };
          const apply = (t) => { const q = pose(t); bp.style.transform = "translate3d(" + (m * q.x * W).toFixed(1) + "px," + (q.y * H).toFixed(1) + "px,0) rotateX(" + q.rx.toFixed(3) + "deg) rotateY(" + (m * q.ry).toFixed(3) + "deg) rotateZ(" + (m * q.rz).toFixed(3) + "deg) scale(" + q.s.toFixed(4) + ") translate(" + q.tx.toFixed(1) + "px," + q.ty.toFixed(1) + "px) scale(" + q.sz.toFixed(4) + ")"; };
          // HyperFrames mounts a clip that is not on screen yet with display:none: nothing can be measured there
          // (every width is 0). For the measuring pass the hidden ancestors are laid out, then put back.
          const unhide = () => { const undo = []; for (let n = root; n && n.nodeType === 1; n = n.parentElement) if (getComputedStyle(n).display === "none") { undo.push([n, n.style.getPropertyValue("display"), n.style.getPropertyPriority("display")]); n.style.setProperty("display", "block", "important"); } return () => undo.forEach(([n, v, pr]) => (v ? n.style.setProperty("display", v, pr) : n.style.removeProperty("display"))); };
          const layout = () => { const undo = unhide(); try { for (let pass = 0; pass < 2; pass++) fits.forEach((f) => f()); tame(); } finally { undo(); } };
          const cs = { t: 0 };
          layout(); apply(0);
          tl.fromTo(cs, { t: 0 }, { t: DUR, duration: DUR, ease: "none", immediateRender: false, onUpdate: () => apply(cs.t) }, 0);
          // in out of blur (content inside 0.14 s), out by a punch-through like the approved scenes
          tl.fromTo(bp, { opacity: 0, filter: blur(1.2) }, { opacity: 1, filter: "blur(0px)", duration: 4 * F, ease: "power2.out" }, 0);
          tl.fromTo(world, { scale: 1 }, { scale: 1.14, duration: 0.18, ease: "power3.in", immediateRender: false }, DUR - 0.18);
          tl.to(bp, { opacity: 0, filter: blur(1), duration: 0.18, ease: "power3.in" }, DUR - 0.18);
          tl.set({}, {}, DUR);
          // fonts arrive after the first layout: measure again, then cut the camera for the real boxes
          const again = () => { layout(); apply(tl.time()); root.setAttribute("data-nk-ready", "1"); };
          if (document.fonts && document.fonts.load) Promise.all(['900 20px "NK Mont"', '800 20px "NK Mont"', '600 20px "NK Inter"', 'italic 500 20px "NK Serif"'].map((f) => document.fonts.load(f).catch(() => 0))).then(() => document.fonts.ready).then(again, again);
          window.__timelines[id] = tl;
          return tl;
        };
        return { V, root, world, svg, defs, tl, W, H, LAND, U, F, DUR, BG, BG2, INK, DIM, ACC, ACC2, INK60, INK40, INK25, INK10, glow, esc, c01, mix, legible, rnd, fmt, str, num, times, mk, s, newSvg, line, grp, text, texts, refit, keeps, blur, blurIn, pop, slam, draw, dashed, count, kwIn, kicker, punch, focus, icon, badge, ICONS, done };
      }
