# Video-Regeln (NLS Local)

> **HARTE REGEL (Inhaber, 2026-11-30, gilt vor allem anderen): KEINE Videoeffekte, KEINE Filter.** Keine Zoom-Punches,
> Blitze, Wackeln, Glitch, Film-Burns, Light-Leaks, Blur-Übergänge, Invert, Farbfilter, LUTs, Vignetten, Körnung,
> Tempo-Rampen als Effekt. Nur saubere harte Schnitte, die Grafiken und die ruhige Sprecher-Kamera (max. 1,04).
> Auch nicht in eigenen Looks/Variationen. Im Zweifel: weglassen.
>
> **Keine Farbverschiebung (Inhaber, 2026-12-05, HART, jedes Format):** „du machst wieder so Farbfilter rein, das darf
> NIE NIE sein“. Es gab keinen Filter-Befehl: Die Verschiebung kam aus den Farbangaben. (1) iPhone-HDR-Clips (HLG,
> bt2020; 54 der 138 Clips) kamen unkonvertiert ins Video: Die Clip-Vorbereitung las `arib-std-b67,` (Komma dahinter)
> und erkannte sie nie, 33 vorbereitete Clips waren rohes HLG und wurden als BT.709 geschnitten (blass, lila-grau);
> Viral (`viral/clip_build.py`) hatte denselben Lesefehler. (2) Tonkurven `mobius`/`hable` färben selbst (Orange- bzw.
> Grau-Stich). (3) PNG → YUV mit ffmpegs Standard-Matrix BT.601 statt BT.709. Deshalb, überall (`worker/lib/color.mjs`):
> HDR → SDR nur mit `hdrToSdr` (npl=203, `tonemap=clip`, keine Tonkurve); jede Clip-Kette (Vorbereitung, Erik-Schnitt,
> KI-Story, Viral, Slideshow-mp4) endet mit `setparams` BT.709 (`BT709`), Endkodierungen mit `BT709_FLAGS` (ffmpeg 8 behält sonst die HLG-Angaben des Clips); PNG/Canvas mit
> `RGB_TO_709`. Vorbereitete HDR-Clips tragen den Stempel `<clip>.mp4.tm` = `MEZZ_TM`; ohne Stempel werden sie neu
> gemacht. Prüfung: `ffprobe -show_entries stream=color_space,color_transfer,color_primaries` = bt709/bt709/bt709 auf
> jedem fertigen Video; `worker/lib/color.test.mjs` schlägt bei Tonkurve, fehlender Konvertierung oder BT.601 fehl.
>
> **Grafiken höchstens 2 Sekunden (Benya, 2026-12-14, HART):** „Motion Graphics sind oft zu lang“. Keine Grafik steht
> länger als `MG_MAX` = 2,0 s (`worker/lib/structure.mjs`, `NLS_MG_MAX` nur zum Testen). Fenster, Einstieg, Ende,
> Ergänzungen und Plan-Szenen (`lineplanner.mjs`, auch freie Szenen und getippte Sätze) werden darauf gekürzt. Auch
> neue Looks und Storytelling-Grafiken halten das ein.
>
> **Nicht zu hell (Benya, 2026-12-14):** Videos wirkten zu hell. Nie aufhellen, kein Filter; zu helle Clips tauschen,
> keine hellen Clips bevorzugen, neue Grafik-Looks gedämpft statt grellweiß. Prüfung: Mittel der `YAVG`
> (`signalstats`, 1 Bild/s) ≤ ca. 140. iPhone-Aufnahmen: „HDR-Video“ aus.
>
> **Erste Sekunde = Gesicht, Grafik bis Sekunde 3 (Inhaber, 2026-11-30):** In der ersten Sekunde ist immer sein Gesicht
> zu sehen (keine Grafik davor); die erste Motion-Graphic kommt zwischen 1 und 3 s.

