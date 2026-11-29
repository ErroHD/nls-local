---
name: nls-variation
description: Baut einen neuen Look in NLS Local ein (Untertitel-Stil, Grafik-Design, Farben/Schriften, Übergang, Szene), aus einem TikTok-/Instagram-Link, einem Video oder Screenshot im Chat, einer Sprachnachricht oder einer Beschreibung wie "die Untertitel sind zu groß" oder "so wie in dieser Referenz". Benutzen, wenn der Kunde einen eigenen Look, mehr Abwechslung oder eine Änderung am Aussehen will.
---

# Eigene Variation bauen

Der Kunde kennt sich nicht aus. Rede mit ihm wie in `CLAUDE.md` Abschnitt 0: kurze Sätze, keine Fachwörter. Die
Technik unten ist nur für dich.

## 0. Ohne Vorlage: selbst erfinden (Pflicht alle 5 Videos)

Auch ohne Wunsch des Kunden erfindest du regelmäßig etwas Neues: wenn `~/NLS/variation.json` `neuer_look_faellig: true`
zeigt und immer, wenn der Kunde sagt, die Videos sähen gleich aus. Die genaue Reihenfolge (Grafik-Design → Dichte-Kurve
→ Untertitel-Look → Grafik-Design → Schnitt-Effekt), die Ideen-Liste, die Qualitätsregeln und die Prüfbefehle stehen in
`CLAUDE.md` Abschnitt 6a B. Dann hier ab Schritt 3 weiter (Regel, als neue Option einbauen, prüfen), ohne Rückfrage
beim Kunden: er bekommt danach **eine** Zeile, was neu ist. Zusätzlich in `~/NLS/variation.json` unter `erfunden`
eintragen. Ein Testvideo ist bei einem Grafik-Design nicht nötig, wenn `variants-check` „ok“ sagt und die Übersicht
(`node local/tools/variants-sheet.mjs`) gut aussieht; bei Untertiteln und Effekten schon.

## 1. Vorlage annehmen

- **Link (TikTok, Instagram, YouTube):** am PC mit `yt-dlp` laden (`pip install yt-dlp` in `~/NLS/venv`, dann
  `~/NLS/venv/bin/yt-dlp -o ~/NLS/Referenzen/%(id)s.%(ext)s <Link>`; Windows: `Scripts\yt-dlp.exe`). In der Cloud braucht
  das Internet für tiktok.com/instagram.com: geht es nicht, sag in einem Satz: „Ich komme an den Link nicht ran. Schick
  mir das Video bitte über das ‚+‘ hier im Chat, oder gib einmal das Internet frei (Zahnrad → Network access → Full).“
- **Video oder Screenshot über „+“:** liegt als Datei in der Sitzung; nach `~/NLS/Referenzen/` kopieren.
- **Sprachnachricht oder Text** („die Untertitel sind zu groß“, „mehr Abwechslung“): reicht auch.

## 2. Anschauen und bestätigen

- Bilder aus dem Video: `ffmpeg -i <video> -vf fps=2,scale=540:-1 ~/NLS/Referenzen/<name>-%03d.jpg` und die Bilder ansehen
  (Untertitel: Schrift, Größe, Farbe, Rand, Position, Animation; Grafiken: Farben, Formen, Bewegung; Schnitt: Tempo,
  Übergänge). Bei Ton: `faster-whisper` (in `~/NLS/venv`).
- Sag dem Kunden in **2-3 einfachen Sätzen**, was du baust, und warte auf sein Ja. Beispiel: „Ich baue einen neuen
  Untertitel-Look: große gelbe Wörter mit dickem schwarzem Rand, ein Wort nach dem anderen. Er kommt zusätzlich zu den
  bisherigen dazu und wird abwechselnd benutzt. Passt das?“

## 3. Regel zuerst

In `eigene/VIDEO-RULES.md` einen Abschnitt: Name, Wunsch des Kunden (wörtlich), Format, was es tut, woran man es erkennt,
wo es registriert ist, was es nie darf. Die Regeln aus `docs/FORMATE.md` und `nls-studio/worker/VIDEO-RULES.md`
(falls vorhanden) gehen vor.

## 4. Als NEUE Option einbauen, nie ersetzen

Neben die bestehenden Einträge in dieselbe Liste, damit die Abwechslung (Rotation) ihn genauso wählt:

