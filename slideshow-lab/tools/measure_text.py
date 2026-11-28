# Measures white outlined text in an image: line pitch, ink height, widest line, all as share of the image width.
# usage: python -I measure_text.py <image> <y0 share> <y1 share>
import json, sys
import cv2
import numpy as np

img = cv2.imread(sys.argv[1])
h, w = img.shape[:2]
y0, y1 = int(float(sys.argv[2]) * h), int(float(sys.argv[3]) * h)
band = img[y0:y1]
white = np.all(band > 228, axis=2)
dark = np.all(band < 60, axis=2)
# text = white pixels that have a dark pixel within 6 px (the outline), which drops white walls and skies
k = np.ones((13, 13), np.uint8)
near_dark = cv2.dilate(dark.astype(np.uint8), k) > 0
mask = white & near_dark
rows = mask.sum(axis=1)
on = rows > w * 0.004
lines, start = [], None
for i, v in enumerate(on):
    if v and start is None: start = i
    if not v and start is not None:
        if i - start > 3: lines.append((start, i))
        start = None
if start is not None: lines.append((start, len(on)))
out = []
for a, b in lines:
    cols = np.where(mask[a:b].any(axis=0))[0]
    out.append({'top': round((a + y0) / w, 4), 'h': round((b - a) / w, 4), 'x0': round(cols.min() / w, 3), 'x1': round(cols.max() / w, 3)})
# outline thickness: median run of dark pixels left of a white run along rows (rough)
centers = [(l['top'] + l['h'] / 2) for l in out]
pitch = [round(centers[i + 1] - centers[i], 4) for i in range(len(centers) - 1)]
print(json.dumps({'W': w, 'H': h, 'lines': out, 'pitch': pitch, 'widest': round(max((l['x1'] - l['x0']) for l in out), 3) if out else 0}))
