"""Untertitel + Einblendungen auf das Basisvideo rendern (60 fps), Frames [k0, k1).

Aufruf:  python3 tools/render.py projects/NAME k0 k1 ausgabe.mp4
Normalerweise nicht direkt aufrufen, sondern:  bash tools/render_all.sh projects/NAME
"""
import sys, json, subprocess, os
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common as C
import overlay as O

p = C.load(sys.argv[1]); k0, k1 = int(sys.argv[2]), int(sys.argv[3]); out = sys.argv[4]
# NLS: this video's design for his inserts (colours, faces)
for k, v in (p.get('theme') or {}).items():
    O.THEME[k] = {a: b for a, b in v.items()} if isinstance(v, dict) else tuple(v)
W, H, FPS = C.W, C.H, C.FPS
caps = O.Captions(C.path(p, 'chunks.json'), p['style'])
objs = []
for ins in p.get('inserts', []):
    ins = dict(ins); kind = ins.pop('kind'); objs.append(getattr(O, kind)(**ins))
hook = O.Hook(**p.get('hook', {'end': 0.1, 'impacts': [], 'cuts': [], 'zoom': 0.0}))
hide = [tuple(x) for x in p.get('hide_caps', [])]
# seek half a frame early: -ss takes the first frame at or after the time, and k0 / FPS rounded to six
# digits can land just after frame k0 and start one frame late (exact only at multiples of 600 frames)
reader = subprocess.Popen(['ffmpeg', '-v', 'error', '-ss', f'{max(0.0, k0 - 0.5) / FPS:.6f}', '-i', C.path(p, 'base.mp4'),
    '-vf', f'scale={W}:{H}', *C.passthrough_flag(), '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'], stdout=subprocess.PIPE)
writer = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', f'{W}x{H}', '-r', str(FPS),
    # NLS speed-up: same encoder settings and stream header as his cut segments (CRF 17, BT.709 tags, SAR 1),
    # so stretches with nothing drawn can use those segments as they are and the pieces join without a seam
    '-i', '-', '-vf', 'setsar=1,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv',
    '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '12', '-threads', '1',
    '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', out + '.tmp.mp4'],
    stdin=subprocess.PIPE)
last = None
for k in range(k0, k1):
    buf = reader.stdout.read(W * H * 4)
    if len(buf) < W * H * 4:
        buf = last
        if buf is None: break
    last = buf; t = k / FPS
    im = Image.frombuffer('RGBA', (W, H), buf, 'raw', 'RGBA', 0, 1).copy()
    im = hook.frame(im, t)
    for o in objs: O.draw_safe(im, o, t)
    # one focus point (owner 2026-12-03, reference "schick das an Claude"): never a title and the captions at once
    busy = any(o.on(t) and type(o).__name__ not in O.READS_FRAME for o in objs)
    if not busy and not any(a <= t < b for a, b in hide): caps.draw(im, t)
    writer.stdin.write(im.tobytes())
writer.stdin.close(); writer.wait(); reader.kill()
os.replace(out + '.tmp.mp4', out); print('ok', out)
