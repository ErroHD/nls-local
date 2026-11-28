# NLS Render-Worker

Läuft auf dem Render-PC. Holt wartende Video-Jobs aus Supabase (`studio_video_jobs`), lässt sie
vom lokalen **TikTok Studio** schneiden und rendern und lädt das fertige MP4 in den privaten
Bucket `studio-videos` hoch (`<owner_email>/<job id>.mp4`). Es läuft immer nur ein Job gleichzeitig.

## Ablauf pro Job

1. Job atomar übernehmen (`studio_claim_job`), Status `laeuft`.
2. Material wählen: *justcut* = ein Take aus „Just cut“; *storytelling* = ein Voiceover aus
   „Audios“ plus 6–10 Clips aus „Anonym“. Bevorzugt wird, was dieser Kunde am seltensten
   bekommen hat, dann was insgesamt am seltensten lief, bei Gleichstand zufällig. Die IDs landen in `source_ids`.
3. Dateien über das Studio aus Google Drive laden (max. 10 Minuten).
4. Studio-Projekt anlegen, Untertitel unten, Musik zufällig aus `musik/` (falls vorhanden),
   analysieren, final rendern. Fortschritt und Meldung werden laufend in den Job geschrieben.
5. Über 20 MB wird mit ffmpeg auf ca. 18 MB neu kodiert (2-Pass, H.264, mindestens 2 Mbit/s Video, Ton unverändert, faststart).
6. Hochladen, Status `fertig`. Bei einem Fehler: Status `fehler` mit kurzer Begründung, dann der nächste Job.

## Starten

Doppelklick auf `start-worker.bat` oder:

```
cd C:\Users\ErroHD\Desktop\benya\nls-studio\worker
node worker.mjs            # läuft, bis Strg+C
node worker.mjs --once     # höchstens einen Job, dann Ende
node worker.mjs --dry      # nur prüfen: Supabase, Studio, ffmpeg – übernimmt keinen Job
```

Strg+C stellt einen laufenden Job zurück auf `wartet` („Worker gestoppt“).
Ein zweites Strg+C beendet sofort.

## Was laufen bzw. vorhanden sein muss

- Node 22 oder neuer, `ffmpeg` und `ffprobe` im PATH.
- `worker/.env` mit `SUPABASE_URL`, `SUPABASE_SECRET_KEY` (service_role), `STUDIO_URL`, `STUDIO_DIR`.
  Optional `STUDIO_ROOT`, falls das Studio mit einem anderen Datenordner läuft.
  Die Datei nie weitergeben oder einchecken.
- Das TikTok Studio unter `STUDIO_DIR`. Läuft es nicht, startet der Worker es selbst mit
  `npm start` (Log: `tmp/studio.log`) und baut es vorher einmal, falls `dist/` fehlt.
  Das Studio läuft danach weiter, auch wenn der Worker beendet wird.
- Internet für Supabase und Google Drive.

`tmp/` enthält Logs und temporäre Dateien; komprimierte Zwischendateien werden nach dem Upload gelöscht.
Die Original-Renders bleiben im Studio-Ordner `output/`, die Projekte in der Studio-Projektliste.

## System-Seite (Herzschlag)
- Alle 30 s schreibt der Worker seinen Namen, die Uhrzeit, den laufenden Job und die Code-Version in
  `studio_workers` (schema-v15.sql). Die Seite „System“ im Studio zeigt daraus online / bereit / rendert / offline
  (offline nach 90 s ohne Herzschlag). Fehlt die Tabelle noch, meldet der Worker das einmal und rendert normal weiter.
- Mehrere Worker auf einem Rechner brauchen je einen eigenen `WORKER_NAME` in `.env` (Standard: Rechnername).

## Autopilot und Autostart
- Der Worker reiht alle 10 Minuten die Tages-Videos ein, die Kunden unter „Jeden Abend automatisch“
  eingestellt haben (ab ihrer Uhrzeit, einmal pro Tag; ist der PC später an, holt er nach).
- Einmal pro Tag löscht er fertige Videos, die älter als 7 Tage sind (erst Datei, dann Eintrag).
- `autostart-an.bat` doppelklicken: Worker startet ab der nächsten Windows-Anmeldung von selbst
  (Eintrag im Autostart-Ordner, keine Admin-Rechte). `autostart-aus.bat` nimmt ihn wieder raus.
