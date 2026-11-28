---
name: nls-hilfe
description: Fehlersuche für NLS Local (Installation, Material, Start, Render-Fehler, Lieferung aufs Handy). Benutzen, wenn etwas rot ist, ein Video mit Fehler endet oder der Kunde nicht weiterkommt.
---

# Fehlerhilfe

Zuerst messen, dann ändern: `cd nls-studio && npm run local:check`, `node install/nls.mjs status`, die letzten 50 Zeilen
von `~/NLS/logs/worker.log`, `studio.log` und `nls-local.log`. Ursache benennen, beheben, Prüfung wiederholen.

| Symptom | Ursache | Lösung |
| --- | --- | --- |
| `node`, `ffmpeg`, `python` oder `gh` nicht gefunden direkt nach der Installation | PATH im alten Fenster | Terminal bzw. Claude neu starten, Installer nochmal |
| "ffmpeg kann Sprache erkennen (whisper)" fehlt | ffmpeg ohne whisper-Filter | Windows: `winget install Gyan.FFmpeg`; Mac: Installer mit `--install` (baut ffmpeg mit whisper); Linux/Cloud: das Materialpaket enthält ffmpeg, der Installer verlinkt es |
| Materialpaket: HTTP 404 | Release fehlt im öffentlichen Repo | dem Verkäufer melden (Version aus `nls-kit.json` nennen) |
| HTTP 403 oder "is not enabled for this session" (Claude-Cloud) | `ErroHD/nls-local` fehlt in der Sitzung | neue Sitzung, in der Repo-Auswahl zusätzlich `ErroHD/nls-local` wählen |
| "Prüfsumme stimmt nicht" | Download beschädigt | `node install/assets.mjs` nochmal (lädt den Teil neu) |
| "Zu wenig Speicherplatz" | weniger frei als das Paket braucht | Platz schaffen oder `NLS_HOME` / `NLS_ASSETS` auf eine andere Platte legen |
| `npm ci` bricht ab (`puppeteer`, `@napi-rs/canvas`) | Netz oder Node-Version | Node 22+, `npm cache verify`, Installer nochmal |
| "No module named faster_whisper" oder "cv2" | Python-Umgebung unvollständig | Installer nochmal (installiert die Pakete in `~/NLS/venv`) |
| Port 5190 belegt (`EADDRINUSE`) | läuft schon oder ein anderes Programm | `node install/nls.mjs stop`, sonst `NLS_PORT=5195` setzen |
| Just Cut hängt bei "Wartet auf Plan" | niemand hat den Videoplan geschrieben | Skill `plan-video` (siehe `/nls-video`) |
| HyperFrames-Szenen fehlen oder hängen | Werkzeug nicht im npm-Cache | einmal mit Internet: `cd nls-studio && npx -y hyperframes@0.8.225 --version` |
| Video endet mit Fehler "zu wenig Clips/Fotos" | Material fehlt | `node install/assets.mjs --verify`, eigenes Material in `~/NLS/Material/` |
| `liefern`: Release geht nicht | Cloud-Proxy lässt den Upload nicht durch | das Skript nimmt automatisch den Branch-Weg (Dateien bis 95 MB) |
| Cloud: Befehl bricht nach 10 Minuten ab | Zeitlimit für Befehle | lange Schritte im Hintergrund starten und mit `warten` bzw. `--status` nachsehen |
| Cloud: neue Sitzung, alles weg | neue Cloud-Maschine | `bash install/linux.sh` nochmal (lädt das Material erneut) |

Wenn nichts hilft: der Kunde schickt die Fehlermeldung, die Ausgabe von `npm run local:check` und die Version aus
`nls-kit.json` selbst an den Verkäufer. Keine Schlüssel oder Passwörter mitschicken.
