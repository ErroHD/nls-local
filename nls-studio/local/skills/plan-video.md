---
name: plan-video
description: Writes the graphic plan for a waiting NLS Local Just Cut video (Claude in the loop, no API key). Use when NLS Local shows "Wartet auf Plan" or a <job>.dump.json lies in the NLS folder "Pläne".
---

# Videoplan schreiben (NLS Local, Claude in the loop)

NLS Local rendert ohne eigenen Anthropic-Schlüssel. Bei **Just Cut** hält der Worker vor den Grafiken an, schreibt das
Transkript mit Wortzeiten nach `<NLS-Ordner>/Pläne/<job>.dump.json` und wartet auf `<job>.plan.json` im selben Ordner.
Du (Claude Code in der Sitzung des Kunden) schreibst diesen Plan. Kommt in der eingestellten Zeit (Standard 20 min) keiner,
plant der Worker nach festen Regeln.

## Ablauf

1. Wartende Pläne finden: Ordner `Pläne` im NLS-Ordner (Standard `~/NLS/Pläne`; auf der Seite unter Einstellungen →
   Status steht der genaue Pfad). Jede `*.dump.json` ohne passende `*.plan.json` wartet.
2. Die Dump-Datei lesen. Sie enthält:
   - `text`: das ganze Video (Kontext), `topic`: das Thema, das der Kunde beim Bestellen eingetragen hat (oder leer;
     nur Kontext, kein Text fürs Bild, solange es nicht gesagt wird),
   - `first_window_start`: wann das erste Grafik-Fenster beginnt (Sekunden; seit 2026-11-29 immer ≤ 2,75 s),
   - `variety`: der **Aufbau** dieses Videos (`aufbau`: Einstieg, Dichte-Kurve, Rhythmus, Länge, Ende), die Designs je
     Grafik-Art in der Reihenfolge, in der dieses Video sie nimmt (`designs`), was die letzten Videos zeigten
     (`zuletzt_gezeigt`) und das Theme,
   - `windows`: die Grafik-Fenster `{ i, start, end, max_end, hint, role, before, now, words, clauses }`:
     - `hint`: was die Aufbau-Vorlage dort erwartet (`number`, `negation`, `steps`, `call`, `statement`), `role`:
       `open` (die Grafik der ersten 3 Sekunden), `end` (das Ende des Aufbaus), `fill` (für die Dichte ergänzt), `plan`.
       Der Hinweis ist ein Vorschlag: was gesagt wird, entscheidet,
     - `now` ist, was in diesem Fenster gesagt wird, `words` sind `[Wort, Sekunde ab Fensterbeginn]`,
     - `max_end`: spätestens hier muss die Szene vorbei sein (da beginnt die nächste),
     - `clauses`: die ganzen Teilsätze, die am Anfang des Fensters beginnen, `{ text, start, end, whole, fits }`
       (Sekunden im Video; `whole` = endet mit Satzzeichen, `fits` = ist vor `max_end` ausgesprochen),
   - `plan_file`: genau dorthin schreibst du.
3. Für jedes Fenster eine Szene wählen (Regeln unten) und die Datei **`plan_file`** als JSON schreiben. Erst in eine
   Hilfsdatei schreiben und dann umbenennen ist nicht nötig: der Worker liest nur gültiges JSON und wartet sonst weiter.
4. Fertig. Der Worker liest den Plan innerhalb von 2 s und rendert weiter; auf der Seite läuft der Ring weiter.

## Format (pro Fenster eine Zeile)

```json
{ "scenes": [
  { "i": 0, "comp": "lcounter", "title": "Letzte 30 Tage", "items": [], "center": "", "stamp": "", "value": 50000, "suffix": "€", "winner": 0, "phrase": "" },
  { "i": 1, "comp": "lstamp", "title": "", "items": ["Nur zum Flexen"], "center": "", "stamp": "NEIN", "value": 0, "suffix": "", "winner": 0, "phrase": "" },
  { "i": 2, "comp": "jkinetic", "title": "", "items": [], "center": "", "stamp": "", "value": 0, "suffix": "", "winner": 0, "phrase": "eine Minute für deine Zukunft" },
  { "i": 3, "comp": "none", "title": "", "items": [], "center": "", "stamp": "", "value": 0, "suffix": "", "winner": 0, "phrase": "" }
] }
```

`i` ist die Nummer des Fensters aus dem Dump. Alle Felder angeben (leer bzw. 0, wo nichts passt).

