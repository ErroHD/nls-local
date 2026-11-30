      // ---- MGL: the generative motion-graphics library (owner 2026-11-29: "1000+ Motion Graphics, die ALLE KOMPLETT
      // unterschiedlich sind"). ONE source, inlined after the dkit (worker/lib/mgdesign.mjs sceneSource) wherever a scene
      // says the library marker. A library entry is a combination of four structural axes plus an optional accent:
      //   archetype   the information design (counter, gauge, funnel, receipt, chat, venn ...): layout and parts
      //   motion      the grammar every part enters with and the data animates with (slam, wipe, split-flap, domino ...)
      //   finish      the surface: flat, outline, paper, glass, neon, halftone, duotone, extruded, brutal
      //   comp        the placement in the 9:16 frame (center, top, left, split, tilt, low), always inside the safe area
      // Colour and fonts are never an axis: they come from the video's theme (lib/mgtheme.mjs), so one video keeps one look
      // family. Texts come from the sentence's slots only (value, unit, label, items, phrase, word, a/b, stamp).
      function MGL(id) {
        // the reference families bring the measured palette of the owner's references (STYLE-SPEC 1.1): the variables the
        // kit reads are swapped for the one call (the video's theme still decides light or dark)
        const HFv = window.__hyperframes, V0 = (HFv && HFv.getVariables && HFv.getVariables()) || {};
        const F0 = String((V0.lib || {}).f || "");
        const lightIn = (() => { const c = String(V0.bg || ""); if (!/^#[0-9a-f]{6}$/i.test(c)) return true; const n = parseInt(c.slice(1), 16); return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255 > 0.5; })();
        const FAMV = F0 === "soft" ? (lightIn ? { bg: "#F4F4F7", bg2: "#FBFBFB", ink: "#000000", dim: "#62646C", accent: "#F84824", accent2: "#0E0F14" } : { bg: "#0B0B0B", bg2: "#131217", ink: "#FFFFFF", dim: "#9A9BA3", accent: "#F84824", accent2: "#ECC86C" })
          : F0 === "editorial" ? { bg: "#F3EFE7", bg2: "#FBF8F2", ink: "#111111", dim: "#5E5A52", accent: "#D7301A", accent2: "#1B3FD1" }
          : F0 === "collage" ? { bg: "#CDB892", bg2: "#D8C7A3", ink: "#1A1712", dim: "#4F4535", accent: "#B23A0E", accent2: "#1F5F8B" }
          : F0 === "swiss" ? (lightIn ? { bg: "#EDEDED", bg2: "#F7F7F7", ink: "#000000", dim: "#4A4A4A", accent: "#E62200", accent2: "#000000" } : { bg: "#0A0A0A", bg2: "#141414", ink: "#FFFFFF", dim: "#B0B0B0", accent: "#FF3B1F", accent2: "#FFFFFF" })
          : F0 === "glass3d" ? { bg: "#0B1020", bg2: "#141B33", ink: "#F2F5FF", dim: "#9AA6C8", accent: "#8FB0FF", accent2: "#D29BFF" }
          : F0 === "lineart" ? { bg: "#1E1915", bg2: "#2A231D", ink: "#FFFFFF", dim: "#A89C90", accent: "#E8892B", accent2: "#F2C48D" }
          : F0 === "cine" ? (lightIn ? { bg: "#ECDACA", bg2: "#F1EBE1", ink: "#000000", dim: "#5A524C", accent: "#C93D17", accent2: "#0E0F14" } : { bg: "#0F0807", bg2: "#1C0B08", ink: "#FFFFFF", dim: "#B8A39C", accent: "#F84824", accent2: "#ECC86C" }) : null;
        let K;
        if (FAMV && HFv && HFv.getVariables) { const g0 = HFv.getVariables; HFv.getVariables = () => Object.assign({}, V0, FAMV, { mgGlow: 0 }); try { K = DK(id, { min: 1.8 }); } finally { HFv.getVariables = g0; } }
        else K = DK(id, { min: 1.8 });
        const { V, W, H, U, F, DUR, tl, mix, esc } = K;
        const L = V.lib || {}, S0 = V.slots || {};
        const A = String(L.a || "counter"), MO = String(L.m || "rise"), FI = String(L.f || "flat"), CO = String(L.c || "center"), AC = String(L.x || "none");
        let sd = (Number(L.s) || 0x51f3) >>> 0;
        const rr = () => ((sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0) / 4294967296);
        // ---- slots, cleaned: nothing here invents content; a missing slot leaves its part out
        const str = (x) => String(x ?? "").replace(/\s+/g, " ").trim();
        const S = {
          value: Number.isFinite(Number(S0.value)) && S0.value !== "" && S0.value != null ? Number(S0.value) : null,
          unit: str(S0.unit), label: str(S0.label), phrase: str(S0.phrase), word: str(S0.word), stamp: str(S0.stamp) || "NEIN",
          items: (Array.isArray(S0.items) ? S0.items : []).map(str).filter(Boolean).slice(0, 5),
          vals: (Array.isArray(S0.vals) ? S0.vals : []).map(Number),
          a: S0.a && str(S0.a.t) ? { t: str(S0.a.t), v: Number.isFinite(Number(S0.a.v)) && S0.a.v != null ? Number(S0.a.v) : null } : null,
          b: S0.b && str(S0.b.t) ? { t: str(S0.b.t), v: Number.isFinite(Number(S0.b.v)) && S0.b.v != null ? Number(S0.b.v) : null } : null,
          neg: !!S0.neg,
        };
        const dec = S.value != null ? K.decOf(S.value) : 0;
        const inlineUnit = S.unit && S.unit.length <= 2;
        const LIGHT = K.LIGHT, GLOW = K.GLOW, SW = K.SW;
        // ---- colour tokens for a ground: text pulled until it reads 4.6:1 on that ground
        const legOn = (c, g, to, min) => { let k = 0, o = c; while (K.cr(o, g) < (min || 4.6) && k < 20) { k++; o = mix(to, c, k / 20); } return o; };
        const tok = (g) => {
          let ink = K.cr(K.INK, g) >= K.cr(K.BG, g) ? K.INK : K.BG;
          // a mid-tone ground where neither stage colour reads: pure black or white
          if (K.cr(ink, g) < 4.6) ink = K.cr("#000000", g) >= K.cr("#ffffff", g) ? "#000000" : "#ffffff";
          return { g, ink, sub: legOn(mix(ink, g, 0.66), g, ink), acc: legOn(K.ACC, g, ink), acc2: legOn(K.ACC2, g, ink), line: mix(ink, g, 0.42), faint: mix(ink, g, 0.13), fill: K.cr(K.ACC, g) >= 2 ? K.ACC : legOn(K.ACC, g, ink, 2.2), fill2: K.cr(K.ACC2, g) >= 2 ? K.ACC2 : legOn(K.ACC2, g, ink, 2.2) };
        };
        const SHEET = LIGHT ? mix("#ffffff", K.BG, 0.6) : mix(K.INK, K.BG, 0.93);
        // the owner's reference families (2026-11-29, "sieht sehr sehr nice aus"): clean UI (soft white cards on a light
        // canvas, black grotesk, one red word) and cinematic gradient (cream -> coral, deep red -> black, a highlight box)
        const CARD = LIGHT ? "#ffffff" : "#17161C";
        const CHIP = LIGHT ? "#0E0F14" : "#ffffff";
        const HL = FI === "cine" ? "#ECC86C" : /^#[0-9a-f]{6}$/i.test(V.hl || "") ? V.hl : "#FFB547";
        const REF = FI === "soft" || FI === "cine";
        // archetypes that draw their own cards / chips stand on the canvas; the others get one white card (soft)
        const OWN_CARDS = ["versus", "receipt", "pricetag", "notif", "chat", "search", "terminal", "cards", "polaroid", "sticky", "flow", "beforeafter", "statgrid", "toggle", "profile", "pill", "browser", "mosaic", "bignum", "photoline", "checklist", "ticker", "mappin"];
        const BOXCARD = FI === "soft" && !OWN_CARDS.includes(A);
        const CINE_G = LIGHT ? "#ECDACA" : "#1C0B08";
        const GROUND = FI === "paper" ? SHEET : FI === "brutal" ? K.BG : FI === "glass" ? mix(K.INK, K.BG2, 0.09) : FI === "soft" ? (BOXCARD ? CARD : LIGHT ? "#F8F8FA" : K.BG2) : FI === "cine" ? CINE_G : FI === "lineart" ? "#241E19" : FI === "editorial" ? "#FBF8F2" : FI === "collage" ? "#F4EDDC" : FI === "swiss" ? (LIGHT ? "#F7F7F7" : "#141414") : FI === "glass3d" ? "#1A2240" : K.BG2;
        const T = tok(GROUND);
        // ---- the composition: the box everything is laid into (fractions of W / H), always inside the TikTok-safe area
        // (text 10-90 % of the width, clear of the right-side buttons below 45 % and of the caption band below 78 %)
        const BOXES = { center: [0.13, 0.25, 0.73, 0.44, 0.5], top: [0.125, 0.11, 0.735, 0.42, 0], left: [0.115, 0.21, 0.63, 0.5, 0], split: [0.13, 0.33, 0.73, 0.39, 0.5], tilt: [0.15, 0.25, 0.68, 0.44, 0], low: [0.125, 0.41, 0.715, 0.33, 0.5], hero: [0.12, 0.18, 0.74, 0.54, 0.5], band: [0.13, 0.37, 0.73, 0.27, 0], upper: [0.16, 0.13, 0.68, 0.36, 0.5], offset: [0.22, 0.27, 0.6, 0.44, 0] };
        const B = BOXES[CO] || BOXES.center;
        const bx = B[0] * W, by = B[1] * H, bw = B[2] * W, bh = B[3] * H, AX = B[4];
        const bp = K.bp;
        // ---- stage decor of the finish (behind the box)
        const deco = K.mk("div", "ml-deco", bp);
        deco.style.cssText = "position:absolute;inset:0;pointer-events:none";
        deco.setAttribute("data-deco", "1");
        const G = K.mk("div", "ml-g", bp);
        G.style.cssText = "position:absolute;left:" + bx + "px;top:" + by + "px;width:" + bw + "px;height:" + bh + "px;isolation:isolate";
        if (CO === "tilt") G.style.transform = "rotate(-3deg)";
        G.setAttribute("data-plate", GROUND);
        const px = (v) => v.toFixed(1) + "px";
        const hexA = (c, a) => { const n = parseInt(c.slice(1), 16); return "rgba(" + ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")"; };
        const plate = (x, y, w, h, css) => { const e = K.mk("div", "", deco); e.style.cssText = "position:absolute;left:" + px(x) + ";top:" + px(y) + ";width:" + px(w) + ";height:" + px(h) + ";" + (css || ""); return e; };
        const pad = 4.5 * U;
        // plates that frame the graphic live inside the box (they scale with it) and hug the content after the fit
        const hugs = [];
        const hug = (css, k) => { const e = document.createElement("div"); e.className = "ml-hug"; e.style.cssText = "position:absolute;z-index:-1;pointer-events:none;" + css; G.insertBefore(e, G.firstChild); e.mlPad = (k ?? 1) * pad; hugs.push(e); return e; };
        if (FI === "paper") {
          const p = hug("background:" + SHEET + ";border-radius:" + px(0.5 * U) + ";box-shadow:0 " + px(0.3 * U) + " " + px(0.6 * U) + " rgba(0,0,0,.22),0 " + px(1.4 * U) + " " + px(3 * U) + " rgba(0,0,0,.24)");
          p.style.transform = "rotate(" + ((rr() - 0.5) * 1.6).toFixed(2) + "deg)";
          p.style.backgroundImage = "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='200' height='200'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' seed='3'/><feColorMatrix type='saturate' values='0'/><feComponentTransfer><feFuncA type='table' tableValues='0 0.08'/></feComponentTransfer></filter><rect width='200' height='200' filter='url(%23n)'/></svg>\")";
          const tape = document.createElement("div"); tape.style.cssText = "position:absolute;left:38%;width:24%;top:" + px(-1.4 * U) + ";height:" + px(2.8 * U) + ";background:" + hexA(K.ACC2, 0.45) + ";transform:rotate(-2deg)"; p.appendChild(tape);
        } else if (FI === "glass") {
          plate(bx - bw * 0.1, by - bh * 0.08, bw * 0.6, bw * 0.6, "border-radius:50%;background:radial-gradient(circle," + hexA(K.ACC, 0.42) + " 0%," + hexA(K.ACC, 0) + " 70%)");
          plate(bx + bw * 0.55, by + bh * 0.55, bw * 0.55, bw * 0.55, "border-radius:50%;background:radial-gradient(circle," + hexA(K.ACC2, 0.34) + " 0%," + hexA(K.ACC2, 0) + " 70%)");
          const g = hug("border-radius:" + px(3 * U) + ";background:" + hexA(GROUND, 0.82) + ";border:1px solid " + hexA(K.INK, 0.22) + ";box-shadow:inset 0 1px 0 " + hexA(K.INK, 0.28) + ",0 " + px(0.4 * U) + " " + px(1 * U) + " rgba(0,0,0,.18),0 " + px(2 * U) + " " + px(4 * U) + " rgba(0,0,0,.22);backdrop-filter:blur(" + px(1.6 * U) + ")");
        } else if (FI === "neon") {
          const fl = K.svg(deco);
          const y0 = 0.8 * H, cx = W / 2;
          for (let k = 0; k <= 12; k++) K.s("path", { d: "M" + (cx + (k - 6) * W * 0.03).toFixed(1) + " " + y0 + " L" + (cx + (k - 6) * W * 0.2).toFixed(1) + " " + H, stroke: mix(K.ACC, K.BG, 0.3), "stroke-width": 0.12, fill: "none" }, fl);
          for (let k = 0; k < 6; k++) { const y = y0 + (H - y0) * Math.pow(k / 6, 1.8); K.s("path", { d: "M0 " + y.toFixed(1) + " H" + W, stroke: mix(K.ACC, K.BG, 0.3), "stroke-width": 0.12, fill: "none" }, fl); }
          K.s("path", { d: "M0 " + y0 + " H" + W, stroke: mix(K.ACC, K.BG, 0.6), "stroke-width": 0.2, fill: "none", filter: fl.glow }, fl);
        } else if (FI === "halftone") {
          plate(W * 0.52, H * 0.04, W * 0.62, W * 0.62, "border-radius:50%;background-image:radial-gradient(" + hexA(K.ACC, 0.55) + " 32%,transparent 36%);background-size:" + px(1.6 * U) + " " + px(1.6 * U) + ";-webkit-mask-image:radial-gradient(circle,#000 0%,transparent 68%);mask-image:radial-gradient(circle,#000 0%,transparent 68%)");
          plate(-W * 0.2, H * 0.62, W * 0.55, W * 0.55, "border-radius:50%;background-image:radial-gradient(" + hexA(K.INK, 0.22) + " 30%,transparent 34%);background-size:" + px(1.2 * U) + " " + px(1.2 * U) + ";-webkit-mask-image:radial-gradient(circle,#000 0%,transparent 66%);mask-image:radial-gradient(circle,#000 0%,transparent 66%)");
        } else if (FI === "duotone") {
          plate(-W * 0.3, -H * 0.05, W * 0.95, H * 0.5, "background:" + mix(K.ACC, K.BG, 0.1) + ";transform:rotate(-14deg);transform-origin:0 0");
          plate(W * 0.62, H * 0.58, W * 0.6, H * 0.3, "background:" + mix(K.ACC2, K.BG, 0.08) + ";transform:rotate(-14deg)");
        } else if (FI === "extruded") {
          const d1 = mix(K.ACC, K.BG, 0.28), d2 = mix(K.ACC, K.BG, 0.14);
          hug("background:" + mix(K.INK, K.BG, 0.05) + ";border-radius:" + px(1.2 * U) + ";box-shadow:0 " + px(0.7 * U) + " 0 " + d1 + ",0 " + px(1.4 * U) + " 0 " + d2 + ",0 " + px(3 * U) + " " + px(3 * U) + " rgba(0,0,0,.25)");
        } else if (FI === "brutal") {
          const g = hug("background:" + K.BG + ";border:" + px(0.55 * U) + " solid " + K.INK + ";box-shadow:" + px(1.3 * U) + " " + px(1.3 * U) + " 0 " + K.ACC, 0.8);
          const bar = document.createElement("div"); bar.style.cssText = "position:absolute;left:" + px(-0.55 * U) + ";top:" + px(-3.7 * U) + ";width:34%;height:" + px(3.2 * U) + ";background:" + K.INK; g.appendChild(bar);
        } else if (FI === "soft") {
          // canvas: vertical cool-grey gradient with a white glow behind the object (STYLE-SPEC 1.1)
          K.root.style.background = LIGHT ? "radial-gradient(ellipse 70% 40% at 50% " + ((B[1] + B[3] / 2) * 100).toFixed(0) + "%,rgba(255,255,255,.9) 0%,rgba(255,255,255,0) 70%),linear-gradient(180deg,#FBFBFB 0%,#F4F4F7 60%,#E3E4EB 100%)" : "linear-gradient(180deg,#131217 0%,#0B0B0B 100%)";
          if (BOXCARD) { const c = hug("background:" + CARD + ";border-radius:" + px(3 * U) + ";box-shadow:inset 0 0 0 1px rgba(0,0,0,.04),0 " + px(0.1 * U) + " " + px(0.2 * U) + " rgba(15,17,30,.06),0 " + px(0.55 * U) + " " + px(1.3 * U) + " rgba(15,17,30,.08),0 " + px(2.2 * U) + " " + px(4.4 * U) + " rgba(15,17,30," + (LIGHT ? 0.1 : 0.5) + ")"); c.style.transform = "rotate(" + (-1.5 + rr() * 3).toFixed(2) + "deg)"; }
        } else if (FI === "cine") {
          // V4 gradients: peach "resolution" state or red-black "tension" state, the blobs drift slowly (STYLE-SPEC C48)
          const gr = plate(-W * 0.05, -H * 0.05, W * 1.1, H * 1.1, "background:" + (LIGHT ? "radial-gradient(ellipse 60% 45% at 72% 10%,#F3C9AD 0%,rgba(243,201,173,0) 100%),radial-gradient(ellipse 55% 40% at 8% 92%,#D1D9E3 0%,rgba(209,217,227,0) 100%),linear-gradient(160deg,#DADBDE 0%,#ECDACA 42%,#E5DBD5 70%,#F1EBE1 100%)" : "radial-gradient(ellipse 60% 45% at 0% 100%,#C93D17 0%,#A03114 22%,rgba(160,49,20,0) 70%),radial-gradient(ellipse 55% 40% at 100% 0%,#7B1711 0%,rgba(123,23,17,0) 100%),radial-gradient(ellipse 35% 30% at 0% 45%,#73220F 0%,rgba(115,34,15,0) 100%),linear-gradient(135deg,#280D08 0%,#0F0807 45%,#0F0807 100%)"));
          tl.fromTo(gr, { x: 0, y: 0 }, { x: -0.8 * U, y: 0.5 * U, duration: DUR, ease: "none" }, 0);
        } else if (FI === "outline") {
          hug("border:" + px(0.2 * U) + " dashed " + K.INK40 + ";border-radius:" + px(0.8 * U));
        } else if (FI === "editorial") {
          // magazine page: warm paper, a big colour block, column rules, a folio line
          K.root.style.background = "#F3EFE7";
          plate(0, 0.06 * H, W * 0.62, H * 0.5, "background:" + K.ACC + ";transform:translateX(" + (rr() < 0.5 ? -8 : 46) + "%)");
          plate(0.06 * W, 0.045 * H, 0.88 * W, 2, "background:#111111");
          plate(0.06 * W, 0.955 * H, 0.88 * W, 1, "background:#111111");
          [0.33, 0.66].forEach((x) => plate(x * W, 0.08 * H, 1, 0.86 * H, "background:rgba(17,17,17,.12)"));
          hug("background:#FBF8F2;box-shadow:0 " + px(0.3 * U) + " " + px(0.8 * U) + " rgba(0,0,0,.12),0 " + px(1.6 * U) + " " + px(3.2 * U) + " rgba(0,0,0,.14)");
        } else if (FI === "collage") {
          // tactile collage: kraft paper, a torn sheet, tape, a second scrap behind
          K.root.style.background = "radial-gradient(ellipse 90% 70% at 50% 40%,#D8C7A3 0%,#CDB892 60%,#B9A27A 100%)";
          const torn = "polygon(" + Array.from({ length: 24 }, (_, k) => (k * 100 / 23).toFixed(1) + "% " + (rr() * 2.5).toFixed(1) + "%").join(",") + "," + Array.from({ length: 24 }, (_, k) => (100 - k * 100 / 23).toFixed(1) + "% " + (97.5 + rr() * 2.5).toFixed(1) + "%").join(",") + ")";
          plate(0.08 * W, 0.2 * H, 0.7 * W, 0.5 * H, "background:#E9DFC8;transform:rotate(4deg);clip-path:" + torn + ";box-shadow:0 4px 10px rgba(0,0,0,.2)");
          const sh = hug("background:#F4EDDC;clip-path:" + torn + ";filter:drop-shadow(0 " + px(0.4 * U) + " " + px(0.8 * U) + " rgba(0,0,0,.25))");
          sh.style.transform = "rotate(" + ((rr() - 0.5) * 3).toFixed(2) + "deg)";
          [[30, -1.5, -4], [72, -1.5, 5]].forEach(([l, t, r]) => { const tp = document.createElement("div"); tp.style.cssText = "position:absolute;left:" + l + "%;top:" + px(t * U) + ";width:" + px(12 * U) + ";height:" + px(3.4 * U) + ";background:rgba(240,226,170,.75);transform:rotate(" + r + "deg);box-shadow:0 1px 2px rgba(0,0,0,.15)"; sh.appendChild(tp); });
        } else if (FI === "swiss") {
          // swiss grid: hard black/white, a 12-column grid, one red bar, the index number huge in the corner
          K.root.style.background = LIGHT ? "#EDEDED" : "#0A0A0A";
          for (let k = 1; k < 12; k++) plate((k / 12) * W, 0, 1, H, "background:" + (LIGHT ? "rgba(0,0,0,.07)" : "rgba(255,255,255,.07)"));
          plate(0.06 * W, 0.06 * H, 0.88 * W, 0.9 * U, "background:" + K.INK);
          plate(0.06 * W, 0.06 * H + 1.6 * U, 0.2 * W, 0.9 * U, "background:" + K.ACC);
          hug("background:" + (LIGHT ? "#F7F7F7" : "#141414") + ";border:" + px(0.5 * U) + " solid " + K.INK, 0.7);
        } else if (FI === "glass3d") {
          // glossy depth: a night-blue room with two coloured lights, the graphic on a glass slab tilted in 3D
          K.root.style.background = "radial-gradient(ellipse 70% 50% at 50% 40%,#1A2350 0%,#0B1020 70%)";
          plate(-0.2 * W, 0.08 * H, 0.9 * W, 0.9 * W, "border-radius:50%;background:radial-gradient(circle," + hexA(K.ACC, 0.55) + " 0%," + hexA(K.ACC, 0) + " 70%)");
          plate(0.4 * W, 0.5 * H, 0.9 * W, 0.9 * W, "border-radius:50%;background:radial-gradient(circle," + hexA(K.ACC2, 0.45) + " 0%," + hexA(K.ACC2, 0) + " 70%)");
          plate(0, 0.78 * H, W, 0.22 * H, "background:linear-gradient(180deg,rgba(255,255,255,0),rgba(143,176,255,.06));border-top:1px solid rgba(143,176,255,.18)");
          hug("border-radius:" + px(3.4 * U) + ";background:linear-gradient(150deg,rgba(255,255,255,.16),rgba(255,255,255,.04));border:1px solid rgba(255,255,255,.28);box-shadow:inset 0 1px 0 rgba(255,255,255,.45),0 " + px(1 * U) + " " + px(2 * U) + " rgba(0,0,0,.35),0 " + px(3.4 * U) + " " + px(6 * U) + " rgba(0,0,0,.4);backdrop-filter:blur(" + px(1.4 * U) + ")");
          gsap.set(G, { rotationX: 8, rotationY: -6, transformPerspective: 1.6 * H });
        } else if (FI === "lineart") {
          // the owner's dark warm line-art reference (2026-11-29): dark brown stage, soft vignette, warm bokeh
          K.root.style.background = "radial-gradient(ellipse 80% 60% at 50% 45%,#2A231D 0%,#1E1915 55%,#120F0C 100%)";
          [[0.12, 0.16, 9], [0.82, 0.24, 6], [0.2, 0.83, 7], [0.78, 0.76, 11], [0.55, 0.08, 4], [0.9, 0.55, 5]].forEach(([x, y, r], k) => plate(x * W - r * U, y * H - r * U, 2 * r * U, 2 * r * U, "border-radius:50%;background:radial-gradient(circle," + hexA(k % 2 ? K.ACC : K.INK, k % 2 ? 0.16 : 0.07) + " 0%," + hexA(K.ACC, 0) + " 70%)"));
        }
        // ---- composition extras: a header band (split), a ghost word (low), a margin rule (left/top), a slanted rule (tilt)
        const heroText = S.value != null ? K.fmt(S.value, dec) + (inlineUnit ? S.unit : "") : (S.word || (S.phrase.split(" ").sort((a, b) => b.length - a.length)[0] || S.items[0] || ""));
        let LAB = S.label;
        const compEls = [];
        if (CO === "split") {
          const sv = K.svg(deco);
          const ry = 0.285 * H;
          const ln = K.s("path", { d: "M" + bx + " " + ry + " H" + (bx + bw), stroke: K.INK40, "stroke-width": 0.18, fill: "none" }, sv);
          const ac = K.s("path", { d: "M" + bx + " " + ry + " H" + (bx + bw * 0.22), stroke: K.ACC, "stroke-width": 0.6, fill: "none" }, sv);
          compEls.push(["shape", ln], ["shape", ac]);
          if (LAB) { compEls.push(["text", K.text(LAB, "dk-d", { size: 6.6, max: 0.72, x: bx, ax: 0, y: ry - 2.2 * U, ay: 1, color: K.INK, lines: 2 })]); LAB = ""; }
        } else if (CO === "low" && heroText && false) {
        } else if (CO === "left" || CO === "top") {
          const e = plate(bx - 2.6 * U, by, 0.7 * U, CO === "top" ? bh * 0.3 : bh, "background:" + K.ACC);
          compEls.push(["mark", e]);
        } else if (CO === "band") {
          const sv = K.svg(deco);
          [by - 3.2 * U, by + bh + 3.2 * U].forEach((y, k) => compEls.push(["shape", K.s("path", { d: "M" + 0.06 * W + " " + y.toFixed(1) + " H" + 0.94 * W, stroke: k ? K.INK25 : K.ACC, "stroke-width": k ? 0.14 : 0.3, fill: "none" }, sv)]));
        } else if (CO === "upper") {
          [0, 1, 2].forEach((k) => compEls.push(["mark", plate(W / 2 - 2.2 * U + k * 2.2 * U - 0.45 * U, by + bh + 5 * U, 0.9 * U, 0.9 * U, "border-radius:50%;background:" + (k === 1 ? K.ACC : K.INK40))]));
        } else if (CO === "offset") {
          compEls.push(["mark", plate(0.17 * W, by, 0.35 * U, bh, "background:" + K.ACC2)]);
          compEls.push(["mark", plate(0.17 * W - 1 * U, by, 2.35 * U, 0.35 * U, "background:" + K.ACC2)]);
        } else if (CO === "tilt") {
          const e = plate(bx - 2 * U, by + bh + 4 * U, bw * 0.5, 0.5 * U, "background:" + K.ACC2 + ";transform:rotate(-3deg)");
          compEls.push(["mark", e]);
        }
        // ---- motion grammars: how every part enters, how the data moves
        const G3 = (e) => e instanceof SVGElement;
        // ---- the shared motion module (owner 2026-11-29: the naviou references are THE motion reference for every family,
        // STYLE-SPEC 1.4 / T1-T12 / C01-C55): entrances 9-12 frames, strong ease-out (expo / quart, cubic-bezier
        // .16,1,.3,1), blur only in the first frames of an entrance, 3-9 frame staggers; the presets differ in WHAT moves
        // (position, rotation, mask, depth, characters), never in sloppiness. `ease` is the data drive (counters, fills).
        const EX = "expo.out", Q4 = "power4.out";
        const blurIn = (n) => K.blur(n);
        const GR = {
          slam: { ease: EX, gap: 0.8, box: (e, at) => tl.fromTo(e, { opacity: 0, scale: 1.22, filter: blurIn(0.8) }, { opacity: 1, scale: 1, filter: "blur(0px)", duration: 8 * F, ease: EX }, at), punch: 0.035 },
          wipe: { ease: "power3.inOut", gap: 1.1, box: (e, at) => (G3(e) ? tl.fromTo(e, { scaleX: 0, transformOrigin: "0% 50%" }, { scaleX: 1, duration: 10 * F, ease: EX }, at) : tl.fromTo(e, { clipPath: "inset(-20% 100% -20% -20%)" }, { clipPath: "inset(-20% -20% -20% -20%)", duration: 10 * F, ease: EX }, at)) },
          draw: { ease: EX, gap: 1.1, slow: 1.5, box: (e, at) => tl.fromTo(e, { opacity: 0, y: 1 * U, filter: blurIn(0.5) }, { opacity: 1, y: 0, filter: "blur(0px)", duration: 9 * F, ease: EX }, at) },
          flap: { ease: "steps(16)", gap: 0.9, chars: "flap", box: (e, at) => (G3(e) ? tl.fromTo(e, { scaleY: 0, transformOrigin: "50% 0%" }, { scaleY: 1, duration: 9 * F, ease: EX }, at) : tl.fromTo(e, { rotationX: -80, opacity: 0, transformPerspective: 40 * U, transformOrigin: "50% 0%" }, { rotationX: 0, opacity: 1, duration: 10 * F, ease: EX }, at)) },
          type: { ease: "steps(12)", gap: 1.3, chars: "type", box: (e, at) => tl.fromTo(e, { opacity: 0 }, { opacity: 1, duration: F, ease: "steps(1)" }, at) },
          elastic: { ease: "back.out(1.4)", gap: 1, box: (e, at) => tl.fromTo(e, { opacity: 0, scale: 0.6, filter: blurIn(0.6) }, { opacity: 1, scale: 1, filter: "blur(0px)", duration: 12 * F, ease: "back.out(1.6)" }, at) },
          flip: { ease: EX, gap: 1, box: (e, at) => (G3(e) ? tl.fromTo(e, { scaleX: 0, transformOrigin: "50% 50%" }, { scaleX: 1, duration: 11 * F, ease: EX }, at) : tl.fromTo(e, { rotationY: 60, opacity: 0, transformPerspective: 50 * U, filter: blurIn(0.5) }, { rotationY: 0, opacity: 1, filter: "blur(0px)", duration: 11 * F, ease: EX }, at)) },
          slide: { ease: Q4, gap: 1, box: (e, at, i) => tl.fromTo(e, { x: (i % 2 ? 1 : -1) * 18 * U, opacity: 0, filter: blurIn(0.9) }, { x: 0, opacity: 1, filter: "blur(0px)", duration: 10 * F, ease: EX }, at) },
          scramble: { ease: "power2.out", gap: 1, chars: "scramble", box: (e, at) => tl.fromTo(e, { opacity: 0 }, { opacity: 1, duration: 4 * F, ease: "none" }, at) },
          domino: { ease: EX, gap: 0.7, box: (e, at) => tl.fromTo(e, { rotation: -24, opacity: 0, transformOrigin: "0% 100%", filter: blurIn(0.5) }, { rotation: 0, opacity: 1, filter: "blur(0px)", duration: 11 * F, ease: EX }, at) },
          liquid: { ease: "power3.inOut", gap: 1.1, box: (e, at) => (G3(e) ? tl.fromTo(e, { scaleY: 0, transformOrigin: "50% 100%" }, { scaleY: 1, duration: 12 * F, ease: EX }, at) : tl.fromTo(e, { clipPath: "inset(100% -20% -20% -20%)" }, { clipPath: "inset(-20% -20% -20% -20%)", duration: 12 * F, ease: EX }, at)) },
          assemble: { ease: EX, gap: 0.6, box: (e, at) => { const a = rr() * 6.283; tl.fromTo(e, { x: Math.cos(a) * 7 * U, y: Math.sin(a) * 7 * U, rotation: (rr() - 0.5) * 16, scale: 0.88, opacity: 0, filter: blurIn(0.6) }, { x: 0, y: 0, rotation: 0, scale: 1, opacity: 1, filter: "blur(0px)", duration: 12 * F, ease: EX }, at); } },
          rotate: { ease: EX, gap: 1, box: (e, at) => tl.fromTo(e, { rotation: -8, xPercent: G3(e) ? 0 : -6, opacity: 0, filter: blurIn(0.6), transformOrigin: "0% 50%" }, { rotation: 0, xPercent: 0, opacity: 1, filter: "blur(0px)", duration: 10 * F, ease: EX }, at) },
          zoom: { ease: EX, gap: 1, box: (e, at) => tl.fromTo(e, { scale: 1.14, opacity: 0, filter: blurIn(0.9) }, { scale: 1, opacity: 1, filter: "blur(0px)", duration: 9 * F, ease: EX }, at) },
          path: { ease: "power3.inOut", gap: 1.1, box: (e, at, i) => { const s = i % 2 ? 1 : -1; tl.fromTo(e, { x: s * 14 * U, opacity: 0 }, { x: 0, opacity: 1, duration: 12 * F, ease: "power3.out" }, at); tl.fromTo(e, { y: 8 * U }, { y: 0, duration: 12 * F, ease: "power2.in" }, at); } },
          rise: { ease: EX, gap: 1, box: (e, at) => (G3(e) ? tl.fromTo(e, { opacity: 0, y: 3 * U }, { opacity: 1, y: 0, duration: 9 * F, ease: EX }, at) : tl.fromTo(e, { opacity: 0, yPercent: 40, rotationX: 50, transformPerspective: 60 * U, transformOrigin: "50% 100%", filter: blurIn(0.7) }, { opacity: 1, yPercent: 0, rotationX: 0, filter: "blur(0px)", duration: 10 * F, ease: EX }, at)) },
        };
        Object.assign(GR, {
          whip: { ease: EX, gap: 1, box: (e, at) => (G3(e) ? tl.fromTo(e, { x: 14 * U, opacity: 0 }, { x: 0, opacity: 1, duration: 11 * F, ease: EX }, at) : tl.fromTo(e, { x: 0.3 * W, scaleX: 1.12, opacity: 0, filter: K.blur(1.4) }, { x: 0, scaleX: 1, opacity: 1, filter: "blur(0px)", duration: 11 * F, ease: EX }, at)) },
          blurin: { ease: EX, gap: 1, box: (e, at) => tl.fromTo(e, { scale: 1.06, opacity: 0, filter: K.blur(1) }, { scale: 1, opacity: 1, filter: "blur(0px)", duration: 9 * F, ease: EX }, at) },
          cursor: { ease: EX, gap: 1.2, chars: "cursor", box: (e, at) => tl.fromTo(e, { opacity: 0, filter: K.blur(0.8) }, { opacity: 1, filter: "blur(0px)", duration: 7 * F, ease: EX }, at) },
          drop: { ease: "power3.out", gap: 0.8, box: (e, at) => tl.fromTo(e, { yPercent: G3(e) ? 0 : -30, y: G3(e) ? -6 * U : 0, rotation: -12, opacity: 0 }, { yPercent: 0, y: 0, rotation: 0, opacity: 1, duration: 9 * F, ease: "power3.out" }, at) },
        });
        const M = GR[MO] || GR.rise;
        const clamp1 = (p) => Math.min(1, Math.max(0, p));
        // character effects of the text grammars (split-flap, typewriter, scramble), plain-text elements only
        const GLYPH = "ABCDEFGHKMNPRSTUVWXYZ0123456789#%&";
        const chars = (e, at) => {
          if (!M.chars || e.children.length || !e.textContent.trim()) return;
          if (M.chars === "cursor") {
            // STYLE-SPEC C01: per word a block at the caret, then the word from blur to sharp
            const ws = e.textContent.split(/(\s+)/);
            const blkC = K.cr("#000000", T.g) > K.cr("#ffffff", T.g) ? "#0E0F14" : "#ffffff";
            e.innerHTML = ws.map((w) => (/^\s+$/.test(w) ? " " : w ? '<span class="ml-w" style="display:inline-block;position:relative">' + esc(w) + '<i class="ml-k" style="position:absolute;left:0;top:28%;width:100%;height:45%;background:' + blkC + '"></i></span>' : "")).join("");
            [...e.querySelectorAll(".ml-w")].forEach((w, k) => {
              const t = at + k * 5 * F, blk = w.querySelector(".ml-k");
              tl.fromTo(blk, { opacity: 0 }, { opacity: 1, duration: F, ease: "steps(1)" }, Math.max(0, t - 2 * F));
              tl.to(blk, { opacity: 0, filter: K.blur(0.6), duration: 4 * F, ease: "power1.out" }, t + F);
              tl.fromTo(w, { opacity: 0, filter: K.blur(0.7), scaleX: 1.15, letterSpacing: "0.04em", transformOrigin: "0% 50%" }, { opacity: 1, filter: "blur(0px)", scaleX: 1, letterSpacing: "0em", duration: 8 * F, ease: EX }, t);
            });
            return;
          }
          const txt = e.textContent;
          // the letters of a word stay together (inline-block letters allowed a line break inside a word: "Job i / st")
          // 1.7.3 (5 fps check): the space between words stays breakable; a no-break space ran one line out of the frame
          e.innerHTML = txt.split(/( )/).map((w) => (w === " " ? '<span class="ml-c"> </span>' : '<span style="white-space:nowrap">' + [...w].map((c) => '<span class="ml-c">' + esc(c) + "</span>").join("") + "</span>")).join("");
          const cs = [...e.querySelectorAll(".ml-c")];
          const step = Math.min(2.2 * F, 0.9 / Math.max(1, cs.length));
          if (M.chars === "type") cs.forEach((c, k) => tl.fromTo(c, { opacity: 0 }, { opacity: 1, duration: F * 0.5, ease: "steps(1)" }, at + k * step));
          else if (M.chars === "flap") { cs.forEach((c) => (c.style.display = "inline-block")); tl.fromTo(cs, { rotationX: -90, transformPerspective: 20 * U, transformOrigin: "50% 50%" }, { rotationX: 0, duration: 4 * F, ease: "back.out(2)", stagger: 0.9 * F }, at); }
          else if (M.chars === "scramble") {
            const p = { v: 0 }, n = cs.length, orig = [...txt];
            // owner review 2026-11-29: never a string of non-words; the letters arrive in order, only the two at the front
            // flicker, the rest is not shown yet; the end is exactly the input
            tl.fromTo(p, { v: 0 }, { v: 1, duration: Math.min(0.6, (6 + n * 1.2) * F), ease: "none", immediateRender: true, onUpdate: () => { const done = Math.floor(p.v * (n + 1)); cs.forEach((c, k) => { if (orig[k] === " ") { c.style.opacity = k < done ? "1" : "0"; return; } if (k < done) { c.textContent = orig[k]; c.style.opacity = "1"; } else if (k < done + 2 && p.v < 1) { c.textContent = GLYPH[(Math.floor(p.v * 37) * 7 + k * 13) % GLYPH.length]; c.style.opacity = "0.55"; } else { c.textContent = orig[k]; c.style.opacity = "0"; } }); }, onComplete: () => cs.forEach((c, k) => { c.textContent = orig[k]; c.style.opacity = "1"; }) }, at);
          }
        };
        const parts = [];
        // every part of the graphic enters at `at` through the grammar; texts get the character effect too
        const beat = (e, at, i, kind) => {
          if (!e) return e;
          parts.push(e);
          const isText = kind === "text" || kind === "hero";
          if (kind === "line" && G3(e) && e.getAttribute("fill") === "none") { K.draw(e, at, Math.round((M.slow || 1) * 12)); return e; }
          M.box(e, at, i || 0);
          if (isText) chars(e, at + 2 * F);
          return e;
        };
        // the data drive: a 0..1 progress with the grammar's ease (numbers never shown beyond their value)
        const drive = (fn, at, dur) => { const p = { v: 0 }; fn(0); tl.fromTo(p, { v: 0 }, { v: 1, duration: dur, ease: M.ease, immediateRender: false, onUpdate: () => fn(p.v) }, at); };
        // a counted number in an element made by numText (span .ml-v); scramble resolves the digits left to right
        const countIn = (el, at, dur) => {
          // the kit re-lays the text out when the fonts arrive (innerHTML restored): the number span is looked up each time
          const v = () => el.querySelector(".ml-v");
          if (!v() || S.value == null) return;
          const fin = K.fmt(S.value, dec);
          if (M.chars === "scramble") {
            const p = { v: 0 };
            // digits settle left to right; the pending ones roll only in the digit right after the settled part
            tl.fromTo(p, { v: 0 }, { v: 1, duration: dur, ease: "none", immediateRender: false, onUpdate: () => { const e = v(); if (!e) return; const done = Math.floor(p.v * (fin.length + 1)); e.textContent = [...fin].map((c, k) => (!/\d/.test(c) || k < done ? c : k === done && p.v < 1 ? String((Math.floor(p.v * 41) + k * 7) % 10) : "0")).join(""); }, onComplete: () => { const e = v(); if (e) e.textContent = fin; } }, at);
          } else drive((p) => { const e = v(); if (e) e.textContent = K.fmt(S.value * clamp1(p), dec); }, at, dur);
        };
        const unitHtml = (col) => (inlineUnit ? '<span style="color:' + col + ';font-size:0.56em;margin-left:0.08em">' + esc(S.unit) + "</span>" : "");
        const numHtml = (v, col) => '<span class="ml-v">' + K.fmt(v, dec) + "</span>" + unitHtml(col || T.acc);
        // ---- type helpers inside the box (sizes in U, widths as a share of the box)
        const X0 = AX === 0 ? 0 : bw / 2;
        // 1.7.2: every text 1.35x larger (readable on a phone with short real text); the fit and the checks keep it in frame
        const TXT = ["counter", "gauge", "ring", "bars", "line", "area", "dotmatrix", "bignum", "pricetag", "wordstack", "question", "quote", "ticker"].includes(A) ? 1.25 : 1.85;
        const tx = (s, cls, p) => { p = p || {}; if (typeof p.size === "number") p = Object.assign({}, p, { size: p.size * TXT }); const e = K.text(s, cls, Object.assign({ ax: AX, lines: 1 }, p, { par: p.par || G, max: ((p.mw ?? 1) * bw) / W, x: p.x ?? X0 })); if (p.color) e.style.color = p.color; return e; };
        const cap = (s, p) => { const e = tx(s, "dk-b dk-cap", Object.assign({ size: REF ? 1.9 : 2.2, color: T.sub, mw: 0.9 }, p)); if (REF) { e.style.letterSpacing = "0.12em"; e.style.paddingLeft = "0.9em"; e.style.backgroundImage = "radial-gradient(circle at 0.25em 50%," + K.ACC + " 0.2em,transparent 0.24em)"; } return e; };
        const numText = (p) => tx(numHtml(0, p.ucol), "dk-d dk-num", Object.assign({ html: true, lock: numHtml(S.value, p.ucol), color: T.ink }, p));
        const unitWord = (p) => (S.unit && !inlineUnit ? tx(S.unit, "dk-b dk-cap", Object.assign({ size: 2.8, color: T.acc }, p)) : null);
        const box = K.box;
        // ---- svg in the box and the finish's paint per role
        const svg = () => { const e = K.svg(G); e.style.zIndex = 1; return e; };
        let htN = 0;
        const ht = (sv, col) => {
          const id2 = id + "-ht" + htN++;
          const pt = K.s("pattern", { id: id2, width: (1.15 * U).toFixed(2), height: (1.15 * U).toFixed(2), patternUnits: "userSpaceOnUse", patternTransform: "rotate(30)" }, sv.querySelector("defs"));
          K.s("circle", { cx: (0.575 * U).toFixed(2), cy: (0.575 * U).toFixed(2), r: (0.42 * U).toFixed(2), fill: col }, pt);
          return "url(#" + id2 + ")";
        };
        const dsh = (k) => { const d1 = mix(K.ACC, K.BG, 0.45 * k), d2 = mix(K.ACC, K.BG, 0.25 * k); return "drop-shadow(0 " + px(0.45 * U) + " 0 " + d1 + ") drop-shadow(0 " + px(0.9 * U) + " 0 " + d2 + ")"; };
        const paint = (e, role, sv) => {
          const set = (o) => { for (const k in o) { if (o[k] == null) continue; if (k === "stroke-width") { e.setAttribute(k, (o[k] * U * SW).toFixed(2)); e.__mg = 1; } else if (k === "css") e.style.cssText += o[k]; else e.setAttribute(k, o[k]); } return e; };
          const main = role === "main", alt = role === "alt", track = role === "track", line = role === "line";
          const strokeRole = role === "stroke";
          switch (FI) {
            case "outline": return set(main ? { fill: "none", stroke: T.fill, "stroke-width": 0.34 } : alt ? { fill: "none", stroke: T.line, "stroke-width": 0.26 } : track ? { fill: "none", stroke: T.faint, "stroke-width": 0.2, "stroke-dasharray": (0.5 * U) + " " + (0.7 * U) } : strokeRole ? { stroke: T.fill, "stroke-width": 0.34, fill: "none" } : { stroke: T.line, "stroke-width": 0.16, fill: "none" });
            case "glass": return set(main ? { fill: T.fill, "fill-opacity": 0.62, stroke: T.fill, "stroke-width": 0.16 } : alt ? { fill: T.ink, "fill-opacity": 0.16, stroke: T.line, "stroke-width": 0.14 } : track ? { fill: T.ink, "fill-opacity": 0.07 } : strokeRole ? { stroke: T.fill, "stroke-width": 0.4, fill: "none" } : { stroke: T.line, "stroke-width": 0.16, fill: "none" });
            case "neon": return set(main ? { fill: T.fill, "fill-opacity": 0.1, stroke: K.ACC, "stroke-width": 0.42, filter: sv && sv.glow } : alt ? { fill: "none", stroke: K.ACC2, "stroke-width": 0.34, filter: sv && sv.glow } : track ? { fill: "none", stroke: mix(K.ACC, K.BG, 0.25), "stroke-width": 0.2 } : strokeRole ? { stroke: K.ACC, "stroke-width": 0.42, fill: "none", filter: sv && sv.glow } : { stroke: mix(K.ACC2, K.BG, 0.45), "stroke-width": 0.18, fill: "none" });
            case "halftone": return set(main ? { fill: sv ? ht(sv, T.fill) : T.fill, stroke: T.fill, "stroke-width": 0.22 } : alt ? { fill: sv ? ht(sv, T.line) : T.line, stroke: T.line, "stroke-width": 0.16 } : track ? { fill: sv ? ht(sv, T.faint) : T.faint } : strokeRole ? { stroke: T.fill, "stroke-width": 0.4, fill: "none" } : { stroke: T.line, "stroke-width": 0.16, fill: "none" });
            case "duotone": return set(main ? { fill: K.ACC } : alt ? { fill: K.ACC2 } : track ? { fill: mix(K.ACC, GROUND, 0.2) } : strokeRole ? { stroke: K.ACC2, "stroke-width": 0.45, fill: "none" } : { stroke: mix(K.ACC, GROUND, 0.5), "stroke-width": 0.18, fill: "none" });
            case "extruded": return set(main ? { fill: T.fill, css: "filter:" + dsh(1) } : alt ? { fill: mix(T.ink, GROUND, 0.4), css: "filter:" + dsh(0.6) } : track ? { fill: T.faint } : strokeRole ? { stroke: T.fill, "stroke-width": 0.5, fill: "none", css: "filter:" + dsh(1) } : { stroke: T.line, "stroke-width": 0.18, fill: "none" });
            case "brutal": return set(main ? { fill: K.ACC, stroke: K.INK, "stroke-width": 0.45 } : alt ? { fill: K.BG2, stroke: K.INK, "stroke-width": 0.45 } : track ? { fill: "none", stroke: K.INK, "stroke-width": 0.3 } : strokeRole ? { stroke: K.INK, "stroke-width": 0.6, fill: "none" } : { stroke: K.INK, "stroke-width": 0.28, fill: "none" });
            case "editorial": return set(main ? { fill: K.ACC } : alt ? { fill: "#111111" } : track ? { fill: "rgba(17,17,17,.1)" } : strokeRole ? { stroke: K.ACC, "stroke-width": 0.6, fill: "none" } : { stroke: "#111111", "stroke-width": 0.16, fill: "none" });
            case "collage": return set(main ? { fill: K.ACC, css: "filter:drop-shadow(0 2px 2px rgba(0,0,0,.25))" } : alt ? { fill: "#2B2A26", "fill-opacity": 0.8 } : track ? { fill: "rgba(26,23,18,.12)" } : strokeRole ? { stroke: K.ACC, "stroke-width": 0.55, fill: "none", "stroke-linecap": "round" } : { stroke: "#1A1712", "stroke-width": 0.2, fill: "none" });
            case "swiss": return set(main ? { fill: K.ACC } : alt ? { fill: K.INK } : track ? { fill: "none", stroke: K.INK, "stroke-width": 0.25 } : strokeRole ? { stroke: K.INK, "stroke-width": 0.7, fill: "none" } : { stroke: K.INK, "stroke-width": 0.25, fill: "none" });
            case "glass3d": return set(main ? { fill: K.ACC, "fill-opacity": 0.85, stroke: "#FFFFFF", "stroke-width": 0.14, css: "filter:drop-shadow(0 0 " + px(1 * U) + " " + hexA(K.ACC, 0.6) + ")" } : alt ? { fill: "#FFFFFF", "fill-opacity": 0.18, stroke: "#FFFFFF", "stroke-width": 0.12 } : track ? { fill: "#FFFFFF", "fill-opacity": 0.06 } : strokeRole ? { stroke: K.ACC, "stroke-width": 0.45, fill: "none", css: "filter:drop-shadow(0 0 " + px(0.8 * U) + " " + hexA(K.ACC, 0.7) + ")" } : { stroke: "rgba(255,255,255,.35)", "stroke-width": 0.14, fill: "none" });
            case "lineart": return set(main ? { fill: "none", stroke: K.INK, "stroke-width": 0.24 } : alt ? { fill: "none", stroke: mix(K.INK, K.BG, 0.55), "stroke-width": 0.2 } : track ? { fill: "none", stroke: mix(K.INK, K.BG, 0.22), "stroke-width": 0.16 } : strokeRole ? { stroke: K.ACC, "stroke-width": 0.3, fill: "none" } : { stroke: mix(K.INK, K.BG, 0.4), "stroke-width": 0.14, fill: "none" });
            case "soft": return set(main ? { fill: A === "pill" || A === "dotmatrix" ? K.ACC : T.ink } : alt ? { fill: mix(T.ink, GROUND, 0.16) } : track ? { fill: mix(T.ink, GROUND, 0.07) } : strokeRole ? { stroke: K.ACC, "stroke-width": 0.42, fill: "none" } : { stroke: mix(T.ink, GROUND, 0.22), "stroke-width": 0.14, fill: "none" });
            case "cine": return set(main ? { fill: LIGHT ? K.ACC : T.ink } : alt ? { fill: mix(T.ink, GROUND, 0.35) } : track ? { fill: mix(T.ink, GROUND, 0.12) } : strokeRole ? { stroke: LIGHT ? T.ink : HL, "stroke-width": 0.4, fill: "none" } : { stroke: mix(T.ink, GROUND, 0.35), "stroke-width": 0.14, fill: "none" });
            case "paper": return set(main ? { fill: T.acc } : alt ? { fill: mix(T.ink, GROUND, 0.3) } : track ? { fill: mix(T.ink, GROUND, 0.1) } : strokeRole ? { stroke: T.acc, "stroke-width": 0.42, fill: "none" } : { stroke: mix(T.ink, GROUND, 0.4), "stroke-width": 0.16, fill: "none" });
            default: return set(main ? { fill: T.fill } : alt ? { fill: mix(T.ink, GROUND, 0.35) } : track ? { fill: T.faint } : strokeRole ? { stroke: T.fill, "stroke-width": 0.45, fill: "none", filter: sv && sv.glow } : { stroke: T.line, "stroke-width": 0.18, fill: "none" });
          }
        };
        const sh = (sv, tag, at, role) => paint(K.s(tag, at, sv), role, sv);
        // ---- panels (cards, rows, bubbles) in the finish; their text tokens follow their own fill
        const panel = (x, y, w, h, p) => {
          p = p || {};
          const e = K.mk("div", "ml-p", p.par || G);
          const r = (p.r ?? 1.6) * U;
          let bg = mix(K.INK, GROUND, LIGHT ? 0.06 : 0.09), css = "border-radius:" + px(r) + ";";
          const key = p.key;
          if (FI === "outline") { bg = null; css += "border:" + px(0.22 * U * SW) + " solid " + (key ? T.fill : T.line) + ";"; }
          else if (FI === "glass") { bg = mix(K.INK, GROUND, key ? 0.18 : 0.1); css += "border:1px solid " + hexA(K.INK, 0.25) + ";box-shadow:inset 0 1px 0 " + hexA(K.INK, 0.3) + ";"; }
          else if (FI === "neon") { bg = null; css += "border:" + px(0.3 * U * SW) + " solid " + (key ? K.ACC : mix(K.ACC2, K.BG, 0.6)) + ";" + (GLOW ? "box-shadow:0 0 " + px(1.2 * U) + " " + hexA(K.ACC, 0.45) + ",inset 0 0 " + px(1 * U) + " " + hexA(K.ACC, 0.25) + ";" : ""); }
          else if (FI === "halftone") { css += "background-image:radial-gradient(" + hexA(key ? K.ACC : K.INK, 0.28) + " 30%,transparent 34%);background-size:" + px(1 * U) + " " + px(1 * U) + ";background-position:right;-webkit-mask-image:none;"; bg = mix(K.INK, GROUND, 0.06); css += "box-shadow:inset " + px(-18 * U) + " 0 " + px(4 * U) + " " + px(-8 * U) + " " + GROUND + ";"; }
          else if (FI === "duotone") { bg = key ? K.ACC : mix(K.ACC2, GROUND, 0.22); }
          else if (FI === "extruded") { bg = key ? K.ACC : mix(K.INK, GROUND, 0.07); css += "border:" + px(0.18 * U) + " solid " + (key ? mix(K.ACC, K.INK, 0.7) : T.line) + ";box-shadow:0 " + px(0.5 * U) + " 0 " + mix(K.ACC, K.BG, 0.4) + ",0 " + px(1 * U) + " 0 " + mix(K.ACC, K.BG, 0.2) + ";"; }
          else if (FI === "brutal") { bg = key ? K.ACC : K.INK; css += "border-radius:0;border:" + px(0.4 * U) + " solid " + K.INK + ";box-shadow:" + px(0.9 * U) + " " + px(0.9 * U) + " 0 " + (key ? K.INK : K.ACC) + ";"; }
          else if (FI === "paper") { bg = key ? mix(T.acc, GROUND, 0.16) : mix(T.ink, GROUND, 0.06); css += "box-shadow:0 " + px(0.2 * U) + " " + px(0.4 * U) + " rgba(0,0,0,.14),0 " + px(0.8 * U) + " " + px(1.6 * U) + " rgba(0,0,0,.12);"; }
          else if (FI === "soft") { bg = p.red ? K.ACC : key || p.chip ? CHIP : CARD; css += "border-radius:" + px((p.r ?? 3) * U) + ";" + (key || p.chip || p.red ? "box-shadow:inset 0 1px 0 rgba(255,255,255,.12),0 " + px(0.75 * U) + " " + px(1.7 * U) + " rgba(0,0,0,.25);" : "box-shadow:inset 0 0 0 1px rgba(0,0,0,.04),0 " + px(0.1 * U) + " " + px(0.2 * U) + " rgba(15,17,30,.06),0 " + px(0.55 * U) + " " + px(1.3 * U) + " rgba(15,17,30,.08),0 " + px(2.2 * U) + " " + px(4.4 * U) + " rgba(15,17,30," + (LIGHT ? 0.1 : 0.45) + ");"); }
          else if (FI === "editorial") { bg = key ? K.ACC : "#FBF8F2"; css += "border-radius:0;border-top:" + px(0.5 * U) + " solid #111111;"; }
          else if (FI === "collage") { bg = key ? "#F2D27A" : "#FFFDF6"; css += "border-radius:" + px(0.2 * U) + ";transform:rotate(" + ((rr() - 0.5) * 3).toFixed(2) + "deg);box-shadow:0 " + px(0.3 * U) + " " + px(0.6 * U) + " rgba(0,0,0,.22),0 " + px(1.2 * U) + " " + px(2 * U) + " rgba(0,0,0,.14);"; }
          else if (FI === "swiss") { bg = key ? K.ACC : LIGHT ? "#FFFFFF" : "#000000"; css += "border-radius:0;border:" + px(0.45 * U) + " solid " + K.INK + ";"; }
          else if (FI === "glass3d") { bg = key ? mix(K.ACC, "#1A2240", 0.35) : "#222B4D"; css += "border-radius:" + px(2 * U) + ";border:1px solid rgba(255,255,255,.3);box-shadow:inset 0 1px 0 rgba(255,255,255,.4),0 " + px(0.8 * U) + " " + px(2 * U) + " rgba(0,0,0,.35);"; }
          else if (FI === "lineart") { bg = null; css += "border:" + px(0.18 * U) + " solid " + (key ? K.ACC : hexA(K.INK, 0.72)) + ";border-radius:" + px(1.2 * U) + ";"; }
          else if (FI === "cine") { bg = p.red ? K.ACC : key ? HL : LIGHT ? "#0E0F14" : "#000000"; css += "border-radius:" + px(0.4 * U) + ";box-shadow:0 " + px(0.4 * U) + " " + px(1.4 * U) + " rgba(0,0,0,.3);"; }
          else if (key) bg = mix(K.ACC, GROUND, 0.2);
          e.style.cssText += "position:absolute;left:" + px(x) + ";top:" + px(y) + ";width:" + px(w) + ";height:" + px(h) + ";" + (bg ? "background-color:" + bg + ";" : "") + css;
          const g = bg || GROUND;
          e.setAttribute("data-plate", g);
          e.T = tok(g);
          if (FI === "duotone" && key) e.T.acc = e.T.ink;
          return e;
        };
        // ---- icons (24-unit line drawings), chosen by the words of the slot
        const ICON = {
          coin: ["M12 3a9 9 0 1 0 0.01 0z", "M14.6 9.2c-.6-.8-1.6-1.2-2.7-1.2-1.7 0-3 1-3 2.2s1.2 1.7 3 2 3 .9 3 2.2-1.3 2.4-3 2.4c-1.2 0-2.3-.5-2.9-1.4M12 6.5v1.5M12 16v1.5"],
          clock: ["M12 3a9 9 0 1 0 0.01 0z", "M12 7v5l3.5 2"], up: ["M4 17l6-6 4 4 6-7", "M14 8h6v6"], check: ["M5 12.5l4.2 4.2L19 7"], cross: ["M6 6l12 12M18 6L6 18"],
          search: ["M10.5 4a6.5 6.5 0 1 0 0.01 0z", "M15.5 15.5L20 20"], pin: ["M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z", "M12 7a2.5 2.5 0 1 0 0.01 0z"],
          bell: ["M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z", "M10 20.5a2.2 2.2 0 0 0 4 0"], chat: ["M4 5h16v11H9l-5 4z"], cal: ["M4 5h16v15H4z", "M4 9.5h16M8.5 3v4M15.5 3v4"],
          user: ["M12 4a4 4 0 1 0 0.01 0z", "M4.5 20a7.5 7.5 0 0 1 15 0"], bolt: ["M13 2L5 13.5h6L10 22l9-12.5h-6z"], target: ["M12 3a9 9 0 1 0 0.01 0z", "M12 7a5 5 0 1 0 0.01 0z", "M12 10.5a1.5 1.5 0 1 0 0.01 0z"],
          star: ["M12 3l2.7 5.8 6.3.7-4.7 4.3 1.3 6.2L12 16.9 6.4 20l1.3-6.2L3 9.5l6.3-.7z"], phone: ["M7 2.5h10v19H7z", "M11 18.5h2"], laptop: ["M5 6h14v9H5z", "M3 18h18"], spark: ["M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8"],
        };
        const ICON_OF = [[/€|euro|geld|verdien|umsatz|gehalt|cash|preis|kost|bezahl|reich|provision|sales/i, "coin"], [/tag|zeit|stunde|minute|monat|jahr|woche|uhr|morgen|heute|abend/i, "clock"], [/wachs|mehr|steig|plus|hoch|skal|doppel/i, "up"], [/such|google|find/i, "search"], [/stadt|ort|land|dubai|berlin|hier|weg|reise/i, "pin"], [/handy|app|tiktok|insta|video|post|reel/i, "phone"], [/laptop|pc|computer|ki|ai|chatgpt|tool|software|online/i, "laptop"], [/kunde|mensch|leute|chef|kolleg|freund|du|ich/i, "user"], [/nachricht|kommentar|dm|schreib|chat|frag/i, "chat"], [/ziel|plan|fokus|system/i, "target"], [/schnell|sofort|energie|power/i, "bolt"]];
        const iconOf = (s) => { const f = ICON_OF.find(([re]) => re.test(String(s))); return f ? f[1] : "spark"; };
        const NS = "http://www.w3.org/2000/svg";
        const icon = (sv, name, x, y, size, col, w) => {
          const g = document.createElementNS(NS, "g");
          g.setAttribute("transform", "translate(" + (x - size / 2).toFixed(1) + "," + (y - size / 2).toFixed(1) + ") scale(" + (size / 24).toFixed(4) + ")");
          (ICON[name] || ICON.spark).forEach((d) => { const p = document.createElementNS(NS, "path"); p.setAttribute("d", d); p.setAttribute("fill", "none"); p.setAttribute("stroke", col); p.setAttribute("stroke-width", String((w || 1.7) * SW)); p.setAttribute("stroke-linecap", "round"); p.setAttribute("stroke-linejoin", "round"); p.__mg = 1; g.appendChild(p); });
          g.__mg = 1;
          sv.appendChild(g);
          return g;
        };
        // ---- timing: everything has entered by `span`, the key beat lands at `land`
        const span = Math.max(0.6, Math.min(1.35, DUR - 1.15));
        const st = (k, n) => (n <= 1 ? 0 : (k / (n - 1)) * span * Math.min(1, M.gap * 0.85));
        const at0 = 0;
        let land = Math.min(DUR - 0.75, Math.max(0.8, span * 0.85));
        const items = S.items.length ? S.items : [];
        const hiPanel = (e) => { e.T = e.T || T; return e; };
        // =====================================================================================================================
        // archetypes: each lays its parts into the box (0..bw x 0..bh) and schedules them through beat()
        const ARCH = {
          blank() { return null; },
          counter() {
            const big = numText({ size: 22, mw: 1, y: bh * 0.5, ay: 0.5 });
            const lab = LAB ? cap(LAB, { y: () => box(big).y - 4.2 * U, ay: 1 }) : null;
            const uw = unitWord({ y: () => box(big).b + 5 * U, ay: 0 });
            const sv = svg();
            const r1 = sh(sv, "path", {}, "line"), r2 = sh(sv, "path", {}, "line"), mk = sh(sv, "path", {}, "stroke");
            const ticks = Array.from({ length: 24 }, () => sh(sv, "path", {}, "line"));
            K.after(() => { const b = box(big), y1 = b.y - 1.6 * U, y2 = b.b + 1.6 * U; r1.setAttribute("d", "M0 " + y1 + " H" + bw); r2.setAttribute("d", "M0 " + y2 + " H" + bw); mk.setAttribute("d", "M0 " + y2 + " H" + bw * 0.28); ticks.forEach((t, k) => t.setAttribute("d", "M" + ((bw * k) / 23).toFixed(1) + " " + y2 + " v" + ((k % 4 ? 1 : 2.2) * U).toFixed(1))); });
            beat(r1, at0, 0, "line"); beat(r2, at0, 1, "line"); ticks.forEach((t, k) => beat(t, 0.1 + k * 0.012, k, "line"));
            beat(big, at0, 0, "hero"); countIn(big, 0.1, land - 0.1);
            beat(lab, st(1, 4), 1, "text"); beat(uw, st(2, 4), 2, "text");
            tl.fromTo(mk, { attr: { d: "M0 0 H0" } }, { attr: { d: "M0 0 H0" }, duration: 0.01 }, 0).kill();
            beat(mk, land - 0.2, 0, "line");
            return big;
          },
          gauge() {
            const sv = svg();
            const R = Math.min(bw * 0.46, bh * 0.52), cx = AX === 0 ? R + 1 * U : bw / 2, cy = bh * 0.58;
            const arc = (a0, a1, r) => { const p = (a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)]; const [x0, y0] = p(a0), [x1, y1] = p(a1); return "M" + x0.toFixed(1) + " " + y0.toFixed(1) + " A" + r + " " + r + " 0 " + (a1 - a0 > Math.PI ? 1 : 0) + " 1 " + x1.toFixed(1) + " " + y1.toFixed(1); };
            const frac = S.unit === "%" ? clamp1(S.value / 100) : 0.82;
            const tr = sh(sv, "path", { d: arc(Math.PI, 2 * Math.PI, R), "stroke-linecap": "round" }, "track");
            tr.setAttribute("fill", "none"); if (!tr.getAttribute("stroke")) { tr.setAttribute("stroke", T.faint); tr.setAttribute("stroke-width", (2.2 * U).toFixed(1)); } else tr.setAttribute("stroke-width", (2.2 * U * SW).toFixed(1));
            const val = sh(sv, "path", { d: arc(Math.PI, Math.PI * 1.001, R), "stroke-linecap": "round" }, "stroke");
            val.setAttribute("stroke-width", (2.2 * U * SW).toFixed(1));
            const ticks = Array.from({ length: 11 }, (_, k) => { const a = Math.PI + (Math.PI * k) / 10; return sh(sv, "path", { d: "M" + (cx + (R - 3.2 * U) * Math.cos(a)).toFixed(1) + " " + (cy + (R - 3.2 * U) * Math.sin(a)).toFixed(1) + " L" + (cx + (R - (k % 5 ? 4.2 : 5.4) * U) * Math.cos(a)).toFixed(1) + " " + (cy + (R - (k % 5 ? 4.2 : 5.4) * U) * Math.sin(a)).toFixed(1) }, "line"); });
            const nd = sh(sv, "path", { d: "M" + cx + " " + cy + " L" + (cx - R * 0.72) + " " + cy, "stroke-linecap": "round" }, "stroke");
            nd.setAttribute("stroke", T.ink); nd.removeAttribute("filter");
            const hub = sh(sv, "circle", { cx, cy, r: 1.4 * U }, "main");
            const big = numText({ size: 12, mw: 0.9, x: cx, ax: 0.5, y: cy + 4 * U, ay: 0 });
            const lab = LAB ? cap(LAB, { x: cx, ax: 0.5, y: cy - R - 3 * U, ay: 1 }) : null;
            const uw = unitWord({ x: cx, ax: 0.5, y: () => box(big).b + 2 * U, ay: 0 });
            beat(tr, at0, 0, "line"); ticks.forEach((t, k) => beat(t, 0.05 + k * 0.02, k, "line")); beat(hub, 0.1, 0, "shape"); beat(lab, st(1, 4), 1, "text"); beat(big, st(1, 5), 0, "hero"); beat(uw, st(2, 4), 2, "text");
            drive((p) => { const a = Math.PI + Math.PI * frac * Math.max(0.001, p); val.setAttribute("d", arc(Math.PI, a, R)); nd.setAttribute("d", "M" + cx + " " + cy + " L" + (cx + R * 0.72 * Math.cos(a)).toFixed(1) + " " + (cy + R * 0.72 * Math.sin(a)).toFixed(1)); }, 0.15, land - 0.15);
            countIn(big, 0.15, land - 0.15);
            return big;
          },
          ring() {
            const sv = svg();
            const R = Math.min(bw * 0.36, bh * 0.38), cx = AX === 0 ? R + 2 * U : bw / 2, cy = bh * 0.46;
            const frac = S.unit === "%" ? clamp1(S.value / 100) : 0.75;
            const tr = sh(sv, "circle", { cx, cy, r: R }, "track"); tr.setAttribute("fill", "none"); tr.setAttribute("stroke", T.faint); tr.setAttribute("stroke-width", (3 * U * SW).toFixed(1));
            const ar = sh(sv, "circle", { cx, cy, r: R, transform: "rotate(-90 " + cx + " " + cy + ")", "stroke-linecap": "round" }, "stroke"); ar.setAttribute("stroke-width", (3 * U * SW).toFixed(1));
            const C = 2 * Math.PI * R; ar.setAttribute("stroke-dasharray", C + " " + C);
            const inner = sh(sv, "circle", { cx, cy, r: R - 4.6 * U }, "line");
            const dot = sh(sv, "circle", { cx, cy: cy - R, r: 1.5 * U }, "main"); dot.setAttribute("fill", T.ink);
            const big = numText({ size: 10, mw: 0.62 * (R * 2) / bw, x: cx, ax: 0.5, y: cy, ay: 0.5 });
            const uw = unitWord({ x: cx, ax: 0.5, y: () => box(big).b + 1.2 * U, ay: 0, size: 2.2 });
            const lab = LAB ? tx(LAB, "dk-b", { size: 3.4, x: cx, ax: 0.5, y: cy + R + 5 * U, ay: 0, color: T.ink, mw: 0.95 }) : null;
            beat(tr, at0, 0, "line"); beat(inner, 0.05, 1, "line"); beat(big, 0.05, 0, "hero"); beat(uw, st(1, 3), 1, "text"); beat(lab, st(2, 4), 2, "text"); beat(dot, 0.1, 0, "shape");
            drive((p) => { const f = frac * Math.max(0, p); ar.setAttribute("stroke-dashoffset", (C * (1 - f)).toFixed(1)); const a = -Math.PI / 2 + 2 * Math.PI * f; dot.setAttribute("cx", (cx + R * Math.cos(a)).toFixed(1)); dot.setAttribute("cy", (cy + R * Math.sin(a)).toFixed(1)); }, 0.12, land - 0.12);
            countIn(big, 0.12, land - 0.12);
            return big;
          },
          bars() {
            const sv = svg();
            const n = 5, hs = [0.2, 0.32, 0.46, 0.64, 1], gap = bw * 0.04, w = (bw - gap * (n - 1)) / n, base = bh * 0.92, top = bh * 0.32;
            const base0 = sh(sv, "path", { d: "M0 " + base + " H" + bw }, "line");
            const bars = hs.map((h, k) => sh(sv, "rect", { x: k * (w + gap), y: base - (base - top) * h, width: w, height: (base - top) * h, rx: FI === "brutal" ? 0 : 0.6 * U }, k === n - 1 ? "main" : "alt"));
            const big = numText({ size: 11, mw: 0.75, x: AX === 0 ? 0 : bw / 2, y: top - 4 * U, ay: 1 });
            const uw = unitWord({ y: () => box(big).y - 1.4 * U, ay: 1, size: 2.4 });
            const lab = LAB ? cap(LAB, { y: base + 2.6 * U, ay: 0 }) : null;
            const pts = items.slice(0, n).map((t, k) => tx(t, "dk-b", { size: 2, x: k * (w + gap) + w / 2, ax: 0.5, y: base + (lab ? 6.4 : 2.4) * U, ay: 0, mw: (w + gap) / bw, color: T.sub }));
            beat(base0, at0, 0, "line"); beat(big, at0, 0, "hero"); beat(uw, st(1, 4), 1, "text"); beat(lab, st(1, 3), 1, "text"); pts.forEach((p, k) => beat(p, st(k, n) + 0.1, k, "text"));
            bars.forEach((b, k) => { b.style.transformBox = "fill-box"; b.style.transformOrigin = "50% 100%"; tl.fromTo(b, { scaleY: 0 }, { scaleY: 1, duration: Math.max(0.35, land - st(k, n)), ease: M.ease === "steps(16)" || M.ease === "steps(12)" ? M.ease : M.ease, immediateRender: true }, st(k, n) * 0.7); parts.push(b); });
            countIn(big, 0.1, land - 0.1);
            return big;
          },
          line() {
            const sv = svg();
            const x0 = 0, x1 = bw, yb = bh * 0.9, yt = bh * 0.3;
            for (let k = 0; k < 4; k++) beat(sh(sv, "path", { d: "M0 " + (yt + ((yb - yt) * k) / 3).toFixed(1) + " H" + bw, "stroke-dasharray": k < 3 ? (0.4 * U) + " " + (0.8 * U) : null }, "line"), at0 + k * 0.03, k, "line");
            const N = 7, P = Array.from({ length: N }, (_, k) => { const f = k / (N - 1); const y = yb - (yb - yt) * (0.08 + 0.92 * Math.pow(f, 1.9)) + (k > 0 && k < N - 1 ? (rr() - 0.5) * (yb - yt) * 0.12 : 0); return [x0 + (x1 - x0) * f, Math.min(yb, y)]; });
            const d = "M" + P.map((p) => p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" L");
            const fill = sh(sv, "path", { d: d + " L" + x1 + " " + yb + " L" + x0 + " " + yb + " Z" }, "track");
            const ln = sh(sv, "path", { d, "stroke-linejoin": "round", "stroke-linecap": "round" }, "stroke");
            const dots = P.map((p, k) => sh(sv, "circle", { cx: p[0], cy: p[1], r: (k === N - 1 ? 1.4 : 0.7) * U }, k === N - 1 ? "main" : "alt"));
            const big = numText({ size: 10.5, mw: 0.8, x: AX === 0 ? 0 : bw / 2, y: yt - 5 * U, ay: 1 });
            const uw = unitWord({ y: () => box(big).y - 1.2 * U, ay: 1, size: 2.4 });
            const lab = LAB ? cap(LAB, { y: yb + 2.6 * U, ay: 0 }) : null;
            beat(fill, 0.1, 0, "shape"); K.draw(ln, 0.05, Math.max(10, Math.round((land - 0.1) * 30))); parts.push(ln);
            dots.forEach((dt, k) => beat(dt, 0.05 + ((land - 0.1) * k) / (N - 1), k, "shape"));
            beat(big, at0, 0, "hero"); beat(uw, st(1, 4), 1, "text"); beat(lab, st(2, 4), 2, "text");
            countIn(big, 0.05, land - 0.05);
            return big;
          },
          area() {
            const sv = svg();
            const yb = bh * 0.94, yt = bh * 0.46, N = 9;
            const P = Array.from({ length: N }, (_, k) => [(bw * k) / (N - 1), yb - (yb - yt) * (0.12 + 0.88 * Math.pow(k / (N - 1), 1.4))]);
            const step = "M0 " + yb + " " + P.map((p, k) => "L" + p[0].toFixed(1) + " " + (k ? P[k - 1][1] : p[1]).toFixed(1) + " L" + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ") + " L" + bw + " " + yb + " Z";
            const ar = sh(sv, "path", { d: step }, "main");
            ar.style.transformBox = "fill-box"; ar.style.transformOrigin = "50% 100%";
            const top = sh(sv, "path", { d: "M" + P.map((p, k) => p[0].toFixed(1) + " " + (k ? P[k - 1][1] : p[1]).toFixed(1) + " L" + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" L") }, "line");
            const big = numText({ size: 15, mw: 1, y: bh * 0.18, ay: 0.5 });
            const uw = unitWord({ y: () => box(big).b + 1.5 * U, ay: 0, size: 2.6 });
            const lab = LAB ? cap(LAB, { y: () => box(big).y - 2.4 * U, ay: 1 }) : null;
            tl.fromTo(ar, { scaleY: 0 }, { scaleY: 1, duration: Math.max(0.4, land - 0.1), ease: M.ease, immediateRender: true }, 0.05); parts.push(ar);
            beat(top, 0.2, 0, "line"); beat(big, at0, 0, "hero"); beat(uw, st(1, 4), 1, "text"); beat(lab, st(1, 4), 1, "text");
            countIn(big, 0.05, land - 0.05);
            return big;
          },
          versus() {
            const a = S.a, b = S.b;
            const cw = bw * 0.44, ch = bh * 0.7, y = bh * 0.14;
            const pa = panel(0, y, cw, ch), pb = panel(bw - cw, y, cw, ch, { key: true });
            const fmtv = (v) => (v == null ? "" : K.fmt(v, K.decOf(v)) + (inlineUnit ? " " + S.unit : ""));
            const col = (p, c, i) => {
              const t1 = tx(c.t, "dk-b", { par: p, size: 3.2, x: cw / 2, ax: 0.5, y: ch * 0.3, ay: 0.5, mw: (cw * 0.84) / bw, color: p.T.ink, lines: 2 });
              const t2 = c.v != null ? tx(fmtv(c.v), "dk-d dk-num", { par: p, size: 6.4, x: cw / 2, ax: 0.5, y: ch * 0.62, ay: 0.5, mw: (cw * 0.84) / bw, color: i ? p.T.acc : p.T.ink }) : null;
              return [t1, t2];
            };
            const [a1, a2] = col(pa, a, 0), [b1, b2] = col(pb, b, 1);
            const vs = null;
            const vt = tx("vs", "dk-i", { size: 3.4, x: bw / 2, ax: 0.5, y: y + ch / 2, ay: 0.5, color: T.acc, mw: 0.07 });
            const lab = LAB ? cap(LAB, { y: y - 3 * U, ay: 1 }) : null;
            beat(pa, at0, 0, "panel"); beat(pb, st(1, 3), 1, "panel"); beat(a1, 0.08, 0, "text"); beat(a2, st(1, 4), 1, "hero"); beat(b1, st(1, 3) + 0.08, 1, "text"); beat(b2, land - 0.2, 2, "hero");
            beat(vt, st(2, 3), 2, "text"); beat(lab, at0, 0, "text");
            return pb;
          },
          checklist() {
            const n = items.length, rh = Math.min(bh / (n + (LAB ? 1.2 : 0.4)), 11 * U), y0 = (LAB ? 7 * U : 0) + (bh - (LAB ? 7 * U : 0) - rh * n) / 2;
            const sv = svg();
            const lab = LAB ? tx(LAB, "dk-d", { size: 5, y: 0, ay: 0, color: T.ink, mw: 1, lines: 2, ax: 0, x: 0 }) : null;
            const rows = items.map((it, k) => {
              const y = y0 + rh * k + rh / 2, s = 5.2 * U;
              const bx2 = REF ? sh(sv, "circle", { cx: s / 2, cy: y, r: s / 2 }, "alt") : sh(sv, "rect", { x: 0, y: y - s / 2, width: s, height: s, rx: FI === "brutal" ? 0 : 1 * U }, "alt");
              bx2.setAttribute("fill", "none"); if (!bx2.getAttribute("stroke")) bx2.setAttribute("stroke", T.line); bx2.setAttribute("stroke-width", (0.3 * U * SW).toFixed(2));
              const mk = sh(sv, "path", { d: S.neg ? "M" + (s * 0.22) + " " + (y - s * 0.28) + " L" + (s * 0.78) + " " + (y + s * 0.28) + " M" + (s * 0.78) + " " + (y - s * 0.28) + " L" + (s * 0.22) + " " + (y + s * 0.28) : "M" + (s * 0.18) + " " + (y + s * 0.02) + " L" + (s * 0.42) + " " + (y + s * 0.26) + " L" + (s * 0.86) + " " + (y - s * 0.3), "stroke-linecap": "round", "stroke-linejoin": "round" }, "stroke");
              mk.setAttribute("stroke-width", ((REF ? 0.45 : 0.7) * U * SW).toFixed(2));
              if (REF) { bx2.setAttribute("stroke", K.ACC); mk.setAttribute("stroke", K.ACC); }
              const t = tx(it, "dk-b", { size: 4, x: s + 3 * U, ax: 0, y, ay: 0.5, mw: (bw - s - 3 * U) / bw, color: T.ink });
              const strike = S.neg ? sh(sv, "path", { d: "M" + (s + 2.4 * U) + " " + y + " H" + (s + 3.6 * U) }, "stroke") : null;
              if (strike) K.after(() => strike.setAttribute("d", "M" + (s + 2.4 * U) + " " + y + " H" + (box(t).r + 1 * U)));
              return [bx2, t, mk, strike];
            });
            beat(lab, at0, 0, "text");
            rows.forEach(([b2, t, mk, s2], k) => { const a = 0.05 + st(k, n); beat(b2, a, k, "shape"); beat(t, a + 0.04, k, "text"); K.draw(mk, a + 0.3, 6); parts.push(mk); if (s2) { K.draw(s2, a + 0.38, 6); parts.push(s2); } });
            land = Math.min(land, 0.4 + st(n - 1, n));
            return rows[n - 1][1];
          },
          timeline() {
            const n = items.length, sv = svg(), y = bh * 0.52, xs = Array.from({ length: n }, (_, k) => bw * (0.06 + (0.88 * k) / Math.max(1, n - 1)));
            const ln = sh(sv, "path", { d: "M0 " + y + " H" + bw }, "line"); const pr = sh(sv, "path", { d: "M0 " + y + " H" + bw }, "stroke");
            const lab = LAB ? cap(LAB, { y: 0, ay: 0 }) : null;
            beat(ln, at0, 0, "line"); K.draw(pr, 0.1, Math.round(span * 30)); parts.push(pr); beat(lab, at0, 0, "text");
            xs.forEach((x, k) => {
              const a = 0.1 + st(k, n), up = k % 2 === 0;
              const nd = sh(sv, "circle", { cx: x, cy: y, r: (k === n - 1 ? 2.2 : 1.5) * U }, k === n - 1 ? "main" : "alt");
              const st2 = sh(sv, "path", { d: "M" + x + " " + (y + (up ? -2.4 : 2.4) * U) + " V" + (y + (up ? -8 : 8) * U) }, "line");
              const idx = tx(String(k + 1).padStart(2, "0"), "dk-b dk-num", { size: 2, x, ax: 0.5, y: y + (up ? 3.6 : -3.6) * U, ay: up ? 0 : 1, color: T.sub, mw: 0.12 });
              const t = tx(items[k], "dk-b", { size: 3.2, x, ax: k === 0 ? 0 : k === n - 1 ? 1 : 0.5, y: y + (up ? -9.5 : 9.5) * U, ay: up ? 1 : 0, color: k === n - 1 ? T.acc : T.ink, mw: Math.min(0.5, 1.7 / n), lines: 2 });
              if (k === 0) t.style.left = "0px";
              beat(nd, a, k, "shape"); beat(st2, a + 0.05, k, "line"); beat(t, a + 0.08, k, "text"); beat(idx, a + 0.08, k, "text");
            });
            return null;
          },
          funnel() {
            const n = Math.min(4, items.length), sv = svg(), lh = bh / (n + 0.4);
            const rows = items.slice(0, n).map((it, k) => {
              const w0 = bw * (1 - k * 0.17), w1 = bw * (1 - (k + 1) * 0.17), y0 = k * lh * 1.04, y1 = y0 + lh * 0.9, c = bw / 2;
              const tr = sh(sv, "path", { d: "M" + (c - w0 / 2) + " " + y0 + " L" + (c + w0 / 2) + " " + y0 + " L" + (c + w1 / 2) + " " + y1 + " L" + (c - w1 / 2) + " " + y1 + " Z", "stroke-linejoin": "round" }, k === n - 1 ? "main" : "alt");
              if (FI === "flat" || FI === "paper") tr.setAttribute("fill", k === n - 1 ? T.fill : mix(T.ink, GROUND, 0.12 + k * 0.06));
              const onFill0 = FI === "duotone" || FI === "brutal" || ((FI === "flat" || FI === "extruded" || FI === "paper") && k === n - 1);
              // 1.7.3 (5 fps check): the glass3d last tier is a bright accent fill and its white word vanished ("Fertig");
              // any near-opaque solid fill of the last tier picks the word colour by contrast like the finishes above
              const fc = tr.getAttribute("fill"), solid = k === n - 1 && /^#[0-9a-f]{6}$/i.test(String(fc)) && Number(tr.getAttribute("fill-opacity") ?? 1) >= 0.5;
              const onFill = onFill0 || solid;
              const g2 = onFill0 ? (k === n - 1 ? (FI === "brutal" ? K.ACC : FI === "paper" ? T.acc : T.fill) : FI === "brutal" ? K.BG2 : K.ACC2) : solid ? fc : GROUND;
              const t = tx(it, "dk-b", { size: 3.6, x: c, ax: 0.5, y: (y0 + y1) / 2, ay: 0.5, mw: (w1 * 0.8) / bw, color: onFill ? (K.cr(K.INK, g2) > K.cr(K.BG, g2) ? K.INK : K.BG) : T.ink });
              if (onFill) t.setAttribute("data-plate", g2);
              return [tr, t];
            });
            rows.forEach(([tr, t], k) => { beat(tr, st(k, n), k, "shape"); beat(t, st(k, n) + 0.06, k, "text"); });
            return rows[n - 1][1];
          },
          pyramid() {
            const n = Math.min(3, items.length), sv = svg(), pw = bw * 0.5, ph = bh * 0.86, x0 = 0, ytop = bh * 0.07;
            const lvl = items.slice(0, n).map((it, k) => {
              const f0 = k / n, f1 = (k + 1) / n, ya = ytop + ph * f0 + (k ? 0.6 * U : 0), yb = ytop + ph * f1;
              const xa = pw / 2 - (pw / 2) * f0, xb = pw / 2 - (pw / 2) * f1;
              const pg = sh(sv, "path", { d: k === 0 ? "M" + (x0 + pw / 2) + " " + ya + " L" + (x0 + pw - xb) + " " + yb + " L" + (x0 + xb) + " " + yb + " Z" : "M" + (x0 + xa) + " " + ya + " L" + (x0 + pw - xa) + " " + ya + " L" + (x0 + pw - xb) + " " + yb + " L" + (x0 + xb) + " " + yb + " Z" }, k === 0 ? "main" : "alt");
              const my = (ya + yb) / 2 + (k === 0 ? (yb - ya) * 0.15 : 0);
              const ld = sh(sv, "path", { d: "M" + (x0 + pw - (xa + xb) / 2 + 1 * U) + " " + my + " H" + (pw + 4 * U) }, "line");
              const t = tx(it, "dk-b", { size: 3.4, x: pw + 5.5 * U, ax: 0, y: my, ay: 0.5, mw: (bw - pw - 6 * U) / bw, color: k === 0 ? T.acc : T.ink, lines: 2 });
              return [pg, ld, t];
            });
            [...lvl].reverse().forEach(([pg, ld, t], j) => { beat(pg, st(j, n), j, "shape"); beat(ld, st(j, n) + 0.08, j, "line"); beat(t, st(j, n) + 0.12, j, "text"); });
            return lvl[0][2];
          },
          receipt() {
            const pw = Math.min(bw * 0.8, 52 * U), x = AX === 0 ? 0 : (bw - pw) / 2, ph = bh * 0.94;
            const p = panel(x, 0, pw, ph, { r: 0.3 });
            const z = 1.6 * U, nz = Math.round(pw / z);
            p.style.clipPath = "polygon(0 0,100% 0,100% calc(100% - " + z + "px)," + Array.from({ length: nz + 1 }, (_, k) => ((100 * (nz - k)) / nz).toFixed(2) + "% " + (k % 2 ? "100%" : "calc(100% - " + z + "px)")).join(",") + ")";
            const PT = p.T;
            const hd = LAB ? tx(LAB, "dk-b dk-cap", { par: p, size: 2.1, x: pw / 2, ax: 0.5, y: 5 * U, ay: 0.5, color: PT.sub, mw: (pw * 0.84) / bw }) : null;
            const sv = K.s("svg", { width: pw, height: ph, style: "position:absolute;left:0;top:0;overflow:visible" }, p); K.s("defs", {}, sv);
            const rowsN = Math.max(3, Math.min(4, items.length || 3));
            const rows = Array.from({ length: rowsN }, (_, k) => { const y = ph * (0.22 + k * 0.11); return items[k] ? [tx(items[k], "dk-b", { par: p, size: 2.6, x: 3 * U, ax: 0, y, ay: 0.5, color: PT.ink, mw: (pw * 0.6) / bw }), sh(sv, "path", { d: "M" + (pw * 0.68) + " " + y + " H" + (pw - 3 * U), "stroke-dasharray": (0.3 * U) + " " + (0.6 * U) }, "line")] : [null, sh(sv, "path", { d: "M" + 3 * U + " " + y + " H" + (pw * (0.5 + rr() * 0.35)), "stroke-linecap": "round", "stroke-width": 1.1 }, "line")]; });
            rows.forEach(([, l]) => { l.setAttribute("stroke", mix(PT.ink, PT.g, 0.25)); if (!items.length) l.setAttribute("stroke-width", (1.1 * U).toFixed(1)); });
            const sep = sh(sv, "path", { d: "M" + 3 * U + " " + ph * 0.7 + " H" + (pw - 3 * U), "stroke-dasharray": (0.8 * U) + " " + (0.6 * U) }, "line"); sep.setAttribute("stroke", PT.line);
            const big = tx(numHtml(0, PT.acc), "dk-d dk-num", { par: p, html: true, lock: numHtml(S.value, PT.acc), size: 8, x: pw - 3 * U, ax: 1, y: ph * 0.8, ay: 0.5, color: PT.ink, mw: (pw * 0.86) / bw });
            const uw = S.unit && !inlineUnit ? tx(S.unit, "dk-b dk-cap", { par: p, size: 2.2, x: pw - 3 * U, ax: 1, y: ph * 0.88, ay: 0.5, color: PT.acc, mw: (pw * 0.6) / bw }) : null;
            const bc = Array.from({ length: 22 }, (_, k) => sh(sv, "rect", { x: 3 * U + k * ((pw - 6 * U) / 22), y: ph * 0.9, width: (0.25 + ((k * 7) % 5) * 0.12) * U, height: 3 * U }, "alt"));
            bc.forEach((r) => r.setAttribute("fill", mix(PT.ink, PT.g, 0.55)));
            tl.fromTo(p, { clipPath: p.style.clipPath.replace("polygon(0 0,100% 0,", "polygon(0 0,100% 0,") , y: -ph * 0.25, opacity: 0 }, { y: 0, opacity: 1, duration: 10 * F, ease: M.ease.startsWith("steps") ? "power3.out" : M.ease === "bounce.out" ? "bounce.out" : "power3.out" }, 0);
            beat(hd, 0.1, 0, "text"); rows.forEach(([t, l], k) => { beat(t, 0.15 + st(k, rowsN) * 0.6, k, "text"); beat(l, 0.15 + st(k, rowsN) * 0.6, k, "line"); }); beat(sep, st(2, 3), 0, "line"); beat(big, land - 0.35, 0, "hero"); beat(uw, land - 0.3, 1, "text"); bc.forEach((r, k) => beat(r, 0.3 + k * 0.015, k, "shape"));
            countIn(big, land - 0.35, 0.35);
            return big;
          },
          pricetag() {
            const tw = Math.min(bw * 0.86, 60 * U), th = Math.min(bh * 0.5, 26 * U), x = AX === 0 ? 0 : (bw - tw) / 2, y = bh * 0.3;
            const p = panel(x, y, tw, th, { key: true, r: 1.2 });
            p.style.clipPath = "polygon(" + px(th * 0.38) + " 0,100% 0,100% 100%," + px(th * 0.38) + " 100%,0 50%)";
            const sv0 = svg();
            const hole = sh(sv0, "circle", { cx: x + th * 0.42, cy: y + th / 2, r: 1.3 * U }, "line"); hole.setAttribute("fill", GROUND);
            const str = sh(sv0, "path", { d: "M" + (x + th * 0.42) + " " + (y + th / 2) + " C" + (x - 6 * U) + " " + (y - 2 * U) + " " + (x + 4 * U) + " " + (y - 14 * U) + " " + (x - 2 * U) + " " + (y - 20 * U), "stroke-linecap": "round" }, "line");
            const big = tx(numHtml(0, p.T.acc), "dk-d dk-num", { par: p, html: true, lock: numHtml(S.value, p.T.ink), size: 11, x: th * 0.5 + (tw - th * 0.5) / 2, ax: 0.5, y: th * 0.5, ay: 0.5, color: p.T.ink, mw: ((tw - th * 0.6) * 0.86) / bw });
            const lab = LAB ? cap(LAB, { y: y - 3 * U, ay: 1, x: AX === 0 ? 0 : bw / 2 }) : null;
            const uw = unitWord({ y: y + th + 3 * U, ay: 0, x: AX === 0 ? 0 : bw / 2 });
            p.style.transformOrigin = "0% 50%";
            beat(str, at0, 0, "line"); beat(p, 0.05, 0, "panel"); beat(hole, 0.1, 0, "shape"); beat(lab, st(1, 4), 1, "text"); beat(uw, st(2, 4), 2, "text");
            tl.fromTo(p, { rotation: 0 }, { keyframes: [{ rotation: -4, duration: 0.25 }, { rotation: 2, duration: 0.3 }, { rotation: 0, duration: 0.35 }], ease: "sine.inOut" }, land - 0.1);
            countIn(big, 0.12, land - 0.12);
            return big;
          },
          notif() {
            const n = items.length >= 2 ? 2 : 1, ph = 19 * U, gap = 3 * U, y0 = (bh - (ph * n + gap * (n - 1))) / 2;
            const sv = svg();
            const ph0 = sh(sv, "path", { d: "M" + bw * 0.04 + " " + (y0 - 9 * U) + " Q" + bw * 0.04 + " " + (y0 - 14 * U) + " " + bw * 0.12 + " " + (y0 - 14 * U) + " H" + bw * 0.88 + " Q" + bw * 0.96 + " " + (y0 - 14 * U) + " " + bw * 0.96 + " " + (y0 - 9 * U), "stroke-linecap": "round" }, "line");
            const notch = sh(sv, "rect", { x: bw * 0.4, y: y0 - 12.4 * U, width: bw * 0.2, height: 2.2 * U, rx: 1.1 * U }, "alt");
            const make = (k) => {
              const p = panel(0, y0 + k * (ph + gap), bw, ph, { key: k === n - 1 && FI !== "duotone" ? false : false, r: 3.2 });
              const isv = K.s("svg", { width: 9 * U, height: 9 * U, style: "position:absolute;left:" + px(3 * U) + ";top:" + px(ph / 2 - 4.5 * U) + ";overflow:visible" }, p); K.s("defs", {}, isv);
              const ib = K.s("rect", { x: 0, y: 0, width: 9 * U, height: 9 * U, rx: (FI === "brutal" ? 0 : 2.2 * U), fill: K.ACC }, isv);
              icon(isv, iconOf((S.label + " " + S.phrase + " " + S.word + " " + (items[k] || "")) + (S.unit === "€" ? " €" : "")), 4.5 * U, 4.5 * U, 5.6 * U, K.cr(K.INK, K.ACC) > K.cr(K.BG, K.ACC) ? K.INK : K.BG, 2);
              const head = tx(LAB || S.word || "Neu", "dk-b", { par: p, size: 2.8, x: 15 * U, ax: 0, y: ph * 0.33, ay: 0.5, color: p.T.ink, mw: (bw - 30 * U) / bw });
              head.style.fontWeight = 800;
              const tm = tx("jetzt", "dk-b", { par: p, size: 2.1, x: bw - 3 * U, ax: 1, y: ph * 0.33, ay: 0.5, color: p.T.sub, mw: 0.14 });
              const body = n === 2 ? items[k] : S.value != null ? "+" + K.fmt(S.value, dec) + (S.unit ? " " + S.unit : "") : S.phrase || items[0] || S.word;
              const bd = tx(body, "dk-b", { par: p, size: 3.2, x: 15 * U, ax: 0, y: ph * 0.66, ay: 0.5, color: k === n - 1 ? p.T.acc : p.T.ink, mw: (bw - 19 * U) / bw });
              return [p, head, tm, bd];
            };
            const ns = Array.from({ length: n }, (_, k) => make(k));
            beat(ph0, at0, 0, "line"); beat(notch, at0, 0, "shape");
            ns.forEach(([p, h2, t2, b2], k) => { const a = 0.05 + k * 0.45; beat(p, a, k, "panel"); beat(h2, a + 0.06, k, "text"); beat(t2, a + 0.08, k, "text"); beat(b2, a + 0.1, k, "hero"); });
            land = Math.min(land, 0.6 + (n - 1) * 0.45);
            return ns[n - 1][3];
          },
          chat() {
            const lines = items.length >= 2 ? items.slice(0, 3) : chunk(S.phrase || S.word, 3);
            const n = lines.length, bhh = 11 * U, gap = 3.2 * U, y0 = Math.max(0, (bh - n * (bhh + gap)) / 2);
            const sv = svg();
            const out = lines.map((ln, k) => {
              const me = k % 2 === 1 || n === 1, y = y0 + k * (bhh + gap);
              const meas = tx(ln, "dk-b", { size: 3.4, x: 0, ax: 0, y: -999, ay: 0, color: T.ink, mw: 0.7 });
              const w = Math.min(bw * 0.78, Math.max(16 * U, meas.offsetWidth + 7 * U)); meas.remove();
              const x = me ? bw - w : 7 * U;
              const p = panel(x, y, w, bhh, { key: me, r: 4.5 });
              p.style[me ? "borderBottomRightRadius" : "borderBottomLeftRadius"] = px(0.8 * U);
              const t = tx(ln, "dk-b", { par: p, size: 3.4, x: w / 2, ax: 0.5, y: bhh / 2, ay: 0.5, color: p.T.ink, mw: ((w - 5 * U) * 1) / bw });
              const av = me ? null : sh(sv, "circle", { cx: 2.6 * U, cy: y + bhh - 2.6 * U, r: 2.6 * U }, "alt");
              if (av) icon(sv, "user", 2.6 * U, y + bhh - 2.6 * U, 3.6 * U, T.ink, 2);
              return [p, t, av];
            });
            const ty = panel(bw - 16 * U, y0 + n * (bhh + gap), 16 * U, 7 * U, { r: 3.5 });
            const dots = [0, 1, 2].map((k) => { const d = K.mk("div", "", ty); d.style.cssText = "position:absolute;width:" + px(1.4 * U) + ";height:" + px(1.4 * U) + ";border-radius:50%;background:" + ty.T.sub + ";left:" + px(4.2 * U + k * 3 * U) + ";top:" + px(2.8 * U); return d; });
            out.forEach(([p, t, av], k) => { const a = 0.05 + k * Math.min(0.42, span / n); beat(av, a, k, "shape"); beat(p, a, k, "panel"); beat(t, a + 0.05, k, "text"); });
            beat(ty, land, 0, "panel"); tl.fromTo(dots, { y: 0 }, { y: -0.8 * U, duration: 0.18, yoyo: true, repeat: 3, stagger: 0.06, ease: "sine.inOut", immediateRender: false }, land + 0.1);
            land = Math.min(DUR - 0.8, 0.1 + (n - 1) * Math.min(0.42, span / n) + 0.3);
            return out[n - 1][1];
          },
          calendar() {
            const days = Math.max(1, Math.min(31, Math.round(S.value || 1)));
            const cols = 7, rows = 5, gw = Math.min(bw, bh * 1.05), cw = gw / cols, x0 = AX === 0 ? 0 : (bw - gw) / 2, y0 = bh * 0.3;
            const sv = svg();
            const head = null;
            const lab = cap(LAB || S.unit || "", { x: x0 + gw / 2, ax: 0.5, y: y0 - 3 * U, ay: 0.5, color: T.acc, mw: gw / bw });
            const cells = [];
            for (let k = 0; k < cols * rows; k++) {
              const cx = x0 + (k % cols) * cw, cy = y0 + Math.floor(k / cols) * cw * 0.86;
              const c = sh(sv, "rect", { x: cx + 0.3 * U, y: cy + 0.3 * U, width: cw - 0.6 * U, height: cw * 0.86 - 0.6 * U, rx: FI === "brutal" ? 0 : 0.6 * U }, "track");
              const x = k < days && REF ? sh(sv, "circle", { cx: cx + cw / 2, cy: cy + cw * 0.43, r: cw * 0.14 }, "alt") : k < days ? sh(sv, "path", { d: "M" + (cx + cw * 0.28) + " " + (cy + cw * 0.2) + " L" + (cx + cw * 0.72) + " " + (cy + cw * 0.64) + " M" + (cx + cw * 0.72) + " " + (cy + cw * 0.2) + " L" + (cx + cw * 0.28) + " " + (cy + cw * 0.64), "stroke-linecap": "round" }, "stroke") : null;
              cells.push([c, x, k]);
            }
            const big = numText({ size: 9, mw: 0.6, x: AX === 0 ? 0 : bw / 2, y: y0 - 11 * U, ay: 1 });
            const uw = S.unit && !inlineUnit ? tx(S.unit, "dk-b", { size: 3.4, x: () => (AX === 0 ? box(big).r + 1.6 * U : box(big).r + 1.6 * U), ax: 0, y: () => box(big).b - 1.2 * U, ay: 1, color: T.acc, mw: 0.4 }) : null;
            beat(lab, 0.05, 0, "text"); beat(big, at0, 0, "hero"); beat(uw, 0.1, 1, "text");
            cells.forEach(([c, x, k]) => { beat(c, 0.02 + k * 0.008, k, "shape"); if (x && REF) { x.setAttribute("fill", k % 3 ? T.ink : mix(T.ink, GROUND, 0.4)); tl.fromTo(x, { opacity: 0, scale: 0.3, transformOrigin: "50% 50%" }, { opacity: 1, scale: 1, duration: 4 * F, ease: "back.out(2)" }, 0.15 + ((land - 0.2) * k) / days); parts.push(x); } else if (x) { K.draw(x, 0.15 + ((land - 0.2) * k) / days, 3); parts.push(x); } });
            if (REF) { const k = days - 1, cx = x0 + (k % cols) * cw, cy = y0 + Math.floor(k / cols) * cw * 0.86; const o = K.s("rect", { x: cx + 0.1 * U, y: cy + 0.1 * U, width: cw - 0.2 * U, height: cw * 0.86 - 0.2 * U, rx: 0.8 * U, fill: "none", stroke: K.ACC, "stroke-width": 0.35 }, sv); K.draw(o, land, 6); parts.push(o); }
            countIn(big, 0.12, land - 0.12);
            return big;
          },
          search() {
            const q = S.phrase || S.word || items[0] || "";
            const sh0 = 11 * U, y = bh * 0.22;
            const bar = panel(0, y, bw, sh0, { r: 5.5 });
            const isv = K.s("svg", { width: 8 * U, height: 8 * U, style: "position:absolute;left:" + px(3 * U) + ";top:" + px(1.5 * U) + ";overflow:visible" }, bar); K.s("defs", {}, isv);
            icon(isv, "search", 4 * U, 4 * U, 5.4 * U, bar.T.sub, 2.2);
            const qt = tx(q, "dk-b", { par: bar, size: 3.6, x: 10 * U, ax: 0, y: sh0 / 2, ay: 0.5, color: bar.T.ink, mw: (bw - 16 * U) / bw });
            const caret = K.mk("div", "", bar); caret.style.cssText = "position:absolute;width:" + px(0.35 * U) + ";height:" + px(5 * U) + ";top:" + px(3 * U) + ";background:" + T.acc;
            K.after(() => (caret.style.left = px(box(qt).r + 0.6 * U)));
            const res = [0, 1, 2].map((k) => { const ry = y + sh0 + 4 * U + k * 9 * U; const r = panel(2 * U, ry, bw - 4 * U, 7 * U, { r: 1.2, key: k === 0 }); const sv = K.s("svg", { width: bw, height: 7 * U, style: "position:absolute;left:0;top:0;overflow:visible" }, r); K.s("defs", {}, sv); const l1 = K.s("rect", { x: 2.5 * U, y: 1.6 * U, width: (bw - 4 * U) * (0.5 - k * 0.08), height: 1.4 * U, rx: 0.7 * U, fill: k === 0 ? r.T.acc : r.T.line }, sv); const l2 = K.s("rect", { x: 2.5 * U, y: 4 * U, width: (bw - 4 * U) * (0.72 - k * 0.1), height: 1 * U, rx: 0.5 * U, fill: r.T.faint }, sv); return [r, l1, l2]; });
            const lab = LAB ? cap(LAB, { y: y - 3 * U, ay: 1 }) : null;
            beat(bar, at0, 0, "panel"); beat(qt, 0.12, 0, "hero"); beat(lab, 0.05, 0, "text");
            tl.fromTo(caret, { opacity: 1 }, { opacity: 0, duration: 0.12, repeat: 5, yoyo: true, ease: "steps(1)", immediateRender: false }, 0.1);
            res.forEach(([r], k) => beat(r, land - 0.3 + k * 0.12, k, "panel"));
            return qt;
          },
          terminal() {
            const lines = items.length ? items.slice(0, 4) : chunk(S.phrase || S.word, 3);
            const n = lines.length, ph = Math.min(bh, (n + 2.2) * 8 * U);
            const p = panel(0, (bh - ph) / 2, bw, ph, { r: 1.4 });
            const tb = K.mk("div", "", p); tb.style.cssText = "position:absolute;left:0;right:0;top:0;height:" + px(5 * U) + ";border-bottom:1px solid " + p.T.faint;
            [0, 1, 2].forEach((k) => { const d = K.mk("div", "", tb); d.style.cssText = "position:absolute;top:" + px(1.6 * U) + ";left:" + px(2.4 * U + k * 2.6 * U) + ";width:" + px(1.6 * U) + ";height:" + px(1.6 * U) + ";border-radius:50%;background:" + (k === 0 ? K.ACC : p.T.line); });
            const LB = LAB ? tx(LAB, "dk-b", { par: p, size: 2, x: bw / 2, ax: 0.5, y: 2.5 * U, ay: 0.5, color: p.T.sub, mw: 0.5 }) : null;
            const ls = lines.map((ln, k) => { const y = 9 * U + k * 8 * U; const pr = tx(k === n - 1 ? "✓" : ">", "dk-b", { par: p, size: 3.4, x: 3 * U, ax: 0, y, ay: 0.5, color: k === n - 1 ? p.T.acc : p.T.sub, mw: 0.05 }); pr.style.fontFamily = '"JetBrains Mono",monospace'; const t = tx(ln, "dk-b", { par: p, size: 3.4, x: 8 * U, ax: 0, y, ay: 0.5, color: k === n - 1 ? p.T.acc : p.T.ink, mw: (bw - 11 * U) / bw }); t.style.fontFamily = '"JetBrains Mono",monospace'; return [pr, t]; });
            K.layout && 0;
            beat(p, at0, 0, "panel"); beat(LB, 0.05, 0, "text");
            ls.forEach(([pr, t], k) => { const a = 0.12 + st(k, n); beat(pr, a, k, "text"); beat(t, a + 0.03, k, k === n - 1 ? "hero" : "text"); });
            return ls[n - 1][1];
          },
          mappin() {
            const sv = svg();
            const pts = [[0.08, 0.86], [0.3, 0.62], [0.52, 0.7], [0.7, 0.42]].map(([a, b]) => [a * bw, b * bh]);
            for (let k = 0; k < 5; k++) beat(sh(sv, "path", { d: "M" + (k * bw) / 4 + " " + bh * 0.25 + " L" + ((k * bw) / 4 + bw * 0.08) + " " + bh }, "line"), at0 + k * 0.03, k, "line");
            for (let k = 0; k < 3; k++) beat(sh(sv, "path", { d: "M0 " + (bh * (0.35 + k * 0.22)) + " H" + bw }, "line"), at0 + 0.05 + k * 0.03, k, "line");
            const riv = sh(sv, "path", { d: "M0 " + bh * 0.48 + " C" + bw * 0.3 + " " + bh * 0.4 + " " + bw * 0.5 + " " + bh * 0.95 + " " + bw + " " + bh * 0.78 }, "track"); riv.setAttribute("fill", "none"); riv.setAttribute("stroke", T.faint); riv.setAttribute("stroke-width", (2.4 * U).toFixed(1));
            const rt = sh(sv, "path", { d: "M" + pts.map((p) => p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" L"), "stroke-dasharray": (1 * U) + " " + (0.9 * U), "stroke-linecap": "round" }, "stroke");
            const st0 = sh(sv, "circle", { cx: pts[0][0], cy: pts[0][1], r: 1.4 * U }, "alt");
            const [px1, py1] = pts[3];
            const pin = document.createElementNS(NS, "g"); sv.appendChild(pin);
            const pinP = sh(sv, "path", { d: "M" + px1 + " " + py1 + " c" + (-4 * U) + " " + (-4.5 * U) + " " + (-5.5 * U) + " " + (-7 * U) + " " + (-5.5 * U) + " " + (-9.5 * U) + " a" + 5.5 * U + " " + 5.5 * U + " 0 0 1 " + 11 * U + " 0 c0 " + 2.5 * U + " " + (-1.5 * U) + " " + 5 * U + " " + (-5.5 * U) + " " + 9.5 * U + "z" }, "main"); pin.appendChild(pinP);
            const pc = K.s("circle", { cx: px1, cy: py1 - 9.5 * U, r: 2 * U, fill: GROUND }, pin);
            const card = panel(Math.max(0, Math.min(bw - 34 * U, px1 - 30 * U)), Math.max(0, py1 - 30 * U), 34 * U, 9 * U, { key: true, r: 1.4 });
            card.style.zIndex = 3;
            const ct = tx(S.word || S.phrase || items[0] || LAB, "dk-b", { par: card, size: 3.6, x: 17 * U, ax: 0.5, y: 4.5 * U, ay: 0.5, color: card.T.ink, mw: (30 * U) / bw });
            K.draw(rt, 0.1, Math.round((land - 0.2) * 30)); parts.push(rt); beat(riv, 0.05, 0, "shape"); beat(st0, 0.05, 0, "shape");
            tl.fromTo(pin, { y: -14 * U, opacity: 0 }, { y: 0, opacity: 1, duration: 10 * F, ease: M.ease === "steps(16)" || M.ease === "steps(12)" ? "bounce.out" : "bounce.out" }, land - 0.3); parts.push(pin);
            beat(card, land, 0, "panel"); beat(ct, land + 0.05, 0, "hero");
            land = Math.min(DUR - 0.8, land + 0.05);
            return ct;
          },
          ticker() {
            const w = S.word || (S.phrase.split(" ").sort((a, b) => b.length - a.length)[0]) || items[0] || heroText;
            const line = (S.phrase || items.join("  ·  ") || w).toUpperCase();
            const bands = [0.12, 0.44, 0.76].map((f, k) => {
              const b = K.mk("div", "", G); const hh = (k === 1 ? 13 : 8) * U;
              b.style.cssText = "position:absolute;left:" + px(-0.0 * U) + ";width:" + px(bw) + ";top:" + px(bh * f - hh / 2) + ";height:" + px(hh) + ";overflow:hidden;" + (k === 1 ? "" : "border-top:1px solid " + T.line + ";border-bottom:1px solid " + T.line);
              if (k === 1) { const pp = K.mk("div", "", b); pp.style.cssText = "position:absolute;inset:0;border-top:" + px(0.4 * U) + " solid " + K.ACC + ";border-bottom:" + px(0.4 * U) + " solid " + K.ACC; b.T = Object.assign({}, T, { ink: T.acc }); b.pp = pp; }
              return b;
            });
            const mq = [0, 2].map((k) => { const b = bands[k]; const t = K.mk("div", "dk-d", b); t.textContent = (line + "  ·  ").repeat(4); t.style.cssText += ";position:absolute;white-space:nowrap;top:50%;transform:translateY(-50%);font-size:" + px(4.2 * U) + ";color:" + (k ? T.sub : T.ink) + ";letter-spacing:0.02em"; t.setAttribute("data-deco", "1"); return t; });
            const hero = tx(w, "dk-d", { par: bands[1].pp, size: 8, x: bw / 2, ax: 0.5, y: 6.5 * U, ay: 0.5, color: bands[1].T.ink, mw: 0.92 });
            mq.forEach((t, k) => tl.fromTo(t, { x: k ? -60 * U : 0 }, { x: k ? 0 : -60 * U, duration: DUR, ease: "none" }, 0));
            beat(bands[0], at0, 0, "panel"); beat(bands[2], 0.08, 1, "panel"); beat(bands[1], 0.15, 0, "panel"); beat(hero, 0.25, 0, "hero");
            const lab = LAB ? cap(LAB, { y: bh * 0.44 - 9.5 * U, ay: 1 }) : null; beat(lab, 0.2, 1, "text");
            return hero;
          },
          cards() {
            const n = Math.min(4, items.length), cw = bw * 0.86, ch = Math.min(bh * 0.4, 20 * U), off = Math.min(9 * U, (bh - ch) / Math.max(1, n));
            const cs = items.slice(0, n).map((it, k) => {
              const x = AX === 0 ? k * 2 * U : (bw - cw) / 2 + (k - (n - 1) / 2) * 1.6 * U, y = k * off;
              const p = panel(x, y, cw, ch, { key: k === n - 1, r: 2 });
              p.style.zIndex = 2 + k; p.style.transform = "rotate(" + ((k - (n - 1) / 2) * 1.4).toFixed(1) + "deg)";
              const idx = tx(String(k + 1).padStart(2, "0"), "dk-d dk-num", { par: p, size: 3, x: 3 * U, ax: 0, y: off * 0.5 + 0.4 * U, ay: 0.5, color: p.T.acc, mw: 0.12 });
              const t = tx(it, "dk-b", { par: p, size: 3.6, x: 11 * U, ax: 0, y: off * 0.5 + 0.4 * U, ay: 0.5, color: p.T.ink, mw: (cw - 14 * U) / bw });
              return [p, idx, t];
            });
            cs.forEach(([p, i2, t], k) => { const a = st(k, n); beat(p, a, k, "panel"); beat(i2, a + 0.05, k, "text"); beat(t, a + 0.08, k, "text"); });
            return cs[n - 1][2];
          },
          headline() {
            const sv = svg();
            const r1 = sh(sv, "path", { d: "M0 0 H" + bw }, "stroke"), r2 = sh(sv, "path", { d: "M0 " + 1.4 * U + " H" + bw }, "line");
            const kick = cap(LAB || "Eilmeldung".slice(0, 0) || "—", { y: 3.6 * U, ay: 0, x: AX === 0 ? 0 : bw / 2 });
            const hl = tx(S.phrase || S.word, "dk-d", { size: 9, y: 9 * U, ay: 0, color: T.ink, lines: 3, mw: 1 });
            hl.style.lineHeight = "1.04"; hl.style.fontFamily = '"Playfair Display",serif'; hl.style.fontWeight = 800;
            const cols = 3, gw = (bw - 4 * U) / cols, lines = [];
            K.after(() => { const y0 = box(hl).b + 4 * U; lines.forEach(([l, c, r], k) => l.setAttribute("d", "M" + (c * (gw + 2 * U)) + " " + (y0 + r * 2.4 * U) + " H" + (c * (gw + 2 * U) + gw * (r === 4 ? 0.6 : 1)))); });
            for (let c = 0; c < cols; c++) for (let r = 0; r < 5; r++) { const l = sh(sv, "path", { d: "M0 0 H1", "stroke-linecap": "round" }, "line"); l.setAttribute("stroke", T.faint); l.setAttribute("stroke-width", (1 * U).toFixed(1)); lines.push([l, c, r]); }
            K.after(() => { const y0 = box(hl).b + 4 * U; lines.forEach(([l, c, r]) => l.setAttribute("d", "M" + (c * (gw + 2 * U)) + " " + (y0 + r * 2.4 * U) + " H" + (c * (gw + 2 * U) + gw * (r === 4 ? 0.6 : 1)))); });
            beat(r1, at0, 0, "line"); beat(r2, 0.04, 1, "line"); beat(kick, 0.05, 0, "text"); beat(hl, 0.1, 0, "hero"); lines.forEach(([l], k) => beat(l, 0.3 + k * 0.02, k, "line"));
            return hl;
          },
          polaroid() {
            const pw = Math.min(bw * 0.72, bh * 0.66), ph = pw * 1.18, x = AX === 0 ? 2 * U : (bw - pw) / 2, y = (bh - ph) / 2;
            const p = panel(x, y, pw, ph, { r: 0.4 });
            if (FI !== "duotone" && FI !== "brutal") { p.style.backgroundColor = SHEET; p.setAttribute("data-plate", SHEET); p.T = tok(SHEET); }
            p.style.transform = "rotate(-4deg)";
            const ph2 = pw - 6 * U;
            const ph1 = K.mk("div", "", p); ph1.style.cssText = "position:absolute;left:" + px(3 * U) + ";top:" + px(3 * U) + ";width:" + px(ph2) + ";height:" + px(ph2) + ";background:radial-gradient(circle at 30% 30%," + mix(K.ACC, K.BG, 0.55) + "," + mix(K.ACC, K.BG, 0.18) + ")";
            const isv = K.s("svg", { width: ph2, height: ph2, style: "position:absolute;left:" + px(3 * U) + ";top:" + px(3 * U) + ";overflow:visible" }, p); K.s("defs", {}, isv);
            const ic = icon(isv, iconOf(S.word + " " + S.phrase + " " + LAB), ph2 / 2, ph2 / 2, ph2 * 0.5, K.INK, 1.2);
            const cp = tx(S.word || S.phrase || LAB, "dk-i", { par: p, size: 4.6, x: pw / 2, ax: 0.5, y: pw + (ph - pw) / 2, ay: 0.5, color: p.T.ink, mw: (pw * 0.86) / bw });
            const tape = K.mk("div", "", p); tape.style.cssText = "position:absolute;left:" + px(pw / 2 - 7 * U) + ";top:" + px(-2 * U) + ";width:" + px(14 * U) + ";height:" + px(4 * U) + ";background:" + hexA(K.ACC2, 0.55) + ";transform:rotate(3deg)";
            beat(p, at0, 0, "panel"); tl.fromTo(ph1, { opacity: 0.15 }, { opacity: 1, duration: Math.max(0.4, land - 0.2), ease: "power1.in" }, 0.15);
            ic.querySelectorAll("path").forEach((q, k) => { K.draw(q, 0.25 + k * 0.1, 14); parts.push(q); });
            beat(cp, land - 0.2, 0, "hero");
            return cp;
          },
          sticky() {
            const n = Math.min(3, items.length), sz = Math.min(bw * 0.46, bh * 0.52);
            const pos = [[0.02, 0.04, -5], [0.5, 0.12, 4], [0.18, 0.5, -2]];
            const ns = items.slice(0, n).map((it, k) => {
              const [fx, fy, r] = pos[k];
              const c = k % 2 ? K.ACC2 : K.ACC;
              const p = panel(fx * bw, fy * bh, sz, sz, { r: 0.3 });
              const fill = FI === "outline" || FI === "neon" ? null : mix(c, GROUND, FI === "glass" ? 0.4 : 0.85);
              if (fill) { p.style.backgroundColor = fill; p.setAttribute("data-plate", fill); p.T = tok(fill); }
              p.style.transform = "rotate(" + r + "deg)"; p.style.zIndex = 2 + k;
              if (FI === "flat" || FI === "paper") p.style.boxShadow = "0 " + px(0.4 * U) + " " + px(0.8 * U) + " rgba(0,0,0,.18),0 " + px(1.6 * U) + " " + px(2.4 * U) + " rgba(0,0,0,.16)";
              const pinE = K.mk("div", "", p); pinE.style.cssText = "position:absolute;left:" + px(sz / 2 - 1.4 * U) + ";top:" + px(1.2 * U) + ";width:" + px(2.8 * U) + ";height:" + px(2.8 * U) + ";border-radius:50%;background:" + p.T.ink;
              const t = tx(it, "dk-b", { par: p, size: 4.4, x: sz / 2, ax: 0.5, y: sz * 0.55, ay: 0.5, color: p.T.ink, mw: (sz * 0.8) / bw, lines: 3 });
              t.style.fontWeight = 800;
              const sv = S.neg ? K.s("svg", { width: sz, height: sz, style: "position:absolute;left:0;top:0;overflow:visible" }, p) : null;
              const x = sv ? K.s("path", { d: "M" + sz * 0.15 + " " + sz * 0.3 + " L" + sz * 0.85 + " " + sz * 0.85 + " M" + sz * 0.85 + " " + sz * 0.3 + " L" + sz * 0.15 + " " + sz * 0.85, stroke: p.T.ink, "stroke-width": 0.6, "stroke-linecap": "round", fill: "none" }, sv) : null;
              return [p, t, x];
            });
            ns.forEach(([p, t, x], k) => { const a = st(k, n); beat(p, a, k, "panel"); beat(t, a + 0.06, k, "text"); if (x) { K.draw(x, land - 0.2 + k * 0.1, 6); parts.push(x); } });
            return ns[n - 1][1];
          },
          stamp() {
            const n = Math.min(3, items.length), sv = svg();
            const ls = items.slice(0, n).map((it, k) => { const y = bh * 0.12 + k * 9 * U; const t = tx(it, "dk-b", { size: 3.8, y, ay: 0.5, color: T.sub, mw: 0.9 }); const s2 = sh(sv, "path", { d: "M0 " + y + " H1", "stroke-linecap": "round" }, "stroke"); K.after(() => { const b = box(t); s2.setAttribute("d", "M" + (b.x - 1 * U) + " " + (b.cy) + " H" + (b.r + 1 * U)); }); return [t, s2]; });
            const sw = Math.min(bw * 0.82, 56 * U), sh2 = 20 * U, sx = AX === 0 ? 0 : (bw - sw) / 2, sy = bh * 0.12 + n * 9 * U + 4 * U;
            const stp = K.mk("div", "", G);
            stp.style.cssText = "position:absolute;left:" + px(sx) + ";top:" + px(sy) + ";width:" + px(sw) + ";height:" + px(sh2) + ";border:" + px(0.8 * U * SW) + " solid " + T.acc + ";outline:" + px(0.3 * U * SW) + " solid " + T.acc + ";outline-offset:" + px(0.9 * U) + ";border-radius:" + px(FI === "brutal" ? 0 : 1 * U) + ";transform:rotate(-8deg)";
            const stt = tx(S.stamp, "dk-d", { par: stp, size: 12, x: sw / 2, ax: 0.5, y: sh2 / 2, ay: 0.5, color: T.acc, mw: (sw * 0.86) / bw });
            stt.style.letterSpacing = "0.08em";
            stp.style.webkitMaskImage = "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.7' numOctaves='2' seed='11'/><feComponentTransfer><feFuncA type='discrete' tableValues='1 1 1 0.4 1 1'/></feComponentTransfer></filter><rect width='160' height='160' filter='url(%23n)'/></svg>\")";
            ls.forEach(([t, s2], k) => { beat(t, st(k, n) * 0.6, k, "text"); K.draw(s2, 0.25 + st(k, n) * 0.6, 6); parts.push(s2); });
            tl.fromTo(stp, { scale: M.ease === "elastic.out(1,0.5)" ? 0.3 : 1.9, opacity: 0, rotation: -14 }, { scale: 1, opacity: 1, rotation: -8, duration: (M.ease.startsWith("elastic") ? 16 : 5) * F, ease: M.ease.startsWith("elastic") ? M.ease : "expo.in" }, land - 0.15); parts.push(stp);
            K.punch(K.bp, land, 0.015);
            return stt;
          },
          flow() {
            const n = Math.min(4, items.length), nh = 9 * U, gap = (bh - n * nh) / Math.max(1, n - 1), nw = bw * 0.7, sv = svg();
            const nodes = items.slice(0, n).map((it, k) => {
              const x = AX === 0 ? (k % 2 ? bw - nw : 0) : (k % 2 ? bw - nw : 0), y = k * (nh + gap);
              const p = panel(x, y, nw, nh, { key: k === n - 1, r: 4.5 });
              const t = tx(it, "dk-b", { par: p, size: 3.6, x: nw / 2, ax: 0.5, y: nh / 2, ay: 0.5, color: p.T.ink, mw: (nw * 0.86) / bw });
              const ar = k < n - 1 ? sh(sv, "path", { d: "M" + (x + nw / 2) + " " + (y + nh) + " C" + (x + nw / 2) + " " + (y + nh + gap * 0.6) + " " + ((k % 2 ? 0 : bw - nw) + nw / 2) + " " + (y + nh + gap * 0.4) + " " + ((k % 2 ? 0 : bw - nw) + nw / 2) + " " + (y + nh + gap - 1.2 * U), "stroke-linecap": "round" }, "stroke") : null;
              const hd = k < n - 1 ? sh(sv, "path", { d: "M" + ((k % 2 ? 0 : bw - nw) + nw / 2 - 1.4 * U) + " " + (y + nh + gap - 2.8 * U) + " l" + 1.4 * U + " " + 1.6 * U + " l" + 1.4 * U + " " + -1.6 * U, "stroke-linecap": "round", "stroke-linejoin": "round" }, "stroke") : null;
              return [p, t, ar, hd];
            });
            nodes.forEach(([p, t, ar, hd], k) => { const a = st(k, n); beat(p, a, k, "panel"); beat(t, a + 0.05, k, "text"); if (ar) { K.draw(ar, a + 0.12, 7); parts.push(ar); beat(hd, a + 0.3, k, "shape"); } });
            return nodes[n - 1][1];
          },
          venn() {
            const sv = svg(), R = Math.min(bw * 0.3, bh * 0.36), cy = bh * 0.5, c1 = bw / 2 - R * 0.62, c2 = bw / 2 + R * 0.62;
            const a = sh(sv, "circle", { cx: c1, cy, r: R }, "alt"), b = sh(sv, "circle", { cx: c2, cy, r: R }, "alt");
            if (FI === "flat" || FI === "paper" || FI === "extruded") { a.setAttribute("fill-opacity", 0.45); b.setAttribute("fill-opacity", 0.45); }
            const clipId = id + "-vc"; const cp = K.s("clipPath", { id: clipId }, sv.querySelector("defs")); K.s("circle", { cx: c1, cy, r: R }, cp);
            const mid = sh(sv, "circle", { cx: c2, cy, r: R, "clip-path": "url(#" + clipId + ")" }, "main");
            const ta = tx(S.a ? S.a.t : items[0], "dk-b", { size: 3.4, x: c1 - R * 0.45, ax: 0.5, y: cy, ay: 0.5, mw: (R * 0.85) / bw, color: T.ink, lines: 2 });
            const tb = tx(S.b ? S.b.t : items[1], "dk-b", { size: 3.4, x: c2 + R * 0.45, ax: 0.5, y: cy, ay: 0.5, mw: (R * 0.85) / bw, color: T.ink, lines: 2 });
            const mg = FI === "outline" || FI === "neon" || FI === "halftone" || FI === "glass" ? GROUND : FI === "brutal" || FI === "duotone" ? K.ACC : FI === "paper" ? T.acc : T.fill;
            const tm = tx(S.word || LAB, "dk-d", { size: 3.6, x: bw / 2, ax: 0.5, y: cy, ay: 0.5, mw: (R * 0.7) / bw, color: K.cr(K.INK, mg) > K.cr(K.BG, mg) ? K.INK : K.BG, lines: 2 });
            tm.setAttribute("data-plate", mg);
            beat(a, at0, 0, "shape"); beat(b, st(1, 3), 1, "shape"); beat(ta, 0.08, 0, "text"); beat(tb, st(1, 3) + 0.08, 1, "text"); beat(mid, land - 0.2, 0, "shape"); beat(tm, land - 0.1, 0, "hero");
            return tm;
          },
          quote() {
            const sv = svg();
            const qx = AX === 0 ? 0 : bw / 2 - 9 * U, qs = 18 * U;
            const q = sh(sv, "path", { d: "M" + qx + " " + (qs * 0.9) + " q0 " + (-qs * 0.6) + " " + qs * 0.4 + " " + (-qs * 0.85) + " M" + qx + " " + qs * 0.9 + " a" + qs * 0.2 + " " + qs * 0.2 + " 0 1 0 0.1 0 M" + (qx + qs * 0.6) + " " + (qs * 0.9) + " q0 " + (-qs * 0.6) + " " + qs * 0.4 + " " + (-qs * 0.85) + " M" + (qx + qs * 0.6) + " " + qs * 0.9 + " a" + qs * 0.2 + " " + qs * 0.2 + " 0 1 0 0.1 0", "stroke-linecap": "round" }, "stroke");
            q.setAttribute("stroke-width", (1.1 * U * SW).toFixed(1));
            // 1.7.3 (5 fps check): the glyph's dots reach 1.3 qs down and ran into the first line; the text starts below them
            const ph = tx(S.phrase || S.word, "dk-i", { size: 8, y: qs * 1.35 + 3 * U, ay: 0, color: T.ink, lines: 4, mw: 1 });
            ph.style.lineHeight = "1.12";
            const rl = sh(sv, "path", { d: "M0 0 H1" }, "line");
            K.after(() => { const b = box(ph); const x = AX === 0 ? 0 : bw / 2 - 8 * U; rl.setAttribute("d", "M" + x + " " + (b.b + 4 * U) + " H" + (x + 16 * U)); });
            K.draw(q, at0, 12); parts.push(q); beat(ph, 0.12, 0, "hero"); beat(rl, land - 0.1, 0, "line");
            return ph;
          },
          rank() {
            const n = Math.min(5, items.length), rh = Math.min(bh / n, 11 * U), sv = svg(), y0 = (bh - rh * n) / 2;
            const vmax = Math.max(...S.vals.filter(Number.isFinite), 0);
            const rows = items.slice(0, n).map((it, k) => {
              const y = y0 + k * rh, cy = y + rh / 2;
              const nb = tx(String(k + 1), "dk-d dk-num", { size: 6, x: 0, ax: 0, y: cy, ay: 0.5, color: k === 0 ? T.acc : T.sub, mw: 0.12 });
              const t = tx(it, "dk-b", { size: 3.4, x: 10 * U, ax: 0, y: cy - 1.6 * U, ay: 0.5, color: T.ink, mw: (bw - 12 * U) / bw });
              const f = vmax > 0 && Number.isFinite(S.vals[k]) ? S.vals[k] / vmax : 1 - k * 0.16;
              const tr = sh(sv, "rect", { x: 10 * U, y: cy + 1.4 * U, width: bw - 10 * U, height: 1.6 * U, rx: 0.8 * U }, "track");
              const br = sh(sv, "rect", { x: 10 * U, y: cy + 1.4 * U, width: (bw - 10 * U) * Math.max(0.05, f), height: 1.6 * U, rx: FI === "brutal" ? 0 : 0.8 * U }, k === 0 ? "main" : "alt");
              br.style.transformBox = "fill-box"; br.style.transformOrigin = "0% 50%";
              return [nb, t, tr, br];
            });
            rows.forEach(([nb, t, tr, br], k) => { const a = st(k, n); beat(nb, a, k, "text"); beat(t, a + 0.04, k, "text"); beat(tr, a, k, "shape"); tl.fromTo(br, { scaleX: 0 }, { scaleX: 1, duration: 0.6, ease: M.ease, immediateRender: true }, a + 0.1); parts.push(br); });
            return rows[0][1];
          },
          beforeafter() {
            const a = S.a, b = S.b, cw = bw, ch = bh * 0.82, y = bh * 0.09;
            const p = panel(0, y, cw, ch, { r: 2 });
            const half = K.mk("div", "", p); half.style.cssText = "position:absolute;top:0;bottom:0;left:50%;right:0;background:" + (FI === "outline" || FI === "neon" ? "transparent" : mix(K.ACC, p.T.g, FI === "duotone" ? 1 : 0.22));
            const hg = FI === "outline" || FI === "neon" ? p.T.g : mix(K.ACC, p.T.g, FI === "duotone" ? 1 : 0.22);
            half.setAttribute("data-plate", hg); const HT = tok(hg);
            const col = (c, x0, TT, par, key) => [tx(c === a ? "VORHER" : "NACHHER", "dk-b dk-cap", { par, size: 1.9, x: cw * 0.25, ax: 0.5, y: ch * 0.2, ay: 0.5, color: TT.sub, mw: 0.4 }), tx(c.t, "dk-d", { par, size: 4.6, x: cw * 0.25, ax: 0.5, y: ch * 0.48, ay: 0.5, color: key ? TT.acc === TT.ink ? TT.ink : TT.ink : TT.ink, mw: (cw * 0.42) / bw, lines: 3 }), c.v != null ? tx(K.fmt(c.v, K.decOf(c.v)) + (S.unit ? " " + S.unit : ""), "dk-b dk-num", { par, size: 3.6, x: cw * 0.25, ax: 0.5, y: ch * 0.75, ay: 0.5, color: key ? TT.acc : TT.sub, mw: (cw * 0.42) / bw }) : null];
            const left = K.mk("div", "", p); left.style.cssText = "position:absolute;top:0;bottom:0;left:0;width:50%";
            const ca = col(a, 0, p.T, left, false), cb = col(b, 0, HT, half, true);
            const hd = K.mk("div", "", p); hd.style.cssText = "position:absolute;top:0;bottom:0;left:50%;width:" + px(0.5 * U) + ";margin-left:" + px(-0.25 * U) + ";background:" + T.ink;
            const kn = K.mk("div", "", hd); kn.style.cssText = "position:absolute;top:50%;left:50%;width:" + px(6 * U) + ";height:" + px(6 * U) + ";margin:" + px(-3 * U) + " 0 0 " + px(-3 * U) + ";border-radius:50%;background:" + T.ink;
            beat(p, at0, 0, "panel"); ca.forEach((e, k) => beat(e, 0.08 + k * 0.05, k, "text"));
            tl.fromTo(half, { clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)", duration: Math.max(0.4, land - 0.3), ease: M.ease.startsWith("steps") ? "power2.inOut" : M.ease }, 0.3); parts.push(half);
            tl.fromTo(hd, { left: "0%" }, { left: "50%", duration: Math.max(0.4, land - 0.3), ease: M.ease.startsWith("steps") ? "power2.inOut" : M.ease }, 0.3);
            cb.forEach((e, k) => beat(e, land - 0.15 + k * 0.05, k, k === 1 ? "hero" : "text"));
            return cb[1];
          },
          statgrid() {
            const n = Math.min(4, items.length), cols = 2, rows = Math.ceil(n / 2), g = 2.4 * U, cw = (bw - g) / 2, ch = Math.min((bh - g * (rows - 1)) / rows, cw * 0.9);
            const y0 = (bh - (ch * rows + g * (rows - 1))) / 2;
            const tiles = items.slice(0, n).map((it, k) => {
              const x = (k % cols) * (cw + g), y = y0 + Math.floor(k / cols) * (ch + g);
              const p = panel(x, y, n === 3 && k === 2 ? bw : cw, ch, { key: k === n - 1, r: 1.8 });
              const isv = K.s("svg", { width: 8 * U, height: 8 * U, style: "position:absolute;left:" + px(2.6 * U) + ";top:" + px(2.6 * U) + ";overflow:visible" }, p); K.s("defs", {}, isv);
              icon(isv, iconOf(it), 4 * U, 4 * U, 6.4 * U, p.T.acc, 1.8);
              const hasV = Number.isFinite(S.vals[k]);
              const v = hasV ? tx(K.fmt(S.vals[k], K.decOf(S.vals[k])) + (inlineUnit ? S.unit : ""), "dk-d dk-num", { par: p, size: 6, x: 2.6 * U, ax: 0, y: ch - 8 * U, ay: 1, color: p.T.ink, mw: (cw * 0.84) / bw }) : null;
              const t = tx(it, "dk-b", { par: p, size: 3.2, x: 2.6 * U, ax: 0, y: ch - 2.6 * U, ay: 1, color: hasV ? p.T.sub : p.T.ink, mw: (((n === 3 && k === 2) ? bw : cw) * 0.84) / bw, lines: 2 });
              return [p, isv, v, t];
            });
            tiles.forEach(([p, i2, v, t], k) => { const a = st(k, n); beat(p, a, k, "panel"); beat(i2, a + 0.05, k, "shape"); beat(v, a + 0.08, k, "hero"); beat(t, a + 0.1, k, "text"); });
            return tiles[n - 1][3];
          },
          wordstack() {
            const ws = (S.phrase || S.word).split(" ").filter(Boolean).slice(0, 6);
            const hi = S.word && ws.findIndex((w) => w.toLowerCase().replace(/[^\p{L}\d]/gu, "") === S.word.toLowerCase().replace(/[^\p{L}\d]/gu, ""));
            const key = hi >= 0 ? hi : ws.reduce((m, w, k) => (w.length > ws[m].length ? k : m), 0);
            const n = ws.length, lh = bh / n;
            const ls = ws.map((w, k) => {
              const big = k === key, size = big ? 13 : w.length <= 3 ? 7 : 9;
              const e = tx(w, k % 2 && !big ? "dk-i" : "dk-d", { size, y: lh * (k + 0.5), ay: 0.5, mw: big ? 1 : 0.9, color: big ? T.ink : k % 2 ? T.sub : T.ink });
              if (big) { e.style.color = T.acc; e.style.borderBottom = px(0.5 * U) + " solid " + K.ACC; }
              return e;
            });
            ls.forEach((e, k) => beat(e, st(k, n), k, k === key ? "hero" : "text"));
            land = Math.min(land, st(key, n) + 0.3);
            return ls[key];
          },
          // ---- the UI-component archetypes of the owner's clean-UI references (they work in every finish)
          slider() {
            const txt = S.phrase || LAB || S.word;
            const frac = S.unit === "%" && S.value != null ? clamp1(S.value / 100) : 0.72;
            const head = tx(txt, "dk-b", { size: 3.6, y: bh * 0.18, ay: 0.5, color: T.ink, lines: 3, mw: 0.92 });
            const sv = svg(), y = bh * 0.62, x0 = 2 * U, x1 = bw - 2 * U;
            const tr = sh(sv, "rect", { x: x0, y: y - 0.45 * U, width: x1 - x0, height: 0.9 * U, rx: 0.45 * U }, "track");
            const fl = sh(sv, "rect", { x: x0, y: y - 0.45 * U, width: 0.01, height: 0.9 * U, rx: 0.45 * U }, "main");
            fl.setAttribute("fill", FI === "outline" || FI === "neon" ? "none" : FI === "cine" ? T.ink : K.ACC === GROUND ? T.ink : T.ink);
            const kn = sh(sv, "circle", { cx: x0, cy: y, r: 2 * U }, "alt"); kn.setAttribute("fill", CARD); kn.setAttribute("stroke", T.ink); kn.setAttribute("stroke-width", (0.35 * U * SW).toFixed(2)); kn.__mg = 1;
            const ticks = [0, 0.5, 1].map((f) => tx(f === 0 ? "0" : f === 1 ? "100" : "50", "dk-b dk-num", { size: 1.8, x: x0 + (x1 - x0) * f, ax: f === 0 ? 0 : f === 1 ? 1 : 0.5, y: y + 4 * U, ay: 0, color: T.sub, mw: 0.12 }));
            const val = S.value != null ? numText({ size: 6, x: x0, ax: 0.5, y: y - 4.2 * U, ay: 1, mw: 0.4 }) : null;
            beat(head, at0, 0, "hero"); beat(tr, 0.1, 0, "shape"); beat(kn, 0.15, 0, "shape"); ticks.forEach((e, k) => beat(e, 0.2 + k * 0.05, k, "text")); beat(val, 0.2, 1, "text");
            drive((p) => { const x = x0 + (x1 - x0) * frac * Math.max(0, p); fl.setAttribute("width", Math.max(0.01, x - x0).toFixed(1)); kn.setAttribute("cx", x.toFixed(1)); if (val) val.style.left = px(x - val.offsetWidth / 2); }, 0.3, land - 0.3);
            if (val) countIn(val, 0.3, land - 0.3);
            return head;
          },
          toggle() {
            const txt = S.phrase || items[0] || S.word;
            const pw = bw, ph = Math.min(bh * 0.5, 24 * U), y = (bh - ph) / 2 + (LAB ? 3 * U : 0);
            const p = panel(0, y, pw, ph, { r: 2 });
            const bar = null;
            const bt = LAB ? cap(LAB, { x: 3 * U, ax: 0, y: y - 2.6 * U, ay: 1, mw: 0.8 }) : null;
            const t = tx(txt, "dk-b", { par: p, size: 3.6, x: 4 * U, ax: 0, y: ph / 2, ay: 0.5, color: p.T.ink, mw: (pw - 22 * U) / bw, lines: 2 });
            const sw = K.mk("div", "", p), on = !S.neg;
            sw.style.cssText = "position:absolute;right:" + px(4 * U) + ";top:" + px(ph / 2 - 2.6 * U) + ";width:" + px(9.4 * U) + ";height:" + px(5.2 * U) + ";border-radius:" + px(2.6 * U) + ";background:" + mix(p.T.ink, p.T.g, 0.2);
            const kb = K.mk("div", "", sw); kb.style.cssText = "position:absolute;top:" + px(0.5 * U) + ";left:" + px(0.5 * U) + ";width:" + px(4.2 * U) + ";height:" + px(4.2 * U) + ";border-radius:50%;background:" + (LIGHT ? "#ffffff" : p.T.ink) + ";box-shadow:0 1px 3px rgba(0,0,0,.25)";
            beat(p, at0, 0, "panel"); beat(bar, 0.05, 1, "panel"); beat(bt, 0.1, 1, "text"); beat(t, 0.12, 0, "hero"); beat(sw, 0.2, 2, "panel");
            if (!on) gsap.set(kb, { x: 4.2 * U });
            tl.fromTo(kb, { x: on ? 0 : 4.2 * U }, { x: on ? 4.2 * U : 0, duration: (REF ? 3 : 7) * F, ease: REF ? "power2.out" : "power3.inOut", immediateRender: false }, land - 0.1);
            tl.fromTo(sw, { backgroundColor: on ? mix(p.T.ink, p.T.g, 0.2) : FI === "cine" ? HL : K.ACC }, { backgroundColor: on ? (FI === "cine" ? HL : FI === "soft" ? p.T.ink : K.ACC) : mix(p.T.ink, p.T.g, 0.2), duration: (REF ? 3 : 7) * F, ease: "power3.inOut", immediateRender: false }, land - 0.1);
            return t;
          },
          profile() {
            const name = S.word || LAB || items[0];
            const sub = S.phrase && S.phrase !== name ? S.phrase : LAB && LAB !== name ? LAB : "";
            const pw = bw, ph = Math.min(bh * 0.62, 30 * U), y = (bh - ph) / 2;
            const p = panel(0, y, pw, ph, { r: 2.2 });
            const tb = K.mk("div", "", p); tb.style.cssText = "position:absolute;left:0;right:0;top:0;height:" + px(3.2 * U) + ";background:" + (FI === "cine" ? HL : p.T.ink) + ";border-radius:" + px(2 * U) + " " + px(2 * U) + " 0 0";
            const av = K.mk("div", "", p); const as = ph * 0.46;
            av.style.cssText = "position:absolute;left:" + px(3.5 * U) + ";top:" + px(ph * 0.3) + ";width:" + px(as) + ";height:" + px(as) + ";border-radius:" + px(1.4 * U) + ";background:radial-gradient(circle at 35% 30%," + mix(K.ACC, K.BG, 0.5) + "," + mix(K.ACC2, K.BG, 0.25) + ")";
            const isv = K.s("svg", { width: as, height: as, style: "position:absolute;left:0;top:0;overflow:visible" }, av); K.s("defs", {}, isv);
            icon(isv, "user", as / 2, as / 2, as * 0.62, K.INK, 1.4);
            const tx0 = 3.5 * U + as + 3 * U, tw = pw - tx0 - 10 * U;
            const nm = tx(name, "dk-d", { par: p, size: 5.6, x: tx0, ax: 0, y: ph * 0.42, ay: 0.5, color: p.T.ink, mw: tw / bw });
            const sb = sub ? tx(sub, "dk-b", { par: p, size: 2.4, x: tx0, ax: 0, y: ph * 0.58, ay: 0.5, color: p.T.sub, mw: tw / bw }) : null;
            const pr = K.mk("div", "", p); pr.style.cssText = "position:absolute;left:" + px(tx0) + ";top:" + px(ph * 0.72) + ";width:" + px(tw) + ";height:" + px(1 * U) + ";border-radius:" + px(0.5 * U) + ";background:" + mix(p.T.ink, p.T.g, 0.12) + ";overflow:hidden";
            const pf = K.mk("div", "", pr); pf.style.cssText = "position:absolute;inset:0;background:" + (FI === "cine" ? HL : p.T.ink) + ";transform-origin:0 50%";
            const lsv = K.s("svg", { width: 8 * U, height: 9 * U, style: "position:absolute;right:" + px(3 * U) + ";top:" + px(ph * 0.3) + ";overflow:visible" }, p);
            const body = K.s("rect", { x: 0.6 * U, y: 3.8 * U, width: 6.8 * U, height: 5 * U, rx: 1 * U, fill: p.T.ink }, lsv);
            const shk = K.s("path", { d: "M" + 1.9 * U + " " + 3.8 * U + " V" + 2.4 * U + " a" + 2.1 * U + " " + 2.1 * U + " 0 0 1 " + 4.2 * U + " 0 V" + 3.8 * U, fill: "none", stroke: p.T.ink, "stroke-width": 0.7, "stroke-linecap": "round" }, lsv);
            beat(p, at0, 0, "panel"); beat(tb, 0.05, 0, "mark"); beat(av, 0.1, 1, "panel"); beat(nm, 0.15, 0, "hero"); beat(sb, 0.22, 1, "text"); beat(pr, 0.25, 2, "panel"); beat(body, 0.3, 0, "shape");
            tl.fromTo(pf, { scaleX: 0 }, { scaleX: 0.62, duration: Math.max(0.4, land - 0.3), ease: M.ease.startsWith("steps") ? "power2.out" : M.ease, immediateRender: true }, 0.3);
            tl.fromTo(shk, { y: -1.4 * U }, { y: 0, duration: 5 * F, ease: "back.out(2.5)", immediateRender: true }, land);
            return nm;
          },
          pill() {
            const txt = S.phrase || S.word || LAB || items[0];
            const sv = svg();
            const sk = [0, 1, 2, 3].map((k) => { const l = sh(sv, "rect", { x: 0, y: bh * 0.12 + k * 4 * U, width: bw * (0.86 - k * 0.14), height: 1.6 * U, rx: 0.8 * U }, "track"); return l; });
            const ph = 10 * U, y = bh * 0.52;
            const meas = tx(txt, "dk-b", { size: 3.8, x: 0, ax: 0, y: -999, ay: 0, color: T.ink, mw: 0.8 }); const w = Math.min(bw, meas.offsetWidth + 15 * U); meas.remove();
            const p = panel(AX === 0 ? 0 : (bw - w) / 2, y, w, ph, { r: 5 });
            // 1.7.3 (owner: never a pill / outline around words): the alert line stands free, no border around the text
            p.style.backgroundColor = "transparent"; p.style.boxShadow = "none"; p.style.border = "none"; p.setAttribute("data-plate", GROUND); p.T = Object.assign({}, T, { ink: T.acc });
            const isv = K.s("svg", { width: 6 * U, height: 6 * U, style: "position:absolute;left:" + px(3 * U) + ";top:" + px(2 * U) + ";overflow:visible" }, p);
            K.s("circle", { cx: 3 * U, cy: 3 * U, r: 2.6 * U, fill: "none", stroke: p.T.ink, "stroke-width": 0.45 }, isv);
            K.s("path", { d: "M" + 3 * U + " " + 1.6 * U + " V" + 3.4 * U + " M" + 3 * U + " " + 4.3 * U + " V" + 4.4 * U, stroke: p.T.ink, "stroke-width": 0.5, "stroke-linecap": "round", fill: "none" }, isv);
            const t = tx(txt, "dk-b", { par: p, size: 3.8, x: 10.5 * U, ax: 0, y: ph / 2, ay: 0.5, color: p.T.ink, mw: (w - 13 * U) / bw });
            t.style.fontWeight = 800;
            const lab = LAB && LAB !== txt ? cap(LAB, { y: y - 3 * U, ay: 1 }) : null;
            sk.forEach((l, k) => beat(l, k * 0.04, k, "shape")); beat(lab, 0.1, 0, "text"); beat(p, 0.3, 0, "panel"); beat(t, 0.36, 0, "hero");
            tl.fromTo(p, { x: 0 }, { keyframes: [{ x: -0.8 * U, duration: 0.05 }, { x: 0.8 * U, duration: 0.05 }, { x: -0.4 * U, duration: 0.05 }, { x: 0, duration: 0.05 }], ease: "none" }, land + 0.15);
            return t;
          },
          browser() {
            const pw = bw, ph = bh * 0.92;
            const p = panel(0, (bh - ph) / 2, pw, ph, { r: 1.6 });
            const tb = K.mk("div", "", p); tb.style.cssText = "position:absolute;left:0;right:0;top:0;height:" + px(6 * U) + ";border-bottom:1px solid " + mix(p.T.ink, p.T.g, 0.12);
            [0, 1, 2].forEach((k) => { const d = K.mk("div", "", tb); d.style.cssText = "position:absolute;top:" + px(2.2 * U) + ";left:" + px(2.6 * U + k * 2.4 * U) + ";width:" + px(1.5 * U) + ";height:" + px(1.5 * U) + ";border-radius:50%;background:" + mix(p.T.ink, p.T.g, k === 0 ? 0.5 : 0.22); });
            const url = K.mk("div", "", tb); url.style.cssText = "position:absolute;top:" + px(1.5 * U) + ";left:" + px(12 * U) + ";right:" + px(4 * U) + ";height:" + px(3 * U) + ";border-radius:" + px(1.5 * U) + ";background:" + mix(p.T.ink, p.T.g, 0.07);
            const hasN = S.value != null;
            const big = hasN ? tx(numHtml(0, p.T.acc), "dk-d dk-num", { par: p, html: true, lock: numHtml(S.value, p.T.acc), size: 13, x: 5 * U, ax: 0, y: ph * 0.45, ay: 0.5, color: p.T.ink, mw: ((pw - 10 * U) * 0.95) / bw }) : tx(S.word || S.phrase, "dk-d", { par: p, size: 9, x: 5 * U, ax: 0, y: ph * 0.45, ay: 0.5, color: p.T.ink, mw: ((pw - 10 * U) * 0.95) / bw, lines: 2 });
            big.style.letterSpacing = "-0.03em";
            const lab = LAB ? tx(LAB, "dk-b", { par: p, size: 2.6, x: 5 * U, ax: 0, y: ph * 0.25, ay: 0.5, color: p.T.sub, mw: ((pw - 10 * U) * 0.9) / bw }) : null;
            const uw = S.unit && !inlineUnit && hasN ? tx(S.unit, "dk-b", { par: p, size: 3, x: 5 * U, ax: 0, y: ph * 0.6, ay: 0.5, color: p.T.acc, mw: 0.5 }) : null;
            const sk = [0, 1, 2].map((k) => { const d = K.mk("div", "", p); d.style.cssText = "position:absolute;left:" + px(5 * U) + ";top:" + px(ph * (0.72 + k * 0.07)) + ";width:" + px((pw - 10 * U) * (0.9 - k * 0.22)) + ";height:" + px(1.2 * U) + ";border-radius:" + px(0.6 * U) + ";background:" + mix(p.T.ink, p.T.g, 0.1); return d; });
            beat(p, at0, 0, "panel"); beat(tb, 0.05, 0, "mark"); beat(lab, 0.1, 1, "text"); beat(big, 0.12, 0, "hero"); beat(uw, 0.2, 1, "text"); sk.forEach((d, k) => beat(d, 0.25 + k * 0.06, k, "mark"));
            if (hasN) countIn(big, 0.15, land - 0.15);
            return big;
          },
          loader() {
            const txt = S.phrase || LAB || S.word;
            const sv = svg(), R = Math.min(bw, bh) * 0.17, cx = AX === 0 ? R + 1 * U : bw / 2, cy = bh * 0.32;
            const tr = sh(sv, "circle", { cx, cy, r: R }, "track"); tr.setAttribute("fill", "none"); tr.setAttribute("stroke", mix(T.ink, GROUND, 0.1)); tr.setAttribute("stroke-width", (1.2 * U * SW).toFixed(1));
            const C = 2 * Math.PI * R;
            const ar = sh(sv, "circle", { cx, cy, r: R, "stroke-linecap": "round", "stroke-dasharray": (C * 0.75).toFixed(1) + " " + C.toFixed(1) }, "stroke"); ar.setAttribute("stroke-width", (1.2 * U * SW).toFixed(1));
            const ck = sh(sv, "path", { d: "M" + (cx - R * 0.38) + " " + (cy + R * 0.02) + " L" + (cx - R * 0.08) + " " + (cy + R * 0.32) + " L" + (cx + R * 0.42) + " " + (cy - R * 0.3), "stroke-linecap": "round", "stroke-linejoin": "round" }, "stroke"); ck.setAttribute("stroke-width", (1.2 * U * SW).toFixed(1));
            const t = tx(txt, "dk-d", { size: 5, x: AX === 0 ? 0 : bw / 2, y: cy + R + 6 * U, ay: 0, color: T.ink, lines: 3, mw: 1 });
            beat(tr, at0, 0, "shape"); beat(ar, at0, 0, "shape"); beat(t, 0.15, 0, "hero");
            tl.fromTo(ar, { rotation: 0, svgOrigin: cx + " " + cy }, { rotation: 720, svgOrigin: cx + " " + cy, duration: land, ease: "none", immediateRender: true }, 0);
            tl.fromTo(ar, { attr: { "stroke-dasharray": (C * 0.75).toFixed(1) + " " + C.toFixed(1) } }, { attr: { "stroke-dasharray": C.toFixed(1) + " " + C.toFixed(1) }, duration: 0.3, ease: "power2.out", immediateRender: false }, land - 0.2);
            K.draw(ck, land + 0.05, 6); parts.push(ck);
            return t;
          },
          dotmatrix() {
            const FONT = { 0: "01110100011001110101110011000101110", 1: "00100011000010000100001000010001110", 2: "01110100010000100010001000100011111", 3: "11111000100010000010000011000101110", 4: "00010001100101010010111110001000010", 5: "11111100001111000001000011000101110", 6: "00110010001000011110100011000101110", 7: "11111000010001000100010000100001000", 8: "01110100011000101110100011000101110", 9: "01110100011000101111000010001001100", ".": "00000000000000000000000000110001100", ",": "00000000000000000000001100010001000", "%": "11000110010001000100010000100110011", "+": "00000001000010011111001000010000000", "-": "00000000000000011111000000000000000" };
            const s = K.fmt(S.value, dec).slice(0, 7) + (S.unit === "%" ? "%" : "");
            const cs = [...s].filter((c) => FONT[c]);
            const cols = cs.length * 6 - 1, cell = Math.min((bw * 0.98) / cols, (bh * 0.55) / 7), dw = cols * cell, x0 = AX === 0 ? 0 : (bw - dw) / 2, y0 = bh * 0.2;
            const sv = svg();
            const on = [], off = [];
            cs.forEach((c, ci) => { for (let r = 0; r < 7; r++) for (let q = 0; q < 5; q++) { const lit = FONT[c][r * 5 + q] === "1"; const d = K.s("circle", { cx: x0 + (ci * 6 + q + 0.5) * cell, cy: y0 + (r + 0.5) * cell, r: cell * 0.36, fill: lit ? (FI === "soft" ? ((ci * 7 + r * 3 + q) % 11 === 0 ? K.ACC : T.ink) : FI === "cine" ? (LIGHT ? K.ACC : HL) : K.ACC) : FI === "soft" ? (LIGHT ? "#D9D9DE" : "#2A2A30") : mix(T.ink, GROUND, 0.08) }, sv); (lit ? on : off).push([d, ci * 6 + q]); } });
            const uw = S.unit && S.unit !== "%" ? tx(S.unit, "dk-d", { size: 5, y: y0 + 7 * cell + 4 * U, ay: 0, color: T.ink, mw: 0.9 }) : null;
            const lab = LAB ? cap(LAB, { y: y0 - 3 * U, ay: 1 }) : null;
            off.forEach(([d]) => gsap.set(d, { opacity: 1 }));
            tl.fromTo(off.map((x) => x[0]), { opacity: 0 }, { opacity: 1, duration: 4 * F, stagger: 0.002, ease: "none" }, 0);
            const span2 = Math.max(0.4, land - 0.2);
            on.forEach(([d, col]) => tl.fromTo(d, { opacity: 0, scale: M.ease.startsWith("elastic") ? 0 : 1, transformOrigin: "50% 50%" }, { opacity: 1, scale: 1, duration: 3 * F, ease: M.ease.startsWith("steps") ? "steps(1)" : "power2.out" }, 0.15 + (span2 * col) / cols));
            parts.push(...on.map((x) => x[0]));
            beat(lab, 0.05, 0, "text"); beat(uw, land - 0.1, 1, "text");
            return uw || lab;
          },
          mosaic() {
            const txt = S.phrase || S.word || LAB;
            const cols = 4, rows = 5, g = 0.8 * U, cw = (bw - g * (cols - 1)) / cols, ch = (bh - g * (rows - 1)) / rows;
            const tiles = [];
            for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
              const e = K.mk("div", "", G); const a = rr(), b = rr();
              e.style.cssText = "position:absolute;left:" + px(c * (cw + g)) + ";top:" + px(r * (ch + g)) + ";width:" + px(cw) + ";height:" + px(ch) + ";border-radius:" + px(FI === "brutal" ? 0 : 0.6 * U) + ";background:linear-gradient(" + Math.round(a * 360) + "deg," + mix(b > 0.5 ? K.ACC : K.ACC2, K.BG, 0.15 + a * 0.5) + "," + mix(K.INK, K.BG, 0.1 + b * 0.35) + ")";
              e.setAttribute("data-deco", "1");
              tiles.push(e);
            }
            const order = tiles.map((t, k) => [t, rr()]).sort((x, y) => x[1] - y[1]).map((x) => x[0]);
            order.forEach((t, k) => M.box(t, (k / order.length) * Math.max(0.4, land - 0.2), k));
            const bar = null;
            tiles.forEach((tt) => (tt.style.top = px(parseFloat(tt.style.top) * 0.78)));
            const t = tx(txt, "dk-d", { size: 4.6, y: bh * 0.86, ay: 0.5, color: T.ink, mw: 1, lines: 2 });
            beat(t, land - 0.05, 0, "hero");
            return t;
          },
          bignum() {
            const pw = bw, ph = Math.min(bh * 0.7, 36 * U), y = (bh - ph) / 2;
            const p = panel(0, y, pw, ph, { r: 1.6 });
            const lab = LAB ? tx(LAB, "dk-b", { par: p, size: 2.6, x: 5 * U, ax: 0, y: ph * 0.2, ay: 0.5, color: p.T.sub, mw: ((pw - 10 * U) * 0.9) / bw }) : null;
            const big = tx(numHtml(0, p.T.acc), "dk-d dk-num", { par: p, html: true, lock: numHtml(S.value, p.T.acc), size: 16, x: pw / 2, ax: 0.5, y: ph * 0.52, ay: 0.5, color: p.T.ink, mw: ((pw - 10 * U) * 0.95) / bw });
            big.style.letterSpacing = "-0.04em";
            const uw = S.unit && !inlineUnit ? tx(S.unit, "dk-b", { par: p, size: 3.2, x: pw - 5 * U, ax: 1, y: ph * 0.8, ay: 0.5, color: p.T.ink, mw: 0.6 }) : null;
            const dot = K.mk("div", "", p); dot.style.cssText = "position:absolute;left:" + px(5 * U) + ";top:" + px(ph * 0.8 - 0.6 * U) + ";width:" + px(1.2 * U) + ";height:" + px(1.2 * U) + ";border-radius:50%;background:" + K.ACC;
            beat(p, at0, 0, "panel"); beat(lab, 0.08, 1, "text"); beat(big, 0.1, 0, "hero"); beat(uw, land - 0.15, 2, "text"); beat(dot, land - 0.1, 0, "mark");
            countIn(big, 0.12, land - 0.12);
            return big;
          },
          photoline() {
            const n = Math.min(3, items.length), fw = Math.min(bw * 0.3, (bw - (n - 1) * 5 * U) / n), fh = fw * 0.82, gap = (bw - n * fw) / Math.max(1, n - 1), y = bh * 0.3;
            const sv = svg();
            const fr = items.slice(0, n).map((it, k) => {
              const x = k * (fw + gap);
              const p = panel(x, y, fw, fh, { r: 0.3 });
              const fbg = FI === "duotone" || FI === "brutal" || FI === "cine" ? null : SHEET;
              if (fbg) { p.style.backgroundColor = fbg; p.setAttribute("data-plate", fbg); p.T = tok(fbg); }
              const ph = K.mk("div", "", p); ph.style.cssText = "position:absolute;left:" + px(1.2 * U) + ";top:" + px(1.2 * U) + ";right:" + px(1.2 * U) + ";bottom:" + px(1.2 * U) + ";background:linear-gradient(" + (140 + k * 40) + "deg," + mix(K.ACC, K.BG, 0.2 + k * 0.2) + "," + mix(K.ACC2, K.BG, 0.15 + k * 0.1) + ")" + (k < n - 1 ? ";filter:grayscale(" + (0.9 - k * 0.4) + ")" : "");
              const isv = K.s("svg", { width: fw, height: fh, style: "position:absolute;left:0;top:0;overflow:visible" }, p);
              icon(isv, iconOf(it), fw / 2, fh / 2, fh * 0.42, K.INK, 1.5);
              const t = tx(it, "dk-b", { size: 2.8, x: x + fw / 2, ax: 0.5, y: y + fh + 3 * U, ay: 0, color: k === n - 1 ? T.acc : T.ink, mw: (fw + gap * 0.8) / bw, lines: 2 });
              const ar = k < n - 1 ? sh(sv, "path", { d: "M" + (x + fw + 0.8 * U) + " " + (y + fh / 2) + " H" + (x + fw + gap - 0.8 * U) + " M" + (x + fw + gap - 2.2 * U) + " " + (y + fh / 2 - 1.2 * U) + " L" + (x + fw + gap - 0.8 * U) + " " + (y + fh / 2) + " L" + (x + fw + gap - 2.2 * U) + " " + (y + fh / 2 + 1.2 * U), "stroke-linecap": "round", "stroke-linejoin": "round" }, "stroke") : null;
              if (ar) ar.setAttribute("stroke", K.ACC);
              return [p, t, ar];
            });
            fr.forEach(([p, t, ar], k) => { const a = st(k, n); beat(p, a, k, "panel"); beat(t, a + 0.08, k, "text"); if (ar) { K.draw(ar, a + 0.2, 6); parts.push(ar); } });
            const lab = LAB ? cap(LAB, { y: y - 4 * U, ay: 1 }) : null; beat(lab, 0.05, 0, "text");
            return fr[n - 1][1];
          },
          question() {
            const sv = svg(), qs = Math.min(bh * 0.55, 40 * U), qx = AX === 0 ? qs * 0.35 : bw / 2, qy = qs * 0.08;
            const q = sh(sv, "path", { d: "M" + (qx - qs * 0.22) + " " + (qy + qs * 0.25) + " C" + (qx - qs * 0.22) + " " + (qy) + " " + (qx + qs * 0.26) + " " + (qy - qs * 0.04) + " " + (qx + qs * 0.26) + " " + (qy + qs * 0.26) + " C" + (qx + qs * 0.26) + " " + (qy + qs * 0.45) + " " + qx + " " + (qy + qs * 0.45) + " " + qx + " " + (qy + qs * 0.66), "stroke-linecap": "round" }, "stroke");
            q.setAttribute("stroke-width", (2.2 * U * SW).toFixed(1));
            const dot = sh(sv, "circle", { cx: qx, cy: qy + qs * 0.82, r: 1.6 * U * SW }, "main");
            const ph = tx(S.phrase || S.word, "dk-d", { size: 6.4, y: qy + qs + 3 * U, ay: 0, color: T.ink, lines: 3, mw: 1 });
            K.draw(q, at0, 14); parts.push(q); beat(dot, 0.4, 0, "shape"); beat(ph, 0.2, 0, "hero");
            land = Math.min(land, 0.55);
            return ph;
          },
        };
        // a phrase in up to n parts at word boundaries (chat lines, terminal lines)
        function chunk(s, n) { const ws = String(s || "").split(" ").filter(Boolean); if (!ws.length) return []; const k = Math.min(n, Math.max(1, Math.ceil(ws.length / 3))); const out = []; for (let i = 0; i < k; i++) out.push(ws.slice(Math.round((i * ws.length) / k), Math.round(((i + 1) * ws.length) / k)).join(" ")); return out.filter(Boolean); }
        const hero = (ARCH[A] || ARCH.counter)();
        const BLANK = A === "blank";
        // cinematic family: the key text sits in a highlight box (yellow, black type), as in the owner's reference
        if (FI === "cine" && hero && hero.classList && hero.classList.contains("dk-t") && !hero.closest(".ml-p") && !hero.hasAttribute("data-plate")) {
          // the key text in the highlight colour itself (no box behind it: owner rule 2026-11-29)
          const hc = LIGHT ? T.acc : legOn(HL, GROUND, K.INK);
          hero.style.color = hc; hero.querySelectorAll("span").forEach((e) => (e.style.color = hc));
        }
        compEls.forEach(([kind, e], k) => beat(e, 0.02 + k * 0.05, k, kind === "shape" ? "line" : kind === "text" ? "text" : "mark"));
        // ---- accents: underline, burst, arrow, corner brackets (drawn on the key beat, around the hero)
        if (AC !== "none" && hero) {
          const asv = K.svg(bp, 5);
          const R = () => { const r = hero.getBoundingClientRect(), o = K.root.getBoundingClientRect(); return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height }; };
          const a1 = K.s("path", { fill: "none", stroke: K.ACC2, "stroke-width": 0.5, "stroke-linecap": "round", "stroke-linejoin": "round" }, asv);
          const a2 = AC === "arrow" ? K.s("path", { fill: "none", stroke: K.ACC2, "stroke-width": 0.5, "stroke-linecap": "round", "stroke-linejoin": "round" }, asv) : null;
          const place = () => {
            const keep = bp.style.transform; bp.style.transform = "none";
            const r = R(); bp.style.transform = keep;
            if (!r.w) return;
            const cx = Math.min(0.86 * W, Math.max(0.1 * W, r.x + r.w / 2));
            if (AC === "underline") a1.setAttribute("d", "M" + (r.x + r.w * 0.02) + " " + (r.y + r.h + 1.4 * U) + " q" + r.w * 0.25 + " " + -1.4 * U + " " + r.w * 0.5 + " " + -0.2 * U + " t" + r.w * 0.46 + " " + -0.6 * U);
            else if (AC === "burst") { const x = Math.min(0.88 * W, r.x + r.w + 1.5 * U), y = r.y - 0.5 * U; a1.setAttribute("d", [0, 1, 2, 3, 4].map((k) => { const ang = -Math.PI * (0.15 + k * 0.17); return "M" + (x + Math.cos(ang) * 1.6 * U).toFixed(1) + " " + (y + Math.sin(ang) * 1.6 * U).toFixed(1) + " L" + (x + Math.cos(ang) * 4.4 * U).toFixed(1) + " " + (y + Math.sin(ang) * 4.4 * U).toFixed(1); }).join(" ")); }
            else if (AC === "arrow") { const x0 = Math.max(0.1 * W, r.x - 9 * U), y0 = r.y + r.h + 9 * U, x1 = r.x - 1.2 * U, y1 = r.y + r.h * 0.7; a1.setAttribute("d", "M" + x0 + " " + y0 + " Q" + x0 + " " + (y1 + 1 * U) + " " + x1 + " " + y1); a2.setAttribute("d", "M" + (x1 - 2.6 * U) + " " + (y1 - 1.6 * U) + " L" + x1 + " " + y1 + " L" + (x1 - 2.2 * U) + " " + (y1 + 2 * U)); }
            else if (AC === "corners") { const p = 1.6 * U, c = 3 * U, x0 = r.x - p, y0 = r.y - p, x1 = r.x + r.w + p, y1 = r.y + r.h + p; a1.setAttribute("d", "M" + x0 + " " + (y0 + c) + " V" + y0 + " H" + (x0 + c) + " M" + (x1 - c) + " " + y0 + " H" + x1 + " V" + (y0 + c) + " M" + x1 + " " + (y1 - c) + " V" + y1 + " H" + (x1 - c) + " M" + (x0 + c) + " " + y1 + " H" + x0 + " V" + (y1 - c)); }
            void cx;
          };
          K.after(place);
          K.draw(a1, land, 8); if (a2) K.draw(a2, land + 0.2, 4);
        }
        // ---- fill the frame: the content of the box is measured in its own layout (transforms ignored) and scaled up
        // to ~74 % of the safe width, centred in its composition, kept inside the TikTok-safe area; the plates follow
        const offIn = (n) => { let x = 0, y = 0; while (n && n !== G) { x += n.offsetLeft || 0; y += n.offsetTop || 0; n = n.offsetParent; } return n === G ? [x, y] : null; };
        const svgOff = (sv) => { const par = sv.parentElement; const o = par === G ? [0, 0] : offIn(par); if (!o) return null; return [o[0] + (parseFloat(sv.style.left) || 0), o[1] + (parseFloat(sv.style.top) || 0)]; };
        const bounds = () => {
          let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
          const add = (a, b, c, d) => { if (!(c > a || d > b)) return; x0 = Math.min(x0, a); y0 = Math.min(y0, b); x1 = Math.max(x1, c); y1 = Math.max(y1, d); };
          G.querySelectorAll("*").forEach((e) => {
            if (e.closest(".ml-hug") || e.closest("[data-nofit]")) return;
            if (e instanceof SVGElement) {
              if (e.tagName === "svg" || e.closest("defs") || e.closest("pattern") || e.closest("clipPath") || e.parentElement.closest("g[transform]") || e.tagName === "g" || e.tagName === "stop") return;
              try { const b = e.getBBox(), o = svgOff(e.ownerSVGElement); if (o && (b.width > 0 || b.height > 0)) add(o[0] + b.x, o[1] + b.y, o[0] + b.x + Math.max(1, b.width), o[1] + b.y + Math.max(1, b.height)); } catch (x) { /* not rendered */ }
              return;
            }
            if (!e.offsetWidth || !e.offsetHeight) return;
            const o = offIn(e);
            if (o) add(o[0], o[1], o[0] + e.offsetWidth, o[1] + e.offsetHeight);
          });
          return x0 < x1 ? { x0, y0, x1, y1 } : null;
        };
        const SHORT = ["split", "low", "band"].includes(CO);
        K.after(() => {
          const b = bounds();
          if (!b) return;
          const cw = b.x1 - b.x0, ch = b.y1 - b.y0;
          const cxAbs = AX === 0 ? null : bx + bw / 2;
          // 1.7.2: the main element spans >= 80 % of the width even with short real text (1-4 word labels)
          const maxW = AX === 0 ? 0.9 * W - (bx + b.x0) : 2 * Math.min(cxAbs - 0.1 * W, 0.9 * W - cxAbs);
          const ncy = by + bh / 2;
          const maxH = Math.min(SHORT ? bh * 1.45 : Math.min(0.66 * H, bh * 1.6), 2 * (ncy - 0.09 * H), 2 * (0.775 * H - ncy));
          const s = Math.max(1, Math.min(2.6, maxW / cw, maxH / ch));
          const ox = AX === 0 ? b.x0 : (b.x0 + b.x1) / 2, oy = (b.y0 + b.y1) / 2;
          const dx = AX === 0 ? 0 : bw / 2 - ox, dy = bh / 2 - oy;
          G.style.left = px(bx + dx); G.style.top = px(by + dy);
          gsap.set(G, { scale: s, transformOrigin: px(ox) + " " + px(oy) });
          hugs.forEach((h) => { const q = h.mlPad / s; h.style.left = px(b.x0 - q); h.style.top = px(b.y0 - q); h.style.width = px(cw + 2 * q); h.style.height = px(ch + 2 * q); });
          G.setAttribute("data-ml-scale", s.toFixed(3));
        });
        if (M.punch && hero) K.punch(hero, land, M.punch);
        // STYLE-SPEC 1.6 for every family: the object floats 2-3 px on the hold; T1: it leaves to the left with blur
        tl.fromTo(G, { y: 0.15 * U }, { y: -0.15 * U, duration: DUR, ease: "sine.inOut", immediateRender: false }, 0);
        tl.to(G, { x: -0.3 * W, filter: K.blur(1.2), duration: 7 * F, ease: "power3.in" }, DUR - 0.26);
        if (FI === "editorial" || FI === "swiss") {
          const stw = document.createElement("style");
          stw.textContent = FI === "editorial" ? "#" + id + " .dk-d{font-family:\"Playfair Display\",serif !important;font-weight:900 !important;letter-spacing:-0.03em}" : "#" + id + " .dk-d{font-family:\"Inter\",sans-serif !important;font-weight:900 !important;letter-spacing:-0.05em}#" + id + " .dk-cap{letter-spacing:0.02em !important}";
          K.root.appendChild(stw);
        }
        if (REF) {
          const stl = document.createElement("style");
          stl.textContent = "#" + id + " .dk-t{word-break:keep-all;overflow-wrap:normal;letter-spacing:-0.02em}#" + id + " .dk-num,#" + id + " .ml-v{letter-spacing:-0.04em}#" + id + " .dk-b{font-weight:500}";
          K.root.appendChild(stl);
        }
        // a light stage after a hard cut from the footage: the stage holds alone for 4 frames, then the graphic fades
        // in over 6 (QA 2026-11-29: content appearing in the first 3 frames read as a flash on the brightness track)
        if (LIGHT && !V.inSeq) tl.fromTo([G, deco], { opacity: 0 }, { opacity: 1, duration: 6 * F, ease: "power1.inOut", immediateRender: true }, 4 * F);
        { const nb = document.createElement("style"); nb.textContent = "#" + id + " .dk-t{word-break:keep-all;overflow-wrap:normal;hyphens:none}"; K.root.appendChild(nb); }
        K.dust(REF ? 15 : 26, false);
        K.dust(3, true);
        K.root.setAttribute("data-ml", [A, MO, FI, CO, AC].join("/"));
        return K.done({ key: land });
      }
      // ---- SEQ: the sequence camera (owner 2026-11-29: "Kamerafahrten wie in den 4 Videos"). 2-5 beats share ONE
      // world: every beat is a library graphic on a card placed in 3D (a generated layout), a camera path (pan, whip,
      // dolly through, orbit, push, rack focus, pull-out composite T6) moves between them on the spoken beats, the
      // cards wait on the canvas and stay; the family's stage is the backdrop. Entrance T1 / T5 / T9 / tilt, exit T1 /
      // T2 / T8 / pull. Camera moves live inside the graphic only (the speaker footage keeps the zoom rule).
      function SEQ(id) {
        const HFv = window.__hyperframes;
        const V = (HFv && HFv.getVariables && HFv.getVariables()) || {};
        const root = document.getElementById(id);
        const W = window.innerWidth, H = window.innerHeight, U = Math.min(W, H) / 100, F = 1 / 30;
        const S = V.seq || {};
        const beats = (S.beats || []).slice(0, 5);
        const DUR = Math.max(2, Number(V.dur) || 5);
        const tl = gsap.timeline({ paused: true });
        let sd = (Number(S.seed) || 7) >>> 0;
        const rr = () => ((sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0) / 4294967296);
        const old = root.querySelector(".dk-bp"); if (old) old.remove();
        root.style.position = "absolute"; root.style.inset = "0"; root.style.overflow = "hidden";
        const div = (par, css) => { const e = document.createElement("div"); if (css) e.style.cssText = css; par.appendChild(e); return e; };
        const theme = Object.assign({}, V); delete theme.seq;
        const runSub = (subId, vars) => { const g0 = HFv.getVariables; HFv.getVariables = () => vars; try { MGL(subId); } finally { HFv.getVariables = g0; } const t = window.__timelines[subId]; delete window.__timelines[subId]; return t; };
        const fam = (beats[0] && beats[0].lib && beats[0].lib.f) || "flat";
        // backdrop: the family's stage, under the camera
        const bg = div(root, "position:absolute;inset:0"); bg.id = id + "-bg"; div(bg).className = "dk-bp";
        const bgTl = runSub(bg.id, Object.assign({}, theme, { dur: DUR + 0.6, cam: 0, lib: { a: "blank", m: "rise", f: fam, c: "center", x: "none", s: 3 }, slots: {} }));
        if (bgTl) tl.add(bgTl.paused(false), 0);
        const view = div(root, "position:absolute;inset:0;perspective:" + (1.7 * H).toFixed(0) + "px;perspective-origin:50% 50%");
        const world = div(view, "position:absolute;left:0;top:0;width:" + W + "px;height:" + H + "px;transform-style:preserve-3d;transform-origin:0 0");
        const n = beats.length, L = String(S.layout || "row");
        const P = Array.from({ length: n }, (_, i) => {
          const j = rr() - 0.5;
          switch (L) {
            case "column": return { x: (i % 2 ? 0.1 : -0.1) * W, y: i * 1.04 * H, z: 0, rx: 10, ry: i % 2 ? 7 : -7, rz: j * 3 };
            case "diagonal": return { x: i * 0.92 * W, y: i * 0.6 * H, z: -i * 140, rx: 8, ry: -12, rz: -2 };
            case "grid": return { x: (i % 2) * 1.08 * W, y: Math.floor(i / 2) * 1.06 * H, z: 0, rx: 5, ry: i % 2 ? -8 : 8, rz: j * 4 };
            case "depth": return { x: (i % 2 ? 0.3 : -0.3) * W, y: (i % 2 ? -0.05 : 0.06) * H, z: -i * 1.25 * H, rx: 4, ry: i % 2 ? -14 : 14, rz: 0 };
            case "arc": { const a = (i - (n - 1) / 2) * 0.55; return { x: Math.sin(a) * 1.7 * W, y: 0.05 * H * (i % 2), z: (Math.cos(a) - 1) * 1.7 * W, rx: 6, ry: -a * 57.3, rz: 0 }; }
            case "scatter": return { x: i * 0.75 * W + j * 0.4 * W, y: (rr() - 0.5) * 1.1 * H, z: -rr() * 400, rx: (rr() - 0.5) * 22, ry: (rr() - 0.5) * 26, rz: (rr() - 0.5) * 9 };
            case "stairs": return { x: i * 0.7 * W, y: -i * 0.75 * H, z: -i * 200, rx: 12, ry: -8, rz: 3 };
            default: return { x: i * 1.12 * W, y: (i % 2 ? 0.07 : -0.05) * H, z: 0, rx: 6, ry: -10 + i * 4, rz: j * 3 };
          }
        });
        const cards = P.map((p, i) => {
          const c = div(world, "position:absolute;left:0;top:0;width:" + W + "px;height:" + H + "px;transform-origin:50% 50%;transform:translate3d(" + p.x.toFixed(1) + "px," + p.y.toFixed(1) + "px," + p.z.toFixed(1) + "px) rotateX(" + p.rx.toFixed(2) + "deg) rotateY(" + p.ry.toFixed(2) + "deg) rotateZ(" + p.rz.toFixed(2) + "deg)");
          const sub = div(c, "position:absolute;inset:0"); sub.id = id + "-c" + i; div(sub).className = "dk-bp";
          const b = beats[i], at = Math.max(0, Math.min(DUR - 0.8, Number(b.at) || 0));
          // the card builds while the camera travels to it (owner review: no empty canvas between beats)
          const t0 = i === 0 ? at : Math.max(0, at - 0.5);
          const t = runSub(sub.id, Object.assign({}, theme, { dur: DUR - t0 + 0.6, cam: i % 4, lib: b.lib, slots: b.slots || {}, inSeq: 1 }));
          // the card is an object on the canvas: no stage of its own, no grain, no family decor
          sub.style.background = "none";
          sub.querySelectorAll(".dk-dith,.ml-deco,.dk-speck").forEach((e) => (e.style.display = "none"));
          if (t) tl.add(t.paused(false), t0);
          return { c, p, at };
        });
        // ---- the camera: a state the timeline moves, a slow drift on top (STYLE-SPEC 1.6)
        // owner review 2026-11-29: cards may bleed off the frame, words never: the zoom on a card keeps its text in 5-95 %
        const SMAX = 1.2;
        const cam = { x: 0, y: 0, z: 0, s: 1, rx: 0, ry: 0, rz: 0, dz: 0, blur: 0, t: 0 };
        const focus = (i, k) => { const p = P[i]; return { x: p.x + W / 2, y: p.y + H / 2, z: p.z, s: Math.min(SMAX, k || 1.15), rx: -p.rx * 0.3, ry: -p.ry * 0.3, rz: -p.rz * 0.4 }; };
        // depth of field: the cards out of focus soften (rack focus on every beat)
        const dof = (i, at) => cards.forEach(({ c }, k) => tl.to(c, { filter: k === i ? "blur(0px)" : "blur(" + (0.45 * U).toFixed(1) + "px)", duration: 0.35, ease: "power2.inOut" }, Math.max(0, at)));
        const apply = () => {
          const d = cam.t / DUR;
          world.style.transform = "translate3d(" + W / 2 + "px," + H / 2 + "px," + cam.dz.toFixed(1) + "px) scale(" + (cam.s * (1 + 0.025 * d)).toFixed(4) + ") rotateX(" + cam.rx.toFixed(2) + "deg) rotateY(" + cam.ry.toFixed(2) + "deg) rotateZ(" + cam.rz.toFixed(2) + "deg) translate3d(" + (-cam.x - 0.012 * W * d).toFixed(1) + "px," + (-cam.y).toFixed(1) + "px," + (-cam.z).toFixed(1) + "px)";
          view.style.filter = cam.blur > 0.05 ? "blur(" + cam.blur.toFixed(1) + "px)" : "none";
          // cards the camera passes (dolly through) fade before they reach it
          cards.forEach(({ c, p }) => { const rel = p.z - cam.z + cam.dz; c.style.opacity = rel > 0.35 * H ? Math.max(0, 1 - (rel - 0.35 * H) / (0.3 * H)).toFixed(3) : "1"; });
        };
        Object.assign(cam, focus(0, 1.12));
        tl.call(() => {}, null, 0);
        const moves = S.moves || [], hold = S.hold || "drift", fin = S.final || "pullout";
        const mv = (to, at, d, ease) => tl.to(cam, Object.assign({ duration: d, ease: ease || "power3.inOut", onUpdate: apply }, to), Math.max(0, at));
        for (let i = 1; i < n; i++) {
          const m = moves[i - 1] || "pan", at = cards[i].at, f = focus(i, hold === "push" ? 1.05 : 1.15);
          dof(i, at - 0.45);
          if (m === "whip") { mv(f, at - 0.3, 0.32, "expo.inOut"); tl.to(cam, { blur: 1.2 * U, duration: 0.15, ease: "power2.in", yoyo: true, repeat: 1, onUpdate: apply }, Math.max(0, at - 0.3)); }
          else if (m === "dolly") mv(Object.assign({}, f, { s: 1.02 }), at - 0.6, 0.7, "power2.inOut");
          else if (m === "orbit") { mv(f, at - 0.55, 0.65, "power3.inOut"); tl.to(cam, { ry: "+=14", duration: 0.32, ease: "sine.out", yoyo: true, repeat: 1, onUpdate: apply }, Math.max(0, at - 0.55)); }
          else if (m === "pushpan") { mv({ s: 0.85 }, at - 0.7, 0.3, "power2.out"); mv(f, at - 0.4, 0.5, "power3.inOut"); }
          else if (m === "rack") { mv(f, at - 0.5, 0.6, "power3.inOut"); cards.forEach(({ c }, k) => tl.to(c, { filter: k === i ? "blur(0px)" : "blur(" + (0.5 * U).toFixed(1) + "px)", duration: 0.4, ease: "power2.inOut" }, Math.max(0, at - 0.4))); }
          else mv(f, at - 0.5, 0.6, "power3.inOut");
          if (hold === "push") mv({ s: SMAX }, at + 0.1, Math.max(0.4, (cards[i + 1] ? cards[i + 1].at : DUR) - at - 0.7), "sine.inOut");
        }
        // the end: pull out to the composite of all cards (T6), an orbit out, or a push through
        const lastAt = n ? cards[n - 1].at : 0, endT = Math.max(lastAt + 1.1, DUR - 1.1);
        if (fin === "pullout" && n > 1) {
          const xs = P.map((p) => p.x + W / 2), ys = P.map((p) => p.y + H / 2), zs = P.map((p) => p.z);
          const bw = Math.max(...xs) - Math.min(...xs) + W, bh = Math.max(...ys) - Math.min(...ys) + H;
          mv({ x: (Math.max(...xs) + Math.min(...xs)) / 2, y: (Math.max(...ys) + Math.min(...ys)) / 2, z: (Math.max(...zs) + Math.min(...zs)) / 2, s: Math.min(W / bw, H / bh) * 0.92, rx: 0, ry: 0, rz: 0 }, endT, 0.75, "expo.inOut");
        } else if (fin === "orbitout") mv({ ry: "+=18", s: 0.82 }, endT, 0.9, "power2.inOut");
        else if (fin === "pushthrough") mv({ s: SMAX }, endT, 0.9, "power3.inOut");
        if (fin === "pullout" && n > 1) cards.forEach(({ c }) => tl.to(c, { filter: "blur(0px)", duration: 0.3 }, endT));
        // entrance and exit of the whole sequence
        const en = S.enter || "whip", ex = S.exit || "whip";
        if (en === "hole") tl.fromTo(root, { clipPath: "circle(3% at 50% 50%)" }, { clipPath: "circle(80% at 50% 50%)", duration: 12 * F, ease: "expo.out" }, 0);
        else if (en === "wipe") { const blk = div(root, "position:absolute;top:0;bottom:0;width:" + 0.25 * W + "px;left:0;background:" + (V.accent || "#F84824") + ";z-index:9"); tl.fromTo(blk, { x: -0.25 * W }, { x: W, duration: 7 * F, ease: "none" }, 0); tl.fromTo(view, { clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)", duration: 7 * F, ease: "none" }, 0); }
        else if (en === "tilt") tl.fromTo(view, { rotationX: 22, y: 8 * U, opacity: 0, transformPerspective: 1.7 * H }, { rotationX: 0, y: 0, opacity: 1, duration: 11 * F, ease: "expo.out" }, 0);
        else tl.fromTo(view, { x: 0.32 * W, opacity: 0 }, { x: 0, opacity: 1, duration: 10 * F, ease: "expo.out" }, 0);
        if (ex === "tilt") tl.to(view, { rotationZ: -8, rotationX: 20, x: 0.2 * W, y: 0.25 * H, opacity: 0, duration: 8 * F, ease: "power3.in", transformPerspective: 1.7 * H }, DUR - 0.3);
        else if (ex === "collapse") tl.to(view, { scaleY: 0.01, opacity: 0.6, duration: 4 * F, ease: "power3.in" }, DUR - 0.16);
        else if (ex === "pull") tl.to(view, { scale: 0.4, opacity: 0, duration: 8 * F, ease: "power3.in" }, DUR - 0.3);
        else tl.to(view, { x: -0.45 * W, opacity: 0, duration: 7 * F, ease: "power3.in" }, DUR - 0.26);
        const clock = { t: 0 };
        tl.fromTo(clock, { t: 0 }, { t: DUR, duration: DUR, ease: "none", onUpdate: () => { cam.t = clock.t; apply(); } }, 0);
        apply();
        tl.set({}, {}, DUR);
        root.setAttribute("data-dk-cam", "1.03");
        window.__timelines = window.__timelines || {};
        window.__timelines[id] = tl;
        return tl;
      }
