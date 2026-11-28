# 07 — ARBEITS-PROMPTS FÜR CLAUDE

Vier Prompts. A ist der Alltag, B und C sind Werkzeuge, D ist der Fall "es sieht
immer noch falsch aus".

Voraussetzung: Master-Prompt aus `00_START-HIER.md` ist gesetzt und die Dateien
01–06 sind als Projekt-Wissen hinterlegt.

---

## PROMPT A — EDL für einen neuen Clip

```text
Baue die EDL nach dem Master-Prompt (Dark Tech / Card-Slam, 16:9).

TRANSKRIPT mit Zeitstempeln:
<hier komplett einfügen, mit Zeitmarken>

VORHANDENE ASSETS (nur diese verwenden):
a_01_hook.mp4      - Sprecher, ruhig, Front
a_02_these.mp4     - Sprecher, Betonung
b01_skyline_night  - Skyline Nacht, Regen
b04_subway_mono    - U-Bahn, Menschen, mono
b07_hands_laptop   - Hände tippen, mono
ki01_chrome_tunnel - Chrome-Tunnel, 6 s
...

THEMA: <in einem Satz>
SCHLUESSELWOERTER (muessen als CARD erscheinen, max 4): <wort1, wort2, wort3>
HOOK-ANGEBOT (der erste Satz, den ich sage): <wörtlich>
ZIEL: <Aufmerksamkeit | Verkauf | Autoritaet>
GESAMTLAENGE ZIEL: <z. B. 48 s>
```

**Was zurückkommen muss:** EDL-Tabelle + Asset-Tabelle + die zwei Kennzahlen-Zeilen.
Wenn Prosa kommt, ist der Master-Prompt nicht gesetzt — dann nachschieben:
"Antworte nur mit den zwei Tabellen."

---

## PROMPT B — Lücke schließen

```text
Für Shot #<n> fehlt mir Material.
Gib mir:
1. den Stock-Suchbegriff aus 06 (englisch, plus eine Alternative),
2. wenn es kein Stock gibt: einen KI-Generierungs-Prompt nach dem Muster aus 06,
3. das passende Grade-Preset,
4. zwei Ersatz-Shots, die dramaturgisch dasselbe leisten.
```

---

## PROMPT C — QC gegen die Sollwerte

```text
Hier ist meine Fassung. Prüfe sie gegen die Sollwerte aus 01 und liste JEDE
Abweichung mit Ist-Wert und Soll-Wert, sortiert nach Schwere (schwer zuerst).

A-Roll-Anteil: <Prozent>
Schnittanzahl: <n>
Durchschnittliche Shot-Laenge: <s>
Laengster Shot ohne Insert: <s>
Anzahl Nicht-Hard-Cuts: <n>
Erster Cut bei: <s>
Cards: <n>, davon mit mehr als 3 Woertern: <n>
Betontes Wort und Akzentfarbe gleichzeitig im selben Shot: <ja/nein>
Grain + Vignette ueber 100 % der Laufzeit: <ja/nein>
Whoosh auf wie vielen Cuts: <n von n>

Keine Lobreden, keine Zusammenfassung. Nur Abweichungen und die 3 konkreten
Aenderungen, die den groessten Effekt haben.
```

**Warum das funktioniert:** Du zwingst Claude in eine Prüfrolle gegen Zahlen. Das ist
eine völlig andere Aufgabe als "erschaffe einen Stil" — und die kann ein Modell
tatsächlich zuverlässig.

---

## PROMPT D — Reparatur, wenn es "immer noch nicht wie die Referenz" aussieht

```text
Das Ergebnis wirkt nicht wie die Referenz. Arbeite diese Diagnose in dieser
Reihenfolge ab und sage mir pro Punkt, ob es zutrifft (ja/nein) mit Begruendung
in einem Satz:

1. Rhythmus: Sind mehr als 15 % der Shots laenger als 2,5 s?
2. Rhythmus: Gibt es A-Roll-Strecken ueber 3,5 s ohne Insert?
3. Schnitt: Sitzt ein Cut mitten in einem Wort statt auf einem Wortanfang?
4. Text: Stehen mehr als 3 Woerter gleichzeitig im Bild?
5. Text: Fehlt der Pop-in (fadet der Text stattdessen ein)?
6. Text: Ist keine Card wirklich vollbildgross (unter 260 px)?
7. Bild: Fehlt der Schwarz-Weiss-Anteil im B-Roll (unter 35 % der B-Roll-Zeit)?
8. Bild: Fehlt Grain oder Vignette?
9. Ton: Fehlt ein Whoosh auf einem Cut?
10. Ton: Ist die Musik lauter als -18 dB unter der VO?
11. Struktur: Gibt es einen Intro-Shot vor dem Hook?
12. Struktur: Fehlt der eine Climax-Moment (Letterbox/Whip)?

Nenne danach die 3 Punkte, die am wahrscheinlichsten die Ursache sind — in der
Reihenfolge, in der ich sie fixen soll, mit der jeweiligen konkreten Aenderung.
```

**Das ist der eigentliche Trick an der Sache.** In 9 von 10 Fällen ist die Ursache
nicht "der Stil ist falsch", sondern Punkt 1, 2 oder 5: zu lange Shots, zu lange
A-Roll-Strecken, Text der ein- und ausfadet. Genau das macht den Unterschied zwischen
"ähnlich" und "1:1".

---

## PROMPT E — Asset-Beschaffung als Tabelle

```text
Liste mir alle Assets, die ich fuer diese EDL beschaffen muss, als Tabelle:
ID | Typ | Beschreibung | Stock-Suchbegriff (englisch) ODER KI-Prompt | Dauer | Grade-Preset
Sortiert nach Dreh-Reihenfolge (A-Roll zuerst, dann B-Roll, dann KI, dann GFX).
Keine Erklaerung.
```

---

## Kleine Regeln für den Umgang mit Claude

- **Nie "mach es wie das Video".** Immer: "nach dem Master-Prompt".
- **Immer Zeitstempel.** Ohne die kann kein Modell Timing bauen.
- **Immer Asset-Liste.** Sonst erfindet es Shots, die du nicht hast.
- **Eine Änderung pro Nachricht.** "Kürzer und mehr Cards und anderer Hook" ergibt Matsch.
- **Bei Ausschweifen:** "Nur die Tabelle." Zwei Wörter, wirkt sofort.
- **Wenn Claude ausweicht** ("als KI kann ich keine Videos sehen"): das ist korrekt —
  deshalb liefert es keine Bildbewertung, sondern eine EDL. Genau dafür ist der
  Master-Prompt gebaut.