> **Neue Clips aus dem Drive immer mitnehmen (Inhaber, 2026-12-05, jedes Format):** „immer drauf achten, ob neue Videos
> in den jeweiligen Drive-Ordnern sind, weil du nimmst immer die alten Clips“. Vor jeder Runde
> `~/NLS/venv/bin/python ~/NLS/drive_neu.py` (Kopie: `local/tools/drive_neu.py`): listet neue Clips/Takes/Fotos in den
> Ordnern Anonym, Just cut, Fotos; mit `--laden` holt es sie. Neue Clips sofort ansehen und in
> `~/NLS/eigene/tags/clip-scenes.json` (+ `ki-clips.json` für KI-Story) eintragen, sonst nutzt NLS sie nicht.
>
> **KI-Story: Bild = Gesagtes (Inhaber, 2026-12-05):** Redet er über den Privatjet, kommt ein Clip im Jet; über die
> Rolex/Uhr, ein Clip von der Uhr; Auto, Dubai, Meer genauso (lib/kistory.mjs TOPICS + clipShows). Sounds nur, wenn sie
> so lang sind wie das Video (lib/musicbed.mjs; zu kurze KI-Songs werden durch 90-s-Betten ersetzt).
>
> **Viral: Text = Bild (Inhaber, 2026-12-05):** jeder Satz bringt sein Clip-Thema mit, nur Clips mit passendem Tag;
> Schrift klein, meist mittig, manchmal oberes Drittel.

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

## Keine Effekte, keine Filter, Original-TikTok-Schrift, neue Clips (Kunde, 2026-11-30)

- **Keine Effekte und keine Filter** in keinem Format: keine Zoom-Punches, Blitze, Wackeln, Film-Burns, Light-Leaks,
  Blur-Übergänge, Invert, Farbfilter. Saubere Schnitte; nur die Grafiken und die ruhige Sprecher-Kamera (max. 1,04).
- **Schrift im Viral-Format = Original-TikTok-Look:** TikTok Sans SemiBold, weiß, dünner Rand, weicher Schatten, kein Kasten.
- **Neue Clips bevorzugen:** Clips aus dem Material-Update oder frisch getaggt kommen bei der Auswahl zuerst.

## Sound-Topf, Fotos als Bild, Text passt zum Bild (Kunde, 2026-11-30)

- **Sound-Topf:** Sounds liegen in `NLS/Material/Sounds/<Format>/` (Viral, Slideshow, JustCut, Storytelling, KI-Story;
  Dateien direkt in `Sounds/` gelten für alle). Pro Video wird einer daraus genommen, zuletzt benutzte warten
  (`worker/lib/soundpool.mjs`). Ein Viral-Video trägt den Sound, eine Slideshow-ZIP enthält ihn als `sound.mp3`.
- **Kein Beat-Drop ohne Sound:** Ist der Viral-Topf leer, gibt es keine Drop-Edits (sieht sonst nach wahllosen Effekten
  aus), nur ruhige Schnitte und Bild-Posts.
- **Viral mit Foto = Bild, kein Video:** eine Foto-Story kommt als PNG (9:16) heraus, Text neben dem Gesicht, ohne Kasten.
- **Text muss zum Bild passen** (`worker/lib/photofit.mjs`): „Bro“/„wir“ nur auf Fotos mit zweiter Person (Tag `bro` oder
  2 Gesichter), sonst muss er selbst zu sehen sein; nie Screenshots/Geld-Fotos. Neue Fotos/Clips vorher ansehen und taggen.
- **Neue Clips:** Material-Ordner regelmäßig auf neue Dateien prüfen; neue Clips brauchen Tags, sonst werden sie nie genommen.

## Sounds (öffentliches Repo, 2026-11-28)

- Keine Sounds anderer Creator und keine Mixkit-Musik im Paket. Sounds kommen aus dem Sound-Topf (oben); ist er leer,
  bleibt das Video stumm und der Hinweis lautet: „Sound in TikTok beim Posten hinzufügen“.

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

## Slideshows: Zweifler-Format, Apple-Emojis, MP4 (Owner, 2026-12-05)

> „wieso sieht es bei den Prompts so anders aus … bei ihm sehen die Slideshows richtig kacke aus"
> „die Emojis sind kacke, benutze dafür die Apple-Emojis, und die Texte sind genauso kacke"

- **Jede Slideshow ist eine Zweifler-Slideshow** (`worker/lib/doubter.mjs`, `DOUBTER_EVERY = 1`): 🗣️ Spruch vom
  Kollegen/Chef → Antwort → Geld-Foto (•••) → „START“-CTA. 29 Sprüche, 19 Antworten, 7 CTAs. Die Textbank nur, wenn
  der Ordner kein Geld-Foto hat. Die Lab-Geschichten wurden getestet und verworfen (Texte „kacke“).
