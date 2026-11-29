# Variation: neue Looks erfinden, ohne dass Videos gleich aussehen

Hunderte Kunden benutzen denselben Prompt. Damit nicht jeder dieselben Videos bekommt, mischt NLS Local pro Video:
Theme, Aufbau, Designs, Szenen und die **Motion-Graphics-Bibliothek** (1000+ strukturell verschiedene Grafiken,
`mograph/library/index.json`). Regeln: `local/RULES.md`.

## Was du (Claude des Kunden) regelmäßig tun sollst

`NLS_HOME/variation.json` sagt, wann ein neuer Look fällig ist (alle 5 Videos). Dann **eine** dieser Sachen:

1. **Neue Bibliotheks-Grafik registrieren** (kein Code): eine Datei `eigene/mglib/<name>.json` mit einem Eintrag oder
   einer Liste, Schema wie `mograph/library/index.json`:

   ```json
   [{ "a": "funnel", "m": "domino", "f": "glass", "c": "tilt", "x": "corners" }]
   ```

   - `a` Archetyp, `m` Bewegung, `f` Oberfläche, `c` Platzierung, `x` Akzent (`none`, `underline`, `burst`, `arrow`,
     `corners`); die erlaubten Namen stehen in `worker/lib/mglib.mjs` (`ARCHETYPES`, `MOTIONS`, `FINISHES`, `COMPS`).
   - Nur Kombinationen, die **noch nicht** im Index stehen und sich von jedem Eintrag in mindestens 2 der 4 Achsen
     unterscheiden. Prüfen: `node -e "import('./nls-studio/worker/lib/mglib.mjs').then(m=>{const l=m.loadLibrary({fresh:true});const e={a:'funnel',m:'domino',f:'glass',c:'tilt'};console.log(m.compatible(e.a,e.m,e.f,e.c), l.filter(x=>m.axisDiff(x,e)<2).map(x=>x.id))})"`
     muss `true []` ausgeben.
   - Der Ordner `eigene/` bleibt bei Updates erhalten.
2. **Neues Design** (`mograph/compositions/eigene-<art>-<name>.html`) oder **neue Dichte-Kurve**
   (`eigene/strukturen.json`), wie in `local/RULES.md` „Eigene Looks des Kunden“.

## Was nie passieren darf

- Nur umfärben ist keine Variation: Farben und Schrift kommen aus dem Theme des Videos.
- Keine erfundenen Zahlen oder Wörter: die Bibliothek füllt nur, was gesagt wurde (Slots `value`, `unit`, `label`,
  `items`, `phrase`, `word`, `a`/`b`). Keine kleinen oder Stunden-Beträge.
- Keine Blitze, kein Schwarzbild, kein harter Zoom; Text in 10–90 % der Breite, frei von den TikTok-Knöpfen rechts und
  dem Untertitel-Band unten.
- Keine CDN-Dateien, keine fremden Marken- oder Produktnamen, nur OFL/MIT-Schriften.

## Text-Stile (Untertitel, KI-Captions, Slideshows)

Jede Slideshow, jede KI-Story und jedes andere Video (Just Cut, Storytelling, Viral) bekommt **einen** Text-Stil aus
einem großen Pool. Innerhalb eines Videos bleibt der Stil gleich; die Abwechslung kommt von Video zu Video.

### Die drei Familien

| Familie | Wo | Code | Achsen |
| --- | --- | --- | --- |
| A Slideshow-Schrift | Foto-Slideshows | `shared/slideVariants.js` | Schrift, Groß/normal, Behandlung, Betonung, Größe, Laufweite, Zeilenabstand, Akzentfarbe |
| B KI-Story-Untertitel | KI-Stories | `worker/lib/kicaps.mjs` (`KI_AXES`) | Schrift, Groß/normal, Animation, Gruppierung, Höhe, Betonungsregel, Behandlung, Laufweite |
| C Untertitel allgemein | Just Cut, Storytelling, Viral | `worker/lib/capvariants.mjs` | Aufbau, Schrift, Groß/normal, Animation, Behandlung, Höhe, Strichstärke, Schlüsselfarbe |

Jede Variante unterscheidet sich von jeder anderen in mindestens zwei Achsen, die keine Farbe sind, und hat den
Bild-Test bestanden (dHash der Probe-Zeile, `local/tools/text-styles-library.mjs`). Eine Farbänderung allein ist nie
ein neuer Stil. Storytelling bleibt bei Eriks K1-Aufbau (slide, box, serif).

### Regeln, die immer gelten

- Ein Stil pro Video; ein Stil kommt für denselben Kunden erst wieder, wenn 85 % des Pools benutzt sind.
- Mindestgrößen wie nach der Korrektur ×1,25; Kontrast-Absicherung (Kontur, Schatten, Platte) wie bisher.
- Text in der sicheren Zone, höchstens 80 % der Breite. Nie Kleinschreibung erzwingen (KI, High-Ticket bleiben heil).
- Slideshows: „High-Ticket Sales“, große Schrift, Überschrift oben, Rest mittig.
- Mit Stil-DNA (Branch `variety`, `stil-dna.json`) werden die Achsen pro Installation gewichtet.

### Eigene Stile (`eigene/`)

Eigene Stile liegen im Kundenordner, nicht im Programm, und überstehen deshalb jedes Update:

```
<NLS_HOME>/eigene/text-styles/A/<name>.json   Slideshow-Schrift
<NLS_HOME>/eigene/text-styles/B/<name>.json   KI-Story-Untertitel
<NLS_HOME>/eigene/text-styles/C/<name>.json   Untertitel allgemein
```

Eine Datei ist eine Variante mit den Achsen ihrer Familie (fehlende Achsen nehmen den ersten Wert), zum Beispiel B:

```json
{ "font": "bebas", "case": "upper", "kit": "pop", "group": "short", "band": "low", "emph": "dense", "treat": "heavy", "track": 3 }
```

Erlaubte Werte stehen in den Achsen-Tabellen (`A_AXES`, `KI_AXES`, `C_AXES`). Eine Datei mit einem unbekannten Wert
wird übersprungen und im Log genannt. Der Stil heißt dann `B-eigen-<name>` und kommt in den normalen Wechsel.

### Abschalten

`SLIDE_STYLE=<id>` / `KI_VARIANTS=off` / `CAP_VARIANTS=off` erzwingen einen Stil bzw. die alten Looks.
Übersicht mit allen Varianten: `Desktop\NLS-Text-Styles-Bibliothek` (Kontaktbögen und Animations-Proben).
