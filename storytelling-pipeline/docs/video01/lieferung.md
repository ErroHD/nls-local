# Video 01 – Lieferung (2026-11-05)

**Aktuell: v3 Querformat `out/v01_v3_c.mp4`** (Stil-Check bestanden) und v2 Hochformat `out/v01_v2_a.mp4` (bestanden).
v1-Dateien (`v01_final_*`) sind überholt – dort lag die Verpixelung kurz auf dem Gesicht.


## Dateien
| Datei | Format | Dauer | Ton |
|---|---|---|---|
| `out/v01_final_a.mp4` | 1080 × 1920, 30 fps, H.264 High | 66,4 s | −16,0 LUFS, LRA 3,9 LU, Peak −1,5 dBTP |
| `out/v01_final_c.mp4` | 1920 × 1080, 30 fps, H.264 High | 66,4 s | −16,0 LUFS, LRA 3,9 LU, Peak −1,5 dBTP |

Ohne Musik gerendert, deshalb gibt es keine separate `_ohne_musik`-Version: beide Dateien sind
Stimme + SFX. Musik in TikTok darunter legen (12–15 dB unter der Stimme).

Projekte zum Weiterbearbeiten: `projects/v01-a/`, `projects/v01-c/` (HyperFrames 0.8.214,
`npx hyperframes preview` im Ordner). Neu erzeugen: `tools/build_v01.py --fmt a|c`.

## Selbstcheck (Phase 5)
- Wort-Sync: jedes Wort erscheint auf Whisper-Start + 1 Frame (gemessene Abweichung 0–2 Frames).
- Kein Text über Gesicht/Mund (A: Shirt-Höhe; C: unter dem Kinn), Safe-Zone A eingehalten.
- Verpixelt: Browser-Tableiste mit Personenname und URL auf dem Dashboard (1,55–3,65 s), in A und C geprüft.
- Schwarz nur am Ende (0,77 s). Keine Phrase doppelt. Lint 0 Fehler, `check` ok.
- Korrigiert während des Baus: grauer Fensterrahmen lag über dem Gesicht, roter Strich blieb stehen,
  Wortsuche verwechselte wiederholte Wörter („ohne, ohne, ohne“), unverpixelte Tableiste im Querformat,
  Text im Querformat am Mund.

## Cover-Hooks (3 Vorschläge)
1. **18 Jahre. 50.000 € in 30 Tagen?**
2. **2 Wochen nichts. Dann: Klick.**
3. **Kein Get-Rich-Quick – so verdiene ich mein Geld**

## Caption
> 2 Wochen nur Absagen – dann ein Gespräch, 20 Minuten, 450 €. So funktioniert mein Business,
> ohne eigenes Produkt und ohne Startkapital. Kommentier „SKILL“ und ich schick dir meine
> kostenlose Anleitung.

## Hashtags
`#onlinebusiness` `#vertrieb` `#selbstständigmachen` `#sales` `#mindset`

## Entschieden (2026-11-05)
- 50.000 € (alle Accounts) bleibt groß, auch wenn der Screen einen Account mit 44.014,70 € zeigt.
- „seit 4 Jahren“ ist richtig.
- Musik legt der Nutzer selbst an; Renders bleiben ohne Musik.

## Früher offen
- **50.000 € vs. Screen:** Gesagt wird „letzte 30 Tage mit allen Accounts über 50.000 €“, der
  Screen zeigt einen Account mit 44.014,70 €. Aufmerksame Zuschauer sehen den Unterschied.
- **„seit 4 Jahren“** bei 18 Jahren – Versprecher oder richtig? Steht nur klein im Bild.
- **Einkommensversprechen:** TikTok drosselt solche Videos oft; ggf. Caption ohne Zahlen.

## Clean Cut quer (2026-11-05)
`out/v01_clean_c.mp4` – 1920×1080, 66,8 s, −16 LUFS. Nur A-Roll: kein Text, keine B-Roll, keine SFX, kein Blur.
Gebaut mit `tools/cut_clean.py`: Pausen > 0,45 s raus, Wörter mit Luft (kein abgeschnittenes Wortende),
Wechsel weit/eng bei jedem Schnitt, Einstellungen ≤ ~5 s, Laptop-Shot unterhalb der Tab-Leiste gerahmt
(Kundenname nie im Bild), ruhiges Standbild über den Kameraschwenk. Whisper-Gegenprobe: kein Wort fehlt.
