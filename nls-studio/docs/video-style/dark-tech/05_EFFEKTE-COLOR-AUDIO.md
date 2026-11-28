# 05 — EFFEKTE, COLOR, AUDIO

---

# A) EFFEKT-STACK (in dieser Reihenfolge auf die Timeline legen)

| # | Effekt | Werte | Wo |
|---|---|---|---|
| 1 | Zoom-Punch | 100 → 112 % in 4 Frames, Ease-Out, Anker auf Gesicht | jeder 2. A-Shot |
| 2 | Whip-Pan | 6–8 Frames, directional blur 0 → 220 px → 0, +50 px Translate | 1–2× pro Video |
| 3 | Letterbox-Slide | Balken 0 → 140 px oben+unten (2.35:1), 10 Frames, Ease-Out | Climax / CTA |
| 4 | Micro-Flash | Weiß 12 % Opacity, 2 Frames an / 4 Frames aus | bei IMPACT |
| 5 | Shake | 2 px Amplitude, 3 Frames, horizontal | bei Thud |
| 6 | RGB-Split | 1 px, 2 Frames | maximal 1× pro Video |
| 7 | Speed-Ramp | 100 % → 85 % über 6 Frames auf Betonung | optional, B-Roll |
| 8 | Grain | 35 mm, 6 % Opacity, Größe 1,2, Seed animiert | ganzer Film |
| 9 | Vignette | radial, −0,35 Stops am Rand, 60 % Weichheit | ganzer Film |

**Verboten:** Crossfade, Glitch-Pack, Lens-Flare, Bloom, Halation, Warp-Stabilizer,
3D-Kameraflug, Partikel, Farbverläufe, animierte Hintergrund-Loops.

---

# B) COLOR — drei Presets

## 1. `A_ROLL` (Sprecher)
| Regler | Wert |
|---|---|
| Belichtung | +0,05 |
| Kontrast | 1,06 |
| Lift | −0,01, Schatten leicht +Blau (Hue 210, Sat 12) |
| Gamma | −0,03 |
| Gain | +0,03 warm (Hue 35, Sat 8) |
| Sättigung | 96 % |
| Hautton-Schutz | Qualifier auf Haut, Hue halten, alles andere darf kippen |
| Schwarzpunkt | 0 → 0 (kein Faded Black) |

## 2. `MONO` (harte Schwarz-Weiß-B-Roll)
| Regler | Wert |
|---|---|
| Sättigung | 0 |
| Kontrast | 1,25 |
| Lift | −0,01 |
| Gain | +0,02 |
| Schatten-Note | +2 Blau, damit es nicht flach wirkt |
| Grain | 8 % (etwas mehr als im Rest) |

## 3. `NIGHT` (Nacht / kühl)
| Regler | Wert |
|---|---|
| Weißabgleich | 4200 K, Tint +4 |
| Schatten | +8 Blau |
| Sättigung | 82 % |
| Kontrast | 1,10 |
| Highlights | −10 (rolloff) |
| Lichter | leicht cyan (Hue 190) |

**Reihenfolge:** Grade → Grain → Vignette. Grain und Vignette liegen über allem,
auch über Cards und Grafiken. Das ist der Grund, warum die Referenzen wie ein Stück wirken.

---

# C) AUDIO

## 1. VO-Chain (Sprecher)
| Schritt | Wert |
|---|---|
| Highpass | 80 Hz, 12 dB/Okt |
| Gate | −55 dB, Attack 2 ms, Release 120 ms |
| De-Esser | 5 kHz, −3 dB |
| EQ | +2 dB @ 3 kHz (Präsenz), −2 dB @ 400 Hz (Muff), −1 dB @ 8 kHz (Schärfe) |
| Kompressor | 3:1, Attack 8 ms, Release 80 ms, 6 dB Gain Reduction |
| Limiter | −1 dBTP |
| Ziel | −14 LUFS integriert |
| Raum | keiner. Trocken. Kein Hall, kein Reverb. |

## 2. Musik
- Genre: dark minimal Trap / Ambient Tech, instrumental, keine Vocals.
- 115–125 BPM, Tonart Moll (A-Moll / F-Moll), 808-Sub, sparsame Hi-Hats.
- Pegel: −18 bis −22 dB unter der VO.
- Sidechain-Ducking: −6 bis −8 dB, Attack 10 ms, Release 250 ms.
- Aufbau: In den ersten 2 s darf die Musik noch nicht voll da sein, sie steigt bis
  Sekunde 6 auf Zielpegel (sonst wirkt der Hook zu voll).
- Ende: Musik läuft 0,5 s nach dem letzten Bild aus, kein Fade über 2 s.

## 3. SFX-Map (Pflichtliste)
| Ereignis | Sound | Pegel | Panorama |
|---|---|---|---|
| Jeder Schnitt | Whoosh 0,2–0,4 s | −18 dB | folgt Bewegungsrichtung |
| Jede CARD | Sub-Thud 60 Hz | −12 dB | Mitte |
| IMPACT | Thud + Impact | −10 dB | Mitte |
| UI-Klick | Click | −22 dB | Mitte-rechts |
| Panel/Liste | Slide-Pop | −24 dB | Mitte |
| Doodle-Element | Papier-Swoosh | −20 dB | links/rechts je nach Position |
| Climax | Riser 1,5 s davor | −20 dB | Mitte |
| Mask-Reveal | Riser + Whoosh | −22 dB | Mitte |
| Geld/Zahlen-Shots | Cash-Foley | −24 dB | breit |

**Regel:** Kein Sound auf einem Cut ohne Bildwechsel und kein Bildwechsel ohne Sound.
Stille ist im ganzen Video verboten — es läuft immer Sprache oder Musik.

## 4. Mix-Reihenfolge
1. VO auf −14 LUFS bringen.
2. Musik auf −20 dB relativ, Sidechain setzen.
3. SFX einspielen, alle auf die Liste pegeln.
4. Master-Limiter −1 dBTP, Gesamt-Loudness −14 LUFS prüfen.
5. Auf Handy-Lautsprecher hören: Die VO muss klar vor der Musik stehen, die Thuds
   müssen spürbar, aber nicht matschig sein.

---

# D) WAS DER LOOK NICHT IST (Negativliste, gegen "Claude erfindet was")

- kein MrBeast-Look (keine grellen Farben, keine Riesengesichter, keine Sound-Spam-Dichte)
- kein Vaporwave / Neon / Glitch
- kein Corporate-Weiß (keine blauen Pfeile auf weißem Grund)
- kein Fotofilter-Look (keine Sepia, kein Fade, keine Light-Leaks)
- kein TikTok-Tanz-Edit (kein Beat-Sync auf Drops, kein Shake auf jedem Beat)
