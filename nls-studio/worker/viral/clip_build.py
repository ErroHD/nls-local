"""Viral formats from REAL clips (SPEC 7/8): one small sentence, own clips cut on the sound, never a CTA.

    <erik-editor venv>/bin/python tools/clip_build.py demos/<set>/<name>.json [...]

Job file (JSON), three modes:
  "cuts"  (default) {"clips": [...], "texts": ["Satz"] | ["vorher", "nachher"]}  6-8 clips, cuts on onsets
  "drop"            {"before": [...], "after": [...], "texts": {"before": ["Zeile 1", "Zeile 2"], "after": "Satz"}}
                    old clips until the beat drop of the sound, the hard switch to the "now" clips ON the drop,
                    after the drop faster cuts on the beat (the "früheres Ich -> jetzt" format of nls.gen)
  "photo"           {"photo": "<path>", "texts": ["Satz"], "len": 8}  one photo + text + sound (allowed: SPEC K10)
  "slideshow"       {"photos": [{"file": "<path>", "text": "..."}, ...], "last": 4}  2-3 photos, first switch on the
                    drop (problem/doubters -> payoff), landscape photos letterboxed (SPEC 9)
  text style: "size" [a, b] px, "text_w" (block width, default 0.42), "align" center|left, "color" [r,g,b],
              "x" centre of the block (default 0.5; e.g. 0.6 = in the free space beside the person)
  drop options (Erik's 8 video references, SPEC 12): the quote stands at least its reading time before the drop,
  "sound": "auto" picks MUSIC ONLY (tools/sounds.py, never a voice) and starts it so the hardest drop lands right
  after the quote's reading time; after the drop the cuts follow a steady beat grid; every sound is speech-checked;
  "texts.after" may be "" (text disappears on the drop), "emoji" [before, after], "punch" (zoom-in on the drop,
  default on), "drop_window" [lo, hi] s, "pre_shot"/"post_shot" [min, max] s, "y" [before, after] (fraction of H), "size" [before, after] px (;
  the "before" block is anchored at its top so stacked lines grow downwards, like the reference).
common: "clip_dir", "sound" (path under this folder), "sound_start", "max_len".
A clip is {"file": "...", "in": seconds (optional, default: middle of the clip)}.
Text: TikTok Sans, white, thin outline, small (line ~2.7 % of the height, measured on the 40 best hits) and inside the TikTok safe
zone (max 68 % of the width, centred, so it never runs under the profile picture / buttons on the right).
iPhone HDR (HLG/PQ) is tone-mapped to SDR. The sound of a reference video is only a local sync reference.
Writes <job>.mp4 and <job>.mp4.plan.json (for test_sync.py).
"""
import json, subprocess, sys, tempfile
from pathlib import Path

import librosa
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

sys.path.insert(0, str(Path(__file__).resolve().parent))
from demo_build import load_sound, snap  # noqa: E402
from measure import detect_cuts as _detect_cuts  # noqa: E402


def detect_cuts(src, fps):
    """measure.detect_cuts, remembered per clip file (path, size, time): it decodes the whole clip, and the same
    pool clips come back in every video (NLS speed-up 2026-11-28). WORKER_CACHE_DIR, else worker/cache."""
    import hashlib, os
    try:
        st = os.stat(src)
        key = hashlib.sha1(f"{os.path.abspath(src)}|{st.st_size}|{st.st_mtime_ns}|{fps}".encode()).hexdigest()[:20]
        d = Path(os.environ.get("WORKER_CACHE_DIR") or Path(__file__).resolve().parent.parent / "cache") / "viral-cuts"
        f = d / f"{key}.json"
        if f.exists():
            cuts, n = json.loads(f.read_text())
            return cuts, n
    except (OSError, ValueError):
        f = None
    cuts, n = _detect_cuts(src, fps)
    if f is not None:
        try:
            d.mkdir(parents=True, exist_ok=True)
            tmp = f.with_suffix(f".{os.getpid()}.tmp")
            tmp.write_text(json.dumps([[float(x) for x in cuts], n]))
            os.replace(tmp, f)
        except OSError:
            pass
    return cuts, n

