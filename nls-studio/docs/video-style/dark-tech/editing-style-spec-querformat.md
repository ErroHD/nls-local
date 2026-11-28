# EDITING-STYLE-SPEC — "Dark Tech / Card-Slam" (Querformat 16:9)

Aus 5 Referenzvideos extrahiert. Kein Moodboard, sondern eine Baustellen-Anleitung:
jede Zahl ist ein Sollwert, den ein Cutter oder ein KI-Editor übernehmen kann.

---

## 1. STYLE-DNA — die 10 Regeln, die den Look ausmachen

1. **Ein Sprecher, fest auf Stativ.** Kein Handheld, nie. Brustbild/Medium Shot, 35–50 mm, f/1.8–2.8, SM7B oder Lav sichtbar. Der Sprecher ist der Anker, alles andere ist Zusatz.
2. **Zwei-Ebenen-Schnitt.** Es wechselt immer nur zwischen A-Roll (Sprecher) und Vollbild-Element (Text-Card, B-Roll, Grafik). Nie Bild-in-Bild-Klein-Klein, außer als bewusster Split.
3. **Cuts auf Betonung, nicht auf Beat.** Geschnitten wird auf Signalwörter der Stimme. Atempausen und Denkpausen werden komplett rausgezogen (Speech-Tightening). Das Tempo kommt aus der Sprache, nicht aus der Musik.
4. **Harte Cuts zu ~90 %.** Kein Crossfade, kein Zoom-Transition-Pack, kein Glitch-Overkill. Die einzigen erlaubten Nicht-Hard-Cuts: Zoom-Punch (110–115 %), Whip-Pan (6–8 Frames), Letterbox-Slide, seltener Micro-Flash.
5. **Text ist ein Shot, kein Untertitel.** Vollbild-Wortcards (1–3 Wörter, riesig, All-Caps) sind eigenständige Bilder mit eigener Dauer von 0,5–1,2 s. Sie unterbrechen den Sprecher, sie begleiten ihn nicht.
6. **1–3 Wörter gleichzeitig.** Immer. Nie ein ganzer Satz als Untertitel. Das Schlüsselwort wird 130–160 % skaliert oder in Akzentfarbe gesetzt.
7. **Pop-in statt Fade.** Text erscheint in 3–4 Frames: Scale 0,94 → 1,00 mit Overshoot auf 1,03, Ease-Out. Ausgang ist ein harter Cut, kein Ausblenden.
8. **B-Roll ist entweder monochrom oder Nacht-Blau.** Etwa 40–50 % des B-Rolls läuft als harter Schwarz-Weiß-Look (High Contrast), der Rest als kühle Nachtaufnahme mit gedämpften Mitten. Farbige B-Roll gibt es praktisch nicht.
9. **Grafiken sind weiß, dünn, technisch.** Node-Graphs, Flowcharts, iPhone-Mockups, Häkchen-Listen, Doodle-Skizzen, Dot-Matrix-Icons. Auf Schwarz, Weiß oder Royalblau. Keine 3D-Explosionen, keine Farbverläufe, kein Corporate-Blau-Glow.
10. **Sound klebt am Bild.** Jeder Schnitt hat einen Whoosh, jede Text-Card einen tiefen Sub-Thud, jedes UI-Element einen Click. Musik ist dunkler Minimal-Trap/Ambient bei 115–125 BPM und liegt deutlich unter der Stimme.

---

## 2. FORMAT & GRUNDWERTE (16:9)

| Parameter | Sollwert |
|---|---|
| Auflösung | 1920 × 1080, 24 oder 25 fps |
| Länge | 40–60 s (Sweetspot 48–55 s) |
| Schnitte gesamt | 24–32 |
| Shot-Länge | 0,6–3,5 s, Durchschnitt 1,4 s |
| A-Roll maximal am Stück | 3,5 s, danach Insert oder Zoom-Punch |
| Vollbild-Textcard | 0,5–1,2 s pro Karte |
| Musik | 115–125 BPM, −18 bis −22 dB unter VO, Sidechain −6 bis −8 dB |
| VO | trocken, komprimiert, −14 LUFS integriert, True Peak −1 dBTP |
| Grain | 4–8 % Opacity, 35-mm-Korn, über allem |
| Vignette | 10–15 %, weich |
| Schwarzpunkt | gecrusht (0 → 0), keine Faded Blacks |
| Safe Area | 120 px seitlich, 100 px oben/unten (bei TikTok-Upload unten 220 px freihalten) |

