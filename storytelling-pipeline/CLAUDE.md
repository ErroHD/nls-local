# NLS Storytelling-Videos

TikTok-Storytelling-Videos (60–120 s) aus eigenem Material, Typo und Karten in HyperFrames
(HTML + GSAP), Schnitt mit FFmpeg. Arbeitsanweisung: `MASTERPROMPT.md`.

## Quelle der Wahrheit
- Stil: `docs/style_guide.md` (gemessen in Phase 0). Bei Widerspruch zu Abschnitt 5 des
  Masterprompts gilt der Style Guide; Abweichungen stehen dort in §14.
- Tokens: `docs/tokens.css`. Bewegungen: `docs/motion.js` (`window.NLSMotion`).
- Das Web-Design-System (`Desktop\Design System`, Presets a–e) gilt hier nicht: das ist ein
  Videoprojekt, dessen Look aus den Referenzen gemessen wurde. Die Kontrastregeln
  (große Schrift ≥ 3:1 und APCA Lc ≥ 45) gelten trotzdem.

## Stand
- Phase 0 (Referenz-Analyse) erledigt am 2026-11-04, Entscheidungen in style_guide §15.
- Lieferung immer in zwei Layouts aus einem Schnitt: C 1920×1080 + A 1080×1920.
- Eingerichtet: Fonts in `assets/fonts/`, NLS-Logo in `assets/logo/` (weiß + navy freigestellt),
  `sfx/` = Junction auf `Desktop\yt\SFX Sound Effects` (Katalog `docs/sfx_catalog.md`;
  Dateien dort nie ändern, Rollen `sperre`/`musik` nie als SFX), `rembg` in `.venv-rembg`
  (`.venv-rembg/Scripts/python.exe`, nicht das System-Python).
- HyperFrames-CLI `0.8.214` lokal gepinnt (`package.json`, `npx --no-install hyperframes …`).
  Bewusst nicht die neueste Version: Release-Takt mehrfach täglich, gepinnt wird ≥ 1 Woche alt.
  Telemetrie der CLI ist an; abschalten nur, wenn der Nutzer es will (`hyperframes telemetry disable`).
- HyperFrames-Skills in `.claude/skills/` (u. a. `hyperframes`, `hyperframes-cli`,
  `hyperframes-registry`). Aus `/media-use` nur Transkript, Freisteller, Grading, Mischung;
  nie KI-Video, KI-Stimme, KI-Musik (Masterprompt §8). Den „Usage beacon“ nicht ausführen.
- Whisper: `openai-whisper 20250625` + CPU-Torch in `.venv-whisper`, Modell `turbo`
  (`.venv-whisper/Scripts/python.exe`). Keine NVIDIA-GPU im Rechner.
- Noch nicht eingerichtet: `material/` leer (Drive-Sync fehlt), kein `.env` mit Pexels-Key.

## Ordner
- `refs/` Referenzvideos (nur analysieren, nie verwenden) · `work/` Messungen, Frames, Tests
- `template/` HyperFrames-Vorlage (9:16) mit allen Kernbewegungen als Testszenen; neues Video:
  Ordner kopieren, `node tools/sync-nls.mjs <ordner>`, je Format (A, C) ein Projekt
- `tools/sync-nls.mjs` kopiert docs/tokens.css, motion.js, fonts.css, Fonts und Logo in ein Projekt
- Vorschau-Server für statische Tests: `.claude/launch.json` im Elternordner (`video-static`, Port 8765)

## Build-Regeln (gemessen, nicht verhandelbar)
- Kein `will-change: transform` auf `.cam` (Text wird sonst beim Zoom weich).
- Nur Tweens/Sets auf pausierter Timeline, kein Math.random, keine inhaltsändernden Callbacks.
- HyperFrames-Vertrag: pop/cut nie auf `.clip`; `@font-face` inline je Datei (docs/fonts.css).
- Vor jedem Final: `lint`, `check --json`, Standbild jedes Beats (style_guide §15a).
