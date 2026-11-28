# KI-Story: siehe ../ANLEITUNG.md Abschnitt 5
import glob,os
from PIL import Image,ImageDraw
ids=sorted(int(p.split('_')[1].split('.')[0]) for p in glob.glob('m_*.txt'))
meta={i:open(f'm_{i}.txt').read().strip().split('|') for i in ids}
CW,CH=420,170
out=os.path.expanduser('~/mnt/Downloads/Neuer Ordner/_claude_vorschau'); os.makedirs(out,exist_ok=True)
per=24
for si in range(0,len(ids),per):
    S=Image.new('RGB',(CW*4,CH*6),(30,30,30)); d=ImageDraw.Draw(S)
    for k,i in enumerate(ids[si:si+per]):
        x=(k%4)*CW; y=(k//4)*CH; xx=x+2
        for n in (1,2,3):
            p=f'f_{i}_{n}.jpg'
            if not os.path.exists(p): continue
            im=Image.open(p); im=im.resize((int(im.width*140/im.height),140))
            if xx+im.width>x+CW: break
            S.paste(im,(xx,y+26)); xx+=im.width+2
        d.rectangle([x,y,x+CW,y+24],fill=(0,0,0))
        d.text((x+4,y+5),f'#{i} {os.path.basename(meta[i][3])[:34]} {float(meta[i][1]):.0f}s',fill=(255,255,0))
    S.save(f'{out}/cat_{si//per}.jpg',quality=80)
