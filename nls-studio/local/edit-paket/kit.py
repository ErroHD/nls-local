# NLS Beat-Edits – Baukasten (portabel). Benutzung siehe ANLEITUNG.md im Edit-Paket.
# In einer Runden-Datei:  from kit import *;  E = [...];  build(E, 'runde01')
# NLS Local (2026-12-06): der Code liegt im Programm (nls-studio/local/edit-paket), das Material (lib/, sounds/,
# tools/fonts) in NLS_EDIT_PAKET (Standard <NLS_HOME>/Edit-Paket). Ohne NLS_EDIT_PAKET: der Ordner dieser Datei (Paket).
import json, re, os, random, subprocess, sys
ROOT = os.environ.get('NLS_EDIT_PAKET') or os.path.dirname(os.path.abspath(__file__))
RUNDEN = os.environ.get('NLS_EDIT_WORK') or ROOT + '/runden'
L = ROOT + '/lib/'
SND = ROOT + '/sounds/'
ENGINE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'engine', 'edit.py')
# Harte Regel des NLS-Teams (CLAUDE.md, RULES.md): keine Videoeffekte (Blitze, Zoom-Punches, Whip-Blur) und keine
# Farbfilter. Nur harte Schnitte auf dem Beat. NLS_EDIT_FX=on schaltet Eriks alte Übergänge + 'vivid' wieder ein.
EFFECTS = os.environ.get('NLS_EDIT_FX') == 'on'
W = json.load(open(L + 'words.json'))

# ---------- Sounds: Datei, Drop/Beat-Grid (phase = Sekunde des 1. Beats nach dem Drop, period = Sekunden pro Beat-Einheit), max. Beats bis Ende
SOUNDS = {
 'WhatsHattin': dict(f='WhatsHattin.m4a', phase=8.044, P=.4448, nb=22),
 'Sound2':      dict(f='Sound2.m4a',      phase=8.007, P=.6628, nb=16),
 'Century':     dict(f='Century.m4a',     phase=27.956, P=.4283, nb=22),
 'NoMeansNo':   dict(f='NoMeansNo.m4a',   phase=26.118, P=.4220, nb=17),
 'TwoFaced':    dict(f='TwoFaced.m4a',    phase=23.131, P=.40585, nb=21),
 'Nihilist':    dict(f='Nihilist.m4a',    phase=19.491, P=.5934, nb=15),
 '100bpm':      dict(f='100bpm.m4a',      phase=13.456, P=.5936, nb=16),
 'WeDo':        dict(f='WeDo.m4a',        phase=9.383, P=.4764, nb=20),
 'TheKill2':    dict(f='TheKill2.m4a',    phase=6.030, P=.7297, nb=13),
 'CallMan':     dict(f='CallMan.m4a',     phase=10.038, P=.7077, nb=16),
 'Sky':         dict(f='Sky.m4a',         phase=10.378, P=.6291, nb=9),   # ab 16.14 s fängt der Sound von vorne an (Erik 05.12.)
 # Neu 03.12. (Links von Erik) – Drop automatisch erkannt, beim ersten Einsatz anhören/prüfen!
 'Neu_L05': dict(f='Neu_L05.m4a', phase=3.237, P=.7413, nb=14, neu=True),
 'Neu_L07': dict(f='Neu_L07.m4a', phase=25.803, P=.4547, nb=20, neu=True),
 'Neu_L08': dict(f='Neu_L08.m4a', phase=10.958, P=.4618, nb=20, neu=True),
 'Neu_L09': dict(f='Neu_L09.m4a', phase=17.053, P=.5214, nb=15, neu=True),
 'Neu_L10': dict(f='Neu_L10.m4a', phase=1.147, P=.4751, nb=20, neu=True),
 'Neu_L11': dict(f='Neu_L11.m4a', phase=5.393, P=.6967, nb=16, neu=True),
 'Neu_L12': dict(f='Neu_L12.m4a', phase=9.263, P=.4756, nb=20, neu=True),
 'Neu_L13': dict(f='Neu_L13.m4a', phase=3.674, P=.4678, nb=9, neu=True),
 'Neu_L14': dict(f='Neu_L14.m4a', phase=4.330, P=.4638, nb=20, neu=True),
 'Neu_L15': dict(f='Neu_L15.m4a', phase=4.002, P=.4512, nb=15, neu=True),
}
# ---------- Grundvideos: Datei + bewährte Gesprächs-Abschnitte [start, ende, speed(, kürzen_bis)]
T4533 = [[0,2.95,1.0],[4.60,5.24,1.08],[5.58,6.44,1.0],[7.16,8.36,1.08],[10.32,12.90,1.0],[13.02,14.42,1.12],[14.86,15.90,1.20,15.60]]
BASES = {
 # neu (Nov 30)
 'Burj14':    ('ba3.mp4', [[0,11.0,1.0]]),
 'Eltern':    ('ba3.mp4', [[17.75,24.45,1.0]]),
 'Dubai':     ('ba3.mp4', [[24.65,33.9,1.0]]),
 'Expertise': ('ba3.mp4', [[0,3.45,1.0],[6.8,17.45,1.0]]),
 'Daytona':   ('ba6.mp4', [[0,3.75,1.0],[9.2,12.4,1.0]]),
 'Ziele':     ('ba6.mp4', [[12.7,19.05,1.0]]),
 '100k':      ('ba6.mp4', [[9.2,19.05,1.0]]),
 'Jet':       ('bjet.mp4', [[0.4,12.3,1.0]]),      # Jet-Selfie -> immer nojet=True
 # alt
 '50k':       ('balkon1.mov', [[0,10.45,1.0],[12.3,12.9,1.0]]),
 'DubaiKnacks': ('balkon2.mov', [[0,3.1,1.0],[8.1,13.58,1.0]]),
 '12000':     ('g4533.mov', T4533),
 'Spassgutscheine': ('g5340.mov', [[0,5.55,1.0,5.5]]),
 'Nein':      ('g5564.mov', [[0,6.25,1.0,6.2]]),
 '5500':      ('g6084.mov', [[0,1.6,1.0],[3.0,7.25,1.0],[7.45,11.65,1.0]]),
 'Laptop':    ('laptopA.mp4', [[0,1.7,1.0],[4.0,14.6,1.0]]),
}
# ---------- Clip-Bibliothek: Szenario-Tag, Startpunkt, Sperren
TAG = {'n007155':'jet','n267F13':'jet','n36A61F':'jet','n714C28':'jet','nC0EE4D':'jet','n5670':'jet','n37B4A1':'auto','n5A0AC8':'auto','n5519':'auto','n5528':'auto',
 'n3ACEA7':'geld','m4265':'geld','m4276':'geld','nCB660F':'handy','nD662D5':'handy','nD71B73':'handy','n4665C2':'luxus','nF30542':'luxus','n5526':'luxus',
 'nEECE7E':'hotel','n46C82C':'meer','nAF4112':'meer','nC55277':'meer','nA96CF4':'pool','n557':'nacht','n6180':'nacht','m6169':'nacht','m5540':'nacht',
 'm4266':'laptop','m5343':'schock'}
