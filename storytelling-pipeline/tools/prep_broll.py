"""Trim, frame and grade B-roll clips for one format.

    python -I tools/prep_broll.py docs/video01/broll_v2.json a    # -> work/v01/cov_a/<name>.mp4
    python -I tools/prep_broll.py docs/video01/broll_v2.json c

Each entry: {"name", "src", "ss", "dur", "bw": bool}. Colour clips get the A-roll grade from
edl_spec.json; "bw" clips are desaturated and their highlights capped so white text stays
readable (style_guide §4.3: luminance under text ≤ 0.18 where possible).
"""
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
spec_path, fmt = sys.argv[1], sys.argv[2]
spec = json.loads((ROOT / spec_path).read_text(encoding="utf-8"))
grade = json.loads((ROOT / spec["edl_spec"]).read_text(encoding="utf-8"))["grade"]
BW = "hue=s=0,curves=master='0/0 0.25/0.16 0.6/0.56 1/0.88',eq=contrast=1.18,vignette=angle=PI/4.5"  # v2: harder, brighter B/W
size = (1440, 2560) if fmt == "a" else (2160, 1216)
out = ROOT / spec["out"] / f"cov_{fmt}"
out.mkdir(parents=True, exist_ok=True)

for c in spec["clips"]:
    dst = out / f"{c['name']}.mp4"
    w, h = size
    cover = f"scale={w}:{h}:force_original_aspect_ratio=increase:flags=lanczos,crop={w}:{h}"
    look = BW if c.get("bw") else grade
    if c.get("sat") is not None and not c.get("bw"):
        look += f",eq=saturation={c['sat']}"
    vf = f"{cover},fps=30,{look},format=yuv420p"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(c["ss"]), "-t", str(c["dur"]), "-i", str(ROOT / c["src"]),
                    "-an", "-vf", vf, "-c:v", "libx264", "-preset", "medium", "-crf", "16", str(dst)], check=True)
    print(f"{c['name']:14s} {c['src']} @{c['ss']}s {c['dur']}s {'S/W' if c.get('bw') else 'Grade'}")
