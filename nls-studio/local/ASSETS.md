# NLS Local: Asset-Paket und Ordner

Grundlage für das Asset-Paket und die Installer. Alles hier ist verbindlich: der Code liest genau diese Pfade
(`local/lib/config.mjs`, `layout()`). Größen gemessen am 2026-11-28 auf dem Render-PC.

## Starten

```
cd nls-studio
npm ci                       # einmal (Seite + Worker); dazu einmal in tiktok-videos/studio: npm ci
npm run local:check          # prüft Programme, Python, Modelle, Assets; sagt auf Deutsch, was fehlt
npm run local                # baut die Seite bei Bedarf, startet Server + Studio + Worker
                             # -> http://127.0.0.1:5190
```

Umgebung (alle optional):

| Variable | Standard | Wofür |
| --- | --- | --- |
| `NLS_HOME` | `~/NLS` (oder der Ordner aus `~/.nls-local.json`, gesetzt auf der Seite unter Einstellungen) | Videos, Material, Pläne, Einstellungen, Caches |
| `NLS_ASSETS` | `<NLS_HOME>/assets` (oder `assets` in `settings.json`) | das Asset-Paket |
| `NLS_PYTHON` | siehe Abschnitt Python | Python mit faster-whisper + OpenCV |
| `NLS_PORT` / `NLS_STUDIO_PORT` | 5190 / 5192 | Seite / TikTok Studio, beide nur `127.0.0.1` |
| `NLS_WORKERS` | 1 | 2 = zwei Videos gleichzeitig (ab ~16 GB RAM und 8 Kernen; auch `workers` in `settings.json`) |
| `NLS_PRIORITY` | `niedrig` | `normal` = Renders nicht auf „unter normal“ setzen |
| `ANTHROPIC_API_KEY` | – | wie der Schlüssel auf der Einstellungsseite |
| `NLS_ONE_PASS` | an | `0` = Just Cut wieder in fünf getrennten Durchgängen (Zoom, Untertitel, Grafiken, UI-Karten, Übergänge) statt einem |
| `STUDIO_WHISPER_PARTS` | 1 pro Kern, höchstens 4 | Teile, in denen eine Aufnahme gleichzeitig transkribiert wird; `1` = ein Durchgang |
| `NLS_FAST_INTERMEDIATES` / `STUDIO_FAST_FINAL` | an | `0` = Zwischenstände wieder mit den langsamen x264-Presets (gemessen gleiche Qualität, doppelte Zeit) |

Programme: Node.js ≥ 22, ffmpeg 8 **mit whisper-Filter** (`ffmpeg -filters` zeigt `whisper`) + ffprobe im PATH,
Python 3.11. Chrome für die Grafiken kommt mit `npm ci` (puppeteer). HyperFrames (Grafik-Szenen von Just Cut) läuft über
`npx hyperframes@0.8.225`: einmal mit Internet `npx -y hyperframes@0.8.225 --version` ausführen (legt es samt Browser in
den npm-Cache), danach offline.

## Asset-Paket (`NLS_ASSETS`)

Ordnernamen exakt so (Groß-/Kleinschreibung zählt auf macOS/Linux). Quelle = Ordner auf dem Render-PC
(`C:\Users\ErroHD\Documents\Tiktok Videos\…`, kurz `TV`).

