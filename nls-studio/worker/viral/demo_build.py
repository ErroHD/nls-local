"""Phase 0 demo: build one viral "Kurz-Edit" (SPEC section 2) from the creator's Drive photos and a measured sound.

    <erik-editor venv>/bin/python tools/demo_build.py --pattern zitat|frueher|pov --sound <video/mp3> --out demos/x.mp4 [--seed 1]

Rules implemented (SPEC 2 + 4):
  - every cut sits exactly on a measured onset of the sound (snapped to the 30 fps frame grid), shots 0.45-1.6 s,
    first cut (end of the hook) between 1.0 and 2.1 s on the strongest onset there
  - the "Wende" (text change) is the cut with the strongest onset in 30-60 % of the length; text changes only on cuts
  - problem photos before the Wende, lifestyle after it, one proof photo (phone/laptop) right after, catchy first frame
  - one sentence of TikTok text (TikTok Sans 600, white, black outline), centred, ~1/3 height, moved off faces
  - NO call to action anywhere (Erik 2026-11-19, SPEC K9)
Writes <out>.plan.json with cuts, onsets, texts and photos (used by test_sync.py).
WARNING (SPEC K10): rendering photos as a "video" is only a local sync test and must never be delivered as a viral
video. Real, edited clips are required for that; this file keeps the measured cut planning for the real generator.
"""
import argparse, json, random, subprocess, tempfile
from pathlib import Path

import cv2
import librosa
import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[4]
PHOTOS = REPO / "slideshow-lab" / "drive-fotos"
FONT = HERE / "fonts" / "TikTokSans-600.ttf"
YUNET = REPO / "nls-studio" / "worker" / "tools" / "models" / "face_detection_yunet_2023mar.onnx"
W, H, FPS = 1080, 1920, 30

PROBLEM = {"everyday", "start", "alone", "calm", "young", "back"}
LIFESTYLE = {"dubai", "night", "car", "sea", "pool", "sunset", "hotel", "bro", "city", "travel", "golf", "lifestyle"}
PROOF = {"phone", "laptop", "call", "desk"}
CATCHY = {"dubai", "pool", "car", "sea", "sunset"}

# Texts after SPEC 3, rewritten for NLS: working people, "High-Ticket Sales", nothing scammy, no income promises.
PATTERNS = {
    "zitat": {
        "pre": ["„Ich schaff das nie neben dem Vollzeitjob“", "„Für sowas hab ich nach der Arbeit keine Zeit“",
                "„Ich bleib halt ewig im selben Job“"],
        "post": ["DOCH KANNST DU", "DOCH. KANNST DU.", "WARUM NICHT DU?"],
        "first": "catchy",  # customer rule beats the references: first frame always catchy
    },
    "frueher": {
        "pre_head": "Früher:",
        "pre": [["9 Stunden im Büro", "Montags schon müde", "Kein Plan, wie es weitergeht"],
                ["Schicht nach Schicht", "Immer auf Freitag gewartet", "Gedacht, das war's jetzt"]],
        "post_head": "Heute:",
        "post": [["High-Ticket Sales"], ["High-Ticket Sales neben dem Job"]],
        "first": "catchy",
    },
    "pov": {
        "all": ["POV: Du hast neben dem Job\nmit High-Ticket Sales angefangen.",
                "POV: Du hast aufgehört,\nnur davon zu träumen."],
        "first": "catchy",
    },
}


# ---------- sound ----------
def load_sound(src: Path, max_len: float):
    with tempfile.TemporaryDirectory() as td:
        wav = Path(td) / "a.wav"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(src), "-vn", "-ac", "1", "-ar", "22050",
                        "-t", str(max_len), str(wav)], check=True)
        y, sr = librosa.load(str(wav), sr=22050)
    env = librosa.onset.onset_strength(y=y, sr=sr)
    on_f = librosa.onset.onset_detect(onset_envelope=env, sr=sr, backtrack=False)
    times = librosa.frames_to_time(on_f, sr=sr)
    strength = env[on_f] / (env.max() + 1e-9)
    _, beats = librosa.beat.beat_track(y=y, sr=sr, units="time")
    return len(y) / sr, [(round(float(t), 3), float(s)) for t, s in zip(times, strength)], [float(b) for b in beats]