ST = {'n007155':.2,'n267F13':.2,'n36A61F':.3,'n714C28':.3,'nC0EE4D':.2,'n5670':.5,'n37B4A1':.3,'n5A0AC8':.3,'n5519':.2,'n5528':.3,'n3ACEA7':.2,'m4265':.1,'m4276':.1,
 'nCB660F':.3,'nD662D5':.5,'nD71B73':.5,'n4665C2':0,'nF30542':.5,'n5526':.5,'nEECE7E':.2,'n46C82C':.5,'nAF4112':1.0,'nC55277':.3,'nA96CF4':.5,'n557':.2,
 'n6180':.3,'m6169':.5,'m5540':1.3,'m4266':.3,'m5343':0}
MAXE = {'m4265':3.2,'n4665C2':1.75,'nEECE7E':2.55}   # m4265 nur bis 3,2 s (danach Beine); n4665C2/nEECE7E haben Schnitt im Clip
CUTS = {'n4665C2.mp4':[1.767],'nEECE7E.mp4':[2.567],'m1535.mp4':[0.633,1.2,1.583,1.883,2.417,2.867,3.283,3.55,3.8,4.0],
        'm1627.mov':[0.555,1.122,1.522,1.822,2.355,2.788,3.222,3.488,3.722,3.922]}
ENDS = ['m4265','n6180','nC55277','n46C82C','m4276','nAF4112','m6169','nD662D5','n3ACEA7']
FX = [['whip_in'],['zin'],['zb_in'],['flash1'],['whip_in'],['zin'],[],['whip_in'],['zb_in']]
def path(k): return ('n/' if k[0]=='n' else 'm/') + k + ('.mp4' if k[0]=='n' else '.mov')

