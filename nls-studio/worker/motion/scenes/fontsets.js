/* Font sets per video (user, 2026-11-07: "andere Schriftarten, geilere Fonts", from the
   "Top Cinematic Fonts" list; only the free OFL ones are bundled). A set is [primary, accent]:
   key words use the primary face, every accent-flagged key word the accent face. The PDF cover
   look is set A: heavy grotesk + italic serif. M.fontCssFor(s, px) returns the CSS for a key word.
   Planner field: s.fontSet = 'A'..'E', s.accent = true on accent words. */
;(function () {
  const FACE = {
    grotesk: (px) => `font-family:'NInter',system-ui,sans-serif;font-weight:900;font-variation-settings:'opsz' 32;letter-spacing:-.04em;line-height:.95;font-size:${px}px;`,
    serif: (px) => `font-family:'NSerif',Georgia,serif;font-style:italic;font-weight:400;letter-spacing:-.015em;line-height:1;font-size:${Math.round(px * 1.12)}px;`,
    condensed: (px) => `font-family:'NAnton',Impact,sans-serif;font-weight:400;letter-spacing:.005em;line-height:.92;text-transform:uppercase;font-size:${Math.round(px * 1.02)}px;`,
    wide: (px) => `font-family:'NUnbounded',system-ui,sans-serif;font-weight:800;letter-spacing:-.03em;line-height:1;font-size:${Math.round(px * 0.74)}px;`,
    imbue: (px) => `font-family:'NImbue',Georgia,serif;font-weight:700;letter-spacing:-.01em;line-height:.9;font-size:${Math.round(px * 1.18)}px;`,
    script: (px) => `font-family:'NMeaCulpa',cursive;font-weight:400;letter-spacing:0;line-height:1.05;font-size:${Math.round(px * 1.25)}px;`,
  }
  const SETS = {
    A: ['grotesk', 'serif'],
    B: ['condensed', 'serif'],
    C: ['wide', 'grotesk'],
    D: ['imbue', 'grotesk'],
    E: ['grotesk', 'script'],
  }
  M.FONT_SETS = Object.keys(SETS)
  /** CSS for a key word of scene s at base size px; null when the scene has no font set. */
  M.fontCssFor = (s, px) => {
    const set = SETS[s && s.fontSet]
    if (!set) return null
    return FACE[s.accent ? set[1] : set[0]](px)
  }
})()
