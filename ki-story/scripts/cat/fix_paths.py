# KI-Story: siehe ../ANLEITUNG.md Abschnitt 5
import os
D=os.path.expanduser('~/mnt/Downloads')
L=[l.rstrip('\n').split('\t') for l in open('jobs.txt')]
idx={}
for r,ds,fs in os.walk(D):
    if '.tmp' in r or 'Arbeitsdateien' in r: continue
    for f in fs: idx.setdefault(f,os.path.join(r,f))
for x in L:
    if not os.path.exists(x[1]) and os.path.basename(x[1]) in idx: x[1]=idx[os.path.basename(x[1])]
open('jobs.txt','w').write(''.join(f'{a}\t{b}\n' for a,b in L))
