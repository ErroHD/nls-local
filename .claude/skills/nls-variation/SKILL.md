---
name: nls-variation
description: Fügt eine neue Variation zu NLS Local hinzu (Farbpalette, Untertitel-Look, Szene, Textbaustein, Sound), ohne die Qualität zu senken, mit Regel in eigene/VIDEO-RULES.md, Test und Testvideo. Benutzen, wenn der Kunde mehr Abwechslung oder einen eigenen Look will.
---

# Variation hinzufügen

Immer in dieser Reihenfolge. Nichts davon überspringen.

1. **Verstehen:** Was genau soll anders oder zusätzlich sein, für welches Format? Ein Beispielvideo oder Screenshot hilft.
   Vorhandene Variationen ansehen (Paletten, Untertitel-Stile und Szenen im Worker unter `nls-studio/worker/lib/`,
   Grafik-Szenen unter `nls-studio/mograph/`), damit die neue dazu passt.
2. **Regel zuerst:** in `eigene/VIDEO-RULES.md` einen Abschnitt anlegen: Name, Format, was sie tut, woran man sie im Video
   erkennt, was sie nie tun darf. Die Regeln aus `nls-studio/worker/VIDEO-RULES.md` (falls vorhanden) und
   `docs/FORMATE.md` gelten weiter und gehen vor.
3. **Ergänzen, nicht ersetzen:** die neue Variation neben die bestehenden in dieselbe Liste oder Struktur. Bestehende
   Varianten, Regeln und Tests bleiben unverändert. Eigene neue Dateien unter `eigene/` oder mit Präfix `eigene-`.
4. **Test:** einen Test für die Variation ergänzen (neben den vorhandenen `*.test.mjs` / `*.test.ts`).
   `cd nls-studio && npm test` muss komplett grün sein. Rot heißt beheben, nie Tests abschalten oder lockern.
5. **Testvideo:** `node install/nls.mjs neu <format> --titel "Test <Variation>"`, `warten`, ansehen (PC) bzw. `liefern`
   (Handy) und mit `examples/` vergleichen. Nur behalten, wenn es mindestens gleich gut ist.
6. **Speichern:** `git add -A && git commit -m "Variation: <Name>"` und `git push` (eigenes Repo des Kunden).

Nie: Auflösung oder Bitrate senken, Effekte abschalten, um Zeit zu sparen, Regeln aufweichen, Tests löschen,
`--force`-Pushes. Das Material aus dem Paket nicht verändern (es wird bei Updates geprüft); eigenes Material gehört nach
`~/NLS/Material/`.