- **Apple-Emojis** (`emoji-datasource-apple` 16.0.0, 64 px): `shared/slideStyles.js` `drawRow` zeichnet jedes Emoji
  als Apple-Bild an der Stelle, die die Schrift ihm gibt; die Kontur lässt Emojis aus. Bilder lädt
  `worker/lib/slideshow.mjs` `appleEmojiImages`. Fehlt das Paket, bleiben die Schrift-Emojis.
- **Eine feste Schrift**: TikTok Classic statt Zufalls-Pool (`SLIDE_VARIANTS=on` holt ihn zurück, `SLIDE_STYLE=…`
  erzwingt einen). Feste Position pro Slide möglich (`renderSlides` `positions`).
- **MP4 neben der ZIP** (`worker/lib/slidevideo.mjs`): 1080×1920, 3 s pro Slide, die letzte 4 s, harte Schnitte, Sound
  aus dem Topf (ohne Sound stumm). Scheitert ffmpeg, bleibt die ZIP. Tests: `worker/lib/slidevideo.test.mjs`.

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

## NIEMALS Hintergrund auf Schrift (Kunde, 2026-11-29, gilt vor allem anderen)

> „niemals Hintergrund auf Schrift, sieht extrem kacke aus“

- Keine Box, Platte, Band, Pille, Wort-Box, Hook-Box, Titelkarte hinter Text — in Slides, KI-Story und Untertiteln.
  Betonung nur über Farbe, Strichstärke, Größe oder die kursive Serif. Die Kontrast-Absicherung ist nur noch
  Kontur und Schatten (hell: Kontur ×1,7, sehr hell ×2,2). Geprüft in `textvariants.test.mjs` / `kicaps.test.mjs`.
- Dadurch: A 1736 Stile, B 739, C 825 (B und C unter 1000, nicht mit Fast-Doppelten aufgefüllt).

## Text-Stile: 1000+ Varianten je Familie (Kunde, 2026-11-29)

> „1000+ Varianten JE Familie, alle wirklich unterschiedlich, pro Installation gemischt“

- Drei Familien, je ein Pool aus Achsen (nicht Umfärbungen): **A** Slideshow-Schrift (`shared/slideVariants.js`),
  **B** KI-Story-Untertitel (`kicaps.mjs` `KI_AXES`), **C** Untertitel allgemein (`capvariants.mjs`).
- Jede Variante weicht von jeder anderen in ≥ 2 Achsen ab, die keine Farbe sind, und hat den Bild-Test bestanden
  (dHash 256 Bit der Probe-Zeile, Schwelle über dem größten Abstand einer reinen Umfärbung, mindestens 6 Bit).
  Pool und Abstände: `shared/textvariants-pool.js` (`node local/tools/text-styles-library.mjs`).
- Dazu die vier Referenz-Behandlungen des Kunden (STYLE-SPEC): minimal (weiß, weicher Schatten, Wörter blenden
  scharf, ein rotes Wort `#F84824`), schwarze Box (weiße Schrift), Band (dunkler Streifen), Hook (große erste Zeile,
  Schlüsselwort in weißer Box mit schwarzer Schrift).
- **Lieblings-Looks des Kunden (29.11.) zuerst**: KI „edel“ (weiße ruhige Sans, Schlüsselwort in warmer kursiver Serif,
  Wörter blenden scharf ein, ab und zu ein großes Schreibschrift-Wort, optional Titelkarte; Referenz text-ref-1337),
  Untertitel „edel“ (eine Zeile, Schlüsselwort kursiv in warmer Farbe), Slides edel / naviou / hook. Sie werden beim
  Wählen stark bevorzugt (KI edel ×5, Untertitel edel ×25, Slides ×6; die fünf alten Slide-Stile ×0,2).
- Ein Stil pro Video; derselbe Stil für denselben Kunden erst wieder, wenn 85 % des Pools benutzt sind
  (`history.json`: `slideStyles`, `kiVariants`, `capVariants`); mit Stil-DNA gewichtet. Storytelling nur K1-Aufbau.
