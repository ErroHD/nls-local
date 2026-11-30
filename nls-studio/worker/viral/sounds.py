"""Sound catalogue for viral videos: only MUSIC (no spoken audio), with a measured beat drop.

Erik 2026-11-21: "nur einen Sound nehmen, keine Audios" - a sound with a voice ("…5.000 €…") never goes under a viral video.
Source: the downloaded reference videos (library/<acc>/<id>/video.mp4) with analysis.json (drop, bpm) and speech.json
(faster-whisper). Local sync reference only - the real sound is picked in TikTok (SPEC).

    pick(target, need_after, seed, exclude) -> (path relative to this folder, sound_start, info)
places the strongest drop of a sound exactly at `target` seconds by starting the sound later (sound_start = drop - target).
speech_check(path, start, dur) re-checks the used segment with whisper and raises if someone talks.
"""
import json, random, subprocess, tempfile
from pathlib import Path

import os

HERE = Path(__file__).resolve().parent.parent  # nls-studio/worker
CATALOGUE = HERE / "data" / "viral-sounds.json"
SOUND_ROOT = Path(os.environ.get("NLS_VIRAL_SOUNDS") or (HERE / "cache" / "viral-sounds"))


def sound_path(p):
    """A job's sound: an absolute file, or a name inside the sound cache (prepare_sounds.py fills it)."""
    q = Path(p)
    return q if q.is_absolute() else SOUND_ROOT / q


def catalogue(min_db=10.0):
    """Music-only sounds with a measured drop (prepare_sounds.py), whose file is in the cache."""
    if not CATALOGUE.exists():
        return []
    out = []
    for c in json.loads(CATALOGUE.read_text(encoding="utf-8")):
        if c.get("speech") or c.get("db", 0) < min_db or not sound_path(c["file"]).exists():
            continue
        out.append({**c, "path": c["file"]})
    return out


def _key(c):  # the same sound appears under several posts (e.g. ref-erik + photo-posts)
    return (round(c["drop"], 1), round(c["db"]), round(c["dur"]))


def pick(target, need_after, seed, exclude=()):
    cat = catalogue()
    bad = {_key(c) for c in cat if c["path"] in exclude}
    cands = [c for c in cat if c["drop"] >= target and c["dur"] - c["drop"] >= need_after
             and c["path"] not in exclude and _key(c) not in bad]
    if not cands:
        raise SystemExit(f"kein Sound mit Drop >= {target:.1f}s und {need_after:.0f}s danach")
    cands.sort(key=lambda c: -c["db"])
    top = cands[:12]  # among the hardest drops pick by seed -> variation between videos
    c = random.Random(seed).choice(top)
    return c["path"], round(c["drop"] - target, 3), c


def speech_check(path, start, dur):
    from faster_whisper import WhisperModel
    m = WhisperModel("base", device="cpu", compute_type="int8")
    with tempfile.TemporaryDirectory() as td:
        wav = Path(td) / "a.wav"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(start), "-i", str(sound_path(path)), "-vn", "-ac", "1",
                        "-ar", "16000", "-t", str(dur), str(wav)], check=True)
        segs, info = m.transcribe(str(wav), vad_filter=True, beam_size=1)
        segs = [s for s in segs if s.no_speech_prob < 0.6]
    text = " ".join(s.text.strip() for s in segs)
    voiced = sum(s.end - s.start for s in segs)
    # owner 2026-11-30: the sound pot holds TikTok songs, and songs have vocals. Only German words clash with the German
    # text on screen; foreign vocals are fine
    if info.language == "de" and len(text.split()) >= 3:
        raise SystemExit(f"Sound {path} enthält Sprache ({info.language}): {text[:80]!r} - nur Musik verwenden")
    return text


if __name__ == "__main__":
    for c in sorted(catalogue(), key=lambda c: -c["db"])[:30]:
        print(f"{c['db']:5.1f} dB  drop {c['drop']:5.2f}s  {c['bpm']:5.1f} BPM  {c['dur']:4.1f}s  {c.get('name')}  {c['file']}")
    print(len(catalogue()), "Sounds ohne Sprache mit Drop >= 10 dB")
