#!/usr/bin/env bash
# KI-Story: siehe ../ANLEITUNG.md Abschnitt 5
cd ~/work/PROJEKT
cat todo.txt | xargs -P3 -L1 bash -c 'n=$(python3 -c "print(round($3*60))"); m=$(ffprobe -v error -count_frames -select_streams v:0 -show_entries stream=nb_read_frames -of csv=p=0 $0.mp4 2>/dev/null); [ "$m" = "$n" ] && [ -s $0.wav ] || bash seg.sh $0 $1 $2 $3 $4 $5 $6 $7'
