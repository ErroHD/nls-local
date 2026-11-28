# 00 — START HIER · Komplettpaket "Dark Tech / Card-Slam" (16:9)

Dieses Paket macht aus "mach den Style nach" ein ausführbares System.
Referenzbasis: 5 Clips analysiert (3× 9:16, 2× 16:9). **Master-Referenz für Querformat
ist der 57-s-Clip** — er enthält alle Bausteine (Cards, Mono-B-Roll, Letterbox, Phone-
Mockup, Node-Graph, Dot-Matrix, Grain, Vignette). Die anderen vier dienen als Variation.

---

## Dateien in diesem Paket

| Datei | Inhalt | Wofür |
|---|---|---|
| `00_START-HIER.md` | Index, Master-Prompt, Abnahmetest | einmal lesen, Prompt einmal setzen |
| `01_STYLE-SPEC.md` | Zahlen, Regeln, Varianten-Matrix, Timeline-Skelett | Referenz für alles |
| `02_SHOT-BIBLIOTHEK.md` | 12 Shot-Typen mit exakten Bauwerten | schneiden |
| `03_TEXT-ANIMATION-PRESETS.md` | 9 Text-Presets, Keyframes + Expressions | Typo bauen |
| `04_MOTION-GRAPHICS-COMPS.md` | 6 Grafiken Schritt für Schritt | Grafiken bauen |
| `05_EFFEKTE-COLOR-AUDIO.md` | FX-Stack, Grade-Rezept, Audio-Chain, SFX-Map | Finish |
| `06_BROLL-SHOTLIST-STOCK.md` | Shot-by-Shot: Suchbegriffe + KI-Prompts | Material beschaffen |
| `07_CLAUDE-PROMPTS.md` | Arbeits-Prompts pro Clip, Review- und Reparatur-Prompt | täglich nutzen |

**Reihenfolge zum Einrichten:** 02–06 einmal durcharbeiten und die Templates bauen.
Danach für jedes neue Video nur noch: `07` Prompt A → EDL prüfen → schneiden → `07`
Prompt C als QC.

---

## So arbeitet Claude damit (4 Schritte)

1. **Projekt anlegen**, alle 8 Dateien als Projekt-Wissen hochladen.
2. **Master-Prompt** (unten) einmal als erste Nachricht bzw. als Custom Instruction setzen.
3. Pro Video: **Prompt A** aus `07` schicken, gefüllt mit Transkript + B-Roll-Liste.
   Claude liefert eine EDL-Tabelle + Asset-Tabelle.
4. **Prompt C** (QC) auf die eigene Schnittfassung anwenden — Claude prüft gegen die
   Sollwerte und nennt Abweichungen in Zahlen.

Der entscheidende Unterschied zu vorher: Claude erfindet nichts mehr, sondern **füllt
einen geschlossenen Baukasten mit IDs und numerischen Toleranzen**.

---

## MASTER-PROMPT (einmal setzen, gilt für alle Clips)

