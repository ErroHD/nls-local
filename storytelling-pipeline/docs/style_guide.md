# Style Guide – Storytelling-Videos (Nazareth-Grammatik)

Stand: Phase 0, 2026-11-04. Gilt für jedes Video nach `MASTERPROMPT.md`.
Wo dieser Guide und Abschnitt 5 des Masterprompts sich widersprechen, gilt dieser Guide.
Jede Abweichung steht in §14 mit alt → neu und Begründung.

**Kennzeichnung:** **[M]** gemessen (Frames, Pixel, ffmpeg) · **[E]** aus Kontaktbögen
geschätzt · **[MP]** aus dem Masterprompt übernommen, in den Refs nicht messbar.

---

## 0. Messbasis

| Ref | Typ | Format | Dauer | fps | Rolle |
|---|---|---|---|---|---|
| `SnapTik_Net_7703759827226430728_hd` | Storytelling, Listicle (6 Kapitel) | 16:9 | 74,7 s | 60 | Hauptreferenz Tempo + Typo |
| `SnapTik_Net_7685482107677723922_hd` | Storytelling, Beweis → CTA | 16:9 | 76,8 s | 60 | Hauptreferenz Karten + Spezialmomente |
| `SnapTik_Net_7704194801708600594_hd` | Storytelling, Versprechen → Angebot | 16:9 | 52,8 s | 30 | Screen-Recording, Durchstreichen |
| `SnapTik_Net_7650887429414571285_hd` | Storytelling, älterer Stil | 16:9-Band in 9:16 | 69,2 s | 30 | Format B |
| `SnapTik_Net_7614891874532199694_hd`, `…7682138111425400078_hd` | UI-Motion | 16:9, 4K | 16 s | 30 | §7 |
| `preview-*.mp4` (7 Dateien) | HyperFrames-Showcases | 16:9 | 16–39 s | 30/60 | §8, nur übertragbare Moves |

Was gemessen wurde und wo es liegt:
- Frames alle 0,5 s, beschriftete Kontaktbögen mit Schnittmarken: `work/sheets/*.jpg`
- Szenen-Scores pro Frame (ffmpeg `scene`), Schwelle 0,30: `work/measure/*.scores.txt`, `report_0.30.json`
- Lautheit EBU R128: `work/measure/*.ebur.txt`
- Kartenfarben, Textgrößen, Push-in-Raten, Wortkurven in Originalauflösung: `work/measure/precision.json`
- Einzelbild-Sequenzen für Bewegungen: `work/seq/*`, Streifen `work/sheets/seq_*.jpg`
- Hinweis: 7650 (Format B) hat wegen der schwarzen Balken zu niedrige Szenen-Scores; seine
  Schnittzahl (16) ist zu niedrig und fließt nicht in die Tempo-Werte ein.

---

## 1. Die Signatur in sieben Regeln

Wer nur diesen Abschnitt liest, trifft den Stil.

1. **Fast jedes Wort steht im Bild, aber nur eines ist groß.** Wörter erscheinen einzeln auf
   ihrem Zeitstempel und bauen die Phrase auf. Ein Schlüsselwort pro Phrase in ~13 % der
   kurzen Bildseite, alles andere in ~5 %. [M]
2. **Nichts steht still: jede Einstellung zoomt.** Konstante Rate 2,3–3,8 % pro Sekunde,
   zentriert, ohne Ease. Der Text zoomt mit, weil er auf dem Bild sitzt. [M]
3. **Ein Bildwechsel alle 1,2–1,6 s.** Harte Schnitte auf dem Wort. Kaum eine Einstellung
   über 3,5 s. [M]
4. **Titelkarten kommen in Blöcken.** 1–5 Karten à 0,5–2 s, Blau und Hell im Wechsel,
   verbunden durch einen horizontalen Whip mit Bewegungsunschärfe. [M]
5. **B-Roll bebildert das Wort wörtlich**, oft schwarz-weiß, immer dunkel gegradet. [E]
6. **Ein Spezialmoment etwa alle 10–15 s**, nie zwei hintereinander. [E]
7. **Ende: letzte Phrase beim Sprecher, dann harter Schnitt auf Schwarz.** [M]

---

## 2. Formate und Raster

| | A – Vollbild 9:16 | B – 16:9-Band in 9:16 | C – 16:9 quer |
|---|---|---|---|
| Leinwand | 1080 × 1920 | 1080 × 1920 | 1920 × 1080 |
| Bildfläche | 1080 × 1920 | 1080 × 608, y = 656–1264, Rest Schwarz | 1920 × 1080 |
| Kurze Bildseite (Bezug aller Größen) | 1080 | 608 | 1080 |
| Textbereich | x 54–950, y 154–1536 | innerhalb des Bands, 4 % Rand | 5 % Rand |

- **Safe-Zone 9:16** [MP]: kein Text in den oberen 8 % (154 px), unteren 20 % (384 px),
  rechten 12 % (130 px). Gilt für A und B. Das Band in B liegt komplett im sicheren Bereich.
- **Format B wie in 7650** [M]: Das Band startet in Frame 1 leicht verkleinert und wächst in
  0,5 s auf volle Breite. Text bleibt im Band. Zwischenzeilen auf reinem Schwarz sind erlaubt.
- Die Nazareth-Refs sind 16:9-Uploads; TikTok zeigt sie als Band. Format B ist also der
  Original-Look, Format A die lesbarere Variante.

