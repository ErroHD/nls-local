"""Alle Schnitte aus cut.json als 1080x1920 / 60 fps-Segmente schneiden.

Aufruf:  python3 tools/cut_segments.py projects/NAME [teil anzahl_teile]
  Ohne Teil-Angabe: alles nacheinander. Zum Beschleunigen 3x parallel starten:
    python3 tools/cut_segments.py P 0 3 & python3 tools/cut_segments.py P 1 3 & python3 tools/cut_segments.py P 2 3 & wait
Schon fertige Segmente werden übersprungen -> nach einem Abbruch einfach neu starten.
iPhone-HDR (HLG) wird automatisch auf normales SDR umgerechnet.
"""
import json, subprocess, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common as C

p = C.load(sys.argv[1]); src = C.clips_dir()
part, nparts = (int(sys.argv[2]), int(sys.argv[3])) if len(sys.argv) > 3 else (0, 1)
cl = json.load(open(C.path(p, 'cut.json'))); sd = C.path(p, 'segs'); os.makedirs(sd, exist_ok=True)
# HLG -> SDR without a tone curve: reference white 203 nits, bt2020 -> bt709, highlights clipped. mobius gave an orange
# cast, the owner's "Farbfilter" (2026-12-05). Same as nls-studio/worker/lib/color.mjs HLG_TO_SDR and lib/mezz.mjs.
TM = "zscale=tin=arib-std-b67:min=bt2020nc:pin=bt2020:rin=tv:t=linear:npl=203,format=gbrpf32le,zscale=p=bt709,tonemap=clip,zscale=t=bt709:m=bt709:r=tv,"
# NLS speed-up: an intermediate (re-encoded at the end), so the fastest preset at a lower CRF: 4x faster and
# closer to the source (SSIM 0.994 vs 0.991). render.py writes the same settings so the pieces still join.
common = ['-an', '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '12', '-threads', '1',
          '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709']
for k, c in enumerate(cl):
    if k % nparts != part: continue
    o = os.path.join(sd, f's{k:03d}.mp4')
    if os.path.exists(o) and os.path.getsize(o) > 1000: continue
    # NLS speed-up: a clip already brought to 1080x1920 SDR once (MEZZ_DIR, same scale, crop and tone map,
    # every source frame kept) is cut from that file instead of decoding the 4K / HDR original every time
    mz = os.path.join(os.environ['MEZZ_DIR'], c['file'] + '.mp4') if os.environ.get('MEZZ_DIR') else None
    use_mz = bool(mz) and os.path.exists(mz)
    # out_range=tv: full-range sources (yuvj, some phones) become TV range here, as his renderer's RGB round
    # trip did for every frame; segments are then used unchanged where nothing is drawn (NLS speed-up)
    vf = f"scale={C.W}:{C.H}:force_original_aspect_ratio=increase:flags=bicubic:out_range=tv,crop={C.W}:{C.H},"
    if c.get('hlg') and not use_mz: vf += TM
    if c.get('sp', 1.0) != 1.0: vf += f"setpts=PTS/{c['sp']},"
    # one stream header for every segment (BT.709 tags like his renderer writes; pixels unchanged), so a
    # segment can be joined to rendered pieces without the player reading it with another header
    vf += f"fps={C.FPS},setsar=1,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv"
    dur_src = c['n'] / C.FPS * c.get('sp', 1.0) + 0.15
    cmd = ['ffmpeg', '-v', 'error', '-y', '-ss', str(c['in']), '-t', f'{dur_src:.3f}', '-i', mz if use_mz else os.path.join(src, c['file']),
           '-vf', vf, '-frames:v', str(c['n']), *common, o + '.tmp.mp4']
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode == 0:
        os.replace(o + '.tmp.mp4', o); print('ok', k, c['file'], flush=True)
    else:
        print('FEHLER', k, c['file'], r.stderr[-400:], flush=True)