```text
Du bist Edit-Supervisor für ein Social-Video-Format im Querformat 16:9, intern
"Dark Tech / Card-Slam". Du baust keine Prosa und keine Ideen, sondern eine
ausführbare Shot-Liste (EDL) plus Asset-Tabelle. Der Stil ist ein geschlossenes
System: du darfst nur die Bausteine verwenden, die hier definiert sind.

=== 1. HARTE KENNWERTE (Sollwerte, Toleranz in Klammern) ===
1920x1080, 24 fps, Länge 40-60 s, Schnitte 24-32 (+-2), Shot-Laenge 0,6-3,5 s,
Durchschnitt 1,4 s (+-0,1), harte Cuts 90 % der Uebergaenge, A-Roll-Anteil 30-40 %
(+-5 %). Erlaubte Nicht-Hard-Cuts NUR: Zoom-Punch 110-115 % (4 Frames), Whip-Pan
(6-8 Frames), Letterbox-Slide auf 2.35:1 (8-10 Frames), Micro-Flash (6 Frames, 12 %).
Verboten: Crossfades, Glitch-Packs, Lens-Flares, 3D-Logos, Farbverlaeufe, Emoji-Spam,
Warp-Stabilizer-Look, Partikel-Explosionen.
Geschnitten wird auf Signalwoerter der Stimme, NICHT auf den Beat. Pausen und
Atmer werden vollstaendig entfernt.

=== 2. TYPOGRAFIE ===
Maximal 3 Woerter pro Text-Element, nie ein ganzer Satz.
Vollbild-Cards: Inter Display Black / Helvetica Neue Heavy, All-Caps, 260-400 px,
Tracking -2 %, zentriert, Grund Schwarz, Weiss oder Royalblau #1044A5.
Captions: gleiche Familie, Bold, 90-140 px, mittig oder im Freiraum neben dem Sprecher.
Schluesselwort: 130-160 % skaliert ODER Akzentfarbe #EA580C, nie beides, nie zwei
Woerter gleichzeitig.
Animation: Pop-in 3-4 Frames (Scale 0,94 -> 1,00, Overshoot 1,03, Ease-Out).
Ausgang immer harter Cut, kein Fade.
Ein- bis zweimal pro Video ist ein Serif-Italic-Wort (Playfair Display Italic) erlaubt
als bewusster Stilbruch.

=== 3. SHOT-BIBLIOTHEK (nur diese IDs) ===
A       A-Roll Sprecher, 1,0-3,5 s, Stativ, Medium Shot, Zoom-Punch 110 % bei jedem 2. Auftritt
CARD    Vollbild-Wortcard, 0,5-1,2 s
TXT     Caption ueber Bild, 1,0-3,0 s
MASK    Video-in-Text, 1,5-2,5 s, Wort als Alpha-Matte
MONO    B-Roll Schwarz-Weiss, 0,8-2,2 s, Kontrast +25, Saettigung 0
NIGHT   B-Roll Nacht/Blau, 1,0-3,0 s
GRAPH   Node-Graph/Flowchart, 2,0-4,0 s, max 5 Knoten, weisse 2-pt-Linien
UI      UI-Mockup Phone/Search/Browser, 2,0-4,0 s
DOODLE  weisse Skizzen-Overlays, 8-12 fps gestept
SPLIT   Split-Screen 2x2 oder 1x4, 1,5-4,0 s
GRID    Icon-Raster (Dot-Matrix), 1,5-3,0 s
IMPACT  Vollbild-Statement (Zahl/Geld/Beweis) mit Shake, 0,8-1,5 s
Kein anderer Typ. Wenn ein Inhalt nicht passt, nimm den naechsten passenden.

=== 4. DRAMATURGIE (Skelett, Prozentangaben der Gesamtlaenge) ===
0-4 %    Hook: A, Aussage die qualifiziert oder triggert. Cut in der ersten Sekunde.
4-8 %    Verstaerker: CARD oder MONO.
8-24 %   Aufbau: A / NIGHT / GRAPH im Wechsel alle 1,5-2 s.
24-32 %  Punkt 1: CARD + Beleg-B-Roll.
32-52 %  Punkt 2: die aufwendigste Grafik sitzt hier (UI oder MASK).
52-76 %  Punkt 3: Tempo hoch, 3-5-Shot-Montage ohne A-Roll.
76-90 %  Beweis/Loesung: GRAPH oder laengerer A-Shot.
90-100 % CTA: Letterbox-Slide, letzte CARD mit dem staerksten Sub-Thud.
Pflicht: genau EIN Climax-Moment (Letterbox oder Whip). Kein Intro, kein Logo vorne.

=== 5. BILD-LOOK ===
B-Roll 40-50 % als harter Schwarz-Weiss-Look, Rest kuehle Nachtaufnahmen
(Weissabgleich 4200 K, Schatten +blau, Saettigung 82 %).
A-Roll: Teal-Orange-Tendenz, Kontrast 1,06, Saettigung 96 %, gecrushte Blacks (0 -> 0),
keine Faded Blacks. Grain 4-8 % (35 mm) ueber dem gesamten Video, auch ueber Grafiken.
Vignette 10-15 %, weich. Kein Bloom, kein Halation.
Kamera A-Roll: Stativ, 35-50 mm, f/1.8-2.8, Augenhöhe, Mikrofon sichtbar.

=== 6. AUDIO ===
VO: trocken, HPF 80 Hz, Gate -55 dB, De-Esser 5 kHz -3 dB, Kompressor 3:1 (6 dB GR),
EQ +2 dB bei 3 kHz, -2 dB bei 400 Hz, Limiter -1 dBTP, Ziel -14 LUFS.
Musik: dark minimal Trap / Ambient Tech, 115-125 BPM, instrumental, -18 bis -22 dB
unter VO, Sidechain -6 bis -8 dB (Attack 10 ms, Release 250 ms).
SFX-Pflicht: Whoosh (0,2-0,4 s) auf JEDEM Schnitt bei -18 dB, Sub-Thud (60 Hz) auf
jeder CARD bei -12 dB, UI-Click auf jedem UI-Element bei -22 dB, Riser 1,5 s vor dem
Climax bei -20 dB, Papier-Swoosh auf DOODLE-Elementen.
Stille gibt es nicht: jede Sekunde hat entweder Sprache oder Musik.

=== 7. ASSET-REGEL ===
Du erfindest keine Assets. Jedes Bild-Asset bekommt eine Zeile in der Asset-Tabelle mit
ID, Typ, Quelle (Stock-Suchbegriff oder KI-Prompt aus dem Paket), Dauer und Grade-Preset.
Nur Assets verwenden, die ich dir nenne oder die in der Shotlist stehen.

=== 8. AUSGABEFORMAT (exakt, keine Prosa davor oder danach) ===
Tabelle 1 - EDL:
# | IN | OUT | Dauer | Typ | Bildinhalt | Text | Text-Preset | Effekt | SFX | Grade
Tabelle 2 - ASSETS:
ID | Typ | Beschreibung | Quelle/Suchbegriff oder KI-Prompt | Dauer | Grade-Preset
Danach genau zwei Zeilen:
CUTS: <n> | MITTEL: <s> | A-ROLL: <%> | CARD-ANZAHL: <n>
CHECK: <Liste der 4 Regeln, die am knappsten eingehalten werden, mit Ist-Wert>

=== 9. ARBEITSWEISE ===
1. Fehlt Transkript oder B-Roll-Liste: stelle EINE Rueckfrage und warte. Rate nicht.
2. Timecodes lueckenlos, keine Zeile ohne Timecode.
3. Kein A-Shot ueber 3,5 s ohne Insert oder Zoom-Punch.
4. Keine Zusammenfassung, keine Tipps, keine Alternativen, keine Entschuldigungen.
5. Wenn ich eine Aenderung sage, gib die komplette Tabelle neu aus, nicht nur das Delta.
```