def snap(t):
    return round(round(t * FPS) / FPS, 4)


def plan_cuts(dur, onsets, rng, beats=()):
    cand = [(t, s) for t, s in onsets if 0.3 < t < dur - 0.4]
    if not cand:
        raise SystemExit("Sound hat keine verwertbaren Onsets")
    thr = np.percentile([s for _, s in cand], 35)
    strong = [(t, s) for t, s in cand if s >= thr]
    hook = [(t, s) for t, s in strong if 1.0 <= t <= 2.1] or [(t, s) for t, s in cand if 1.0 <= t <= 2.1]
    cuts = [max(hook, key=lambda x: x[1])] if hook else [min(cand, key=lambda x: abs(x[0] - 1.5))]
    while True:
        last = cuts[-1][0]
        win = [(t, s) for t, s in strong if last + 0.45 <= t <= last + 1.6]
        if not win:
            win = [(t, s) for t, s in cand if last + 0.45 <= t <= last + 1.6]
        if not win:  # quiet stretch: fall back to the measured beat grid (still a measured time, not a guess)
            win = [(round(b, 3), 0.0) for b in beats if last + 0.45 <= b <= last + 1.6 and b < dur - 0.4]
        if not win:
            win = [(t, s) for t, s in cand if last + 0.45 <= t <= last + 2.5]
        if not win:
            break
        # mostly the strongest onset in the window, sometimes the next strong one (variation in pace)
        win.sort(key=lambda x: -x[1])
        pick = win[0] if rng.random() < 0.7 or len(win) == 1 else win[1]
        cuts.append(pick)
    # the last shot keeps >= 0.8 s so the loop does not end on a flash
    while len(cuts) > 3 and dur - cuts[-1][0] < 0.8:
        cuts.pop()
    return cuts


# ---------- photos ----------
def load_photos():
    meta = json.load(open(PHOTOS / "photos.json"))
    out = []
    for p in meta:
        f = REPO / "slideshow-lab" / p["file"]
        if p.get("exclude") or not f.exists():
            continue
        small = cv2.imread(str(f), cv2.IMREAD_REDUCED_GRAYSCALE_8)
        p = dict(p, bright=float(small.mean()) if small is not None else 0.0)
        out.append(p)
    return out


def pick_photos(photos, n_pre, n_post, first, rng):
    def pool(tags, avoid=()):
        return [p for p in photos if set(p["tags"]) & tags and not set(p["tags"]) & set(avoid)]
    used, out = set(), []

    def take(cands, fallback):
        c = [p for p in cands if p["id"] not in used] or [p for p in fallback if p["id"] not in used]
        p = rng.choice(c)
        used.add(p["id"])
        return p
    def lit(ps, minb):  # dark photos read badly on a phone; the first one must be bright (SPEC: catchy, hell, scharf)
        return [p for p in ps if p["bright"] >= minb] or ps
    problem = lit(pool(PROBLEM, avoid=CATCHY), 55)
    life = lit(pool(LIFESTYLE), 70)
    proof = lit(pool(PROOF), 45)
    catchy = lit(pool(CATCHY), 110)
    for i in range(n_pre):
        out.append(take(catchy if (i == 0 and first == "catchy") else problem, photos))
    for i in range(n_post):
        out.append(take(proof if i == 1 else (catchy if i == 0 else life), life))
    return out


_det = None