---

## 3. BAUSTEINE-BIBLIOTHEK — nur diese Shot-Typen sind erlaubt

Jeder Shot im Video muss einer dieser 10 Typen sein. Das ist die wichtigste Regel gegen
"Claude erfindet irgendwas".

| ID | Typ | Dauer | Rezept |
|---|---|---|---|
| `A` | A-Roll Sprecher | 1,0–3,5 s | Stativ, Medium Shot. Bei jedem 2. Auftritt Zoom-Punch 110 %. |
| `CARD` | Vollbild-Wortcard | 0,5–1,2 s | 1–3 Wörter, All-Caps, 260–400 px, zentriert. Grund: Schwarz, Weiß oder Royalblau `#1044A5`. Pop-in 3 Frames + Sub-Thud. |
| `TXT` | Caption über Bild | 1,0–3,0 s | Bold Grotesk 90–140 px, mittig oder neben dem Sprecher im Freiraum. Weiß, Schlüsselwort Akzent. |
| `MASK` | Video-in-Text | 1,5–2,5 s | Wort als Alpha-Matte, dahinter B-Roll (Wolken, Geld, Stadt). Wort 500–700 px. |
| `MONO` | B-Roll Schwarz-Weiß | 0,8–2,2 s | High-Contrast-Mono, Kontrast +25, Sättigung 0, Grain drauf. |
| `NIGHT` | B-Roll Nacht/Blau | 1,0–3,0 s | Kühle Schatten, gedämpfte Mitten, langsamer Push-in. |
| `GRAPH` | Node-Graph / Flowchart | 2,0–4,0 s | Weiße 2-pt-Linien auf Schwarz, Trim-Path von links nach rechts, Knoten poppen nacheinander. Max. 5 Knoten. |
| `UI` | UI-Mockup (Phone/Search/Browser) | 2,0–4,0 s | Weißes, freigestelltes Mockup, 24 px Radius, weicher Schatten, Klick-Animation + Click-SFX. |
| `DOODLE` | Skizzen-Overlay | laufend | Weiße Handzeichnung, 8–12 fps gestept (Stop-Motion-Wiggle), 2–4 Elemente pro Aussage. |
| `SPLIT` | Split-Screen | 1,5–4,0 s | 2×2 oder 1×4, harte Kanten, kein Abstand oder 4 px. Jede Kachel ein eigener Mini-Shot. |

**Verboten:** Crossfades, Zoom-Blur-Transition-Packs, Lens-Flares, Glitch-Packs, Farbverläufe, Emoji-Spam, rotierende 3D-Logos, Warp-Stabilizer-Look, aufwendige Partikel.

---

## 4. TIMELINE-TEMPLATE (Skelett für 50 s)

Das ist die Dramaturgie, in die jeder neue Clip gegossen wird:

| Zeit | Block | Inhalt | Shot-Typen |
|---|---|---|---|
| 0:00–0:02 | Hook | Aussage, die qualifiziert oder triggert. Kein Intro, kein Logo. | `A` |
| 0:02–0:04 | Hook-Verstärker | 1–2 Cards oder Mono-B-Roll | `CARD` `MONO` |
| 0:04–0:12 | Aufbau | Wechsel A ↔ B-Roll/Grafik alle 1,5–2 s | `A` `NIGHT` `GRAPH` |
| 0:12–0:16 | Listenpunkt 1 | Card + Beleg-B-Roll | `CARD` `MONO` `TXT` |
| 0:16–0:26 | Listenpunkt 2 | Hier darf die aufwendigste Grafik sitzen (`UI` oder `MASK`) | `A` `UI` `MASK` |
| 0:26–0:38 | Listenpunkt 3 | Tempo hoch: 3-Shot-Montage ohne A-Roll | `MONO` `NIGHT` `CARD` `SPLIT` |
| 0:38–0:45 | Beweis/Lösung | Graph oder Flowchart, ruhiger, längerer Shot | `GRAPH` `A` |
| 0:45–0:50 | CTA | Letterbox-Slide auf 2.35:1, Sprecher, letzte Card | `A` `CARD` |