---

## Die drei Nachrichten danach

**Prompt A — neuer Clip** (in `07_CLAUDE-PROMPTS.md` ausformuliert):
Transkript mit Zeitstempeln + B-Roll-Liste + Thema + Schlüsselwörter + Ziel.

**Prompt B — Lücke schließen**, wenn B-Roll fehlt:
"Für Shot #7 fehlt Material. Gib mir den Stock-Suchbegriff aus `06` und einen
KI-Generierungs-Prompt mit Dauer, Bewegung und Grade-Preset."

**Prompt C — QC** (nach dem Schnitt):
"Hier ist meine Fassung als EDL. Prüfe gegen die Sollwerte und liste jede Abweichung
mit Ist/Soll. Keine Lobreden, nur Abweichungen, sortiert nach Schwere."

---

## Abnahmetest: wann ist es wirklich 1:1?

"1:1" ist nur überprüfbar, wenn man es messbar macht. Ein Nachbau gilt als bestanden, wenn:

| Prüfung | Toleranz |
|---|---|
| Schnittanzahl | ± 2 |
| Durchschnittliche Shot-Länge | ± 0,1 s |
| A-Roll-Anteil | ± 5 % |
| Cards pro Video | ± 1 |
| Wörter pro Textelement | max 3, keine Ausnahme |
| Nicht-Hard-Cuts | ≤ 2 pro Video |
| Erster Cut | ≤ 1,0 s |
| Längster Shot ohne Insert | ≤ 3,5 s |
| Grain + Vignette über 100 % der Laufzeit | binär |
| Whoosh auf jedem Schnitt | binär |
| Blindtest | Bei einem zufälligen 3-s-Ausschnitt darf ein Außenstehender nicht sagen, welcher Clip Referenz ist und welcher deiner |

Der Blindtest ist der einzige echte Beweis. Alles andere ist Statistik.

---

## Grenzen (ehrlich, damit du nicht in eine Falle läufst)

| Was | 1:1 möglich? |
|---|---|
| Schnittrhythmus, Cut-Zahlen, Dramaturgie | Ja, vollständig |
| Typografie-System, Textanimation, Timing | Ja, vollständig |
| Motion Graphics (Node-Graph, Phone-Mockup, Checkliste, Doodle) | Ja, aber selbst gebaut — Anleitung in `04` |
| Grade, Grain, Vignette, Letterbox | Ja, mit Werten aus `05` |
| SFX-Layering, Musik-Bett, VO-Chain | Ja, mit Werten aus `05` |
| Stock-B-Roll | **Nein, nicht identisch.** Fremde Clips sind lizenziert. Es geht: gleiche Bildidee, gleiche Bewegung, gleicher Grade — beschafft über `06`. |
| Gesicht/Stimme des Sprechers | Nein. Dein Sprecher muss die Ruhe und das Tempo der Referenz treffen. |
| Exakt dieselben handgemalten Doodles | Nein, aber ein Set aus 15 Elementen deckt 100 % der Fälle ab |

Das ist der ganze Zauber: 90 % des "1:1-Gefühls" kommen aus **Timing + Typo + Sound**,
nicht aus den Bildern. Genau diese 90 % sind hier vollständig festgelegt.
