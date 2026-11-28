# ElevenLabs – Erzählerstimmen für die KI-Story

Erik erzeugt die Stimmen selbst bei ElevenLabs (elevenlabs.io → Text to Speech). Claude hatte keinen Zugang zum ElevenLabs-Konto. **Es gibt keinen API-Key im Repo.** Wer per API arbeitet, legt seinen Key lokal als Umgebungsvariable an und committet ihn nie.

## Was sicher bekannt ist

Die Einstellungen stehen im Dateinamen der Original-Downloads (`~/Downloads/6 Audios/ElevenLabs Erzaehlerstimmen/`):

```
ElevenLabs_2026-11-13T23_32_54_Ralf Benz - Meditation & Dokumentation_pvc_s50_sim75_v4.mp3
ElevenLabs_2026-11-16T19_24_34_Irene - Wise & Confident_pvc_s50_sim75_v4.mp3
ElevenLabs_2026-11-16T20_04_59_Ralf Benz - Premium Audiobook & Documentary_pvc_s50_sim75_v4.mp3
```

| Teil im Dateinamen | Bedeutung | Wert |
|---|---|---|
| `pvc` | Professional Voice Clone (Stimme aus der Voice Library) | – |
| `s50` | Stability | **50 %** |
| `sim75` | Similarity (Clarity + Similarity Enhancement) | **75 %** |
| `v4` | Modell-Version im Export | **v4** (das Modell, das bei Erik im TTS-Fenster eingestellt war) |

Style, Speed und Speaker Boost stehen nicht im Dateinamen. Vermutlich wurden die ElevenLabs-Standardwerte genutzt: **Style 0, Speed 1.0, Speaker Boost an**. Das ist **nicht bestätigt**, Erik bitte prüfen.

## Stimmen

| Stimme (Name in der ElevenLabs Voice Library) | Benutzt für | Voice-ID |
|---|---|---|
| Ralf Benz – Meditation & Dokumentation | erster Doku-Test 13.11. (44 s, nicht nummeriert) | **fehlt** |
| Ralf Benz – Premium Audiobook & Documentary | KI-Audio 8 (gleicher Text wie der Download vom 16.11.). KI-Audio 1 ist auch Ralf Benz, welche der beiden Varianten ist unklar | **fehlt** |
| Rebecca Green | KI-Audio 2 | **fehlt** |
| Daniel | KI-Audio 3 | **fehlt** |
| Irene – Wise & Confident | KI-Audio 4 | **fehlt** |
| Chris | KI-Audio 5 | **fehlt** |
| Piero | KI-Audio 6 | **fehlt** |
| Helena | KI-Audio 7 | **fehlt** |
| Ela | KI-Audio 9 | **fehlt** |
| Clara | KI-Audio 10 | **fehlt** |

**Voice-IDs nachtragen:** In ElevenLabs → *My Voices* → Stimme anklicken → ⋯ → *Copy Voice ID*. Die ID ist kein Geheimnis und darf hier eingetragen werden, der API-Key aber nicht.

## Einen Text vertonen (Schritt für Schritt)

1. Text aus `texte.md` nehmen, oder einen neuen mit dem Prompt aus ANLEITUNG.md Abschnitt 6 schreiben. Regeln: immer „18“, kein Dubai, keine schlechten Verhältnisse, nicht „verschenken“, CTA am Ende („Kommentiere ‚Skill‘ / ‚Start‘ / ‚Zusammenarbeit‘“).
2. elevenlabs.io → **Text to Speech** öffnen.
3. **Stimme** wählen: eine aus der Tabelle. Möglichst eine andere als bei den letzten Videos, Erik wechselt die Stimmen bewusst durch.
4. **Modell**: v4 (wie bisher).
5. **Einstellungen**: Stability 50 %, Similarity 75 %. Style, Speed und Speaker Boost auf Standard lassen (siehe oben).
6. Text einfügen. Zahlen so schreiben, wie sie gesprochen werden sollen („80.000 Euro“, „0,02 Prozent“). Ein Fragezeichen erzeugt die Pause bei „Der Unterschied?“.
7. **Generate**, anhören, bei Versprechern neu generieren.
8. Als MP3 herunterladen. Ablegen als `~/Downloads/6 Audios/KI-Story Audios/KI-Audio <nächste Nr>.mp3` und eine Zeile in `KI-Audio-Liste.txt` ergänzen (Nummer, Länge, Stimme, Textanfang).
9. Dann weiter mit ANLEITUNG.md Abschnitt 2 (Transkribieren → Schnittliste → Rendern).

Länge: kurz ~20–25 s (die bisherigen 10 Audios), lang ~35–45 s.