- Lesbarkeit wie vorher: Mindestgrößen, Kontrast-Absicherung, sichere Zone, keine erzwungene Kleinschreibung.
- Eigene Stile: `<NLS_HOME>/eigene/text-styles/<A|B|C>/*.json` (Skill `local/skills/nls-variation.md`).
- Abschalten: `KI_VARIANTS=off`, `CAP_VARIANTS=off`; erzwingen: `SLIDE_STYLE=A0123`.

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
  - Aussage (`jkinetic`): Kinetik, Leuchtzeile (`dtblur`, seit 1.7.2c ohne Geisterwort), Wortstapel (`dtstack`), Marker (`dtmarker`).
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
- **Dichte-Boden (1.7.2c):** mindestens 10 Grafiken pro Minute und nie mehr als 6 s nur Gesicht (Beweis-Bildschirm
  zählt nicht). Bleibt eine längere Strecke frei, kommt der dort gesagte Teilsatz als Kinetik-Grafik hinein, nie ein
  leeres Fenster (`fillFaceGaps`, `worker/lib/structure.mjs`; aus mit `JC_DENSITY=off`). Test: `lib/density.test.mjs`.
- **Nur saubere Wörter in Grafiken:** Listenpunkte sind ganze gesagte Teilsätze, verhörte Wörter werden korrigiert
  („Heitige" → „High-Ticket") oder fliegen raus („4U", „-Click"), Ausrufe („Boah", „Digga") sind kein Inhalt
  (`cleanClause` in `worker/lib/wordfix.mjs`). Bleibt nichts Sauberes, kommt eine andere Vorlage oder der Teilsatz.
- **Keine Geisterwörter:** kein Wort als Deko hinter oder neben dem Inhalt (dtblur, dtstack seit 1.7.2c ohne).
- **Jede Grafik ein anderes Design:** innerhalb eines Videos kommt kein Design zweimal vor, solange die Art noch Designs
  übrig hat (`rankDesigns` + `applyDesigns`); `jkinetic` bis zu 4× (4 Aussage-Designs), andere Arten 2×. Der Plan darf
  pro Szene ein Design nennen (`"design": "dngold"`).
- **Untertitel:** das Schlüsselwort hat pro Video einen von 5 Looks (`JC_CAP_STYLES`: serif, serifflat, italicbold,
  condensed, boldglow), nie wie die letzten 2 (`jcCaps`). `JC_CAP_STYLE=<name>` erzwingt einen, `off` = der alte.

## Just Cut clean: edle Untertitel, nur ab und zu eine Grafik (Kunde, 2026-12-07)

> „bei Just Cut wirklich cleane Untertitel machst und nur ab und zu paar Motion Graphic reinmachst … luxuriöse
> Untertitel, und die Motion Graphics sollen halt wirklich passend jeweils zu der Hintergrundfarbe sein … nicht zu
> viele … soll jetzt nicht irgendwie scammy ausschauen“ — „probier mal da vieles aus … seriöse Untertitel und sehr viele
> unterschiedliche“

- **Wenige Grafiken** (ersetzt die 10–14 pro Minute oben): nach allen Planungs-Schritten bleiben etwa 3,5 pro Minute,
  mindestens 11 s auseinander. Die erste (3-s-Regel) und der Kommentar-Aufruf bleiben, dann Zahlen/Vergleiche, Abläufe,
  Absagen; reine Aussagen (Text, den die Untertitel schon zeigen) nur, wenn sonst zu wenig da ist (`cleanGraphics`,
  `worker/lib/structure.mjs`). `JC_CLEAN=off` = alle geplanten.
- **Farben:** wie seit 06.12. passend zum Hintergrund (`harmonizeVars`).
- **Luxus-Untertitel** (`LUX_STYLES`, `worker/lib/refedit.mjs`): ruhige Zeile in leichtem Schnitt (Inter 400/500,
  Montserrat, Onest, Didone Imbue, Instrument Serif), eng oder weit gesperrt; das Schlüsselwort nur ein Stück größer in
  Playfair kursiv, Instrument kursiv, Imbue, gesperrten Versalien oder nur in Farbe; Farbe Champagner, Gold, der
  Video-Akzent Richtung Elfenbein oder Weiß. Nie Glow, Kasten oder harte Kante, weicher Schatten. Über 400 Looks, jedes
  Video einer, den die letzten 12 nicht hatten. `JC_CAP_LUX=off` = die 5 alten Looks.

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

## Motion-Graphics-Bibliothek: 1000+ verschiedene Grafiken (Kunde, 2026-11-29)

> „Bau einen Ordner mit 1000+ Motion Graphics, die ALLE KOMPLETT unterschiedlich sind, benutze die, mische die …
> irgendwann hat jeder die gleichen, das wollen wir nicht.“