**Lieferstandard (Entscheidung 2026-11-04):** Jedes Video kommt in **zwei eigenen Layouts aus
einem Schnitt**: **C** (1920 × 1080 quer) und **A** (1080 × 1920 vollflächig). Schnitt, Ton und
Wortzeiten sind identisch; Bildausschnitt, Textpositionen und Kartenlayout werden pro Format
gesetzt. B bleibt als Option, ist aber kein Standard.
- A braucht pro Einstellung einen 9:16-Ausschnitt aus dem Rohmaterial (Reframe auf den Helden
  des Beats, Sprecher nie angeschnitten). Wo das Material schon 9:16 ist, ist C der Reframe.
- Die Beat-Tabelle bekommt dafür eine Spalte „Ausschnitt A / C“.
- Lieferung: `out/final_c.mp4`, `out/final_a.mp4`, je zusätzlich `_ohne_musik`.

---

## 3. Tempo

### 3.1 Gemessene Werte (Refs 7703, 7685, 7704)

| Kennzahl | 7703 | 7685 | 7704 | Regel |
|---|---|---|---|---|
| Schnitte pro Sekunde | 0,80 | 0,66 | 0,59 | 0,6–0,8 |
| Einstellung Mittelwert | 1,23 s | 1,48 s | 1,65 s | 1,2–1,6 s |
| Einstellung Median | 1,13 s | 1,47 s | 1,30 s | 1,1–1,5 s |
| 90. Perzentil | 2,23 s | 2,87 s | 3,40 s | ≤ 3,4 s |
| Längste Einstellung | 3,23 s | 4,13 s | 5,77 s | ≤ 4 s, Ausnahme mit neuem Text-Element |
| Anteil < 1 s | 41 % | 42 % | 28 % | ~35 % |
| Anteil 1–3 s | 54 % | 52 % | 59 % | ~55 % |
| Anteil > 3 s | 5 % | 6 % | 12 % | ≤ 10 % |
| Erster Schnitt | 1,13 s | 2,37 s | 1,47 s | 1,5–3 % der Laufzeit |
| Laufzeit-Anteil Titelkarten | 15 % | 21 % | 7 % | 7–20 % |

### 3.2 Regeln, als Anteil der Szene
- Sprecher ist der Anker; eine Sprecher-Einstellung trägt 1–3 Phrasen. Wird sie länger als
  ~3 s, kommt spätestens dann ein neues Text-Element, ein Jump-Cut oder ein Schnitt. [M]
- B-Roll-Einstellungen dauern genau ein Wort bis eine Phrase (0,5–1,5 s). [M]
- Rhythmus-Muster [E]: Sprecher → 1–4 B-Rolls → Sprecher → Kartenblock → Sprecher …
  Nie mechanisch: die Länge der B-Roll-Kette variiert.
- Schnitte landen auf dem Wortanfang des neuen Bild-Helden. [E]
- Pausen und Ähs raus. Die Sprache ist dicht: in den leisesten 400-ms-Fenstern liegt der
  Pegel nur 4–6 dB unter dem Median. Echte Pausen gibt es praktisch nicht. [M]

---

## 4. Kinetik-Typografie

### 4.1 Schrift
- **Standard:** fette, eng gesetzte Grotesk mit doppelstöckigem „a“, Helvetica-Neue-Bold-artig.
  Umsetzung mit **Inter Display Bold (700)** für Schlüsselwörter, **Inter SemiBold (600)** für
  Füllwörter. Laufweite −3 % (Schlüsselwort) bzw. −1 % (Füllwort), Zeilenabstand 0,9. [E]
- **Pointen-Schrift:** schmale, schwere Grotesk in Versalien („IS FOR“, „RIGHT?“, „ANYWAYS“,
  „100% FREE.“). Umsetzung mit **Archivo ExtraCondensed ExtraBold** (wdth 62, wght 800). [E]
- **Serif-Akzent (selten, max. 1× pro Video):** kursive Serif für ein emotionales Wort im
  dünnen weißen Rahmen („Absolute“). Umsetzung mit **Instrument Serif Italic**. [E]
- Alle Schriften lokal als Datei im Projekt (`assets/fonts/`, `@font-face`). HyperFrames
  fällt sonst beim Render auf eine Standardschrift zurück. Geladen am 2026-11-04 von
  Google Fonts (SIL OFL, statische Instanzen, Latin-Subset inkl. ÄÖÜß „“ €):
  `InterDisplay-Bold.woff2` (Inter opsz 32, 700), `Inter-SemiBold.woff2` (opsz 14, 600),
  `Archivo-ExtraCondensed-ExtraBold.woff2` (wdth 62, 800), `InstrumentSerif-Italic.woff2`.
  Google liefert Archivo und Inter mit Restachsen (wdth 62–125 bzw. opsz 14–32, Standard 100
  bzw. 14); Archivo rendert dann breit. Beide sind deshalb mit fontTools fest instanziiert
  (Archivo wdth 62, Inter Display opsz 32), Originale in `work/fontcss/var_originals/`. [M]

### 4.2 Größen (font-size, bezogen auf die kurze Bildseite)

