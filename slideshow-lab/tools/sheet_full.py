# Contact sheet of the last N outputs with ALL their slides, one output per row, + copies chosen mp4s.
# usage: python -I tools/sheet_full.py <out.jpg> [N] [story:name.mp4 ...]
import glob, json, os, shutil, sys
import cv2
import numpy as np

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
out = sys.argv[1]
n = int(sys.argv[2]) if len(sys.argv) > 2 and sys.argv[2].isdigit() else 10
dirs = sorted(glob.glob('out/2026*/show.json'), key=os.path.getmtime)[-n:]
TW, TH, LAB, MAXS = 150, 267, 30, 10
rows, by = [], {}
for k, f in enumerate(dirs):
    d = json.load(open(f, encoding='utf-8')); base = os.path.dirname(f); by[d['format']] = base
    row = np.full((TH + LAB, (TW + 8) * MAXS, 3), 18, np.uint8)
    for i, s in enumerate(d['slides'][:MAXS]):
        im = cv2.imread(os.path.join(base, os.path.basename(s['url'])))
        row[LAB:, i * (TW + 8):i * (TW + 8) + TW] = cv2.resize(im, (TW, TH), interpolation=cv2.INTER_AREA)
    label = f"{k + 1}. {d['moodLabel']} | {d['format']} | {d.get('audience', '')} | {len(d['slides'])} slides"
    cv2.putText(row, label.encode('ascii', 'replace').decode(), (4, 21), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (235, 235, 235), 1, cv2.LINE_AA)
    rows.append(row)
half = (len(rows) + 1) // 2
left = np.vstack(rows[:half]); right = np.vstack(rows[half:] + [np.full_like(rows[0], 18)] * (half - len(rows[half:])))
cv2.imwrite(out, np.hstack([left, np.full((left.shape[0], 20, 3), 18, np.uint8), right]), [cv2.IMWRITE_JPEG_QUALITY, 86])
for arg in sys.argv[3:]:
    if ':' in arg:
        story, name = arg.split(':')
        shutil.copy(os.path.join(by[story], 'slideshow.mp4'), os.path.join('out', name)); print('copied', name)
