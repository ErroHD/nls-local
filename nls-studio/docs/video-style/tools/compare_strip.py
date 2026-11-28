"""Side-by-side frame strip: reference vs. our render at the same moments.

    python -I compare_strip.py REF.mp4 OURS.mp4 OUT.jpg [--times 1.0,1.2,1.4] [--every 0.1 --from 0 --to 3]
           [--ref-offset 0.0] [--width 360]

Each row is one moment: left the reference frame, right ours (ours at t + ref-offset is NOT applied:
ref-offset shifts the REFERENCE, so an effect at 4.2 s in the reference can be compared with ours at
1.0 s via --ref-offset 3.2). Labels show the time of each side. Used in the 1:1 training loop
(TRAINING-GOAL.md, step 3): timing off by more than one frame shows up as a visible difference.
"""
import argparse, os, subprocess, tempfile
from PIL import Image, ImageDraw

ap = argparse.ArgumentParser()
ap.add_argument('ref'); ap.add_argument('ours'); ap.add_argument('out')
ap.add_argument('--times'); ap.add_argument('--every', type=float); ap.add_argument('--from', dest='t0', type=float, default=0.0)
ap.add_argument('--to', dest='t1', type=float); ap.add_argument('--ref-offset', type=float, default=0.0); ap.add_argument('--width', type=int, default=360)
a = ap.parse_args()

if a.times:
    times = [float(x) for x in a.times.split(',')]
else:
    step = a.every or 0.1
    end = a.t1 if a.t1 is not None else a.t0 + 2.0
    times, t = [], a.t0
    while t <= end + 1e-9:
        times.append(round(t, 3)); t += step

tmp = tempfile.mkdtemp()

def grab(src, t, name):
    f = os.path.join(tmp, name)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{max(0, t):.3f}', '-i', src, '-frames:v', '1', '-vf', f'scale={a.width}:-2', f], check=True)
    return Image.open(f).convert('RGB')

rows = []
for i, t in enumerate(times):
    r = grab(a.ref, t + a.ref_offset, f'r{i}.png')
    o = grab(a.ours, t, f'o{i}.png')
    h = max(r.height, o.height)
    row = Image.new('RGB', (a.width * 2 + 12, h + 28), (16, 16, 18))
    row.paste(r, (0, 28)); row.paste(o, (a.width + 12, 28))
    d = ImageDraw.Draw(row)
    d.text((6, 6), f'REF {t + a.ref_offset:.3f}s', fill=(250, 210, 60))
    d.text((a.width + 18, 6), f'OURS {t:.3f}s', fill=(120, 220, 255))
    rows.append(row)

W = rows[0].width
H = sum(r.height for r in rows)
sheet = Image.new('RGB', (W, H), (0, 0, 0))
y = 0
for r in rows:
    sheet.paste(r, (0, y)); y += r.height
sheet.save(a.out, quality=88)
print(a.out, len(rows), 'rows')
