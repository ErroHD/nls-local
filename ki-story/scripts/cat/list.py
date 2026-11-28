# KI-Story: siehe ../ANLEITUNG.md Abschnitt 5
import os,glob,json
D=os.path.expanduser('~/mnt/Downloads')
fs=[]
for p in sorted(glob.glob(D+'/Neuer Ordner/*')):
    if p.lower().endswith(('.mov','.mp4')): fs.append(p)
for p in sorted(glob.glob(D+'/*')):
    b=os.path.basename(p)
    if b.lower().endswith(('.mov','.mp4')) and (b.startswith(('IMG_','copy_','153F','ScreenRecording')) ) and 'fuer_Claude' not in b and 'Kopie' not in b:
        fs.append(p)
for p in sorted(glob.glob(D+'/Edit-Material/*/*')):
    if p.lower().endswith(('.mov','.mp4')): fs.append(p)
json.dump(fs,open('files.json','w'),indent=0)
print(len(fs))