- Eine Bibliotheks-Grafik = **Archetyp** (Informations-Design: Zähler, Tacho, Ring, Balken, Linie, Fläche, Versus,
  Checkliste, Zeitleiste, Trichter, Pyramide, Kassenzettel, Preisschild, Benachrichtigung, Chat, Kalender, Suchleiste,
  Terminal, Karten-Pin, Laufband, Kartenstapel, Schlagzeile, Polaroid, Notizzettel, Stempel, Fluss, Venn, Zitat,
  Rangliste, Vorher/Nachher, Kachelraster, Wortstapel, Frage, Schieberegler, Schalter, Profilkarte, Warn-Pille, Browser,
  Lader, Punktmatrix, Mosaik, große Zahl, Foto-Zeitleiste) × **Bewegung** (20: slam, wipe, draw, flap, type, elastic,
  flip, slide, scramble, domino, liquid, assemble, rotate, zoom, path, rise, whip, blurin, cursor, drop) × **Oberfläche**
  (flat, outline, paper, glass, neon, halftone, duotone, extruded, brutal, soft, cine, lineart) × **Platzierung** (10: center, top,
  left, split, tilt, low, hero, band, upper, offset) + optional ein Akzent (Unterstrich, Strahlen, Pfeil, Ecken).
- **Verschieden heißt Struktur, nicht Farbe:** je zwei Einträge unterscheiden sich in mindestens 2 der 4 Achsen (a), und
  ihre Graustufen-Bilder bei 30/60/90 % (dHash + pHash, 384 Bit) liegen weiter auseinander als die geeichte Schwelle für
  offensichtliche Beinahe-Duplikate (dieselbe Grafik mit anderem Text / umgefärbt) (b). Farbe und Schrift kommen immer
  aus dem Theme des Videos.
