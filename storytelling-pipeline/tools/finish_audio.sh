#!/usr/bin/env bash
# Two-pass loudness normalisation: -16 LUFS integrated, true peak -1.5 dBTP, video stream copied.
#   bash tools/finish_audio.sh <in.mp4> <out.mp4>
set -euo pipefail
in="$1"; out="$2"
json=$(ffmpeg -hide_banner -nostats -i "$in" -vn -af loudnorm=I=-16:TP=-1.5:LRA=7:print_format=json -f null - 2>&1 | sed -n '/^{/,/^}/p')
mi=$(echo "$json" | python -I -c "import json,sys; d=json.load(sys.stdin); print(f\"measured_I={d['input_i']}:measured_TP={d['input_tp']}:measured_LRA={d['input_lra']}:measured_thresh={d['input_thresh']}:offset={d['target_offset']}\")")
ffmpeg -v error -y -i "$in" -c:v copy -af "loudnorm=I=-16:TP=-1.5:LRA=7:${mi}:linear=true,aresample=48000" \
  -c:a aac -b:a 320k -movflags +faststart "$out"
ffmpeg -hide_banner -nostats -i "$out" -vn -af ebur128=peak=true -f null - 2>&1 | grep -E "I:|LRA:|Peak:" | tail -3