| comp | wann | Felder |
| --- | --- | --- |
| `lstamp` | er räumt mit Annahmen/Fehlern auf („das bringt nichts“, „nicht X“) | `items` 1-3 falsche Annahmen (je 2-5 Wörter), `stamp` Urteil in 1 Wort (FALSCH, NEIN, 0 €), `title` optional |
| `lcounter` | er nennt eine konkrete Zahl/Summe | `value`, `suffix` (€, Kunden, %), `title` = worum es geht |
| `lcurve` | Wachstum über Zeit | `value` (Endwert), `suffix`, `items` 2-3 Meilensteine, so wie gesagt (kurz: sie stehen an der Kurve), sonst leer, `title` |
| `lbars` | Vergleich vorher/nachher, A gegen B mit Zahlen | `items` genau 2 Labels, `winner` = erster Wert, `value` = zweiter Wert, `suffix` |
| `lgears` | Ablauf/System aus 2-3 Schritten | `items` = Schritte (1-2 Wörter), `title` |
| `lorbit` | 3-5 Kanäle/Dinge um eine Mitte | `center` (1 Wort), `items` 3-5 |
| `jkinetic` | starke Aussage ohne Bildidee | `phrase`: ein ganzer Teilsatz, 3-7 Wörter, **wörtlich und am Stück gesagt**, der am **Anfang** des Fensters beginnt (am besten ein Eintrag aus `clauses` mit `fits: true`) |
| `kommentar` | er ruft zum Kommentieren/Schreiben auf (`hint: call`) | `title` = das gesagte Verb („Kommentiere“, „Schreib“), `phrase` = das Wort, das kommentiert werden soll (gesagt, 1 Wort) |
| `none` | nichts Sinnvolles zu zeigen | – |

Optional in jeder Zeile: **`"design"`**: ein Name aus `variety.designs` der passenden Art (z. B. `"dngold"` für eine
Zahl, `"dxslash"` für eine Absage, `"dtmarker"` für eine Aussage, auch `eigene-…`). Ohne `design` nimmt der Worker das
nächste noch nicht gezeigte Design der Art. Nie zweimal dasselbe Design in einem Video, und möglichst keins aus
`zuletzt_gezeigt`.

## Regeln (vom Kunden abgenommen, docs/FORMATE.md „Just Cut“)

- **Ergänzen, nicht spiegeln (Kunde 2026-12-05, Referenz @poehmerers „Schick das an Claude“):** Grafiken zeigen
  **visuell**, was er sagt (Zahl, Ablauf, Absage, Vergleich), nur **Stichpunkte**, kein Satz, der gleichzeitig als
  Untertitel läuft. `jkinetic` wiederholt das Gesagte als Text: höchstens **1×** pro Video und nur am Anfang
  (`role: open`); sonst lieber eine Grafik mit Bild oder `none`. Labels 1–2 Wörter.
- **Ein Fokuspunkt:** nie gleichzeitig oben, Mitte und unten etwas; die Grafik ist in ihrem Moment das Einzige
  neben ihm.
- **Safe Zone:** nichts rechts unten und unten (Kommentare, Likes, Beschreibung).

- **Nichts erfinden: alles, was im Bild steht, wird gesagt.** Labels kurz, korrektes Deutsch, aus dem Gesagten (Groß-/
  Kleinschreibung und Satzzeichen darfst du richten). Keine Zahlen erfinden, keine Zusätze („nach 6 Monaten“, „Umsatz“,
  „Monat 1“), wenn sie nicht gesagt werden. Eine Zahl nur, wenn sie im Fenster gesagt wird. Was du leer lässt, bleibt leer
  (die Szenen haben keine Ersatz-Texte mehr).
- **Kinetic-Text vom Anfang des Fensters:** die Szene beginnt mit dem ersten Wort der `phrase` und endet nach dem letzten.
  Ein Satz vom Ende des Fensters lässt die Bühne vorher leer, einer über `max_end` hinaus wird abgeschnitten. Darum: den
  Teilsatz nehmen, der am Fensteranfang beginnt (`clauses`), ganz (bis zum Komma/Punkt), und nur wenn `fits: true`.
  Eine `phrase`, die so nicht am Stück gesagt wird oder nicht passt, lässt der Worker weg (steht im Log: „weggelassen“).
- Variation: jede Szene höchstens 2× pro Video, `jkinetic` höchstens 1× (siehe „Ergänzen, nicht spiegeln“), nie
  zwei gleiche direkt nacheinander. **`none` dazwischen zählt nicht:** der Worker vergleicht mit der letzten gezeigten
  Szene und lässt eine gleiche `comp` still weg, auch mit anderem `design` (zwei `jkinetic` mit nur `none` dazwischen →
  die zweite fehlt). Aussagen darum mit Zahlen, Absagen und Abläufen abwechseln. Lieber `none` als eine Wiederholung
  oder ein sinnloses Bild. **Wenige Grafiken (Kunde 2026-12-07):** „wirklich cleane Untertitel und nur ab und zu paar
  Motion Graphics … nicht scammy“: plane nur die stärksten Momente (eine Zahl, ein Vergleich, ein Ablauf, eine Absage),
  etwa 4–5 pro Minute, mindestens ~8 s auseinander, alles andere `none`. **Referenz (Kunde 2026-12-08, „so sieht ein gutes Beispiel aus“):** nur er und ruhige Vollbild-Grafiken, **keine Clips**; der Worker setzt dazu selbst eine helle Zahlenkarte („10 Stunden“) und einen getippten Satz auf Farbfläche. Der Worker behält ohnehin nur so viele
  (`cleanGraphics`), reine Aussagen fallen zuerst weg.