| Pfad im Paket | Inhalt | Dateien | Größe | Quelle | Pflicht für |
| --- | --- | --- | --- | --- | --- |
| `media/anonym/` | Clip-Pool (Storytelling, Viral, KI-Story; Just-Cut-B-Roll). Dateinamen **unverändert** `<Drive-ID>__<Titel>.mov/.mp4`: die Kataloge `worker/data/clip-scenes.json`, `clip-exclude.json`, `ki-clips.json` hängen an der ID | 123 | 4,4 GB | `TV/media/anonym` | Storytelling, Viral, KI-Story (min. 12 Clips) |
| `media/audios/` | Voiceovers (Storytelling), Namen `<ID>__<Titel>.m4a/.mp4` | 19 | 135 MB | `TV/media/audios` | Storytelling |
| `media/fotos/` | Fotos (Slideshow, Viral-Fotos), Namen `<ID>__<Titel>.jpg/.png/.heic`; `worker/data/slide-photos.json` (Geld-Fotos der Zweifler-Slideshow) hängt an der ID | 27 | 62 MB | `TV/media/fotos` | Slideshow (min. 3), Viral |
| `media/ki-audios/` | Eriks KI-Stimmen `KI-Audio 1.mp3` … `KI-Audio 10.mp3` (Text dazu kommt aus `ki-story/material/texte.md` im Programm) | 10 | 3,2 MB | `TV/media/ki-audios` | KI-Story (ohne den Ordner: die 10 Stimmen aus `ki-story/material/stimmen/` im Programm) |
| `sfx-nls/` | NLS-Soundeffekte (alle 26 Dateien, Namen unverändert, z. B. `Cinematic Impact.WAV`, `swish_click.wav`) | 26 | 3,9 MB | `TV/sfx-nls` | alle Video-Formate (ohne: keine Effekt-Sounds) |
| `fonts/` | `Anton-Regular.ttf`, `BarlowCondensed-Bold.ttf`, `BarlowCondensed-ExtraBold.ttf`, `Montserrat[wght].ttf`, `Montserrat-Italic[wght].ttf`, `Poppins-Bold.ttf`, `LIZENZ.txt` | 7 | 2 MB | `TV/fonts` | Just Cut, Storytelling (Untertitel) |
| `musik/` | **nicht ins Paket** (Mixkit-Lizenz verbietet Weitergabe; wird ohnehin nicht genutzt) | – | – | – | – |
| `models/` | whisper.cpp-Modelle `ggml-large-v3-turbo-q5_0.bin` (548 MB) und `ggml-silero-v5.1.2.bin` (0,9 MB) | 2 | 549 MB | `TV/models` | Just Cut (Studio-Transkript); fehlen sie, lädt das Studio sie beim ersten Just Cut aus dem Internet |
| `viral-sounds/` | **nicht ins Paket** (Sounds anderer Creator). Viral schneidet stattdessen auf ein Beat-Raster im Tempo des Hits (`worker/data/viral-sounds.json`: nur ID, BPM, Drop); das Video ist stumm, der Sound kommt beim Posten in TikTok dazu. Slideshows ebenso (`sound.txt` = Hinweis) | – | – | – | – |
| `hf/hub/models--Systran--faster-whisper-medium/` | faster-whisper „medium“, kompletter Hugging-Face-Cache-Ordner (`blobs/`, `refs/`, `snapshots/<hash>/{config.json,model.bin,tokenizer.json,vocabulary.txt}`) | – | 1,5 GB | `~/.cache/huggingface/hub/` | Storytelling, Just Cut (gehörte Wortzeiten), KI-Story |
| `hf/hub/models--Systran--faster-whisper-base/` | faster-whisper „base“, ebenso | – | 142 MB | `~/.cache/huggingface/hub/` | Viral (Sprach-Prüfung des Sounds) |
| `clips-mezz/` | optional: vorbereitete Clips `<Clip-Dateiname>.mp4` (1080×1920 SDR, `worker/lib/mezz.mjs`) zu jedem Clip in `media/anonym` | 123 | 3,7 GB | `TV/erik-editor/clips-mezz` | nichts (beschleunigt Storytelling; fehlt der Ordner, entstehen sie nach und nach in `<NLS_HOME>/cache/clips-mezz`) |
| `erik-words/` | optional, empfohlen: die Transkripte des Render-PCs pro Voiceover `<hash>-medium-nls1.json` / `<hash>-medium.json` (Whisper hört bei manchen Voiceovers jedes Mal andere Wörter; mit dem gespeicherten Transkript wird dasselbe Voiceover genauso geschnitten wie auf dem Server). Das Programm bringt 23 mit (`tiktok-videos/erik-editor/data-nls/words`), der PC hat 31 | 31 | 0,5 MB | `TV/erik-editor/data-nls/words` | nichts (Qualität 1:1) |
| `ki-words/` | optional: Transkripte der KI-Stimmen `<hash>-medium-g1.json` / `<hash>-medium.json` | 18 | klein | `nls-system/nls-studio/worker/cache/ki-words` | nichts |
| `slide-texts.json` | optional: Slideshow-Textbank als JSON-Liste `[{ "id", "kind": "viral", "slides": ["…"], "caption": "…" }]` (Export der Team-Textbank `studio_slide_texts`) | 1 | klein | Export | ohne: jede Slideshow ist eine Zweifler-Slideshow (`worker/lib/doubter.mjs`) |
| `venv/` | optional: fertige Python-Umgebung für dieses Betriebssystem (siehe Python) | – | ~1 GB | Installer | – |