**Pflicht-Momente:**
- In der ersten Sekunde passiert ein Cut (kein Standbild-Intro).
- Genau ein "Climax-Moment" mit Letterbox-Slide (8–10 Frames) oder Whip-Pan.
- Die letzte Card ist die CTA-Card, 1,0 s, mit dem stärksten Sub-Thud.

---

## 5. TYPOGRAFIE-SYSTEM

- **Display / Cards:** Inter Display Black, Helvetica Neue Heavy oder Montserrat ExtraBold. All-Caps, Tracking −2 %.
- **Kontrast-Akzent (sparsam, 1–2× pro Video):** eine Serif-Kursive (Playfair Display Italic / Baskerville Italic) für ein einzelnes Wort. Bricht das System bewusst.
- **Captions:** dasselbe Grotesk, Bold, nicht All-Caps.
- **Farben:** Weiß `#FFFFFF`, Schwarz `#000000`, Royalblau `#1044A5`, Signal-Orange `#EA580C` nur für Warn-/Zahlwörter.
- **Skalierung im Satz:** Grundgröße 100 %, Schlüsselwort 130–160 %, nie zwei Wörter gleichzeitig betont.

---

## 6. ASSET-EINKAUFSLISTE (ohne das wird es nie 1:1)

Was du physisch brauchst, bevor irgendein Prompt funktioniert:

- **Fonts:** Inter / Helvetica Neue (Display + Bold) + eine Serif-Italic.
- **SFX-Pack:** Whoosh (kurz, 0,2–0,4 s), Sub-Thud/Impact, UI-Click, Riser (nur für Climax), Papier-Swoosh für Doodles.
- **Musik:** 3–5 Tracks dunkler Minimal-Trap/Ambient, 115–125 BPM, instrumental, ohne Vocals.
- **LUT/Grade:** ein Teal-Orange-A-Roll-Look + ein Schwarz-Weiß-Preset (Kontrast +25).
- **Overlays:** 35-mm-Korn-Loop, Vignette-PNG.
- **Templates:** 1× Word-Card-Comp, 1× Node-Graph-Comp, 1× Phone-Mockup-Comp, 1× Doodle-Library, 1× Caption-Preset in Resolve/Premiere/AE/CapCut.
- **B-Roll-Vorrat:** je 10 Clips Nacht-Stadt, Hände/Laptop, Monochrom-Menschen, Abstrakt/Chrome.
- **A-Roll-Setup:** Stativ, 35–50 mm, Shure SM7B + Lav, kühles Kantenlicht hinten, warmer Key vorne.

---

## 7. WARUM CLAUDE ES NICHT CHECKT — und der Fix

Drei Ursachen, alle lösbar:

1. **Zu wenig Zahlen.** "Moderner, schneller Schnittstil" ist für ein Modell bedeutungslos. "1,4 s Durchschnitt, 24–32 Cuts, harte Cuts zu 90 %" ist ausführbar.
2. **Keine geschlossene Bausteinliste.** Ohne erlaubte Shot-Typen erfindet das Modell permanente neue Ideen. Mit IDs (`A`, `CARD`, `GRAPH` …) wird die Ausgabe prüfbar.
3. **Ausgabeformat fehlt.** Ohne festes Tabellen-/JSON-Schema kommt Prosa zurück, die man nicht schneiden kann.

