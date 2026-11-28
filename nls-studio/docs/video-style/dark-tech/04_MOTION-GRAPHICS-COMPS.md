# 04 — MOTION-GRAPHICS-COMPS (6 Bauteile, Schritt für Schritt)

Diese sechs Comps decken 100 % der Grafiken in allen fünf Referenzen ab. Einmal bauen,
dann nur noch Texte tauschen. Werte für 1920 × 1080.

---

## Comp 1 — NODE-GRAPH / FLOWCHART (`GRAPH`)

Dauer 2–4 s. Zweck: "KI → Werbung / Websites / Systeme", "System → 1.000 € → Firma".

**Aufbau**
1. Hintergrund `#000000`, optional 4 % Grain drüber.
2. Zentrum-Knoten: Kreis 180 px, 2 pt weiße Kontur, kein Fill, Label 56 px All-Caps mittig.
3. 3–5 Satelliten-Knoten: Kreis 120 px, Abstand 380 px vom Zentrum, verteilt auf 360°.
4. Verbindungslinien: 2 pt, weiß, Trim Path 0 → 100 %.

**Timing**
| Element | Start | Dauer |
|---|---|---|
| Zentrum-Knoten | Frame 0 | Scale 0 → 100 %, 4 Frames |
| Linie 1 | Frame 6 | 14 Frames Trim |
| Knoten 1 | Frame 20 | 4 Frames Pop |
| Linie 2 / Knoten 2 | Frame 26 / 40 | wie oben |
| Linie 3 / Knoten 3 | Frame 46 / 60 | wie oben |
| Gesamt ruhig halten | bis Ende | 8–12 Frames |

**Regeln:** max 5 Knoten. Keine Icons mit Farbe. Keine Schatten. Keine Animation der
Knoten nach dem Pop (kein Idle-Wobble). Ein einziger Farbakzent ist erlaubt: der
Ziel-Knoten in `#EA580C`, wenn es die Pointe ist.

**Expressions-Startpunkt (AE, Trim Path auf Formebene):**
```javascript
// End-Property der Linie; Start bleibt 0
ease(time, 6/24, 20/24) * 100
```

---

## Comp 2 — PHONE-MOCKUP mit Follower-Counter (`UI`)

Dauer 2–4 s. Zweck: Profil-Aufbau, Bio-Link-Klick, App-Showcase.

**Aufbau**
1. Weißes iPhone-Frame: 420 × 860 px, Radius 56 px, kein Notch-Detail nötig.
2. Screen-Innenfläche: 380 × 800 px, Radius 40 px, weiß, Innenabstand 24 px.
3. Profilblock oben: Kreis 72 px (Bild), Name 28 px Bold, Handle 22 px grau.
4. Counter-Zeile: "Follower" 18 px grau, Zahl 44 px Black.
5. Button: 320 × 64 px, Radius 32 px, Fill `#1044A5`, Label weiß 24 px.
6. Cursor: 28 px Pfeil, weich (Blur 1 px).

**Timing**
| Element | Frame | Aktion |
|---|---|---|
| Mockup | 0 | Slide-Up 8 Frames + Fade 4 Frames |
| Counter | 8 | 0 → 12.400 in 22 Frames (Ease-Out) |
| Cursor | 34 | von rechts unten hereinfahren, 10 Frames |
| Cursor | 44 | auf Button positionieren |
| Button | 48 | Scale 1 → 0,96 → 1 in 6 Frames |
| Zustand | 52 | Label "Folgen" → "Gefolgt", Fill `#0E0E10` 60 % |
| Halten | 60+ | bis Comp-Ende |

**SFX:** UI-Click bei Frame 48 (−22 dB). Kein weiterer Sound.

---

## Comp 3 — GOOGLE-SEARCHBAR / BROWSER-PANEL (`UI`)

Dauer 2–4 s. Zweck: Beleg, "so sieht das aus", Suchintention.

**Aufbau**
1. Panel: 1100 × 140 px, Radius 70 px, weiß, Schatten 0/20/50 bei 18 %.
2. Links Such-Lupe 32 px, grau. Text 34 px, `#202124`.
3. Cursor blinkt (2 Frames an / 2 Frames aus — bewusst hart, nicht smooth).

