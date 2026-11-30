      // ---- TPL: camera sequences rebuilt from the owner's four reference videos (2026-11-29, after "nicht gut und viel
      // zu verbuggt" for the generated paths). Six hand-composed 9:16 templates on ONE canvas each, timed to the spoken
      // words, with the references' recipes (STYLE-SPEC: C01 cursor word reveal, C03-free emphasis by colour, C06
      // polaroid timeline, C09 slider + dot histogram, C24 checklist, C25 calendar dots, C33/C34 mail chip + limit bar,
      // C41 dot matrix, C49 photo stack, C30 card + cursor; T1 whip, T3 blur slab, T6 pull-out composite, T9 photo hole).
      // The main element is 78-88 % of the width, the camera never shows slivers of other cards (they sit >= 1.25 frames
      // apart and fade when out of shot), text never leaves 6-94 %, the kit's slow drift runs on every hold.
      //   frage      slider card -> pan to card 2 -> pull-out composite with headline -> push into card 1, histogram grows
      //   liste      checklist with photos -> whip to calendar, dots meet in one day -> pull-out composite with headline
      //   zaehler    dot-matrix card fills -> dots ring out, big counter -> whip to mail chip + limit bar
      //   polaroid   polaroid timeline with red arrows, camera pans card to card -> pull-out to the whole row
      //   stapel     gradient, a photo hole expands into a tilted photo stack, photos flip, caption -> top photo fills
      //   kommentar  headline typed, comment card, the word typed into the field, cursor clicks send
      function TPL(id) {
        const HFv = window.__hyperframes;
        const V0 = (HFv && HFv.getVariables && HFv.getVariables()) || {};
        const P = V0.tpl || {};
        const DARK = P.world === "dark", CINE = P.name === "stapel";
        const PAL = CINE ? (DARK ? { bg: "#0F0807", bg2: "#1C0B08", ink: "#FFFFFF", dim: "#B8A39C", accent: "#F84824", accent2: "#ECC86C" } : { bg: "#ECDACA", bg2: "#F1EBE1", ink: "#000000", dim: "#5A524C", accent: "#C93D17", accent2: "#0E0F14" })
          : DARK ? { bg: "#0B0B0B", bg2: "#131217", ink: "#FFFFFF", dim: "#9A9BA3", accent: "#F84824", accent2: "#ECC86C" } : { bg: "#F4F4F7", bg2: "#FBFBFB", ink: "#000000", dim: "#62646C", accent: "#F84824", accent2: "#0E0F14" };
        let K;
        if (HFv && HFv.getVariables) { const g0 = HFv.getVariables; HFv.getVariables = () => Object.assign({}, V0, PAL, { mgGlow: 0, mgDisplay: "Inter", mgBody: "Inter" }); try { K = DK(id, { min: 3 }); } finally { HFv.getVariables = g0; } }
        else K = DK(id, { min: 3 });
        const { W, H, U, F, DUR, tl, mix, esc } = K;
        const px = (v) => v.toFixed(1) + "px";
        const RED = "#F84824", INK = PAL.ink, CARD = DARK ? "#17161C" : "#FFFFFF", CHIP = DARK ? "#FFFFFF" : "#0E0F14";
        const SUB = DARK ? "#9A9BA3" : "#62646C";
        const REDT = K.cr(RED, DARK ? "#17161C" : "#FFFFFF") >= 4.5 ? RED : DARK ? "#FF6A4A" : "#D2381A";
        let sd = (Number(P.seed) || 11) >>> 0;
        const rr = () => ((sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0) / 4294967296);
        // canvas (STYLE-SPEC 1.1) or the V4 gradients
        K.root.style.background = CINE ? (DARK ? "radial-gradient(ellipse 60% 45% at 0% 100%,#C93D17 0%,#A03114 22%,rgba(160,49,20,0) 70%),radial-gradient(ellipse 55% 40% at 100% 0%,#7B1711 0%,rgba(123,23,17,0) 100%),linear-gradient(135deg,#280D08 0%,#0F0807 45%,#0F0807 100%)" : "radial-gradient(ellipse 60% 45% at 72% 10%,#F3C9AD 0%,rgba(243,201,173,0) 100%),radial-gradient(ellipse 55% 40% at 8% 92%,#D1D9E3 0%,rgba(209,217,227,0) 100%),linear-gradient(160deg,#DADBDE 0%,#ECDACA 42%,#E5DBD5 70%,#F1EBE1 100%)")
          : DARK ? "linear-gradient(180deg,#131217 0%,#0B0B0B 100%)" : "radial-gradient(ellipse 70% 40% at 50% 45%,rgba(255,255,255,.9) 0%,rgba(255,255,255,0) 70%),linear-gradient(180deg,#FBFBFB 0%,#F4F4F7 60%,#E3E4EB 100%)";
        const bp = K.bp;
        const world = K.mk("div", "", bp);
        world.style.cssText = "position:absolute;left:0;top:0;width:" + W + "px;height:" + H + "px;transform-origin:0 0";
        const el = (css, par) => { const e = K.mk("div", "", par || world); e.style.cssText = "position:absolute;" + (css || ""); return e; };
        const SHADOW = "box-shadow:inset 0 0 0 1px rgba(0,0,0,.04),0 " + px(0.1 * U) + " " + px(0.2 * U) + " rgba(15,17,30,.06),0 " + px(0.55 * U) + " " + px(1.3 * U) + " rgba(15,17,30,.08),0 " + px(2.2 * U) + " " + px(4.4 * U) + " rgba(15,17,30," + (DARK ? 0.5 : 0.1) + ")";
        const card = (x, y, w, h, r) => { const c = el("left:" + px(x) + ";top:" + px(y) + ";width:" + px(w) + ";height:" + px(h) + ";background:" + CARD + ";border-radius:" + px((r ?? 3) * U) + ";" + SHADOW); c.setAttribute("data-plate", CARD); return c; };
        // text in the world (sizes in U, max = share of W), left or centred
        const T = (s, p) => { const e = K.text(s, p.cls || "dk-b", Object.assign({ ax: 0, ay: 0, lines: p.lines || 1 }, p, { floor: Math.min(p.floor ?? 0.5, 0.5) }, { par: p.par || world, max: p.mw ?? 0.8 })); e.style.color = p.color || INK; e.style.letterSpacing = p.ls || "-0.02em"; if (p.weight) e.style.fontWeight = p.weight; return e; };
        const micro = (s, p) => { const e = T(String(s || "").toUpperCase(), Object.assign({ size: 2.4, color: SUB, weight: 700 }, p)); e.style.letterSpacing = "0.12em"; e.style.paddingLeft = "0.9em"; e.style.backgroundImage = "radial-gradient(circle at 0.25em 50%," + RED + " 0.2em,transparent 0.24em)"; return e; };
        // C01: the words of an element arrive at their times, each announced by a block at the caret, blur to sharp
        const words = (e, at, gap, hi) => {
          const txt = e.textContent, ws = txt.split(/(\s+)/);
          const blk = DARK ? "#FFFFFF" : "#0E0F14";
          e.innerHTML = ws.map((w) => (/^\s+$/.test(w) ? " " : w ? '<span class="tw" style="display:inline-block;position:relative;white-space:nowrap' + (hi && hi.test(w) ? ";color:" + REDT : "") + '">' + esc(w) + '<i style="position:absolute;left:0;top:28%;width:100%;height:45%;background:' + blk + '"></i></span>' : "")).join("");
          const list = [...e.querySelectorAll(".tw")];
          list.forEach((w, k) => {
            const t = at + k * (gap ?? 0.26), b = w.querySelector("i");
            tl.fromTo(b, { opacity: 0 }, { opacity: 1, duration: F, ease: "steps(1)", immediateRender: true }, Math.max(0, t - 2 * F));
            tl.to(b, { opacity: 0, duration: 3 * F, ease: "power1.out" }, t + F);
            tl.fromTo(w, { opacity: 0, filter: K.blur(0.6), scaleX: 1.12, transformOrigin: "0% 50%" }, { opacity: 1, filter: "blur(0px)", scaleX: 1, duration: 8 * F, ease: "expo.out", immediateRender: true }, t);
          });
          return at + list.length * (gap ?? 0.26);
        };
        // T3 blur slab: a text collapses into a blurred stretched slab
        const slab = (e, at) => tl.to(e, { scaleX: 1.3, filter: K.blur(1), opacity: 0, transformOrigin: "0% 50%", duration: 4 * F, ease: "power2.in" }, at);
        const enter = (e, at, from) => tl.fromTo(e, Object.assign({ opacity: 0, filter: K.blur(1.2) }, from || { x: 0.3 * W, scaleX: 1.08 }), { opacity: 1, x: 0, y: 0, scaleX: 1, scale: 1, rotation: 0, filter: "blur(0px)", duration: 11 * F, ease: "expo.out", immediateRender: true }, at);
        // ---- camera: world transform from a state; moves with the references' eases, a whip blurs on the way
        const cam = { x: W / 2, y: H / 2, s: 1, r: 0, b: 0, ox: 0 };
        const apply = () => { world.style.transform = "translate(" + px(W / 2 + cam.ox) + "," + px(H / 2) + ") scale(" + cam.s.toFixed(4) + ") rotate(" + cam.r.toFixed(2) + "deg) translate(" + px(-cam.x) + "," + px(-cam.y) + ")"; world.style.filter = cam.b > 0.05 ? "blur(" + cam.b.toFixed(1) + "px)" : "none"; };
        const move = (to, at, d, ease) => tl.to(cam, Object.assign({ duration: d, ease: ease || "expo.inOut", onUpdate: apply }, to), Math.max(0, at));
        const whip = (to, at, d) => { move(to, at, d || 0.36, "expo.inOut"); tl.to(cam, { b: 1.4 * U, duration: (d || 0.36) / 2, ease: "power2.in", yoyo: true, repeat: 1, onUpdate: apply }, Math.max(0, at)); };
        // things far from the shot fade, so no sliver of another card ever stands at the frame edge
        const away = (e, a, b) => { tl.set(e, { opacity: 0 }, 0); if (a != null) tl.to(e, { opacity: 1, duration: 0.12, ease: "none" }, Math.max(0, a)); if (b != null) tl.to(e, { opacity: 0, duration: 0.12, ease: "none" }, b); };
        const end = DUR;
        const t = (v, d) => Math.max(0, Math.min(end - 0.4, Number.isFinite(Number(v)) ? Number(v) : d));
        const hiOf = (w) => (w ? new RegExp("^" + String(w).replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "[.,!?]*$", "i") : null);
        const name = String(P.name || "frage");
        const TPLS = {
          frage() {
            // C09: card 1 with question 1 and the slider, a pan down to card 2, a pull-out to both with the headline, a
            // push back into card 1 where the answers fall into a histogram above the slider
            const cw = 0.88 * W, ch = 0.4 * H, cx = (W - cw) / 2, c1y = 0.3 * H, c2y = c1y, c2x = 1.1 * W;
            const mk = (dx, y, label, text, v, at) => {
              const c = card(cx + dx, y, cw, ch);
              const lb = micro(label, { par: c, x: 5 * U, y: 5 * U, mw: 0.7 });
              const tx = T(text, { par: c, x: 5 * U, y: 10 * U, size: 7.8, lines: 5, mw: (cw - 10 * U) / W, weight: 500 });
              tx.style.lineHeight = "1.15";
              const sy = ch - 10 * U, x0 = 5 * U, x1 = cw - 5 * U;
              const tr = el("left:" + px(x0) + ";top:" + px(sy) + ";width:" + px(x1 - x0) + ";height:" + px(0.35 * U) + ";background:" + mix(INK, CARD, 0.15) + ";border-radius:" + px(0.2 * U), c);
              const fl = el("left:" + px(x0) + ";top:" + px(sy) + ";width:" + px(x1 - x0) + ";height:" + px(0.35 * U) + ";background:" + INK + ";transform-origin:0 50%;border-radius:" + px(0.2 * U), c);
              const kb = el("left:" + px(x0 - 1.4 * U) + ";top:" + px(sy - 1.2 * U) + ";width:" + px(2.8 * U) + ";height:" + px(2.8 * U) + ";border-radius:50%;background:" + CARD + ";border:" + px(0.35 * U) + " solid " + INK, c);
              [0, 0.5, 1].forEach((f) => el("left:" + px(x0 + (x1 - x0) * f - 0.1 * U) + ";top:" + px(sy + 2.2 * U) + ";width:" + px(0.2 * U) + ";height:" + px(1 * U) + ";background:" + mix(INK, CARD, 0.35), c));
              enter(c, at, { y: 6 * U, rotation: -1.5 });
              tl.fromTo(lb, { opacity: 0 }, { opacity: 1, duration: 6 * F }, at + 0.1);
              const done = words(tx, at + 0.25, 0.24);
              const f = Math.max(0.05, Math.min(1, v));
              tl.fromTo(fl, { scaleX: 0.02 }, { scaleX: f, duration: 9 * F, ease: "expo.out", immediateRender: true }, done);
              tl.fromTo(kb, { x: 0 }, { x: (x1 - x0) * f, duration: 9 * F, ease: "expo.out", immediateRender: true }, done);
              return { c, sy, x0, x1, f, tx };
            };
            const a1 = t(P.t1, 0.05), a2 = t(P.t2, 2.6), a3 = t(P.t3, 5.0), a4 = t(P.t4, 6.6);
            const c1 = mk(0, c1y, P.label1, P.text1, Number(P.v1 ?? 0.62), a1);
            const c2 = mk(c2x, c2y, P.label2, P.text2, Number(P.v2 ?? 0.8), a2);
            // headline of the composite, above both cards (in world units: it is seen at the composite's scale)
            // the composite: card 1 starts at 24 % of the frame, the headline above it from 7 %
            // the composite: both cards side by side (each >= 42 % of the width), the headline above them
            const s3 = 0.48, comp = { x: W / 2 + c2x / 2, y: c1y + ch / 2 - (0.06 * H) / s3, s: s3 };
            const hd = T(P.head, { x: comp.x - 0.43 * W / s3, y: comp.y - (0.36 * H) / s3, size: 9.5 / s3, mw: 0.86 / s3, lines: 2, weight: 700 });
            hd.style.width = px(0.86 * W / s3); hd.style.left = px(comp.x - 0.43 * W / s3);
            hd.style.textAlign = "center";
            // the push back into card 1: dots fall onto a histogram above the slider; the caption under the card
            const cap = T(P.caption || "", { x: cx, y: c1y + ch + 5 * U, size: 8, mw: 0.88, lines: 2, weight: 600 });
            cap.style.width = px(cw); cap.style.textAlign = "center";
            cam.x = W / 2; cam.y = c1y + ch / 2; cam.s = 1;
            // single beat (1.7.2): card 1 alone, the kit's drift carries it
            if (!P.text2) return;
            whip({ x: W / 2 + c2x }, a2 - 0.3, 0.42);
            if (!P.head) return;
            move({ x: comp.x, y: comp.y, s: s3 }, a3 - 0.15, 0.8, "expo.inOut");
            words(hd, a3 + 0.5, 0.22, hiOf(P.hi));
            move({ x: W / 2, y: c1y + ch / 2 + 0.06 * H, s: 1.0 }, a4 - 0.2, 0.75, "expo.inOut");
            tl.to(hd, { opacity: 0, duration: 0.2 }, a4 - 0.2);
            const n = 36, base = c1.sy - 2.5 * U, cxm = c1.x0 + (c1.x1 - c1.x0) * c1.f;
            for (let k = 0; k < n; k++) {
              const col = Math.round((rr() + rr() + rr() - 1.5) * 6), stackN = 0;
              const d = el("width:" + px(1.6 * U) + ";height:" + px(1.6 * U) + ";border-radius:50%;background:" + (k % 9 ? INK : RED), c1.c);
              d.dataset.col = col;
              d.style.left = px(cxm + col * 2.1 * U - 0.8 * U);
              const same = [...c1.c.querySelectorAll("[data-col]")].filter((o) => o.dataset.col === String(col)).length - 1;
              d.style.top = px(base - same * 2.1 * U - 1.6 * U);
              tl.fromTo(d, { y: -14 * U, opacity: 0 }, { y: 0, opacity: 1, duration: 12 * F, ease: "power2.in", immediateRender: true }, a4 + 0.35 + k * F);
              void stackN;
            }
            // the answers need the room of the question: the question collapses (T3) before the dots fall
            slab(c1.tx, a4 + 0.2);
            if (P.caption) words(cap, a4 + 0.4, 0.24);
          },
          liste() {
            // C24 checklist with photo thumbnails -> whip right to the C25 calendar, dots meet in one day -> T6 pull-out
            const items = (P.items || []).slice(0, 3), n = items.length;
            const x0 = 0.07 * W, rowH = 0.15 * H, ly = 0.5 * H - (n * rowH) / 2;
            const lab = micro(P.label || "", { x: x0, y: ly - 5 * U, mw: 0.6 });
            tl.fromTo(lab, { opacity: 0 }, { opacity: 1, duration: 6 * F }, 0.05);
            const ats = P.itemsAt || items.map((_, k) => 0.2 + k * 0.7);
            items.forEach((it, k) => {
              const y = ly + k * rowH, cy = y + rowH / 2;
              const sv = K.s("svg", { width: 8 * U, height: 8 * U, style: "position:absolute;overflow:visible;left:" + px(x0) + ";top:" + px(cy - 6 * U) + ";transform:scale(1.5);transform-origin:0 50%" }, world);
              const ring = K.s("circle", { cx: 4 * U, cy: 4 * U, r: 3 * U, fill: "none", stroke: RED, "stroke-width": 0.35 }, sv);
              const ck = K.s("path", { d: "M" + 2.6 * U + " " + 4.1 * U + " L" + 3.7 * U + " " + 5.2 * U + " L" + 5.6 * U + " " + 3 * U, fill: "none", stroke: RED, "stroke-width": 0.4, "stroke-linecap": "round", "stroke-linejoin": "round" }, sv);
              const tx = T(it, { x: x0 + 15 * U, y: cy, ay: 0.5, size: 9, mw: 0.42, weight: 800 });
              tx.style.letterSpacing = "-0.03em";
              const ph = (P.photos || [])[k % Math.max(1, (P.photos || []).length)];
              const th = ph ? el("left:" + px(0.93 * W - 26 * U) + ";top:" + px(cy - 8.5 * U) + ";width:" + px(26 * U) + ";height:" + px(17 * U) + ";border-radius:" + px(0.8 * U) + ";background:url(" + ph + ") center/cover;" + SHADOW) : null;
              const a = k ? t(ats[k], 0.2 + k * 0.7) : Math.min(0.05, t(ats[0], 0.05));
              tl.fromTo(sv, { opacity: 0 }, { opacity: 1, duration: 4 * F }, Math.max(0, a - 0.15));
              K.draw(ring, a, 6); K.draw(ck, a + 6 * F, 6);
              words(tx, a, 0.2);
              if (th) enter(th, a + 0.1, { x: 6 * U });
            });
            // single beat (1.7.2): the checklist alone
            if (!P.calHead) return;
            // the calendar, one whip to the right
            const gx = 1.1 * W, cw = 0.86 * W, cx = gx + (W - cw) / 2, chh = 0.5 * H, cy0 = 0.3 * H;
            const cal = card(cx, cy0, cw, chh);
            const cols = 7, rows = 5, cell = (cw - 8 * U) / cols, gy = 9 * U;
            micro(P.calLabel || "", { par: cal, x: 4 * U, y: 3.6 * U, mw: 0.5 });
            const cells = [];
            for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) cells.push(el("left:" + px(4 * U + c * cell + 0.25 * U) + ";top:" + px(gy + r * cell * 0.82 + 0.25 * U) + ";width:" + px(cell - 0.5 * U) + ";height:" + px(cell * 0.82 - 0.5 * U) + ";border:1px solid " + mix(INK, CARD, 0.1) + ";border-radius:" + px(0.5 * U), cal));
            const target = 16, tc = cells[target], tx0 = parseFloat(tc.style.left), ty0 = parseFloat(tc.style.top);
            const ac = t(P.calAt, 2.6);
            const head = T(P.calHead || "", { x: gx + 0.07 * W, y: cy0 - 26 * U, size: 8, mw: 0.86, lines: 3, weight: 500 });
            head.style.width = px(0.86 * W);
            words(head, ac + 0.2, 0.24, hiOf(P.hi));
            for (let k = 0; k < 6; k++) {
              const d = el("width:" + px(1.6 * U) + ";height:" + px(1.6 * U) + ";border-radius:50%;background:" + (k % 2 ? mix(INK, CARD, 0.4) : INK), cal);
              const sc = cells[(k * 7 + 3) % cells.length];
              d.style.left = px(parseFloat(sc.style.left) + cell / 2 - 0.8 * U); d.style.top = px(parseFloat(sc.style.top) + cell * 0.41 - 0.8 * U);
              tl.fromTo(d, { scale: 0, opacity: 0 }, { scale: 1, opacity: 1, duration: 5 * F, ease: "back.out(2)", immediateRender: true }, ac + 0.3 + k * 0.18);
              tl.to(d, { left: px(tx0 + cell / 2 - 2.4 * U + (k % 3) * 1.8 * U), top: px(ty0 + cell * 0.41 - 1.6 * U + Math.floor(k / 3) * 1.8 * U), duration: 12 * F, ease: "power3.inOut" }, ac + 1.6);
            }
            const ring = K.s("svg", { width: cell, height: cell, style: "position:absolute;overflow:visible;left:" + px(tx0 - 0.25 * U) + ";top:" + px(ty0 - 0.25 * U) }, cal);
            const rect = K.s("rect", { x: 0, y: 0, width: cell, height: cell * 0.82, rx: 0.8 * U, fill: "none", stroke: RED, "stroke-width": 0.35 }, ring);
            K.draw(rect, ac + 2.1, 6);
            const tag = T(P.hi || "", { par: cal, x: tx0 + cell / 2, ax: 0.5, y: ty0 - 2.6 * U, size: 1.9, color: REDT, weight: 800, mw: 0.3 });
            tag.style.letterSpacing = "0.1em"; tag.style.textTransform = "uppercase";
            tl.fromTo(tag, { opacity: 0, y: 1 * U }, { opacity: 1, y: 0, duration: 6 * F, ease: "expo.out", immediateRender: true }, ac + 2.2);
            // the composite: both side by side, the headline above
            const a3 = t(P.compAt, 5.4), s3 = 0.49;
            const midX = (0.07 * W + gx + 0.93 * W) / 2, midY = 0.56 * H;
            const ch3 = T(P.head || "", { x: midX - 0.42 * W / s3, y: midY - 0.38 * H / s3, size: 12 / s3, mw: 0.86 / s3, lines: 2, weight: 800 });
            ch3.style.width = px(0.84 * W / s3); ch3.style.textAlign = "center";
            cam.x = W / 2; cam.y = H / 2;
            whip({ x: gx + W / 2 }, ac - 0.3, 0.4);
            if (P.head) {
              move({ x: midX, y: midY, s: s3 }, a3 - 0.1, 0.8);
              words(ch3, a3 + 0.45, 0.22, hiOf(P.hi2));
              tl.to([head, lab], { opacity: 0, duration: 0.2, ease: "power1.out" }, a3 - 0.1);
            }
          },
          zaehler() {
            // C41: the card fills dot by dot, the counter counts; the dots ring out, the big number; T1 to the C33 mail chip
            // and the C34 limit bar (emphasis by colour: no pill behind the word)
            const cw = 0.84 * W, ch = 0.36 * H, cx = (W - cw) / 2, cy = 0.36 * H;
            const h1 = T(P.head1 || "", { x: 0.07 * W, y: 0.1 * H, size: 11, mw: 0.86, lines: 3, weight: 600 });
            h1.style.width = px(0.86 * W); h1.style.textAlign = "center";
            const c = card(cx, cy, cw, ch);
            micro(P.label || "", { par: c, x: 4 * U, y: 4 * U, mw: 0.5 });
            const n1 = Math.max(1, Math.round(Number(P.n1) || 50));
            const cnt = T(K.fmt(0), { par: c, lock: K.fmt(n1), x: cw - 4 * U, ax: 1, y: 3.2 * U, size: 3.4, weight: 800, mw: 0.3, cls: "dk-b dk-num" });
            const cols = 10, rows = 5, g = Math.min((cw - 10 * U) / cols, (ch - 14 * U) / rows), gx0 = (cw - g * cols) / 2, gy0 = 11 * U;
            const dots = [];
            for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) dots.push(el("left:" + px(gx0 + q * g + g * 0.2) + ";top:" + px(gy0 + r * g + g * 0.2) + ";width:" + px(g * 0.6) + ";height:" + px(g * 0.6) + ";border-radius:50%;background:" + (DARK ? "#2A2A30" : "#D9D9DE"), c));
            const a1 = t(P.at1, 0.1), a2 = t(P.at2, 2.4), a3 = t(P.at3, 4.8);
            enter(c, a1, { y: 5 * U, rotation: -1.5 });
            words(h1, a1 + 0.15, 0.24, hiOf(P.hi1));
            const fillAt = a1 + 0.6;
            dots.forEach((d, k) => tl.to(d, { backgroundColor: DARK ? "#FFFFFF" : "#0E0F14", duration: F, ease: "none" }, fillAt + (k / dots.length) * 0.6));
            const cc = { v: 0 };
            tl.fromTo(cc, { v: 0 }, { v: n1, duration: 0.6, ease: "none", immediateRender: false, onUpdate: () => (cnt.textContent = K.fmt(Math.round(cc.v))) }, fillAt);
            // the ring: dots radiate around the card (the card becomes the hole), the big counter next to the headline
            const n2 = Math.max(n1, Math.round(Number(P.n2) || 0));
            if (n2 > n1) {
              const ringDots = [];
              for (let k = 0; k < 120; k++) {
                const a = (k / 120) * 2 * Math.PI, rx = cw / 2 + 4 * U + (k % 3) * 2.2 * U, ry = ch / 2 + 4 * U + (k % 3) * 2.2 * U;
                const x = cx + cw / 2 + Math.cos(a) * rx, y = cy + ch / 2 + Math.sin(a) * ry;
                const d = el("left:" + px(x - 0.7 * U) + ";top:" + px(y - 0.7 * U) + ";width:" + px(1.4 * U) + ";height:" + px(1.4 * U) + ";border-radius:50%;background:" + (k % 11 === 0 ? RED : DARK ? "#FFFFFF" : "#0E0F14"));
                ringDots.push(d);
                tl.fromTo(d, { scale: 0.3, opacity: 0, x: (cx + cw / 2 - x) * 0.6, y: (cy + ch / 2 - y) * 0.6 }, { scale: 1, opacity: 1, x: 0, y: 0, duration: 9 * F, ease: "expo.out", immediateRender: true }, a2 + 0.3 + (k % 30) * 0.5 * F);
              }
              const h2 = T(P.head2 || "", { x: 0.07 * W, y: 0.17 * H, size: 8, mw: 0.48, weight: 600 });
              const big = T(K.fmt(0), { lock: K.fmt(n2), x: 0.92 * W, ax: 1, y: 0.13 * H, size: 14, weight: 800, mw: 0.36, cls: "dk-b dk-num" });
              big.style.letterSpacing = "-0.04em";
              slab(h1, a2);
              words(h2, a2 + 0.15, 0.24);
              const cb = { v: n1 };
              tl.fromTo(big, { opacity: 0 }, { opacity: 1, duration: 4 * F }, a2 + 0.3);
              tl.fromTo(cb, { v: n1 }, { v: n2, duration: 0.5, ease: "expo.out", immediateRender: false, onUpdate: () => (big.textContent = K.fmt(Math.round(cb.v))) }, a2 + 0.3);
              move({ s: 0.86, y: H / 2 + 0.02 * H }, a2 + 0.2, 0.7, "expo.inOut");
            }
            // without a sentence for the mail chip the counter stays alone
            if (!P.mailText) return;
            // the mail chip and the limit bar, one whip to the right
            const mx = 1.2 * W, mw = 0.86 * W, mh = 0.11 * H, my = 0.4 * H;
            const chip = el("left:" + px(mx + (W - mw) / 2) + ";top:" + px(my) + ";width:" + px(mw) + ";height:" + px(mh) + ";border-radius:" + px(2.4 * U) + ";background:" + CHIP + ";box-shadow:inset 0 1px 0 rgba(255,255,255,.12),0 " + px(0.75 * U) + " " + px(1.7 * U) + " rgba(0,0,0,.25)");
            chip.setAttribute("data-plate", CHIP);
            const ICN = el("left:" + px(3 * U) + ";top:" + px(mh / 2 - 3.5 * U) + ";width:" + px(7 * U) + ";height:" + px(7 * U) + ";border-radius:" + px(1.6 * U) + ";background:" + (DARK ? "#0E0F14" : "#FFFFFF"), chip);
            const isv = K.s("svg", { width: 7 * U, height: 7 * U, style: "position:absolute;left:0;top:0;overflow:visible" }, ICN);
            K.s("path", { d: "M" + 1.5 * U + " " + 2.2 * U + " H" + 5.5 * U + " V" + 4.8 * U + " H" + 1.5 * U + " Z M" + 1.5 * U + " " + 2.2 * U + " L" + 3.5 * U + " " + 3.7 * U + " L" + 5.5 * U + " " + 2.2 * U, fill: "none", stroke: DARK ? "#FFFFFF" : "#0E0F14", "stroke-width": 0.3, "stroke-linejoin": "round" }, isv);
            const ml = T(String(P.mailLabel || "").toUpperCase(), { par: chip, x: 12 * U, y: mh * 0.28, size: 1.6, color: DARK ? "#62646C" : "#9A9BA3", weight: 700, mw: 0.5 });
            ml.style.letterSpacing = "0.12em";
            const mt = T(P.mailText || "", { par: chip, x: 12 * U, y: mh * 0.5, size: 4.4, color: DARK ? "#0E0F14" : "#FFFFFF", weight: 600, mw: (mw - 16 * U) / W });
            const by = my + mh + 6 * U, bx = mx + (W - mw) / 2;
            const btr = el("left:" + px(bx) + ";top:" + px(by) + ";width:" + px(mw) + ";height:" + px(1.2 * U) + ";border-radius:" + px(0.6 * U) + ";background:" + mix(INK, DARK ? "#0B0B0B" : "#F4F4F7", 0.12));
            const bfl = el("left:" + px(bx) + ";top:" + px(by) + ";width:" + px(mw) + ";height:" + px(1.2 * U) + ";border-radius:" + px(0.6 * U) + ";background:" + RED + ";transform-origin:0 50%");
            const lim = T(P.limitLabel || "", { x: bx, y: by + 4 * U, size: 6.4, weight: 800, mw: 0.6 });
            const limw = T(P.limitWord || "", { x: bx, y: by + 12.5 * U, size: 6.4, weight: 500, color: REDT, mw: 0.6 });
            whip({ x: mx + W / 2, y: H / 2, s: 1 }, a3 - 0.3, 0.42);
            enter(chip, a3 - 0.3, { x: 0.2 * W });
            tl.fromTo(ml, { opacity: 0 }, { opacity: 1, duration: 4 * F }, a3 + 0.15);
            const mtEnd = words(mt, a3 + 0.3, 0.2);
            tl.fromTo(btr, { opacity: 0 }, { opacity: 1, duration: 4 * F }, mtEnd);
            tl.fromTo(bfl, { scaleX: 0 }, { scaleX: 1, duration: 24 * F, ease: "power2.inOut", immediateRender: true }, mtEnd + 0.1);
            words(lim, mtEnd + 0.2, 0.2);
            tl.fromTo(limw, { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 6 * F, ease: "back.out(2)", immediateRender: true }, mtEnd + 0.1 + 24 * F);
          },
          polaroid() {
            // C06: polaroids joined by red arrows; the camera pans card to card, then pulls out to the row
            const items = (P.items || []).slice(0, 3), n = items.length, photos = P.photos || [];
            const pw = 0.8 * W, ph = pw * 0.9, gap = 0.3 * W, y = 0.38 * H;
            const xs = items.map((_, k) => (W - pw) / 2 + k * (pw + gap));
            const head = T(P.head || "", { x: 0.07 * W, y: 0.08 * H, size: 9.5, mw: 0.86, lines: 4, weight: 600 });
            head.style.width = px(0.86 * W); head.style.textAlign = "center";
            const ats = P.itemsAt || items.map((_, k) => 0.4 + k * 1.6);
            const cards = items.map((it, k) => {
              const c = el("left:" + px(xs[k]) + ";top:" + px(y) + ";width:" + px(pw) + ";height:" + px(ph) + ";background:#FFFFFF;border:" + px(0.3 * U) + " solid #111111;box-shadow:0 " + px(0.3 * U) + " " + px(0.6 * U) + " rgba(0,0,0,.14),0 " + px(2 * U) + " " + px(4 * U) + " rgba(0,0,0,.18);transform:rotate(" + ((rr() - 0.5) * 1.4).toFixed(2) + "deg)");
              c.setAttribute("data-plate", "#FFFFFF");
              const img = el("left:" + px(1.4 * U) + ";top:" + px(1.4 * U) + ";right:" + px(1.4 * U) + ";bottom:" + px(1.4 * U) + ";background:url(" + photos[k % Math.max(1, photos.length)] + ") center/cover;" + (k < n - 1 ? "filter:grayscale(1) contrast(1.1)" : ""), c);
              void img;
              const lb = micro(it, { x: xs[k] + pw / 2, ax: 0.5, y: y + ph + 4 * U, mw: 0.7, color: INK, size: 5 });
              return { c, lb };
            });
            cam.x = xs[0] + pw / 2; cam.y = H / 2;
            words(head, t(P.headAt, 0.1), 0.24, hiOf(P.hi));
            cards.forEach(({ c, lb }, k) => {
              const a = t(ats[k], 0.4 + k * 1.6);
              if (k > 0) {
                const ax0 = xs[k - 1] + pw + 1.2 * U, ax1 = xs[k] - 1.6 * U, ay = y + ph / 2;
                const ln = el("left:" + px(ax0) + ";top:" + px(ay) + ";width:" + px(ax1 - ax0) + ";height:" + px(0.25 * U) + ";background:" + RED + ";transform-origin:0 50%");
                const dot = el("left:" + px(ax0 - 0.7 * U) + ";top:" + px(ay - 0.6 * U) + ";width:" + px(1.4 * U) + ";height:" + px(1.4 * U) + ";border-radius:50%;background:" + RED);
                const hd = K.s("svg", { width: 3 * U, height: 3 * U, style: "position:absolute;overflow:visible;left:" + px(ax1 - 2 * U) + ";top:" + px(ay - 1.4 * U) }, world);
                K.s("path", { d: "M0 0 L" + 1.9 * U + " " + 1.5 * U + " L0 " + 3 * U, fill: "none", stroke: RED, "stroke-width": 0.3, "stroke-linecap": "round", "stroke-linejoin": "round" }, hd);
                tl.fromTo(ln, { scaleX: 0 }, { scaleX: 1, duration: 9 * F, ease: "expo.out", immediateRender: true }, a - 0.45);
                tl.fromTo([dot, hd], { opacity: 0 }, { opacity: 1, duration: 3 * F }, a - 0.45);
                move({ x: xs[k] + pw / 2 }, a - 0.5, 0.6, "expo.inOut");
              }
              enter(c, k ? a - 0.5 : Math.min(a, 0.05), k ? { x: 0.25 * W, rotation: 4 } : { y: 6 * U, scale: 1.06 });
              words(lb, a + 0.25, 0.18);
            });
            move({ s: 1.06 }, t(P.endAt, end - 1.6), 1.4, "sine.inOut");
            tl.to(head, { opacity: 0, duration: 0.2 }, Math.max(0, t(ats[1], 2) - 0.6));
          },
          stapel() {
            // C49 / T9: a small photo hole in the gradient expands into a tilted stack, the photos flip through, the
            // caption sits centred over the stack (text with a soft shadow, never a box); the top photo fills the frame
            const photos = (P.photos || []).slice(0, 5), pw = 0.74 * W, ph = pw * 1.25, cx = (W - pw) / 2, cy = 0.5 * H - ph / 2;
            const st = photos.map((p, k) => {
              const e = el("left:" + px(cx) + ";top:" + px(cy) + ";width:" + px(pw) + ";height:" + px(ph) + ";background:url(" + p + ") center/cover;border:" + px(0.5 * U) + " solid #FFFFFF;box-shadow:0 " + px(0.4 * U) + " " + px(1 * U) + " rgba(0,0,0,.25),0 " + px(2.4 * U) + " " + px(5 * U) + " rgba(0,0,0,.3);transform:rotate(" + ((k - (photos.length - 1) / 2) * 5 + (rr() - 0.5) * 3).toFixed(2) + "deg)");
              return e;
            });
            const a1 = Math.min(0.05, t(P.at1, 0.05)), a2 = t(P.at2, 2.6);
            const top = st[st.length - 1];
            tl.fromTo(st, { clipPath: "circle(4% at 50% 50%)" }, { clipPath: "circle(75% at 50% 50%)", duration: 12 * F, ease: "expo.out", stagger: 2 * F, immediateRender: true }, a1);
            // flip through: each photo comes to the top in turn
            st.forEach((e, k) => tl.fromTo(e, { zIndex: 1 }, { zIndex: 10 + k, duration: F, ease: "steps(1)", immediateRender: false }, a1 + 0.6 + k * 4 * F));
            const cap = T(P.caption || "", { x: 0.07 * W, y: H / 2, ay: 0.5, size: 9.5, mw: 0.84, lines: 2, color: "#FFFFFF", weight: 600 });
            cap.style.width = px(0.86 * W); cap.style.textAlign = "center"; cap.style.zIndex = 40; cap.style.textShadow = "0 1px 6px rgba(0,0,0,.6),0 0 2px rgba(0,0,0,.4)";
            cap.setAttribute("data-plate", "#3A3030");
            words(cap, a1 + 0.3, 0.24, hiOf(P.hi));
            if (P.caption2) {
              const c2 = T(P.caption2, { x: 0.07 * W, y: H / 2, ay: 0.5, size: 9.5, mw: 0.84, lines: 2, color: "#FFFFFF", weight: 600 });
              c2.style.width = px(0.86 * W); c2.style.textAlign = "center"; c2.style.zIndex = 41; c2.style.textShadow = cap.style.textShadow; c2.setAttribute("data-plate", "#3A3030");
              slab(cap, a2 - 0.1);
              words(c2, a2 + 0.05, 0.24, hiOf(P.hi2));
              // the top photo fills the frame (T9 the other way: the stack becomes the picture)
              tl.to(top, { rotation: 0, scale: Math.max(W / pw, H / ph) * 1.04, borderWidth: 0, duration: 0.8, ease: "expo.inOut", zIndex: 30 }, a2 - 0.2);
            }
            move({ s: 1.06 }, 0, end, "none");
          },
          kommentar() {
            // C30-like: headline typed, a comment card; the word typed into the field; the cursor clicks send
            const cw = 0.88 * W, ch = 0.24 * H, cx = (W - cw) / 2, cy = 0.42 * H;
            const head = T(P.head || "", { x: 0.07 * W, y: 0.12 * H, size: 10.5, mw: 0.86, lines: 3, weight: 600 });
            head.style.width = px(0.84 * W); head.style.textAlign = "center";
            const c = card(cx, cy, cw, ch);
            const av = el("left:" + px(4 * U) + ";top:" + px(4 * U) + ";width:" + px(8 * U) + ";height:" + px(8 * U) + ";border-radius:50%;background:" + CHIP, c);
            const asv = K.s("svg", { width: 8 * U, height: 8 * U, style: "position:absolute;left:0;top:0;overflow:visible" }, av);
            K.s("circle", { cx: 4 * U, cy: 3.2 * U, r: 1.4 * U, fill: "none", stroke: DARK ? "#0E0F14" : "#FFFFFF", "stroke-width": 0.3 }, asv);
            K.s("path", { d: "M" + 1.8 * U + " " + 6.6 * U + " a" + 2.2 * U + " " + 2.2 * U + " 0 0 1 " + 4.4 * U + " 0", fill: "none", stroke: DARK ? "#0E0F14" : "#FFFFFF", "stroke-width": 0.3 }, asv);
            micro(P.label || "", { par: c, x: 15 * U, y: 5 * U, mw: 0.5 });
            const fieldY = ch - 10 * U;
            const fld = el("left:" + px(4 * U) + ";top:" + px(fieldY - 2 * U) + ";width:" + px(cw - 20 * U) + ";height:" + px(9 * U) + ";border-radius:" + px(4.5 * U) + ";border:1px solid " + mix(INK, CARD, 0.18), c);
            const wd = T(P.word || "", { par: fld, x: 3 * U, y: 4.5 * U, ay: 0.5, size: 5, weight: 800, mw: 0.5 });
            const caret = el("left:" + px(3 * U) + ";top:" + px(1.6 * U) + ";width:" + px(0.3 * U) + ";height:" + px(3.8 * U) + ";background:" + RED, fld);
            const send = el("left:" + px(cw - 13.5 * U) + ";top:" + px(fieldY - 0.2 * U) + ";width:" + px(7.4 * U) + ";height:" + px(7.4 * U) + ";border-radius:50%;border:" + px(0.35 * U) + " solid " + INK, c);
            const ssv = K.s("svg", { width: 7.4 * U, height: 7.4 * U, style: "position:absolute;left:0;top:0;overflow:visible" }, send);
            K.s("path", { d: "M" + 2.2 * U + " " + 3.7 * U + " H" + 5 * U + " M" + 3.8 * U + " " + 2.4 * U + " L" + 5.1 * U + " " + 3.7 * U + " L" + 3.8 * U + " " + 5 * U, fill: "none", stroke: INK, "stroke-width": 0.3, "stroke-linecap": "round", "stroke-linejoin": "round" }, ssv);
            const cur = K.s("svg", { width: 6 * U, height: 6 * U, style: "position:absolute;overflow:visible;left:" + px(cx + cw - 9 * U) + ";top:" + px(cy + ch + 2 * U) }, world);
            K.s("path", { d: "M0 0 L0 " + 4.4 * U + " L" + 1.2 * U + " " + 3.3 * U + " L" + 2.1 * U + " " + 5.2 * U + " L" + 2.9 * U + " " + 4.8 * U + " L" + 2 * U + " " + 3 * U + " L" + 3.4 * U + " " + 3 * U + " Z", fill: "#0E0F14", stroke: "#FFFFFF", "stroke-width": 0.18 }, cur);
            const a1 = t(P.headAt, 0.1), a2 = t(P.wordAt, 1.8);
            words(head, a1, 0.24, hiOf(P.hi));
            enter(c, 0.02, { y: 6 * U, rotation: -1.5 });
            // the word typed letter by letter, the caret follows
            const chars = [...String(P.word || "")];
            wd.textContent = "";
            const st = { n: 0 };
            tl.fromTo(st, { n: 0 }, { n: chars.length, duration: Math.max(0.3, chars.length * 2.2 * F), ease: "none", immediateRender: false, onUpdate: () => { wd.textContent = chars.slice(0, Math.round(st.n)).join(""); caret.style.left = px(3 * U + wd.offsetWidth + 0.4 * U); } }, a2);
            tl.fromTo(caret, { opacity: 1 }, { opacity: 0, duration: 0.14, repeat: 7, yoyo: true, ease: "steps(1)", immediateRender: false }, a1 + 0.4);
            const clickAt = a2 + chars.length * 2.2 * F + 0.35;
            tl.fromTo(cur, { x: 10 * U, y: 9 * U, opacity: 0 }, { x: 0, y: 0, opacity: 1, duration: 9 * F, ease: "power2.out", immediateRender: true }, clickAt - 0.4);
            tl.to(send, { scale: 0.92, duration: 2 * F, yoyo: true, repeat: 1, ease: "power1.inOut" }, clickAt);
            tl.to(send, { backgroundColor: RED, borderColor: RED, duration: 3 * F }, clickAt + 2 * F);
            const rip = el("left:" + px(cx + cw - 9.8 * U) + ";top:" + px(cy + fieldY + 3.5 * U) + ";width:" + px(6 * U) + ";height:" + px(6 * U) + ";margin:" + px(-3 * U) + " 0 0 " + px(-3 * U) + ";border-radius:50%;border:" + px(0.3 * U) + " solid " + RED);
            tl.fromTo(rip, { scale: 0.3, opacity: 0.6 }, { scale: 1.6, opacity: 0, duration: 9 * F, ease: "expo.out", immediateRender: true }, clickAt);
            move({ s: 1.08, y: H / 2 + 0.03 * H }, a2 - 0.3, 1.2, "power2.inOut");
          },
        };
        cam.x = W / 2; cam.y = H / 2; cam.s = 1;
        (TPLS[name] || TPLS.frage)();
        apply();
        tl.fromTo(cam, { ox: 0.3 * W, b: 1.2 * U }, { ox: 0, b: 0, duration: 10 * F, ease: "expo.out", immediateRender: true, onUpdate: apply }, 0);
        tl.to(cam, { ox: -0.45 * W, b: 1.2 * U, duration: 7 * F, ease: "power3.in", onUpdate: apply }, end - 0.26);
        tl.set({}, {}, end);
        return K.done({ key: Math.min(end - 0.8, 1.2) });
      }
