# Formate

Alle Videos sind 9:16 für TikTok, auf Deutsch, für NLS (High-Ticket Sales). Zielgruppe (ICP): **arbeitende Leute**
(Vollzeitjob, Angestellte), nie Schüler oder Studenten.

## 1. Just Cut (abgenommen 2026-11-18)

Talking-Head-Takes des Creators, geschnitten wie ein Editor-Profi.

- **Beispiel, abgenommen**: `examples/justcut-approved-mix2-take5.mp4`. Kundenfeedback: „Genau so soll es aussehen … die KI soll
  genau so weitermachen.“ Der Grafik-Plan dazu: `examples/justcut-approved-graphic-plan.json`.
- **Ablauf**: Take → Transkript mit Wortzeiten (faster-whisper) → Grafik-Plan (Szenen mit start/end/Szene/Texten, jede
  Grafik auf dem gesprochenen Wort) → Zoom-Spur (weiche Kamerafahrten) → Szenen rendern (HyperFrames, `nls-studio/mograph/compositions/`)
  → Overlay mit Kamera-Einflug → Untertitel (Wort für Wort, heard words) → leise SFX → Blur-Cuts.
- **Code**: `nls-studio/worker/worker.mjs` (Look `line`, Standard), `worker/lib/refedit.mjs` (Regeln, Joseph-Struktur,
  Zoom-Spur), `worker/lib/lineplanner.mjs` (Planung per Claude), `worker/lib/hfinsert.mjs` (Szenen-Overlay), `worker/lib/palette.mjs`.
- **Grafik-Plan von Hand** (so entstand das abgenommene Video): `LINE_DUMP=<datei> LINE_DUMP_ONLY=1` schreibt das
  Transkript mit Wortzeiten; den Plan als JSON schreiben und mit `LINE_PLAN_FILE=<plan.json>` rendern. Automatische
  Planung braucht einen Anthropic-Key in den NLS-Studio-Einstellungen.
- **Regeln** (getestet in `worker/lib/refedit.test.mjs`):
  - In den ersten 3 Sekunden immer eine Grafik (zwischen 1,2 und 3,0 s; beim Kalt-Start ab 0,25 s). Harte Regel seit
    2026-11-29, getestet in `worker/lib/structure.test.mjs`.
  - 10–14 Grafiken pro Minute; jedes Video mit eigenem Aufbau (Einstieg, Dichte-Kurve, Rhythmus, Länge, Ende), nie wie
    eins der letzten 5 (`nls-studio/local/RULES.md` „Aufbau“).
  - Grafiken kurz und schnell, jede Grafik ein anderer Typ **und ein anderes Design**, Familien gemischt (Line-Szenen,
    3D-Szenen, Design-Varianten).
  - Passende Sounds aus dem eigenen Paket auf 50–70 % der Grafiken, nie zweimal derselbe hintereinander, unter der
    Stimme geduckt.
  - Jeder Schlüsselmoment auf dem gesprochenen Wort, nie davor.
  - Die Kamera fährt in jede Grafik hinein (1 → 1,12), nie länger als 4,5 s ohne Kamera-Ereignis.
  - Farben aus dem Footage (zwei Haupttöne, gedämpft), nicht Schwarz-Gold („zu scammy“).
  - Nie Grafik über dem Gesicht oder über dem Umsatz-Beweis; Untertitel ab dem ersten gehörten Wort.
  - Immer Variation: nie zweimal dieselbe Szene/Übergang hintereinander.
- **Stil-Referenzen und Analysen**: `nls-studio/docs/video-style/` (refs-2026-11-16, joseph/SPEC.md, refs-2026-11-17/SPEC.md).

## 2. Storytelling

Voiceover + B-Roll-Clips, erzählend.

- **Beispiel**: `examples/storytelling-erik-1zu1.mp4`.
- **Look**: Eriks Video 1:1, clean (Kundenfeedback: „muss einfach nur clean sein“). Eriks Schnitte,
  Inserts, Untertitel, Sounds; keine NLS-Overlays, keine Kamerabewegung. Grafiken erscheinen, während das Wort
  gesagt wird, nie vorher. „Beleg“ wirkt scammy → „Kontostand“/„Dashboard“.
- **Motion Graphics (seit 2026-11-29)**: ein Teil seiner Einblendungen wird zu gestalteten Grafiken desselben Inhalts
  (Zahl, Absage, Schritte, Vergleich, Aufruf, Aussage), mit eigenem Theme, eigenem Aufbau und jedem Mal anderen Designs;
  nie dasselbe Muster wie im letzten Video (`nls-studio/worker/lib/storymg.mjs`, `STORY_MG=off` = nur seine).
- **Code**: `nls-studio/worker/lib/erik.mjs` ruft `tiktok-videos/erik-editor` (Python) auf. `STORY_LAYER=nls` schaltet
  unsere alte Ebene wieder dazu.
- **Anleitung, Stilguide, Vorlagen**: `storytelling-pipeline/` (MASTERPROMPT.md, docs/style_guide.md).

