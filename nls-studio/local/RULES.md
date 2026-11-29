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

## Slideshows: viralere TikTok-Schrift (Kunde, 2026-11-29)

> „eine coolere, viralere TikTok-Schrift, das sieht ein bisschen basic aus, ein bisschen viraler“

- Fünf Schrift-Stile nach zwei viralen Foto-Posts (Referenzen 7577308701480996118, 7588174390286798083):
  **TikTok Classic** (TikTok Sans SemiBold, weiße Schrift, schwarze Kontur, ~6,4 % der Breite), **TikTok Bold**
  (ExtraBold, dickere Kontur), **TikTok Serif** (Libre Baskerville Bold, dicke Kontur — TikToks Serif-Look),
  **Serif mit Schatten** (nur weicher Schatten, wie der dunkle Opener der Referenz), **TikTok Box** (schwarze Schrift
  auf weißer Box je Zeile). Alle Schriften OFL, lokal im Paket.
- **Ein Stil pro Slideshow**, nie einer der letzten zwei dieses Kunden (`history.json`, `slideStyles`), per Job-Seed.
  Erzwingen: `SLIDE_STYLE=serif` (o. ä.).
- **Kontrast**: das Foto unter dem Text wird gemessen. Weiß mit schwarzer Kontur reicht auf jedem Grau ≥ 4,5:1, auf
  hellen Fotos wird die Kontur dicker; der Schatten-Stil braucht ein dunkles Foto (Weiß ≥ 4,5:1 gegen das hellste
  Zehntel), sonst bekommt die Slide die Kontur. Box: 21:1.
- Text immer in 10–90 % der Breite und 12–85 % der Höhe, weg vom Gesicht; Schrift groß (nie kleiner als vorher).
- Code: `shared/slideStyles.js` (Stile, Auswahl, Kontrast, Zeichnen), `shared/slideLayout.js`, Lab
  `slideshow-lab/render.mjs`. Tests: `worker/lib/slidestyles.test.mjs`. Vergleich: `local/slideshow-vs-refs.jpg`
  (`node local/tools/slideshow-sheet.mjs --fotos … --refs …`).

## KI-Story: Untertitel bunter und früher (Kunde, 2026-11-29)

> „catchier, die Farben früher einsetzen, Untertitel immer mit verschiedenen Farben, nicht immer die gleiche Farbe,
> am besten zu den Hintergrundclips anpassen“

- Nach der Referenz 7703636274028023073: Untertitel als kurze Phrasen (2–5 Wörter, höchstens 3 Zeilen) statt Wort
  für Wort, 2,5× so groß wie vorher (Poppins ~52 px Em, nach Review +25 %: am Handy zu klein; geschrumpft wird nur
  ein Wort, das allein breiter als die Zone ist); gesprochene Wörter weiß, kommende in einem hellen Ton
  **der Clip-Farbe**, ein Schlüsselwort pro Phrase farbig hinterlegt — **das erste schon in der ersten Sekunde**.
- **Kits**, eins pro Video, nie eins der letzten zwei: `karaoke` (die Referenz), `pop` (Wörter poppen einzeln rein),
  `swap` (das gesprochene Wort wechselt die Farbe), `boxword` (eine Farb-Box springt von Wort zu Wort); die
  Spezial-Untertitel (jedes 3.–4. Video) als `single` (ein großes Wort, Schlüsselwörter in der Box).
- **Palette** pro Video aus 10 (drei Farben je Palette), nie eine der letzten vier (`history.json`, `kits`,
  `palettes`). **Pro Schnitt** wird der Clip gemessen und die Palettenfarbe genommen, die am weitesten von seinem
  Farbton weg ist (≥ 60°); zweimal derselbe Ton hintereinander wechselt auf die nächste Farbe. Zahlen und
  Schlüsselwörter in der zweiten Farbe.
