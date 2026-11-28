#!/usr/bin/env bash
# KI-Story: siehe ../ANLEITUNG.md Abschnitt 5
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
