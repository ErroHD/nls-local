# Ziel: Referenzen 1:1 (seit 7.11.2026, Auftrag des Nutzers)

Motion Graphics, Geschwindigkeiten, Untertitel und Sounds der Referenzvideos so genau
nachbauen, dass sie im Bildvergleich nicht zu unterscheiden sind. Erst wenn das sitzt:
**2 Storytelling + 2 Just Cut, davon 2 Hochformat und 2 Querformat** rendern und schicken.
Material: alles im Drive / in der Studio-Bibliothek, Stock von Pexels (4K, Hoch- und Querformat).
Keine Rückfragen an den Nutzer, volle Erlaubnis.

## Referenzen (C:\Users\ErroHD\Downloads)

| Kürzel | Datei | Was |
| --- | --- | --- |
| P1–P4 | preview-1…4.mp4 | Motion-Graphics-Vorlage, vier Textvarianten |
| L1–L3 | preview-1…3 (1).mp4 | Launch-Vorlage |
| K1–K4 | SnapTik 7703759827226430728, 7685482107677723922, 7704194801708600594, 7650887429414571285 | Kino-Storytelling: Wort-für-Wort-Untertitel, blaue Karten, Kapitelkarten |
| T1, T2 | SnapTik 7614891874532199694, 7682138111425400078 | Sound-Design-Vorbilder (SFX auf jeder Bewegung) |
| – | Essentials SFX Pack (→ Documents/Tiktok Videos/sfx-nls), Fonts-PDF, Safe Zones, Frame Overlays (Filmstreifen bleiben verboten, Eriks Regel) | |

## Ablauf

1. **Messen** (Workflow `learn-references-1zu1`): pro Referenz `docs/video-style/specs/<Kürzel>.md`
   mit Timings in ms, Easing, Farben (Hex), Schrift, Größen, Positionen, SFX-Onsets.
   Sound-Bibliothek: `specs/SFX-LIBRARY.md`. Zusammenführung: `SPEC-1zu1.md`.
2. **Nachbauen**: jede Referenz-Grafik als Szene in `worker/motion/scenes/`, Fixture rendern.
3. **Vergleichen**: Frame-Streifen eigener Render vs. Referenz an denselben Zeitpunkten
   (`syncsheet`-Methode); Abweichung Timing ≤ 1 Frame, Farbe ΔE klein, SFX-Onset ≤ 30 ms.
   Wiederholen, bis es passt.
4. **Sounds**: pro Bewegung der passende kurze Sound aus SFX-LIBRARY, leise unter der Stimme,
   keine Bass-Schläge, keine Musik. Mastering −14 LUFS, True Peak ≤ −1 dBTP.
5. **Finale**: 2 Storytelling + 2 Just Cut (2× Hoch, 2× Quer), jedes Video prüfen
   (Sync-Streifen, Länge = Stimme, Lautheit), dann schicken.

## Stand 7.11.2026, 17:10

- Behoben: veraltetes Transkript (falsche Untertitel, Grafiken neben dem Ton, abgeschnittenes
  Ende), Reste abgebrochener Renders, Unsinn in Eriks Einblendungen, Bass-Schläge.
- Untertitel: durchgehend Wort für Wort genau beim Sprechen (gemessen an K2: 0–100 ms).
- 17:18: Schritt 1 Messen fertig: `specs/P1–P4, L1–L3, K1–K4, T1, T2, SFX-LIBRARY.md`.
- 17:30: nach K1/K2 nachgebaut und per `tools/compare_strip.py` gegen K1 geprüft (deckungsgleich
  in Größe, Position, Farbe, harter Schnitt): Wortkarten (Verlauf hell unten links → #0048AE,
  Schrift 17–18 % H bei y 0,545, Wörter steigen 0,08/0,04 H easeOutQuart), Untertitel
  (Schlüsselwort je Phrase 100 ms vor dem Wort, gleitet 9 % W in 370 ms herein; kleine Wörter hart
  an), Kapitelkarte (0,72 s, 100 ms vor „Nummer“), Sounds (kurzer heller Whoosh 45 ms vor jeder
  zweiten Karte, kurzer Schlag `cut_hit_punch` nur bei großen Momenten; `Woosh.WAV` ist dumpf → raus).

## Nächste Schritte (Reihenfolge nach Wirkung)

1. `SPEC-1zu1.md` fertig zusammenführen (Workflow `learn-references-1zu1` erneut starten, die
   Messungen liegen schon vor).
2. K1/K2-Rest (17:35 schon drin: Betonungs-Strobe alle ~9 s mit Swish, weiße Wort-Blöcke beim
   Phrasenwechsel, Letterbox-Intro): Riesenwort 30–35 % H im freien Bildteil, Scramble-Zahl
   (Buchstaben würfeln, 530 ms bis fest), B-Roll-Takt 1,0–1,4 s (Eriks 2–3 s ist langsamer als die
   Referenzen), Querformat-Untertitel links-bündig im freien Bildteil (Zentrum 0,62 W / 0,45 H).
3. P1–P4 / L1–L3 (Motion-Design-Vorlagen): Schreibmaschine mit Ziffernrolle, Pixelraster-Übergang,
   3D-geneigte Eingabeleiste, Burst-Tippen (3 Zeichen pro Frame), Blasenreihe (Stagger 200 ms,
   Pop 233 ms expoOut). Je Effekt eine Szene + Fixture + Vergleichsstreifen.
4. T1/T2: SFX-Onsets 0–60 ms nach Bewegungsbeginn auf alle Szenen übertragen.
5. Finale: 2 Storytelling + 2 Just Cut (2× Hoch, 2× Quer), jedes mit Sync-Streifen,
   Länge ≥ Stimme, −14 LUFS prüfen, dann schicken.