- **Kontrast**: jede Farbe ≥ 4,5:1 gegen die schwarze Kontur und gegen die dunkle Schrift auf der Box.
  **Absicherung pro Schnitt**: die Fläche der Untertitel (x 180–900, y 1100–1350) wird am Anfang, in der Mitte und am
  Ende jedes Schnitts gemessen (hellstes Zehntel und Median). Weiß ≥ 4,5:1 gegen das hellste Zehntel: normale
  Kontur. Sonst Kontur ×1,7 und dunklerer Schatten, keine Platte (die schwarze Kontur schafft dort selbst ≥ 4,5:1
  gegen das Licht). Nur wenn Weiß gegen den **Median** unter 1,6:1 fällt (die Fläche ist überwiegend hell;
  Lead-Entscheidung 2026-11-29: Referenz-Look behalten, die Kontur trägt die Lesbarkeit, Platte auf höchstens etwa
  30 % der Schnitte) zusätzlich eine weiche dunkle Platte hinter der Phrase, deren Deckkraft Weiß wieder auf ≥ 4,5:1
  gegen das hellste Zehntel bringt (höchstens 85 %). Kein
  Einblenden: ein Untertitel ist ab dem ersten Bild voll deckend.
- Text mit echten Schrift-Maßen gesetzt (libass misst über winAscent + winDescent), jedes Wort auch im größten
  Pop-Moment in x 180–900 und in der sicheren Zone.
- Abschalten (alte Untertitel): `KI_CAPS=classic`. Erzwingen: `KI_KIT=swap`, `KI_PALETTE=gold` (`worker/ki/try.mjs`).
- Code: `worker/lib/kicaps.mjs`, angewendet in `lib/kirender.mjs` (`sampleClipColors`). Tests:
  `worker/lib/kicaps.test.mjs`. Vergleich: `local/ki-captions-sheet.jpg` (`node local/tools/ki-captions-sheet.mjs`).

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
- **Seit 2026-11-29: jede Grafik eines Videos ein anderes Design** (siehe unten „Just Cut“): die erste Grafik einer Art
  nimmt das Design des Videos, die zweite das nächste der Rangliste (`rankDesigns`) usw.

## Stil-DNA pro Installation (Kunde, 2026-11-29)

> „Hunderte Leute benutzen den Prompt auf verschiedenen PCs. Meine Sorge: jeder hat den gleichen Editing-Stil, Variation
> nur innerhalb des eigenen Accounts, auf 100 Accounts hat jeder gefühlt die gleichen Videos.“

- Beim ersten Start legt NLS Local eine **zufällige Installations-ID** an (128 Bit, `NLS_HOME/install-id.json`). Sie
  bleibt auf dem Computer und wird **nie** gesendet (kein Server, kein Log: im Log steht nur ein kurzer Hash, „Stil-DNA
  dieser Installation: 1a2b3c4d“).
- Aus der ID folgt die **Stil-DNA**: ein festes Gewicht für jede Option jeder Achse (Paletten, Bühnen, Schriftpaare,
  Strich, Glow, Design-Varianten je Art, Szenen-Typen, Untertitel-Looks, Sound-Kits, Sound-Dichte, Aufbau-Vorlagen,
  Storytelling-Profile, Schnitt-Effekte, Design-Packs). Jeder Kunde hat dadurch seine eigenen Lieblings-Looks; zwei Kunden
  teilen selten einen Look.
- Die ID steckt in **jedem** Seed (`mixSeed`): dieselbe Aufnahme auf zwei PCs ergibt zwei verschiedene Videos.
- Die Verlaufs-Regeln bleiben: nie eines der letzten N (Theme 5, Designs 3/5, Aufbau 5 …). Die DNA gewichtet nur, was
  der Verlauf übrig lässt.
- Ohne ID (Server von NLS, Tests) wählt alles genau wie vorher. Abschalten: `NLS_STYLE_DNA=off`. Simulieren:
  `NLS_INSTALL_ID=<32 Hex-Zeichen>`.
