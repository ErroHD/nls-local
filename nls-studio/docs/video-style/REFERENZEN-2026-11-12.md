# Referenzen vom 12.11.2026 (Just cut)

Fünf Videos vom Nutzer (WhatsApp, `Downloads/WhatsApp Video 2026-11-12 at 10.30.*.mp4`), als Vorlage für
Just cut in Quer- UND Hochformat. Nur der Schnittstil wird übernommen, kein Inhalt.

| Datei | Format | Länge | Schnitte | Schnitt alle |
| --- | --- | --- | --- | --- |
| 10.30.04 | quer 688x480 | 49 s | 23 | 2,2 s |
| 10.30.08 | quer 848x480 | 53 s | 45 | 1,2 s |
| 10.30.18 | quer 688x480 | 58 s | 36 | 1,6 s |
| 10.30.12 | hoch 480x848 | 61 s | 2 | eine Aufnahme |
| 10.30.14 | hoch 480x848 | 36 s | 9 | 4 s |

## Querformat (gefällt dem Nutzer ausdrücklich)

1. **Anfang:** das Bild ist ein schmaler Streifen in der Mitte, die schwarzen Balken oben und unten fahren in
   ~1 s auf. Dabei läuft schon der erste Satz als Text neben dem Sprecher. (Unser `letterbox`.)
2. **Text neben dem Sprecher:** Sprecher links, Text rechts auf freier Fläche. Kleine Zeile, großes
   Schlüsselwort, kleine Zeile, Wort für Wort, weiß. (Unser K-Layout / `wordCluster`.)
3. **Vollbild-Karten** alle 4-8 s, je 1-2,5 s lang:
   - weiße Karte mit großer Zahl in Glas/Chrom ("10.000 €"), darunter der Satz Wort für Wort
   - blaue Karte mit dem Satz, oder mit einem riesigen gestreckten Wort ("DIE NÄCHSTEN")
   - weiße Karte mit einem Serifen-Kursiv-Wort ("ist nicht")
   - Riesenwort als Maske mit Video darin ("FREIHEIT", "LAPTOP")
   - Riesenziffer ("1") über Stock-Video
4. **Stock-Videos** passend zum Wort (Yacht, Handschlag, Auge, Treppe, Stadt bei Nacht, Menschen von oben),
   immer mit dem Satz als Text darauf, oft entsättigt oder dunkel.
5. **2x2-Raster** mit Etiketten in eckigen Klammern ("[AGENTUR] [CONTENT] [AFFILIATE] [KI-SYSTEME]"), Kachel für
   Kachel aufgedeckt.
6. **Kleine Diagramme** auf Weiß oder Schwarz: zwei Symbole mit Linie und Preisschild, Schrittleiste 1-10,
   Symbolraster mit Beschriftung, Chip mit Leiterbahnen.
7. **Oberflächen-Nachbauten:** Suchfeld, Handy mit Karte, "Folgen"-Pille am Sprecher.
8. **Ende:** dunkle Karte mit Logo und Suchfeld, das sich aus einem Farbbalken aufbaut.
9. Kein Untertitel-Band unten: der Text IST die Grafik.

## Hochformat

**10.30.12 (hell, ruhig, eine Aufnahme):**
- Der Sprecher schrumpft in ein abgerundetes Fenster in der unteren Hälfte; oben baut sich eine Info-Karte
  auf (Titelzeile, Zahlenfelder, Balken, Liste, Zeile für Zeile). Punkte "Signal 1 / 2 / 3" als Fortschritt.
- Untertitel zwischen Karte und Fenster: schlichte Grotesk, das Schlüsselwort in oranger Serifen-Kursiv.
- Zwischen den Punkten wieder Vollbild, Untertitel im unteren Drittel, Schlüsselwort auf orangem Kasten.
- Am Ende Pillen "Speichern · Like · Folgen".

**10.30.14 (dunkel, dynamisch):**
- Ein Wort pro Einblendung, fett, weiß, mittig auf der Brust (unter dem Gesicht).
- Unter dem Wort kleine handgezeichnete Strich-Symbole in Weiß und abgerundete Kacheln in Koralle
  (Play-Kachel, Download-Pfeil, Drahtgitter-Seite, Sprechblase), die sich zeichnen. Das ist das "sketchy".
- Kamera: Punch-in auf Betonung (Bild springt 8-15 % näher und bleibt), langsames Heranfahren dazwischen.
- Anfang: fetter Titel in Koralle über die volle Breite, dann eine helle Karte mit zwei Wörtern.
- Ein Wisch-Übergang mit Streifen-Unschärfe, sonst harte Schnitte.

## Was wir schon haben / was fehlt

Vorhanden (motion/scenes): letterbox, wordCluster (K-Layout), colorCard blau/weiß, giantWord, framedSerif,
pGrid, glass*-Karten, tFinder (Suchfeld), endCard, Punch-in / Push in lib/videofx.mjs, Stock über Pexels.

Fehlt oder ist in Just cut abgeschaltet:
- Hochformat: Untertitel liegen über dem Gesicht (klein, weiß). Müssen unter das Gesicht, im freigegebenen
  gelben K1-Look (siehe Memory nls-storytelling-look).
- Mehr Vollbild-Karten und Stock-Clips mit Text (zuletzt 2 Karten in 58 s; die Referenzen haben 8-12).
- Sprecher-Fenster + Info-Karte (10.30.12) und Strich-Symbole unter dem Wort (10.30.14): neu zu bauen.
- Eriks Grafiken (Kontostand, Slot-Zahl, Checkliste) laufen bisher nur in Storytelling.

## Nachmessung 10.30.14 (watch-Plugin, Sekunde 9-17, 2 Bilder/s)

- Wort: eines pro Einblendung, weiß, fett, runde Grotesk, direkt unter dem Kinn (~50 % der Bildhöhe).
- Symbol-Zone darunter (58-82 % der Höhe): die Zeichnung baut sich über einen ganzen Satz auf, ein Schritt
  pro Wort (Rahmen → Fenster mit Play-Kachel → Haken; eine Kachel → vier Kacheln → Verbindungslinien) und
  verschwindet am Satzende. Weiße Linien 2-3 px, Kacheln in Koralle mit runden Ecken.
- Kamera: Sprung ~25 % näher an einer Satzgrenze, bleibt eine Phrase lang, springt dann zurück in die Totale
  (harter Wechsel, kein Fahren). Etwa alle 4 s.