# ---------- Untertitel aus words.json (Wort-Timing), Satzzeichen-Korrekturen
FIX = {'Duba?': 'Dubai?', 'Ich sag so...': 'Ich sag so…', 'Vormelde,': 'Formel,'}
KEY = re.compile(r'\d|Geld|Knacks|Dubai|krass|Spaßgutscheine|Euro|Umsätze|Flüge|Accounts|Nein|Höchste|Tag')
def chunks(name, segs):
    ws = []
    for w, a, b in W[name]:
        w = FIX.get(w, w)
        if ws and (w.startswith('.000') or w.startswith('-')): ws[-1][0] += w; continue
        ws.append([w, a])
    res = []; cur = []; cti = None
    def seg_of(t):
        for i, s in enumerate(segs):
            if s[0] - 0.05 <= t < s[1]: return i
        return None
    flat = [(w, a, seg_of(a)) for w, a in ws if seg_of(a) is not None]
    for i, (w, a, ti) in enumerate(flat):
        if cur and ti != cti:
            res.append([cti, cur, round(min(segs[cti][1], cur[-1][1] + 0.9), 2)]); cur = []
        cti = ti; cur.append([w, a, 1 if KEY.search(w) else 0])
        nxt = flat[i + 1][1] if i + 1 < len(flat) else segs[ti][1]
        if w[-1] in '.?!,…' or nxt - a > 0.9 or len(cur) >= 4:
            res.append([ti, cur, round(min(segs[ti][1], max(a + 0.3, min(nxt, a + 0.9 + 0.12 * len(w)))), 2)]); cur = []
    if cur: res.append([cti, cur, segs[cti][1]])
    return res

