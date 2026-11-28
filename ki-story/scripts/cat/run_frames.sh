#!/usr/bin/env bash
# KI-Story: siehe ../ANLEITUNG.md Abschnitt 5
python3 -c "
import os
L=[l.rstrip('\n').split('\t') for l in open('jobs.txt')]
open('todo.txt','w').write(''.join(f'{i}\t{f}\n' for i,f in L if not os.path.exists(f'f_{i}_3.jpg')))"
cat > run.sh <<'EOF'
cd ~/work/cat
while IFS=$'\t' read i f; do printf '%s\0%s\0' "$i" "$f"; done < todo.txt | xargs -0 -n2 -P3 bash fr.sh
EOF
timeout 165 bash run.sh
