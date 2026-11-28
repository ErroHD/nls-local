"""Cut an A-roll from one take according to an EDL spec.

    .venv-whisper/Scripts/python.exe -I tools/cut_aroll.py docs/video01/edl_spec.json work/v01 --fmt a

- Splits every range at pauses longer than spec.max_gap (word gaps from the Whisper transcript).
- Each segment: [first.start - pad_in, last.end + pad_out], 15 ms audio fades at both edges.
- --fmt a: 1080x1920 (take is portrait). --fmt c: 1920x1080 centre crop of the portrait frame.
- Writes <out>/aroll_<fmt>.mp4, <out>/edl.json (segments + every word on the output timeline).
"""
import argparse
import json
import subprocess
import sys
from pathlib import Path

ap = argparse.ArgumentParser()
ap.add_argument("spec")
ap.add_argument("out")
ap.add_argument("--fmt", choices=["a", "c"], default="a")
ap.add_argument("--c-yshift", type=float, default=0.30, help="Format C: top of the 16:9 window as share of frame height")
args = ap.parse_args()

root = Path(__file__).resolve().parent.parent
spec = json.loads((root / args.spec).read_text(encoding="utf-8"))
out = root / args.out
seg_dir = out / f"seg_{args.fmt}"
seg_dir.mkdir(parents=True, exist_ok=True)

tr = json.loads((root / spec["transcript"]).read_text(encoding="utf-8"))
words = [w for s in tr["segments"] for w in s["words"]]

segments = []
for rg in spec["ranges"]:
    ws = [w for w in words if w["start"] >= rg["from"] - 0.01 and w["start"] <= rg["to"] + 0.01]
    if not ws:
        sys.exit(f"no words in range {rg}")
    group = [ws[0]]
    for w in ws[1:]:
        if w["start"] - group[-1]["end"] > spec["max_gap"]:
            segments.append((rg["beat"], group))
            group = [w]
        else:
            group.append(w)
    segments.append((rg["beat"], group))

edl, t_out = [], 0.0
for i, (beat, group) in enumerate(segments):
    # never reach into the neighbouring words of the take (no doubled syllables across cuts)
    i0, i1 = words.index(group[0]), words.index(group[-1])
    a = max(0.0, group[0]["start"] - spec["pad_in"])
    if i0 > 0:
        a = max(a, words[i0 - 1]["end"] + 0.01)
    b = group[-1]["end"] + spec["pad_out"]
    if i1 + 1 < len(words):
        b = min(b, words[i1 + 1]["start"] - 0.03)
    dur = round(b - a, 3)
    mapped = [{"word": w["word"].strip(), "src": round(w["start"], 3),
               "start": round(t_out + (w["start"] - a), 3), "end": round(t_out + (w["end"] - a), 3)} for w in group]
    edl.append({"i": i, "beat": beat, "src_in": round(a, 3), "src_out": round(b, 3),
                "out_in": round(t_out, 3), "out_out": round(t_out + dur, 3), "words": mapped})
    t_out += dur

if args.fmt == "a":
    geo = "scale=1440:2560:flags=lanczos"  # 1.33x headroom for punch-ins
else:
    # portrait 2160x3840 -> 16:9 window 2160x1215, then 1920x1080
    geo = f"crop=2160:1216:0:ih*{args.c_yshift}"  # native 2160 wide = 1.125x zoom headroom

fade = spec["fade"]
list_lines = []
crops = {}
if args.fmt == "c" and (out / "c_crops.json").exists():
    crops = json.loads((out / "c_crops.json").read_text(encoding="utf-8"))  # tools/face_crops.py
for s in edl:
    dur = s["src_out"] - s["src_in"]
    if str(s["i"]) in crops:
        c = crops[str(s["i"])]
        geo = f"crop={c['w']}:{c['h']}:{c['x0']}:{c['y0']},scale=2160:1216:flags=lanczos"
    vf = [geo, "fps=30", "format=yuv420p"]
    for bl in spec.get("blur", []):
        lo, hi = bl["src_from"] - s["src_in"], bl["src_to"] - s["src_in"]
        if hi > 0 and lo < dur:
            y0, y1 = bl["y0"], bl["y1"]
            # blur in SOURCE coordinates first (y0/y1 are shares of the uncropped frame), then crop/scale
            vf = [f"split[m][b];[b]crop=iw:ih*{y1 - y0}:0:ih*{y0},boxblur=40:3[bb];"
                  f"[m][bb]overlay=0:H*{y0}:enable='between(t,{max(lo,0):.3f},{hi:.3f})'",
                  geo, "fps=30", "format=yuv420p"]
    if spec.get("grade"):
        # cinematic look (style_guide §6.3): applied after crop, before encoding
        vf.insert(vf.index("fps=30"), spec["grade"])
    af = f"afade=t=in:d={fade},afade=t=out:st={max(dur - fade, 0):.3f}:d={fade},aresample=48000"
    seg = seg_dir / f"{s['i']:02d}.mp4"
    cmd = ["ffmpeg", "-v", "error", "-y", "-ss", f"{s['src_in']:.3f}", "-t", f"{dur:.3f}", "-i", str(root / spec["take"]),
           "-vf", ",".join(vf), "-af", af, "-c:v", "libx264", "-preset", "medium", "-crf", "14",
           "-c:a", "aac", "-b:a", "320k", "-ac", "2", str(seg)]
    subprocess.run(cmd, check=True)
    list_lines.append(f"file '{seg.as_posix()}'")

(seg_dir / "list.txt").write_text("\n".join(list_lines), encoding="utf-8")
final = out / f"aroll_{args.fmt}.mp4"
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", str(seg_dir / "list.txt"),
                "-c", "copy", str(final)], check=True)
(out / "edl.json").write_text(json.dumps({"total": round(t_out, 3), "tail_black": spec["tail_black"], "segments": edl},
                                         ensure_ascii=False, indent=1), encoding="utf-8")
print(f"{len(edl)} Segmente, {t_out:.2f} s -> {final}")
for s in edl:
    print(f"  #{s['i']:02d} Beat {s['beat']:>2}  src {s['src_in']:6.2f}-{s['src_out']:6.2f}  out {s['out_in']:6.2f}-{s['out_out']:6.2f}  "
          + " ".join(w['word'] for w in s['words']))
