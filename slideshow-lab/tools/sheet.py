# Sheet of the last 10 outputs (first 3 slides each) + copies the mp4 of the given formats. usage: python -I tools/sheet.py <out.jpg> <fmt:name.mp4>...
import json, os, glob, shutil, sys
import cv2, numpy as np
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
dirs = sorted(glob.glob('out/2026*/show.json'), key=os.path.getmtime)[-10:]
TW, TH, LAB = 210, 373, 34
strips, pick = [], {}
for f in dirs:
    d = json.load(open(f, encoding='utf-8')); base = os.path.dirname(f)
    strip = np.full((TH + LAB, TW * 3 + 20, 3), 18, np.uint8)
    for i, s in enumerate(d['slides'][:3]):
        im = cv2.imread(os.path.join(base, os.path.basename(s['url'])))
        strip[LAB:LAB + TH, i * (TW + 10):i * (TW + 10) + TW] = cv2.resize(im, (TW, TH), interpolation=cv2.INTER_AREA)
    src = '(Demian-Sound)' if 'demian' in json.dumps(d.get('sound', {})) or d['sound'].get('url', '').find('highticket') >= 0 else ''
    label = f"{len(strips) + 1}. {d['moodLabel']} - {d['kindLabel']} - {d.get('audience','')} {src}".encode('ascii', 'replace').decode()
    cv2.putText(strip, label, (6, 24), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (240, 240, 240), 1, cv2.LINE_AA)
    strips.append(strip); pick[d['format']] = base
rows = [np.hstack([strips[i], np.full((TH + LAB, 24, 3), 18, np.uint8), strips[i + 1]]) for i in range(0, len(strips) - 1, 2)]
cv2.imwrite(sys.argv[1], np.vstack([np.vstack([r, np.full((16, r.shape[1], 3), 18, np.uint8)]) for r in rows]), [cv2.IMWRITE_JPEG_QUALITY, 88])
for arg in sys.argv[2:]:
    fmt, name = arg.split(':')
    shutil.copy(os.path.join(pick[fmt], 'slideshow.mp4'), os.path.join('out', name)); print('copied', name)