| Rolle | Anteil | A (1080) | B (608) | C (1080) | Messung |
|---|---|---|---|---|---|
| Schlüsselwort | 13 % (12–19 %) | 140 px (130–200) | 80 px (72–115) | 140 px | [M] Kartentext 9–15 % bbox, „ability“ 19 % |
| Füllwort | 5 % (4,5–5,5 %) | **58 px** | **44 px** (Entscheidung: Kompromiss) | 54 px | [M] 47–50 px bbox bei 1080 |
| Satz-Modus (Versalien) | 5,5 % | 60 px | 34 px | 60 px | [M] Versalhöhe 43–46 px bei 1080 |
| Pointe (schmal, Versalien) | 70–90 % der Bildbreite, nie über die Textbreite | ≤ 896 px breit (x 54–950) | Bandbreite − 8 % | 70–90 % | [E]; Test: 300 px „WARUM?“ ragte in A bis x 972 → Größe pro Wort an die Textbreite anpassen |
| Zahl („25“, „100%“) | wie Schlüsselwort, gern 1,3× | 180 px | 104 px | 180 px | [E] |

- Verhältnis Schlüsselwort : Füllwort ≈ 2,6–3,5 : 1. [M]
- Breitenbegrenzung: ein Schlüsselwort nimmt höchstens 80 % der Textbreite ein; sonst wird
  die Schrift kleiner, nicht umbrochen.
- In Format A liegt das Füllwort bei 58 px, weil 3 % der Bildhöhe die Untergrenze ist.

### 4.3 Farbe und Schatten
- Über Footage: Weiß. Schatten mehrlagig, sehr weich, von unten beleuchtet:
  `0 1px 2px rgba(0,0,0,.22), 0 4px 18px rgba(0,0,0,.28)`. [E: gemessener Abdunkelungsring
  um den Text nur ~2 % Luminanz, also schwächer als die 0,35 aus dem Masterprompt]
- Auf Karten: kein Schatten. Gemessener Unterschied am Textrand: 0. [M]
- **Lesbarkeitsregel (pass/fail):** Hinter weißem Text darf die Footage im Textbereich höchstens
  relative Luminanz 0,18 haben (≈ sRGB 118/255). Dann hält Weiß 4,5 : 1. Ist es heller, wird
  lokal per weichem Verlauf abgedunkelt. Kein Kasten.
- Keine Outline, kein Kasten, keine Emojis, keine bunten Karaoke-Farben.

### 4.4 Drei Satz-Modi

**Modus 1 – Aufbau (Standard).** [M]
- Wörter erscheinen einzeln auf ihrem Zeitstempel und bleiben stehen, bis die Phrase wechselt.
- Ein Schlüsselwort groß. Die Füllwörter docken klein an: davor stehende oben links, danach
  stehende unten rechts, mit leicht versetzten Grundlinien wie eine kleine Treppe
  („to“ oben links, „change“ eine Stufe tiefer).
- Max. 5–6 Wörter pro Phrase.

**Modus 2 – Satz-Modus.** [M]
- Für Kontextsätze mit 6–10 Wörtern, meist auf Karten, manchmal beim Sprecher.
- Der ganze Satz steht von Anfang an in kleinen Versalien bei ~40 % Deckkraft. Das gerade
  gesprochene Wort springt hart auf 100 %, das vorige zurück auf 40 %.
- Gemessen: Wechsel in 1 Frame, Wortdauer 0,13–0,25 s.
- Auf hellen Karten ist das aktive Wort Tiefblau (`--c-light-ink-strong`), die übrigen Hellblau.
- Das ist eine Deckkraft-Hervorhebung in Weiß bzw. Blau, keine Karaoke-Farbe.

**Modus 3 – Pointe.** [E]
- 1–2 Wörter in der schmalen Pointen-Schrift, 70–90 % der Bildbreite, auf Karte oder Footage.
- Für die größte Aussage eines Abschnitts („RIGHT?“, „IS FOR“).
- Max. 3 pro Video.

### 4.5 Eingänge (gemessen an Einzelbildern)

| Bewegung | Wann | Wert | Quelle |
|---|---|---|---|
| **Pop** | Schlüsselwort, Standard | voll sichtbar in ≤ 1 Frame (30 fps), keine Skalierung, kein Fade | [M] `seq_ability` |
| **Rise** | Schlüsselwort nach einem Block-out oder am Phrasenstart | von +6 % der kurzen Seite unten, mit vertikaler Bewegungsunschärfe, steht nach 0,15–0,2 s, expo.out | [M] `seq_censor` |
| **Settle** | Füllwörter, Aufzählungswörter | erscheinen 3–8 % versetzt (vom Schlüsselwort weg) und gleiten in 0,4–0,5 s an ihren Platz, expo.out | [M] bbox-Verlauf „works“: 238 → 146 px in 0,45 s |
| **Blur-in** | erstes Wort nach einem Schnitt, sparsam | Unschärfe 10 px → 0 in 0,25 s | [E] 7704 bei 40,0 s |

### 4.6 Ausgänge

| Bewegung | Wann | Wert | Quelle |
|---|---|---|---|
| **Harter Wechsel** | Standard beim Phrasenwechsel | alte Phrase weg, neue da, im selben Frame | [M] |
| **Block-out** | Phrase endet, ein neues Schlüsselwort kommt | jedes Wort wird zu einem vollen Rechteck seiner Größe (gedimmte Wörter zu gedimmten Rechtecken), 2 Frames (0,067 s), dann weg | [M] `seq_ability`, `seq_censor` |
| **Whip** | Karte → Karte | Text gleitet 8 % nach links mit horizontaler Bewegungsunschärfe, 0,1 s, dann Schnitt. Die nächste Karte kommt mit ihrem Wort von rechts, 0,13 s, expo.out | [M] `seq_card`, `seq_strike` |
| **Blur-out** | letzte Phrase vor Kapitelwechsel | Unschärfe 0 → 10 px + Deckkraft → 0 in 0,2 s | [E] 7704 bei 50,5 s |

