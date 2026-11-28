# KI-Story: siehe ../ANLEITUNG.md Abschnitt 5
V={
 # name: (format, Schnittzeiten in s, [(clipID, in[, yfrac[, zoom[, speed]]]), ...])
 'x':('full',[0,2.25,3.95,7.85,9.05,10.05,12.60,15.0,17.40,19.80,22.85,25.0],
   [(40,0.5),(53,1.0),(1,0.9),(14,0.3),(13,0.3),(75,5.0),(7,0.5),(60,2.0),(69,3.0),(61,1.0),(77,1.0)]),
 'y':('sq',[0,1.30,2.70,4.95,6.95,8.70,11.30,13.65,16.25,19.64],
   [(126,1.0),(68,3.0),(73,5.0),(7,2.5),(139,2.0),(53,3.0),(135,3.0),(61,4.0),(81,2.0)]),
 # Sondersegmente: ('BLACK',0)  ('FRZ115',5.0,0.5,0.07)  Zeitlupe: (9,2.0,0.5,0,0.5)
}
L=[]
for v,(fm,c,P) in V.items():
    fr=[round(x*60) for x in c]
    for k,p in enumerate(P):
        d=(fr[k+1]-fr[k])/60
        y=p[2] if len(p)>2 else 0.5; z=p[3] if len(p)>3 else 0; sp=p[4] if len(p)>4 else 1
        L.append(f"{v}_{k+1:02d} {p[0]} {p[1]} {d:.4f} {fm} {y} {z} {sp}")
open('plan.txt','w').write("\n".join(L)+"\n"); open('todo.txt','w').write("\n".join(L)+"\n")
