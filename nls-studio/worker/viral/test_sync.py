"""Sync rules for viral videos (BRIEF: "Schnitt ±1 Frame am Beat, Text nie vor dem Moment").

    <erik-editor venv>/bin/python tools/test_sync.py demos/*.mp4

For every rendered video with a <video>.plan.json:
  1. the cuts found in the rendered file (OpenCV, same detector as measure.py) match the plan, ±1 frame
  2. every planned cut sits on a measured onset or beat of the sound, ±1 frame
  3. text changes only on a cut (never before the moment), the Wende is a cut
  4. first cut (hook) between 1.0 and 2.1 s
  5. no call to action in the video (SPEC K9)
Exit code 1 if any rule fails.
"""
import json, re, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from measure import detect_cuts  # noqa: E402

FRAME = 1 / 30 + 0.002
CTA = (r"\bschreib", r"\bkommentier", r"\bfolg", r"link in", r"\bdm\b", r"melde dich", r"\bcomment")


def check(video: Path):
    plan = json.loads(Path(str(video) + ".plan.json").read_text())
    errs = []
    found, _ = detect_cuts(video, 30.0)
    if plan.get("mode") == "photo":  # one photo: no cut allowed, only the CTA rule
        errs += [f"unerwarteter Schnitt bei {f:.3f}s" for f in found]
        errs += [f"CTA: {s['text']!r}" for s in plan["shots"] if any(re.search(w, s["text"].lower()) for w in CTA)]
        return errs, len(found), 0
    if plan.get("mode") in ("drop", "slideshow") and plan["drop"] not in plan["cuts"]:
        errs.append("Beatdrop ist kein Schnitt")
    for c in plan["cuts"]:
        if not any(abs(c - f) <= FRAME for f in found):
            errs.append(f"geplanter Schnitt {c:.3f}s nicht im Video gefunden")
    for f in found:
        if not any(abs(c - f) <= FRAME for c in plan["cuts"]):
            errs.append(f"unerwarteter Schnitt im Video bei {f:.3f}s")
    marks = plan["onsets"] + plan["beats"] + ([plan["drop"]] if plan.get("mode") in ("drop", "slideshow") else [])  # the measured drop counts
    for c in plan["cuts"]:
        d = min(abs(c - m) for m in marks)
        if d > FRAME:
            errs.append(f"Schnitt {c:.3f}s liegt {d * 1000:.0f} ms neben Onset/Beat")
    shots = plan["shots"]
    for a, b in zip(shots, shots[1:]):
        if a["text"] != b["text"] and b["start"] not in plan["cuts"]:
            errs.append(f"Textwechsel bei {b['start']}s ist kein Schnitt")
    if plan["wende_cut"] not in plan["cuts"]:
        errs.append("Wende liegt nicht auf einem Schnitt")
    if plan.get("mode") != "slideshow" and not 1.0 <= plan["cuts"][0] <= 2.1:
        errs.append(f"erster Schnitt {plan['cuts'][0]}s außerhalb 1,0-2,1 s")
    for s in shots:
        if any(re.search(w, s["text"].lower()) for w in CTA):
            errs.append(f"CTA im Video bei {s['start']}s: {s['text']!r} (Viralformat nie mit CTA)")
    return errs, len(found), len(plan["cuts"])


def main(paths):
    bad = 0
    for p in paths:
        errs, nf, np_ = check(Path(p))
        print(("OK  " if not errs else "FAIL"), p, f"{np_} geplante / {nf} erkannte Schnitte")
        for e in errs:
            print("     -", e)
        bad += bool(errs)
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main(sys.argv[1:])