### 4.7 Während die Phrase steht
- Der Text hat keine eigene Drift. Er sitzt auf der Bildebene und zoomt mit der Kamera mit:
  gemessen wächst die Textbreite mit genau der Zoomrate der Einstellung (+2–4 %/s, bei
  Pull-out −2,7 %/s). [M]
- Die Kamerabewegung (§6.2) ist also das „Leben“ der Typo.

### 4.8 Position
- Im freien Bildraum neben dem Sprecher (Fenster, Wand, Himmel), meist auf Höhe von Kinn bis
  Augen, nie über Gesicht oder Mund. [E]
- Bei B-Roll: Mitte oder optisches Drittel. Bei Karten: Mitte, Aufzählungswörter leicht
  versetzt. [E]
- Wortanteil im Bild: **90–100 % der gesprochenen Wörter** stehen im Bild (in Modus 1 oder 2).
  Ausnahme: Block-Platzhalter (§8). [E, ab Phase 1 am Transkript prüfen]

---

## 5. Titelkarten

### 5.1 Farben (in Originalauflösung gemessen, 26 Kartenframes) [M]

| Karte | oben rechts | oben links | unten rechts | unten links | Text |
|---|---|---|---|---|---|
| **Blau** | `#0049AF` | `#366EBB` | `#2463BA` | `#5B8ACC` | `#FFFFFF` |
| **Hell** | `#B9CDE9` | `#D1DEEF` | `#C2D4EC` | `#FFFFFF` | Ref `#6391CE` → **neu `#4976B1`** (§14) |
| Blau, Variante 7685 | `#0144B4` | `#487FC6` | `#1C5EC1` | `#5D91D5` | `#FFFFFF` |
| Blau mit Fensterschatten | `#002D6C` | `#2B4B75` | `#133C72` | `#608ECD` | `#FFFFFF` |
| Hell, Akzentwort | — | — | — | — | `#0444AF` |

- Der Verlauf läuft von oben rechts (dunkel bzw. getönt) nach unten links (hell bzw. weiß).
  Die vier Ecken passen auf einen radialen Verlauf mit dem Zentrum unten links
  (Stops 0 / 49 / 87 / 100 %, siehe `tokens.css`).
- Der Verlauf lebt: die Ecke oben links verschiebt sich während einer Karte messbar
  (`#4E82C7` → `#3C76C4` in 1,5 s). Umsetzung: weicher Lichtfleck, 3–5 % Bildbreite pro
  Sekunde. [M Richtung, MP Rate]

### 5.2 Einsatz
- **Kartenblöcke** [M]: 1–5 Karten hintereinander, jede 0,5–2 s. Aufzählungen bekommen
  0,5 s pro Glied, abwechselnd Blau / Hell („Your parents,“ B → „your city,“ H →
  „your school,“ B → „your upbringing,“ H).
- Abstand zwischen Blöcken 7–18 s (7685 dicht, 7703 locker). [M]
- Wofür: Aufzählungen, rhetorische Fragen, Ein-Wort-Pointen, Kontextsätze im Satz-Modus,
  Zahlen, Marken.
- Übergang Karte → Karte: Whip (§4.6). Übergang Footage → Karte: harter Schnitt.

### 5.3 Varianten [E]
- **Bild-Karte:** helle Karte, links ein quadratisches S/W-Freisteller-Bild (~30 % Breite),
  rechts der Text.
- **Fensterschatten-Karte:** blaue Karte mit weichem Fensterkreuz-Schatten, dunkler.
- **Logo-Karte:** nur das **NLS-Logo** (Entscheidung 2026-11-04). Weiß auf blauer Karte
  (`assets/logo/nls-logo-white.png`) oder Navy auf heller Karte (`nls-logo-navy.png`),
  ~45 % der kurzen Bildseite. Andere Marken nur als Text auf blauer Karte. Das Logo liegt
  nur in 640 × 640 vor; größer als ~600 px wird es weich (offen, siehe §15).
- **Riesen-Satzzeichen:** ein „!“ oder „?“ in Tiefblau, teils angeschnitten, neben kleinem Text.

---

## 6. B-Roll und Look

### 6.1 Auswahl
- Jede B-Roll zeigt das gerade gesprochene Wort, wörtlich oder als Metapher. Beobachtete
  Paare [E]: „moment“ → Stoppuhr S/W · „successful“ → Geld S/W · „people“ → Gesichter-Raster
  S/W · „everything / life“ → Auge-Makro · „online world“ → Person im dunklen Raum am
  Laptop · „scrolling“ → Hand mit Handy S/W · „freedom“ → Meer, Balkon, Skyline ·
  „chasing“ → Person läuft · Kapitelzahl → Notizzettel von oben.
