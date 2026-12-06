# Viral-Paket (Erik 2026-12-05)

Das Viral-Format kommt aus dem Paket „NLS-Viral-Slideshow-Format“ (Spec: FORMAT.md im Paket), entpackt in
`~/NLS/Viral-Vorlagen/NLS-Viral-Slideshow-Format`. Erik: CTA „wie im Paket“ (Remix-Vorlagen mit CTA-Slide).

- `remix.mjs` gehört nach `<Paket>/renderer/`: wählt eine Vorlage (Mix 4×A Video-Hintergrund, 4×C ohne CTA, 2×B mit CTA),
  passende neue Clips/Fotos (Benya im Bild, keine alten Clips bei „jetzt“, nicht die der letzten Videos) und rendert.
- `vorlagen/*.json` gehören nach `<Paket>/vorlagen/` (01–21 aus den Testplänen, 22–38 aus Runde 1–3).
- Der Worker (`renderViralJob`) ruft `remix.mjs` auf, solange das Paket da ist (`NLS_VIRAL_PAKET=off` = alter Generator).
- Sounds/Referenzvideos sind fremde TikTok-Inhalte und liegen nur im Paket, nie im Repo.
