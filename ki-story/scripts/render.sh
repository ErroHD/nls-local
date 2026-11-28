#!/usr/bin/env bash
# KI-Story: siehe ../ANLEITUNG.md Abschnitt 5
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