- **Referenz-Grafiken (Kunde 2026-12-08, TikTok ZGd4yRpva, „solche Motion Graphics … immer Variationen“):** der
  Worker setzt sie selbst, du planst sie nicht: 3D-Handy mit hochzählendem Umsatz als Hook (Betrag in den ersten
  Sekunden gesagt), helle Zahlenkarte („ZEIT 10 Stunden“), getippter Kernsatz auf Farbfläche, ein großes Wort auf
  Farbfläche („GUTE“), Kommentar-Handy beim Aufruf („Kommentiere „WORT““). Jedes Video hat einen Grafik-Look, der
  wechselt: `ref` (vor allem diese Grafiken, deine nur dazwischen), `mix` (deine plus ein paar davon), `lib` (deine,
  eine Zahlenkarte). Plane darum weiter nur die stärksten Momente, **mit ≥ 6 s Abstand**, damit Platz bleibt.
- **Fenster 0 (`role: open`) beginnt bis 2,75 s: dort immer eine Grafik, nie `none`** (harte Regel: eine Grafik in den
  ersten 3 Sekunden). Passend zum Einstieg im Aufbau: `number` → die gesagte Zahl (`lcounter`), `question`/`statement` →
  der gesagte Teilsatz (`jkinetic`), `cold` → Vollbild ab 0,25 s, `graphic` → die stärkste Grafik des Fensters. Lässt du
  es weg, setzt der Worker selbst eine Aussage-Grafik aus dem Gesagten.
- Das Ende folgt dem Aufbau: `call` → `kommentar` auf dem Aufruf, `statement` → der letzte Teilsatz, `clean` → keine
  Grafik in den letzten Sekunden (es gibt dort auch kein Fenster).
- Den **Aufbau nicht nachbauen wie im letzten Video**: andere Szenen-Arten an den Peaks, andere Designs (siehe oben).
- Immer „High-Ticket Sales“, nie nur „Sales“. Zielgruppe arbeitende Leute, nie Schule/Studium.
- Nichts Scammiges: keine „Beleg“-Grafik, lieber „Kontostand“/„Dashboard“.
- Die Grafik erscheint auf dem gesprochenen Wort: der Worker setzt die Zeiten selbst, du wählst nur Szene und Texte.
- **Höchstens 2 Sekunden pro Grafik** (Benya, 2026-12-14): `phrase` darum kurz (2–5 Wörter, in ~1,5 s gesagt), Listen
  höchstens 3 Stichpunkte. Freie Szenen mit eigenen Zeiten: `end - start` ≤ 2,0. Der Worker kürzt Längeres.

## Freies Format (nur wenn nötig)

Statt `i` darf eine Szene eigene Zeiten und Variablen tragen, wie im abgenommenen Plan
`examples/justcut-approved-graphic-plan.json`: `{ "start": 18.5, "end": 22.4, "comp": "produkt", "land": 1.4, "vars": { ... } }`.
Dann gelten Start/Ende in Sekunden des Videos (aus `all` im Dump) und die Variablen der Szene in
`nls-studio/mograph/compositions/<comp>.html`. Im Zweifel das Fenster-Format oben nehmen.

## Prüfen

- Gültiges JSON mit `scenes` als Liste? Jede `i` aus dem Dump höchstens einmal?
- Jede `phrase` steht wörtlich in `now` des Fensters und beginnt in den ersten ~1,5 s des Fensters? Jedes Label ist gesagt?
- Die Seite zeigt unter Einstellungen → Status den Auftrag nicht mehr als wartend, sobald der Worker den Plan gelesen hat.

## Motion-Graphics-Bibliothek

Ein Teil der Grafiken wird nach deinem Plan automatisch zu einer Bibliotheks-Grafik **desselben Inhalts** (Familie des
Videos im Dump unter `variety.bibliothek`). Du planst weiter nur Inhalt und Wörter; schreibe Zahlen, Listen und Aussagen
so, wie sie gesagt werden, dann passen alle Varianten. Neue Einträge: `local/skills/nls-variation.md`.

## Untertitel korrigieren (Kunde 2026-12-03)

„Untertitel immer passend zu dem, was gesagt wird … viel umgangssprachlich.“ Lies beim Planen den ganzen `text` aus
dem Dump. Wörter, die die Erkennung offensichtlich falsch gehört hat (kein Wort, das er sagen würde, oder sinnlos im
Satz), korrigierst du in der Plan-Datei mit `"fixes": [["gehört", "richtig"], ...]` neben `"scenes"`. Ein Eintrag
ersetzt ein ganzes Untertitel-Wort (Groß-/Kleinschreibung egal, Satzzeichen bleiben). Nur eindeutige Fehler; Umgangs-
sprache, die er wirklich sagt („nimm“, „hab“, „Bro“), bleibt.
- Abwechslung (Kunde 2026-12-09): schau in der Dump-Datei, welche Grafik-Typen die letzten Videos hatten, und nimm andere. Höchstens 2× jkinetic je Video; jedes Video soll sichtbar anders aussehen.