| Was | Wo registrieren |
| --- | --- |
| Untertitel KI-Story | `nls-studio/worker/lib/kistory.mjs`: `CAP_STYLES` (ASS-Stilzeile) plus `GLYPH`, `UPPER`, `SIZE` (gleicher Name); `pickVariant` wählt alle Schlüssel von `CAP_STYLES` |
| Untertitel Just Cut / Storytelling | `tiktok-videos/studio/server/captions/styles.ts` `PRESETS` (Schrift, Größe, Farbe, Animation), den Namen in der Liste `CAPTION_STYLES` in `tiktok-videos/studio/shared/types.ts` (daraus kommt der Typ) und in `CAPTION_STYLES` in `nls-studio/worker/worker.mjs` (Rotation) |
| Grafik-Farben / Schriftpaare | `nls-studio/worker/lib/mgtheme.mjs`: `PALETTES`, `FONT_PAIRS` (Schriften nur mit Lizenz, als Datei in `nls-studio/mograph/assets/fonts` mit @font-face) |
| Grafik-Design-Varianten | **ohne Code:** neue Datei `nls-studio/mograph/compositions/eigene-<art>-<name>.html` (Art: number, negation, steps, growth, comparison, call, statement); der Name registriert sie (`mgdesign.mjs` `eigeneDesigns`). Prüfen: `node local/tools/variants-check.mjs eigene-<art>-<name> --fonts all` |
| Aufbau / Dichte-Kurve | **ohne Code:** `eigene/strukturen.json` → `{ "kurven": { "<name>": [5 Gewichte > 0] } }` (`structure.mjs`) |
| Untertitel-Schlüsselwort Just Cut | `nls-studio/worker/lib/refedit.mjs`: `JC_CAP_STYLES` (face, glow, weight, scale, upper) |
| Schnitt-Effekte Storytelling | `nls-studio/worker/lib/variety.mjs`: `CUT_FX` + `cutFxOptions` |
| Grafik-Sounds | `nls-studio/worker/lib/mgsfx.mjs`: `SFX_FAMILIES` (nur Dateien aus `assets/sfx-nls` oder eigene, rechtefreie unter `eigene/`), `KIND_SFX` |
| Szenen-Paletten, Übergänge | `nls-studio/worker/lib/scenes.mjs`: `PALETTES`, `TRANSITIONS` |

- Neue Dateien heißen `eigene-…` oder liegen unter `eigene/`. Vorhandenen Code nur dort ändern, wo er registriert.
- Ein Test, der die Anzahl der Stile fest zählt („genau 3“), wird so angepasst, dass er die Liste zählt
  (`Object.keys(CAP_STYLES).length`). Das ist kein Lockern: er prüft weiter, dass jeder Stil vorkommt.
- Neuer Test `eigene-<name>.test.mjs` neben dem Code: registriert, Text bleibt im Bild, Rotation kann ihn wählen.

## 5. Prüfen

- `cd nls-studio && npm test` muss komplett grün sein (Just Cut/Studio: zusätzlich `cd tiktok-videos/studio && npm test`).
  Rot heißt beheben, nie Tests abschalten oder lockern.
- Dieselbe Qualität wie alle Videos: kein Aufblitzen, Zoom höchstens 1,04, Text immer im Bild, genug Kontrast.

## 6. Ein Testvideo

- Einen kurzen Test mit genau diesem Look rendern. KI-Story-Untertitel:
  `node nls-studio/worker/ki/try.mjs "<NLS>/assets/media/ki-audios/KI-Audio 2.mp3" <NLS>/Videos/Test/<name>.mp4 full <stil>`
  (Umgebung: `NLS_ANONYM_DIR=<NLS>/assets/media/anonym`, `NLS_FONTS_DIR=<NLS>/assets/fonts`, `NLS_PY=<NLS>/venv/…/python`,
  `HF_HOME=<NLS>/assets/hf`). Andere Formate: `node install/nls.mjs neu <format> --titel "Test <Name>"`, dann `warten`
  (die Rotation wählt den neuen Look nicht jedes Mal; dafür ist der Test da).
- Am Handy: mit SendUserFile (display "render") in den Chat schicken, am PC den Pfad nennen. Dann fragen: **„Behalten?“**
- Nein: alles zurücknehmen (`git checkout -- <dateien>`, eigene Dateien löschen, Regel streichen). Ja: weiter mit 7.

## 7. Speichern

- **PC:** `git add -A && git commit -m "Variation: <Name>"`. Updates (`node install/update.mjs`, auch der
  Installationsbefehl) führen sie mit der neuen Version zusammen und behalten sie.
- **Handy/Cloud:** die Maschine ist nur geliehen. Nach jeder Änderung `node install/variationen.mjs sichern` und
  `~/NLS/meine-variationen.zip` mit SendUserFile in den Chat schicken. Ein Satz dazu: „Heb diese Datei auf: In einer
  neuen Sitzung schickst du sie mir über das ‚+‘, dann sind deine Looks wieder da.“
- **Neue Sitzung:** frag einmal: „Hast du eine Datei ‚meine-variationen.zip‘? Dann schick sie mir über das ‚+‘.“ Dann
  `node install/variationen.mjs wiederherstellen <Datei>` (Exit 2: Konflikte nach Skill `nls-update` lösen), danach
  `npm test`.

Nie: Auflösung oder Bitrate senken, Effekte abschalten, Regeln aufweichen, Tests löschen, `--force`-Pushes, bestehende
Looks ersetzen. Das Material aus dem Paket nicht verändern; eigenes Material gehört nach `~/NLS/Material/`.
