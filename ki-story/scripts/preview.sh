#!/usr/bin/env bash
# KI-Story: siehe ../ANLEITUNG.md Abschnitt 5
for v in x y z; do ffmpeg -v error -y -i KI_$v.mp4 -vf "scale=406:722,fps=30" -c:v libx264 -preset fast -crf 33 -maxrate 270k -bufsize 540k -c:a aac -b:a 64k -movflags +faststart p$v.mp4; done
cat px.mp4 py.mp4 pz.mp4 > all.bin; md5sum all.bin; base64 -w0 all.bin > all.b64
split -b 255000 -d -a 2 all.b64 all.part
# dann je Aufruf: echo "##F00##"; cat all.part00   … im Container zusammensetzen, md5 prüfen, nach Größen aufteilen
