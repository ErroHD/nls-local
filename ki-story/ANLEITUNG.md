# KI-Story-Videos – Komplette Anleitung zum Nachbauen

Stand: 21.11.2026 · Format für Eriks TikTok-Accounts („KI-Story“, früher „1:1-Doku“ / „Case Story“)

Eine **Erzählerstimme** (ElevenLabs-MP3) erzählt in der 3. Person über ihn, wie in einer kurzen Doku. Darunter laufen **Clips, in denen er von anderen gefilmt wird**, dazu Wort-für-Wort-Untertitel. Musik legt Erik selbst drauf.

> Übernommen aus dem Claude-Chat „KI-Story“ (21.11.2026). Die Skripte aus Abschnitt 5 liegen zusätzlich einzeln unter [`scripts/`](scripts/).
> Medien (Videos, Audios, Clips) liegen nur lokal in `~/Downloads/…` und gehören nicht ins Repo.

---

## 1. Feste Regeln (alle von Erik)

### Doku-Vibe und Clip-Auswahl
- **Nur Clips, in denen er von jemand anderem gefilmt wird**, also keine Selfies und keine Selbstaufnahmen. So wirkt es wie eine Doku über ihn.
  - **Einzige Ausnahme sind Umsatz-Clips.** Die dürfen selbst gefilmt sein.