HERE = Path(__file__).resolve().parent.parent
import sounds as _sounds  # noqa: E402  (sound root + catalogue of the worker)
# owner 2026-11-30: "nimm die Original TikTok Schriftart": TikTok Sans SemiBold like the in-app Classic text
FONT = Path(__file__).resolve().parent / "fonts" / "TikTokSans-600.ttf"
W, H, FPS = 1080, 1920, 30
SAFE_W = 0.50      # text block <= 50 % of the width (measured: 35-50 %, ~20-26 characters per line), never past x=0.84
TEXT_Y = 0.46      # centre of the text block, as in the hits (45-52 %)
TEXT_SIZE = 46
HOOK_SCALE = 1.1  # 46 -> 51 px on 1080 (owner 2026-12-03 "die Schrift ist überall zu groß", was 1.4 = 64 px)
SAFE_X = (0.10, 0.80)  # left edge .. start of TikTok's action column (profile picture, likes); owner 2026-12-03
SAFE_Y = (0.15, 0.75)  # under the top tabs, above the caption / description


# ---------- text ----------
def text_layer(text, size=TEXT_SIZE, width=SAFE_W, align="center", color=(255, 255, 255)):
    """Erik's style C (2026-11-20, "C immer"): TikTok Sans 800 (mittelfett), white (or one accent colour) with a medium
    solid black outline, no box, no shadow; short lines (block ~40-50 % of the frame)."""
    # owner 2026-11-30 (twice): the text hook must read big and clear like TikTok's own text tool: TikTok Sans
    # SemiBold at ~6 % of the width, white, a solid black outline, no shadow, no box
    size = round(size * HOOK_SCALE)
    font = ImageFont.truetype(str(FONT), size)
    maxw = int(W * min(max(width, 0.58), SAFE_X[1] - SAFE_X[0] - 0.06))
    lines = []
    for para in text.split("\n"):
        cur = ""
        for wd in para.split(" "):
            t = (cur + " " + wd).strip()
            if cur and font.getlength(t) > maxw:
                lines.append(cur)
                cur = wd
            else:
                cur = t
        lines.append(cur)
    pad = 14
    lh = round(size * 1.22)
    widths = [font.getlength(l) for l in lines]
    tw = int(max(widths)) + 2 * pad
    th = lh * len(lines) + 2 * pad
    fill = Image.new("RGBA", (tw, th), (0, 0, 0, 0))
    d = ImageDraw.Draw(fill)
    for i, (l, w) in enumerate(zip(lines, widths)):
        x = pad if align == "left" else pad + (tw - 2 * pad - w) / 2
        d.text((x, pad + i * lh), l, font=font, fill=(*color, 255), stroke_width=max(3, round(size * 0.09)),
               stroke_fill=(0, 0, 0, 255))
    return fill


def read_time(text):
    """Seconds a text must stand to be read (Erik 2026-11-20: Drop-Video 1 was too fast at the start)."""
    return max(2.5, 1.2 + 0.3 * len(text.split()))  # ~3.3 words/s + 1.2 s to notice the text


EMOJI_DIR = Path(__file__).resolve().parents[2] / "node_modules" / "emoji-datasource-google" / "img" / "google" / "64"


def emoji_img(e, h):
    """Free Noto emoji (Apache 2.0, npm emoji-datasource-google), never Apple's artwork in a published video."""
    cps = [f"{ord(c):x}" for c in e]
    for name in ("-".join(cps), "-".join(c for c in cps if c != "fe0f")):
        f = EMOJI_DIR / f"{name}.png"
        if f.exists():
            im = Image.open(f).convert("RGBA")
            return im.resize((round(im.width * h / im.height), h), Image.LANCZOS)
    return Image.new("RGBA", (1, h), (0, 0, 0, 0))  # unknown emoji: leave it out rather than draw a box


