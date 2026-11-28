#!/usr/bin/env bash
# KI-Story: siehe ../ANLEITUNG.md Abschnitt 5
i=$1; f="$2"
d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$f")
info=$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height,r_frame_rate,color_transfer:stream_side_data=rotation -of json "$f" | python3 -c "import json,sys;j=json.load(sys.stdin)['streams'][0];r=0
for s in j.get('side_data_list',[]): r=s.get('rotation',r)
print(j['width'],j['height'],r,j['r_frame_rate'],j.get('color_transfer',''))")
echo "$i|$d|$info|$f" > m_$i.txt
for k in 1 2 3; do t=$(python3 -c "print($d*[0,.15,.5,.85][$k])"); ffmpeg -v error -y -ss $t -i "$f" -frames:v 1 -vf scale=-2:200 f_${i}_$k.jpg; done