Deshalb: **Master-Prompt (Abschnitt 8) einmal als Projekt-Kontext setzen**, dann für jeden neuen Clip nur **Prompt 2 (Abschnitt 9)** mit Transkript + B-Roll-Liste schicken. Nie beides vermischen, nie "mach es wie das Video" ohne Spec.

**Wichtig:** Claude kann Video nicht ansehen. Gib ihm deshalb immer:
- das **Transkript mit Zeitstempeln** (Whisper/YouTube-Export),
- die **Liste der vorhandenen B-Roll-Dateien** (Dateiname + 3 Wörter Inhalt),
- diesen Spec-Text als Kontext.

---

## 8. MASTER-PROMPT (einmal einfügen, gilt für alle Clips)

```text
Du bist ein Senior-Editor und Edit-Supervisor für Social-Video im Querformat 16:9.
Deine einzige Aufgabe: aus einem Transkript eine präzise Shot-Liste (EDL) bauen.

=== STIL-SPEC (verbindlich, nicht interpretieren, nicht erweitern) ===
Format 1920x1080, 24 fps, Länge 40-60 s, 24-32 Schnitte, Shot-Länge 0,6-3,5 s,
Durchschnitt 1,4 s. Harte Cuts zu 90 %. Erlaubte Nicht-Hard-Cuts nur:
Zoom-Punch 110-115 % (4 Frames), Whip-Pan (6-8 Frames), Letterbox-Slide auf 2.35:1
(8-10 Frames), Micro-Flash. Verboten: Crossfades, Glitch-Packs, Lens-Flares,
3D-Logos, Farbverläufe, Emoji-Spam.

Geschnitten wird auf Signalwörter der Stimme, nicht auf den Beat.
Pausen werden komplett entfernt.

Typografie: 1-3 Wörter gleichzeitig, Bold Grotesk (Inter/Helvetica) All-Caps für
Vollbild-Cards (260-400 px), Captions 90-140 px. Schlüsselwort 130-160 % skaliert
oder in Akzentfarbe. Pop-in 3-4 Frames: Scale 0,94 -> 1,00, Overshoot 1,03, Ease-Out.
Kein Fade-Out, Ausgang ist harter Cut. Farben: Weiss #FFFFFF, Royalblau #1044A5,
Signal-Orange #EA580C nur für Warnungen/Zahlen.

B-Roll: 40-50 % harter Schwarz-Weiss-Look (Kontrast +25, Saettigung 0), Rest kuehle
Nachtaufnahmen. Grain 4-8 %, Vignette 10-15 %, gecrushte Blacks.

Audio: VO trocken/komprimiert. Musik 115-125 BPM, -18 bis -22 dB unter VO,
Sidechain -6 bis -8 dB. Jeder Schnitt bekommt einen Whoosh (0,2-0,4 s), jede
Text-Card einen Sub-Thud, jedes UI-Element einen Click.

=== ERLAUBTE SHOT-TYPEN (nur diese, keine neuen) ===
A = A-Roll Sprecher (1,0-3,5 s, Zoom-Punch 110 % bei jedem 2. Auftritt)
CARD = Vollbild-Wortcard (0,5-1,2 s, 1-3 Woerter, All-Caps)
TXT = Caption ueber Bild (1,0-3,0 s)
MASK = Video-in-Text (1,5-2,5 s, Wort als Alpha-Matte)
MONO = B-Roll Schwarz-Weiss (0,8-2,2 s)
NIGHT = B-Roll Nacht/Blau (1,0-3,0 s)
GRAPH = Node-Graph/Flowchart (2,0-4,0 s, max 5 Knoten, weisse 2-pt-Linien)
UI = UI-Mockup Phone/Search/Browser (2,0-4,0 s)
DOODLE = weisse Skizzen-Overlays, 8-12 fps gestept
SPLIT = Split-Screen 2x2 oder 1x4 (1,5-4,0 s)

=== DRAMATURGIE-SKELETT ===
0:00-0:02 Hook (A) -> 0:02-0:04 Verstaerker (CARD/MONO) -> 0:04-0:12 Aufbau
(A/NIGHT/GRAPH im Wechsel alle 1,5-2 s) -> 0:12-0:16 Listenpunkt 1 ->
0:16-0:26 Listenpunkt 2 mit der aufwendigsten Grafik -> 0:26-0:38 Listenpunkt 3,
Tempo hoch, 3-Shot-Montage ohne A-Roll -> 0:38-0:45 Beweis/Graph ->
0:45-0:50 CTA mit Letterbox-Slide.
Pflicht: Cut in der ersten Sekunde. Genau ein Climax-Moment. Letzte Card ist CTA.

=== AUSGABEFORMAT (exakt so, keine Prosa, keine Erklaerung) ===
Eine Tabelle, eine Zeile pro Shot, Spalten:
# | IN | OUT | Dauer | Typ | Bildinhalt | Text auf dem Bild | Text-Animation |
Kamera/Effekt | SFX | Musik-Hinweis

Danach drei Zeilen:
CUTS: <Anzahl> | MITTEL: <Durchschnittsdauer> | A-ROLL-ANTEIL: <Prozent>

=== HARTE REGELN ===
1. Nur Typen aus der Liste. Wenn ein Inhalt keinen Typ hat, nimm den naechsten passenden.
2. Keine Zeile ohne Timecode. Timecodes lueckenlos aneinander.
3. Kein Shot laenger als 3,5 s ohne Insert oder Zoom-Punch.
4. Maximal 3 Woerter pro Text-Element.
5. Wenn ich B-Roll-Dateien nenne, verwendest du ausschliesslich diese.
6. Wenn eine Angabe fehlt, frage EINE Rueckfrage und warte. Nicht raten.
7. Keine Zusammenfassung, keine Tipps, keine Alternativen. Nur die Tabelle.
```

