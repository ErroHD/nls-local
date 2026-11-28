# Face boxes in still photos, so slideshow text never sits on a face (SPEC slideshows-2026-11-18, T9).
# Prints JSON: one list per image path, each box {"x", "y", "w", "h"} normalised to the photo (left, top, size).
# Uses OpenCV's YuNet (models/face_detection_yunet_2023mar.onnx, Apache-2.0, from opencv/opencv_zoo); the Haar
# cascades missed half the faces in the library photos. Run with the system Python (-I), like face_x.py.
# An unreadable image gives [].
import json
import os
import sys

import cv2

MODEL = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'models', 'face_detection_yunet_2023mar.onnx')


def boxes(det, path):
    img = cv2.imread(path)
    if img is None:
        return []
    h, w = img.shape[:2]
    s = 640 / max(w, h)
    small = cv2.resize(img, (max(1, int(w * s)), max(1, int(h * s))))
    gh, gw = small.shape[:2]
    det.setInputSize((gw, gh))
    _, faces = det.detect(small)
    out = []
    for f in (faces if faces is not None else []):
        x, y, fw, fh = (float(v) for v in f[:4])
        x, y = max(0.0, x), max(0.0, y)
        out.append({'x': round(x / gw, 3), 'y': round(y / gh, 3), 'w': round(min(fw, gw - x) / gw, 3), 'h': round(min(fh, gh - y) / gh, 3), 'score': round(float(f[-1]), 2)})
    return sorted(out, key=lambda b: -b['w'] * b['h'])[:6]


det = cv2.FaceDetectorYN.create(MODEL, '', (320, 320), 0.7, 0.3, 50)
print(json.dumps([boxes(det, p) for p in sys.argv[1:]]))