Mit `hf/hub` setzt der Worker `HF_HOME=<NLS_ASSETS>/hf` und `HF_HUB_OFFLINE=1`; ohne nimmt faster-whisper den normalen
Cache (`~/.cache/huggingface`) und lädt beim ersten Render ~1,7 GB aus dem Internet.

Pflicht-Summe ohne `clips-mezz`: ca. **6,7 GB**; mit `clips-mezz`: ca. 10,4 GB. Audio im Paket nur aus `sfx-nls` (eigene Effekte), `media/audios` (eigene Voiceovers) und `media/ki-audios`.

## Python

Eine Umgebung mit `tiktok-videos/erik-editor/requirements.txt` (faster-whisper …) plus **`opencv-python-headless<5`**
und `numpy`. OpenCV 5 hat `CascadeClassifier` nicht mehr: die Gesichtserkennung (Untertitel und Grafiken nie aufs
Gesicht) fiele dann still aus. Alternativ zeigt `NLS_FACE_PYTHON` (oder `facePython` in `settings.json`) auf eine
zweite Python mit OpenCV 4 nur für die Gesichts-Werkzeuge (so läuft es auf dem Render-PC: System-Python). Gesucht wird in dieser Reihenfolge:

1. `NLS_PYTHON` (voller Pfad zur `python`/`python.exe`),
2. `python` in `<NLS_HOME>/settings.json`,
3. `<NLS_HOME>/venv/` (Windows `Scripts\python.exe`, macOS/Linux `bin/python`),
4. `<NLS_ASSETS>/venv/`,
5. `tiktok-videos/erik-editor/.venv/` (wie `setup.ps1` sie anlegt).

Anlegen (pro Betriebssystem, venvs sind nicht übertragbar):

```
python3.11 -m venv ~/NLS/venv
~/NLS/venv/bin/python -m pip install -r tiktok-videos/erik-editor/requirements.txt "opencv-python-headless<5" numpy
# Windows: py -3.11 -m venv %USERPROFILE%\NLS\venv  und  %USERPROFILE%\NLS\venv\Scripts\python.exe -m pip install …
```

## Kundenordner (`NLS_HOME`)

Legt `npm run local` selbst an.

| Pfad | Was |
| --- | --- |
| `Videos/<Format>/<JJJJ-MM-TT>-<Titel>-<id6>.mp4` + `.jpg` (Standbild) | fertige Videos; `<Format>` = `Just Cut`, `Storytelling`, `KI-Story`, `Viral`; Slideshows als `Slideshow/….zip` + `.png` (erste Folie) |
| `Material/JustCut/` | eigene Just-Cut-Takes (Upload auf der Seite oder hineinlegen; jede Video-Datei zählt) |
| `Material/Fotos/`, `Material/Audios/` | eigene Fotos / Voiceovers, zusätzlich zu denen im Paket |
| `Pläne/<job8>.dump.json` → `<job8>.plan.json` | Claude in the loop (ohne API-Schlüssel), Anleitung `local/skills/plan-video.md` |
| `settings.json` | Name, Schlüssel (Anthropic, Pexels; nur hier gespeichert), Plan-Modus, Asset-Pfad |
| `state.json`, `history.json` | Warteschlange + vergebene Kombinationen; Abwechslung der Looks |
| `logs/` | `worker.log`, `studio.log`, Fehlerberichte |
| `work/`, `cache/` | Zwischendateien, Studio-Projekte, Editor-Projekte, Clip-Datenbank, Stock-Clips; löschbar, wenn nichts rendert |

## Was noch Internet braucht

- Einmalig beim Einrichten: `npm ci` (Pakete, puppeteer-Chrome), `npx -y hyperframes@0.8.225 --version`, `pip install`.
- Nur wenn nicht im Paket: whisper.cpp-Modelle (`models/`), faster-whisper-Modelle (`hf/`).
- Nur wenn der Kunde Schlüssel einträgt: Anthropic (Claude plant die Videos), Pexels (Stock-Clips im Querformat).
- Sonst nichts: kein Supabase, kein Google Drive, kein Vercel, kein WhatsApp.
