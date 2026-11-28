# NACHTRAG zur ANLEITUNG.md (Stand 22.11.2026)

`ANLEITUNG.md` liegt im Branch `ki-story` unter `ki-story/ANLEITUNG.md` und hat den Stand 21.11. Hier steht, was dort fehlt oder sich seitdem geändert hat. Grundlage sind die Dateien auf Eriks Mac.

## 1. Neu gebaute Videos (22.11., nach der Anleitung)
Abgelegt in `~/Downloads/4 Fertige KI-Story/2026-11-22/`:

| Datei | Audio | Format | Untertitel (laut ASS `s22_n*.ass`) |
|---|---|---|---|
| KI-Story_Audio4_9zu16.mp4 | 4 (Irene) | 9:16 | Barlow Condensed 58, Großbuchstaben, „2024“ ab 12,45 s |
| KI-Story_Audio6_1zu1.mp4 | 6 (Piero) | 1:1 | Poppins 46, „2024“ ganz am Anfang |
| KI-Story_Audio8_1zu1_Special.mp4 | 8 (Ralf Benz) | 1:1 | **Special:** Barlow Condensed 66 + K-Kasten |
| KI-Story_Audio3_9zu16.mp4 | 3 (Daniel) | 9:16 | Anton 54 |
| KI-Story_Audio5_1zu1.mp4 | 5 (Chris) | 1:1 | Barlow 58, „Online-Business-Bereich“ statt „Online-Wissensbereich“, „2024“ am Anfang |
| KI-Story_Audio10_9zu16_Special.mp4 | 10 (Clara) | 9:16 | **Special:** Anton 66 + K-Kasten (neue Variante) |

Die Tabelle in Abschnitt 7 der Anleitung bekommt also die Zeile:
`22.11. | 4, 6, 8, 3, 5, 10 | 9:16, 1:1, 1:1, 9:16, 1:1, 9:16 | Barlow / Poppins / Barlow-Special / Anton / Barlow / Anton-Special`.
Damit ist jedes Audio 1–10 mindestens einmal geschnitten. Audio 2 nur am 20.11.

Außerdem liegen in `Neuer Ordner/Vorschau zum Anschauen/` die Vorschauen `KI_mit_Umsatz.mp4`, `KI_ohne_Umsatz_1_Skyline.mp4`, `KI_ohne_Umsatz_2_Sonnenbrille.mp4` und `KI_ohne_Umsatz_3_Auto.mp4`. Das sind offenbar Varianten mit und ohne Umsatz-Clip. Erik hat dazu noch nichts entschieden, oder es ist hier nicht dokumentiert.

## 2. Abweichungen zwischen Regeln und vorhandenen Audios
- **„kostenlos“:** KI-Audio 5 und 6 sowie der Ralf-Test vom 13.11. sagen „kostenlose Anleitung“ bzw. „gibt es kostenlos“. Die Regel verbietet nur „verschenken“. „Kostenlos“ ist bisher nicht verboten, aber nah dran. Erik fragen.
- **KI-Audio 10 hat keinen CTA** (9 s, „Future-Millionär … Self-Made-Millionäre“), obwohl laut Regel jeder Text mit CTA endet.
- **„Schreibt / Kommentiert“** wird in KI-Audio 3, 7 und 9 so gesprochen. Im Untertitel steht „Schreib / Kommentiere“ (fix-Liste in `mkass.py`).
- **Whisper-Fehler** beim Transkribieren, zusätzlich zur Anleitung: „Staat“ → „Start“ (Audio 6), „lernte“ wird als „lente“ erkannt (Audio 8), „Self-Make“ → „Self-Made“ (Audio 10).
- **Erster langer Doku-Test (13.11., Ralf Benz, 44 s):** „Mit 800 Euro geliehen von seinem Vater …“. Der Text steht in `texte.md`, das Audio liegt nur in `6 Audios/ElevenLabs Erzaehlerstimmen/`. Daraus wurde das Storytelling-Format „800 Euro“ (`Vorschau zum Anschauen/Storytelling_800Euro_V1/V2.mp4`), keine KI-Story.