## 3. Slideshows (virale Foto-Slideshows)

TikTok-Foto-Slideshows: Fotos des Creators mit kurzem Text, Musik dazu. Die „deepen“ Slideshows funktionieren
nicht mehr, nur noch die viralen.

- **Beispiele**: `examples/slideshow-business-modelle.mp4`, `examples/slideshow-verpasst.mp4`,
  `examples/slideshow-gabriel-stil-uebersicht.jpg`.
- **Werkzeug**: `slideshow-lab/` (http://127.0.0.1:5199): Sound wählen → „Generieren“ → TikTok-Ansicht → MP4.
  Story-Bank `stories.mjs` (echte, vollständige Stories nach @highticket.demian, @gabriel_goldmann0, @elitecoreg, @nls.gen),
  Auswahl `story-engine.mjs`, Darstellung `render.mjs`, Fotos aus dem Drive (`drive-fotos/jpg`).
- **Regeln** (alle vom Kunden, 2026-11-18):
  - Jede Slideshow ist **eine** Story: Hook → Inhalt, der daraus folgt → CTA auf der letzten Folie. Korrektes Deutsch.
  - Genau **ein** Textblock pro Folie. CTA nur auf der letzten Folie (kalt: weiche Frage, warm: Keyword-CTA wie „Schreib SKILL“). Nie „Folg für Teil 2“.
  - Immer **„High-Ticket Sales“**, nie nur „Sales“. Zielgruppe arbeitende Leute, nie Schule/Studium/Ausbildung.
  - Schrift groß (TikTok Sans, weiß mit Kontur, TikTok-Originaltext-Look). Nur Überschrift-Themen (Top-X, „Die besten
    Business-Modelle“, Countdowns) haben die erste Folie oben; sonst alles **mittig**, sauber, nicht zufällig.
  - Das **erste Bild immer sehr catchy** (Dubai, Pool, Auto, Meer, Sonnenuntergang; hell, scharf), nie ein langweiliges.
  - Harte Wechsel wie eine echte TikTok-Foto-Slideshow, kein Ein-/Ausblenden.
  - Viel Variation: 10× Generieren = 10 verschiedene Stories, Fotos, Formate. Fotos passen zum Text, kein Foto doppelt.
- **Analysen**: `nls-studio/docs/video-style/slideshows-2026-11-18/SPEC.md` (Abschnitte 1-10), Bibliothek mit Sounds und
  Texten in `.../library/`.

## 4. Virale Videos (Eriks Format, im System seit 2026-11-21)

Ein kurzer Satz über schnell geschnittene eigene Clips (6-18 s), nur Musik, der Wechsel liegt exakt auf dem Drop des
Sounds, danach Schnitte im Beat. **Nie ein CTA** (Eriks Regel für dieses Format).

- **Analyse**: `nls-studio/docs/video-style/viral-2026-11/SPEC.md` (Erik: 4 Accounts, 756 Posts, Referenzen, Regeln K1-K10, Sound-Regeln).
- **Drei Grundformate** (Story-Bank `nls-studio/worker/lib/viral.mjs`, 30 Stories aus Eriks Demos):
  - **drop**: Zitat über alten Clips („Und, wie läuft dein kleines Business so?“) → auf dem Drop harter Wechsel zu Flex-Clips („Besser als du denkst.“).
  - **cuts**: ein Satz das ganze Video, eigene Clips im Takt des Sounds.
  - **photo**: ein Foto von ihm, ein Satz, der Sound des Hits.
- **Ablauf**: Story wählen (nie eine der letzten, Format im Wechsel) → Clips aus „Anonym“ nach Tags (`worker/data/clip-scenes.json`:
  alte Clips vor dem Drop, Dubai/Pool/Auto/Geld danach, nie Party/Gesicht/ausgeschlossene) → Original-Sound des Hits
  (sonst Musik mit hartem Drop) → `worker/viral/clip_build.py` rendert → `worker/viral/test_sync.py` prüft (Schnitt ±1 Frame
  am Beat, Wechsel auf dem Drop, Text nur auf Schnitten, kein CTA) → Upload als MP4.
- **Sounds**: einmal pro PC `worker/viral/prepare_sounds.py` (lädt nur die Audio der Musik-Hits, prüft auf Sprache, misst den Drop;
  Liste in `worker/data/viral-sounds.json`, Dateien in `worker/cache/viral-sounds/`, nie im Git). Fremd-Sounds: nur lokale
  Referenz, öffentlich nur mit Lizenz-Entscheidung.
- **Emoji**: freies Noto-Set (`emoji-datasource-google`), keine Apple-Grafiken.
- **Lokal testen ohne Datenbank**: `node worker/viral/try.mjs 5` (Clips aus `tiktok-videos/media/anonym`, Ergebnis in `worker/tmp/viral-try/`).
- **Beispiele**: `examples/viral-*.mp4`.

## 5. KI-Story (Eriks Format, im System seit 2026-11-21, Format-ID `ki`)

Eine Doku-Erzählerstimme (ElevenLabs, von Erik) erzählt in der 3. Person über ihn, darunter Clips, in denen er von
anderen gefilmt wird, kleine Wort-für-Wort-Untertitel exakt zur Stimme. Regelwerk: `ki-story/ANLEITUNG.md`.

- **Stimmen**: Eriks KI-Audio 1-10 liegen im Repo (`ki-story/material/stimmen/`, Branch ki-material) und als Kopie in
  `<Studio-Ordner>/media/ki-audios/`; der Worker findet sie ohne Handgriff. Zusätzlich optional der Drive-Ordner
  „KI-Audios“ (`KI_AUDIOS_DRIVE_ID`, das Studio listet ihn als `kiaudios`) und `<tiktok-videos>/media/ki-audios/`
  (`KI_AUDIO_DIR` überschreibt). Ohne Stimme scheitert der Job mit „Noch keine KI-Stimmen hinterlegt“.
- **Text der Stimme**: Eriks `ki-story/material/texte.md` (nach der KI-Audio-Nummer) oder eine `<stimme>.txt` daneben.
  Whispers Wörter werden darauf ausgerichtet (Zeiten von Whisper, Schreibweise aus dem Text: „Staat“ → „START“,
  „lente“ → „lernte“, „Self-Make“ → „Self-Made“, NACHTRAG §2). Neue Stimmen ohne Text laufen mit Whisper allein.
- **Clips**: Rolle jedes Anonym-Clips in `worker/data/ki-clips.json` (am 2026-11-21 jeden Clip angesehen, am 22.11. mit
  Eriks Katalog `ki-story/material/katalog/` abgeglichen: `erik` = seine Nummer, `rare` = alte Anfangs-/End-Clips,
  `revenueAlt` = weitere Umsatz-Clips, Sperren aus NACHTRAG §3; was uns fehlt steht unter `_erik_missing`): `him`
  (von anderen gefilmt), `revenue` (Monitor mit zwei Umsätzen, Eriks #1), `money`, `old` (2024-Clips), `scene`, `block`
  (Selfies, Talking Heads, Sperrbildschirm „The World Is Yours“, Snapchat, Liedtext, Party, dunkel). Neue Clips ohne
  Eintrag laufen über ihre Tags aus `clip-scenes.json`.
- **Ablauf** (`worker/lib/kistory.mjs` plant, `worker/lib/kirender.mjs` rendert): Stimme wählen (die am wenigsten
  gehörte) → faster-whisper mit Wortzeiten, Eriks Korrekturen („SKILL“, Schreib, Kommentiere, 80.000, 0,02, 18-jährige)
  → Schnitte kurz vor Wortanfängen alle 1,2-3 s, Umsatz-Clip ab 0,9 s für ≥ 3,4 s auf der großen Zahl, 2-3 alte Clips
  mit „2024“ auf der Vergangenheit (Schnitt genau auf „Kinderzimmer“), Tisch-Clips bei Zusammenarbeit, Laptop beim
  Lernen, Klassenraum (#14) direkt vor dem Headset-Clip (#13) → Gesichter (YuNet) bestimmen Startpunkt und Ausschnitt;
  ein Schnitt, der ihn zeigen muss und an keiner Stelle ein Gesicht hat, bekommt einen anderen Clip von ihm → Segmente 60 fps framegenau, HLG tone-mapped →
  Untertitel (ASS) einbrennen, nur die Stimme, -14 LUFS / TP -1,5.
- **Abwechslung pro Person**: jedes 2.-3. Video volles 9:16, sonst 1:1-Fenster (y 420-1500); jedes 3.-4. Video
  Special-Untertitel (Barlow 66 weißer Kasten oder Anton 66 gelber Kasten), sonst Poppins / Barlow / Anton im Wechsel; je Video zwei Spannungs-Techniken (§3), nie die des
  letzten. Stimme + Format + Untertitel + Clips sind eine Kombination in `studio_used_combos`: keine zwei gleichen Videos.
- **Lokal testen ohne Datenbank**: `node worker/ki/try.mjs <stimme.mp3> <out.mp4> [sq|full] [stil] [seed]`
  (mit `NLS_TIKTOK_DIR` auf den Ordner mit `media/anonym`, `fonts` und `erik-editor`).
- **Beispiele**: `examples/ki-story-test-audio*.mp4` (mit Eriks echten KI-Stimmen 1, 5 und 7).
- **Datenbank**: `nls-studio/supabase/schema-v14.sql` (Format `ki` in den Checks und im Autopilot).

## Was es bewusst nicht gibt

- Kein automatisches Posten auf TikTok, kein DM-Bot, keine Tricks gegen TikToks Duplikat-Erkennung.
- Musik und Fremd-Sounds aus der Bibliothek sind Referenzen von anderen Accounts: lokal testen ja, öffentlich
  ausliefern erst nach einer Lizenz-Entscheidung (die Live-Seite zeigt nur Name + TikTok-Link).
- Eriks Edit-Formate (`edit-formate/`) sind nicht Teil des Systems.
