"""Style check: measure a render with the same metrics as the Nazareth references and gate it.

    python -I tools/style_check.py out/v01_final_a.mp4 [--refs]

Metrics (frames every 0.5 s, scene cuts at score 0.30):
  cuts_per_s, shot_median, shot_max, share_gt3s, card_share,
  footage brightness / saturation / black point, dominant_world (share of the most frequent
  look-alike frame cluster = how long the same picture, usually the speaker, is on screen).
Targets come from refs 7703 / 7685 / 7704 (docs/style_guide.md §3) with a small tolerance.
Exit code 1 if any metric fails.
"""
import argparse
import re
import statistics as st
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image

TARGETS = {
    "cuts_per_s":     (0.55, None,  "Bildwechsel pro Sekunde"),
    "shot_median":    (None, 1.50,  "Einstellung Median (s)"),
    "shot_max":       (None, 6.00,  "längste Einstellung (s)"),
    "share_gt3s":     (None, 0.13,  "Anteil Einstellungen > 3 s"),
    "card_share":     (0.06, 0.22,  "Anteil Titelkarten"),
    "brightness":     (0.20, 0.42,  "Helligkeit Footage"),
    "saturation":     (None, 0.31,  "Sättigung Footage"),
    "black_p5":       (None, 0.11,  "Schwarzwert (p5)"),
    "dominant_world": (None, 0.40,  "Anteil derselben Bildwelt"),
}


def measure(video: Path):
    video = video.resolve()
    tmp = Path(tempfile.mkdtemp())
    scores = tmp / "s.txt"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(video), "-vf",
                    f"scale=320:-2,select='gte(scene,0)',metadata=print:file=s.txt", "-an", "-f", "null", "-"],
                   check=True, cwd=tmp)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(video), "-vf", "fps=2,scale=320:-2", "-q:v", "4",
                    str(tmp / "%04d.jpg")], check=True)
    sc, t = [], None
    for line in scores.read_text(errors="ignore").splitlines():
        m = re.search(r"pts_time:([\d.]+)", line)
        if m:
            t = float(m.group(1))
            continue
        m = re.search(r"scene_score=([\d.]+)", line)
        if m and t is not None:
            sc.append((t, float(m.group(1))))
    dur = sc[-1][0]
    cuts = []
    for tt, s in sc:
        if s >= 0.30 and tt > 0.05 and (not cuts or tt - cuts[-1] >= 0.2):
            cuts.append(tt)
    b = [0.0] + cuts + [dur]
    shots = [y - x for x, y in zip(b, b[1:])]
    frames = sorted(tmp.glob("*.jpg"))
    sat, lum, p5, cards, sigs = [], [], [], 0, []
    for f in frames:
        im = Image.open(f)
        a = np.asarray(im.convert("RGB")).astype(float) / 255
        h = np.asarray(im.convert("HSV")).astype(float) / 255
        L = 0.2126 * a[..., 0] + 0.7152 * a[..., 1] + 0.0722 * a[..., 2]
        r, g, bb = a[..., 0].mean(), a[..., 1].mean(), a[..., 2].mean()
        if (bb > r + 0.15 and bb > g + 0.06 and h[..., 1].mean() > 0.35) or (L.mean() > 0.78 and bb >= r + 0.03 and a.std() < 0.12):
            cards += 1
            continue
        if L.mean() < 0.02:
            continue
        sat.append(h[..., 1].mean()); lum.append(L.mean()); p5.append(np.percentile(L, 5))
        sigs.append(np.asarray(im.convert("RGB").resize((12, 12))).astype(float).ravel() / 255)
    # greedy clustering of look-alike frames (same set-up / same world)
    centers, counts = [], []
    for s in sigs:
        d = [np.abs(s - c).mean() for c in centers]
        if d and min(d) < 0.085:
            counts[int(np.argmin(d))] += 1
        else:
            centers.append(s); counts.append(1)
    n = len(frames)
    return {
        "duration": dur, "cuts_per_s": len(cuts) / dur, "shot_median": st.median(shots), "shot_max": max(shots),
        "share_gt3s": sum(s > 3 for s in shots) / len(shots), "card_share": cards / n,
        "brightness": st.mean(lum), "saturation": st.mean(sat), "black_p5": st.mean(p5),
        "dominant_world": max(counts) / n if counts else 0.0,
    }


def verdict(m):
    rows, ok = [], True
    for k, (lo, hi, label) in TARGETS.items():
        v = m[k]
        good = (lo is None or v >= lo) and (hi is None or v <= hi)
        ok &= good
        rng = f"{'' if lo is None else f'≥ {lo}'}{' ' if lo is not None and hi is not None else ''}{'' if hi is None else f'≤ {hi}'}"
        rows.append(f"  {'✓' if good else '✗'} {label:28s} {v:6.2f}   Ziel {rng}")
    return ok, rows


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser()
    ap.add_argument("videos", nargs="+")
    a = ap.parse_args()
    all_ok = True
    for v in a.videos:
        m = measure(Path(v))
        ok, rows = verdict(m)
        all_ok &= ok
        print(f"{Path(v).name}  ({m['duration']:.1f} s)  → {'BESTANDEN' if ok else 'DURCHGEFALLEN'}")
        print("\n".join(rows))
    sys.exit(0 if all_ok else 1)
