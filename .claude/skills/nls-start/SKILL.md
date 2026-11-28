---
name: nls-start
description: Richtet NLS Local beim Kunden ein und startet es (Programme prüfen, mit Erlaubnis installieren, Material laden, Prüfung, Start, erstes Testvideo). Benutzen beim ersten Mal, auf einem neuen PC, in einer neuen Cloud-Sitzung oder wenn "npm run local:check" rot ist.
---

# NLS Local einrichten und starten

Folge `CLAUDE.md`, Abschnitte 1 bis 5. Kurzfassung:

1. Umgebung erkennen (Cloud / Windows / Mac / Linux, Tabelle in `CLAUDE.md` Abschnitt 1) und dem Kunden in einem Satz
   sagen, dass du jetzt alles einrichtest und wie lange es ungefähr dauert (erstes Mal 30-60 Minuten). Danach nur noch
   Zählerzeilen ("✅ 1/4 Programm geladen" … "🎬 4/4 Erstes Video fertig"), keine Fachwörter (CLAUDE.md Abschnitt 0).
2. Installer ohne Installationsrecht starten, im Hintergrund, Ausgabe zusammenfassen:
   - Windows: `powershell -ExecutionPolicy Bypass -File install\windows.ps1`
   - macOS: `bash install/macos.sh`
   - Linux und Cloud: `bash install/linux.sh`
3. Exit-Code auswerten (`CLAUDE.md` Abschnitt 2). Fehlende Programme: Liste und Zweck zeigen, **fragen**, erst nach einem
   Ja mit `-Install` bzw. `--install` erneut starten (in der Cloud-Maschine ohne Rückfrage). Eine GitHub-Anmeldung
   braucht es nicht.
4. So lange wiederholen, bis der Installer mit 0 endet (`npm run local:check` grün). Warnungen (zum Beispiel HyperFrames
   oder fehlende eigene Takes) erklären, nicht verschweigen.
5. `node install/nls.mjs start`. PC: die Adresse geben, die der Start nennt (normalerweise **http://127.0.0.1:5190**; er
   prüft, dass dort wirklich dieses NLS Local antwortet), und kurz die Seite erklären (Videos bestellen,
   Material, Einstellungen). Cloud: erklären, dass du das System bedienst und die Videos per Link aufs Handy kommen.
6. Erstes Testvideo vorschlagen, das ohne eigenes Material geht: `node install/nls.mjs neu slideshow`, danach
   `storytelling`. Mit `warten` verfolgen, Ergebnis zeigen (PC: Pfad in `~/NLS/Videos`, Cloud: `liefern`).

Nie: Passwörter oder Tokens erfragen, Programme ohne Ja installieren, Berechtigungsabfragen umgehen.