def faces(img):
    global _det
    if not YUNET.exists():
        return []
    if _det is None:
        _det = cv2.FaceDetectorYN.create(str(YUNET), "", (320, 320), 0.7)
    h, w = img.shape[:2]
    s = 640 / max(w, h)
    small = cv2.resize(img, (int(w * s), int(h * s)))
    _det.setInputSize((small.shape[1], small.shape[0]))
    _, f = _det.detect(small)
    return [(x / s, y / s, fw / s, fh / s) for x, y, fw, fh in ((float(v) for v in r[:4]) for r in (f if f is not None else []))]


def cover(img):
    h, w = img.shape[:2]
    s = max(W / w, H / h)
    img = cv2.resize(img, (int(w * s + 0.5), int(h * s + 0.5)), interpolation=cv2.INTER_AREA)
    y0, x0 = (img.shape[0] - H) // 2, (img.shape[1] - W) // 2
    return img[y0:y0 + H, x0:x0 + W]


# ---------- text ----------
def text_layer(text, size=58):
    font = ImageFont.truetype(str(FONT), size)
    stroke = max(2, round(size * 0.075))
    maxw = int(W * 0.86)
    lines = []
    for para in text.split("\n"):  # wrap like TikTok: by words, balanced, never wider than 86 % of the frame
        words, cur = para.split(" "), ""
        for wd in words:
            t = (cur + " " + wd).strip()
            if cur and font.getlength(t) + 2 * stroke > maxw:
                lines.append(cur)
                cur = wd
            else:
                cur = t
        lines.append(cur)
    pad = stroke + 6
    boxes = [font.getbbox(l, stroke_width=stroke) for l in lines]
    lh = round(size * 1.27)
    tw = max(b[2] - b[0] for b in boxes) + 2 * pad
    th = lh * len(lines) + 2 * pad
    im = Image.new("RGBA", (tw, th), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    for i, (l, b) in enumerate(zip(lines, boxes)):
        x = (tw - (b[2] - b[0])) // 2 - b[0]
        d.text((x, pad + i * lh), l, font=font, fill=(255, 255, 255, 255), stroke_width=stroke, stroke_fill=(0, 0, 0, 255))
    return np.array(im)


def place(layer, face_boxes):
    lh, lw = layer.shape[:2]
    for yc in (0.33, 0.24, 0.62, 0.45):
        y = int(H * yc - lh / 2)
        x = (W - lw) // 2
        hit = any(not (x + lw < fx or fx + fw < x or y + lh < fy or fy + fh < y) for fx, fy, fw, fh in face_boxes)
        if not hit:
            return x, y
    return (W - lw) // 2, int(H * 0.24 - lh / 2)


def blend(frame, layer, x, y):
    lh, lw = layer.shape[:2]
    a = layer[:, :, 3:4].astype(np.float32) / 255.0
    rgb = layer[:, :, [2, 1, 0]].astype(np.float32)
    roi = frame[y:y + lh, x:x + lw].astype(np.float32)
    frame[y:y + lh, x:x + lw] = (rgb * a + roi * (1 - a)).astype(np.uint8)


# ---------- main ----------
def build(pattern, sound, out, seed, max_len):
    rng = random.Random(seed)
    P = PATTERNS[pattern]
    dur, onsets, beats = load_sound(sound, max_len)
    cuts = plan_cuts(dur, onsets, rng, beats)
    cut_t = [snap(t) for t, _ in cuts]
    # Wende = strongest onset among cuts in 30-60 % of the length (not the first cut, not the last)
    mid = [(i, s) for i, (t, s) in enumerate(cuts) if 0.3 * dur <= t <= 0.6 * dur and 0 < i < len(cuts) - 1]
    wende = max(mid, key=lambda x: x[1])[0] if mid else len(cuts) // 2
    bounds = [0.0] + cut_t + [snap(dur)]
    n = len(bounds) - 1
    n_pre = wende + 1
    photos = pick_photos(load_photos(), n_pre, n - n_pre, P["first"], rng)

    # texts per shot
    texts = []
    if pattern == "zitat":
        pre, post = rng.choice(P["pre"]), rng.choice(P["post"])
        texts = [pre] * n_pre + [post] * (n - n_pre)
    elif pattern == "frueher":
        k = rng.randrange(len(P["pre"]))
        lines = P["pre"][k]
        per = max(1, n_pre // len(lines))
        texts = [f'{P["pre_head"]}\n{lines[min(i // per, len(lines) - 1)]}' for i in range(n_pre)]
        texts += [f'{P["post_head"]}\n{P["post"][k][0]}'] * (n - n_pre)
    else:
        t = rng.choice(P["all"])
        texts = [t] * n

    tmpv = Path(out).with_suffix(".video.mp4")
    ff = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}",
                           "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "medium", "-crf", "18",
                           "-pix_fmt", "yuv420p", str(tmpv)], stdin=subprocess.PIPE)
    # text stays still while it is the same text (like the references): one position per run of equal texts,
    # chosen so it is off the faces of every shot in that run
    bases = [cover(cv2.imread(str(REPO / "slideshow-lab" / p["file"]))) for p in photos]
    face_list = [faces(bb) for bb in bases]
    layers = {t: text_layer(t) for t in set(texts)}
    pos = [None] * n
    i = 0
    while i < n:
        j = i
        while j + 1 < n and texts[j + 1] == texts[i]:
            j += 1
        if pattern == "frueher":  # the header line must not jump between Früher lines: whole Früher part is one run
            while j + 1 < n and texts[j + 1].split("\n")[0] == texts[i].split("\n")[0] and True:
                j += 1
        run_faces = [f for k in range(i, j + 1) for f in face_list[k]]
        lay = max((layers[texts[k]] for k in range(i, j + 1)), key=lambda l: l.shape[0] * l.shape[1])
        p = place(lay, run_faces)
        for k in range(i, j + 1):
            lk = layers[texts[k]]
            pos[k] = ((W - lk.shape[1]) // 2, p[1])
        i = j + 1

    shots = []
    for i in range(n):
        a, b = bounds[i], bounds[i + 1]
        nf = round(b * FPS) - round(a * FPS)
        base = bases[i]
        layer = layers[texts[i]]
        tx, ty = pos[i]
        z1 = 1.0 + rng.uniform(0.04, 0.08)
        dx, dy = rng.uniform(-18, 18), rng.uniform(-24, 24)
        for f in range(nf):
            p = f / max(1, nf - 1)
            e = 1 - (1 - p) ** 2  # ease-out push-in
            z = 1 + (z1 - 1) * e
            M = cv2.getRotationMatrix2D((W / 2, H / 2), 0, z)
            M[0, 2] += dx * e
            M[1, 2] += dy * e
            fr = cv2.warpAffine(base, M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
            blend(fr, layer, tx, ty)
            ff.stdin.write(fr.tobytes())
        shots.append({"start": a, "end": b, "photo": photos[i]["id"], "tags": photos[i]["tags"], "text": texts[i]})
    ff.stdin.close()
    ff.wait()
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(tmpv), "-i", str(sound), "-map", "0:v", "-map", "1:a",
                    "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-t", str(bounds[-1]), str(out)], check=True)
    tmpv.unlink()
    plan = {"pattern": pattern, "seed": seed, "sound": str(Path(sound).relative_to(REPO)), "duration": bounds[-1],
            "cuts": cut_t, "wende_cut": cut_t[wende], "onsets": [t for t, _ in onsets], "beats": beats,
            "shots": shots}
    Path(str(out) + ".plan.json").write_text(json.dumps(plan, ensure_ascii=False, indent=1))
    print(out, f"{bounds[-1]:.2f}s", n, "Shots, Wende bei", cut_t[wende])


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--pattern", choices=list(PATTERNS), required=True)
    ap.add_argument("--sound", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--seed", type=int, default=1)
    ap.add_argument("--max-len", type=float, default=14.0)
    a = ap.parse_args()
    Path(a.out).parent.mkdir(parents=True, exist_ok=True)
    build(a.pattern, Path(a.sound).resolve(), a.out, a.seed, a.max_len)