**Timing**
- Panel Slide-Up 8 Frames.
- Tippen: pro Buchstabe 2 Frames, Stagger 2 Frames. Kein Typewriter-Smooth.
- Nach dem letzten Buchstaben 6 Frames Ruhe → Cut auf Ergebnis/Reaktion.
- SFX: Keyboard-Ticks −30 dB (optional, sehr leise), Return-Click −22 dB.

---

## Comp 4 — CHECKLISTE (`SLIDE_UP` + `LINE_DRAW`)

Dauer 2–3 s. Zweck: "3 Warnsignale", "5 Schritte", "10-Punkte-Plan".

**Aufbau**
1. Panel `#0E0E10`, Radius 24 px, 900 × 520 px, Padding 48 px.
2. 3–5 Zeilen, Zeilenhöhe 96 px, Text 40 px.
3. Checkbox 44 px, 2 pt Kontur, Häkchen 2 pt weiß.

**Timing**
- Panel Slide-Up 8 Frames.
- Jede Zeile: Einblenden alle 8 Frames (Stagger).
- Häkchen: Trim Path 6 Frames, 4 Frames nach der Zeile.
- Optional Pointe: letztes Häkchen wird zum roten ✕ (Farbe `#EA580C`, 3 Frames Shake).

**SFX:** Papier-Swoosh pro Zeile −24 dB, Tick pro Häkchen −26 dB.

---

## Comp 5 — ICON-RASTER / DOT-MATRIX (`GRID`)

Dauer 1,5–3 s. Zweck: "4 Wege", "5 Tools", Tool-Übersicht.

**Aufbau**
1. Raster 4×2 (oder 3×2), Zelle 300 × 260 px, Abstand 40 px, zentriert.
2. Icons in Punkt-Optik: jedes Icon als Punktraster (Raster 12 × 12, Punkt 6 px,
   Abstand 10 px), weiß auf schwarz. Erzeuge die Icons einmal als PNG-Set.
3. Label 32 px All-Caps darunter, `#FFFFFF` 80 %.

**Timing**
- Zellen erscheinen im 3-Frame-Stagger, jeweils Scale 0 → 100 % in 2 Frames.
- Keine Dauer-Animation. Nach dem letzten Pop 10 Frames Ruhe.

**SFX:** ein einzelner Whoosh über den ganzen Grid-Aufbau, kein Sound pro Zelle.

---

## Comp 6 — DOODLE-SET (`DOODLE`, optional)

Dauer: laufend über A-Roll. Zweck: Erklär-Look der 9:16-Referenz.

**Aufbau**
1. 15 gezeichnete Elemente, weiße 6–8 pt Kreide-/Filzstift-Kontur, kein Fill:
   Kreis, Ellipse, Pfeil gerade, Pfeil gebogen, Haken, Kreuz, Ausrufezeichen,
   Fragezeichen, Glühbirne, Glocke, Wolke, Stern, Unterstreichung, Klammer, Pfeil-Serie.
2. Als PNG-Sequenz mit 2–3 Wiederholungen pro Zeichnung → 8–12 fps-Stepping.

**Timing**
- Pro Element 4–6 Frames Erscheinen (nicht durchgezeichnet, sondern „aufschnappen").
- Stagger 6 Frames zwischen Elementen.
- Elemente bleiben 1,5–3 s stehen, dann harter Cut (kein Wegwischen).

**SFX:** Papier-Swoosh −20 dB pro Element, max 3 pro Aussage.

---

## Werkzeug-Minimum

| Tool | Reicht für |
|---|---|
| CapCut / Premiere Pro | CARD, TXT, MONO, NIGHT, A, SPLIT, Zoom-Punch, Letterbox, Grain, Vignette |
| After Effects / Resolve Fusion | zusätzlich GRAPH, UI, Raster, MASK, Counter, expressive Presets |
| Figma | Icons, Raster, Mockups als PNG-Export |

Wer nur CapCut hat: Comps 1, 2, 3, 5 als fertige PNG-Sequenzen oder kurze Standbild-
Animationen rendern und als Asset importieren. Das ist der schnellste Weg zum gleichen Bild.