# ---------- sound ----------
def find_drop(snd, lo=2.0, hi=9.0):
    """Biggest loudness rise (0.5 s window) between lo and hi seconds = the beat drop."""
    y, sr = librosa.load(str(snd), sr=22050)
    rms = librosa.feature.rms(y=y)[0]
    t = librosa.times_like(rms, sr=sr)
    win = max(1, int(0.5 * sr / 512))
    sm = np.convolve(rms, np.ones(win) / win, mode="same")
    # absolute loudness rise (same as measure.py): a jump from quiet to LOUD wins, not quiet to slightly-less-quiet
    rise = np.full_like(sm, -np.inf)
    rise[win:] = sm[win:] - sm[:-win]
    rise[(t < lo) | (t > hi)] = -np.inf
    i = int(np.argmax(rise))
    db = 20 * np.log10(max(sm[i], 1e-6) / max(sm[max(i - win, 0)], 1e-6))
    return float(t[i]), float(db)


def greedy_cuts(start, stop, marks, n, lo, hi, target):
    """Up to n-1 cuts after `start`, each lo..hi s after the last, on the strongest mark; never later than stop-lo."""
    cuts = []
    last = start
    while len(cuts) < n - 1:
        win = [m for m in marks if last + lo <= m[0] <= min(last + hi, stop - lo)]
        if not win:
            break
        last = max(win, key=lambda m: m[1] - 0.15 * abs(m[0] - last - target))[0]
        cuts.append(last)
    return cuts


grid_beats = []  # beat-grid points used for cuts (added to the plan's beats)


def plan(mode, job, dur, onsets, beats, snd):
    marks = [(t, s) for t, s in onsets if 0.5 < t < dur - 0.3] + [(b, 0.0) for b in beats if 0.5 < b < dur - 0.3]
    in_hook = [m for m in marks if 1.0 <= m[0] <= 2.1]
    hook = max(in_hook, key=lambda m: m[1])[0] if in_hook else snap(1.5)
    if mode == "cuts":
        clips = job["clips"]
        cuts = [hook] + greedy_cuts(hook, dur, marks, len(clips), 1.6, 3.2, 2.2)
        end = cuts.pop() if len(cuts) >= len(clips) else min(dur, cuts[-1] + 2.2)
        wende_i = None
        return clips, [snap(c) for c in cuts], snap(end), wende_i
    # drop: old clips until the drop, the switch exactly on the drop, faster cuts after it
    lo, hi = job.get("drop_window", (2.0, 9.0))
    if isinstance(job.get("texts"), dict) and "drop_window" not in job:  # the quote before the drop must be readable
        lo = max(lo, read_time(" ".join(job["texts"]["before"])))
    drop, rise_db = find_drop(snd, lo, max(hi, lo + 1.5))
    near = [m for m in marks if abs(m[0] - drop) <= 0.15]
    drop = max(near, key=lambda m: m[1])[0] if near else drop
    before, after = job["before"], job["after"]
    pre = [hook] if hook < drop - 1.0 else []
    plo, phi = job.get("pre_shot", (1.0, 3.0))
    pre += greedy_cuts(pre[-1] if pre else 0.0, drop, marks, len(before) - len(pre), plo, phi, (plo + phi) / 2)
    pre = pre[:len(before) - 1]
    used_before = before[:len(pre) + 1]
    qlo, qhi = job.get("post_shot", (1.0, 2.0))  # flex part (Erik's 8 references: 0.9-2.5 s per clip)
    # after the drop: a steady beat grid from the measured tempo, every k beats (one shot ~1.0-2.0 s), each grid point
    # snapped to a detected beat/onset when one is within 80 ms - the edit "rides" the beat even where the beat
    # tracker drops out on fast/dense music (grid points are returned as beats so test_sync accepts them)
    after_b = [b for b in beats if b > drop]
    src = after_b if len(after_b) > 3 else beats
    period = float(np.median(np.diff(src))) if len(src) > 2 else 0.5
    k = max(1, round(((qlo + qhi) / 2) / period))
    while k * period < qlo:
        k += 1
    det = [b for b in beats] + [t for t, _ in onsets]
    post, n = [], 1
    while len(post) < len(after):  # a cuts -> a "after" clips incl. the drop shot (end = last grid point)
        t = drop + n * k * period
        if t > dur - 0.3:
            break
        near_d = [d for d in det if abs(d - t) <= 0.08]
        post.append(min(near_d, key=lambda d: abs(d - t)) if near_d else t)
        n += 1
    grid_beats.extend(post)
    end = post.pop() if len(post) >= len(after) else min(dur, (post[-1] if post else drop) + qhi)
    clips = used_before + after[:len(post) + 1]
    cuts = [snap(c) for c in pre + [drop] + post]
    return clips, cuts, snap(end), len(pre) + 1, rise_db


