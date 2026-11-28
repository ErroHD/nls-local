# Where the face is, twice a second: prints JSON [{"t", "cx", "cy", "w"}] (normalised to the frame) to stdout.
# Used to set Just cut captions beside the head, never on it (user 2026-11-15). Run with the system Python (-I).
import json
import sys

import cv2

path = sys.argv[1]
cap = cv2.VideoCapture(path)
fps = cap.get(cv2.CAP_PROP_FPS) or 30
n = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
front = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_frontalface_default.xml')
prof = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_profileface.xml')
out = []
step = max(1, int(round(fps / 2)))
i = 0
while True:
    ok = cap.grab()
    if not ok:
        break
    if i % step == 0:
        ok, frame = cap.retrieve()
        if ok:
            h, w = frame.shape[:2]
            s = 480 / max(1, w)
            g = cv2.cvtColor(cv2.resize(frame, (480, max(1, int(h * s)))), cv2.COLOR_BGR2GRAY)
            gh, gw = g.shape[:2]
            best = None
            for det, flip in ((front, False), (prof, False), (prof, True)):
                img = cv2.flip(g, 1) if flip else g
                for (x, y, fw, fh) in det.detectMultiScale(img, 1.15, 5, minSize=(int(gw * 0.06), int(gw * 0.06))):
                    if flip:
                        x = gw - x - fw
                    if best is None or fw > best[2]:
                        best = (x, y, fw, fh)
                if best is not None:
                    break
            if best is not None:
                x, y, fw, fh = best
                out.append({'t': round(i / fps, 2), 'cx': round((x + fw / 2) / gw, 3), 'cy': round((y + fh / 2) / gh, 3), 'w': round(fw / gw, 3)})
    i += 1
    if n and i > n + 5:
        break
print(json.dumps(out))
