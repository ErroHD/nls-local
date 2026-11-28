---
name: nls-video
description: Macht NLS-Videos für den Kunden (Just Cut, Storytelling, Slideshow, Viral, KI-Story), führt Regie bei Just Cut (Videoplan schreiben) und liefert die fertigen Videos. Benutzen, wenn der Kunde Videos haben will.
---

# Videos machen

1. Klären (kurz, nur was fehlt): welches Format, wie viele, Hoch- oder Querformat, Titel oder Thema. Für Just Cut müssen
   eigene Takes in `~/NLS/Material/JustCut` liegen (PC: auf der Seite unter Material hochladen; Handy: `eingang`-Release
   anlegen lassen, dann `node install/nls.mjs eingang`).
2. Läuft NLS Local? `node install/nls.mjs status` (sonst `node install/nls.mjs start`).
3. Bestellen: `node install/nls.mjs neu <justcut|storytelling|slideshow|viral|ki> [--titel "…"] [--anzahl N] [--quer]`.
   Auf dem PC geht das genauso über die Seite http://127.0.0.1:5190.
4. Warten: `node install/nls.mjs warten` (läuft höchstens 9 Minuten, dann erneut aufrufen; Fortschritt kurz melden).
   - Exit **10**: ein Just-Cut-Video wartet auf deinen **Videoplan**. Skill `plan-video` (Datei
     `nls-studio/local/skills/plan-video.md`) genau befolgen, Plan schreiben, dann wieder `warten`.
   - Exit 11: noch nicht fertig, einfach wieder `warten`.
5. Fertig: Ergebnis prüfen (Status `fertig`, Datei existiert). Bei `fehler`: Meldung und `~/NLS/logs/worker.log` lesen,
   dann `/nls-hilfe`.
6. Liefern: PC: Pfad nennen (`~/NLS/Videos/<Format>/…`). Cloud/Handy: `node install/nls.mjs liefern` und die Links geben
   ("Link öffnen, Video antippen, Teilen, Video sichern").

Regeln der Formate: `docs/FORMATE.md` (falls vorhanden), eigene Regeln des Kunden: `eigene/VIDEO-RULES.md`.
Nie posten, nie die Qualität senken, Videos nur in das eigene private Repo des Kunden hochladen.