_dur = {}
def D(k):
    if k not in _dur: _dur[k] = float(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',L+path(k)],capture_output=True,text=True).stdout)
    return min(_dur[k]-0.08, MAXE.get(k, 99))
used_first = set(); USE = {}
def pick(seed, P, units, rest_units, first=None, nojet=False):
    """Clipwahl: erste 3 Clips aus neuem Material (n*), jedes Szenario max. 1x pro Edit (=> max. 1 Privatjet),
    gleichmäßige Nutzung über die Runde, Endclip aus ENDS."""
    rnd = random.Random(seed)
    for _ in range(20000):
        keys = list(TAG); rnd.shuffle(keys); keys.sort(key=lambda k: USE.get(k, 0) + (2 if k == 'm5343' else 0))
        if first: keys.remove(first); keys.insert(0, first)
        out, tags = {}, set(); need = units + ['rest']
        for i in [len(need) - 1] + list(range(len(need) - 1)):
            u = need[i]; d = (rest_units if u == 'rest' else u) * P
            cand = sorted([k for k in keys if k in ENDS], key=lambda k: USE.get('E'+k, 0)) if u == 'rest' else keys
            for k in cand:
                if k in [o[0] for o in out.values()] or TAG[k] in tags: continue
                if nojet and TAG[k] == 'jet': continue
                if i < 3 and k[0] != 'n': continue
                if i == 0 and k in used_first: continue
                if ST[k] + d > D(k): continue
                out[i] = (k, u); tags.add(TAG[k]); break
            else: break
        if len(out) == len(need):
            e = out[len(need)-1][0]; USE['E'+e] = USE.get('E'+e, 0) + 1
            out = [out[i] for i in range(len(need))]; used_first.add(out[0][0])
            for k, _ in out: USE[k] = USE.get(k, 0) + 1
            fx = lambda i, u: (['flash'] if i == 0 else (['flash','zout'] if u == 'rest' else FX[(i + seed) % len(FX)])) if EFFECTS else []
            return [[L + path(k), ST[k], u, 1, fx(i, u)] for i, (k, u) in enumerate(out)]
        seed += 1000; rnd = random.Random(seed)
    raise Exception('keine Clipwahl möglich – units kürzen')

def check(cfg):
    P = cfg['beat']; EL = sum(b-a for a, b in cfg['music'])
    fixed = sum(s[2] for s in cfg['shots'] if s[2] != 'rest') * P
    for s in cfg['shots']:
        f = s[0].split('/')[-1]; d = (EL - fixed) if s[2] == 'rest' else s[2] * P
        a, b = s[1], s[1] + d * s[3]
        bad = [x for x in CUTS.get(f, []) if a < x < b]
        assert not bad and d >= 0.35, (cfg['name'], f, a, round(b, 2), round(d, 2), bad)
    tg = [TAG[re.search(r'/(n[0-9A-F]+|m\d+)\.', s[0]).group(1)] for s in cfg['shots']]
    assert len(set(tg)) == len(tg) and tg.count('jet') <= 1, (cfg['name'], tg)

def build(E, runde):
    """E: Liste von (name, base_key, sound_key, units, sub_style, gap, seed, kw)
    units = Beat-Einheiten pro Clip nach dem Drop (letzter Clip 'rest' wird automatisch angehängt)."""
    out = f'{RUNDEN}/{runde}'; os.makedirs(out + '/proj', exist_ok=True); os.makedirs(out + '/out/hoch', exist_ok=True)
    names = []
    for nm, bk, sk, units, sub, gap, seed, kw in E:
        base, talk = BASES[bk]; s = SOUNDS[sk]; P, ph, nb = s['P'], s['phase'], s['nb']
        rest = nb - sum(units); assert rest >= 2, (nm, 'units zu lang')
        shots = pick(seed, P, units, rest, **kw)
        cfg = dict(name=nm, format='quad', out=f'{out}/out/{nm}.mp4', base=L + 'g/' + base, clips_dir=L, sound=SND + s['f'],
                   talk=[[t[0], t[1], t[2], t[3] if len(t) > 3 else None] for t in talk], beat=P, music=[[ph, round(ph + nb * P, 3)]],
                   style='vivid' if EFFECTS else 'clean', bed=dict(start='pause', gap=gap, lufs=-24, fade_in=0.4), edit_lufs=-9, sub_style=sub, sub_speed='words',
                   subs=chunks(base, talk), shots=shots, keep_work=True)
        check(cfg)
        json.dump(cfg, open(f'{out}/proj/{nm}.json', 'w'), ensure_ascii=False, indent=0); names.append(nm)
        print(nm, ' '.join(os.path.basename(x[0])[:7] + f'({x[2]})' for x in shots))
    return out, names

def render(out, names, par=2):
    """Rendert (quad 1080x1080) und macht danach die KI-Story-Version 1080x1920 (Quadrat bei y=420, schwarz oben/unten) in out/hoch/."""
    from concurrent.futures import ThreadPoolExecutor
    def one(nm):
        r = subprocess.run([sys.executable, ENGINE, f'{out}/proj/{nm}.json'], capture_output=True, text=True)
        if r.returncode: print(nm, 'FEHLER', r.stderr[-1500:]); return
        subprocess.run(['ffmpeg','-v','error','-y','-i',f'{out}/out/{nm}.mp4','-vf','pad=1080:1920:0:420:black,setsar=1,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv','-c:v','libx264','-crf','17',
                        '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv',
                        '-pix_fmt','yuv420p','-r','60','-c:a','copy','-movflags','+faststart',f'{out}/out/hoch/{nm}.mp4'], check=True)
        print(nm, 'fertig', flush=True)
    with ThreadPoolExecutor(par) as ex: list(ex.map(one, names))

def verify(out, names):
    import numpy as np, librosa
    for n in names:
        f = f'{out}/out/{n}.mp4'; c = json.load(open(f'{out}/proj/{n}.json'))
        T0 = sum(t[1]-t[0] for t in c['talk'])
        sc = subprocess.run(['ffmpeg','-hide_banner','-i',f,'-vf',"select='gt(scene,0.25)',showinfo",'-f','null','-'],capture_output=True,text=True).stderr
        cuts = [float(x) for x in re.findall(r'pts_time:([0-9.]+)', sc)]
        a = subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar','22050','-f','f32le','-'],capture_output=True).stdout
        x = np.frombuffer(a, np.float32).copy(); o = librosa.onset.onset_detect(y=x, sr=22050, units='time')
        oc = [k for k in cuts if k > T0-0.05]; dev = [min(abs(o-k)) for k in oc] or [0]
        lv = lambda a, b: 20*np.log10(np.sqrt((x[int(a*22050):int(b*22050)]**2).mean())+1e-9)
        print(f"{n}: dauer {len(x)/22050:.1f} T0 {T0:.2f} | Pegel 0-1s {lv(0,1):.0f} vor Drop {lv(T0-2.5,T0-1.5):.0f} Drop {lv(T0,T0+2):.0f} | Cuts {len(oc)} Onset-Abw. median {np.median(dev):.3f}")