- Gemessen (`worker/lib/styledna.test.mjs`, 200 simulierte Installationen × 30 Videos): 0 von 6000 vollen
  Stil-Signaturen (Theme + Design-Satz + Aufbau + Sound-Kit + Untertitel) bei mehr als einer Installation; grobe Signatur
  (Palette/Bühne/Schrift + Einstieg/Kurve + Sound + Untertitel) 1,4 %; zwei Feeds ähneln sich in den Paletten mit Kosinus
  0,54 statt 0,79 ohne DNA.
- Code: `worker/lib/styledna.mjs`; angelegt in `local/server.mjs` (Start) und im Worker (`loadStyleDna`).

## Aufbau: eine Struktur-Vorlage pro Video (Kunde, 2026-11-29)

> „Jedes Video ist bei dir gleich aufgebaut.“

- Jedes Video bekommt eine **Aufbau-Vorlage** (`worker/lib/structure.mjs`), per Seed, DNA und Verlauf: nie eine der
  letzten 5, ein anderer Einstieg und ein anderes Ende als das letzte Video, eine andere Dichte-Kurve als die letzten 2.
- **Just Cut:**
  - Einstieg: `graphic` (die stärkste Grafik des Anfangs), `statement` (der erste Teilsatz als gestaltete Aussage),
    `number` (eine Zahl, die am Anfang gesagt wird), `question` (eine Frage vom Anfang), `cold` (Vollbild-Grafik ab
    0,25 s, vor dem Gesicht). Ohne Zahl/Frage am Anfang: die Aussage.
  - Dichte-Kurve über die fünf Fünftel des Videos (wo die Grafiken sich ballen): `even`, `front`, `build`, `wave`,
    `middle`, `twin` (+ eigene, siehe unten).
  - Rhythmus (Gesicht zwischen zwei Grafiken): `steady` 1,6 s, `tight` 0,9 s, `bursts` (0,6 s Paare, dann 3 s Gesicht).
  - Länge: `snappy` 2,4 s, `mixed` 2,4/3,2 s im Wechsel, `held` 3,2 s.
  - Ende: `call` (der gesagte Aufruf als Kommentar-Grafik), `statement` (letzter Teilsatz), `clean` (letzte 4,5 s nur
    Gesicht), `echo` (die letzte Grafik in der Art der ersten).
  - 10–14 Grafiken pro Minute.
- **Storytelling:** Einstieg (`erik`, `graphic`, `statement`), Kurve, Anteil Design-Grafiken (`light` 35 %, `half`
  55 %, `heavy` 80 % seiner Einblendungen), Ende (`call`, `erik`, `statement`).
- Im Log: „Aufbau: Einstieg: … · Dichte: … · Ende: …“; im Plan-Dump unter `variety.aufbau`. Abschalten: `NLS_STRUCTURE=off`.

## Just Cut: mehr Grafiken, immer eine in den ersten 3 s, jede anders (Kunde, 2026-11-29)

> „mehr Motion Graphics, in den ersten 3 Sekunden muss immer eine Motion Graphic sein, viel mehr zwischendurch, mit
> Hintergrundsounds die zur Motion Graphic passen (nicht zu viele)“ — „Lass dir richtig viele neue Sachen einfallen.“

- **Harte Regel:** eine gestaltete Grafik hat spätestens bei **3,0 s** begonnen. Die Vorlage legt das erste Fenster in
  die ersten 2,75 s; fällt es weg (Plan „none“, Satz nicht so gesagt), wird der dort gesagte Teilsatz zu einer
  Aussage-Grafik im Theme (`ensureFirstGraphic`, nur gesagte Wörter). Test: `worker/lib/structure.test.mjs`.
- **Dichte:** 10–14 Grafik-Fenster pro Minute (Vorlage), neue Fenster auf Teilsatz-Anfängen oder starken Wörtern, nie
  über einem gezeigten Beweis, immer mit Gesicht dazwischen.