---

## 9. PROMPT 2 — pro Clip (das schickst du jedes Mal)

```text
Baue die EDL nach der Stil-Spec.

TRANSKRIPT (Zeitstempel, Wortlaut):
<hier einfuegen>

VORHANDENE B-ROLL:
<dateiname1.mp4 - nacht stadt regen>
<dateiname2.mp4 - haende tippen laptop>
<dateiname3.mp4 - publikum menge mono>
...

PROJEKT: <Thema in einem Satz>
SCHLUESSELWOERTER (muessen als CARD auftauchen): <wort1, wort2, wort3>
ZIEL: <Aufmerksamkeit | Verkauf | Autoritaet>
```

---

## 10. QC-CHECKLISTE (bevor du exportierst)

1. Erster Cut bei ≤ 1,0 s?
2. Kein Shot über 3,5 s ohne Insert?
3. Jede Card ≤ 3 Wörter?
4. Nie zwei Wörter gleichzeitig betont?
5. Alle Cuts auf einem Wortanfang, kein Cut mitten ins Wort?
6. Jeder Schnitt hat einen Whoosh, jede Card einen Thud?
7. B-Roll-Anteil mono/night zwischen 40 und 60 %?
8. Genau ein Climax-Moment (Letterbox oder Whip)?
9. Grain + Vignette über dem ganzen Video, auch über den Grafiken?
10. Musik im Refrain-Bereich nicht lauter als im Rest?

---

## 11. GRENZEN VON "1:1"

Ehrlich gesagt: per Prompt bekommst du **Struktur, Rhythmus, Typo-System, Grade und
Sound-Logik** zu 100 % nachgebaut. Nicht per Prompt bekommst du:

- **exakt dieselben Motion-Graphics** (Node-Graph, Phone-Mockup, Doodle-Set) — die
  sind handgebaute Comps, die man einmal in After Effects/Resolve baut und dann wiederverwendet.
- **denselben Look der Referenz** ohne LUT und gleiches Licht/Objektiv.
- **den Sprecher-Anteil** — der Stil lebt zu 50 % von einem ruhigen, trockenen Vortrag.

Der schnellste Weg zu echtem 1:1: die 5 Templates aus Abschnitt 6 einmal bauen,
danach ist jedes neue Video in 30–45 Minuten geschnitten.
