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
| "ffmpeg kann Sprache erkennen (whisper)" fehlt | ffmpeg ohne whisper-Filter | Windows: `winget install Gyan.FFmpeg`; Mac: Installer mit `--install` (baut ffmpeg mit whisper); Linux/Cloud: `bash install/linux.sh --install` lädt ein fertiges ffmpeg (`install/ffmpeg-prebuilt.sh`, Docker Hub), sonst baut es |
| Materialpaket: HTTP 404 | Release fehlt im öffentlichen Repo | dem Verkäufer melden (Version aus `nls-kit.json` nennen) |
| HTTP 403 oder "is not enabled for this session" (Claude-Cloud) | Sitzungen ohne Repo dürfen keine GitHub-Releases/Archive laden | Programm: `get.sh` lädt dann Datei für Datei über raw.githubusercontent.com. Material: kommt vom Spiegel (`mirrors` in `nls-kit.json`); ist keiner eingetragen, dem Verkäufer melden. Mit Repo in der Sitzung: `ErroHD/nls-local` zusätzlich hinzufügen |
| "host_not_allowed" bei filebin, gofile, Google Drive, Spiegel | Netzwerk der Cloud-Umgebung ist "Limited" ohne diese Domains | Kunde stellt die Umgebung auf "Full" (Zahnrad → Network access) oder erlaubt die Domains; wirkt nach ca. 1 Minute |
| Seite öffnet eine fremde Seite / Port belegt | anderes Programm auf 5190 | `node install/nls.mjs start` wählt selbst einen freien Port; `node install/nls.mjs adresse` |
| "Prüfsumme stimmt nicht" | Download beschädigt | `node install/assets.mjs` nochmal (lädt den Teil neu) |
| "Zu wenig Speicherplatz" | weniger frei als das Paket braucht | Platz schaffen oder `NLS_HOME` / `NLS_ASSETS` auf eine andere Platte legen |
| `npm ci` bricht ab (`puppeteer`, `@napi-rs/canvas`) | Netz oder Node-Version | Node 22+, `npm cache verify`, Installer nochmal |
| "No module named faster_whisper" oder "cv2" | Python-Umgebung unvollständig | Installer nochmal (installiert die Pakete in `~/NLS/venv`) |
| Port 5190 belegt (`EADDRINUSE`) | läuft schon oder ein anderes Programm | `node install/nls.mjs start` erkennt das eigene NLS Local und nimmt sonst den nächsten freien Port (gespeichert in `~/NLS/port.json`) |
| Just Cut hängt bei "Wartet auf Plan" | niemand hat den Videoplan geschrieben | Skill `plan-video` (siehe `/nls-video`) |
| HyperFrames-Szenen fehlen oder hängen | Werkzeug nicht im npm-Cache | einmal mit Internet: `cd nls-studio && npx -y hyperframes@0.8.225 --version` |
| Video endet mit Fehler "zu wenig Clips/Fotos" | Material fehlt | `node install/assets.mjs --verify`, eigenes Material in `~/NLS/Material/` |
| `liefern`: Upload geht nicht | filebin.net nicht erreichbar oder voll | das Skript nimmt automatisch gofile.io; sonst Netzwerk prüfen ("Full") |
| `warten` endet mit Exit 11 | Zeitlimit des Aufrufs (9 Minuten) | nichts kaputt: nochmal `warten` |
| Cloud: Befehl bricht nach 10 Minuten ab | Zeitlimit für Befehle | lange Schritte im Hintergrund starten und mit `warten` bzw. `--status` nachsehen |
| Cloud: neue Sitzung, alles weg | neue Cloud-Maschine | `curl -fsSL https://raw.githubusercontent.com/ErroHD/nls-local/main/install/get.sh \| bash > ~/nls-install.log 2>&1` im Hintergrund nochmal (lädt das Material erneut) |

Wenn nichts hilft: der Kunde schickt die Fehlermeldung, die Ausgabe von `npm run local:check` und die Version aus
`nls-kit.json` selbst an den Verkäufer. Keine Schlüssel oder Passwörter mitschicken.
