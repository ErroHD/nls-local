"""Pexels video search + download (only allowed stock source, MASTERPROMPT §3).

    python -I tools/pexels.py search work/v01/pexels_queries.json work/v01/pexels   # results + preview sheet
    python -I tools/pexels.py get <video_id> stock/<name>.mp4                        # best file <= 2160 px

Key from video/.env (PEXELS_API_KEY). Every download is appended to stock/pexels_log.json
(id, url, photographer) for docs/<video>/assets.md.
"""
import json
import sys
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.stdout.reconfigure(encoding="utf-8")


def key():
    for line in (ROOT / ".env").read_text(encoding="utf-8").splitlines():
        if line.startswith("PEXELS_API_KEY="):
            return line.split("=", 1)[1].strip().strip('"')
    sys.exit("PEXELS_API_KEY fehlt in .env")


def api(path, **q):
    url = f"https://api.pexels.com/{path}?{urllib.parse.urlencode(q)}"
    req = urllib.request.Request(url, headers={"Authorization": key(), "User-Agent": "nls-video-pipeline"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read())


def dl(url, path):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (nls-video-pipeline)"})
    with urllib.request.urlopen(req, timeout=120) as r, open(path, "wb") as f:
        while chunk := r.read(1 << 20):
            f.write(chunk)


def search(spec_path, out_dir):
    from PIL import Image, ImageDraw, ImageFont
    spec = json.loads(Path(spec_path).read_text(encoding="utf-8"))
    out = Path(out_dir); out.mkdir(parents=True, exist_ok=True)
    F = ImageFont.truetype(r"C:\Windows\Fonts\arialbd.ttf", 14)
    results, rows = {}, []
    for item in spec:
        d = api("videos/search", query=item["query"], per_page=item.get("n", 4), orientation=item.get("orientation", "portrait"))
        vids = [dict(id=v["id"], w=v["width"], h=v["height"], dur=v["duration"], url=v["url"],
                     user=v["user"]["name"], image=v["image"]) for v in d.get("videos", [])]
        results[item["slot"]] = dict(query=item["query"], videos=vids)
        thumbs = []
        for v in vids:
            p = out / f"{item['slot']}_{v['id']}.jpg"
            if not p.exists():
                dl(v["image"], p)
            thumbs.append((v, p))
        rows.append((item, thumbs))
    (out / "results.json").write_text(json.dumps(results, ensure_ascii=False, indent=1), encoding="utf-8")
    tw, th, lab = 150, 266, 34
    cols = max(len(t) for _, t in rows) + 1
    S = Image.new("RGB", (cols * tw, len(rows) * (th + lab)), (20, 20, 20))
    d = ImageDraw.Draw(S)
    for r, (item, thumbs) in enumerate(rows):
        y = r * (th + lab)
        d.text((4, y + 4), item["slot"], font=F, fill=(255, 230, 0))
        d.text((4, y + 22), item["query"][:22], font=F, fill=(220, 220, 220))
        for c, (v, p) in enumerate(thumbs, start=1):
            im = Image.open(p).convert("RGB"); im.thumbnail((tw, th))
            S.paste(im, (c * tw, y + lab))
            d.text((c * tw + 3, y + 2), f"{v['id']} {v['dur']}s", font=F, fill=(200, 200, 200))
    S.save(out / "sheet.jpg", quality=85)
    print(f"{len(rows)} Suchen -> {out / 'sheet.jpg'}")


def get(vid, dst):
    v = api(f"videos/videos/{vid}")
    files = [f for f in v["video_files"] if f.get("width") and f["file_type"] == "video/mp4"]
    files.sort(key=lambda f: (min(f["width"], f["height"]) <= 2160, f["width"] * f["height"]), reverse=True)
    f = files[0]
    dst = ROOT / dst; dst.parent.mkdir(parents=True, exist_ok=True)
    dl(f["link"], dst)
    log = ROOT / "stock/pexels_log.json"
    data = json.loads(log.read_text(encoding="utf-8")) if log.exists() else []
    data.append(dict(id=vid, file=str(dst.relative_to(ROOT)), url=v["url"], user=v["user"]["name"], w=f["width"], h=f["height"]))
    log.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{vid} -> {dst} ({f['width']}x{f['height']})")


if __name__ == "__main__":
    if sys.argv[1] == "search":
        search(sys.argv[2], sys.argv[3])
    elif sys.argv[1] == "get":
        get(int(sys.argv[2]), sys.argv[3])