# ---------- video ----------
def transfer_of(stdout):
    """First field of `ffprobe -show_entries stream=color_transfer -of csv=p=0`: iPhone clips print "arib-std-b67,"
    (side data adds a field). The plain strip() this replaced never matched, so HLG clips went in without conversion
    (colour shift, owner 2026-12-05: "Farbfilter")."""
    lines = (stdout or "").strip().splitlines()
    return lines[0].split(",")[0].strip() if lines else ""


def hdr_transfer(path):
    """The clip's transfer when it is HDR (iPhone HLG, PQ), else ""."""
    r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=color_transfer",
                        "-of", "csv=p=0", str(path)], capture_output=True, text=True)
    tr = transfer_of(r.stdout)
    return tr if tr in ("arib-std-b67", "smpte2084") else ""


def clip_len(src):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(src)],
                       capture_output=True, text=True)
    return float(r.stdout.strip())


def render_shot(src, t_in, n_frames, out, still=False, punch=False):
    vf = []
    if still:
        w, h = Image.open(src).size
        if w > h:  # landscape photo: show it whole with black bars, like Erik's references (#1, #4)
            vf = [f"scale={W}:-2:flags=lanczos", f"pad={W}:{H}:(ow-iw)/2:(oh-ih)/2:black"]
    tin = "" if still else hdr_transfer(src)
    if tin:
        # HDR -> SDR without a tone curve (hable = grey filter look, Erik 2026-11-21; mobius = orange cast, owner
        # 2026-12-05): reference white 203 nits, bt2020 -> bt709, highlights clipped. Same as lib/color.mjs hdrToSdr.
        vf += [f"zscale=tin={tin}:min=bt2020nc:pin=bt2020:rin=tv:t=linear:npl=203", "format=gbrpf32le", "zscale=p=bt709",
               "tonemap=clip", "zscale=t=bt709:m=bt709:r=tv"]
    # out_color_matrix / out_range: photos (RGB) and full-range phone clips become BT.709 TV range here, not BT.601
    vf += [f"scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos:out_color_matrix=bt709:out_range=tv", f"crop={W}:{H}", f"fps={FPS}",
           "setsar=1", "tpad=stop_mode=clone:stop_duration=60", "setpts=N/FRAME_RATE/TB", "format=yuv420p",
           # every shot labelled SDR BT.709: ffmpeg 8 keeps a source's frame tags over the -color_* flags below
           "setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv"]
    if punch:  # edit ON the drop: the first "now" clip punches in (zoom 1.14 -> 1.0 in 0.3 s)
        vf.insert(-1, f"zoompan=z='max(1,1.14-0.14*on/9)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s={W}x{H}:fps={FPS}")
    pre = ["-loop", "1"] if still else ["-ss", f"{t_in:.3f}"]
    subprocess.run(["ffmpeg", "-v", "error", "-y", *pre, "-i", str(src), "-an", "-vf", ",".join(vf),
                    "-frames:v", str(n_frames), "-c:v", "libx264", "-crf", "15", "-preset", "fast",
                    "-video_track_timescale", "15360", "-color_primaries", "bt709", "-color_trc", "bt709",
                    "-colorspace", "bt709", "-color_range", "tv", str(out)], check=True)


