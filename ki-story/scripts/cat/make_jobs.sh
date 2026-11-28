#!/usr/bin/env bash
# KI-Story: siehe ../ANLEITUNG.md Abschnitt 5
python3 -c "import json;fs=json.load(open('files.json'));open('jobs.txt','w').write(''.join(f'{i}\t{f}\n' for i,f in enumerate(fs)))"
