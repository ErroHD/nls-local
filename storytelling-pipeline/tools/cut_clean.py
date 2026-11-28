"""Clean landscape cut: A-roll only, no text, no B-roll, no SFX, no blur band.

    python -I tools/cut_clean.py docs/video01/edl_spec.json work/v01/clean

What makes it clean (the "just cut" talking-head grammar):
- Pauses only removed above MAX_GAP, words get generous pads (bounded by the neighbouring words),
  25 ms audio fades -> no clipped syllables, no clicks.
- Every jump cut changes framing: wide (full 2160 px width) <-> tight (1.15x punch, face centred),
  so the cut reads as an edit, not as a skip.
- Shots longer than MAX_SHOT are split at a sentence boundary into wide/tight (video only,
  audio stays continuous).
- The laptop shot is framed on the dashboard below the browser tab bar, so no client name is
  ever in frame and nothing has to be blurred; the crop follows the camera pan up to the face.
- All piece boundaries are snapped to the 30 fps grid on the output timeline (no drift).
- Audio is cut in one filter graph from the take (no AAC concat gaps), then two-pass loudnorm.
"""
import json
import subprocess
import sys
from pathlib import Path

import cv2
import numpy as np

MAX_GAP, PAD_IN, PAD_OUT, FADE = 0.45, 0.10, 0.22, 0.025
MAX_SHOT = 5.0
FPS = 30
SRC_W, SRC_H = 2160, 3840
WIDE = (2160, 1216)
TIGHT = (1880, 1058)  # 1.149x punch
GRADE = "eq=contrast=1.04:saturation=0.86,colorbalance=rs=-0.02:bs=0.02,vignette=angle=PI/6"
SCREEN = {"until": 5.45, "pan_to": 6.70, "y0": 1560}  # src s: dashboard below the tab bar, held through the pan

root = Path(__file__).resolve().parent.parent
spec = json.loads((root / sys.argv[1]).read_text(encoding="utf-8"))
out = root / sys.argv[2]
(out / "pieces").mkdir(parents=True, exist_ok=True)
take = str(root / spec["take"])
tr = json.loads((root / spec["transcript"]).read_text(encoding="utf-8"))
words = [w for s in tr["segments"] for w in s["words"]]

# 1. segments (speech groups) -------------------------------------------------------------
segs = []
for rg in spec["ranges"]:
    ws = [w for w in words if rg["from"] - 0.01 <= w["start"] <= rg["to"] + 0.01]
    group = [ws[0]]
    for w in ws[1:]:
        if w["start"] - group[-1]["end"] > MAX_GAP:
            segs.append(group)
            group = [w]
        else:
            group.append(w)
    segs.append(group)

seg_rows = []
for g in segs:
    i0, i1 = words.index(g[0]), words.index(g[-1])
    a = g[0]["start"] - PAD_IN
    if i0 > 0:
        a = max(a, words[i0 - 1]["end"] + 0.02)
    b = g[-1]["end"] + PAD_OUT
    if i1 + 1 < len(words):
        b = min(b, words[i1 + 1]["start"] - 0.04)
    seg_rows.append({"a": max(a, 0.0), "b": b, "words": g})

# 2. snap to the frame grid on the output timeline ----------------------------------------
t = 0
for s in seg_rows:
    n = int((s["b"] - s["a"]) * FPS)  # floor: never reach into the next word
    s["b"] = s["a"] + n / FPS
    s["out_in"], s["out_out"] = t / FPS, (t + n) / FPS
    s["f0"], s["n"] = t, n
    t += n
total_frames = t


# 3. face per segment ----------------------------------------------------------------------
casc = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_frontalface_default.xml")


def face_at(tt):
    buf = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{tt:.3f}", "-i", take, "-frames:v", "1", "-vf", "scale=540:-2",
                          "-f", "image2pipe", "-vcodec", "png", "-"], capture_output=True).stdout
    g = cv2.imdecode(np.frombuffer(buf, np.uint8), cv2.IMREAD_GRAYSCALE)
    f = casc.detectMultiScale(g, scaleFactor=1.1, minNeighbors=6, minSize=(60, 60))
    if not len(f):
        return None
    x, y, w, h = max(f, key=lambda r: r[2] * r[3])
    k = 540 / SRC_W
    return ((x + w / 2) / k, (y + h / 2) / k, w / k)


last = (1100, 1700, 650)
for s in seg_rows:
    a0 = max(s["a"], SCREEN["pan_to"]) if s["a"] < SCREEN["pan_to"] < s["b"] else s["a"]
    boxes = [f for f in (face_at(x) for x in np.linspace(a0 + 0.1, s["b"] - 0.1, 3)) if f]
    s["face"] = tuple(np.median(np.array(boxes), axis=0)) if boxes else last
    last = s["face"]


def window(face, size):
    w, h = size
    fx, fy, fw = face
    x0 = int(np.clip(fx - w / 2, 0, SRC_W - w)) // 2 * 2
    y0 = int(np.clip(fy - 0.75 * fw - 0.07 * h, 0, SRC_H - h)) // 2 * 2  # head top 7 % below the edge
    return x0, y0