- **Familien (eine pro Video):** `theme` (das Theme des Videos, 9 Oberflächen), `clean` (Clean-UI nach den Referenzen
  des Kunden vom 2026-11-29: kühles Weiß/Grau, schwarze Grotesk, ein rotes Detail #F84824, weiche UI-Karten mit
  geschichteten Schatten, schwarze Chips; hell und dunkel), `cine` (Verlauf Creme→Pfirsich oder Dunkelrot→Schwarz, gelbe
  Markierung #ECC86C; hell und dunkel), `line` (dunkle warme Line-Art nach einer weiteren Referenz: Bühne #1E1915
  mit Vignette und Bokeh, dünne weiße Linien, die sich zeichnen, Akzent #E8892B). Rezepte, Zeiten, Farben: `C:\Users\ErroHD\NLS-refanalyse\STYLE-SPEC.md`
  (Komponenten C01–C55, Übergänge T1–T12). Die Referenz-Familien bewegen sich nur wie die Referenzen (whip, cursor,
  blurin, drop, type, wipe, draw, slide, rise, scramble). Wählt ein Video `clean`/`cine`, trägt das ganze Video ihr Theme.
- **Auswahl** (`worker/lib/mglib.mjs` `mixLibrary`, im Just Cut nach den Designs): ein Teil der geplanten Grafiken wird
  zur Bibliotheks-Grafik **desselben Inhalts** (Zahl, Liste, Aussage, Vergleich … aus den Variablen des Plans, nie
  erfunden), passend zu den gesagten Wörtern (Themen-Tags), gewichtet mit der Stil-DNA. Nie dieselbe Grafik nochmal für
  denselben Kunden, bis 80 % der passenden Grafiken gezeigt sind (`NLS_HOME/mglib-history.json`); im Video nie zweimal
  derselbe Archetyp hintereinander, mindestens 3 Bewegungen. Kleine oder Stunden-Beträge (< 1000 €, „pro Stunde“)
  zeigt die Bibliothek nie. **Mischen:** der Picker darf einem Eintrag eine andere Bewegung geben, wenn die Kombination
  weiterhin (a) erfüllt.
- **Eigene Einträge des Kunden:** `eigene/mglib/<name>.json` (ein Eintrag oder eine Liste, Schema wie
  `mograph/library/index.json`: `{ "a": "<archetyp>", "m": "<bewegung>", "f": "<oberfläche>", "c": "<platzierung>",
  "x": "<akzent>" }`); bleibt bei Updates erhalten, wird wie die mitgelieferten gewählt.
- Neu bauen (nach Änderungen an `mograph/library/runtime.js`): `start /low /affinity FF node
  mograph/library/generate.mjs` (Index + Kontaktbögen), Filme: `node mograph/library/previews.mjs`. Übersicht für den
  Inhaber: `Desktop\NLS-Motion-Graphics-Bibliothek\`.
- **Bewegung für alle Familien wie in den naviou-Referenzen** (ein gemeinsames Modul in `runtime.js`): Auftritte
  9–12 Bilder mit starkem Ease-out (expo), Unschärfe nur in den ersten Bildern, Versatz 3–9 Bilder, Wort-für-Wort mit
  Cursor-Block, ruhiges Schweben beim Halten, Abgang nach links mit Unschärfe (T1). Kamera nur in der Grafik (≤ 1,03).
- **Größe:** der Inhalt jeder Grafik wird nach dem Layout auf ~74 % der sicheren Breite skaliert (Höhe im sicheren
  Bereich 9–77,5 %), die Platten (Papier, Glas, Karte …) umschließen ihn.
- **Kamerafahrten (Sequenz-Kamera, Kunde 2026-11-29):** 2–4 aufeinanderfolgende Bibliotheks-Grafiken (Lücke ≤ 2,2 s,
  zusammen ≤ 8,5 s) werden EINE Sequenz auf einer gemeinsamen 3D-Fläche (`worker/lib/mgseq.mjs`, Szene `mgseq`):
  8 Anordnungen (row, column, diagonal, grid, depth, arc, scatter, stairs), Fahrten pan / whip / dolly / orbit /
  push-pan / rack, Halten drift / push, Ende Pull-out-Komposit (T6) / Orbit / Push; Ein- und Ausgang T1, T5, T9,
  Kippen / T2, T8. Karten in 2.5D (Restneigung), Tiefenunschärfe auf den Karten außerhalb des Fokus. Nie dieselbe
  Pfad-Form wie die letzten Sequenzen des Kunden (`NLS_HOME/mglib-history.json`). Abschalten: `MG_SEQ=off`.
- **Seit der Rückmeldung des Kunden (2026-11-29, „nicht gut und viel zu verbuggt“) keine erzeugten Kamerapfade
  mehr:** `MG_SEQ=on` nutzt sechs Vorlagen, nachgebaut aus den vier Referenzvideos (`mograph/library/templates.js`,
  `worker/lib/mgtpl.mjs`): frage, liste, zaehler, polaroid, stapel, kommentar. Inhalt nur aus dem Plan, Fotos sind
  Standbilder der eigenen Aufnahme. Vergleich mit den Referenzen: `vergleich-ref.jpg` im Ordner der Bibliothek.
- **Nie ein Hintergrund hinter Text** (Kunde 2026-11-29): keine Markierungs-Boxen, keine Bänder oder Pillen hinter
  Wörtern. Betonung nur über Farbe, Gewicht oder die Serifen-Kursive. UI-Karten als Objekte sind erlaubt.
- **Automatische Prüfung** jeder Variante (`generate.mjs`, bei 30/60/90 %): kein beschnittener Text, keine
  Überlappung, Kontrast, Inhalt ≥ 60 % der Breite und ≥ 20 % der Fläche, keine leeren Karten, keine Box hinter Text,
  keine Deko-Wörter; was durchfällt, kommt nicht in den Index.
- **Welten:** neben theme / clean / cine / line die Familien `editorial` (Magazin, Farbblock, Spaltenlinien, Serife),
  `collage` (Packpapier, gerissenes Papier, Klebeband), `swiss` (Raster, hartes Schwarz/Weiß, roter Balken) und
  `glass3d` (Nachtblau, Licht, Glasplatte in 3D).
- **Seit 1.7.1 nur auf Wunsch** (`MG_LIB=on`, Kamerafahrten `MG_SEQ=on`): ohne die Schalter laufen die Designs von 1.6. Eine Familie erzwingen: `MG_LIB_FAMILY=clean|cine|line|theme|editorial|collage|swiss|glass3d`.

## Just Cut wie die Referenz (Kunde, 2026-12-08)

„Die Clips haben einfach manchmal nicht gepasst … so sieht ein gutes Beispiel aus“ (TikTok ZGd4yRpva):
- **Keine Clips** in Just Cut: nur der Sprecher und unsere Grafiken (`JC_BROLL=on` holt die Clips zurück).
- **Untertitel getippt:** klein, weiß, linksbündig unter dem Kinn, ein feiner Strich davor, Wort für Wort, das nächste
  Wort schon blass sichtbar. Variation: Schrift (Inter/Onest/Montserrat), Schlüsselwort schlicht oder Playfair kursiv,
  Strich weiß/Champagner/Videofarbe, zwei Größen (`JC_CAP_LOOK=lux` holt die Luxus-Looks zurück).
- **Ruhige Vollbild-Karten:** eine gesagte Zahl mit Einheit auf der hellen Karte, ein kurzer Kernsatz getippt auf
  einer Farbfläche (Blau, Navy, Graphit oder Espresso), letztes Wort groß. Untertitel machen darunter Platz.
- Etwa 4–5 Grafiken pro Minute plus diese Karten, mindestens ~8 s auseinander.
- **Referenz-Grafiken mit Wechsel (Kunde 2026-12-08):** „auch solche Motion Graphics wie im Beispielvideo … immer
  Variationen … mal solche Videos, mal solche“. Pro Video ein Grafik-Look, nie zweimal derselbe hintereinander
  (`ref` / `mix` / `lib`, `JC_GFX_LOOK` erzwingt einen): 3D-Umsatz-Handy als Hook, Zahlenkarte, getippter Satz, großes
  Wort, Kommentar-Handy. Nie über dem Beweis-Bildschirm.
- **Kein App-Abspann (Kunde 2026-12-08):** „am Ende ist 'n CapCut-Logo … das musst du rauscutten“. Ein schwarzes Ende
  mit Logo wird abgeschnitten (`NLS_OUTRO_CUT=off` lässt es), eine eigene dunkle Grafik dort bleibt.

## Mehr Abwechslung zwischen den Videos (Kunde, 2026-12-09)
"Die Motion Graphics sind zu gleich ... die Untertitel sind immer gleich ... Variationen reinbringen."
- Untertitel: jedes Video eine andere Untertitel-Art als die letzten zwei: getippt (Referenz), luxuriös (edles
  Schlüsselwort), klassisch (Serif mit Glanz, fett kursiv, schmale Großbuchstaben). JC_CAP_LOOK=type|lux|classic erzwingt eine.
- Grafiken: Jedes Video wird geplant (Plan-Datei), auch über Nacht. Die Ersatz-Planung ist nur ein Notnagel.
  Typen der letzten zwei Videos kommen zuletzt; höchstens 2 reine Text-Grafiken (jkinetic) je Video.

## Rezeptbuch: was der Kunde gut und schlecht fand (Kunde, 2026-12-09)
"Wo ich gesagt habe, das ist gut ... genauso nachmachen, um Variationen einzuführen ... nicht nur eine Sache."
Jedes Just Cut nimmt ein ganzes gelobtes Rezept, reihum, nie dasselbe wie in den letzten sechs Videos (Code:
worker/lib/jcref.mjs JC_RECIPES; JC_RECIPE=<id> erzwingt eines, JC_RECIPE=off schaltet ab). Neue gelobte Looks
kommen als neues Rezept dazu, nicht als Ersatz der alten.

Gut (nachmachen):
- Referenz TikTok ZGd4yRpva: keine fremden Clips, getippte kleine Untertitel, 3D-Handy mit Umsatz, Zahlen-Karte,
  getippter Merksatz, großes Wort, Kommentar-Handy am Ende.
- TikTok ZGd4mqU1u: warmer braun/orange Bibliothek-Look.
- Cleane, luxuriöse Untertitel, nur ab und zu Grafiken, Farben passend zur Umgebung (07.12.).
- Payoff-Wort in Playfair (Serif), "Das will ich genauso haben" (17.11.).
- Hohe Qualität, Helligkeit wie im Original.

Schlecht (nie wieder):
- Clips, die nicht zum Gesagten passen (z. B. "500"-Clip am Anfang).
- Schrift zu groß, in der roten Zone (unten/rechts/oben), Untertitel zu schnell weg.
- Zu viele oder komische Sounds; zu leise Sounds.
- Grafiken "ballern" (scammy); halbe Sätze als Einblendung.
- Alle Videos gleich (gleiche Untertitel, gleiche Grafiken) – TikTok drosselt das.
- App-Logo (CapCut) am Ende, unscharfe Lieferung, Filter/Effekte, Helligkeit ändern.
