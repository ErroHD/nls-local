"""Phase 0: measure every video in library/<account>/<id>/video.mp4.

    <erik-editor venv>/bin/python tools/measure.py [--force]

Per video writes analysis.json (+ sheet.jpg, hook.jpg) next to it:
  - format: duration, fps, size
  - cuts [m]: frame-difference scene cuts (OpenCV, every frame, adaptive threshold)
  - sound [m]: tempo/BPM, beats, onsets (librosa), drop = biggest loudness rise, loudness
  - sync [m]: for every cut the distance to the nearest beat and nearest onset (ms, signed: + = cut after beat)
  - sheet.jpg: one frame per shot (middle), hook.jpg: 0.0/0.5/1.0/1.5/2.0 s, used to read the on-screen text
Writes summary.json over all videos.
"""
import json, subprocess, sys, tempfile
from pathlib import Path

import cv2
import librosa
import numpy as np

HERE = Path(__file__).resolve().parent.parent
LIB = HERE / "library"


def ffprobe(p):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries",
                          "format=duration:stream=codec_type,width,height,r_frame_rate",
                          "-of", "json", str(p)], capture_output=True, text=True).stdout
    j = json.loads(out)
    v = next((s for s in j["streams"] if s["codec_type"] == "video"), {})
    a = any(s["codec_type"] == "audio" for s in j["streams"])
    num, den = (v.get("r_frame_rate") or "30/1").split("/")
    return float(j["format"]["duration"]), float(num) / float(den), v.get("width"), v.get("height"), a


def detect_cuts(p, fps):
    cap = cv2.VideoCapture(str(p))
    prev_h, prev_g, diffs = None, None, []
    while True:
        ok, fr = cap.read()
        if not ok:
            break
        sm = cv2.resize(fr, (96, 170))
        hsv = cv2.cvtColor(sm, cv2.COLOR_BGR2HSV)
        h = cv2.calcHist([hsv], [0, 1], None, [16, 8], [0, 180, 0, 256])
        cv2.normalize(h, h)
        g = cv2.cvtColor(sm, cv2.COLOR_BGR2GRAY).astype(np.float32)
        if prev_h is None:
            diffs.append(0.0)
        else:
            hd = cv2.compareHist(prev_h, h, cv2.HISTCMP_BHATTACHARYYA)
            md = float(np.mean(np.abs(g - prev_g))) / 255.0
            diffs.append(0.6 * hd + 0.4 * md * 3)
        prev_h, prev_g = h, g
    cap.release()
    d = np.array(diffs)
    if len(d) < 3:
        return [], len(d)
    med = float(np.median(d))
    mad = float(np.median(np.abs(d - med))) + 1e-6
    thr = max(0.28, med + 8 * mad)
    cuts, last = [], -999
    for i in range(1, len(d)):
        local = d[max(0, i - 3):i + 4]
        if d[i] >= thr and d[i] == local.max() and i - last >= int(0.15 * fps):
            cuts.append(round(i / fps, 3))
            last = i
    return cuts, len(d)


def analyse_audio(p):
    with tempfile.TemporaryDirectory() as td:
        wav = Path(td) / "a.wav"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(p), "-ac", "1", "-ar", "22050", str(wav)], check=True)
        y, sr = librosa.load(str(wav), sr=22050)
    if len(y) < sr // 2 or float(np.max(np.abs(y))) < 1e-3:
        return None
    tempo, beats = librosa.beat.beat_track(y=y, sr=sr, units="time")
    onset_env = librosa.onset.onset_strength(y=y, sr=sr)
    onsets = librosa.onset.onset_detect(onset_envelope=onset_env, sr=sr, units="time", backtrack=False)
    rms = librosa.feature.rms(y=y)[0]
    t = librosa.times_like(rms, sr=sr)
    win = max(1, int(0.5 * sr / 512))
    sm = np.convolve(rms, np.ones(win) / win, mode="same")
    rise = sm[win:] - sm[:-win] if len(sm) > win else np.array([0.0])
    # the sound starting at 0 s is not a drop: search from 1.0 s on
    skip = max(0, int(1.0 * sr / 512) - win)
    rise[:skip] = -np.inf if len(rise) > skip else rise[:skip]
    drop_i = int(np.argmax(rise)) + win if len(rise) else 0
    db = 20 * np.log10(np.maximum(rms, 1e-6))
    return {
        "bpm": round(float(np.atleast_1d(tempo)[0]), 1),
        "beats": [round(float(b), 3) for b in beats],
        "onsets": [round(float(o), 3) for o in onsets],
        "drop": round(float(t[min(drop_i, len(t) - 1)]), 3),
        "drop_rise_db": round(float(20 * np.log10(max(sm[min(drop_i, len(sm) - 1)], 1e-6) /
                                                  max(sm[max(drop_i - win, 0)], 1e-6))), 1),
        "loudness_mean_db": round(float(np.mean(db)), 1),
    }