## 3. Clip-Katalog
- **`~/work/cat/jobs.txt` und `files.json` sind nicht auf dem Mac.** Sie lagen in der VM des KI-Story-Chats. Die Dateien in `katalog/` sind **rekonstruiert**:
  - Nummern und Dateinamen stammen aus den Beschriftungen der Kontaktbögen `cat_0–6.jpg`.
  - Die Pfade sind auf die Downloads-Struktur seit 20.11. umgestellt.
  - Alle 146 Clips (#0–#145) wurden wiedergefunden. Die Nummern stimmen mit allen Zuordnungen der Anleitung überein (z. B. #1 Monitor-Umsatz, #13 Headset, #14 Klassenraum, #53/#61/#121 Laptop, #69/#126 am Tisch).
  - Die Pfade in `jobs.txt` beginnen mit `~/Downloads/`. In der VM war es `~/mnt/Downloads/`. Bei Bedarf `fix_paths.py` aus der Anleitung laufen lassen.
- **Duplikate im Katalog:** #3 = #116 (gleiche Datei), #122 = #145 (IMG_4535 und Kopie), #65 ≈ #66 (IMG_4622 und Kopie). Nicht direkt hintereinander nehmen.
- **Nicht in der Sperrliste, aber nach den Regeln heikel:**
  - #18 „Alter Clip.MP4“: Club mit Lichtern und Menge → Regel „keine Club-/Party-Clips“.
  - #65 / #66: Rooftop-Lounge nachts mit Drinks → wirkt wie Party.
  - #134, #137, #141: weitere Talking-Heads (redet in die Kamera), wie die gesperrten #123/#133/#138/#140.
  - #96–#103, #105 (Screen-Recordings der TikTok-Kamera), #6, #15, #16, #106, #112, #115, #117, #118: Selfies → Regel „nur fremd gefilmt“.
- **Weitere Umsatz-Clips** (dürfen selbst gefilmt sein), falls #1 mal nicht passt: #4, #35, #51, #71, #73, #74, #78, #91, #94, #119, #125.

## 4. Ordner und Ablage
- In `~/Downloads` gibt es zusätzlich **`0 Claude Werkzeug (nicht loeschen)`**. Darin liegen das Whisper-Modell und die Wheels für die Untertitel sowie Sicherungen der Just-Cut-Engine. Der Ordner fehlt in der Struktur-Liste der Anleitung.
- Die Untertitel-Dateien jeder Runde liegen in `8 Arbeitsdateien …/_claude_tmp/`:
  - `sub_v1–5.ass` (19.11.)
  - `d4_sub_*.ass` / `d4b_sub_*.ass` (20.11.)
  - `s21_x/y/z.ass` (21.11.)
  - `s22_n1–n6.ass` (22.11.)
- Ordner `2026-11-19`: Die Dateinamen folgen noch dem alten Schema (`KI-Story_1_9zu16_16-17-18.mp4` …). Ab 20.11. gilt `KI-Story_Audio<Nr>_<Format>[_Special].mp4`.

## 5. Was fehlt und nur Erik bzw. der KI-Story-Chat liefern kann
- **ElevenLabs Voice-IDs** und die genauen Werte für Style, Speed und Speaker Boost (siehe `elevenlabs.md`).
- Das **Original `jobs.txt`** aus der VM, zum Abgleich mit der Rekonstruktion.
- Eriks Feedback zu den Videos vom 22.11. und zu „mit/ohne Umsatz“.

## 6. Gebaut, aber (noch) nicht hochgeladen
Bewusst nicht in diesem Branch, weil der Auftrag „nur kleine Dateien zum Format KI-Story, keine Videos“ war:

| Was | Wo auf dem Mac | Inhalt |
|---|---|---|
| Fertige KI-Story-Videos (17 Stück, 16.–22.11.) | `Downloads/4 Fertige KI-Story/<Datum>/` | MP4, 9–33 MB |
| Clip-Pool (146 Clips, ~7,3 GB Original) | `Downloads/Neuer Ordner`, `7 Rohclips`, `5 Grundvideos & Material` | MOV/MP4 |
| Doku-Vorläufer der KI-Story (13.–14.11.) | `Neuer Ordner/_claude_vorschau/doc`, `doc2`, `doc3` | `doc_ov.py`, `ov3.py`, Texte, Wort-Zeitstempel |
| KI-Prototypen (Schnitt + Overlays) | `Neuer Ordner/_claude_vorschau/ki2`, `ki3` | `cut.py`, `cutc.py`, `overlay*.py`, Schnittlisten |
| Untertitel aller Runden | `8 Arbeitsdateien …/_claude_tmp/*.ass` | 19 ASS-Dateien |
| Effekte-Baukasten (Storytelling + Just Cut) | `Neuer Ordner/_Effekte_Baukasten` | `overlay6.py`, `rchunk.py`, `mixd.py`, Configs, earshot-Sounds (WAV) |
| Just-Cut-Engine v3 | `0 Claude Werkzeug …/justcut_engine_v3.tar.gz` | `r5/*.py`, `*.sh`, ASR-Wörter, SFX |
| Storytelling-Pakete | `Neuer Ordner/_claude_vorschau/p13–p23, k24, m25, u23.tgz` | `cut_*/cfg_*/chunks_*.json` |
| ElevenLabs-Original-Downloads | `6 Audios/ElevenLabs Erzaehlerstimmen/` | 3 MP3, davon 1 doppelt (= KI-Audio 4) |

Der Code aus den Zeilen 3–8 ist zusammengesucht und kann in einem eigenen Schritt unter `ki-story/extra/` hochgeladen werden.
