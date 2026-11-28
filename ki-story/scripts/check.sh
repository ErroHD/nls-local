#!/usr/bin/env bash
# KI-Story: siehe ../ANLEITUNG.md Abschnitt 5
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
