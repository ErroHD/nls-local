# Numbered contact sheets of drive-fotos/jpg for tagging: 5x3 per sheet, index printed on each tile.
import json, os, sys
import cv2
import numpy as np
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'drive-fotos')
out = sys.argv[1]
ids = sorted(f[:-4] for f in os.listdir(os.path.join(D, 'jpg')))
json.dump(ids, open(os.path.join(out, 'ids.json'), 'w'))
TW, TH = 300, 400
for s in range(0, len(ids), 15):
    sheet = np.zeros((TH * 3, TW * 5, 3), np.uint8)
    for k, i in enumerate(ids[s:s + 15]):
        img = cv2.imread(os.path.join(D, 'jpg', i + '.jpg'))
        h, w = img.shape[:2]
        sc = min(TW / w, TH / h)
        im = cv2.resize(img, (int(w * sc), int(h * sc)))
        y, x = (k // 5) * TH, (k % 5) * TW
        sheet[y:y + im.shape[0], x:x + im.shape[1]] = im
        cv2.rectangle(sheet, (x, y), (x + 70, y + 40), (0, 0, 0), -1)
        cv2.putText(sheet, str(s + k), (x + 6, y + 30), cv2.FONT_HERSHEY_SIMPLEX, 1.0, (0, 255, 255), 2)
    cv2.imwrite(os.path.join(out, f'sheet{s // 15}.jpg'), sheet, [cv2.IMWRITE_JPEG_QUALITY, 80])
print(len(ids))