# 4. pieces: split long shots at a sentence boundary, alternate wide/tight ------------------
def split_points(s):
    """frame offsets inside the segment where the framing switches (video only)."""
    dur = s["n"] / FPS
    if dur <= MAX_SHOT:
        return []
    parts = int(np.ceil(dur / MAX_SHOT))
    cands = []
    for prev, w in zip(s["words"], s["words"][1:]):
        boundary = prev["word"].strip()[-1:] in ".,?!" or w["start"] - prev["end"] > 0.08
        if boundary:
            cands.append(w["start"] - 0.04 - s["a"])
    if not cands:
        cands = [w["start"] - 0.04 - s["a"] for w in s["words"][1:]]
    pts = []
    for k in range(1, parts):
        target = dur * k / parts
        c = min(cands, key=lambda x: abs(x - target))
        if abs(c - target) > 1.2:  # no sentence boundary nearby: cut before the nearest word instead
            c = min((w["start"] - 0.04 - s["a"] for w in s["words"][1:]), key=lambda x: abs(x - target))
        f = round(c * FPS)
        if 1.2 * FPS < f < s["n"] - 1.2 * FPS and all(abs(f - p) > 1.5 * FPS for p in pts):
            pts.append(f)
    return sorted(pts)


pieces, flip = [], 0
for si, s in enumerate(seg_rows):
    has_screen = s["a"] < SCREEN["pan_to"] < s["b"]
    pts = split_points(s)
    if has_screen:
        f_pan = round((SCREEN["pan_to"] - s["a"]) * FPS)
        pts = sorted([f_pan] + [q for q in pts if abs(q - f_pan) > 1.5 * FPS])
    cuts = [0] + pts + [s["n"]]
    for j, (p0, p1) in enumerate(zip(cuts, cuts[1:])):
        screen = has_screen and j == 0
        size = WIDE if (screen or flip % 2 == 0) else TIGHT
        pieces.append({"seg": si, "src": s["a"] + p0 / FPS, "n": p1 - p0, "size": size, "screen": screen,
                       "xy": window(s["face"], size)})
        # after the laptop shot the camera is still settling: full-width framing, no face-centred punch
        flip = 0 if screen else flip + 1

# 5. render video pieces -------------------------------------------------------------------
lst = []
for k, p in enumerate(pieces):
    w, h = p["size"]
    x0, y0 = p["xy"]
    src0 = p["src"]
    if p["screen"]:
        # laptop shot: dashboard window (tab bar with client names stays out of frame); the last
        # steady frame is held through the camera pan, then a hard cut to the face
        crop = (f"trim=end={SCREEN['until'] - src0:.3f},tpad=stop_mode=clone:stop_duration=2,"
                f"crop={w}:{h}:0:{SCREEN['y0']}")
    else:
        crop = f"crop={w}:{h}:{x0}:{y0}"
    vf = f"{crop},scale=1920:1080:flags=lanczos,fps={FPS},{GRADE},format=yuv420p"
    dst = out / "pieces" / f"{k:02d}.mp4"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{src0:.4f}", "-i", take, "-frames:v", str(p["n"]),
                    "-vf", vf, "-an", "-c:v", "libx264", "-preset", "medium", "-crf", "14", "-r", str(FPS), str(dst)],
                   check=True)
    lst.append(f"file '{dst.as_posix()}'")
    print(f"piece {k:02d} seg {p['seg']:02d} src {src0:6.2f} {p['n'] / FPS:5.2f}s {'SCREEN' if p['screen'] else 'WIDE ' if p['size'] == WIDE else 'TIGHT'}")
(out / "pieces" / "list.txt").write_text("\n".join(lst), encoding="utf-8")
video = out / "video.mp4"
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", str(out / "pieces" / "list.txt"),
                "-c", "copy", str(video)], check=True)

# 6. audio in one graph --------------------------------------------------------------------
parts, labels = [], []
for i, s in enumerate(seg_rows):
    d = s["n"] / FPS
    parts.append(f"[s{i}]atrim={s['a']:.4f}:{s['a'] + d:.4f},asetpts=PTS-STARTPTS,aresample=48000,"
                 f"afade=t=in:d={FADE},afade=t=out:st={d - FADE:.4f}:d={FADE}[a{i}]")
    labels.append(f"[a{i}]")
graph = f"[1:a]asplit={len(seg_rows)}" + "".join(f"[s{i}]" for i in range(len(seg_rows))) + ";" + ";".join(parts) + ";" + "".join(labels) + f"concat=n={len(labels)}:v=0:a=1[aout]"
raw = out / "raw.mp4"
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(video), "-i", take, "-filter_complex", graph,
                "-map", "0:v", "-map", "[aout]", "-c:v", "copy", "-c:a", "pcm_s16le", "-shortest",
                str(raw.with_suffix(".mov"))], check=True)

json.dump({"total": total_frames / FPS, "segments": [{k: v for k, v in s.items() if k != "words"} | {
    "text": " ".join(w["word"].strip() for w in s["words"])} for s in seg_rows],
    "pieces": pieces}, open(out / "clean_edl.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1, default=float)
print(f"{len(seg_rows)} Sprechblöcke, {len(pieces)} Einstellungen, {total_frames / FPS:.2f} s -> {raw.with_suffix('.mov')}")
