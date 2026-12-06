---
name: nls-video
description: Macht NLS-Videos für den Kunden (Just Cut, Storytelling, Slideshow, Viral, KI-Story), führt Regie bei Just Cut (Videoplan schreiben) und liefert die fertigen Videos. Benutzen, wenn der Kunde Videos haben will.
---

# Videos machen

0. **Variation zuerst (Pflicht, `CLAUDE.md` Abschnitt 6a):** `~/NLS/variation.json` lesen. Ist `neuer_look_faellig`
   true (alle 5 Videos) oder sagt der Kunde „sieht immer gleich aus“, „langweilig“, „mehr Abwechslung“: **vorher** einen
   neuen Look erfinden (6a B: reihum Grafik-Design, Dichte-Kurve, Untertitel-Look, Grafik-Design, Schnitt-Effekt;
   prüfen mit `variants-check` bzw. `npm test`; in `erfunden` eintragen; dem Kunden eine einfache Zeile). Nie zwei
   Videos gleich aufbauen, nie dasselbe Design zweimal in einem Video.
1. Klären mit **einer** einfachen Frage ("Welche Videos willst du? z. B. 2 Storytelling-Videos über Motivation"), die
   sechs Formate als kurze Emoji-Liste (CLAUDE.md Abschnitt 0). Keine Fachwörter, keine technischen Fragen. Just Cut geht
   sofort mit den Beispiel-Aufnahmen in `~/NLS/Material/JustCut` (kommen mit `neu justcut` automatisch). Nicht nach
   Aufnahmen fragen; nach dem Video eine Zeile: Beispiel-Aufnahmen genommen, eigene gehen über das „+“ im Chat (Handy:
   Anhänge nach `~/NLS/Material/JustCut`; sonst filebin.net und `node install/nls.mjs eingang --link <Adresse>`).
   Anzahl ohne Angabe 1; Querformat nur bei Just Cut und Storytelling; Titel oder Thema optional (`--titel`).
2. Läuft NLS Local? `node install/nls.mjs status` (sonst `node install/nls.mjs start`).
3. Bestellen: `node install/nls.mjs neu <justcut|storytelling|slideshow|viral|ki> [--titel "…"] [--anzahl N] [--quer]`.
   Auf dem PC geht das genauso über die Seite (Adresse: `node install/nls.mjs adresse`).
4. Warten: `node install/nls.mjs warten` (läuft höchstens 9 Minuten, dann erneut aufrufen; Fortschritt kurz melden).
   - Exit **10**: ein Just-Cut-Video wartet auf deinen **Videoplan**. Skill `plan-video` (Datei
     `nls-studio/local/skills/plan-video.md`) genau befolgen, Plan schreiben, dann wieder `warten`. Dabei `variety` im
     Dump nutzen: Designs, die die letzten Videos nicht zeigten, an den Peaks andere Arten als im letzten Video,
     Fenster 0 (erste 3 Sekunden) immer mit Grafik, viele Grafiken (10-14 pro Minute).
   - Exit 11: noch nicht fertig (nur das Zeitlimit des Aufrufs), einfach wieder `warten`. Just Cut braucht oft über
     10 Minuten bis zum Plan; Status "WARTET AUF PLAN" heißt: jetzt du.
5. Fertig: Ergebnis prüfen (Status `fertig`, Datei existiert). Abwechslung prüfen: `~/NLS/variation.json` → `zuletzt`
   (Aufbau und Grafik-Designs des neuen Videos dürfen nicht dieselben sein wie beim Video davor; sonst beim nächsten
   Video einen neuen Look erfinden). Bei `fehler`: Meldung und `~/NLS/logs/worker.log` lesen,
   dann `/nls-hilfe`.
6. Liefern: PC: Pfad nennen (`~/NLS/Videos/<Format>/…`). Cloud/Handy: `node install/nls.mjs liefern --chat` und jede
   genannte Datei mit **SendUserFile** (display: "render") in den Chat schicken: Videos als MP4, Slideshows als einzelne
   Bilder + der Text zum Posten als Nachricht (keine ZIP). Satz dazu: "Antippen → Teilen → TikTok oder CapCut (oder
   Video sichern und in TikTok öffnen)". Nur wenn das nicht geht: `liefern --link` und den Link geben ("antippen, beim ersten Mal
   Proceed to download"; nicht gelistet, aber nicht passwortgeschützt, nach 6 Tagen weg; danach `liefern --loeschen`). Slideshows: kurz erklären, wie man die Bilder in TikTok als
   Foto-Slideshow postet.

Regeln der Formate: `docs/FORMATE.md` (falls vorhanden), eigene Regeln des Kunden: `eigene/VIDEO-RULES.md`.
Nie posten, nie die Qualität senken, Videos nur zu filebin.net/gofile.io (liefern) oder in
das eigene private Repo des Kunden hochladen.