- Zuerst eigenes Material, dann Pexels.
- Ein wiederkehrendes **Kapitel-Device** (7703: Zettel „#1 … #6“ von oben, je 1,0–1,5 s)
  gliedert Listen-Videos. Für uns: eigenes Motiv oder blaue Karte mit Zahl. [M]

### 6.2 Kamera [M]
- **Jede** Einstellung zoomt, auch Karten und Screens.
- Rate 2,3–3,8 % Skalierung pro Sekunde (Median ~2,6 %/s), konstant (exponentiell, ohne Ease),
  um die Bildmitte.
- In 7685 wechselt die Richtung von Schnitt zu Schnitt (Push-in, Pull-out, Push-in …).
  In 7703 nur Push-in. Regel: Push-in als Standard, Pull-out bei jedem zweiten bis dritten
  Schnitt im Sprecher-Block.
- Pull-out braucht Überformat: das Material startet bei 1,08 und läuft auf 1,00.

### 6.3 Grading [M/E]
- Mittlere Sättigung der Footage 0,24–0,33 (HSV): gedämpft, nicht grau. [M]
- Tiefe Schwarzwerte: 5. Perzentil der Luminanz 0,04–0,11. [M]
- Metaphern-B-Roll gern komplett S/W. [E]
- Sprecher in natürlichem, eher kühlem Abendlicht; Hauttöne warm. [E]

---

## 7. Screen-Recordings und UI

Aus 7704 (echtes Dashboard) und den beiden UI-Refs. [E, Dauern M wo angegeben]
- Screen als schwebendes Fenster auf Weiß mit weicher, breiter Vignette nach außen.
  Radius 16–24 px. Einzelne Wörter stehen in der Mitte über dem Screen („live“, „coaching“,
  „calls.“).
- Push-in auf das relevante Detail, Klick bekommt Klick-Sound.
- UI-Grammatik der UI-Refs: weißer Grund; ein Schlüsselwort in Akzentfarbe mit weichem
  Glow in derselben Farbe; graue Skeleton-Platzhalter, die sich mit echtem Inhalt füllen;
  Suchfeld mit tippendem Text, Caret und blauem Leuchtrand; Cursor-Hand; Ordner fliegen ein;
  Hintergrund wird unscharf, wenn ein Element in den Fokus rückt; Schreibmaschinen-Text.
- Für uns gilt die Akzentfarbe `--c-blue-deep`, nicht die Fremdmarkenfarben der Refs.
- Nur echte Screens. Namen, Nummern, Preise von Kunden verpixeln.

---

## 8. Spezialmomente

Etwa einer alle 10–15 s, nie zwei direkt hintereinander, jeder höchstens 2× pro Video. [E]

| Moment | Beschreibung | Werte | Quelle |
|---|---|---|---|
| **Freeze-Foto** | 1 Frame weißer Blitz, dann wird das aktuelle Bild zum gerahmten Foto (dünner weißer Rand, ~10 % Einzug) über einer S/W, abgedunkelten Kopie; das Foto wächst um 12 % in 0,6 s, expo.out. Kamera-Auslöser-SFX | 0,6 s | [M] `seq/freeze_frame` |
| **Block-Platzhalter** | Wörter stehen als weiße Rechtecke statt als Text (Teaser, verschwiegene Wörter) | 2 Frames Wechsel | [M] |
| **Durchstreichen** | roter Strich `#E41728`, Stärke ~2,9 % der kurzen Seite, leicht schräg, über einem Kartenwort | Strich in 0,2 s | [M] Farbe, [E] Dauer |
| **Buchstaben-Scramble** | Zufallsbuchstaben lösen sich zum Wort auf („BILLION“) | 0,3–0,5 s | [E] |
| **Text hinter Person** | Schlüsselwort liegt hinter dem freigestellten Sprecher. Maske pro Frame mit `rembg` (lokal, `.venv-rembg`), nur aus eigenem Footage | Maske nötig | [E] |
| **Text auf Fläche** | Wort perspektivisch auf Monitor oder Whiteboard gesetzt | 4-Punkt-Transform | [E] |
| **Riesenwort mit Verlauf** | sehr großes Wort, weiß → transparent nach unten, kleine weiße Wörter davor („BUT“ + „yourself.“) | — | [E] |
| **Video in Buchstaben** | Riesenwort in der Pointen-Schrift als Maske über bewegtem Bild | — | [E] |
| **Chrom-Zahl** | Geldbetrag mit metallischer Textur | — | [E] |
| **Sprecher im alten Fernseher** | Sprecher-Footage im Röhren-TV in einem Raum, Text links und rechts | — | [E] |
| **Gesichter-Raster** | dichtes S/W-Raster vieler Gesichter bei „people / alle“ (nur lizenzfreie Pexels-Fotos) | — | [E] |
| **Foto-Stapel** | 2–3 eigene Fotos als leicht gedrehter Stapel auf hellem Grund | — | [E] |
| **Jahreszähler** | nur die letzte Ziffer rollt als senkrechter Streifen, Nachbarziffern bei ~40 % sichtbar; Schritt 0,133 s (4–5 Frames halten, 3–4 Frames Bewegung, expo.inOut) | 0,133 s/Schritt | [M] previews |
| **Riesenwort-Zoom-out** | Schnitt direkt ins Wort bei ~4,5×, zurück auf volle Breite in 0,25 s, expo.out | 0,25 s | [M] previews |
| **Wortrad** | 3 Wörter rollen durch, aktives Weiß, andere Grau, 0,27 s, power3.out | 0,27 s | [M] previews |
| **Bildschirm schräg** | Footage auf einem schräg gestellten Screen (zurückgekippt 25–35°, gedreht −10 bis −15°) | — | [E] previews |

---

## 9. Übergänge

- **Harter Schnitt** ist der Standard. Kein Crossfade, keine Standard-Überblendung. [M]
- **Whip** nur zwischen Karten (§4.6). [M]
- **Block-out** zwischen Phrasen mit neuem Schlüsselwort. [M]
- **Freeze-Foto** als Spezialmoment. [M]
- **Kapitelwechsel:** Blur-out der letzten Phrase + Whoosh, dann harter Schnitt aufs
  Kapitel-Device. [E]
- **Ende:** harter Schnitt auf Schwarz, 0,5–1 s. [M]

---

## 10. Finish-Look

- Leichtes Filmkorn 2–4 %, sanfte Vignette. [MP]
- Minimaler Glow auf weißem Text, nur über dunkler Footage. [MP]
- Bewegungsunschärfe bei allen schnellen Bewegungen (Whip, Rise). Nichts startet oder stoppt
  abrupt, außer Pop und harter Schnitt. [M]

---

## 11. Sound

### 11.1 Gemessen [M]

| Ref | integriert | Lautheitsumfang | True Peak | Pegelabstand leise ↔ Median |
|---|---|---|---|---|
| 7703 | −17,2 LUFS | 2,7 LU | 0,0 dBTP | 6,1 dB |
| 7650 | −18,3 LUFS | 3,1 LU | +0,1 dBTP | 5,5 dB |
| 7704 | −22,6 LUFS | 3,1 LU | −4,4 dBTP | 6,2 dB |
| 7685 | −23,4 LUFS | 4,2 LU | −6,5 dBTP | 4,0 dB |

### 11.2 Regeln
- Stimme ist König. Ziel **−16 LUFS integriert, True Peak ≤ −1 dBTP, Umfang ≤ 4 LU**.
  Die Refs liegen bei 2,7–4,2 LU; das Ziel passt. [M]
- **Musik:** ruhig, emotional, ohne Gesang, durchgehend, **12–15 dB unter der Stimme**
  (Entscheidung 2026-11-04, wie in den Refs: die leisesten Fenster liegen dort nur 4–6 dB
  unter dem Median). In Pausen und am Schluss 2–3 dB lauter. [M/E]
- **SFX** nur aus `./sfx/` (Katalog: `docs/sfx_catalog.md`), frame-genau auf der Bewegung,
  8–14 dB unter der Stimme [MP]. Rollen `sperre` (Fremdmarken, Memes) und `musik` dort nie als
  SFX verwenden:
  Whoosh → Kartenblock / Kapitelwechsel · Kamera-Auslöser → Freeze-Foto · Kasse →
  Geldbetrag · Klick → UI · UI-Laden → Dashboard · Boom → größte Pointe (max. 2) ·
  Herzschlag → Spannung im Hook. Höchstens 1 SFX pro 2 s.
- Zusätzlich eine Version ohne Musik (Stimme + SFX).

---

## 12. Storytelling, wie es die Refs bauen

- **Hook in Frame 1** [M]: In allen vier Storytelling-Refs steht im ersten Frame schon der
  Sprecher und das erste Wort („Here are“, „Everyone“, „this video“). Erster Schnitt nach
  1,1–2,4 s. Der Hook ist ein Versprechen mit Zahl oder Kontrast.
- **Struktur** [E]:
  - 7703: Listicle mit 6 Kapiteln, jedes mit Kapitel-Device, Problem → Lehre.
  - 7685: Frage („Warum verschenke ich …?“) → Beweis (Zahl, Partner) → Auflösung → CTA.
  - 7704: Versprechen → eigene Geschichte → Angebot („100 % free“) → CTA.
- **Offene Spannung** alle 5–8 s mit „but“, „and then“, rhetorischer Frage auf Karte. [E]
- **CTA** [M]: immer beim Sprecher, nicht als eigene Karte. Schlüsselwort der Handlung groß
  („my profile.“), danach 1 Phrase Abschluss, dann Schwarz. Anteil 5–8 % der Laufzeit.
- Die Lehre bekommt die größte Typo des Videos (Pointe, Modus 3). [E]

---

## 13. Verbote

Aus dem Masterprompt (unverändert): kein KI-Video, keine KI-Gesichter; keine Stock-Quellen
außer Pexels; keine SFX außer `./sfx/`; keine Untertitel-Leiste, keine Kästen hinter Text,
keine Emojis im Bild, keine Karaoke-Farben; keine Phrase doppelt; kein Text über dem Gesicht;
keine PowerPoint-Optik; keine Clips, Logos, Gesichter oder Sätze aus den Refs; kein finaler
Render vor Freigabe der Beat-Tabelle.

Neu aus der Analyse:
- **Kein Strobe** und kein Schwarz-Weiß-Flackern (Preview-Refs). Fotosensibilitäts-Risiko.
- **Keine Einstellungen unter 0,25 s** mit Inhalt, der gelesen werden muss (Logo-Salven der
  Previews).
- **Keine Fremd-Akzentfarben** (Magenta, Violett, Regenbogen, Lime aus den Previews). Akzente
  nur aus `tokens.css`.
- **Keine Haarlinien, Halbtonraster oder Pixel-Punktschrift** in Fließtext: zerfällt bei
  TikTok-Kompression. Pixel-Typo höchstens für ein einzelnes Akzentwort.
- **Keine Mono-Schrift** neben der Grotesk, außer für ein Terminal im echten Screen.
- **Keine Debug-Overlays** und keine erfundenen UI-Wände.
- **Kein Skalierungs-Eingang (0,92 → 1,00)** für Schlüsselwörter: in den Refs nicht vorhanden,
  wirkt weich statt knackig.
- **Keine eigene Seitwärtsdrift des Texts** unabhängig von der Kamera.
- Weißer Text nur auf Footage mit Luminanz ≤ 0,18 im Textbereich (§4.3).

---

## 14. Abweichungen vom Masterprompt (alt → neu, warum)

| # | Regel | alt (Masterprompt) | neu (dieser Guide) | warum |
|---|---|---|---|---|
| 1 | Wort-Eingang | Skalierung 0,92 → 1,00 in 0,15 s, optional Blur 4 px | Pop in ≤ 1 Frame; Rise mit vertikaler Bewegungsunschärfe 0,15–0,2 s; Füllwörter gleiten 0,4–0,5 s an | Einzelbilder zeigen keine Skalierung (`seq_ability`, `seq_censor`) |
| 2 | Bewegung der stehenden Phrase | Seitwärtsdrift 1–2 % | keine eigene Drift; Text zoomt mit der Kamera, 2–4 %/s | Textbreite wächst exakt mit der Zoomrate |
| 3 | Push-in | 1,00 → 1,08 bei > 3 s, B-Roll 1,00 → 1,06 | jede Einstellung, konstant 2,3–3,8 %/s, ohne Ease; im Sprecher-Block teils Pull-out | ORB-Registrierung über 29 Einstellungen, linearer Verlauf |
| 4 | Ausgang | Blur 8–12 px + Fade in 0,1–0,15 s | Standard harter Wechsel; dazu Block-out (2 Frames), Whip (0,1 s horizontal), Blur-out (0,2 s) | drei Ausgangstypen beobachtet, Blur-out am seltensten |
| 5 | Wortanteil im Bild | 40–60 % | 90–100 % (Modus 1 + 2), Hierarchie über Größe | Kontaktbögen zeigen fast jedes Wort; am Transkript gegenprüfen |
| 6 | Max. Wörter | 5–6 pro Phrase | 5–6 in Modus 1; bis 10 im Satz-Modus | Satz-Modus mit 8–10 Wörtern gemessen |
| 7 | Schriftgrößen | Schlüsselwort 10–12 % Bildhöhe, Füllwort ~3 % | bezogen auf die kurze Bildseite: 13 % (12–19 %) bzw. 5 %; Format A Füllwort 58 px | gemessen an 16:9-Frames; „Bildhöhe“ ergibt in 9:16 zu große Werte |
| 8 | Textschatten | 0 4px 24px rgba(0,0,0,.35) | mehrlagig 0 1px 2px /.22 + 0 4px 18px /.28; auf Karten keiner | Randmessung: kaum Abdunkelung über Footage, keine auf Karten |
| 9 | Helle Karte, Text | `#6591CA` | `#4976B1` (nur L gesenkt, 64,9 % → 56 %) | Ref-Farbe hält auf der Kartenmitte nur 2,64 : 1 / Lc 46. Neu im gerenderten 9:16-Test an allen Textstellen ≥ 3,22 : 1 / Lc ≥ 49, in 16:9 3,79 : 1 / Lc 58 (große Schrift ≥ 3 : 1 und Lc ≥ 45). Zwischenstufe `#4F7CB7` fiel in 9:16 auf 2,99 : 1 |
| 10 | Helle Karte, Verlauf | `#FFFFFF` → `#C3D4EC` | radial von unten links: `#FFFFFF` → `#D1DEEF` → `#C2D4EC` → `#B9CDE9` | vier Ecken gemessen; die Ecke oben rechts ist kräftiger |
| 11 | Blaue Karte, Verlauf | `#0049AF` → `#5A89CB` | `#0049AF` → `#5B8ACC`, radial mit gemessenen Zwischenstops | bestätigt, auf 1 Stelle präzisiert |
| 12 | Kartenfrequenz | höchstens 1 Karte pro 5–8 s | Blöcke aus 1–5 Karten à 0,5–2 s, Blöcke alle 7–18 s, 7–20 % der Laufzeit | Karten treten gebündelt auf |
| 13 | Übergänge | Whoosh + Blur nur bei Kapitelwechsel | zusätzlich Whip zwischen Karten | in jedem Kartenblock gemessen |
| 14 | Musikabstand | 18–22 dB unter der Stimme | 12–15 dB (von dir bestätigt) | leiseste Fenster nur 4–6 dB unter Median; Musik ist deutlich hörbar |
| 15 | CTA | eigene Karte oder beim Sprecher | beim Sprecher, Schlüsselwort groß, dann Schwarz | alle Refs |
| 16 | Format | ein Format pro Video wählen | immer zwei Layouts aus einem Schnitt: C quer + A 9:16 | deine Entscheidung 2026-11-04 |
| 17 | Format B, Füllwort | ~3 % Bildhöhe | 44 px (Kompromiss zwischen Ref-Proportion 30 px und 58 px) | deine Entscheidung 2026-11-04 |

---

## 15a. Technische Regeln für den Build (aus dem Phase-0-Test)

Getestet zuerst im Browser, dann im echten Renderer: `template/` (HyperFrames 0.8.214,
`lint` 0 Fehler, `check` ok, Draft-Render 8,6 s in 15 s, Frames aus der MP4 geprüft).
- **HyperFrames-Vertrag:** Szenen, Karten und Footage sind `.clip`s mit `data-start`/`data-duration`;
  `pop`/`cut`/`hide` nur auf deren Kinder. Kein CSS-`transform` auf bewegten Elementen.
  Korn, Vignette und Grading auf Footage über `npx hyperframes media-treatment`.
- **Schriften:** `@font-face` (aus `docs/fonts.css`) inline in jeder Datei, die sie nutzt;
  Familien heißen `NLS …`, weil `Inter` im Renderer gebündelt ist.
- **Neues Video:** `template/` kopieren, `node tools/sync-nls.mjs <ordner>`; je Format (A, C)
  ein eigenes Projekt.
- **Kein `will-change: transform` auf der Kamera-Ebene.** Chrome cached sie sonst als Bitmap;
  beim Push-in wird der Text weich und hängt von der Seek-Richtung ab (Laplace-Schärfe 1000
  statt 2090). Ohne: Vor- und Rückwärts-Seek pixelgleich. [M]
- Satz-Modus in 9:16 umbrechen (`text-wrap: balance`); in einer Zeile läuft er über den Rand. [M]
- Alle Bewegungen nur als Tweens/Sets auf einer pausierten Timeline, keine inhaltsändernden
  Callbacks (Scramble und Schreibmaschine sind vorgerechnete Spans).
- Bewegungsunschärfe in eine Richtung über einen eigenen SVG-`feGaussianBlur` pro Element.
- Standbild-Test pro Beat: `npx hyperframes snapshot --at <s,…>` bzw. Frames aus dem Draft-Render.
- **Whisper-Sync gemessen** (Modell `turbo`, CPU, Ref 7703 10–20 s): Wortanfänge gegen die
  Bildzeiten des Editors: „situation“ 12,04 vs. 12,08 s, „ability“ 14,02 vs. 14,03 s,
  „to“ 14,36 vs. 14,43 s, „change“ 14,52 vs. 14,57 s → Abweichung 0–2 Frames, Whisper eher
  früh. Regel: Wort-Pop auf Whisper-Start + 1 Frame. Tempo: ~1,7 × Echtzeit auf CPU. [M]
- Der Block-Platzhalter zensiert in 7703 ein Schimpfwort („shit“ bei 18,30 s) – er ist ein
  Zensur-Device, kein Teaser. [M]

---

## 15. Entscheidungen (2026-11-04)

| # | Frage | Entscheidung | wo umgesetzt |
|---|---|---|---|
| 1 | Format-Standard | zwei eigene Layouts aus einem Schnitt: C quer + A 9:16 | §2, §14 Nr. 16 |
| 2 | Füllwort in Format B | 44 px (Kompromiss) | §4.2, `tokens.css .fmt-b` |
| 3 | Schriften | freie Fonts geladen (Inter, Archivo, Instrument Serif) | §4.1, `assets/fonts/` |
| 4 | Musik | 12–15 dB unter der Stimme | §11.2 |
| 5 | Text hinter Person | `rembg` 2.0.86 in eigener venv `.venv-rembg` (getrennt vom System-OpenCV) | §8 |
| 6 | Textfarbe helle Karte | `#4976B1`; folgt deiner Regel „Accessibility-Floor gewinnt“ | §5.1, §14 Nr. 9 |
| 7 | Logos | nur NLS-Logo, freigestellt in Weiß und Navy | §5.3, `assets/logo/` |
| 8 | SFX-Ordner | `Desktop\yt\SFX Sound Effects` = `./sfx/` (Junction) | §11.2, `docs/sfx_catalog.md` |

Noch offen:
- **NLS-Logo in höherer Auflösung oder als SVG?** Es liegt nur in 640 × 640 vor; auf einer
  1080er-Karte reicht das bis ~600 px Breite, für eine Vollbild-Logo-Karte nicht.
- **Musik-Datei:** lieferst du pro Video eine Datei, oder liegt im SFX-Ordner etwas Passendes?
  (Dort sind 8 Musikstücke einsortiert, siehe Katalog, aber nicht geprüft.)

---

## 16. Gelernt aus Video 01 (v1 → v3, 2026-11-05)

Gemessen mit `tools/style_check.py` (jedes Render muss bestehen) und an Nathan-Frames in voller Auflösung.

1. **Ein Bild pro Phrase.** Sprecher nur bei Hook, Wendepunkten, CTA (~⅓ der Zeit). v1 zeigte 70 %
   denselben Sprecher-Frame → 0,33 Schnitte/s. v3: 0,66/s, Median 1,23 s.
2. **B-Roll am Schlüsselwort teilen**: Bild A bis zum Schlüsselwort, dann Schnitt (Sprecher oder Bild B).
3. **Dunkel auf dunkel ist kein Schnitt**: aufeinanderfolgende B-Rolls müssen sich in Helligkeit/Motiv
   klar unterscheiden. S/W-Metaphern hart und hell (nicht grau-dunkel).
4. **Grade:** Lichter runter, Sättigung ~0,6, Vignette. Nachtclips extra entsättigen (Rauschen zieht blau),
   farbige Praktikal-Lichter dürfen Farbe behalten.
5. **Querformat-Sprecher:** Ausschnitt pro Segment per Gesichtserkennung (`tools/face_crops.py`),
   Kopf mit Luft oben; **Typo neben dem Kopf** auf Augenhöhe, Seite = freie Seite des Segments.
   Lange Schlüsselwörter zweizeilig statt schrumpfen. Füllwörter nie unter 3 % Bildhöhe, lieber umbrechen.
6. **Querformat-B-Roll aus Querformat-Quellen** (Pexels `orientation=landscape`), nie Hochformat quer schneiden.
7. **Nathan-Spezialmomente bewährt:** Freeze-Foto (Blitz 2 Frames, weißer Rahmen, S/W-Hintergrund,
   Auslöser-SFX) und Riesenwort mit Verlauf neben der Person – nie über einem Gesicht.
8. **Verpixelung zeitlich eng** setzen und in jedem Format einzeln prüfen (in v1 lag sie kurz auf dem Gesicht).
9. **Drehhinweis für bessere Querformate:** quer drehen, 2–3 m Abstand, Person im linken Drittel,
   freie Fläche (Fenster/Wand) rechts, wenig Raumlicht + eine farbige Lichtquelle. Aus einem nahen
   Hochformat-Take lässt sich keine Halbtotale wie bei Nathan herstellen.
