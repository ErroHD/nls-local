# 02 — SHOT-BIBLIOTHEK (12 Typen, exakte Bauwerte)

Jeder Shot im Video ist einer dieser Typen. Werte für 1920 × 1080, 24 fps.

---

## A — A-Roll Sprecher
- Dauer 1,0–3,5 s. Stativ, Augenhöhe, 35–50 mm, f/1.8–2.8, Medium Shot.
- **Zoom-Punch:** bei jedem 2. Auftritt Scale 100 → 112 % über 4 Frames (Ease-Out),
  Ankerpunkt auf dem Gesicht (meist 50 % / 45 %).
- Grade: `A_ROLL`-Preset (siehe `05`).
- Audio: VO-Chain aus `05`, kein Hall.
- Verboten: Handheld-Wackeln, Farbstiche, harte Schatten im Gesicht.

## CARD — Vollbild-Wortcard
- Dauer 0,5–1,2 s. 1–3 Wörter, All-Caps, 260–400 px, zentriert auf 50 % / 48 %.
- Grund: `#000000`, `#1044A5` oder `#FFFFFF` (dann schwarze Schrift).
- Animation: Preset `CARD_SLAM` aus `03`. Ausgang: harter Cut.
- SFX: Sub-Thud 60 Hz, −12 dB.
- Regel: nie zwei Cards direkt hintereinander.

## TXT — Caption über Bild
- Dauer 1,0–3,0 s. 90–140 px, Bold, weiß, Position 50 % / 62 % oder im Freiraum neben dem Sprecher.
- Erscheinung wortweise, Pop-in 3 Frames. Schlüsselwort einmal pro Satz größer.
- Kein Kasten, kein Hintergrund, im Zweifel 30 % schwarzer Shadow bei 60 px Blur.

## MASK — Video-in-Text
- Dauer 1,5–2,5 s. Wort 500–700 px, All-Caps, als Alpha-Matte für B-Roll.
- Matte Expansion +2 px, Feather 0. B-Roll darin: Wolken-Zeitraffer, Geld, Stadt bei Nacht, Chrome.
- Reveal: `MASK_REVEAL` (Sweep 6 Frames), danach 4–6 Frames Standbild-Ruhe, dann Cut.
- SFX: Riser-Anfang −22 dB + Whoosh am Ende.

## MONO — B-Roll Schwarz-Weiß
- Dauer 0,8–2,2 s. Kontrast +25, Sättigung 0, Lift −0,01, Gain +0,02, leichte Blau-Note in den Schatten.
- Motiv: Menschenmengen, U-Bahn, Hände, Treppen, Auge als Macro, Flure, Rückenfiguren.
- Bewegung im Shot erlaubt: langsamer Push-in oder Dolly.

## NIGHT — B-Roll Nacht/Blau
- Dauer 1,0–3,0 s. WB 4200 K, Schatten +8 Blau, Sättigung 82 %, Kontrast 1,10.
- Motiv: Skyline, Balkon, Straße bei Regen, Autolichter, Neon, Boot/Yacht bei Nacht.

## GRAPH — Node-Graph / Flowchart
- Dauer 2,0–4,0 s. Grund Schwarz, Linien weiß 2 pt, max 5 Knoten.
- Aufbau: Linien mit Trim-Path von links nach rechts (12–20 Frames, Ease-Out),
  Knoten poppen nacheinander im 6-Frame-Stagger, Labels 40–56 px.
- Kein Farbverlauf, keine Schatten, keine Icons mit Farbe.
- Bauanleitung: `04`, Comp 1.

## UI — UI-Mockup
- Dauer 2,0–4,0 s. Freigestelltes weißes Mockup, Radius 24 px, Schatten 0/30/60 bei 35 %.
- Beinhaltet genau EINE Interaktion: Cursor bewegt sich (8 Frames) → klickt → Zustand ändert sich.
- SFX: UI-Click −22 dB.
- Bauanleitung: `04`, Comp 2 und 3.

## DOODLE — Skizzen-Overlay
- Läuft über A-Roll. Weiße Handzeichnung, 8–12 fps gestept (jedes Bild 2–3× halten) für den Stop-Motion-Wiggle.
- 2–4 Elemente pro Aussage, Erscheinen 4–6 Frames pro Element, Stagger 6 Frames.
- Bibliothek: Kreis, Pfeil, Haken, Ausrufezeichen, Glühbirne, Dreieck, Wolke, Unterstreichung, Klammer, Pfeil-Serie.
- SFX: Papier-Swoosh −20 dB pro Element.

## SPLIT — Split-Screen
- Dauer 1,5–4,0 s. 2×2 oder 1×4, harte Kanten, Abstand 0–4 px (kein Weiß-Rahmen-Look).
- Jede Kachel ein eigener Shot mit eigener Bewegung. Einblenden in 6-Frame-Stagger.
- Regel: nur für Aufzählungen (4 Wege, 4 Tools, 4 Beispiele).

## GRID — Icon-Raster (Dot-Matrix)
- Dauer 1,5–3,0 s. 3×2 oder 4×2 Raster, Icons in Punktraster-Optik (Dither/Halftone), weiß auf schwarz.
- Icons erscheinen im 3-Frame-Stagger, jedes mit 2-Frame-Scale-Pop.
- Labels 32–40 px darunter, Großbuchstaben.

## IMPACT — Vollbild-Statement
- Dauer 0,8–1,5 s. Eine Zahl oder ein Beweis: "5.000 €", "112 Tage", "0 €".
- Zahl 400–560 px, optional Counter-Animation (0 → Zahl in 20 Frames, Ease-Out).
- Shake 2 px Amplitude über 3 Frames beim Erscheinen. Micro-Flash 12 % über 2 Frames.
- SFX: Sub-Thud −10 dB + kurzer Impact.

---

## Shot-Mischung pro 50-s-Video (Sollverteilung)

| Typ | Anzahl |
|---|---|
| A | 8–11 |
| CARD | 4–6 |
| TXT | laufend über A und B-Roll |
| MONO | 5–7 |
| NIGHT | 4–6 |
| GRAPH | 2–3 |
| UI | 1–2 |
| MASK | 1 |
| SPLIT | 0–1 |
| GRID | 1 |
| IMPACT | 1 |
| DOODLE | 0 (nur wenn du den 9:16-Look willst) |

Summe ergibt 26–34 visuelle Einheiten → passt zum Soll von 24–32 Schnitten.