def nearest(x, arr):
    if not arr:
        return None
    a = np.array(arr)
    i = int(np.argmin(np.abs(a - x)))
    return round((x - float(a[i])) * 1000)


def grab(p, times, out, cols):
    cap = cv2.VideoCapture(str(p))
    tiles = []
    for t in times:
        cap.set(cv2.CAP_PROP_POS_MSEC, t * 1000)
        ok, fr = cap.read()
        if not ok:
            continue
        fr = cv2.resize(fr, (270, 480))
        cv2.putText(fr, f"{t:.2f}s", (6, 22), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 0, 0), 4)
        cv2.putText(fr, f"{t:.2f}s", (6, 22), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 255, 255), 1)
        tiles.append(fr)
    cap.release()
    if not tiles:
        return
    while len(tiles) % cols:
        tiles.append(np.zeros_like(tiles[0]))
    rows = [np.hstack(tiles[i:i + cols]) for i in range(0, len(tiles), cols)]
    cv2.imwrite(str(out), np.vstack(rows), [cv2.IMWRITE_JPEG_QUALITY, 82])


def measure(vdir: Path, force=False):
    p = vdir / "video.mp4"
    out = vdir / "analysis.json"
    if out.exists() and not force:
        return json.loads(out.read_text())
    dur, fps, w, h, has_audio = ffprobe(p)
    cuts, nframes = detect_cuts(p, fps)
    snd = analyse_audio(p) if has_audio else None
    bounds = [0.0] + cuts + [dur]
    shots = [round(b - a, 3) for a, b in zip(bounds, bounds[1:])]
    sync = []
    if snd:
        for c in cuts:
            sync.append({"cut": c, "to_beat_ms": nearest(c, snd["beats"]), "to_onset_ms": nearest(c, snd["onsets"])})
    info = {}
    ij = vdir / "video.info.json"
    if ij.exists():
        j = json.loads(ij.read_text())
        info = {k: j.get(k) for k in ("id", "uploader", "title", "description", "view_count", "like_count",
                                      "comment_count", "track", "artist", "timestamp")}
    res = {
        "info": info,
        "format": {"duration": round(dur, 3), "fps": round(fps, 2), "size": [w, h], "frames": nframes},
        "cuts": cuts,
        "shots": shots,
        "n_shots": len(shots),
        "avg_shot": round(float(np.mean(shots)), 3) if shots else None,
        "sound": snd,
        "sync": sync,
        "sync_stats": None,
    }
    if sync:
        bb = [abs(s["to_beat_ms"]) for s in sync if s["to_beat_ms"] is not None]
        oo = [abs(s["to_onset_ms"]) for s in sync if s["to_onset_ms"] is not None]
        res["sync_stats"] = {
            "median_abs_to_beat_ms": float(np.median(bb)) if bb else None,
            "median_abs_to_onset_ms": float(np.median(oo)) if oo else None,
            "share_cuts_within_1frame_of_onset": round(sum(1 for x in oo if x <= 1000 / fps + 1) / len(oo), 2) if oo else None,
            "share_cuts_within_80ms_of_beat": round(sum(1 for x in bb if x <= 80) / len(bb), 2) if bb else None,
        }
    mids = [round((a + b) / 2, 2) for a, b in zip(bounds, bounds[1:])][:24]
    grab(p, mids, vdir / "sheet.jpg", 6)
    grab(p, [t for t in (0.0, 0.5, 1.0, 1.5, 2.0) if t < dur], vdir / "hook.jpg", 5)
    out.write_text(json.dumps(res, ensure_ascii=False, indent=1))
    return res


def main():
    force = "--force" in sys.argv
    allres = {}
    for vdir in sorted(LIB.glob("*/*/")):
        if not (vdir / "video.mp4").exists():
            continue
        try:
            r = measure(vdir, force)
        except Exception as e:  # keep going, note it
            print("FEHLER", vdir, e, flush=True)
            continue
        key = f"{vdir.parent.name}/{vdir.name}"
        allres[key] = {k: r[k] for k in ("format", "n_shots", "avg_shot", "sync_stats")}
        allres[key]["bpm"] = r["sound"]["bpm"] if r["sound"] else None
        allres[key]["drop"] = r["sound"]["drop"] if r["sound"] else None
        allres[key]["views"] = r["info"].get("view_count")
        print(key, allres[key], flush=True)
    (HERE / "summary.json").write_text(json.dumps(allres, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