def build(job_path: Path):
    job = json.loads(job_path.read_text())
    mode = job.get("mode", "cuts")
    clip_dir = Path(job.get("clip_dir", ".")).expanduser()
    s0, max_len = float(job.get("sound_start", 0)), float(job.get("max_len", 16))
    texts = job.get("texts", [])
    import sounds
    auto = job.get("sound") == "auto"
    if not auto and mode == "drop" and "drop_window" not in job:
        # original sound of the hit (Erik 2026-11-21: "Sound nicht ändern"): keep it and its timing, take its own drop
        rt = read_time(" ".join(texts["before"])) if isinstance(texts, dict) else 3.0
        job["drop_window"] = [max(2.5, 0.75 * rt), rt + 4.5]  # the hit itself shows the quote until its drop
    if auto:  # music only, strongest drop placed where the edit needs it (SPEC 13)
        if mode == "drop":
            lo = job.get("drop_window", (2.0, 9.0))[0]
            if isinstance(texts, dict):
                lo = max(lo, read_time(" ".join(texts["before"])))
            target = lo + 0.3
            job["drop_window"] = [target - 0.5, target + 0.6]
        else:
            target = 1.5  # constant sentence: the first cut (end of the hook) sits on the drop
        bad = set(job.get("exclude_sounds", ())) | {
            json.loads(p.read_text()).get("sound") for p in job_path.parent.glob("*.plan.json")
            if not p.name.startswith(job_path.stem + ".")}  # one sound per video of a set (variation)
    td_obj = tempfile.TemporaryDirectory()
    td = Path(td_obj.name)
    snd = td / "sound.m4a"
    for attempt in range(8):
        if auto:
            need = max_len - target  # music until the end of the video
            path, s0, info = sounds.pick(target, need, f"{job_path.stem}{attempt}", bad)
            job["sound"] = path
        try:
            sounds.speech_check(job["sound"], s0, max_len)  # never a voice under a viral video (Erik 2026-11-21)
        except SystemExit as e:
            if not auto:
                raise
            print("  verworfen (Sprache):", job["sound"])
            bad.add(job["sound"])
            continue
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(s0), "-i", str(_sounds.sound_path(job["sound"])), "-vn", "-t",
                        str(max_len), "-c:a", "aac", "-b:a", "192k", str(snd)], check=True)
        dur, onsets, beats = load_sound(snd, max_len)
        if auto and not [t for t, _ in onsets if 1.0 <= t <= 2.1] + [b for b in beats if 1.0 <= b <= 2.1]:
            print("  verworfen (kein Beat im Hook):", job["sound"])
            bad.add(job["sound"])
            continue
        if auto and len([b for b in beats if target < b < target + 6]) < 6:  # a drone is no beat: nothing to cut on
            print("  verworfen (kein Beat nach dem Drop):", job["sound"])
            bad.add(job["sound"])
            continue
        break
    if auto:
        print(f"  Sound: {info['name']} ({info['db']} dB Drop bei {info['drop']}s, {info['bpm']} BPM) ab {s0}s -> Drop bei {target:.1f}s")
    with td_obj:
        extra = {}
        if mode == "photo":
            end = snap(float(job.get("len", 8)))
            clips, cuts, wende_i = [{"file": job["photo"], "still": True}], [], None
        elif mode == "slideshow":  # 2-3 photos; the first switch (problem -> payoff) on the beat drop
            photos = job["photos"]
            drop, rise = find_drop(snd, *job.get("drop_window", (3.0, 9.0)))
            marks = [(t, st) for t, st in onsets] + [(b, 0.0) for b in beats]
            near = [m for m in marks if abs(m[0] - drop) <= 0.15]
            drop = max(near, key=lambda m: m[1])[0] if near else drop
            cuts = [drop] + greedy_cuts(drop, dur, marks, len(photos) - 1, 2.0, 4.0, 3.0)
            end = min(dur, cuts[-1] + float(job.get("last", 4.0)))
            cuts, end = [snap(c) for c in cuts], snap(end)
            clips = [{"file": ph["file"], "still": True} for ph in photos][:len(cuts) + 1]
            texts = [ph.get("text", "") for ph in photos]
            wende_i = None
            extra = {"drop": cuts[0], "drop_rise_db": round(rise, 1)}
        elif mode == "drop":
            clips, cuts, end, wende_i, rise = plan(mode, job, dur, onsets, beats, snd)
            extra = {"drop": cuts[wende_i - 1], "drop_rise_db": round(rise, 1)}
        else:
            clips, cuts, end, wende_i = plan(mode, job, dur, onsets, beats, snd)
        bounds = [0.0] + cuts + [end]
        n = len(bounds) - 1
        if wende_i is None and mode != "slideshow" and not isinstance(texts, dict) and len(texts) > 1:  # dialog: answer on the strongest cut in 30-60 %
            mid = [i for i in range(1, n) if 0.3 * end <= bounds[i] <= 0.6 * end] or [n // 2]
            wende_i = max(mid, key=lambda i: max([st for t, st in onsets if abs(t - bounds[i]) < 0.04] or [0.0]))
        shots, parts = [], []

        def make_shot(i):
            c = clips[i]
            src = Path(c["file"]).expanduser() if c.get("still") else clip_dir / c["file"]
            frames = round((bounds[i + 1] - bounds[i]) * FPS)
            t_in = 0.0
            if not c.get("still"):
                L = clip_len(src)
                if L < frames / FPS + 0.1:
                    raise SystemExit(f"{c['file']} ist {L:.1f}s, Shot braucht {frames / FPS:.1f}s: längeren Clip nehmen")
                t_in = min(c.get("in", (L - frames / FPS) / 2), L - frames / FPS - 0.1)
                if "in" not in c:  # some clips are already edited: keep the shot inside one take of the source
                    inner, _ = detect_cuts(src, 30.0)
                    edges = [0.0] + list(inner) + [L - 0.1]
                    takes = [(a + 0.05, b - 0.05) for a, b in zip(edges, edges[1:]) if b - a - 0.1 >= frames / FPS]
                    if not takes:
                        raise SystemExit(f"{c['file']}: kein Stück ohne Schnitt, das {frames / FPS:.1f}s lang ist")
                    a, b = max(takes, key=lambda ab: ab[1] - ab[0])
                    t_in = max(a, min(t_in, b - frames / FPS))
            out = td / f"s{i:02d}.mp4"
            render_shot(src, t_in, frames, out, still=c.get("still", False),
                        punch=mode == "drop" and i == wende_i and job.get("punch", False))  # no punch zoom: owner 2026-11-30, no effects
            return out, t_in

        # NLS speed-up (2026-11-28): the shots are independent (cut search in their clip, HDR tone map, encode), so
        # they run side by side, one per two cores of the worker's budget; same commands, same files, same order
        import os
        from concurrent.futures import ThreadPoolExecutor
        budget = int(os.environ.get("WORKER_CPUS") or 0) or os.cpu_count() or 2
        with ThreadPoolExecutor(max_workers=max(1, min(n, budget // 2))) as pool:
            made = list(pool.map(make_shot, range(n)))
        for i in range(n):
            c = clips[i]
            out, t_in = made[i]
            parts.append(out)
            if mode == "slideshow":
                text = texts[i]
            elif isinstance(texts, dict):  # drop: lines stack up one per old clip, then the "after" text from the drop on
                text = texts["after"] if i >= wende_i else "\n".join(texts["before"][:i + 1])
            else:
                text = texts[1] if len(texts) > 1 and wende_i is not None and i >= wende_i else texts[0]
            shots.append({"start": bounds[i], "end": bounds[i + 1], "clip": Path(c["file"]).name, "in": round(t_in, 2),
                          "text": text})
        K = len(parts)
        ins = [x for p in parts for x in ("-i", str(p))] + ["-i", str(snd)]
        chain = ["".join(f"[{i}:v]" for i in range(K)) + f"concat=n={K}:v=1:a=0,setpts=N/{FPS}/TB[cut]"]
        inputs, last = [], "cut"
        for k, t in enumerate([t for t in dict.fromkeys(s["text"] for s in shots) if t]):
            after = mode != "slideshow" and (isinstance(texts, dict) and t == texts["after"] or (
                not isinstance(texts, dict) and len(texts) > 1 and t == texts[1]))
            layer = text_layer(t, job.get("size", [TEXT_SIZE, TEXT_SIZE])[1 if after else 0], job.get("text_w", SAFE_W),
                               job.get("align", "center"), tuple(job.get("color", (255, 255, 255))))
            emo = job.get("emoji", ["", ""])[1 if after else 0]
            if emo:  # like the references: 🗣️ in front of a quote
                e = emoji_img(emo, round(job.get("size", [TEXT_SIZE, TEXT_SIZE])[1 if after else 0] * 0.95))
                comb = Image.new("RGBA", (e.width + 6 + layer.width, max(e.height, layer.height)), (0, 0, 0, 0))
                comb.alpha_composite(e, (0, min(14, comb.height - e.height)))
                comb.alpha_composite(layer, (e.width + 6, 0))
                layer = comb
            png = td / f"t{k}.png"
            layer.save(png)
            a = min(s["start"] for s in shots if s["text"] == t)
            b = max(s["end"] for s in shots if s["text"] == t)
            ys = job.get("y", [TEXT_Y, TEXT_Y])  # [before/first text, after/answer]
            y = int(H * ys[1 if after else 0] - (0 if isinstance(texts, dict) and not after else layer.height / 2))
            inputs += ["-loop", "1", "-framerate", str(FPS), "-i", str(png)]
            x = int(min(W * SAFE_X[1] - layer.width, max(W * SAFE_X[0], W * job.get("x", 0.46) - layer.width / 2)))
            y = int(min(H * SAFE_Y[1] - layer.height, max(H * SAFE_Y[0], y)))
            chain.append(f"[{last}][{K + 1 + k}:v]overlay=x={x}:y={y}:shortest=1:enable='gte(t,{a})*lt(t,{b})'[v{k}]")
            last = f"v{k}"
        out = Path(job["out"]) if job.get("out") else job_path.with_suffix(".mp4")
        subprocess.run(["ffmpeg", "-v", "error", "-y", *ins, *inputs, "-filter_complex", ";".join(chain),
                        "-map", f"[{last}]", "-map", f"{K}:a", "-r", str(FPS), "-t", f"{end:.3f}",
                        "-c:v", "libx264", "-crf", "17", "-preset", "medium", "-pix_fmt", "yuv420p",
                        "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv",
                        "-c:a", "aac", "-movflags", "+faststart", str(out)], check=True)
    p = {"job": job_path.name, "mode": mode, "sound": job["sound"], "duration": end, "cuts": cuts,
         "wende_cut": bounds[wende_i] if wende_i else (cuts[len(cuts) // 2] if cuts else 0.0),
         "onsets": [t for t, _ in onsets], "beats": sorted(list(beats) + grid_beats), "shots": shots, **extra}
    Path(str(out) + ".plan.json").write_text(json.dumps(p, ensure_ascii=False, indent=1))
    print(out.name, mode, f"{end:.1f}s", n, "Shots", "Schnitte", cuts, extra)


if __name__ == "__main__":
    for a in sys.argv[1:]:
        build(Path(a))
