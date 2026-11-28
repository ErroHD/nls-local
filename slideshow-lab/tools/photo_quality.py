# Quality metrics for every Drive photo -> drive-fotos/quality.json:
#   sharp: variance of the Laplacian (higher = sharper), luma: mean brightness 0-255, face: width of the largest face
#   (share of the photo width, OpenCV YuNet), bands: busyness (edge density) of the top/middle/bottom third.
# usage: python -I tools/photo_quality.py
import json
import os

import cv2
import numpy as np

HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
MODEL = os.path.join(HERE, '..', 'nls-studio', 'worker', 'tools', 'models', 'face_detection_yunet_2023mar.onnx')
photos = json.load(open(os.path.join(HERE, 'drive-fotos', 'photos.json'), encoding='utf-8'))
det = cv2.FaceDetectorYN.create(MODEL, '', (320, 320), 0.7, 0.3, 50)
out = {}
for p in photos:
    img = cv2.imread(os.path.join(HERE, p['file']))
    if img is None:
        continue
    h, w = img.shape[:2]
    s = 720 / max(h, w)
    small = cv2.resize(img, (int(w * s), int(h * s)))
    g = cv2.cvtColor(small, cv2.COLOR_BGR2GRAY)
    sharp = float(cv2.Laplacian(g, cv2.CV_64F).var())
    luma = float(g.mean())
    det.setInputSize((small.shape[1], small.shape[0]))
    _, faces = det.detect(small)
    face = max((float(f[2]) / small.shape[1] for f in faces), default=0.0) if faces is not None else 0.0
    edges = cv2.Canny(g, 80, 160)
    third = g.shape[0] // 3
    bands = [round(float(edges[i * third:(i + 1) * third].mean() / 255), 4) for i in range(3)]
    lumas = [round(float(g[i * third:(i + 1) * third].mean()), 1) for i in range(3)]
    out[p['id']] = {'sharp': round(sharp, 1), 'luma': round(luma, 1), 'face': round(face, 3), 'bands': bands, 'bandLuma': lumas}
json.dump(out, open(os.path.join(HERE, 'drive-fotos', 'quality.json'), 'w'), indent=1)
v = list(out.values())
for k in ('sharp', 'luma', 'face'):
    xs = sorted(x[k] for x in v)
    print(k, 'p10', xs[len(xs) // 10], 'p25', xs[len(xs) // 4], 'median', xs[len(xs) // 2])
