"""Builds the sound catalogue for viral videos (run once per PC, again when the reference library grows).

    <erik-editor venv>/Scripts/python.exe worker/viral/prepare_sounds.py [--limit N]

Source: Erik's analysis of the reference accounts (docs/video-style/viral-2026-11: report.json, library/*/*/analysis.json,
photo-posts, ref-erik). For every music post with a measured beat drop it downloads ONLY the audio (yt-dlp, public
page, no login, no cookies) into worker/cache/viral-sounds/<id>.mp3, checks the whole sound for speech (faster-whisper;
a voice never goes under a viral video, Erik 2026-11-21) and writes the metadata to worker/data/viral-sounds.json.
The audio files are other people's uploads: local sync reference only, never committed (cache/ is ignored).
"""
import json
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
WORKER = HERE.parent
DOCS = WORKER.parent / "docs" / "video-style" / "viral-2026-11"
CACHE = WORKER / "cache" / "viral-sounds"
OUT = WORKER / "data" / "viral-sounds.json"
MUSIC_FORMATS = ("viral_edit", "viral_clip", "music_long")
MIN_DB = 10.0
# the hits the story bank takes its original sound from: always kept (Erik: "Sound nie tauschen"), whatever the drop
import re
REQUIRED = set(re.findall(r"sound: '(\d{15,})'", (WORKER / "lib" / "viral.mjs").read_text(encoding="utf-8")))

sys.path.insert(0, str(HERE))


def ytdlp_audio(account, pid, dest: Path):
    if dest.exists() and dest.stat().st_size > 10_000:
        return True
    url = f"https://www.tiktok.com/@{account}/video/{pid}"
    for _ in range(2):  # TikTok sometimes answers 403 the first time
        r = subprocess.run(["yt-dlp", "-q", "--no-warnings", "-x", "--audio-format", "mp3", "-o",
                            str(dest.with_suffix(".%(ext)s")), url], capture_output=True, text=True)
        if r.returncode == 0 and dest.exists():
            return True
    print(f"  nicht ladbar: {account}/{pid}: {(r.stderr or '').strip()[:120]}")
    return False


def speech(model, f: Path, dur: float):
    with tempfile.TemporaryDirectory() as td:
        wav = Path(td) / "a.wav"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(f), "-vn", "-ac", "1", "-ar", "16000", str(wav)], check=True)
        segs, info = model.transcribe(str(wav), vad_filter=True, beam_size=1)
        segs = [s for s in segs if s.no_speech_prob < 0.6]
    words = sum(len(s.text.split()) for s in segs)
    voiced = sum(s.end - s.start for s in segs)
    return {"lang": info.language, "words": words, "share": round(voiced / max(dur, 0.1), 2),
            "voice": (info.language == "de" and words >= 3) or voiced / max(dur, 0.1) >= 0.3 or words >= 12}


def candidates():
    """(account, id, name, artist, views, analysis or None) for every music post of the analysis."""
    rep = {r["id"]: r for r in json.loads((DOCS / "report.json").read_text(encoding="utf-8"))}
    out = {}
    for a_path in DOCS.glob("library/*/*/analysis.json"):
        r = rep.get(a_path.parent.name, {})
        if r.get("format") not in MUSIC_FORMATS and r.get("id") not in REQUIRED:
            continue
        a = json.loads(a_path.read_text(encoding="utf-8"))
        snd = a.get("sound") or {}
        if not snd or (snd.get("drop_rise_db", 0) < MIN_DB and r.get("id") not in REQUIRED):
            continue
        out[r["id"]] = {"account": r["account"], "id": r["id"], "name": r.get("sound"), "artist": r.get("artist"),
                        "views": r.get("views"), "drop": snd["drop"], "db": snd["drop_rise_db"], "bpm": snd["bpm"],
                        "dur": a["format"]["duration"]}
    # photo posts and Erik's references: the sound of the hit a format comes from (analysed after the download)
    for post in DOCS.glob("*/*/post.json"):
        if post.parent.parent.name not in ("photo-posts", "ref-erik"):
            continue
        p = json.loads(post.read_text(encoding="utf-8"))
        pid = str(p.get("id") or post.parent.name)
        if pid in out:
            continue
        m = p.get("music") or {}
        out[pid] = {"account": p.get("account"), "id": pid, "name": m.get("title"), "artist": m.get("authorName"),
                    "views": (p.get("stats") or {}).get("playCount"), "drop": None}
    return list(out.values())


def main():
    limit = int(sys.argv[sys.argv.index("--limit") + 1]) if "--limit" in sys.argv else None
    from faster_whisper import WhisperModel
    from measure import analyse_audio
    import librosa
    CACHE.mkdir(parents=True, exist_ok=True)
    old = {c["id"]: c for c in json.loads(OUT.read_text(encoding="utf-8"))} if OUT.exists() else {}
    model = WhisperModel("base", device="cpu", compute_type="int8")
    cands = [c for c in candidates() if c["account"]]
    if limit:
        cands = cands[:limit]
    result = []
    for i, c in enumerate(cands, 1):
        if c["id"] in old and (CACHE / old[c["id"]]["file"]).exists():
            result.append(old[c["id"]])
            continue
        f = CACHE / f"{c['id']}.mp3"
        print(f"[{i}/{len(cands)}] {c['account']}/{c['id']} {c.get('name') or ''}")
        if not ytdlp_audio(c["account"], c["id"], f):
            continue
        try:
            dur = round(librosa.get_duration(path=str(f)), 2)
            if c["drop"] is None:  # photo posts: measure drop and tempo on the downloaded sound
                a = analyse_audio(f) or {}
                if not a or (a.get("drop_rise_db", 0) < MIN_DB and c["id"] not in REQUIRED):
                    f.unlink(missing_ok=True)
                    continue
                c.update(drop=a["drop"], db=a["drop_rise_db"], bpm=a["bpm"])
            c["dur"] = dur
            sp = speech(model, f, dur)
        except Exception as e:  # noqa: BLE001
            print(f"  übersprungen: {str(e)[:100]}")
            continue
        result.append({**c, "file": f.name, "speech": sp["voice"], "speech_info": sp})
        OUT.write_text(json.dumps(result, ensure_ascii=False, indent=1), encoding="utf-8")
    OUT.write_text(json.dumps(result, ensure_ascii=False, indent=1), encoding="utf-8")
    music = [c for c in result if not c["speech"]]
    print(f"{len(result)} Sounds geladen, {len(music)} nur Musik mit Drop >= {MIN_DB} dB -> {OUT}")


if __name__ == "__main__":
    main()
