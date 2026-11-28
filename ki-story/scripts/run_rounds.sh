#!/usr/bin/env bash
# KI-Story: siehe ../ANLEITUNG.md Abschnitt 5
for l in $(cut -d' ' -f1 plan.txt); do [ -s $l.mp4 ] && [ -s $l.wav ] || grep "^$l " plan.txt; done > todo.txt
timeout 160 bash run.sh > log.txt 2>&1; pkill -x ffmpeg; cat log.txt
