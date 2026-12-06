# Beat-Edits (Format „edits“, Erik 2026-12-06)

Erst spricht der Creator (Grundvideo im 1:1-Quadrat auf 1080×1920, Untertitel Wort für Wort, Musik leise darunter),
dann ~0,7–1,0 s Stille, dann der Beat-Drop: ab hier wechseln die Clips exakt auf den Beats. Regeln: `ANLEITUNG.md` im
Edit-Paket (Eriks Paket `NLS_Edit_Paket`).

| Teil | Wo |
| --- | --- |
| Code (dieser Ordner): `kit.py`, `engine/edit.py`, `engine/untertitel.py`, `engine/sound_analyse.py`, `run_edit.py` | Programm, kommt mit jedem Update |
| Material: `lib/g/` (Grundvideos), `lib/m/` + `lib/n/` (Edit-Clips), `lib/words.json` (Wortzeiten), `sounds/` (Sounds), `tools/fonts/` (Untertitel-Schriften) | `<NLS_HOME>/Edit-Paket/` (oder `NLS_EDIT_PAKET`), über ein Material-Delta |
| Verlauf pro Kunde: benutzte Kombis Grundvideo + Sound, Grundvideos, Sounds, Untertitel-Stile | `<NLS_HOME>/edits-verlauf.json` |

- Der Worker (`renderEditsJob` in `worker/worker.mjs`) ruft `run_edit.py` mit `NLS_EDIT_PYTHON` oder der NLS-venv auf.
  Titel/Thema beim Bestellen kann ein Grundvideo nennen („Burj14“) oder „Grundvideo+Sound“ („Ziele+Sky“).
- **Jede Kombi aus Grundvideo und Sound nur einmal pro Kunde.** Sind alle benutzt, sagt der Auftrag das (neue Sounds
  oder Grundvideos ins Paket).
- **Keine Effekte, kein Farbfilter** (harte Regel des NLS-Teams): Eriks alte Übergänge (Blitz, Zoom, Whip-Blur) und der
  Look „vivid“ sind aus; nur harte Schnitte auf dem Beat. `NLS_EDIT_FX=on` schaltet sie wieder ein. HDR-Clips ohne
  Tonkurve (wie `worker/lib/color.mjs`), jede Ausgabe als BT.709 markiert.
- **Der Sound wiederholt sich nie:** `nb` in `kit.SOUNDS` endet vor der Stelle, an der ein Sound von vorne anfängt
  (Sky: nb=9). Neue Sounds vor dem ersten Einsatz darauf prüfen.
- Neue Sounds / Grundvideos / Clips: in `kit.py` (`SOUNDS`, `BASES`, `TAG`, `ST`) eintragen, die Dateien ins Paket
  (neues Material-Delta). Nie „DeathBattle“, „DirtyCash“, „SexyBitch“.

Testen ohne Worker:

```
NLS_EDIT_PAKET=~/NLS/Edit-Paket python run_edit.py --paket ~/NLS/Edit-Paket --state /tmp/edits.json --work /tmp/edits --seed 7
```

Gemessen 2026-12-06 auf Eriks Mac: ein Edit in 47 s, Schnitt-zu-Beat-Abweichung (Median) 0,038 s, Farbe bt709.
