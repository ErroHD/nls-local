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

## Motion Graphics: viele Grafik-Typen pro Video (Kunde, 2026-11-28)

> „die Motion Graphics sehen ja immer noch gleich aus“

- Neben den Line-Szenen gibt es 13 gestaltete Szenen (`mograph/compositions/n*.html`, Bausatz `mograph/kit/`):
  Waage, Stoppuhr, Kalender, Anteil-Ring, Checkliste, Trichter, Münzstapel, Chat, Benachrichtigungen, Gleichung,
  Lupe, Provision, Route.
- Jede geplante Grafik darf zu einer gestalteten Szene mit demselben Inhalt werden (ein Betrag als Münzstapel, Lupe
  oder Kalender; eine Absage als Checkliste; Schritte als Trichter). Regeln: in einem Video **jede Grafik ein anderer
  Typ**; Typen des letzten Videos kommen zuletzt (`history.json`, `mgComps`); Auswahl per Job-Seed
  (`worker/lib/scenemix.mjs`). Gleichung, Route, Provision und Benachrichtigungen nur mit Regie (Claude-Plan).
- Alle folgen dem Theme des Videos (Farben, Schriftpaar, Strich, Glow). Abschalten: `MG_MIX=off`.

## Motion Graphics: mehrere DESIGNS pro Grafik-Art (Kunde, 2026-11-28)

> „die Motion Graphics sehen ja immer noch gleich aus“ — immer derselbe Tacho, derselbe ovale NEIN-Stempel, dieselben
> Zahnräder.

- Jede Grafik-Art, die der Planer nutzt, hat mehrere **Designs** mit demselben Inhalt (dieselben Variablen):
  - Zahl (`lcounter`): Tacho, Zählwerk (`dnodo`), Zahl mit Balken (`dnslab`), Säulen (`dnbars`), Ticket (`dnreceipt`),
    Goldzahl mit Bokeh (`dngold`);
  - Absage (`lstamp`): Stempel, großes X (`dxslash`), Zerbröseln (`dxcrumble`), NEIN-Stapel (`dxkinetic`), Schalter aus
    (`dxtoggle`);
  - Schritte (`lgears`): Zahnräder, Zeitleiste (`dstimeline`), Karten (`dscards`), große Liste (`dsbiglist`);
  - Wachstum (`lcurve`): Kurve, Treppe (`dgstairs`), Pfeil (`dgrocket`), Balkenrennen (`dgrace`);
  - Vergleich (`lbars`): Balken, geteilt (`dcsplit`), Waage (`dcscale`), Versus-Karten (`dccards`);
  - Aufruf (`kommentar`): Kommentar, DM (`dkdm`), großes Wort mit Hand (`dkpoint`), Tastatur (`dkkeys`);
  - Aussage (`jkinetic`): Kinetik, Geisterwort (`dtblur`), Wortstapel (`dtstack`), Marker (`dtmarker`).
- **Pro Video ein Design pro Art**, im ganzen Video gleich; per Job-Seed; pro Art ein anderes Design als in den letzten
  Videos (so weit zurück, wie die Art Designs übrig hat, höchstens 3) und nie dieselbe Kombination wie eins der letzten 5
  (`history.json`, `mgDesigns`). Läuft nach dem Szenen-Mix: was Line-Szene geblieben ist, wird das Design des Videos.
- Alle Designs tragen das Theme (Palette, Bühne, Schriftpaar, Strich, Glow) und dieselbe Bewegungs-Qualität: Linien
  zeichnen sich, Kamera ≤ 1,04, ab Bild 0 etwas zu sehen, Text mit echten Schrift-Maßen in 10–90 % der Breite, Kontrast
  ≥ 4,5:1, füllen das Hochformat (Inhalt ~70–80 % der Breite). Geprüft für jedes Design × jedes Schriftpaar in
  `worker/lib/mgdesign.test.mjs`. Ein Ticket heißt nie „Beleg“ (nichts, was wie ein gefälschter Nachweis aussieht).
- Übersicht: `local/mg-variants-sheet.jpg` (`node local/tools/variants-sheet.mjs`), Film: `local/mg-variants-reel.mp4`.
- Abschalten (immer die Grundszene): `MG_DESIGN=off`.
- Code: `worker/lib/mgdesign.mjs` (Tabelle, Auswahl, Tausch), Szenen `mograph/compositions/d*.html` mit dem gemeinsamen
  Bausatz `mograph/dkit/dkit.js` (beim Rendern eingesetzt, `sceneSource`).