- **Jede Grafik ein anderes Design:** innerhalb eines Videos kommt kein Design zweimal vor, solange die Art noch Designs
  übrig hat (`rankDesigns` + `applyDesigns`); `jkinetic` bis zu 4× (4 Aussage-Designs), andere Arten 2×. Der Plan darf
  pro Szene ein Design nennen (`"design": "dngold"`).
- **Untertitel:** das Schlüsselwort hat pro Video einen von 5 Looks (`JC_CAP_STYLES`: serif, serifflat, italicbold,
  condensed, boldglow), nie wie die letzten 2 (`jcCaps`). `JC_CAP_STYLE=<name>` erzwingt einen, `off` = der alte.

## Sounds der Grafiken (Kunde, 2026-11-29)

- Wenn eine Grafik landet, spielt ein **passender kurzer Sound** aus dem eigenen Paket `assets/sfx-nls` (keine Sounds
  anderer Creator): Zahl → Ticken/Kasse, Absage → Stempel, Wachstum → Anstieg, Aufruf → Tippen, Aussage → Whoosh,
  Liste/Schritte → Klick/Ticken (`worker/lib/mgsfx.mjs`, `KIND_SFX`).
- Auf **50–70 %** der Grafiken (die erste immer), nie zweimal dieselbe Datei hintereinander, nie zwei Sounds in 0,6 s.
- Pegel: gemessen unter der Stimme (`sfx-levels.mjs`) und **von der Stimme geduckt** (Sidechain, `duck: true`).
- Gilt für Just Cut (Line-Look) und die Design-Grafiken im Storytelling. Abschalten: `MG_SFX=off`.

## Storytelling: Design-Grafiken statt immer derselben Einblendungen (Kunde, 2026-11-29)

> „Storytelling: achte besonders darauf, nicht immer die gleichen Motion Graphics.“

- Eriks Video bleibt die Basis (Schnitt, Untertitel, Sounds). Ein Teil seiner Einblendungen (Anteil laut Vorlage) wird
  zu einer gestalteten Grafik **desselben Inhalts**: Kontostand/Zahl → Zahl-Designs, Stempel/Kreuzliste →
  Absage-Designs, Liste → Schritte-Designs, Vorher/Heute → Vergleich, Kommentar-Aufruf → Aufruf-Designs,
  Titel → Aussage-Designs (`worker/lib/storymg.mjs`). Uhr, Wecker, Standbild bleiben seine.
- Pro Video ein eigenes Theme (`storyThemes`) und ein eigener Design-Satz (`storyDesigns`), jede Grafik ein anderes
  Design; Aufbau, Theme und Design-Satz nie wie im letzten Storytelling-Video. Nichts erfunden: Beträge aus seiner
  Einblendung, Listen so, wie er sie erkannt hat, Aussagen aus den gesagten Wörtern.
- Vollbild über seinem Render (HyperFrames, weiche Blende), Sounds wie oben. Abschalten: `STORY_MG=off`.

## Eigene Looks des Kunden (Variation, 2026-11-29)

- Der Claude des Kunden erfindet regelmäßig neue Looks (Vorlage `CLAUDE.md` Abschnitt „Variation“). Registriert wird
  ohne Code-Änderung:
  - **Design-Variante:** `mograph/compositions/eigene-<art>-<name>.html` (Art: number, negation, steps, growth,
    comparison, call, statement; dieselben Variablen wie die Grundszene der Art, Bausatz `/*@dkit*/`). Die Rotation
    nimmt sie wie die mitgelieferten; `node local/tools/variants-check.mjs eigene-<art>-<name> --fonts all` muss „ok“
    sagen.
  - **Dichte-Kurve:** `eigene/strukturen.json` → `{ "kurven": { "<name>": [5 Gewichte > 0] } }` (Name im Aufbau:
    `eigen-<name>`).
- `NLS_HOME/variation.json` (vom Worker nach jedem Video geschrieben): Anzahl Videos, ob ein neuer Look fällig ist (alle
  5 Videos), was die letzten Videos zeigten, welche eigenen Looks registriert sind; `erfunden` führt Claude.
