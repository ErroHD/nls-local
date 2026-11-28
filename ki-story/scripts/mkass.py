# KI-Story: siehe ../ANLEITUNG.md Abschnitt 5
import json
T=json.load(open('tr.json'))
cfg={ # name: (transkript-key, fmt, Style-Zeile, Keyword-Farbe, Großbuchstaben, [(start,ende,'2024')])
 'x':('k1','full',"Style: S,Barlow Condensed,58,&H00FFFFFF,&H00FFFFFF,&H40000000,&H80000000,-1,0,0,0,100,100,1,0,1,2.6,2,5,0,0,0,1",'&H0033D6FF',True,[(7.9,10.05,'2024')]),
}
fix={'Skill.':'„SKILL“','Skill':'„SKILL“','Schreibt':'Schreib','Zusammenarbeit':'„ZUSAMMENARBEIT“','Kommentiert':'Kommentiere'}
KEY={'16','18','80.000','4.000','0,02','High-Ticket','Kinderzimmer','„SKILL“','„ZUSAMMENARBEIT“','„START“'}
def t(x): return f"0:{int(x//60):02d}:{x%60:05.2f}"
for v,(k,fm,st,key,caps,yrs) in cfg.items():
    W=[]
    for w,s,e in T[k]['w']:
        w=fix.get(w,w)
        if W and w.startswith(('-','.0',',0')): W[-1][0]+=w; continue   # Wortteile zusammenfügen
        W.append([w,s])
    dur=T[k]['dur']
    out=["[Script Info]","ScriptType: v4.00+","PlayResX: 1080","PlayResY: 1920","","[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",st,
    "Style: Y,Barlow Condensed,34,&H00FFFFFF,&H00FFFFFF,&H00000000,&H80000000,0,0,0,0,100,100,3,0,1,1.5,1,7,0,0,0,1",
    "","[Events]","Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text"]
    for i,(w,s) in enumerate(W):
        nxt=W[i+1][1] if i+1<len(W) else dur-0.05
        e=min(nxt,s+0.8) if w[-1] in '.,?“' else nxt   # nach Satzende max. 0,8 s stehen lassen
        if i+1==len(W): e=dur-0.05
        txt=w if w.endswith('?') else w.rstrip('.,')
        if caps: txt=txt.upper()
        col=f"{{\\c{key}}}" if w.rstrip('.,?') in KEY else ""
        out.append(f"Dialogue: 0,{t(s)},{t(e)},S,,0,0,0,,{{\\pos(540,1225)}}{{\\fscx92\\fscy92\\t(0,90,\\fscx100\\fscy100)}}{col}{txt}")
    for a,b,y in yrs:
        yy=448 if fm=='sq' else 250
        out.append(f"Dialogue: 3,{t(a)},{t(b)},Y,,0,0,0,,{{\\pos(70,{yy})\\fad(200,200)}}{y}")
    open(f'sub_{v}.ass','w').write("\n".join(out)+"\n")
