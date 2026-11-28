"""Face-aware 16:9 crop per EDL segment (format C), so the speaker sits left of centre like Nathan's
set-ups and the text has free space on the right.

    python -I tools/face_crops.py docs/video01/edl_spec.json work/v01/edl.json work/v01/c_crops.json

For every segment: detect the face on 3 frames (OpenCV Haar), take the median box, place the face
centre at FACE_X of the crop width and FACE_Y of the crop height. Crop size CROP_W x CROP_W*9/16
inside the portrait 2160x3840 frame.
"""
import json
import subprocess
import sys
from pathlib import Path

import cv2
import numpy as np

CROP_W = 2160  # full width: the portrait take is too close for a narrower crop
CROP_H = round(CROP_W * 9 / 16 / 2) * 2
FACE_X, FACE_Y = 0.34, 0.40

spec = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
edl = json.loads(Path(sys.argv[2]).read_text(encoding="utf-8"))
take = spec["take"]
casc = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_frontalface_default.xml")


def frame(t):
    buf = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{t:.3f}", "-i", take, "-frames:v", "1", "-vf", "scale=540:-2",
                          "-f", "image2pipe", "-vcodec", "png", "-"], capture_output=True).stdout
    return cv2.imdecode(np.frombuffer(buf, np.uint8), cv2.IMREAD_GRAYSCALE)


out, last = {}, None
for s in edl["segments"]:
    a, b = s["src_in"], s["src_out"]
    boxes = []
    for t in np.linspace(a + 0.15, b - 0.15, 3):
        g = frame(t)
        if g is None:
            continue
        k = g.shape[1] / 2160  # detection scale (540 px wide)
        faces = casc.detectMultiScale(g, scaleFactor=1.1, minNeighbors=6, minSize=(60, 60))
        if len(faces):
            x, y, w, h = max(faces, key=lambda f: f[2] * f[3])
            boxes.append(((x + w / 2) / k, (y + h / 2) / k, w / k))
    if boxes:
        fx, fy, fw = np.median(np.array(boxes), axis=0)
        last = (fx, fy, fw)
    elif last:
        fx, fy, fw = last
    else:
        fx, fy, fw = 1080, 1400, 560
    x0 = int(np.clip(fx - FACE_X * CROP_W, 0, 2160 - CROP_W)) // 2 * 2
    # head top (≈ face centre - 0.75 face width) sits 6 % below the top edge
    y0 = int(np.clip(fy - 0.75 * fw - 0.06 * CROP_H, 0, 3840 - CROP_H)) // 2 * 2
    face_rel = (fx - x0) / CROP_W
    side = "left" if face_rel > 0.5 else "right"  # text goes where the free space is
    out[str(s["i"])] = dict(x0=x0, y0=y0, w=CROP_W, h=CROP_H, face=[round(fx), round(fy), round(fw)],
                            face_rel=round(face_rel, 3), text_side=side, found=len(boxes))
    print(f"#{s['i']:02d} Gesicht x {face_rel:.2f} -> Text {side:5s} crop y0 {y0}")

Path(sys.argv[3]).write_text(json.dumps(out, indent=1), encoding="utf-8")
