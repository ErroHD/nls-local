# Referenzen: Motion-Graphics-Stil für NLS Studio

Stand 2026-11-06. Grundlage für den automatischen Renderer (`worker/motion/overlay.html`,
`worker/lib/motion.mjs`). Ziel des Inhabers: so aussehen wie diese Referenzen ("1:1 oder
besser"), jedes Video anders gebaut, Grafiken 0,7 bis 1,5 s im Bild, während Benya spricht,
**keine Hintergrundmusik**, SFX passend zu Übergängen und Animationen, Querformat und Hochformat.

Legende: **[M]** gemessen (ffprobe, Szenenwechsel `select='gt(scene,0.3)'`, Bewegungsenergie
pro Frame, Einzelbild-Streifen, Onset-Erkennung, Spektrogramm, Pixelmessung) ·
**[I]** abgeleitet, nicht direkt gemessen · **[E]** Empfehlung/Entscheidungsvorschlag ·
**[R]** Regel aus `charlie947/motion-graphics-skills` · **[W]** aus open-design.ai/skills/motion-graphics.

Messwerkzeuge, Downloads und Rohdaten lagen im Scratch-Ordner der Sitzung (nicht im Repo).
"H" = Bildhöhe, "B" = Bildbreite, "S" = kurze Bildseite (1080 in beiden Formaten).

---

## 0. Kurzfassung (eine Seite)

**Material:** 9 lokale Referenzen + **alle 25** revid-Referenzen ausgewertet (34 Videos, ~22 min),
dazu SFX-Pack (23 Dateien), Safe-Zone-PNGs, 15 Kompositionsraster, 30 Rahmen-Overlays, Font-PDF
(20 Schriften), die drei Beispiel-Prompts des Inhabers, `motion-graphics-skills` (15 Skills),
open-design-Seite und der HyperFrames-Katalog (448 Einträge).

**Was die Referenzen gemeinsam haben [M]:**
1. Eine Grafik ist **0,53–1,35 s** im Bild; Eingang **130–330 ms**, Ausgang meist harter Schnitt
   oder 70–150 ms. Die Regel 0,7–1,5 s des Inhabers passt an den oberen Rand.
2. Fast immer **1–5 Wörter** gleichzeitig. Hero-Wort 25–30 % H hoch und 76–83 % B breit;
   Statement 10–13 % H; Satz/Label 5–6,5 % H. Satzpunkt in Akzentfarbe ("muda.", "Claude.",
   "once.", "Grow.") ist das häufigste Einzelmerkmal (in 12 von 34 Videos gezählt).
3. Ein Gedanke = ein Objekt, das sich verwandelt (Punkt → Pill → Karte, Linie → Schrift,
   Zähler → Diagramm). Überblendungen zwischen zwei Bildern kommen praktisch nicht vor.
4. Ton: fast alle Videos haben Musik oder ein Bett (rexan hat keinen Ton); **T1 hat nur SFX** (78 % Stille) und funktioniert. Wo SFX
   sitzen, treffen sie den Bildmoment auf ±1 Frame (Klick 20–27 ms vor dem Schnitt).
   In 6 Videos steht **100–400 ms Stille direkt vor dem Logo/der Pointe**.
5. Wiederkehrende Dramaturgie (12 der 25 revid-Videos, alle Produkt-Promos): **Problem in 1–4 Wörtern → Name/Marke →
   2–4 Nutzen, je ~2,5 s, Text links + Beleg rechts → Zahl/Beweis → Endkarte mit CTA**.

**Was zu tun ist:** 16 Szenentypen + 3 Vorlagen (Abschnitt 6), jede mit Timing, Platz in 9:16/16:9,
SFX-Datei und Versatz, passendem HyperFrames-Block. Die heutige Engine deckt 5 Typen teilweise
ab; es fehlen vor allem **SFX-Spur, Wort-Zeitstempel, Vollkarten/Übergänge** und
**Szenenwahl nach Satzinhalt** (Abschnitt 11). Abwechslung über Seed + Gedächtnis pro Kunde
(Abschnitt 8). Schriften: Inter (Display/Black), Anton oder Archivo, Instrument Serif (alle OFL).

---

---

## 0b. NLS-Hausregeln (Vorrang vor allem anderen)

Quelle: Eriks Storytelling-Editor (`tiktok-videos/erik-editor`; Kollege Erik, Feedback aus den eigenen
Videos, die viral gingen). Kopien: `erik-STIL.md`, `erik-EFFEKTE.md`, `erik-overlay.py` (808 Zeilen,
eine Klasse pro Effekt), `erik-demo-project.json`. **Wo diese Regeln den allgemeinen Referenzen
widersprechen, gelten sie.**

1. **Wenige, starke, emotionale Einblendungen** mit Dopamin-Kick, nicht viele. Schnitt alle 2–3 s
   mit Clips, die zum Satz passen. Starker Hook in 1–3 s, meist eine große Zahl; Hook-Art variieren.
2. Jedes Video **ähnlich, aber nie gleich**: kleine Änderungen (Clips, Untertitel-Stil, Effekte),
   nie alles auf einmal umwerfen.
3. **Safe Zone 1080×1920:** nichts bei y < 220, y > 1545, rechts x > 900 für y 970–1545.
4. **Ein Fokuspunkt:** Einblendung bei **y 0,45–0,50** direkt über den Untertiteln (die bei 0,68),
   oder Untertitel währenddessen ausblenden (`hide_caps`). Nie oben + Mitte + unten gleichzeitig.
5. **Nur Stichpunkte**, 1–3 Wörter pro Element, ergänzen statt wiederholen. Kein Fließtext.
6. **Untertitel klein:** 34–50 px, max. 520 px breit, 1–4 Wörter, ein farbiges Keyword;
   **Stil pro Video wechseln** (19 Stile in `erik-EFFEKTE.md`, nie zweimal hintereinander).
7. **Sound:** keine Musik; SFX **nur an großen Momenten, nicht auf jeden Schnitt** (wirkt billig).
   Kamera-Auslöser beim Wechsel ins „alte Leben“. Original-Kaching aus Digistore-Clips.
   Mastering **−14 LUFS, True Peak ≤ −1 dBTP**.
8. **Clips:** nur ein Format pro Video, nie mischen; Helligkeit fließend (dunkel → hell, Erfolg hell,
   Ende Sonnenuntergang), nie hart springen, nie künstlich abdunkeln. **Alte Clips** nur wenn die
   Audio übers frühere Leben spricht, dann 2–3 kurze am Stück mit Auslöser-Sound, danach sofort
   zurück. **Nichts mit Feiern** (Club, Drinks, Zigarre).
9. **Nicht verwenden:** VHS/Camcorder, Schwarz-Weiß-Filmlook, **Filmstreifen** (also auch kein
   „Film damaged“-Rahmen), Emoji-Sticker, viele neue Effekte auf einmal, Zahlen, die einer im Clip
   sichtbaren Zahl widersprechen. Lockscreen, Raster, €-Regen, Abfahrtstafel kamen schlecht an.
10. **Bewährte Effekte** (zuerst nutzen): BalanceCard (Kontostand zählt hoch, wird grün, „×10“),
    SlotNumber (Ziffern rasten ein, Hook), BigTitle (große Zahl, Rot „0,00 €“ bei „nichts
    verdient“), Checklist (✗/✓), Chips + Durchstreichen, Stamp („SCAM“), CommentCard,
    WordPop, BarCompare (vorher/nachher), SplitLabels FRÜHER/HEUTE, DayCard, DigitalAlarm.
    Farben: Grün `[34,197,94]`, Rot `[239,68,68]`.

## 0c. Kino-Referenzen vom 7.11.2026 (4 Videos, eine Schnitt-Familie)

Material: `SnapTik.Net_7703759827226430728` (16:9, 60 fps, 75 s, „Six Habits“), `…7685482107677723922`
(16:9, 60 fps, 77 s), `…7704194801708600594` (16:9, 30 fps, 53 s), `…7650887429414571285` (9:16 mit
16:9-Bild in der Mitte, 69 s). Gemessen mit ffmpeg-Szenenerkennung (Schwelle 0,3) und Kontaktbögen
1 Bild/s.

**Entscheidung des Nutzers (7.11.):** so dicht wie diese Referenzen, „alles muss in jedem Video
drin sein“. Das ersetzt die Mengenangabe aus 0b Regel 1; alle anderen Hausregeln (keine Musik, keine
Filmstreifen, kein Lockscreen/Raster/€-Regen, Safe Zone, −14 LUFS) gelten weiter.

| Messung | 7703… | 7685… | 7704… | 7650… |
| --- | --- | --- | --- | --- |
| Bildwechsel | 79 | 75 | 36 | 16 (Bild klein in der Mitte) |
| Ø Abstand | 0,95 s | 1,0 s | 1,5 s | 4,3 s |

Was alle vier tun:

1. **Kinetische Wort-Untertitel statt Untertitel-Box.** Wort für Wort, wenn es gesagt wird;
   Füllwörter klein (≈3 % Bildhöhe), **ein Schlüsselwort riesig** (≈8–10 %), enge Laufweite, fette
   Grotesk, weiß, kleingeschrieben. Der Cluster steht **im freien Raum neben dem Sprecher**, nicht
   unten mittig. Noch nicht gesagte Wörter warten gedimmt. Manchmal **hinter** der Person (Maske).
2. **Blau-weiße Vollbild-Karten** (Royalblau ↔ Weiß, weicher radialer Verlauf), harter Schnitt rein
   und raus, die gesagten Wörter landen einzeln. Blaue Schrift auf Weiß, weiße auf Blau. Varianten:
   ein **riesiges Wort/Zahl** füllt das Bild („THEN“ / „YOU“, „100%“, „BILLION“), **rote
   Durchstreichung** bei Aufzählungen („paid courses“, „upsells“), Schwarz-Weiß-Ausschnitt (Dollar,
   Zeigefinger) als Kachel rechts.
3. **Kapitelkarten** „#1 … #6“: Notizzettel auf dunklem Schreibtisch, handschriftlicher Titel.
4. **B-Roll im Sekundentakt**, Metaphern (Stoppuhr, Auge-Makro, Erde, Geldscheine, Gesichter-Raster),
   dunkles, gesättigtes Grading; Vergangenheit entsättigt.
5. Bildschirmaufnahmen schwebend auf Weiß mit weichem Schatten; Sprecher im Retro-TV; Serifen-
   Kursivwort im dünnen Rahmen („Absolute“). Hochformat: 16:9-Bild als Band in der Mitte.

Umgesetzt (`worker/motion/scenes/cinema.js`, Planer `worker/lib/cinema.mjs`):
`colorCard` (light / blue / huge, Durchstreichen, Icon-Kachel), `wordCluster` (Füllwörter klein,
Schlüsselwort groß, Karaoke-Dimmung; Hochformat an der Untertitel-Stelle y 0,66 und Eriks Untertitel
dann aus), `chapterCard` („Fehler Nummer zwei“ → Zettel „#2“). Zwischen Eriks Einblendungen alle
~2,5–4 s eine Grafik, jede 0,7–1,5 s, Vollbild-Karten zusammen höchstens 22 % der Laufzeit (Benya
bleibt das Hauptbild). Eriks eigene Einblendungen jetzt alle ~5–7 s statt 10–12 s.
Noch nicht umgesetzt: Text hinter der Person (braucht Personen-Maske), Retro-TV-Rahmen,
B-Roll im Sekundentakt (Eriks Regel 2–3 s bleibt für die Clips).


---

## 1. Material

### Lokal
| ID | Datei | Format | Länge | Inhalt |
|---|---|---|---|---|
| P1–P4 | `preview-1..4.mp4` | 1920×1080, 60 fps | 15,8–21,6 s | eine Vorlage, viermal mit anderen Wörtern (Agenten-Launch-Promo) |
| L1–L3 | `preview-1..3 (1).mp4` | 1920×1080, 30 fps | 33,8–39,2 s | "Launch video"-Vorlage: 3D-gekippte UI-Aufnahmen + Endkarte |
| T1 | `SnapTik…7614891874532199694` | 3840×2160, 29,97 fps | 16,2 s | Pinterest-Erklärer, eine Leinwand, **nur SFX** |
| T2 | `SnapTik…7682138111425400078` | 3840×2160, 30 fps | 15,5 s | "Level up your sound design", **Voiceover** |

### Online (alle 25 von cdn.revid.ai, Kurz-ID in Klammern)
1920×1080 sofern nicht anders angegeben.

| # | Name | Format | Länge | Schnitt-Ereignisse | Einstellung Median |
|---|---|---|---|---|---|
| 1 | stephanlivera (steph) | 60 fps | 15,1 s | 9 | 1,17 s |
| 2 | donaldjewkes (donald) | 30 fps | 141,6 s | 84 | 1,53 s |
| 3 | shneural (shn) | 60 fps | 31,9 s | 8 | 3,25 s |
| 4 | rexan-wong (rexan) | 1920×1440, 60 fps, **ohne Ton** | 11,0 s | 2 | 3,0 s |
| 5 | ajith-io (ajith) | 60 fps | 15,1 s | 5 | 1,89 s |
| 6 | deedydas (deedy) | 30 fps | 26,1 s | 2 | 4,0 s (eine Fläche) |
| 7 | brivael (briv) | 30 fps | 175 s | 6 | 22,1 s |
| 8 | twoclipping (twoclip) | 1440×1440, 60 fps | 29,1 s | 0 | durchgehend |
| 9 | higgsfield-ai (higgs) | 24 fps | 72,6 s | 16 | 2,92 s |
| 10 | kaolti | 1920×1136, 50 fps | 28,1 s | 0 | durchgehend |
| 11 | himanshutwtxs (himan) | 30 fps | 15,1 s | 5 | 1,41 s |
| 12 | heykazitarek (kazi) | 1280×680, 30 fps | 165,1 s | 12 | 6,2 s |
| 13 | danielsmidstrup (daniel) | 1280×720, 30 fps | 30,1 s | 4 | 4,0 s |
| 14 | darel023 (darel) | 60 fps | 15,1 s | 0 | durchgehend |
| 15 | likithareddy (likitha) | 60 fps | 18,0 s | 0 | durchgehend |
| 16 | shownotover (shownot) | 60 fps | 30,1 s | 0 | durchgehend |
| 17 | robj3d3-2103875898349088830 (robj1) | 60 fps | 15,1 s | 3 | 1,91 s |
| 18 | lexnlin (lexn) | 60 fps | 33,0 s | 1 | 16,5 s |
| 19 | moritzkremb-2103115037334262241 (moritz1) | 30 fps | 175 s | 2 | 33,2 s |
| 20 | jackfriks (jack) | 30 fps | 15,0 s | 3 | 2,23 s |
| 21 | op7418 (op) | 30 fps | 50,1 s | 1 | 25 s |
| 22 | moritzkremb-2103066071838466494 (moritz2) | 30 fps | 46,1 s | 2 | 10,1 s |
| 23 | robj3d3-2104649947610239253 (robj2) | 60 fps | 15,1 s | 4 | 1,93 s |
| 24 | jacksonfall (jackson) | 1920×1068, 30 fps | 35,5 s | 23 | 1,08 s |
| 25 | t-zahil (tzahil) | 60 fps | 15,1 s | 3 | 2,75 s |

Wichtig [M]: "0 Schnitte" heißt nicht langsam. 11 der 25 Videos haben höchstens 2 Schnitte und wechseln die Szene **im Bild**
(Morph, Kamerafahrt, Einblendung) statt per Schnitt; ihr Takt steckt in den Bewegungsphasen
(T2: neues Ereignis alle ~1,2 s; T1: Bewegungsphasen Median 0,83 s).
**Keine einzige Referenz ist 9:16** (eine ist 1:1). Hochformat-Regeln kommen aus den
Safe-Zone-PNGs und aus Umrechnung [I].

---

## 2. Pro Referenz: Detailmessungen (lokal + 8 Kernreferenzen)

### P1–P4 (eine Vorlage, vier Textvarianten)
- **Struktur [M]:** identisches Schnittraster (P2 und P3 schneiden bei 0,6 / 1,2 / 4,25 / 5,6 /
  6,3 / … / 16,5 / 18,15 s). 17–20 Schnittereignisse, Einstellung Mittel 0,87–1,08 s, Median
  0,62–0,88 s, Min 0,06 s. Übergänge sind 0,1–1,0 s lange Pixel-/Glitch-Salven.
- **Zeitleiste P4 [M]:** 0,0–0,6 Schreibmaschine "In 2026" auf `#e3e3e3`, **67 ms pro Zeichen**,
  letzte Ziffer rollt (4→5→6, 67 ms pro Stufe) · 0,67 harter Schnitt auf Schwarz, Stand 600 ms ·
  1,25–1,45 Pixelraster-Übergang · 1,5–3,9 Prompt-Leiste tippt · 4,0–7,0 kleiner Satz
  (Zeilenhöhe 6,5 % H) + 3D-Wand aus App-Screens · **7,1–7,8 "BUT"** Punktraster-Versalien,
  Skalierung ~160 → 100 % in 330 ms, Stand 330 ms, ~61 % H hoch · 7,83 Pixel-Glitch 130 ms ·
  8,85–9,45 Punktraster-Wort "lost" · 11,6–12,6 "Single" (Stand 0,95 s) · 13,8–15,2 Partikelring ·
  16,0–17,8 Satz links + Produkt-Screens rechts · 18–21,6 Logo-Sting dunkel → hell.
- **Ton [M]:** Musik (Kick, Takt 0,94 s ≈ 64/128 BPM), keine Stimme; tonaler Riser
  8,6 → 14,3 s, Drop exakt auf dem Schnitt bei 14,37 s. 32 von 40 Schnitten mit Onset ±250 ms.

### L1–L3 (Launch-Vorlage)
- **Struktur [M]:** 2–7 Schnitte, Einstellung Median 3,6–10,6 s; Kamerafahrt auf gekippten
  UI-Flächen (Bewegung Median 1,6–3,4 s, Ruhe 0,7–1,4 s).
- **Grafiken [M]:** Eingabefeld tippt; Charakter-Bubbles springen in Reihe herein; L2 23,8–26,9 s
  Karte "Keep your agent free of AI slop": **Wörter nacheinander Grau → Schwarz, ~150 ms/Wort**,
  dann "slop" in Koralle durchgestrichen. Endkarte: Name fett Blur-in 300 ms, Claim wortweise,
  Stand ~2 s, Zusammenfall zum Icon; Zeilenhöhe 5,2 % H, Breite 71 % B.
- **Ton [M]:** Musikbett + Tipp-Klicks. Alle Schnitte mit Onset ±250 ms (meist −140…+60 ms).

### T1 (Pinterest, nur SFX), Vorbild für den Ton
- **Struktur [M]:** kein Schnitt; Bewegungsphasen Median 0,83 s, Ruhe 0,37 s.
- **Grafiken [M] (Bild 01, 02):** **Wort-Ticker**: Wörter alle 170–250 ms rechts herein, rot
  glühend und unscharf (`#e80009`), in ~170 ms scharf und schwarz, ältere wandern links hinaus;
  Zeilenhöhe 5,7 % H. **Pill-Morph** 12,0–13,9 s: Leiste → Linie (100 ms) → rote Pill "Pined"
  (200–300 ms), Stand 1,1 s, Blur-Wechsel zu "Pinterest" (300 ms); Pill 14,6 % H, 29 % B.
- **Ton [M]:** 78 % unter −45 dBFS, **keine Musik, keine Stimme**: Klick pro Wort
  (0 bis +130 ms nach Erscheinen, also wenn es scharf wird), tiefer Swoosh unter dem
  Logo-Aufbau, UI-Chimes, Schlag bei 10,2 s, Pops alle 630 ms bei "Find / Find it / Pin it /
  Get Inspired".

### T2 (Sound-Design-Promo, mit Stimme)
- **Grafiken [M] (Bild 03):** Wörter mit Cyan-Glow und Blur, scharf nach **130 ms**; "sound
  design" steht 1,07 s, Zeilenhöhe 10,6 % H, `#0b90f8` auf `#fcfcfc`. **Listen-Zykler**: Ordner
  ploppt (~100 ms), Beschriftung tippt **80 ms/Zeichen**, nächstes Element nach 0,7–0,8 s.
- **Ton [M]:** Voiceover + SFX; Onsets 0–60 ms nach Bewegungsbeginn.

### steph, shn, ajith, darel, himan (Motion-Designer-Reels, eine Familie)
- **steph [M] (Bild 10):** Kreis-Wipe 130–200 ms → "CLAUDE" breite Black-Versalien steigen
  gestaffelt aus der Maske (18,5 % H, 83 % B), Breiten-Morph im Stand, kursive Serif-Unterzeile
  130 ms, Ausgang Zerfall in Punkte 70–130 ms. Onsets an 6 Schnitten −13…0 ms.
- **shn [M] (Bild 09):** Punkt wächst in 130 ms bildfüllend → "EVERY" Masken-Anstieg ~200 ms,
  Stand 270 ms, 30 % H, `#17090c` auf `#e84a20` → "FRAME" mit Design-Tool-Rahmen, Stand 400 ms;
  später Split-Layout Text links / 3D-Objekt rechts, Limette `#c9fe24`, Wortkarten je ~0,6 s.
- **ajith [M]:** dieselbe Familie: Punkte kreisen → "EVERY [FRAME] ON" mit Klammer-Rahmen →
  Formen-Morph mit Bounding-Box → Punktfelder → Band-Strich auf Gelb → rotierender Textring →
  Wortmarke "Claude." in Serif mit **rotem Punkt**.
- **darel [M]:** Bezier-Kurve mit Anfassern zeichnet sich → Einzelwörter "motion / timing /
  *feeling*" (letztes kursiv Serif) → **Punkt → Schalter → Pill "Release complete ✓"** (genau
  S6) → Histogramm mit rotem Akzentbalken → 3D-Balkenfeld → Galaxie → "Claude." mit rotem Punkt.
- **himan [M]:** Erklär-Reel mit **handschriftlichen Anmerkungen** ("stagger 45ms", "overlap",
  "ease in-out ✓", "linear = robotic" rot durchgestrichen), Squash/Stretch-Ball, Easing-Graph,
  Fortschrittsring 0 → 100 %, Endtitel kondensierte Versalien "MOTION DESIGNER / CLAUDE." mit
  Notiz "open to new projects". Einstellung Median 1,41 s.

### deedy (Daten-Erklärer) (Bilder 04, 05, 06)
- "WAITING" harter Schnitt auf dem Beat, Stand 500 ms, 25,7 % H, 77 % B, `#08223d` auf `#fdfdfd`
  · Durchstreichen (violetter Balken `#6159fd`, ein Frame) · "WASTE." weiß auf Violett, Stand
  530 ms · Zähler 0 → 12.480 in 3,1 s, Kurve **easeInOutCubic** (bei 23/42/55/68/81 % der Zeit
  5,5/31/64/87/97 % des Werts) · zweizeiliger Satz im 250-ms-Wortraster, Zeile 2 violett mit
  einem Betonungswort in Navy · Vorher/Nachher-Zahl · Logo. Musik 120 BPM, Schnitte auf Beats;
  Stille 280 ms vor dem Schluss-Reveal.

### jack (Produkt-Promo) (Bilder 07, 08)
- Linie wächst aus der Mitte (330 ms), Buchstaben steigen darunter hervor, **~40 ms pro
  Buchstabe**, eingeschwungen nach ~470 ms, "once." in `#64ca88` auf `#0b1526`, Ausgang als Welle
  150 ms. **Wort-Flash-Montage**: 10 Plattformnamen je 133–200 ms, Hintergrund Schwarz/Grün/Weiß,
  Landung auf "all at once.". **Ein Klick pro Wort, 20–27 ms vor dem Schnitt (10/10)**, Pointe
  mit dem lautesten Schlag (−3 dB gegenüber −8…−18 dB).

### higgs (Person im Bild + Overlays) (Bild 11)
- Overlays liegen **im freien Bildteil neben der Person**, nie über dem Gesicht: Chat-Bubble bei
  x ≈ 2–14 % B, y ≈ 33–40 % H, ~3 s; Maskottchen verwandelt sich synchron zu gesprochenen Wörtern
  ("Objects?" → Quader, "Shapes?" → Dreieck, Morph ~160 ms); gesprochene Wörter erscheinen
  wortweise (~170 ms/Wort) klein neben dem Kopf. Dichter Mix mit Musik.

### briv (Essay)
- Papier-Look, Serif-Titel, "Truth" blendet in 250 ms ein, **Strich links → rechts in
  400–500 ms** in Dunkelrot; Stempel-Etiketten, Venn, Stammbaum; Untertitelzeile unten mit
  Schlüsselwörtern in Rot. Tempo-Gegenpol, Einstellung Median 22 s.

### Querschnitt Timing [M]
| Größe | Wert |
|---|---|
| Eingang | **130–330 ms** (Blur-in 130, Masken-Anstieg 200, Pill-Morph 200–300, Slam 330, Buchstabenwelle 470) |
| Stand | Einzelwort 270–530 ms; Wort in Montage 133–200 ms; Begriff/Satz 1,0–1,1 s |
| Ausgang | meist **harter Schnitt** oder Übergang in die nächste Grafik; sonst 70–150 ms; Blur-out 300 ms |
| Sichtzeit gesamt | 0,53–1,35 s (EVERY 0,54 · WASTE 0,53 · BUT 0,70 · WAITING 1,0 · Single 1,0 · create once 1,14 · sound design 1,2 · Pined 1,35) |
| Tippen | 67–80 ms pro Zeichen |
| Wort für Wort | 150–330 ms pro Wort (mit Musik auf Achteln) |
| Buchstaben-Versatz | 40 ms (jack), 45 ms (himan, als Notiz im Bild) |
| Kreis-Wipe | 130–200 ms bis bildfüllend |
| SFX zu Bild | Klick 20–27 ms **vor** dem Schnitt; steph −13…0 ms; T1 0…+130 ms nach Wortbeginn; T2 0…+60 ms nach Bewegungsbeginn |
| Stille vor Reveal | deedy 2×280 ms (23,06 s), robj1/robj2 100 ms (13,06 s), steph 140 ms (11,16 s), lexn 260 ms (5,78 s), shn 1,16 s (15,7 s) |
| Nutzen-Szenen in Promos | ~2,5–3 s je Nutzen (likitha, shownot, lexn, moritz2, daniel) |

---

## 3. Alle 25 revid-Referenzen als Rezept

Auftrag des Inhabers je Video: Kernidee und Tempo behalten, Bild, Text und Aufbau neu.
Spalte "Rezept für Benya" übersetzt in die Geld/Online-Business-Nische (Deutsch). Tempo aus
Schnitt- und Bewegungsmessung [M]; Kernidee aus den Kontaktbögen [M/I].

| # | Ref | Kernidee | Tempo / Aufbau [M] | Rezept für Benya [E] |
|---|---|---|---|---|
| 1 | steph | Selbstvorstellung als Reel: Logo-Burst → Name → 5 Können-Beweise → Name | 15 s, Takt ~1,2 s, 9 Abschnitte, Kreis-Wipes | "Wer ist Benya in 15 s": Punkt → "BENYA." → 5 Ein-Wort-Beweise (Kunden, Umsatz, Jahre, Länder, Methode) → Name + Rolle |
| 2 | donald | Musikvideo, Text als Lyrics, Zähler/Stempel als Pointen | 142 s, Einstellung 1,53 s | nur Bausteine: Zähler-Kasten, Prozent-Stempel; kein eigenes Rezept (Musik) |
| 3 | shn | Behauptung in Wortkarten "EVERY / FRAME / is …", dann Split Text/Objekt | 32 s, Wortkarten 0,27–0,6 s, Abschnitte ~3 s | "JEDER / EURO / zählt": 3 Wortkarten mit Kreis-Wipe, dann Split "Ich zeige dir wie." + Objekt (Münze/Grafik) |
| 4 | rexan | Galerie-Website scrollt | 11 s ohne Ton | nicht verwendet |
| 5 | ajith | wie steph, mit Punkt-Choreografie und Wortmarke mit rotem Punkt | 15 s, Takt ~1,0–1,9 s | Intro/Outro-Sting: Punkte sammeln sich → Wortmarke mit Akzentpunkt (siehe Vorlage T-A) |
| 6 | deedy | Problem benennen ("WAITING") → umdeuten ("WASTE.") → messen → Lösung → Vorher/Nachher | 26 s, 2 Schnitte, Beats alle 0,5 s | "ARBEITEN" → durchgestrichen → "VERSCHWENDET." → Stunden-Zähler → "Wir haben die Verschwendung entfernt." → 40 h vs. 4 h |
| 7 | briv | Essay, ein Begriff wird aufgebaut, widerlegt, eingeordnet | 175 s, sehr langsam | Storytelling-Variante: Mythos-Wort → Strich → Gegenbegriff, auf Papier-Look; nur für Storytelling |
| 8 | twoclip | Ein Produktfluss als ununterbrochene Verwandlung: Pill → Kreis → Raster → Bild → Player → Telefon → Shop → Druck in Händen | 29 s, 0 Schnitte, Zustand ~0,6 s, Szene 2–3 s | "Vom Video zum Kunden": Pill "Posten" → Kreis → Raster aus Videos → Klick → Nachricht → Zahlung → Kontoauszug, alles ein Objekt |
| 9 | higgs | Realfilm mit Person, Overlays reagieren auf ihre Worte | 73 s, Einstellung 2,9 s | **Just-Cut-Vorbild**: Benya spricht, neben ihm erscheinen Nachricht, Zahl, Form, synchron zum Wort |
| 10 | kaolti | 3D-Objekt baut sich mit Parameter-Panel zusammen | 28 s, eine Kamerafahrt | nur Idee "Baukasten": Angebot setzt sich aus Teilen zusammen; niedrige Priorität |
| 11 | himan | Lehrvideo mit handschriftlichen Notizen auf der Animation | 15 s, Einstellung 1,4 s | "3 Fehler beim Verkaufen": jede Aussage mit handschriftlicher Notiz (Pfeil, "falsch", Haken) |
| 12 | kazi | Bildschirm-Tutorial mit Titelkarten | 165 s, Einstellung 6,2 s | Tutorial-Format: Kapitelkarte (S13) alle 20–40 s über Bildschirmaufnahme |
| 13 | daniel | Frage-Hook "what do I post today?" → Marke → Zähler 4/9/10 → Nutzen → Gegensatz "connections, not impressions" → Endkarte mit 3 Zahlen + CTA | 30 s, Abschnitte ~2,5–4 s | "Was poste ich heute?" → NLS → "10 fertige Posts" Zähler → "Kunden, nicht Likes." → Endkarte 3 Zahlen + "Kostenloses Gespräch" |
| 14 | darel | Begriffe als Einzelwörter + abstrakte Datenbilder, Wortmarke | 15 s, 0 Schnitte | Hook-Sequenz "Zeit. Geld. Freiheit." (letztes kursiv Serif) → Pill "Zahlung erhalten ✓" |
| 15 | likitha | Maskottchen stellt sich vor, 4 Funktionen je ~2,5 s Text links / Telefon rechts, Konfetti bei "All caught up!" | 18 s, 0 Schnitte | 4 Nutzen des Coachings je 2,5 s mit Handy-UI (Kalender, Zahlungen, DMs), Abschluss "Alles erledigt." |
| 16 | shownot | Nutzen-Satz mit Akzentpunkt + UI-Beleg; Wachstumskurve 2 → 486 Follower; **Garantie** | 30 s, ~2,5–3 s je Satz | "Finde deine Nische." … Kurve "0 → 3.000 €" (nur echte Kundendaten) → "In 90 Tagen oder Geld zurück." (nur wenn Benya das anbietet) |
| 17 | robj1 | Problem-Schleife in 4 Wörtern "Post. Hope. Refresh. Repeat." → Marke → Nutzen mit kursivem Schlusswort → 3D-Balken → **Zahlenstapel** → CTA | 15 s, Wörter 0,5 s, Abschnitte ~2 s | "Posten. Hoffen. Aktualisieren. Wiederholen." → NLS → "Kunden, die *wirklich* kaufen." → Zahlenstapel (Kunden, Umsatz, Jahre) → CTA |
| 18 | lexn | Roter Punkt → Zeitleiste; "Your week doesn't fit." groß → Marke → Eingabe → 3 Nutzen → "Everything fits." | 33 s, Nutzen ~2 s | "Deine Woche hat zu wenig Stunden." → Eingabe "Mehr Kunden mit weniger Zeit" → 3 Nutzen → "Alles passt." |
| 19 | moritz1 | Facecam unten links + Bildschirm, Durchgang durch Beispiele | 175 s, Einstellung 33 s | Layout für lange Erklärvideos: Benya als Facecam-Kreis (12 % B) über Bildschirm; S7/S5 nur über dem Bildschirm |
| 20 | jack | "create once." → Verbreitung visualisiert → Zähler 00/10 → Wort-Flash 10 Plattformen → "all at once." | 15 s, Montage 133–200 ms/Wort | "Einmal aufnehmen." → Flash "TikTok. Reels. Shorts. LinkedIn." → "Überall gleichzeitig." |
| 21 | op | "Heute Claude, morgen Gemini…?" (Zykler) → Partikel-Logo → Kapitelverben Ask / Switch / Extend → Zähler 13+ → 17+ | 50 s, Kapitel ~4–6 s | "Heute TikTok, morgen YouTube…?" → NLS → Kapitel "Lernen. Umsetzen. Verdienen." |
| 22 | moritz2 | "Docs here. Chats there. Tasks everywhere." Zeilenaufbau → Marke → Wortwechsel "Think/Ship" → Nutzen → dunkler Zykler "Build agents that …" → Vertrauenswand + Zahlen → CTA | 46 s, Nutzen ~3–4 s | "Wissen hier. Videos da. Chaos überall." → NLS → "Lerne. *Verkaufe.* Wachse." → Kundenstimmen-Wand + Zahlen |
| 23 | robj2 | wie robj1, mit "Make it move." und Begriffsraster | 15 s | Variante zu 17: "Mach es *messbar*." + Raster "Hook / Angebot / Abschluss / Skalierung" |
| 24 | jackson | Agentur-Montage vieler Marken, jede mit eigener Typo | 35,5 s, Einstellung 1,08 s | nur Idee "Kundenmontage": Kundenlogos/-namen je 0,7 s (nur mit Freigabe) |
| 25 | tzahil | Drei-Wort-Versprechen "Launch. Get seen. Grow." als drei Kapitel; Wachstumslinie mit leuchtendem Punkt + Zähler | 15 s, Kapitel ~3,5 s | "Starten. Gesehen werden. Verdienen." → Kurve mit Leuchtpunkt (Vorlage T-C) → Logo + Dreiwortsatz |

**Daraus vier wiederverwendbare Dramaturgien [E]:**
- **D1 Problem-Schleife** (robj1, robj2, deedy, lexn): 3–4 Einwortkarten à 0,5 s → Umdeutung →
  Lösung → Beweis-Zahl → CTA.
- **D2 Drei Kapitel** (tzahil, op, darel): drei Verben/Begriffe als Kapitelkarten, je 3–5 s Inhalt.
- **D3 Ein Objekt, eine Reise** (twoclip, jack): eine Form verwandelt sich durch den ganzen Ablauf.
- **D4 Sprecher + Reaktion** (higgs, moritz1): Benya spricht, Grafiken reagieren auf Wörter
  (Standard für "Just Cut").

---

## 4. Sichere Zonen

### 9:16 (1080×1920), gemessen aus den PNGs [M]
| Plattform | frei nutzbar | Einschränkung |
|---|---|---|
| TikTok | x 48–1031, y 123–1531 | ab y 803 rechts nur bis x 898 |
| Instagram Reels | x 92–987, y 279–1561 | ab y 1149 rechts nur bis x 868 |
| **Schnittmenge (verbindlich)** | **x 92–987, y 279–1531** | ab y 803 x ≤ 898; ab y 1149 **x ≤ 868** |
| [R] konservativ für Text | y 360–1420, rechts 120 px frei (x ≤ 960) | |

Prozent: links 8,5 %, oben 14,5 %, unten 79,7 %; rechts 91,4 % (oben), 83,1 % (ab 42 % H),
80,4 % (ab 60 % H).

**Platzierungsbänder 9:16 [E]:**
- **Band OBEN** y 280–620 (14,5–32 %), x 92–987: Hook, Wort-Slam, Zähler, Chips.
- **Band MITTE-UNTEN** y 1050–1400 (55–73 %), x 92–868, **Mittelachse x 480** (nicht 540):
  Stat-Karte, Liste, Nachricht. Studio-Untertitel müssen dann außerhalb liegen (ASS-Position prüfen).
- Vollkarten (Kreis-Wipe, Wort-Flash) füllen den Rahmen, ihr Text bleibt in der Schnittmenge.
- Gesicht: Benya steht im Hochformat typischerweise bei y 20–50 % [I] → Band OBEN nur bei
  Vollkarte/Zwischenschnitt, sonst Band MITTE-UNTEN.

### 16:9 (1920×1080) [E nach Rundfunk-Norm, Referenzen halten es ein]
- Titel-sicher 10 %: x 192–1728, y 108–972. Hero-Wörter der Refs: 76–83 % B, cx 50 %, cy 48–57 % [M].
- Über Realbild (higgs): Grafik ins **gegenüberliegende Drittel** zur Person (Person rechts →
  x 8–38 %; links → x 62–92 %), y 30–70 %.
- Kein Mittenbeschnitt 16:9 → 9:16 (nur x 656–1264 = 31,6 % B überlebt): jede Ausrichtung
  eigenständig layouten.

---

## 5. Komposition und Rahmen (lokale Packs)

### Kompositionsraster (15 PNGs, ~1592×895, transparent mit weißen Linien) [M]
| Raster | Geometrie | einsetzen für |
|---|---|---|
| Rule Of Thirds | Linien bei 33/67 % | 16:9 über Benya: Person auf einem Drittel, Grafik (S5, S7, S14) auf dem anderen; 9:16: Band-Grenzen |
| Golden Ratio 1–4 | Spirale, Auge bei ca. (70 %, 30 %) bzw. gespiegelt [M≈] | Ankerpunkt für ein einzelnes Hero-Objekt, wenn nicht zentriert (S5-Zahl, Logo-Punkt in T-A) |
| Symmetry | Mittelachse 50 %, Horizont unten | zentrierte Vollkarten: S3 Wort-Slam, S16 Endkarte, Wortmarke |
| Circular | Kreis in der Mitte | Kreis-Wipe-Ursprung (S10), Fortschrittsring (S15), Ringe in T-A |
| Leading Lines 1–2 | Keil steigend/fallend | Diagrammrichtung (T-C steigt links unten → rechts oben), Whip-Richtung (S11) |
| Triangular 1–2 | Dreieck, Spitze oben (x ~42 % bzw. ~58 %) | drei Elemente: Zahlenstapel, 3 Kapitel (D2), Liste mit 3 Punkten |
| Foreground 1–4 | diagonale Vordergrundflächen | Diagonal-Wipes und Vordergrund-Masken bei B-Roll-Übergängen |

### Rahmen-Overlays (alle 9:16, 900×1600 bzw. 2160×3840, Alpha-Fenster) [M]
Fensterboxen umgerechnet auf 1080×1920 (x0, y0, x1, y1):

| Overlay | Fenster | Look / Einsatz [E] |
|---|---|---|
| Film damaged · 16_9 | 76, 698, 1006, 1221 | **"Früher"/Rückblende**: alte Clips, FRÜHER-Chip, Storytelling-Vergangenheit |
| Film damaged · Stacked | 3 Fenster: y 152–675, 698–1221, 1244–1767 | Drei Momente der Geschichte untereinander ("2019 / 2021 / heute") |
| Film damaged · 1_1 / 3_4 / 4_3 / 2.35_1 | 76,496,1006,1426 / 76,376,1006,1540 / 74,589,1005,1332 / 74,762,1005,1157 | Foto-Momente im Slideshow-Format, Vergangenheit |
| Film damaged · Wide-Varianten | x 13–1067 (fast randlos) | wie oben, wenn das Bild mehr Platz braucht |
| Plain black · gleiche Formate | gleiche Boxen | **"Heute"**, sauber, modern; 16:9-Querbild im Hochformat zeigen |
| 5120×1080 Trend (vertical) | 0, 846, 1079, 1073 (Schlitz) | kinoartiger Schlitz für **einen** dramatischen B-Roll-Moment pro Video |
| Binoculars / Keyhole / Mouse hole | 97,693,983,1226 / 222,443,857,1477 / 108,514,988,1415 | "Einblick / Geheimnis / was andere nicht sehen"; höchstens 1× pro Video, nie über Benya |

Hinweis: Die Fenster sind breiter als die Safe-Zone-Schnittmenge (x 76–1006 gegen x 92–868 unten);
Text innerhalb eines Fensters trotzdem an die Safe Zone halten.

---

## 6. Szenen-Bibliothek (16 Typen + 3 Vorlagen)

Gemeinsame Regeln [E, aus Abschnitt 2 und 10]:
- **Sichtzeit** = Eingang + Stand + Ausgang, **0,7–1,5 s** (Endkarte am Schluss bis 3 s [R]).
- **Stand-Mindestzeit** = max(0,35 s; 0,15 s + 0,045 s × Zeichen).
- Start am Wortbeginn des Schlüsselworts (Whisper) minus 60–100 ms.
- **Easing:** Eingänge `cubic-bezier(0.16, 1, 0.3, 1)` (expo.out) oder Feder (`M.POP`/`M.MORPH`,
  Federn nur beim Öffnen [R]); Zähler easeInOutCubic [M]; Ausgänge `cubic-bezier(0.7, 0, 0.84, 0)`,
  70–150 ms, immer kürzer als der Eingang. Nichts linear außer Zeitachsen [R].
- Blur/Glow nur im Eingang (≤ 10 px), nie im Stand. Typo-Reveal per Maske statt Fade [R].
- Größen relativ zu S: Hero 22–28 %, Statement 9–13 %, Label 5–6 %, **nie unter 3,1 % (34 px)** [M/R].
- Höchstens 5 Wörter gleichzeitig [R]; 1–2 Akzentfarben.
- SFX 8–14 dB unter der Stimme; Transienten auf dem Treffer-Frame ±1 Frame (Versätze Abschnitt 7).

SFX-Pfade relativ zu `Essentials SFX Pack/` (Unterordner `Grid Trend SFX/` wo angegeben).

### S1 Wort-Ticker (Hook-Untertitel mit Glow) · T1 (Bild 01)
- **Wann:** Hook-Satz, Frage, schnelle Aufzählung im Satz.
- **Timing:** jedes Wort auf seinem Sprechbeginn; Eingang 170 ms (Blur 10 → 0, Akzent → Tinte,
  x +40 → 0 px); alte Wörter schieben links und blenden in 150 ms aus; max. 3 sichtbar;
  letztes Wort ≥ 400 ms.
- **Platz:** 9:16 Band OBEN oder MITTE-UNTEN (x-Achse 480); 16:9 cy 50–70 %; Zeile 6–9 % S.
- **SFX:** `Mouse Click.WAV` nur auf betonte Wörter (max. 3), Start = Wort − 40 ms, −20 dB.
- **HyperFrames:** `per-word-rise` (gut, Glow ergänzen), `caption-neon-glow`, `blur-in`.

### S2 Wort für Wort, zweizeilig mit Akzent · deedy, L2 (Bild 06)
- **Wann:** These in zwei Teilen ("Du arbeitest nicht zu wenig. / Du verkaufst zu wenig.").
- **Timing:** Wörter im Sprechtakt (150–330 ms); pro Wort 120 ms Opazität + y 12 px oder
  Grau → Tinte; Block steht ≥ 0,5 s; Ausgang 120 ms; max. 7 Wörter in 1,5 s.
- **Platz:** linksbündig, 16:9 x 8–60 %, 9:16 x 92–868; Zeile 9–11 % S.
- **SFX:** ein `Grid Trend SFX/Single Camera Click.MP3` auf dem Betonungswort.
- **HyperFrames:** `line-swap` (gut), `staggered-fade-up`, `marker-highlight`.

### S3 Wort-Slam (Hero-Wort) · deedy, shn, P "BUT" (Bilder 04, 12)
- **Wann:** ein Schlüsselwort ("NIE.", "FREIHEIT.", "ABER").
- **Varianten:** `cut` 0 ms / `rise` Masken-Anstieg 200 ms / `slam` 160 → 100 % in 330 ms;
  Grund `footage-dim` oder `fullbleed`. Stand 400–700 ms, Ausgang Schnitt oder 100 ms.
- **Platz:** zentriert (Symmetry), 76–83 % B, 25–30 % H im 16:9; 9:16 ≤ 776 px breit, einpassen
  statt umbrechen.
- **SFX:** `Punch Stop Riser.WAV` Start = Treffer − 700 ms **oder** `Cinematic Impact.WAV`
  Start = Treffer − 10 ms (max. 1/Video, −14 dB); davor 100–300 ms Stille der übrigen SFX.
- **HyperFrames:** `headline-slam`, `caption-kinetic-slam`, `shutter-slam`.

### S4 Durchstreichen / Korrektur · deedy, briv, L2 (Bild 04)
- **Wann:** Mythos vs. Wahrheit, "nicht X, sondern Y".
- **Timing:** `wrong` 200 ms rein, Stand 300–400 ms; Strich links → rechts 150–400 ms
  (Mitte 250 ms), Stärke ~8 % der Zeilenhöhe, leicht schräg; 150 ms später `right` per Schnitt
  oder Kreis-Wipe; zusammen ≤ 1,5 s.
- **SFX:** `Knife Draw.WAV` Start = Strichbeginn − 20 ms; bei `right` `Woosh.WAV` (−120 ms).
- **HyperFrames:** `strikethrough-replace` (gut), `hw-underline`, `caret-swap`.

### S5 Zahl zählt hoch · deedy (Bild 05), P "2026", robj1 Zahlenstapel
- **Wann:** Geld, Zeit, Menge.
- **Timing:** Eingang 200 ms; Zählen **0,6–0,9 s easeInOutCubic**; Endwert ≥ 400 ms; Ausgang
  120 ms. `roll`-Variante 67 ms je Ziffernschritt. `tabular-nums`, Endbreite reservieren.
  Zahlenstapel (robj1): 3 Zeilen, 250 ms Versatz, "+" in Akzent.
- **Platz:** 9:16 Band OBEN; 16:9 neben der Person (Golden-Ratio-Auge); Ziffern 18–24 % S.
- **SFX:** `Timer.WAV` auf Zähldauer gekürzt (−40 ms, 80 ms Fade), am Endwert `Ding.WAV` (−30 ms).
- **Nur echte Zahlen** von Benya/Kunden, nie runden oder "+"-aufblähen [R].
- **HyperFrames:** `count-up`, `number-wheel` / `slot-machine-roll`, `apple-money-count` (16:9-Block, Geld-Thema).

### S6 Pill/Stat-Karte mit Morph · T1 "Pined" (Bild 02), darel "Release complete ✓"
- **Wann:** Status, Ergebnis, Etikett ("Zahlung erhalten ✓", "+3.200 €", "HEUTE").
- **Timing:** Punkt/Linie → Pill 200–300 ms, Inhalt 80 ms später; Stand 0,6–1,1 s; Ausgang
  150 ms Kollaps oder 300 ms Blur-Wechsel.
- **SFX:** `Mouse Click.WAV` (−40 ms); bei Geld `Ding.WAV`.
- **HyperFrames:** kein direkter Treffer; nächstliegend `card-resize`, `modal-morph`, `morph-swap`.
  Die Engine kann das heute schon am besten (Feder-Pill).

### S7 Nachricht / Benachrichtigung · higgs (Bild 11), L1
- **Wann:** Kundennachricht, Zahlungseingang, DM, Bewertung.
- **Timing:** 250 ms rein (y +24 → 0, Feder POP), Stand bis 1,2 s, 150 ms raus; max. 2 Zeilen.
- **Platz:** 16:9 freie Seite x 2–30 %, y 30–45 %; 9:16 Band OBEN, Breite 80 % S. Eigene dunkle
  Kachel über Footage [R].
- **SFX:** `Message Tone.WAV` (−50 ms); Erfolg `iPhone Charging.WAV` (−600 ms).
- **HyperFrames:** `chat-message`, `native-notification-pop`, `notification-stack`.

### S8 Liste / Zykler / Wort-Flash · T2 (Bild 03), jack (Bild 08), moritz2, op
- **Wann:** Aufzählungen, Plattformen, "3 Fehler".
- **Varianten:** `cycle` 0,7–0,8 s pro Element (Pop 100 ms + Tippen 80 ms/Zeichen); `flash`
  133–200 ms pro Element, harte Schnitte, 3 Hintergrundfarben im Wechsel, Payoff ≥ 500 ms;
  `stack` 250 ms Versatz pro Zeile (Triangular-Raster für 3 Elemente). Über Benya `flash` ≤ 1,5 s.
- **SFX:** pro Element `Grid Trend SFX/Single Camera Click.MP3` oder `Camera Clicks.WAV`, Start
  25 ms vor dem Schnitt; Payoff `Grid Trend SFX/Shutter X Woosh.MP3` (−170 ms) oder `Ding.WAV`;
  > 5 Elemente: ein `Grid Trend SFX/Rapid Fire Shutter.MP3` gekürzt.
- **HyperFrames:** `kinetic-type-swap`, `ticker-takeover`, `mk-specs-list`, `marker-checklist-card`.

### S9 Tipp-Eingabe / Suchleiste · P1–P4, T1, L1–L3, lexn
- **Wann:** eine Frage/Suche ("Wie verdiene ich online Geld?"). Einziger erlaubter Ort für
  Schreibmaschine [R].
- **Timing:** Leiste 200 ms Morph, **dann** Text 60–70 ms/Zeichen mit Cursor (nacheinander, nicht
  gleichzeitig [R]), Stand 300 ms; ≤ 18 Zeichen in 1,5 s.
- **SFX:** `Mac Typing.WAV` gekürzt (−40 ms); `Mouse Click.WAV` beim Absenden.
- **HyperFrames:** `typed-prompt` (gut), `typewriter`, `streaming-text`.

### S10 Kreis-Wipe / Punkt-Übergang · shn, steph, ajith (Bilder 09, 10)
- **Timing:** Punkt 70 ms, wächst in **130–200 ms** bildfüllend (Mitte = nächster Textanker,
  Circular-Raster); Rückweg Kollaps 130 ms.
- **SFX:** `Woosh.WAV` Start = Bild voll − 120 ms.
- **HyperFrames:** `iris-reveal`, `match-cut`, `sdf-iris`.

### S11 Whip / Glitch-Schnitt · P (Bild 12), deedy, jack
- **Timing:** 2–4 Frames (67–130 ms): Pixelblöcke oder Bewegungsunschärfe 40 px, dann Schnitt.
- **SFX:** `Grid Trend SFX/Shutter X Woosh.MP3` Start = Schnitt − 170 ms.
- **HyperFrames:** `whip-pan-cut`, `glitch`, `chromatic-aberration-wipe`, `rgb-glitch-text`.

### S12 Zoom-Punch auf dem Video
- **Wann:** Betonung im Just-Cut auf Benya selbst (ffmpeg auf dem Basisvideo, kein Overlay).
- **Timing:** 100 → 108 % in 120 ms expo.out, Stand bis Satzende, zurück per Schnitt [I: Refs
  haben keinen Talking-Head-Zoom; P-Slam 330 ms halbiert]. Nie gleichzeitig mit einer Overlay-Grafik.
- **SFX:** keiner oder `Woosh.WAV` −20 dB.
- **HyperFrames:** `yt-camera-move`, `beat-accent`, `push-in`.

### S13 Titel mit Linie und Buchstabenwelle · jack (Bild 07), steph, ajith
- **Timing:** Linie aus der Mitte 330 ms; Buchstaben aus der Maske, **40–45 ms Versatz**,
  eingeschwungen nach 470 ms; Akzentwort farbig; optional Breiten-Morph (Archivo `wdth` 62 → 100
  in 600 ms); Ausgang Welle 150 ms.
- **SFX:** über Sprache `Woosh.WAV`; ohne Sprecher `Reverse Crash.WAV` (Start −1,86 s).
- **HyperFrames:** `titlecard-lockup`, `bottom-up-letters`, `variable-font-flex`, `weight-wave`.

### S14 Bauchbinde / Name + Rolle · steph, briv
- **Timing:** Name 200 ms Masken-Anstieg, Rolle (kursive Serif) 130 ms später; Stand bis 1,2 s.
- **Platz:** 16:9 unten links x 8 %, y 72–85 %; 9:16 x 92, y 1150–1300. Name 6–7 % S, Rolle 4 % S.
- **SFX:** `Grid Trend SFX/DSLR Camera Click.MP3` (−30 ms), leise.
- **HyperFrames:** `lt-accent-underline`, `lt-kicker-name`, `lt-bold-block`.

### S15 Fortschritt / Schritt-Zähler · jack "00/10", deedy %, himan Ring
- **Timing:** Ring/Balken 400–600 ms easeInOutCubic, Zahl zählt mit, Stand 400 ms.
- **SFX:** `Gear.WAV` (Ratsche) auf Fülldauer gekürzt.
- **HyperFrames:** `conic-progress-ring`, `mk-usage-arc`, `onboarding-stepper-flow`.

### S16 Endkarte / CTA · L1–L3, daniel, robj1, moritz2, tzahil
- **Timing:** Name Blur-in 300 ms; Claim wortweise ~150 ms/Wort Grau → Weiß; optional
  3 Zahlen darunter (S5-Stapel); CTA-Pill; Stand ≥ 3 s [R]; Zusammenfall zum Icon 200 ms.
  Davor 100–300 ms Stille [M].
- **SFX:** `Ding.WAV` auf den Claim-Abschluss.
- **HyperFrames:** `cta-close`, `cta-lockup`, `logo-sting`, `logo-brand-close`.

### Zusatz: handschriftliche Notiz (himan)
- Pfeil + Wort in Handschrift an einer Grafik ("falsch", "so geht's ✓"), Strich zeichnet in
  250–400 ms. SFX: `Knife Draw.WAV` −10 dB. HyperFrames: `hw-callout-circle`, `vox-annotate`,
  `cursor-annotate`.

### Vorlage T-A: Logo-Reveal mit springendem Leuchtball (8 s) · Inhaber-Prompt (a), ajith/darel/steph
Übersetzt: **Outro/Intro-Sting "Benya."** (nicht über Sprache; am Ende oder als Kanal-Intro).
- 0,0–2,0 s glühender Ball springt, zeichnet seinen Bewegungspfad mit Bezier-Anfassern;
  2,0–4,5 s drei Sprünge, jeder hinterlässt einen Ring; 4,5–5,2 s Ball landet als **Punkt hinter
  "Benya"** (oder als i-Punkt in "Freiheit"), Wortmarke knallt herein (Slam 330 ms) mit Ringen +
  Funken; 5,5–7,0 s URL/Handle tippt (65 ms/Zeichen); Stand bis 8,0 s.
- Farben: Grund `#0F0F11` + feines Korn; Ball/Akzent `#FF3311` → `#FF6B35` **nur als Fläche/Licht**
  (als Text auf `#0F0F11`: `#FF3311` 5,2 : 1 aber Lc 39 → durchgefallen; `#FF6B35` Lc 48 nur groß);
  Wortmarke Weiß (19,2 : 1) mit grauer Extrusion.
- **Ton mit dem Pack:** Drohne → **kein Ersatz im Pack**, weglassen (keine Musik) oder Raumton ·
  fallender Whoosh → `Woosh.WAV` (tiefer Schwerpunkt 241 Hz), Start −120 ms vor Aufprall ·
  Holz-Klick pro Aufprall → `Mouse Click.WAV` (−40 ms) · UI-Ping → `Ding.WAV` · Riser →
  `Punch Stop Riser.WAV` (endet bei 708 ms auf der Landung, Start −700 ms) · tiefer Boom +
  Metall-Slam → `Cinematic Impact.WAV` (−10 ms) + `Knife Draw.WAV` −8 dB darüber ·
  Tastatur beim URL-Tippen → `Mac Typing.WAV`.
- **HyperFrames:** zusammensetzen aus `vector-editor-rig` (Pfad + Anfasser), `arc-motion-path` /
  `svg-stroke-trace`, `echo-trail`, `logo-brand-close` (Akzentpunkt landet zuletzt), `logo-sting`
  (Ringe), `typewriter`, `grain-overlay`. Kein Komplettblock vorhanden.

### Vorlage T-B: Kinetisches Zitat wie Kamera über ein Schweizer Plakat (12 s) · Prompt (b)
Übersetzt: **Benya-Zitat**, z. B. "Du brauchst kein Glück. Du brauchst ein System."
- Wort für Wort in bildfüllenden Ausschnitten, Schnitte/Snaps 1–3 Frames, **jedes Wort 0,5–1 s**
  (passt zur 0,7–1,5-s-Regel); ein Wort bekommt ein Mini-Diagramm (bei "Glück": Wahrscheinlichkeits-
  baum aus Fragezeichen; bei "System": drei verbundene Kästen); Outline-Buchstaben mit versetztem
  Schatten; letzte Wörter in Zinnober; am Ende Rückzug auf das ganze Plakat, Quelle "Benya" tippt.
- Farben: Papier `#EBE7DE` + Korn, Tinte `#141412` (15,0 : 1, Lc 91), Zinnober `#E64124`
  (3,3 : 1, Lc 53 → **nur große Schrift**; für kleinere Größen `#C8361B`, 4,3 : 1, Lc 61).
  Schrift: ultra-kondensierte Versal-Groteske → **Anton** oder Archivo ExtraCondensed.
- **Ton mit dem Pack:** Klicks → `Grid Trend SFX/DSLR Camera Click.MP3` · Schreibmaschinen-
  Anschläge → `Mac Typing.WAV` in Einzelanschläge geschnitten · Papier-Dumpfer pro Wort →
  **erster Schlag aus `Heartbeat.WAV`** (0–150 ms, Schwerpunkt 133 Hz, als "Thump") ·
  festerer Treffer auf Schlüsselwörtern → `Camera Shutter.WAV` + `Cinematic Impact.WAV` −16 dB
  (nur auf dem letzten Wort).
- **HyperFrames:** `caption-camera-follow` (sehr nah: Wörter in einer größeren Welt, Kamera zieht
  zurück), `pull-back-reveal`, `paper-collage-reveal`/`grain-overlay`; Outline + Versatzschatten
  selbst stylen.

### Vorlage T-C: Treppen-Datenkurve (15 s) · Prompt (c), tzahil, shownot, robj1
Übersetzt: **Kundenergebnis über die Zeit** ("Monatsumsatz Lisa: 0 → 3.000 €", nur echte Daten,
sonst jedes Bild mit "Beispiel" kennzeichnen [R]).
- Ein Diagramm trägt den ganzen Film: leuchtender roter Punkt als Vorderkante, lineares Kriechen
  auf der Zeitachse, **sofortige senkrechte Sprünge** an den Stufen, Beschriftung zählt Monate
  hoch (statt Jahre), Ansicht weitet sich (Kamera zieht zurück) wenn die Kurve den Rand erreicht.
  Über Sprache: nur 1–1,5-s-Ausschnitte daraus (Hold-Modus [R]), die ganze Kurve nur in
  Storytelling/Slideshow.
- Farben: `#F2EEE6` Grund, Linien/Text `#1C1A18` (15,0 : 1, Lc 94), Flächen `#DDD7C8`
  (Text darauf 12,1 : 1), Rot `#D63B2F` (4,0 : 1, Lc 61 → große Schrift und Linie).
- **Ton mit dem Pack:** Ratschen-Ticken mit dem Zähler → `Timer.WAV` (Ticken) oder `Gear.WAV`
  (Ratsche) · Holzblock pro Stufe → `Mouse Click.WAV` · steigende Drohne → `Metallic Riser.WAV`
  (1,65 s, Peak 1566 ms) bzw. `Reverse Crash.WAV` für die letzte Stufe · tiefster Treffer auf der
  letzten Stufe → `Cinematic Impact.WAV` (−10 ms).
- **HyperFrames:** `mk-line-graph` (Linie zeichnet, Punkte poppen, Labels reiten mit), `chart-story`;
  Treppenform, Leuchtpunkt und Weiten der Ansicht müssen angepasst werden.

---

## 7. SFX-Pack: gemessene Hüllkurven [M]

Gemessen nach Dekodierung (mono, 22,05 kHz, RMS 10 ms). "Start-Versatz" = so viel früher starten,
damit der Treffer auf dem Bildereignis liegt.

| Datei | Länge | Onset | Hüllkurven-Peak | −20 dB-Ende | Peak dBFS | Schwerpunkt | Start-Versatz |
|---|---|---|---|---|---|---|---|
| `Woosh.WAV` | 697 ms | 30 | 140 | 439 | **+2,9** | 241 Hz | −120 ms |
| `Grid Trend SFX/Shutter X Woosh.MP3` | 888 | 20 | 170 | 200 | −1,9 | 3,7 kHz | −170 ms |
| `Cinematic Impact.WAV` | 2299 | 10 | 668 (Bass-Blüte) | 2245 | **+2,7** | 229 Hz | −10 ms |
| `Punch Stop Riser.WAV` | 813 | 220 | 708 | 768 | **+2,0** | 1,5 kHz | −700 ms |
| `Reverse Crash.WAV` | 1997 | 459 | 1856 | 1896 | −3,1 | 2,4 kHz | −1860 ms |
| `Metallic Riser.WAV` | 1649 | 10 | 1566 | 1586 | **+1,8** | 2,2 kHz | −1560 ms |
| `Ding.WAV` | 2020 | 30 | 30 | 499 | −12,2 | 3,7 kHz | −30 ms |
| `Mouse Click.WAV` | 511 | 40 | 120 | 160 | −3,6 | 2,8 kHz | −40 ms |
| `Message Tone.WAV` | 952 | 60 | 249 | 639 | **+1,9** | 862 Hz | −50 ms (Töne bei 50 und 250 ms) |
| `Mac Typing.WAV` | 1115 | 40 | 878 | 1088 | −3,3 | 4,8 kHz | −40 ms, auf Tippdauer kürzen |
| `Timer.WAV` | 1927 | 40 | 1018 | 1856 | −4,8 | 7,0 kHz | −40 ms, auf Zähldauer kürzen |
| `Gear.WAV` | 650 | 0 | 319 | 649 | **+2,5** | 5,1 kHz | 0 ms |
| `Knife Draw.WAV` | 1045 | 20 | 249 | 659 | −3,0 | 5,4 kHz | −20 ms (Strichbeginn) |
| `Heartbeat.WAV` | 2067 | 0 | 1397 | 1626 | **+1,4** | 133 Hz | Schläge bei 0 / 350 / 1050 / 1400 ms |
| `iPhone Charging.WAV` | 998 | 60 | 629 | 988 | −9,1 | 564 Hz | −600 ms |
| `Camera Shutter.WAV` | 348 | 50 | 100 | 229 | **+0,5** | 5,0 kHz | −50 ms |
| `Camera Clicks.WAV` | 348 | 20 | 90 | 339 | −1,2 | 5,2 kHz | −25 ms |
| `Grid Trend SFX/Camera Burst.MP3` | 444 | 20 | 80 | 399 | −0,8 | 5,1 kHz | −25 ms |
| `Grid Trend SFX/Camera Shutter Click.MP3` | 366 | 40 | 279 | 309 | −3,6 | 6,2 kHz | −40 ms |
| `Grid Trend SFX/DSLR Camera Click.MP3` | 209 | 30 | 110 | 130 | −4,3 | 4,9 kHz | −30 ms |
| `Grid Trend SFX/Single Camera Click.MP3` | 209 | 30 | 100 | 180 | −4,0 | 5,4 kHz | −30 ms |
| `Grid Trend SFX/Rapid Fire Shutter.MP3` | 1306 | 50 | 659 | 688 | −7,1 | 3,9 kHz | auf Montagedauer kürzen |
| `Grid Trend SFX/Reflex Lens Clicks.MP3` | 627 | 20 | 80 | 569 | −0,9 | 5,5 kHz | −20 ms |

- **Neun Dateien dekodieren über 0 dBFS** (fett): Vorverstärkung −6 dB + Limiter auf der SFX-Spur.
- Am "−20 dB-Ende" mit 30–80 ms Fade abschneiden, damit sich nichts stapelt.
- Dichte [E]: im Mittel ≤ 1 SFX pro 1,5–2 s (Klick-Salven = ein Ereignis); `Cinematic Impact.WAV`
  + `Punch Stop Riser.WAV` zusammen ≤ 2 pro Video; `Heartbeat.WAV` nur im Hook bei Spannung.
- **Stille als Effekt [M]:** vor Logo/Pointe 100–300 ms keine SFX (6 Refs machen das).
- Keine Musik (Inhaber). Fehlt im Pack: Drohne/Bett, Papier-Geräusch, Holzblock; Ersatz siehe T-A/B/C.
  Raumton aus Benyas Aufnahme bleibt durchgehend, keine harten Gates.
- Fremdreferenz: der Benya-Storytelling-Stil (`video/docs/style_guide.md` §11.2) setzt
  "SFX 8–14 dB unter Stimme, max. 1 SFX pro 2 s, Boom max. 2"; das hier ist damit vereinbar.

---

## 8. Abwechslung: was zufällig ist, was fest bleibt

Zufall aus dem **Seed pro Auftrag** (`M.rng(seed)`), damit jedes Video reproduzierbar bleibt.

### Fest
1. Safe Zones (Abschnitt 4), Größenstufen relativ zu S, Mindestgröße 34 px.
2. Sichtzeit 0,7–1,5 s, Stand-Mindestzeit, Ausgang kürzer als Eingang.
3. Nie über Benyas Gesicht; pro Moment **eine** Grafik (S15 klein als Ausnahme).
4. Kontrast: Text ≥ 4,5 : 1 und Lc ≥ 60; große Schrift ≥ 3 : 1 und Lc ≥ 45.
5. SFX-Versätze (Abschnitt 7), Pegel, keine Musik, Stille vor der Pointe.
6. Zahlen `tabular-nums`, easeInOutCubic, nur echte Werte.
7. Eine Textfamilie + höchstens eine Akzentschrift pro Video.

### Gewürfelt pro Video
| Achse | Auswahl | Regel |
|---|---|---|
| Dramaturgie | D1–D4 (Abschnitt 3) | Just Cut meist D4; nicht dieselbe wie im letzten Video |
| Palette | 4 Paletten + Vorlagenpaletten (Abschnitt 9) | nicht wie in den letzten 2 Videos |
| Schrift-Paar | A/B/C (Abschnitt 9) | nicht wie im letzten Video |
| Hook-Szene | S1, S3, S9, S13, D1-Problem-Schleife | |
| Übergangs-Familie | Kreis-Wipe · Whip/Glitch · harter Schnitt + Flash | eine pro Video |
| Eingangsvariante | 2–3 zulässige pro Typ | |
| Seite 16:9 / Band 9:16 | gegenüber der Person / OBEN–MITTE-UNTEN | nicht 3× gleich hintereinander |
| SFX-Variante | Woosh ↔ Shutter X Woosh; Mouse Click ↔ Single/DSLR Camera Click; Ding ↔ Message Tone | nur wo der Inhalt passt |
| Rahmen-Overlay | keins / Plain black / Film damaged (nur bei Vergangenheit) | max. 1 Sonderrahmen (Keyhole usw.) |
| Endkarte | zentriert / linksbündig / mit Zahlenstapel | |

### Struktur-Regeln
- Dichte über Benya: eine Grafik alle 3–5 s, Grafik-Anteil ≤ 35 % der Laufzeit [E; higgs ~3 s].
- Kein Szenentyp zweimal hintereinander; max. 3× pro 60 s; ≥ 4 Typen pro 30 s;
  keine zwei Abschnitte mit gleichem Layout [R].
- Szene folgt dem **Satzinhalt** (Zahl → S5, Gegensatz → S4, Aufzählung → S8, Frage → S9,
  Kundenstimme → S7, Einzelwort → S3, Name → S14, Schritt → S15); Zufall wählt nur unter passenden.
- Eine Signatur-Szene pro Video (S3 oder S8-flash), sie bekommt den einzigen Impact-SFX.
- Seeds/Entscheidungen der letzten Videos pro Kunde speichern (heute fehlt das Gedächtnis).

---

## 9. Typografie und Farbe

### Gesehen [M, Schriftnamen I]
Groteske SF-Pro/Inter-artig (P, L, deedy, T1, lexn, moritz2, daniel) · breite Black-Versalien
(steph, ajith) · kondensierte Black-Versalien (shn, himan, robj) · **kursive Serif als zweite
Stimme für das letzte Wort** (robj1/2 "*viral*", "*faster*"; darel "*feeling*"; steph; tzahil Serif
"Launch") · gerundete Groteske (T2, likitha) · Punktraster (P1–P4, op).

### Font-PDF "Top Cinematic Fonts" (20 Einträge, gelesen)
| # | Schrift | Lizenz laut PDF | selbst hostbar (OFL, Google Fonts) |
|---|---|---|---|
| 1 | Inter Black | Free | ja |
| 2 | Instrument Serif | Free | ja |
| 3 | Mea Culpa (Script) | Free | ja |
| 4 | Anton | Free | ja |
| 5 | Fredoka | Free | ja |
| 6 | Imbue | Free | ja |
| 7 | Playlist Script | Free | nicht auf Google Fonts, Lizenz prüfen |
| 8 | Akira Expanded | Personal use | nein |
| 9 | Monument Extended | Free trial | nein |
| 10 | Gistesy | Personal use | nein |
| 11 | Portia | Personal use | nein |
| 12 | Advercase | Personal use | nein |
| 13 | La Graziela | Personal use | nein |
| 14 | Druk Wide | Paid | nein |
| 15 | Moho Condensed | Paid | nein |
| 16 | Apple Garamond | inoffiziell | nein |
| 17 | Korataki (im PDF "KORATAKI") | Paid | nein |
| 18 | Helvetica Neue | Paid | nein |
| 19 | SF Pro | Apple-Lizenz | nein (nicht für Renderserver) |
| 20 | Impact | Paid | nein |

**Auswahl (3 + 1) [E]:** **Inter** (Display Black/Bold für Hero, SemiBold für Text; ersetzt
SF Pro/Helvetica) · **Anton** (ultra-kondensierte Versalien; Vorlage T-B, Pointen; ersetzt
Druk/Moho/Impact) · **Instrument Serif Italic** (zweite Stimme, ein Wort) · optional **Archivo**
variabel (`wdth` 62–125, ersetzt Akira/Monument/Druk Wide und erlaubt den Breiten-Morph).
Fredoka nur für eine "freundliche" Palette. Inter, Archivo ExtraCondensed und Instrument Serif
nutzt auch schon der Benya-Storytelling-Stil (`video/assets/fonts/`), das hält die Marke zusammen.

Schrift-Paare: **A "Klar"** Inter Display Black + Inter SemiBold + Instrument Serif · **B "Laut"**
Anton/Archivo + Inter SemiBold + Instrument Serif · **C "Freundlich"** Fredoka Bold + Inter SemiBold.
Pixel-Akzent (Doto, OFL) höchstens 1 Wort pro Video.
Vorhanden in `nls-studio/api/_fonts/`: nur `InterDisplay-Bold.woff2`, `Inter-SemiBold.woff2`.
Latin-Subset mit ÄÖÜß „“ € erzeugen; Fonts vor `seek(0)` geladen haben [R].

### Paletten (aus den Refs gemessen, Kontrast geprüft) [M + E]
| Palette | Grund | Tinte | Akzent | Prüfung |
|---|---|---|---|---|
| **1 Weiß/Navy/Violett** (deedy) | `#fdfdfd` | `#08223d` (15,8 : 1, Lc 102) | `#6159fd` als Text 4,74 : 1 / Lc 72; Weiß darauf 4,82 : 1 / Lc 78 | besteht |
| **2 Navy/Mint** (jack) | `#0b1526` | `#f6f9fb` (17,3 : 1) | `#64ca88` 9,0 : 1 / Lc 62; Navy darauf 9,0 : 1 / Lc 64 | besteht |
| **3 Schwarz/Signalorange** (shn, steph, robj) | `#0a0a0c` | `#f4f1ea` (17,5 : 1) | Fläche `#d63c14` mit Weiß (4,65 : 1, Lc 76); Text auf Schwarz `#ff7a50` (7,7 : 1, Lc 52, nur groß) | Ref-Orange `#e84a20` fällt durch (Lc 37–39), nur L verschoben |
| **4 Limette** (shn) | `#c9fe24` (Vollkarte) | `#030704` (17,1 : 1, Lc 95) | `#eceee3` | besteht |
| **T-A Nacht/Glut** | `#0F0F11` + Korn | Weiß (19,2 : 1) | `#FF3311`–`#FF6B35` nur Fläche/Licht | Text in Rot durchgefallen |
| **T-B Papier/Zinnober** | `#EBE7DE` | `#141412` (15,0 : 1, Lc 91) | `#E64124` nur groß (3,3 : 1, Lc 53); klein `#C8361B` (4,3 : 1, Lc 61) | |
| **T-C Creme/Rot** | `#F2EEE6` | `#1C1A18` (15,0 : 1, Lc 94) | `#D63B2F` (4,0 : 1, Lc 61) groß/Linie; Fläche `#DDD7C8` | |
| Engine heute | `rgba(11,13,16,.88)` | Weiß | `#ffd23f` / `#3ddc84` (Tinte darauf 13,5 / 10,9 : 1) | besteht |
| Benya-Marke | `#0049af` | Weiß 8,2 : 1, Lc 92 | | besteht |

- Über Footage: weiße Tinte + mehrlagiger weicher Schatten von unten, oder eigene dunkle Kachel [R].
- Eine Akzentfarbe pro Video; Geld-Grün `#3ddc84` zusätzlich nur für Beträge.
- Korn/Papier nur als feines Overlay (`grain-overlay`), Farbsäume nur am Bildrand [R].

---

## 10. Regeln aus `motion-graphics-skills` [R] und open-design [W]

**Quellen:** `charlie947/motion-graphics-skills` (15 Claude-Code-Skills, MIT, jede Animation ist
eine Funktion `seek(seconds)` in einer HTML-Datei, Export über HyperFrames/ffmpeg) und die
open-design-Seite zu HeyGens `motion-graphics`-Skill (HyperFrames + GSAP, Qualitätsstufen, aber
**keine** Zahlen zu Timing, Easing, Typo, Farbe oder Ton). Beide passen zur Engine-Architektur
(zeitreines `seek(t)`).

Übernommen (ergänzt die Messungen, widerspricht ihnen nicht):
- **Ein Objekt verwandelt sich** statt Überblendung zweier Bilder; geteiltes Element wird nie
  dupliziert; schwache Geisterkontur am Startpunkt, damit das Auge folgt.
- **Hold-Modus** unter Sprache: Grafik spielt einmal und bleibt auf dem Endbild, setzt nie mitten
  im Satz zurück. Bewegung aus der Filmzeit berechnet, nicht pro Szene (keine Sprünge).
- Federn mit kleinem Nachschwingen nur beim Öffnen, verschiedene Dämpfung je Element; Schließen
  ohne Feder; nichts linear.
- Text per Maske enthüllen, Linien zeichnen statt einblenden; konkurrierende Bewegungen
  nacheinander (erst Pill öffnen, dann tippen).
- Hero ≥ 120 px, Labels ≥ 34 px (bei 1080), ≤ 5 Wörter, Hook ≤ 2 kurze Zeilen in 1 s lesbar;
  Akzentwörter in Akzentfarbe; Hero-Objekt füllt 60–70 % des Bildes, nie kleines Objekt im Leeren.
- Rasterabstände gleich; keine zwei Abschnitte mit gleichem Layout; Inhalt in Lesereihenfolge.
- Etwas Kleines lebt im Stand weiter (Cursor, Fortschritt), aber nur ein Fokus.
- Hook in den ersten 3 s, erstes Bild nie leer; erste Überraschung ≤ 5 s.
- Ergebnis-Zeilen steigen 12–16 px; Versatz "ein Takt" (0,05–0,14 s).
- Doku-Look: Animation "auf Zweien" (jede Pose 2 Frames) nur für Papier/Handgemacht-Szenen.
- **Nie:** Schreibmaschine außer in Eingabefeldern; Glow/Bounce/Verläufe auf stehendem Text;
  Lila-zu-Blau; Konfetti als Dauerelement; Platzhalterbalken, Stock-Icons, Emoji; nachgezeichnete
  fremde Logos; erfundene, gerundete oder "+"-aufgeblähte Zahlen; Beispieldaten ohne Kennzeichnung;
  Dauer ändern, um einen Fehler zu verstecken [W].
- Abweichung bewusst: T1/T2 und likitha nutzen Glow bzw. Konfetti im **Eingang**; das bleibt
  erlaubt, aber nur 130–300 ms und nie im Stand.
- **QA [R/W]:** deterministisch (Seed, kein `Math.random` zur Renderzeit, `willReadFrequently` bei
  Canvas), Standbilder bei Eingang/Höhepunkt/Stand prüfen, Text-Überlauf prüfen, Stills auf
  Handygröße und ohne Ton prüfen; Export H.264 yuv420p, bt709, limited range, `+faststart`.
- Skill-Strukturen, die als Dramaturgie taugen: `launch-video` (7 Beats: Hook 0–4 s, Beweis,
  Produkt, Qualität, Wie, Zahl mit Quelle, Name+CTA), `vox-explainer` (8–14 Ein-Satz-Shots,
  letzter ≤ 5 Wörter), `newsletter-promo` (Hook 0–3 s, drei Belege à ~2,5 s, Endkarte 11–15 s),
  `milestone-reveal` (Zahl entsteht aus Punkten, Akzentlinie, Label steigt 12 px).

---

## 11. Was die aktuelle Engine abdeckt und was fehlt

Stand `worker/motion/overlay.html` + `engine.js` + `worker/lib/motion.mjs` (gelesen 2026-11-06).

### Vorhanden
| Event | Umsetzung heute | entspricht |
|---|---|---|
| `hook` | Wörter Blur 8 px + y 22 px, Versatz 50–80 ms, Eingang 300 ms, in Pill, y 17/23 % (9:16) bzw. 20 % | S2 teilweise |
| `number` | Münz-Icon + Count-up 0,9 s ease-out-cubic, Breite reserviert, tabular-nums | S5 (Kurve → easeInOutCubic, kein Rollen, kein Stapel) |
| `chip` | FRÜHER/HEUTE-Pill, gleitet 60 px von der Seite | S6 teilweise |
| `cta` | Text + Pfeil, ein Stupser | S16 teilweise |
| `progress` | weißer Balken oben, linear über die Laufzeit (ffmpeg) | S15 nur als Laufbalken |
| gemeinsam | Pill wächst per Feder aus einem Punkt, Ausgang 240 ms ab `end+0.08`, 3 Paletten per Seed, Layout auf S = 1080, zeitreines `seek(t)` | Pill-Morph aus T1 gut getroffen; Architektur passt zu [R]/[W] |

### Fehlt
1. **SFX:** `compositeArgs` kopiert den Ton (`-c:a copy`); keine SFX-Events, kein `adelay`/
   `volume`/`amix`, kein Limiter. Nötig: SFX-Liste pro Event (Datei, Versatz, Pegel, Kürzung, Fade).
2. **Sprechtakt:** keine Wort-Zeitstempel im `cards.json` → kein S1, kein echtes S2, keine
   Synchronisation auf Wörter (D4 "Sprecher + Reaktion" braucht das).
3. **Vollkarten und Übergänge:** nur Pills über Video; es fehlen S3 fullbleed, S8 flash, S10,
   S11, Rahmen-Overlays.
4. **Szenentypen:** S4, S7, S8, S9, S13, S14, S15-Ring, S16-Endkarte, handschriftliche Notiz,
   Vorlagen T-A/B/C.
5. **Masken und Buchstaben:** kein `clip-path`-Anstieg, kein Per-Buchstabe-Versatz, kein
   Breiten-Morph.
6. **Platzierung:** feste y-Anteile, x Bildmitte; es fehlen Safe-Zone-Bänder (x 480 unten),
   Seitenwahl gegenüber der Person, Gesichtsbox.
7. **Typo/Farbe:** nur Inter Display Bold + SemiBold, 3 Paletten; keine Akzent-Serif, kein
   Anton/Archivo, keine Paletten aus Abschnitt 9.
8. **Abwechslung:** Seed würfelt Palette, Hook-Höhe, Wortversatz; keine Dramaturgie, keine
   Übergangs-Familie, keine Szenenwahl nach Satzinhalt, kein Gedächtnis pro Kunde.
9. **Zoom-Punch (S12)** gehört ins Basisvideo (Plan video-engine-v2, Studio-Repo).
10. **Konstanten angleichen:** Ausgang 240 → 70–150 ms; Zählkurve → easeInOutCubic 0,6–0,9 s;
    Hook-Versatz → Sprechtakt (150–330 ms).
11. **HyperFrames-Katalog** (448 Einträge: 210 Blöcke, 238 Komponenten, in `video/`):
    Blöcke sind meist feste 1920×1080-Szenen, Komponenten größenfrei. Für die Worker-Engine als
    Vorlage zum Nachbauen nutzen (Timing/Easing ablesen) oder die Engine auf HyperFrames umstellen;
    Lücken im Katalog: Punkt→Pill-Morph (S6), Film-Schaden mit Kratzern (dafür die lokalen
    Overlays), Outline mit Versatzschatten, kompletter T-A-Ball.

---

## 12. Bilder (`frames/`)

Kontaktstreifen, Zeitstempel oben links in Sekunden der Quelle.

| Datei | Quelle | zeigt |
|---|---|---|
| `frames/01-glow-wort-ticker.jpg` | T1 0,0–2,4 s @12 fps | S1 Wort-Ticker, Glow → scharf |
| `frames/02-pill-morph.jpg` | T1 11,8–14,0 s @10 fps | S6 Linie → Pill → Blur-Wechsel |
| `frames/03-liste-tippen.jpg` | T2 8,8–11,4 s @10 fps | S8 Zykler mit 80 ms/Zeichen |
| `frames/04-durchstreichen-flash.jpg` | deedy 2,8–4,8 s @15 fps | S3 Schnitt, S4 Strich, Vollflächen-Flash |
| `frames/05-zaehler.jpg` | deedy 9,0–12,6 s @5 fps | S5 Zähler, easeInOutCubic |
| `frames/06-wort-fuer-wort-akzent.jpg` | deedy 16,6–20,2 s @6 fps | S2 zweizeilig mit Akzent |
| `frames/07-linie-wellen-buchstaben.jpg` | jack 0,0–1,8 s @15 fps | S13 Linie + Buchstabenwelle |
| `frames/08-wort-flash-montage.jpg` | jack 8,4–10,6 s @15 fps | S8 flash, 133–200 ms pro Wort |
| `frames/09-kreis-wipe-maske.jpg` | shn 2,4–4,2 s @15 fps | S10 Kreis-Wipe, S3 rise |
| `frames/10-kreis-wipe-breite.jpg` | steph 1,7–3,5 s @15 fps | S10, S13 Breiten-Morph, Serif-Untertitel |
| `frames/11-overlay-neben-sprecher.jpg` | higgs 12,4–16,0 s @6 fps | Overlays im freien Bildteil, Morph synchron zur Sprache |
| `frames/12-zoom-slam-glitch.jpg` | P4 6,9–8,1 s @15 fps | S3 slam, S11 Pixel-Glitch |

---

## 13. Offene Punkte

- Untertitel-Position im Studio (ASS) gegen die 9:16-Bänder prüfen.
- Gesichtsposition von Benya in 9:16 und 16:9 an echten Takes messen (Annahme y 20–50 %).
- SFX-Pack und Overlays liegen nur im Scratch-Ordner der Sitzung; für den Worker an einen festen
  Pfad kopieren (Dateinamen wie in Abschnitt 7).
- Garantie-/Zahlen-Szenen (shownot, robj, T-C) nur mit echten, freigegebenen Zahlen von Benya.
- Kundenlogos/-namen (jackson-Rezept, Vertrauenswand) nur mit Freigabe.
