# 01 — STYLE-SPEC (Zahlen und Regeln)

---

## 1. Grundwerte

| Parameter | 16:9 (dein Format) | 9:16 (Referenz, zum Vergleich) |
|---|---|---|
| Auflösung | 1920 × 1080 | 1080 × 1920 |
| fps | 24 (alternativ 25) | 24 / 30 |
| Länge | 40–60 s, Sweetspot 48–55 s | 36–58 s |
| Schnitte | 24–32 | 18–32 |
| Shot-Länge | 0,6–3,5 s, Ø 1,4 s | 1,0–2,5 s |
| Card-Größe | 260–400 px | 140–220 px |
| Caption-Größe | 90–140 px | 60–84 px |
| Safe Area | 120 px seitlich, 100 px oben/unten | oben 180 px, unten 320 px (UI) |

---

## 2. Die 10 Regeln

1. **Ein Sprecher, fest auf Stativ.** Kein Handheld. 35–50 mm, f/1.8–2.8. Mikrofon sichtbar.
2. **Zwei-Ebenen-Schnitt:** A-Roll ↔ Vollbild-Element. Nie Bild-in-Bild-Klein-Klein.
3. **Cuts auf Betonung, nicht auf Beat.** Pausen komplett entfernen (Speech-Tightening).
4. **Harte Cuts zu 90 %.** Erlaubte Ausnahmen: Zoom-Punch, Whip-Pan, Letterbox-Slide, Micro-Flash.
5. **Text ist ein Shot, kein Untertitel.** Vollbild-Wortcards 0,5–1,2 s sind eigenständige Bilder.
6. **1–3 Wörter gleichzeitig.** Schlüsselwort 130–160 % oder Akzentfarbe.
7. **Pop-in statt Fade.** 3–4 Frames, Overshoot 1,03, harter Ausgang.
8. **B-Roll monochrom oder Nacht-Blau.** 40–50 % harter Schwarz-Weiß-Look.
9. **Grafiken weiß, dünn, technisch.** Node-Graphs, Mockups, Listen, Doodles. Kein Glow.
10. **Sound klebt am Bild.** Whoosh auf jedem Schnitt, Thud auf jeder Card, Click auf jedem UI.

---

## 3. Farbpalette

| Rolle | Hex | Einsatz |
|---|---|---|
| Text primär | `#FFFFFF` | Cards, Captions |
| Grund dunkel | `#000000` | Cards, Grafikhintergrund |
| Karten-Grund | `#0E0E10` | Cards statt Reinweiß, wenn Bild zu hell ist |
| Royalblau | `#1044A5` | Card-Grund, 2–3× pro Video |
| Signal-Orange | `#EA580C` | Zahlen, Warnungen, ein Schlüsselwort |
| Text auf Weiß | `#000000` | Kontrast-Cards |
| Soft-Blue | `#558ECF` | Alternative zu Royalblau in hellen Cards |

Nie mehr als zwei Akzentfarben pro Video. Nie ein Verlauf als Fläche.

---

## 4. Varianten-Matrix (welcher Referenzclip welchen Block nutzt)

| Element | 57-s-16:9 | 52-s-16:9 | 48-s-9:16 | 36-s-9:16 | 58-s-9:16 |
|---|---|---|---|---|---|
| Vollbild-Wortcards | ja | ja, dominant | ja | ja | selten |
| Video-in-Text (MASK) | nein | ja ("FREIHEIT") | ja ("10.000 €") | nein | nein |
| Schwarz-Weiß-B-Roll | ja, ~40 % | ja, ~45 % | nein | nein | nein |
| Node-Graph / Flowchart | ja | ja | ja | nein | nein |
| UI-Mockup (Phone) | ja | ja | ja | nein | nein |
| Doodle-Overlays | nein | nein | nein | ja, dominant | nein |
| Dot-Matrix / Icon-Grid | ja | nein | nein | nein | nein |
| Split-Screen 2×2 | nein | ja (Kacheln) | ja (4er) | nein | nein |
| Letterbox-Slide | ja (Climax) | nein | nein | nein | nein |
| Grain + Vignette | ja | ja | nein (clean) | nein (clean) | nein (clean) |
| Serif-Italic-Akzent | nein | ja | nein | ja | ja |
| Cards mit Akzentfarbe | nein | Blau | Weiß | Terrakotta | Orange |

**Deine Wahl für Querformat:** Spalte 1 als Basis (Technik-Look, Grain, Letterbox),
Spalte 2 als Dramaturgie-Vorbild (Cards + Mask + Serif-Akzent). Das ergibt den
komplettesten 16:9-Look.

---

## 5. Timeline-Skelett (50 s)

| Zeit | Block | Shot-Typen | Pflicht |
|---|---|---|---|
| 0,0–2,0 | Hook | A | Cut in der ersten Sekunde |
| 2,0–4,0 | Verstärker | CARD, MONO | Eine Card mit dem Reizwort |
| 4,0–12,0 | Aufbau | A, NIGHT, GRAPH (Wechsel alle 1,5–2 s) | 4–6 Cuts |
| 12,0–16,0 | Punkt 1 | CARD, MONO, TXT | Card + Beleg |
| 16,0–26,0 | Punkt 2 | A, UI, MASK | Aufwendigste Grafik hier |
| 26,0–38,0 | Punkt 3 | MONO, NIGHT, CARD, SPLIT | 3–5-Shot-Montage ohne A-Roll |
| 38,0–45,0 | Beweis | GRAPH, A | Ruhiger, längerer Graph |
| 45,0–50,0 | CTA | A, CARD | Letterbox-Slide, stärkster Thud |

---

## 6. Rhythmus-Regeln (die wichtigsten, weil sie 1:1 am meisten bewirken)

- **Nie zwei Cards hintereinander.** Immer ein A- oder B-Roll-Shot dazwischen.
- **Nie zwei gleichartige B-Roll-Shots hintereinander** (mono → night → mono).
- **Nach jedem 3. harten Cut** ein Element mit Bewegung (Zoom-Punch, Whip, Letterbox).
- **Der längste Shot eines Videos ist ein Graph oder ein A-Roll mit CTA** — nie B-Roll.
- **Jede Card sitzt auf einem Wortanfang**, nie mitten ins Wort.
- **Nach einer Card folgt ein Cut innerhalb von maximal 0,4 s** — kein Nachhall.
- **Die letzten 2 s haben keinen Sprecher mehr**, nur CTA-Card + Musik-Auslauf.

---

## 7. Export

H.264, 1080p, 24 fps, VBR 2-Pass 20–25 Mbps, AAC 320 kbps, Farbraum Rec.709 getaggt,
Loudness −14 LUFS / −1 dBTP. Kein Deinterlace, kein „für Web optimieren".