- **Oft sein Gesicht zeigen.** Zu wenig Gesicht heißt zu wenig Doku-Vibe.
- **Beim Zuschneiden müssen Gesichter immer ganz im Bild sein**, nie oben abgeschnitten. Dafür gibt es den Parameter `yfrac` (siehe Skript).
- **Der erste Clip zeigt immer ihn**, ohne sich selbst zu filmen.
- **Keine Clips, in denen er sich selbst filmt und Liedtext oder ein Song eingeblendet ist.** Gesperrt sind z. B. „Alter Clip von mir .MP4“ (#17) und IMG_5189 (#72).
- **Keine Sperrbildschirm-Clips mit „The World Is Yours“.** Gesperrt: IMG_1791 (#47), IMG_9202 (#93), ScreenRecording 10-22 (#104).
- **Gar nicht verwenden:** den Clip, in dem drei Clips aufploppen und „Kommentiere Skill“ steht.
  - Gemeint sind alle ScreenRecordings vom 19.10. (#129–#132) und copy_4AEE83D7 (#136).
  - Auch keine Just-Cut-Talking-Heads, in denen er in die Kamera redet: #123, #133, #138, #140.
- **Kein Clip zweimal im selben Video**, und keine zwei ähnlichen Clips direkt hintereinander.
- **Mehr Abwechslung bei den Clips.** Die festen Stellen bleiben gleich (siehe unten), sonst viele verschiedene Orte und Situationen. Die bisherigen Anfangs- und End-Clips (#110, #108, #19, #58, #76, #83, #88, #62, #64, #70) nur selten nehmen.
- **Keine Club- oder Party-Clips** (z. B. #128 Champagner). Er ist ein disziplinierter Businessman.
- **Die Clips müssen zum Gesagten passen.**

### Feste Clip-Zuordnungen
| Gesagt wird … | Clip |
|---|---|
| **80.000 € im Monat / Umsatz** | Immer **#1** `Neuer Ordner/0D9CED02-…mp4`: Monitor mit zwei Umsätzen, sein Gesicht unten im Kreis. **Mindestens ca. 3,4 s ab 0,9–1,0 s** laufen lassen, damit man **beide Umsätze sieht** (links ~1–2,8 s, rechts ~3,5 s). Bei 1:1 `yfrac 0.75`. |
| **Kinderzimmer / sein früheres Ich** | Kurz 2–3 alte Clips. Bewährt: **erst #14** „Alter Clip von mir 4“ (Klassenraum, Zoom auf ihn), **dann genau beim Wort „Kinderzimmer“ #13** „Alter Clip von mir 3“ (im Zimmer mit Headset). Weitere alte Clips: #12 (Türrahmen), #19/#20 (Straßeninterview mit Mikro). Oben links steht dabei klein „2024“. |
| Sobald es wieder ums neue Leben geht | Sofort Clips aus dem neuen Leben |
| „zeigt anderen / Zusammenarbeit“ | Er am Tisch mit jemandem: #69, #126, #135, #139, #81 |
| „sitzt am Laptop / bringt sich bei“ | #53 (Laptop mit Burj-Blick), #61 (Pool mit Laptop), #121 (Badewanne mit Laptop) |

### Gestaltung
- **Kein Namensbalken** („ERIK · 18 · Unternehmer“) und auch sonst kein Kästchen unten links. Es soll sich nicht auf ihn persönlich beziehen.
- **Clip-Ton aus.** Nur die Erzählerstimme ist zu hören, keine Soundeffekte und kein Original-Kaching.
- **Keine Emoji-Sticker, kein VHS-Effekt, kein Shake.**
- **Untertitel:** klein, ein Wort nach dem anderen, zeitlich exakt zur Stimme, mittig bei y = 1225. Keywords farbig.
  - Den Untertitel-Text darf man vom Gesprochenen abweichen lassen, wenn Erik es will. Beispiel: „Online-Wissensbereich“ wird als „Online-Business-Bereich“ angezeigt.
- **Safe Zone (1080×1920):** nichts bei y < 220 oder y > 1545. Rechts nicht über x = 900, wenn y zwischen 970 und 1545 liegt.

### Abwechslung zwischen den Videos
- **Format:** Jedes 2. bis 3. Video im **vollen 9:16** (dann nur Hochformat-Clips). Der Rest im **quadratischen 1:1-Fenster**: das Bild liegt bei y 420–1500, oben und unten schwarz, Hoch- und Querformat-Clips sind mischbar.
- **Untertitel:** meist Standard. Jedes 3. bis 4. Video bekommt **Special-Untertitel** mit mehr Catch (siehe Abschnitt 4).
- **Spannungs-Techniken abwechseln** (siehe Abschnitt 3).

### Ablage
- **Fertige Videos:** `Downloads/4 Fertige KI-Story/<JJJJ-MM-TT>/`.
  - Vorher Vorschau im Chat zeigen und die volle Version nach `Neuer Ordner/Vorschau zum Anschauen` legen.
  - Erst nach Eriks OK in den Datumsordner.
- **Audios:** `Downloads/6 Audios/KI-Story Audios/KI-Audio 1–10.mp3` plus `KI-Audio-Liste.txt` (welche Audio wann geschnitten wurde).
- **Clip-Pool:** `Downloads/Neuer Ordner/`, `7 Rohclips/`, `5 Grundvideos & Material/`.

### Downloads-Struktur (seit 20.11.)
```
1 Fertige Just Cuts / <Datum>
2 Fertige Storytellings / <Datum>
3 Fertige Edits / <Datum>
4 Fertige KI-Story / <Datum>
5 Grundvideos & Material   (Just Cut Grundvideos, Edit-Material)
6 Audios                   (ElevenLabs, KI-Story Audios, Sprachmemos)
7 Rohclips
8 Arbeitsdateien (Vorschauen, kann weg)   (+ _claude_tmp)
9 Sonstiges
Neuer Ordner               (Storytelling-Clip-Pool, Vorschau zum Anschauen)
```

---

## 2. Ablauf pro Video

1. **Audio aussuchen.** Neu geschickte Audios nehmen oder zufällig welche aus `KI-Story Audios`. Bereits geschnittene Audios mit anderen Clips und anderem Format neu schneiden.
2. **Transkribieren** mit Wort-Zeitstempeln (faster-whisper, siehe Skript 5.1). Erkennungsfehler korrigieren:
   - „Skill.“ → „SKILL“
   - „Schreibt“ → „Schreib“
   - „Kommentiert“ → „Kommentiere“
   - Wortteile zusammenfügen („18“+„-jährige“, „80“+„.000“, „0“+„,02“)
3. **Format festlegen** (9:16 oder 1:1) und den **Untertitel-Stil** (Standard oder Special).
4. **Schnittliste schreiben.** Die Schnitte kommen kurz vor einem Satz- oder Wortanfang, alle ~1,2–3 s. Eine Zeile pro Clip:
   `name clipID in dauer fmt yfrac zoom speed` (z. B. `x_03 1 0.9 3.9000 full 0.5 0 1`).
   - Dauern über Frame-Grenzen bei 60 fps rechnen.
   - Bei 4K-Clips mit 100+ fps nur kurze Stücke nehmen, die rendern extrem langsam. Besser 1080p/30-fps-Clips.
5. **Segmente schneiden** mit `seg.sh` über `run.sh`, 3 parallel, wiederholbar.
6. **Kontrollbild** der Segmente (1 Frame je Segment) anschauen:
   - Gesichter ganz im Bild? Er zu sehen? Keine gesperrten Clips?
   - Wenn nicht: `in`, `yfrac` oder Clip tauschen.
7. **Untertitel-ASS erzeugen** (Skript 5.6).
8. **Rendern** mit `render.sh`. Danach Kontrollbogen prüfen: Dauer, 60 fps, kein Kästchen unten links, Umsatz-Clip zeigt beide Zahlen.
9. **Vorschau** (406×722, 30 fps, ~300 kbit/s) im Chat zeigen, die volle Version in „Vorschau zum Anschauen“ legen.
10. **Nach OK** in `4 Fertige KI-Story/<Datum>` kopieren und in der `KI-Audio-Liste.txt` vermerken.

---

## 3. Spannungs-Techniken (abwechselnd einsetzen)

| Technik | Umsetzung |
|---|---|
| **Langsam → schnell** | Am Anfang 1–2 längere ruhige Clips (2–3 s), danach immer kürzere Schnitte (~1,1 s) bis zur Pointe |
| **Schwarz vor der großen Zahl** | 0,2 s `BLACK`-Segment direkt vor „80.000“, auf der Zahl harter Schnitt |
| **Freeze bei Frage** (z. B. „Der Unterschied?“) | `FRZ<id>`-Segment: Standbild mit langsamem Zoom `zoom 0.06–0.07`. Vorher prüfen, dass das Standbild nicht dunkel ist |
| **Offene Frage halten** („Wie er dazu gekommen ist …“) | Ein langer, ruhiger Clip (Sonnenuntergang, Meer), keine schnellen Schnitte |
| **Einstieg in Bewegung** | Erster Clip startet mitten in einer Bewegung (er steigt ins Auto, läuft los) |
| **Zeitlupe** | `speed 0.5` auf dem stärksten Bild (Jetski, Meer, Sonnenuntergang) |
| **Minicuts** | 3–4 sehr kurze Clips (0,8–1,2 s) hintereinander, sparsam |
| **Leichter Zoom** | `zoom 0.06–0.08` auf dem Umsatz-Clip oder einem Schlüsselbild |

Ideen für den Doku-Vibe:
- **Umgesetzt:** Jahreszahl auf alten Clips, mehr Gesichts- und Gesprächsclips.
- **Abgelehnt:** Namensbalken, Clip-Originalton.
- **Optional, noch nicht getestet:** Kapitel-Tafeln, Kino-Balken.

---

## 4. Untertitel-Stile

ASS-Untertitel, PlayRes 1080×1920. Die Fonts liegen in `fonts/`: Poppins-Bold, Anton-Regular, BarlowCondensed-Bold.

**Standard** (eins davon pro Video, abwechseln):
```
Style: S,Poppins,46,&H00FFFFFF,&H00FFFFFF,&H40000000,&H80000000,-1,0,0,0,100,100,0.5,0,1,2.6,2,5,0,0,0,1
Style: S,Barlow Condensed,58,&H00FFFFFF,&H00FFFFFF,&H40000000,&H80000000,-1,0,0,0,100,100,1,0,1,2.6,2,5,0,0,0,1   (GROSSBUCHSTABEN)
Style: S,Anton,54,&H00FFFFFF,&H00FFFFFF,&H40000000,&H80000000,0,0,0,0,100,100,1,0,1,2.4,2,5,0,0,0,1
```
- Keyword-Farbe Gelb: `{\c&H0033D6FF}`
- Keywords: 16, 18, 80.000, 0,02, 4.000, High-Ticket, Kinderzimmer, „SKILL“, „ZUSAMMENARBEIT“, „START“
- Pop-Animation: `{\fscx92\fscy92\t(0,90,\fscx100\fscy100)}`

**Special** (jedes 3. bis 4. Video): großes Einzelwort mit Pop von 140 % auf 100 %, Keywords in einem Kasten.
```
Style: S,Barlow Condensed,66,&H00FFFFFF,&H00FFFFFF,&H50000000,&H80000000,-1,0,0,0,100,100,1,0,1,3,3,5,0,0,0,1
Style: K,Barlow Condensed,66,&H00111111,&H00111111,&H00FFFFFF,&H00FFFFFF,-1,0,0,0,100,100,1,0,3,10,0,5,0,0,0,1   (schwarz auf weißem Kasten)
```
- Variante: Anton 70 mit gelbem Kasten (`K`-Style: OutlineColour `&H0000D7FF`)
- Pop: `{\fscx140\fscy140\t(0,120,\fscx100\fscy100)}`
- Lange Wörter beachten: bei 66 px passen ~21 Zeichen in die Safe Zone

**Jahreszahl auf alten Clips:**
```
Style: Y,Barlow Condensed,34,&H00FFFFFF,&H00FFFFFF,&H00000000,&H80000000,0,0,0,0,100,100,3,0,1,1.5,1,7,0,0,0,1
Dialogue: 3,<start>,<ende>,Y,,0,0,0,,{\pos(70,448)\fad(200,200)}2024      (1:1: y=448 · 9:16: y=250)
```

---

## 5. Skripte (vollständig)

Arbeitsverzeichnis auf der Mac-VM: `~/work/<projekt>/`. Clip-Katalog: `~/work/cat/jobs.txt`, Format `ID<TAB>Pfad`.
Alle Skripte liegen auch einzeln unter [`scripts/`](scripts/) (`scripts/cat/` = Clip-Katalog).

### 5.1 Transkription (Container, faster-whisper) – `scripts/transcribe.py`
```python
import numpy as np, subprocess, json
from faster_whisper import WhisperModel
m = WhisperModel('small', compute_type='int8')
def transcribe(f):
    d = subprocess.run(['ffmpeg','-v','error','-i',f,'-ar','16000','-ac','1','-f','s16le','-'],
                       capture_output=True).stdout
    a = np.frombuffer(d, np.int16).astype('float32')/32768
    s,_ = m.transcribe(a, language='de', word_timestamps=True)
    return {'file': f, 'dur': len(a)/16000,
            'w': [(w.word.strip(), round(w.start,2), round(w.end,2)) for x in s for w in x.words]}
T = {'k1': transcribe('/pfad/KI-Audio 1.mp3')}
json.dump(T, open('tr.json','w'), ensure_ascii=False)
```

### 5.2 Clip-Katalog erstellen (`~/work/cat`)

`list.py` – sammelt alle Clips:
```python
import os,glob,json
D=os.path.expanduser('~/mnt/Downloads')
fs=[]
for p in sorted(glob.glob(D+'/Neuer Ordner/*')):
    if p.lower().endswith(('.mov','.mp4')): fs.append(p)
for p in sorted(glob.glob(D+'/*')):
    b=os.path.basename(p)
    if b.lower().endswith(('.mov','.mp4')) and (b.startswith(('IMG_','copy_','153F','ScreenRecording')) ) and 'fuer_Claude' not in b and 'Kopie' not in b:
        fs.append(p)
for p in sorted(glob.glob(D+'/Edit-Material/*/*')):
    if p.lower().endswith(('.mov','.mp4')): fs.append(p)
json.dump(fs,open('files.json','w'),indent=0)
print(len(fs))
```
Danach `jobs.txt` erzeugen (`ID<TAB>Pfad`, ID = Index):
```bash
python3 -c "import json;fs=json.load(open('files.json'));open('jobs.txt','w').write(''.join(f'{i}\t{f}\n' for i,f in enumerate(fs)))"
```

`fr.sh` – Metadaten plus 3 Vorschaubilder pro Clip:
```bash
i=$1; f="$2"
d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$f")
info=$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height,r_frame_rate,color_transfer:stream_side_data=rotation -of json "$f" | python3 -c "import json,sys;j=json.load(sys.stdin)['streams'][0];r=0
for s in j.get('side_data_list',[]): r=s.get('rotation',r)
print(j['width'],j['height'],r,j['r_frame_rate'],j.get('color_transfer',''))")
echo "$i|$d|$info|$f" > m_$i.txt
for k in 1 2 3; do t=$(python3 -c "print($d*[0,.15,.5,.85][$k])"); ffmpeg -v error -y -ss $t -i "$f" -frames:v 1 -vf scale=-2:200 f_${i}_$k.jpg; done
```
Aufruf (in Runden von ≤160 s, weil jeder Befehl max. 180 s laufen darf; der Lauf ist wiederholbar):
```bash
python3 -c "
import os
L=[l.rstrip('\n').split('\t') for l in open('jobs.txt')]
open('todo.txt','w').write(''.join(f'{i}\t{f}\n' for i,f in L if not os.path.exists(f'f_{i}_3.jpg')))"
cat > run.sh <<'EOF'
cd ~/work/cat
while IFS=$'\t' read i f; do printf '%s\0%s\0' "$i" "$f"; done < todo.txt | xargs -0 -n2 -P3 bash fr.sh
EOF
timeout 165 bash run.sh
```

`sheet.py` – Kontaktbögen mit je 24 Clips:
```python
import glob,os
from PIL import Image,ImageDraw
ids=sorted(int(p.split('_')[1].split('.')[0]) for p in glob.glob('m_*.txt'))
meta={i:open(f'm_{i}.txt').read().strip().split('|') for i in ids}
CW,CH=420,170
out=os.path.expanduser('~/mnt/Downloads/Neuer Ordner/_claude_vorschau'); os.makedirs(out,exist_ok=True)
per=24
for si in range(0,len(ids),per):
    S=Image.new('RGB',(CW*4,CH*6),(30,30,30)); d=ImageDraw.Draw(S)
    for k,i in enumerate(ids[si:si+per]):
        x=(k%4)*CW; y=(k//4)*CH; xx=x+2
        for n in (1,2,3):
            p=f'f_{i}_{n}.jpg'
            if not os.path.exists(p): continue
            im=Image.open(p); im=im.resize((int(im.width*140/im.height),140))
            if xx+im.width>x+CW: break
            S.paste(im,(xx,y+26)); xx+=im.width+2
        d.rectangle([x,y,x+CW,y+24],fill=(0,0,0))
        d.text((x+4,y+5),f'#{i} {os.path.basename(meta[i][3])[:34]} {float(meta[i][1]):.0f}s',fill=(255,255,0))
    S.save(f'{out}/cat_{si//per}.jpg',quality=80)
```

Pfade reparieren, wenn Dateien verschoben wurden (`fix_paths.py`):
```python
import os
D=os.path.expanduser('~/mnt/Downloads')
L=[l.rstrip('\n').split('\t') for l in open('jobs.txt')]
idx={}
for r,ds,fs in os.walk(D):
    if '.tmp' in r or 'Arbeitsdateien' in r: continue
    for f in fs: idx.setdefault(f,os.path.join(r,f))
for x in L:
    if not os.path.exists(x[1]) and os.path.basename(x[1]) in idx: x[1]=idx[os.path.basename(x[1])]
open('jobs.txt','w').write(''.join(f'{a}\t{b}\n' for a,b in L))
```

### 5.3 Schnittliste erzeugen (`mk.py`)
```python
V={
 # name: (format, Schnittzeiten in s, [(clipID, in[, yfrac[, zoom[, speed]]]), ...])
 'x':('full',[0,2.25,3.95,7.85,9.05,10.05,12.60,15.0,17.40,19.80,22.85,25.0],
   [(40,0.5),(53,1.0),(1,0.9),(14,0.3),(13,0.3),(75,5.0),(7,0.5),(60,2.0),(69,3.0),(61,1.0),(77,1.0)]),
 'y':('sq',[0,1.30,2.70,4.95,6.95,8.70,11.30,13.65,16.25,19.64],
   [(126,1.0),(68,3.0),(73,5.0),(7,2.5),(139,2.0),(53,3.0),(135,3.0),(61,4.0),(81,2.0)]),
 # Sondersegmente: ('BLACK',0)  ('FRZ115',5.0,0.5,0.07)  Zeitlupe: (9,2.0,0.5,0,0.5)
}
L=[]
for v,(fm,c,P) in V.items():
    fr=[round(x*60) for x in c]
    for k,p in enumerate(P):
        d=(fr[k+1]-fr[k])/60
        y=p[2] if len(p)>2 else 0.5; z=p[3] if len(p)>3 else 0; sp=p[4] if len(p)>4 else 1
        L.append(f"{v}_{k+1:02d} {p[0]} {p[1]} {d:.4f} {fm} {y} {z} {sp}")
open('plan.txt','w').write("\n".join(L)+"\n"); open('todo.txt','w').write("\n".join(L)+"\n")
```

### 5.4 Segment schneiden (`seg.sh`)
Argumente: `name clipID in dauer fmt(sq|full) yfrac zoom speed`. Verarbeitet HDR/HLG per Tonemap (erst skalieren, dann tonemappen, das ist schneller), wandelt auf 60 fps und schneidet exakt auf die Frame-Zahl.
```bash
# name cat in dur fmt yfrac zoom sp
cd ~/work/PROJEKT
n=$(python3 -c "print(round($4*60))"); H=1080; [ "$5" = full ] && H=1920
if [ "$2" = BLACK ]; then ffmpeg -v error -y -f lavfi -i color=black:s=1080x$H:r=60 -frames:v $n -c:v libx264 -crf 17 -pix_fmt yuv420p $1.mp4; echo "$1 $n"; exit; fi
cat=$2; frz=0; case $cat in FRZ*) frz=1; cat=${cat#FRZ};; esac
f=$(sed -n "$((cat+1))p" ~/work/cat/jobs.txt | cut -f2)
tr=$(ffprobe -v error -select_streams v:0 -show_entries stream=color_transfer -of csv=p=0 "$f")
pre=""; if [ "$tr" = "arib-std-b67" ] || [ "$tr" = "smpte2084" ]; then pre="zscale=t=linear:npl=100,format=gbrpf32le,zscale=p=bt709,tonemap=mobius:desat=0,zscale=t=bt709:m=bt709:r=tv,format=yuv420p,"; fi
sp=${8:-1}; slow=""; [ "$sp" != 1 ] && slow="setpts=PTS/$sp,"
z=""; zz=${7:-0}; [ "$zz" != 0 ] && z=",scale=w='trunc(1080*(1+$zz*n/$n)/2)*2':h='trunc($H*(1+$zz*n/$n)/2)*2':eval=frame,crop=1080:$H"
if [ $frz = 1 ]; then
 ffmpeg -v error -y -ss $3 -i "$f" -frames:v 1 -vf "${pre}scale=1080:$H:force_original_aspect_ratio=increase:flags=lanczos,crop=1080:$H:(iw-1080)/2:(ih-$H)*${6:-0.5}" -q:v 2 $1.png
 ffmpeg -v error -y -loop 1 -framerate 60 -i $1.png -vf "format=yuv420p${z},setsar=1,format=yuv420p" -frames:v $n -c:v libx264 -preset fast -crf 17 $1.mp4
else
 ffmpeg -v error -y -ss $3 -i "$f" -vf "${slow}scale=1080:$H:force_original_aspect_ratio=increase:flags=lanczos,${pre}crop=1080:$H:(iw-1080)/2:(ih-$H)*${6:-0.5},fps=60${z},setsar=1,format=yuv420p" -frames:v $n -an -c:v libx264 -preset fast -crf 17 $1.mp4
fi
echo "$1 $(ffprobe -v error -count_frames -select_streams v:0 -show_entries stream=nb_read_frames -of csv=p=0 $1.mp4) / $n"
# Ton-Platzhalter (Clip-Ton wird im finalen Mix NICHT benutzt)
if [ "$2" != BLACK ] && [ $frz = 0 ] && [ "$sp" = 1 ]; then ffmpeg -v error -y -ss $3 -t $4 -i "$f" -vn -ac 2 -ar 48000 -af "apad=whole_dur=$4" -t $4 $1.wav 2>/dev/null; fi
[ -s $1.wav ] || ffmpeg -v error -y -f lavfi -i anullsrc=r=48000:cl=stereo -t $4 $1.wav
```

### 5.5 Parallel und wiederholbar ausführen (`run.sh`)
```bash
cd ~/work/PROJEKT
cat todo.txt | xargs -P3 -L1 bash -c 'n=$(python3 -c "print(round($3*60))"); m=$(ffprobe -v error -count_frames -select_streams v:0 -show_entries stream=nb_read_frames -of csv=p=0 $0.mp4 2>/dev/null); [ "$m" = "$n" ] && [ -s $0.wav ] || bash seg.sh $0 $1 $2 $3 $4 $5 $6 $7'
```
Aufruf in Runden, bis alles fertig ist:
```bash
for l in $(cut -d' ' -f1 plan.txt); do [ -s $l.mp4 ] && [ -s $l.wav ] || grep "^$l " plan.txt; done > todo.txt
timeout 160 bash run.sh > log.txt 2>&1; pkill -x ffmpeg; cat log.txt
```
Achtung: Nicht `pkill -f ffmpeg` benutzen. Das trifft auch die eigene Shell.

### 5.6 Untertitel erzeugen (`mkass.py`, Container)
```python
import json
T=json.load(open('tr.json'))
cfg={ # name: (transkript-key, fmt, Style-Zeile, Keyword-Farbe, Großbuchstaben, [(start,ende,'2024')])
 'x':('k1','full',"Style: S,Barlow Condensed,58,&H00FFFFFF,&H00FFFFFF,&H40000000,&H80000000,-1,0,0,0,100,100,1,0,1,2.6,2,5,0,0,0,1",'&H0033D6FF',True,[(7.9,10.05,'2024')]),
}
fix={'Skill.':'„SKILL“','Skill':'„SKILL“','Schreibt':'Schreib','Zusammenarbeit':'„ZUSAMMENARBEIT“','Kommentiert':'Kommentiere'}
KEY={'16','18','80.000','4.000','0,02','High-Ticket','Kinderzimmer','„SKILL“','„ZUSAMMENARBEIT“','„START“'}
def t(x): return f"0:{int(x//60):02d}:{x%60:05.2f}"
for v,(k,fm,st,key,caps,yrs) in cfg.items():
    W=[]
    for w,s,e in T[k]['w']:
        w=fix.get(w,w)
        if W and w.startswith(('-','.0',',0')): W[-1][0]+=w; continue   # Wortteile zusammenfügen
        W.append([w,s])
    dur=T[k]['dur']
    out=["[Script Info]","ScriptType: v4.00+","PlayResX: 1080","PlayResY: 1920","","[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",st,
    "Style: Y,Barlow Condensed,34,&H00FFFFFF,&H00FFFFFF,&H00000000,&H80000000,0,0,0,0,100,100,3,0,1,1.5,1,7,0,0,0,1",
    "","[Events]","Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text"]
    for i,(w,s) in enumerate(W):
        nxt=W[i+1][1] if i+1<len(W) else dur-0.05
        e=min(nxt,s+0.8) if w[-1] in '.,?“' else nxt   # nach Satzende max. 0,8 s stehen lassen
        if i+1==len(W): e=dur-0.05
        txt=w if w.endswith('?') else w.rstrip('.,')
        if caps: txt=txt.upper()
        col=f"{{\\c{key}}}" if w.rstrip('.,?') in KEY else ""
        out.append(f"Dialogue: 0,{t(s)},{t(e)},S,,0,0,0,,{{\\pos(540,1225)}}{{\\fscx92\\fscy92\\t(0,90,\\fscx100\\fscy100)}}{col}{txt}")
    for a,b,y in yrs:
        yy=448 if fm=='sq' else 250
        out.append(f"Dialogue: 3,{t(a)},{t(b)},Y,,0,0,0,,{{\\pos(70,{yy})\\fad(200,200)}}{y}")
    open(f'sub_{v}.ass','w').write("\n".join(out)+"\n")
```
Für **Special-Untertitel** zusätzlich die `K`-Style-Zeile einfügen. Keywords mit Style `K` statt `S` schreiben, Position y = 1250, Pop `{\fscx140\fscy140\t(0,120,\fscx100\fscy100)}`.

**Nach dem Kopieren auf den Mac prüfen:**
```bash
grep -c "ERIK\|BX" sub_*.ass
```
Das Ergebnis muss 0 sein. Hintergrund: Die Übertragung hatte einmal eine alte Version geliefert. Deshalb immer neue Dateinamen benutzen.

### 5.7 Zusammenfügen, Untertitel einbrennen, Ton (`render.sh`)
```bash
v=$1; cd ~/work/PROJEKT
ls ${v}_[0-9][0-9].mp4 | sort | sed "s/^/file '/;s/$/'/" > l_$v.txt
ffmpeg -v error -y -f concat -safe 0 -i l_$v.txt -c copy cat_$v.mp4
fm=$(grep "^${v}_01 " plan.txt | cut -d' ' -f5); pad=""; [ "$fm" = sq ] && pad="pad=1080:1920:0:420:black,"
[ -s vid_$v.mp4 ] || { ffmpeg -v error -y -i cat_$v.mp4 -vf "${pad}ass=sub_$v.ass:fontsdir=fonts" -r 60 -c:v libx264 -preset faster -crf 19 -pix_fmt yuv420p -an tmp_$v.mp4 && mv tmp_$v.mp4 vid_$v.mp4; }
D=$(ffprobe -v error -show_entries format=duration -of csv=p=0 cat_$v.mp4)
# Nur Erzählerstimme, gemastert auf -14 LUFS / TP -1.5
ffmpeg -v error -y -i voice_$v.mp3 -af "aresample=48000,aformat=channel_layouts=stereo,apad=whole_dur=$D,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000" -t $D -c:a pcm_s16le aud_$v.wav
ffmpeg -v error -y -i vid_$v.mp4 -i aud_$v.wav -c:v copy -c:a aac -b:a 192k -shortest KI_$v.mp4
echo "$v $(ffprobe -v error -show_entries format=duration -of csv=p=0 KI_$v.mp4)"
```
Nach einer Änderung an Untertiteln oder Segmenten vorher `rm -f vid_<v>.mp4`, sonst wird das alte Video wiederverwendet.

### 5.8 Kontrolle (`check.sh`)
```bash
# 1 Frame pro Segment (Gesichter / gesperrte Clips prüfen)
python3 - <<'EOF'
import subprocess
from PIL import Image
ts=[]; k=1
while True:
    s=f'x_{k:02d}.mp4'
    try: open(s)
    except: break
    subprocess.run(['ffmpeg','-v','error','-y','-ss','0.5','-i',s,'-frames:v','1','-vf','scale=-2:150','/tmp/q.jpg'])
    ts.append(Image.open('/tmp/q.jpg').copy()); k+=1
S=Image.new('RGB',(sum(t.width for t in ts),150)); x=0
for t in ts: S.paste(t,(x,0)); x+=t.width
S.save('/tmp/check.jpg',quality=55)
EOF
# Kontaktbogen des fertigen Videos
ffmpeg -v error -y -i KI_x.mp4 -vf "fps=1/1.4,scale=90:160,tile=18x1" -frames:v 1 /tmp/kx.jpg
```

### 5.9 Vorschau für den Chat (`preview.sh`)
Downloads wird von Google Drive synchronisiert. Neue Dateien sind dort hardgelinkt, deshalb lehnt `device_stage_files` sie ab. Die Vorschau wird klein codiert und als base64 in Stücken von 255.000 Zeichen über die Shell-Ausgabe übertragen.
```bash
for v in x y z; do ffmpeg -v error -y -i KI_$v.mp4 -vf "scale=406:722,fps=30" -c:v libx264 -preset fast -crf 33 -maxrate 270k -bufsize 540k -c:a aac -b:a 64k -movflags +faststart p$v.mp4; done
cat px.mp4 py.mp4 pz.mp4 > all.bin; md5sum all.bin; base64 -w0 all.bin > all.b64
split -b 255000 -d -a 2 all.b64 all.part
# dann je Aufruf: echo "##F00##"; cat all.part00   … im Container zusammensetzen, md5 prüfen, nach Größen aufteilen
```

### 5.10 Ablage nach OK (`ablage.sh`)
```bash
D="$HOME/mnt/Downloads/4 Fertige KI-Story/$(date +%F)"; mkdir -p "$D"
cp KI_x.mp4 "$D/KI-Story_Audio1_9zu16.mp4"   # Namensschema: KI-Story_Audio<Nr>_<Format>[_Special].mp4
```

---

## 6. Texte für die Erzählerstimme

### Regeln für Texte
- **Stil:** Doku-Erzähler (wie Manjeet), 3. Person, viel Spannung, Einstiege variieren. „Während andere …“ kam gut an, aber nicht in jedem Text.
- **Bausteine:**
  - immer genau „18“, nie „knapp 18“
  - deutscher Jungunternehmer, Online-Business, High-Ticket-Sales
  - Marketing und Vertrieb selbst beigebracht, Kinderzimmer
  - ca. 80.000 €/Monat, obere 0,02 %
  - zeigt anderen, wie es geht, arbeitet mit anderen zusammen
  - Anleitung
- **Nie verwenden:**
  - schlechte Verhältnisse („Geld hat nie gereicht“, „kein Abschluss“)
  - Dubai
  - „verschenken“ (klingt scammy)
- **CTA am Ende**, gesprochen: „Kommentiere ‚Skill‘ / ‚Zusammenarbeit‘ / ‚Start‘ …“
- **Länge:**
  - kurz ~20–25 s
  - lang („Dokumentationsteil“) ~35–45 s, mit mehr Story und einer kleinen Überleitung zum CTA
- Die Stimme erzeugt Erik selbst bei ElevenLabs. Die bisherigen Stimmen: Ralf Benz, Rebecca Green, Daniel, Irene, Chris, Piero, Helena, Ela, Clara.

### Vorhandene Audios (`6 Audios/KI-Story Audios`)
| Nr | Stimme | Inhalt | Länge |
|---|---|---|---|
| 1 | Ralf Benz | 18-jähriger Jungunternehmer … 80.000 € … Kinderzimmer … obere 0,02 % … SKILL | 25 s |
| 2 | Rebecca | Mit 16 im Kinderzimmer … Spezialgebiet? High-Ticket-Sales … SKILL | 19 s |
| 3 | Daniel | Andere in seinem Alter sitzen in der Ausbildung … SKILL | 21 s |
| 4 | Irene | Während andere noch schlafen … Kinderzimmer. Wie? … START | 19 s |
| 5 | Chris | Gleiches Alter, gleiche Schule, gleiche Chancen. Der Unterschied? … SKILL | 20 s |
| 6 | Piero | Mit 16 … Mit 17 … Mit 18 … START | 20 s |
| 7 | Helena | Die meisten Menschen verdienen in einem Jahr nicht … ZUSAMMENARBEIT | 20 s |
| 8 | Ralf Benz | Durchschnittsgehalt 4.000 € … Der Unterschied? … START | 21 s |
| 9 | Ela | Stell dir vor, du bist 18 … ZUSAMMENARBEIT | 22 s |
| 10 | Clara | Der Future-Millionär … jüngsten Self-Made-Millionäre | 9 s |

### Prompt für neue Texte
> Schreib X Texte für eine Doku-Erzählerstimme über einen 18-jährigen deutschen Jungunternehmer (High-Ticket-Sales, Marketing und Vertrieb selbst beigebracht, Online-Business, ca. 80.000 €/Monat, hilft anderen, Anleitung). 3. Person, Doku-Stil, viel Spannung, ca. 35–45 Sekunden gesprochen. Jeder Text mit einem eigenen Aufhänger, nicht nur die bisherigen Audios umformuliert. Am Ende ein gesprochener CTA („Kommentiere ‚Skill‘“ o. Ä.). Nicht erwähnen: schlechte Verhältnisse, Dubai, „verschenken“. Immer „18“, nicht „knapp 18“.

### Längere Texte (Runde 1, nah an den Audios)
1. **Die 0,02 %**
   Er ist 18 Jahre alt. Und er gehört bereits zu den oberen 0,02 Prozent. Kein Erbe, kein Glück, kein Zufall. Der deutsche Jungunternehmer hat sich Marketing und Vertrieb komplett selbst beigebracht, Schritt für Schritt, im eigenen Kinderzimmer. Heute bringt ihm sein Online-Business rund 80.000 Euro im Monat. Doch das Bemerkenswerteste ist nicht die Zahl. Es ist das, was er heute damit macht: Er zeigt anderen, wie es geht. Wie er angefangen hat, steht in seiner Anleitung. Kommentiere „Skill“.
2. **Während andere …**
   Während andere in seinem Alter noch überlegen, was sie nach der Schule machen sollen, führt er Gespräche mit Unternehmern. Er ist 18. Sein Spezialgebiet: High-Ticket-Sales. Angefangen hat alles mit einem Laptop und der Frage, wie man Produkte verkauft, die tausende Euro kosten. Niemand hat es ihm gezeigt. Er hat es sich selbst beigebracht. Heute verdient der deutsche Jungunternehmer rund 80.000 Euro im Monat. Und die Leute, mit denen er zusammenarbeitet, fragen sich nur eins: Wie? Die Antwort steht in seiner Anleitung. Kommentiere „Zusammenarbeit“.
3. **Der Unterschied**
   Zwei Menschen. Gleiches Alter. Gleiche Voraussetzungen. Der eine wartet darauf, dass etwas passiert. Der andere sorgt dafür. Er hat sich entschieden, nicht zu warten. Mit 16 hat er angefangen, sich Vertrieb beizubringen. Mit 17 kamen die ersten Kunden. Heute, mit 18, bringt ihm sein Online-Business rund 80.000 Euro im Monat. Der Unterschied war nie Talent. Es war eine Fähigkeit, die man lernen kann. Welche, erklärt er in seiner Anleitung. Kommentiere „Skill“.
4. **Was niemand sieht**
   Man sieht die Ergebnisse. Die Zahlen, die Orte, die Freiheit. Was man nicht sieht, sind die Abende im Kinderzimmer. Die Gespräche, die nicht geklappt haben. Die Stunden, in denen er gelernt hat, wie Verkaufen wirklich funktioniert. Der 18-jährige Jungunternehmer hat sich High-Ticket-Sales komplett selbst beigebracht. Heute gehört er zu den oberen 0,02 Prozent und zeigt anderen genau diesen Weg. Wie es angefangen hat, hat er in einer Anleitung aufgenommen. Kommentiere „Skill“.
5. **Stell dir vor**
   Stell dir vor, du bist 18. Deine Freunde planen das nächste Wochenende. Und du planst das nächste Gespräch mit einem Kunden. Genau so sieht sein Alltag aus. Der deutsche Jungunternehmer hat früh verstanden, dass Marketing und Vertrieb die Fähigkeiten sind, die alles verändern. Er hat sie gelernt, allein, ohne Abkürzung. Heute verdient er rund 80.000 Euro im Monat und ist damit finanziell unabhängig. Wie er angefangen hat, steht in seiner Anleitung. Kommentiere „Zusammenarbeit“.
6. **Ein Jahr**
   Ein Jahr kann alles verändern. Vor einem Jahr saß er im Kinderzimmer und hatte nur eine Idee. Heute führt er sein eigenes Unternehmen. Der 18-Jährige hat sich Marketing und Vertrieb selbst beigebracht, mit Disziplin, nicht mit Glück. Sein Business bringt ihm inzwischen rund 80.000 Euro im Monat. Und während viele noch zweifeln, ob so etwas möglich ist, arbeitet er bereits mit anderen zusammen, die genau dahin wollen. Seinen Weg hat er in einer Anleitung festgehalten. Kommentiere „Skill“.

### Neue Richtung (Runde 2, eigene Aufhänger)
1. **Du scrollst gerade**
   Du scrollst gerade durch TikTok. Ein Video nach dem anderen. Genau in diesem Moment sitzt irgendwo ein 18-Jähriger vor seinem Laptop und führt ein Verkaufsgespräch. Nicht über ein paar Euro, sondern über ein Angebot im vierstelligen Bereich. Er hat nicht mehr Zeit als du. Nicht mehr Talent. Er hat sich nur irgendwann entschieden, das Handy wegzulegen und etwas zu lernen, das kaum jemand in seinem Alter beherrscht: Menschen von etwas zu überzeugen. Heute lebt er davon. Und die Frage ist nicht, ob du das auch könntest. Die Frage ist, wann du anfängst. Kommentiere „Skill“, dann zeigt er dir den ersten Schritt.
2. **Kein Krypto. Kein Trading.**
   Krypto. Trading. Dropshipping. Jeder kennt jemanden, der es versucht hat. Und fast jeder kennt jemanden, der damit gescheitert ist. Er hat einen anderen Weg gewählt. Einen, über den kaum jemand spricht, weil er nicht nach schnellem Geld aussieht. Er hat gelernt zu verkaufen. Nicht irgendwas, sondern hochpreisige Angebote für andere Unternehmen. High-Ticket-Sales. Keine Glückssache, keine Wette auf den Markt, sondern eine Fähigkeit. Und genau diese Fähigkeit hat einem 18-Jährigen ein eigenes Unternehmen gebracht. Wie das funktioniert, hat er Schritt für Schritt aufgeschrieben. Kommentiere „Skill“.
3. **Die Regel**
   Es gibt eine Regel, nach der er jeden Tag lebt: Erst die Arbeit, dann alles andere. Während andere ausgehen, sitzt er an seinen Zahlen. Während andere sich fragen, warum es bei ihnen nicht läuft, analysiert er jedes einzelne Gespräch, das er geführt hat. Was hat funktioniert? Was nicht? Genau diese Disziplin hat ihn mit 18 dahin gebracht, wo viele mit 30 noch hinwollen. Kein Geheimnis, keine Abkürzung. Nur eine Entscheidung, die er jeden Tag aufs Neue trifft. Wenn du wissen willst, wie sein System aussieht, kommentiere „Zusammenarbeit“.
4. **Was ist eigentlich High-Ticket?**
   Die meisten haben das Wort noch nie gehört: High-Ticket-Sales. Dabei ist es einer der bestbezahlten Skills im Internet. Unternehmen verkaufen Programme, Coachings und Dienstleistungen für mehrere tausend Euro. Und sie brauchen Menschen, die diese Gespräche führen können. Genau das hat er mit 18 gelernt. Kein Studium, sondern Übung. Gespräch für Gespräch, bis er verstanden hat, worauf es wirklich ankommt. Heute arbeitet er mit Unternehmen zusammen und zeigt anderen, wie sie in diesen Bereich einsteigen. Wo du anfangen solltest, steht in seiner Anleitung. Kommentiere „Skill“.

---

## 7. Bisher gebaute Videos

| Datum | Audio | Format | Untertitel | Spannungs-Technik / Besonderheit |
|---|---|---|---|---|
| 16.11. | 1 | 1:1 (V1/V2) | Weiß schlicht / Anton gelb | Erstes Testvideo, Kaching (später abgeschafft) |
| 18.11. | 4 | 1:1 + 9:16 | Poppins / Barlow gelb | Whoosh, Impact, Auslöser → Sounds wurden abgeschafft |
| 19.11. | 6–10 | gemischt | Standard / 1× Special | Langsam → schnell + Schwarz, offene Frage, Freeze, Zeitlupe, Minicuts |
| 20.11. | 2, 3, 5 | 1:1, 9:16, 1:1 Special | Poppins / Barlow / Barlow-Kasten | Klassenraum → Kinderzimmer, Monitor-Umsatz-Clip, ohne Clip-Ton |
| 21.11. | 1, 7, 9 | 9:16, 1:1, 1:1 | Barlow / Poppins / Anton | Neue Clip-Auswahl, Umsatz-Clip 3,4–3,9 s |

**Nächstes Special-Untertitel-Video:** spätestens das 3. oder 4. Video nach dem 20.11.

## 8. Technische Stolperfallen
- **Die Mac-VM ist langsam.**
  - 4K-HEVC mit 100–120 fps (z. B. #55, #56, #59, #63, #89, #94, #122, #142, #143) dekodiert nur mit ~1,5 fps. Vermeiden, oder nur ganz kurze Stücke.
  - Jeder Shell-Aufruf darf max. 180 s laufen. Deshalb alles in wiederholbaren Runden mit `timeout 160` ausführen.
- **Hintergrundprozesse sterben, wenn ein Aufruf endet.** Nicht mit `nohup` arbeiten.
- **Google Drive** synchronisiert Downloads:
  - Keine großen Arbeitsdateien dort ablegen. Arbeitsdateien liegen in `~/work`.
  - Kleine Dateien über `device_commit_files` nach `8 Arbeitsdateien …/_claude_tmp/` bringen, mit jedes Mal neuem Dateinamen.
- **ffmpeg 4.4 auf dem Mac:**
  - Breite und Höhe müssen gerade sein (z. B. 406×722, nicht 405×720).
  - Bei der Ton-Kette `aformat=channel_layouts=stereo` setzen.
- **Verbindungsabbrüche:** einmal neu versuchen. Wenn es dann nicht geht, soll Erik den Mac wecken, die Claude-App öffnen und das Ladekabel anstecken.
