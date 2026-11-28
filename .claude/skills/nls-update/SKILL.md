---
name: nls-update
description: Holt eine neue Version von NLS Local aus dem Vorlagen-Repo, behält dabei die eigenen Variationen des Kunden und löst Konflikte. Benutzen, wenn der Kunde nach Updates fragt oder der Verkäufer eine neue Version angekündigt hat.
---

# Update

1. Ungespeicherte Änderungen? `git status`. Wenn ja: kurz mit dem Kunden klären, dann
   `git add -A && git commit -m "Stand vor Update"`.
2. `node install/update.mjs --check` zeigt die eigene und die neueste Version. Nichts Neues: fertig.
3. `node install/update.mjs` legt den Branch `sicherung/vor-update-<Zeit>` an und führt die neue Version zusammen.
4. Exit 2 heißt Konflikte. Für jede Datei:
   - Dateien unter `eigene/` und Dateien mit Präfix `eigene-`: die Version des Kunden behalten.
   - `VIDEO-RULES.md` und andere Regel-Dateien: beide Seiten zusammenführen, nichts von beiden verlieren.
   - Code mit einer eingebauten Variation des Kunden: die neue Version nehmen und die Variation darin wieder ergänzen.
   - Alles andere: die neue Version nehmen (`git checkout --theirs <datei>`).
   Dann `git add -A && git commit --no-edit`.
5. Den Installer nochmal laufen lassen (er installiert nur Geändertes: Node- und Python-Pakete, neues Materialpaket).
6. `cd nls-studio && npm test` und `npm run local:check` müssen grün sein. Sonst beheben oder, nach Rückfrage beim
   Kunden, mit `git reset --hard sicherung/vor-update-<Zeit>` zurück.
7. `git push`. Dem Kunden in 2-3 Sätzen sagen, was neu ist (aus `git log` der neuen Version).

Installiert mit dem Ein-Zeilen-Befehl (Ordner `NLS-Programm`): `origin` ist schon `ErroHD/nls-local`, das Update ist ein
`git pull` mit Zusammenführen. Cloud: `ErroHD/nls-local` muss der Sitzung zusätzlich hinzugefügt sein, sonst meldet
`update.mjs` das.
