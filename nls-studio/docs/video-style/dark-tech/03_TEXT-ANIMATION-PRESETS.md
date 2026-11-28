# 03 — TEXT-ANIMATION-PRESETS (9 Presets, exakte Werte)

Alles für 1920 × 1080, 24 fps. Nachbaubar in After Effects, DaVinci Resolve (Fusion),
Premiere (Essential Graphics) oder CapCut (Keyframes). Werte sind identisch.

---

## Grundsatz
Kein Fade. Kein Bounce-Ease. Kein Typewriter. Kein Zeichen-für-Zeichen-Reveal.
Der Style ist **hart, schnell, trocken**: Element erscheint in 3–4 Frames und steht.

---

## P1 — `CARD_SLAM` (Vollbild-Wortcard)
| Eigenschaft | Wert |
|---|---|
| Scale | Frame 0: 94 % → Frame 3: 103 % → Frame 4: 100 % |
| Opacity | 0 → 100 in 2 Frames (linear) |
| Position | 0 Offset, zentriert |
| Ease | Ease-Out (Schnellstart, sanftes Landen) |
| Ausgang | harter Cut, kein Fade |
| Dauer | 0,5–1,2 s |
| SFX | Sub-Thud 60 Hz, −12 dB |

CapCut-Äquivalent: Scale-Keyframes 94/103/100 auf 0/3/4 Frames, Curve „Ease Out".

---

## P2 — `WORD_POP` (Captions)
| Eigenschaft | Wert |
|---|---|
| Scale | 0 → 100 % in 3 Frames, Overshoot 104 % bei Frame 2 |
| Position Y | +8 px → 0 in 3 Frames |
| Ausgang | harter Cut beim nächsten Wort |
| Gruppierung | 1–3 Wörter, nie mehr |
| Highlight | Schlüsselwort 135 % + Farbe `#EA580C` |

---

## P3 — `MASK_REVEAL` (Video-in-Text)
| Eigenschaft | Wert |
|---|---|
| Technik | Textebene als Alpha-Matte, B-Roll darunter |
| Reveal | Sweep-Maske von links, 6 Frames, Ease-In-Out, 45° Neigung optional |
| Matte | Expansion +2 px, Feather 0, Motion Blur an |
| Haltezeit | 4–6 Frames nach Reveal, dann Cut |
| Dauer | 1,5–2,5 s |
| SFX | Riser −22 dB 0,8 s + Whoosh am Cut |

---

## P4 — `SLIDE_UP` (Card- oder Panel-Einblendung)
| Eigenschaft | Wert |
|---|---|
| Position Y | +60 px → 0 in 8 Frames |
| Opacity | 0 → 100 in 4 Frames |
| Ease | cubic-bezier(.2, .9, .15, 1) |
| Nutzung | UI-Panels, Listen, Checklisten |

---

## P5 — `TRACK_IN` (Wort dehnt sich)
| Eigenschaft | Wert |
|---|---|
| Tracking | 40 → 0 in 10 Frames |
| Scale | 100 % konstant |
| Nutzung | maximal 1× pro Video, für einen starken Begriff |
| Ease | Ease-Out |

---

## P6 — `SERIF_ACCENT` (Stilbruch)
| Eigenschaft | Wert |
|---|---|
| Font | Playfair Display Italic / Baskerville Italic, 220–260 px |
| Animation | wie `CARD_SLAM`, aber 5 statt 3 Frames |
| Nutzung | 1–2× pro Video, ein einzelnes Wort ("oder Talent.", "schauen") |
| Kombination | nie mit Orange im selben Shot |

---

## P7 — `LINE_DRAW` (Linien, Graphen, Unterstreichungen)
| Eigenschaft | Wert |
|---|---|
| Technik | Trim Path Start 0 → Ende 0 → 100 % |
| Dauer | 12–20 Frames je Linie |
| Ease | Ease-Out |
| Stagger | 6 Frames zwischen Knoten |
| Strich | 2 pt, rund, weiß, kein Glow |
| SFX | leiser Tick −26 dB pro Knoten (optional) |

---

## P8 — `COUNTER` (Zahlen hochzählen)
| Eigenschaft | Wert |
|---|---|
| Von 0 auf Zielwert | 20 Frames, Ease-Out |
| Font | gleiche Family, Tabular Figures (Ziffern springen nicht) |
| Suffix | "€", "%", "x" kleiner (60 % der Zahlengröße) |
| Ende | 4 Frames Standbild, dann Cut |
| SFX | Sub-Thud beim Endwert |

AE-Expression für einen echten Counter (Text-Layer, Source Text):
```javascript
n = Math.round(linear(time, 0, 20/24, 0, 5000));  // 0 → 5000 in 20 Frames
n.toLocaleString('de-DE') + " €"
```

---

## P9 — `CARD_STACK` (mehrere Cards hintereinander)
| Eigenschaft | Wert |
|---|---|
| Rhythmus | jede Card 0,6–0,8 s, jeweils auf einem Wortanfang |
| Abstand | 0 Frames — Card endet, nächste beginnt sofort |
| Wechsel | Grund wechselt (schwarz → blau → weiß), nie gleiche Farbe 2× |
| Maximum | 4 Cards am Stück, dann ein Bild-Shot |
| Nutzung | Aufzählungen, "WAS ICH / DIE NÄCHSTEN / LEBENS / VERÄNDERN" |

---

## Typo-Feinschliff (was den Look zu 95 % ausmacht)

1. **Optischer Rand:** Bei All-Caps das linke "W" und rechte "T" leicht nach innen ziehen
   (Tracking −2 %, zusätzlich manuelle Kerning-Korrektur an 2–3 Stellen).
2. **Immer zentriert auf 48 % Höhe**, nicht 50 % — wirkt im 16:9 ruhiger.
3. **Nie reines Weiß auf hellem Bild:** dann Grund-Karte `#0E0E10` mit 85 % Opacity, Radius 24 px, Padding 40/24 px.
4. **Zeilenabstand** 0,92 bei zweizeiligen Cards.
5. **Kein Text über 2 Zeilen.** Wenn es nicht passt, ist es zu viel Text.
6. **Zahlen immer mit Tausenderpunkt** (de-DE): 10.000 €, nicht 10000 €.
