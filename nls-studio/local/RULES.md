# Video-Regeln (NLS Local)

Neue Regeln kommen zuerst hierher, dann in den Code. Die Formate selbst: `docs/FORMATE.md`.

## Motion Graphics: ein Theme pro Video (Kunde, 2026-11-28)

> „Die Motion Graphics sind sehr gut, aber alle gleich, auch in der gleichen Farbe. Da soll Variation jetzt schon
> drin sein — nur die Motion Graphics.“

- **Die Designs bleiben** (lcounter, lstamp, lcurve, lorbit, lgears, lbars, jkinetic, die 3D-/Joseph-Szenen,
  kommentar, iconword, uicard …). Es ändert sich nur das Theme.
- **Ein Theme pro Video**, für alle Grafiken dieses Videos gleich. Ein Theme =
  - Palette: `accent` + `accent2` (Partnerfarbe als zweites Highlight), 18 handverlesene Paletten (gold, mint,
    coral, electric, violet, lime, rose, amber, ice, red, teal, sand, orange, cyan, magenta, sage, copper, sky);
  - Bühne mit passender Schrift-Farbe: `black`, `warm`, `navy`, `green` (dunkel), `paper`, `offwhite` (hell; dort
    die tiefen Varianten der Akzente);
  - Schriftpaar für Zahlen/Titel und Labels (8 Paare aus den Schriften, die die Szenen schon laden);
  - Strichstärke `hairline` / `medium` / `bold` (Faktor 0,7 / 1 / 1,45 auf jede Linie);
  - Glow an (wie entworfen) oder aus (flach).
- **Rotation**: jedes neue Video eine andere Palette als die letzten 5 Videos, eine andere Bühne als die letzten 2,
  ein anderes Schriftpaar als die letzten 3; ausgewählt per Job-Seed, gespeichert in `history.json` (`mgThemes`).
- **Kontrast**: Text (`ink`, `accent`) ≥ 4,5:1 auf der Bühne, `accent2` und `dim` ≥ 3:1. Paare, die zwar den
  Kontrast schaffen, aber falsch wirken (Akzent verschwimmt in der Bühne, Geld-Werbung-Look), stehen in
  `CONSTRAINTS` und kommen nie vor. Geprüft für jedes erlaubte Paar in `worker/lib/mgtheme.test.mjs`.
- Abschalten (Farben aus dem Footage wie vorher): `MG_THEME=off`.
- Code: `worker/lib/mgtheme.mjs` (Tabellen, Auswahl, `themeScene`), angewendet in `worker.mjs` (Just Cut, Look
  `line`) und `lib/hfinsert.mjs` (jede Szene beim Zusammenbauen). Storytelling (Eriks Grafiken) ist davon nicht betroffen.

## Sounds (öffentliches Repo, 2026-11-28)

- Keine Sounds anderer Creator und keine Mixkit-Musik im Paket. Viral schneidet auf ein Beat-Raster im Tempo des Hits
  (gleicher Schnitt-Rhythmus), das Video ist stumm; Slideshows ohne Ton. Hinweis überall: „Sound in TikTok beim
  Posten hinzufügen“.
