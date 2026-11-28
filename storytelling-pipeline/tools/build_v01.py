"""Build the HyperFrames project for video 01 from work/v01/edl.json.

    .venv-rembg/Scripts/python.exe -I tools/build_v01.py --fmt a   # 1080x1920
    .venv-rembg/Scripts/python.exe -I tools/build_v01.py --fmt c   # 1920x1080

Writes projects/v01-<fmt>/ (index.html + assets). Text appears on word start + 1 frame
(Whisper starts ~1 frame early, style_guide §15a). Sizes per style_guide §4.2.
"""
import argparse
import html
import json
import re
import shutil
import subprocess
from pathlib import Path

from fontTools.ttLib import TTFont

_ap = argparse.ArgumentParser()
_ap.add_argument("--fmt", choices=["a", "c"], default="a")
FMT = _ap.parse_args().fmt

ROOT = Path(__file__).resolve().parent.parent
PROJ = ROOT / "projects" / f"v01-{FMT}"
EDL = json.loads((ROOT / "work/v01/edl.json").read_text(encoding="utf-8"))
FRAME = 1 / 30
SYNC = FRAME  # pop one frame after Whisper start
if FMT == "a":
    W, H = 1080, 1920
    TEXT_W = 860          # usable width inside 54..950 minus margin
    FILLER = 58           # filler font size (3 % of 1920)
    PUNCH = 1.33          # jump-cut punch-in scale (A-roll has 1.33x headroom); v2: strong enough to read as a cut
    GRP = "left:96px; top:1000px;"
    SAFE = "left:54px; right:130px; top:154px; bottom:384px;"
    BLAYER_TOP = 1180
    BWIN = "left:54px; width:972px; top:520px; height:538px;"
else:
    W, H = 1920, 1080
    TEXT_W = 700          # v3: text box beside the head (Nathan: text in the free space next to the speaker)
    FILLER = 54
    PUNCH = 1.10          # A-roll C has 1.125x headroom
    GRP = "left:96px; top:300px;"     # v3: overridden per phrase by .side-left / .side-right
    SAFE = "left:96px; right:96px; top:54px; bottom:54px;"
    BLAYER_TOP = 700
    BWIN = "left:357px; width:1206px; top:90px; height:668px;"

# ---------------------------------------------------------------- word lookup
WORDS = [dict(w, seg=s["i"]) for s in EDL["segments"] for w in s["words"]]
SEGS = EDL["segments"]
TOTAL = EDL["total"]


def norm(t):
    return re.sub(r"[^\wäöüß0-9]", "", t.lower())


_cursor = [0]  # index of the next word that may be matched


def at(word):
    """Output time of the next spoken `word` from the cursor on (each word is used once, in order)."""
    for i in range(_cursor[0], len(WORDS)):
        w = WORDS[i]
        if norm(w["word"]) == norm(word):
            _cursor[0] = i + 1
            seg_in = SEGS[w["seg"]]["out_in"]
            return round(max(w["start"], seg_in) + SYNC, 3)
    raise KeyError(f"word {word!r} not found after word #{_cursor[0]}")


def seg_end(i):
    return SEGS[i]["out_out"]


# ---------------------------------------------------------------- font metrics
FONTS = {
    "key": (TTFont(ROOT / "assets/fonts/InterDisplay-Bold.woff2"), -0.03),
    "filler": (TTFont(ROOT / "assets/fonts/Inter-SemiBold.woff2"), -0.01),
    "punch": (TTFont(ROOT / "assets/fonts/Archivo-ExtraCondensed-ExtraBold.woff2"), -0.02),
}


def width(text, role, size):
    font, track = FONTS[role]
    cmap, hmtx, upm = font.getBestCmap(), font["hmtx"], font["head"].unitsPerEm
    adv = sum(hmtx[cmap.get(ord(c), cmap[ord("?")])][0] for c in text)
    return adv / upm * size + track * size * (len(text) - 1)


def fit(text, role, size, maxw=TEXT_W):
    while size > 40 and width(text, role, size) > maxw:
        size -= 2
    return size


# ---------------------------------------------------------------- scene model
phrases, cards, brolls, sfx, specials = [], [], [], [], []
_pid = [0]


def phrase(layer, key=None, before=None, after=None, end=None, exit="cut", enter="pop",
           size=None, role="key", cls="", pos=None):
    """before/key/after: (text, anchor_word) or (text, time). end: time the phrase leaves."""
    _pid[0] += 1
    p = dict(id=f"p{_pid[0]}", layer=layer, exit=exit, enter=enter, role=role, cls=cls, pos=pos, parts=[])
    for slot, item in (("before", before), ("key", key), ("after", after)):
        if item is None:
            continue
        text, anchor = item
        t = anchor if isinstance(anchor, (int, float)) else at(anchor)
        fs = None
        if slot != "key":  # v2: filler lines are fitted to the text width too (no run-off at the right edge)
            fs = FILLER  # never smaller than 3 % of the frame; long lines wrap instead (CSS below)
        p["parts"].append(dict(slot=slot, text=text, t=t, fs=fs))
    p["start"] = min(x["t"] for x in p["parts"])
    p["end"] = end
    if key:
        r = "punch" if role == "punch" else ("key" if role in ("key", "number") else role)
        base = size or (180 if role == "number" else (300 if role == "punch" else 140))
        if FMT == "c" and r != "punch" and layer not in ("cgrq", "cmm", "c50", "c450", "cfk", "ck1", "ck2", "ck3"):
            # v3: beside the head the box is narrow, so long keys wrap onto two lines; only the longest
            # single word has to fit (keeps keys big like Nathan's one-word keys)
            p["size"] = fit(max(key[0].split(), key=lambda w: width(w, r, base)), r, base)
        else:
            p["size"] = fit(key[0], r, base)
    phrases.append(p)
    return p


def card(cid, kind, start, end):
    cards.append(dict(id=cid, kind=kind, start=round(start, 3), end=None if end is None else round(end, 3)))


# ================================================================ BEATS
# 1 – Hook: "Ich bin gerade mal 18"
p1 = phrase("a", before=("ich bin gerade mal", "Ich"), key=("18", "18"), role="number", end=seg_end(0))
sfx.append(("beat", 0.0, 1.5, 0.55))

# 2 – Dashboard screen, then blue card "50.000 €"
t_ueber = at("über")
card("c50", "blue", t_ueber, seg_end(1))
p50 = phrase("c50", before=("letzte 30 Tage", t_ueber), key=("50.000 €", "50"), role="number", end=seg_end(1))
sfx.append(("cash", p50["parts"][-1]["t"], 1.4, 0.8))
sfx.append(("whoosh", t_ueber - 0.12, 0.6, 0.6))

# 3
phrase("a", before=("ich werde jetzt genau erklären,", "Ich"), key=("was ich mache.", "was"), end=seg_end(2))

# 4 – Kartenblock "ohne …"
phrase("a", before=("ja, wie ich", "Ja"), end=None)
t_o1 = at("ohne")
t_o2 = at("ohne")
t_o3 = at("ohne")
card("ck1", "blue", t_o1, t_o2)
card("ck2", "light", t_o2, t_o3)
card("ck3", "blue", t_o3, seg_end(3))
phrase("ck1", key=("ohne Produkt,", t_o1), end=t_o2, exit="whip")
phrase("ck2", key=("ohne Startkapital,", t_o2), end=t_o3, exit="whip", enter="whip")
phrase("ck3", before=("ohne dass ich dir", t_o3), key=("irgendwas verkaufe", "irgendwas"),
       after=("oder vorlabere,", "oder"), end=seg_end(3), enter="whip")
sfx.append(("whoosh", t_o1 - 0.12, 0.6, 0.6))
phrases[-4]["end"] = t_o1  # "ja, wie ich" leaves when the cards start

# 5
phrase("a", before=("wie mein Business", "wie"), key=("funktioniert.", "funktioniert"), end=seg_end(4))

# 6
phrase("a", before=("von mir aus", "von"), key=("scroll ruhig", "scroll"), after=("weiter.", "weiter"), exit="block")
phrase("a", before=("ich glaube schon, dass du", "Ich"), key=("eine Minute", "eine"), after=("hast.", "hast"),
       end=seg_end(5), enter="rise")

# 7–8 – "kein Get Rich Quick" with strike
phrase("a", key=("Okay,", "Okay"), end=seg_end(6))
phrase("a", before=("zuallererst musst du", "zuallererst"), key=("verstehen,", "verstehen"), after=("was ich mache,", "was"))
t_kein = at("kein")
t_get = at("Get")
t_scene = at("Scene")
t_oder = at("oder")
card("cgrq", "light", t_kein, None)
p_grq = phrase("cgrq", before=("kein", t_kein), key=("GET RICH QUICK", t_get), role="punch", size=210,
               after=("oder irgendwie,", t_oder))
specials.append(dict(kind="strike", phrase=p_grq["id"], t=t_scene - 0.05))
t_von = at("von")
p_grq["end"] = t_von
cards[-1]["end"] = t_von
card("cmm", "blue", t_von, seg_end(7))  # v2: own card, so the 4 s block becomes two shots
phrase("cmm", before=("dass du von heute auf morgen", t_von), key=("Multimillionär", "Multimillionär"),
       after=("wirst.", "wirst"), end=seg_end(7))
sfx.append(("whoosh", t_kein - 0.12, 0.6, 0.6))
phrases[-3]["end"] = t_kein

# 9 – first two weeks (12 s segment, change every ≤3 s)
phrase("a", before=("bei mir war es so,", "Bei"), key=("angefangen,", "angefangen"), after=("die ersten", "die"))
phrase("a", key=("2 Wochen", "zwei"), after=("Videos gepostet,", "Videos"), role="number", size=170)
t_vers = at("versucht")
brolls.append(dict(id="bscreen", src="broll_screen.mp4", start=t_vers, end=None, kind="window"))
phrase("bscreen", before=("versucht", t_vers), key=("Kunden generieren,", "Kunden"))
t_den = at("den")
brolls[-1]["end"] = t_den
phrases[-2]["end"] = t_vers
phrases[-1]["end"] = t_den
phrase("a", before=("den Kunden", t_den), key=("mein Produkt", "mein"), after=("zu verkaufen", "zu"), exit="block")
phrase("a", before=("und es hat", "und"), key=("nicht funktioniert.", "nicht"), enter="rise")
phrase("a", before=("ich habe Videos gepostet,", "Ich"), key=("nicht viral,", "nicht"), exit="block")
phrase("a", before=("Gespräche gemacht,", "Gespräche"), key=("nicht geklappt.", "nicht"), end=seg_end(8), enter="rise")

# 11 – turning point
phrase("a", before=("zwei Wochen lang, bis ich", "Zwei"), key=("erstes Gespräch", "erstes"), exit="block")
phrase("a", before=("wo es einen", "wo"), key=("KLICK", "Klick"), after=("gemacht hat,", "gemacht"), end=seg_end(9),
       enter="rise")
sfx.append(("click", phrases[-1]["parts"][1]["t"], 0.4, 0.8))

# 12 – 450 € chrome card, then 20 Minuten
t_450 = at("450")
t_wo2 = SEGS[10]["out_in"]
card("c450", "blue", t_450 - 0.25, None)
p450 = phrase("c450", key=("450 €", t_450), role="number", size=260,
              cls="chrome", enter="giant", after=("circa verdient habe,", "verdient"))
sfx.append(("cash", t_450, 1.4, 0.8))
t_mit = at("mit")
cards[-1]["end"] = t_mit
p450["end"] = t_mit
phrase("a", before=("wo ich meine ersten", t_wo2), end=t_450 - 0.25)
phrase("a", before=("mit einem Gespräch, was circa", t_mit), key=("20 Minuten", "20"), after=("ging.", "ging"),
       role="number", size=170, end=seg_end(10))

# 13 – punch card FUNKTIONIERT.
phrase("a", before=("da habe ich auch gecheckt,", "Da"), key=("das Ganze", "das"))
t_fk = at("funktioniert")
card("cfk", "blue", t_fk, seg_end(11))
phrase("cfk", key=("FUNKTIONIERT.", t_fk), role="punch", size=260, enter="giant", end=seg_end(11))
phrases[-2]["end"] = t_fk
sfx.append(("boom", t_fk, 2.2, 0.9))

# 14–16 – no dead business model, 5 → 6-stellig over money B-roll
phrase("a", before=("so, und das ist jetzt kein", "So"), key=("totes Businessmodell", "totes"), exit="block")
phrase("a", before=("wie diese ganzen", "wie"), key=("anderen", "anderen"), after=("Businessmodelle,", "Businessmodelle"))
phrase("a", before=("sondern ich mache es seit 4 Jahren", "sondern"), key=("konstant.", "konstant"))
t_ja = at("Ja")
brolls.append(dict(id="bmoney", src="broll_money.mp4", start=t_ja, end=seg_end(12), kind="full"))
phrases[-1]["end"] = t_ja
t_5 = at("5")
t_jetzt = at("Jetzt")
t_6 = at("6")
phrase("bmoney", before=("ich bin seit Monaten konstant", t_ja), key=("5-stellig", t_5), role="number", size=180,
       cls="roll", after=("jetzt bald auch", t_jetzt))
t_gott = at("Gott")
phrases[-1]["end"] = t_gott
brolls[-1]["end"] = t_jetzt  # v2: second money angle from "jetzt bald auch", new picture at "Gott sei Dank"
specials.append(dict(kind="roll", phrase=phrases[-1]["id"], t=t_6))
sfx.append(("cash", t_6, 1.4, 0.6))
phrase("a", before=("Gott sei Dank,", t_gott), key=("wenn es so weitergeht.", "wenn"), size=110, end=seg_end(12))

# 17–19 – CTA
phrase("a", before=("ich habe eine komplett", "Ich"), key=("kostenlose Anleitung", "kostenlose"),
       after=("aufgenommen.", "aufgenommen"), exit="block")
phrase("a", key=("Warum?", "Warum"), enter="rise")
phrase("a", before=("weil ich mit ein paar Leuten von euch", "Weil"), key=("zusammenarbeite.", "zusammenarbeite"))
phrase("a", before=("folgt einfach kurz", "Folgt"), key=("diesem Account,", "diesem"), exit="block")
phrase("a", before=("kommentiert das Wort", "kommentiert"), key=("„SKILL“", "skill"), size=200, enter="rise")
sfx.append(("click", phrases[-1]["parts"][1]["t"], 0.4, 0.8))
phrase("a", before=("ich schicke direkt", "ich"), key=("meine Anleitung.", "meine"), end=seg_end(13))

# ---------------------------------------------------------------- v2: one picture per phrase
def ph(text):
    """phrase whose key (or only part) text starts with `text`"""
    for p in phrases:
        for part in p["parts"]:
            if part["text"].startswith(text):
                return p
    raise KeyError(text)


def part_t(text):
    for p in phrases:
        for part in p["parts"]:
            if part["text"].startswith(text):
                return part["t"]
    raise KeyError(text)


COVERS = [  # (clip name in work/v01/cov_<fmt>/, start, end) — under the text layer
    ("night_laptop_a", ph("was ich mache.")["start"], part_t("was ich mache.")),  # v2: speaker on the keyword
    ("dubai_pan", ph("funktioniert.")["start"], seg_end(4)),
    ("scroll", ph("scroll ruhig")["start"], ph("eine Minute")["start"]),
    ("uhr_a", part_t("eine Minute"), seg_end(5)),
    ("kalender", part_t("die ersten"), part_t("Videos gepostet")),
    ("stativ", part_t("Videos gepostet"), ph("Kunden generieren,")["start"]),
    ("telefon", ph("mein Produkt")["start"], part_t("zu verkaufen")),
    ("handy", ph("nicht viral,")["start"], ph("nicht geklappt.")["start"]),
    ("allein", ph("nicht geklappt.")["start"], seg_end(8)),
    ("night_phone", ph("erstes Gespräch")["start"], part_t("erstes Gespräch")),  # then speaker on the keyword
    ("birne", ph("KLICK")["start"], seg_end(9)),
    ("uhr_b", part_t("20 Minuten"), seg_end(10)),
    ("gang", part_t("totes Businessmodell"), ph("anderen")["start"]),
    ("menge", ph("anderen")["start"], part_t("Businessmodelle,")),
    ("stand_b", ph("konstant.")["start"], part_t("konstant.")),
    ("money_b", t_jetzt, t_gott),
    ("dubai_view", t_gott, seg_end(12)),
    ("dubai_stand", ph("zusammenarbeite.")["start"], part_t("zusammenarbeite.")),
]
COVERS = [(c[0], round(c[1], 3), round(c[2], 3)) + tuple(c[3:]) for c in COVERS]
if FMT == "c":  # v3: which side of each landscape B-roll is empty (text goes there)
    _SIDE = {"night_laptop_a": "right", "dubai_pan": "left", "scroll": "left", "uhr_a": "left", "kalender": "right",
             "stativ": "right", "telefon": "left", "handy": "right", "allein": "right", "night_phone": "right",
             "birne": "right", "uhr_b": "left", "gang": "right", "menge": "left", "stand_b": "right",
             "money_b": "left", "dubai_view": "left", "dubai_stand": "right"}
    COVERS = [(n, a, b, _SIDE.get(n, "left")) for n, a, b in COVERS]

# ---------------------------------------------------------------- v3: Nathan special moments
T18 = part_t("18")
FREEZE = (T18, round(seg_end(0), 3))            # framed freeze photo + shutter on "18" (Nathan 7703 @2.5 s)
sfx.append(("shutter", T18, 0.6, 0.8))
P_SONDERN = ph("konstant.")                      # giant gradient word behind (Nathan "BUT" @8 s)

# ---------------------------------------------------------------- end times
for i, p in enumerate(phrases):
    if p["end"] is None:
        nxt = next((q for q in phrases[i + 1:] if q["layer"] == p["layer"]), None)
        p["end"] = nxt["start"] if nxt else TOTAL
    p["end"] = round(p["end"], 3)
for b in brolls:
    b["end"] = round(b["end"], 3)
for c in cards:
    c["end"] = round(c["end"], 3)

# ---------------------------------------------------------------- assets
assets = PROJ / "assets"
if PROJ.exists():
    shutil.rmtree(PROJ / "assets" / "media", ignore_errors=True)
shutil.copytree(ROOT / "template", PROJ, dirs_exist_ok=True, ignore=shutil.ignore_patterns("compositions", "renders", ".hyperframes"))
for f in (PROJ / "compositions").glob("*.html") if (PROJ / "compositions").exists() else []:
    f.unlink()
media = assets / "media"
media.mkdir(parents=True, exist_ok=True)
subprocess.run(["node", str(ROOT / "tools/sync-nls.mjs"), str(PROJ)], check=True)
shutil.copy(ROOT / f"work/v01/aroll_{FMT}.mp4", media / f"aroll_{FMT}.mp4")
for n, *_ in COVERS:
    shutil.copy(ROOT / f"work/v01/cov_{FMT}/{n}.mp4", media / f"cov_{n}.mp4")


def ff(*a):
    subprocess.run(["ffmpeg", "-v", "error", "-y", *a], check=True)


if not (media / "broll_screen.mp4").exists():
    ff("-ss", "10", "-t", "6", "-i", str(ROOT / "material/NLS Edit vorlagen/ScreenRecording_10-19-2026 12-15-35_1.mp4"),
       "-an", "-vf", "fps=30,scale=1206:-2,format=yuv420p", "-c:v", "libx264", "-crf", "16", str(media / "broll_screen.mp4"))
if not (media / "broll_money.mp4").exists():
    geo_m = "crop=ih*9/16:ih,scale=1440:2560" if FMT == "a" else "scale=2160:1216"
    ff("-i", str(ROOT / "material/NLS Edit vorlagen/IMG_4276.MOV"), "-an",
       "-vf", f"{geo_m},fps=30,eq=saturation=0.45:contrast=1.12:brightness=-0.05,format=yuv420p",
       "-c:v", "libx264", "-crf", "16", str(media / "broll_money.mp4"))
SFX_SRC = {"beat": "01 Beating.wav", "cash": "cash ting.mp3", "whoosh": "clean-fast-swooshaiff-14784.mp3",
           "click": "Mouse Click.mp3", "boom": "01 Boom.wav", "shutter": "camera-shutter-sound-effect.wav"}
for k, name in SFX_SRC.items():
    dst = media / f"sfx_{k}.wav"
    if not dst.exists():
        dur = {"beat": 1.6, "boom": 2.4}.get(k, 2.0)
        ff("-i", str(ROOT / "sfx" / name), "-t", str(dur), "-af", "loudnorm=I=-27:TP=-6:LRA=7,aresample=48000",
           "-ac", "2", str(dst))

SFX_LEN = {}
for k in SFX_SRC:
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0",
                          str(media / f"sfx_{k}.wav")], capture_output=True, text=True).stdout.strip()
    SFX_LEN[k] = round(float(out) - 0.01, 2)

# ---------------------------------------------------------------- HTML
E = html.escape
font_face = (ROOT / "docs/fonts.css").read_text(encoding="utf-8").split("*/", 1)[1]


def w_span(pid, slot, text):
    return (f'<span class="w" id="{pid}-{slot}"><span class="txt">{E(text)}</span>'
            f'<span class="blk" aria-hidden="true"></span></span>')


CROPS = json.loads((ROOT / "work/v01/c_crops.json").read_text(encoding="utf-8")) if FMT == "c" else {}


def side_for(t):
    """C: text side for a phrase starting at t – cover clip side first, else the speaker's free side."""
    for cv in COVERS:
        if cv[1] - 0.01 <= t < cv[2]:
            return cv[3] if len(cv) > 3 else "left"
    for sg in SEGS:
        if sg["out_in"] - 0.01 <= t < sg["out_out"]:
            return CROPS.get(str(sg["i"]), {}).get("text_side", "left")
    return "left"


def phrase_html(p):
    centered = p["layer"] in {c["id"] for c in cards}
    lines = []
    for part in p["parts"]:
        slot = part["slot"]
        if slot == "key":
            role_cls = {"punch": "t-punch", "number": "t-number"}.get(p["role"], "t-key")
            style = f'font-size:{p["size"]}px'
            inner = w_span(p["id"], slot, part["text"])
            if "roll" in p["cls"]:
                inner = (f'<span class="w" id="{p["id"]}-key"><span class="txt"><span class="rollbox">'
                         f'<span class="rollstrip" id="{p["id"]}-strip"><span>5</span><span>6</span></span></span>'
                         f'-stellig</span><span class="blk" aria-hidden="true"></span></span>')
            lines.append(f'<div class="ln ln-key {role_cls} {p["cls"]}" style="{style}">{inner}</div>')
        else:
            lines.append(f'<div class="ln ln-{slot} t-filler" style="font-size:{part["fs"]}px">{w_span(p["id"], slot, part["text"])}</div>')
    if any(s["kind"] == "strike" and s["phrase"] == p["id"] for s in specials):
        key = next(x for x in p["parts"] if x["slot"] == "key")
        kw = round(width(key["text"], "punch", p["size"]) + 30)
        lines.insert(len(lines) - 1 if p["parts"][-1]["slot"] == "after" else len(lines),
                     f'<div class="strike-host" style="width:{kw}px"><div class="strike" id="{p["id"]}-strike"></div></div>')
    cls = "grp grp-center" if centered else "grp"
    if FMT == "c" and not centered and p["layer"] == "a":
        cls += f" side-{side_for(p['start'])}"
    return f'<div class="{cls}" id="{p["id"]}">{"".join(lines)}</div>'


by_layer = {}
for p in phrases:
    by_layer.setdefault(p["layer"], []).append(p)

z = 10
body = []
body.append(f'<div id="cam" class="cam"><video id="aroll" class="clip" src="assets/media/aroll_{FMT}.mp4" '
            f'data-start="0" data-duration="{TOTAL}" data-track-index="0" data-has-audio="true" playsinline></video></div>')
for k, (n, a, b, *_) in enumerate(COVERS):
    body.append(f'<div id="cov{k}-cam" class="bcam" style="z-index:2"><video id="cov{k}" class="clip" '
                f'src="assets/media/cov_{n}.mp4" data-start="{a}" data-duration="{round(b - a, 3)}" '
                f'data-track-index="1" muted playsinline></video></div>')
# freeze photo: graded still of the speaker in a white frame over a B/W blurred copy
_still = media / "frz_still.jpg"
subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(FREEZE[0] + 0.05), "-i", str(media / f"aroll_{FMT}.mp4"),
                "-frames:v", "1", "-q:v", "2", str(_still)], check=True)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(_still), "-vf", "hue=s=0,boxblur=18:2,eq=brightness=-0.18:contrast=1.1",
                "-q:v", "3", str(media / "frz_bg.jpg")], check=True)
_fd = round(FREEZE[1] - FREEZE[0], 3)
body.append(f'<img id="frz-bg" class="clip" src="assets/media/frz_bg.jpg" alt="" data-start="{FREEZE[0]}" data-duration="{_fd}" '
            f'data-track-index="1" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:2" />')
body.append(f'<div id="frz-wrap" class="frz" style="z-index:2"><img id="frz-still" class="clip" src="assets/media/frz_still.jpg" alt="" '
            f'data-start="{FREEZE[0]}" data-duration="{_fd}" data-track-index="1" /></div>')
body.append(f'<div id="frz-flash" class="clip" data-start="{FREEZE[0]}" data-duration="0.067" data-track-index="1" '
            f'style="position:absolute;inset:0;background:#fff;z-index:2"></div>')
body.append('<div id="layer-a" class="layer" style="z-index:3"><div id="giant1" class="giant" aria-hidden="true">SONDERN</div>' + "".join(phrase_html(p) for p in by_layer.get("a", [])) + "</div>")
for b in brolls:
    z += 1
    dur = round(b["end"] - b["start"], 3)
    if b["kind"] == "window":
        body.append(f'<div id="{b["id"]}-ground" class="clip ground" data-start="{b["start"]}" data-duration="{dur}" '
                    f'data-track-index="2" style="z-index:{z}"></div>')
        body.append(f'<div id="{b["id"]}-win" class="window bwin" style="z-index:{z + 1}"><video id="{b["id"]}" class="clip" '
                    f'src="assets/media/{b["src"]}" data-start="{b["start"]}" data-duration="{dur}" data-track-index="2" '
                    f'muted playsinline></video></div>')
        z += 1
    else:
        body.append(f'<div id="{b["id"]}-cam" class="bcam" style="z-index:{z}"><video id="{b["id"]}" class="clip" '
                    f'src="assets/media/{b["src"]}" data-start="{b["start"]}" data-duration="{dur}" data-track-index="2" '
                    f'muted playsinline></video></div>')
    z += 1
    body.append(f'<div id="{b["id"]}-layer" class="layer blayer" style="z-index:{z}">'
                + "".join(phrase_html(p) for p in by_layer.get(b["id"], [])) + "</div>")
for c in cards:
    z += 1
    dur = round(c["end"] - c["start"], 3)
    spot = '<div class="card__spot" id="%s-spot"></div>' % c["id"] if c["kind"] == "light" else ""
    body.append(f'<section id="{c["id"]}" class="clip card card--{c["kind"]}" data-start="{c["start"]}" '
                f'data-duration="{dur}" data-track-index="3" style="z-index:{z}">{spot}'
                f'<div class="card-safe">{"".join(phrase_html(p) for p in by_layer.get(c["id"], []))}</div></section>')
END = round(TOTAL + EDL["tail_black"], 3)
body.append(f'<div id="endblack" class="clip black" data-start="{TOTAL}" data-duration="{EDL["tail_black"]}" '
            f'data-track-index="4" style="z-index:99"></div>')
for i, (k, t, d, vol) in enumerate(sfx):
    t = max(0.0, round(t, 3))
    body.append(f'<audio id="sfx{i}" class="clip" src="assets/media/sfx_{k}.wav" data-start="{t}" '
                f'data-duration="{min(d, SFX_LEN[k])}" data-volume="{vol}" data-track-index="{5 + i % 3}"></audio>')

# ---------------------------------------------------------------- timeline script
js = ["const M = window.NLSMotion;", "const tl = gsap.timeline({ paused: true });", "const S = 1080;"]
all_text = [f"#{p['id']}-{part['slot']}" for p in phrases for part in p["parts"]]
js.append(f"M.hide({json.dumps(all_text)});")

# camera on the A-roll: alternate push-in / punch-in per chunk (segment starts + phrase starts ≥2.5 s apart)
bounds = sorted({s["out_in"] for s in SEGS} | {p["start"] for p in by_layer["a"]}
                | {x["t"] for p in by_layer["a"] for x in p["parts"] if x["slot"] == "key"})  # v2: punch on the keyword
chunks, last = [], None
for b in bounds:
    if last is None or b - last >= 1.0 or b in {s["out_in"] for s in SEGS}:
        chunks.append(b)
        last = b
chunks.append(TOTAL)
for k, (a, b) in enumerate(zip(chunks, chunks[1:])):
    s0 = 1.0 if k % 2 == 0 else PUNCH
    js.append(f'tl.fromTo("#cam", {{scale:{s0}}}, {{scale:{round(s0 * 1.026 ** (b - a), 4)}, duration:{round(b - a, 3)}, '
              f'ease:"none", immediateRender:false}}, {round(a, 3)});')
for b in brolls:
    if b["kind"] == "full":
        js.append(f'M.cam(tl, "#{b["id"]}-cam", {b["start"]}, {round(b["end"] - b["start"], 3)}, {{dir:-1, rate:0.03}});')
    else:
        # the window frame is not a clip: show it only while its video plays
        js.append(f'M.hide("#{b["id"]}-win");')
        js.append(f'M.pop(tl, "#{b["id"]}-win", {b["start"]}); M.cut(tl, "#{b["id"]}-win", {b["end"]});')
        js.append(f'M.cam(tl, "#{b["id"]}-win", {b["start"]}, {round(b["end"] - b["start"], 3)}, {{rate:0.03}});')

for p in phrases:
    js.append(f'M.cam(tl, "#{p["id"]}", {p["start"]}, {round(max(p["end"] - p["start"], 0.05), 3)}, {{rate:0.026}});')
    for part in p["parts"]:
        sel = f'#{p["id"]}-{part["slot"]}'
        if part["slot"] == "before":
            js.append(f'M.settle(tl, "{sel}", {part["t"]}, {{dy:-0.04*S}});')
        elif part["slot"] == "after":
            js.append(f'M.settle(tl, "{sel}", {part["t"]}, {{dy:0.04*S}});')
        else:
            enter = p["enter"]
            if enter == "rise":
                js.append(f'M.rise(tl, "{sel}", {part["t"]}, {{short:S}});')
            elif enter == "whip":
                js.append(f'M.whipIn(tl, "{sel}", {part["t"]}, {{W:{W}}});')
            elif enter == "giant":
                js.append(f'M.giantZoomOut(tl, "{sel}", {part["t"]}, {{from:3.2}});')
            else:
                js.append(f'M.pop(tl, "{sel}", {part["t"]});')
    sels = [f'#{p["id"]}-{part["slot"]}' for part in p["parts"]]
    if p["exit"] == "block":
        js.append(f'M.blockOut(tl, {json.dumps(sels)}, {round(p["end"] - 0.067, 3)});')
    elif p["exit"] == "whip":
        key = f'#{p["id"]}-key'
        js.append(f'M.whipOut(tl, "{key}", {round(p["end"] - 0.1, 3)}, {{W:{W}}});')
        others = [s for s in sels if s != key]
        if others:
            js.append(f'M.cut(tl, {json.dumps(others)}, {p["end"]});')
    else:
        js.append(f'M.cut(tl, {json.dumps(sels)}, {p["end"]});')

for s in specials:
    if s["kind"] == "strike":
        js.append(f'M.strike(tl, "#{s["phrase"]}-strike", {round(s["t"], 3)});')
        p_end = next(p["end"] for p in phrases if p["id"] == s["phrase"])
        js.append(f'M.cut(tl, "#{s["phrase"]}-strike", {p_end});')
    if s["kind"] == "roll":
        js.append(f'M.yearCounter(tl, "#{s["phrase"]}-strip", {round(s["t"] - 0.07, 3)}, {{steps:1, stepH:0.86*180}});')
for c in cards:
    if c["kind"] == "light":
        js.append(f'M.cardLight(tl, "#{c["id"]}-spot", {c["start"]}, {round(c["end"] - c["start"], 3)}, {{W:{W}}});')
for k, (n, a, b, *_) in enumerate(COVERS):
    js.append(f'M.cam(tl, "#cov{k}-cam", {a}, {round(b - a, 3)}, {{dir:{1 if k % 2 == 0 else -1}, rate:0.04}});')
js.append('M.hide(["#frz-wrap", "#giant1"]);')
js.append(f'M.pop(tl, "#frz-wrap", {FREEZE[0]}); M.cut(tl, "#frz-wrap", {FREEZE[1]});')
js.append(f'tl.fromTo("#frz-wrap", {{scale:1}}, {{scale:1.12, duration:0.6, ease:"expo.out", immediateRender:false}}, {FREEZE[0]});')
_g_end = next(c[2] for c in COVERS if c[0] == "stand_b")  # only while the window shot is on screen, never over the face
js.append(f'M.pop(tl, "#giant1", {P_SONDERN["start"]}); M.cut(tl, "#giant1", {_g_end});')
js.append(f'M.cam(tl, "#giant1", {P_SONDERN["start"]}, {round(P_SONDERN["end"] - P_SONDERN["start"], 3)}, {{rate:0.03}});')
js.append("M.hide('.strike');")
js.append('window.__timelines = window.__timelines || {}; window.__timelines["main"] = tl;')

css = f"""{font_face}
* {{ margin:0; padding:0; box-sizing:border-box; }}
html, body {{ margin:0; width:{W}px; height:{H}px; overflow:hidden; background:#000; }}
#root {{ position:relative; width:100%; height:100%; overflow:hidden; }}
#cam video, .bcam video {{ position:absolute; inset:0; width:100%; height:100%; object-fit:cover; }}
.bcam {{ position:absolute; inset:0; transform-origin:50% 50%; }}
.layer {{ position:absolute; inset:0; pointer-events:none; }}
.grp {{ position:absolute; {GRP} width:{TEXT_W}px; transform-origin:30% 50%; }}
.side-left {{ left:96px; top:300px; }}
.side-right {{ left:{W - 96 - TEXT_W}px; top:300px; }}
.fmt-c .grp:not(.grp-center) .ln-key {{ white-space:normal; text-wrap:balance; line-height:0.92; }}
.grp .ln {{ display:block; white-space:nowrap; }}
.grp .ln-before, .grp .ln-after {{ white-space:normal; max-width:{TEXT_W}px; line-height:1.0; }}
.grp .ln-after {{ max-width:{int(TEXT_W * 0.66)}px; }}
.grp .ln-before .w, .grp .ln-after .w {{ display:inline; }}  /* inline so long filler lines can wrap */
.rollbox {{ margin-right:-0.02em; vertical-align:-0.13em !important; }}
.grp .ln-after {{ margin-left:34%; margin-top:6px; }}
.grp .ln-before {{ margin-bottom:4px; }}
.grp-center {{ left:0; top:0; width:100%; height:100%; display:flex; flex-direction:column; justify-content:center;
  align-items:center; text-align:center; transform-origin:50% 50%; }}
.grp-center .ln-after {{ margin-left:0; }}
.card-safe {{ position:absolute; {SAFE} }}
.blayer .grp {{ top:{BLAYER_TOP}px; }}
#bscreen-layer .grp {{ top:{BLAYER_TOP if FMT == "a" else 790}px; {"" if FMT == "a" else "left:357px; width:1206px;"} }}
#bscreen-layer .ln-key {{ white-space:nowrap !important; }}
.ground {{ position:absolute; inset:0; background:oklch(14% 0.01 260); }}
.bwin {{ position:absolute; {BWIN} transform-origin:50% 50%; }}
.bwin video {{ width:100%; height:100%; object-fit:cover; }}
.black {{ position:absolute; inset:0; background:#000; }}
.chrome .txt {{ background:linear-gradient(180deg,#ffffff 0%,#dfe6ee 38%,#8e9aa8 52%,#f4f7fa 64%,#b7c1cc 100%);
  -webkit-background-clip:text; background-clip:text; color:transparent; text-shadow:none;
  filter:drop-shadow(0 6px 18px oklch(0% 0 0 / .35)); }}
.rollbox {{ display:inline-block; height:0.86em; overflow:hidden; vertical-align:top; }}
.rollstrip {{ display:flex; flex-direction:column; line-height:0.86; }}
.strike-host {{ position:relative; height:0; }}
.strike-host .strike {{ left:0; right:0; top:-112px; height:30px; }}
.frz {{ position:absolute; left:11%; top:11%; width:78%; height:78%; border:{8 if FMT == "c" else 10}px solid #fff;
  box-shadow:0 2px 6px oklch(0% 0 0 / .25), 0 24px 70px oklch(0% 0 0 / .45); overflow:hidden; transform-origin:50% 50%; }}
.frz img {{ width:100%; height:100%; object-fit:cover; }}
.giant {{ position:absolute; left:{"57%" if FMT == "c" else "0"}; right:{"auto" if FMT == "c" else "0"}; top:{"8%" if FMT == "c" else "24%"}; text-align:{"left" if FMT == "c" else "center"}; white-space:nowrap; font-family:var(--font-punch);
  font-weight:800; font-size:{int(H * (0.22 if FMT == "c" else 0.2))}px; line-height:0.85; letter-spacing:-0.01em;
  background:linear-gradient(180deg, oklch(100% 0 0 / .92) 0%, oklch(100% 0 0 / .55) 55%, oklch(100% 0 0 / 0) 100%);
  -webkit-background-clip:text; background-clip:text; color:transparent; transform-origin:50% 50%; }}
"""

doc = f"""<!doctype html>
<html lang="de" data-resolution="{'portrait' if FMT == 'a' else 'landscape'}">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width={W}, height={H}" />
<script src="https://cdn.jsdelivr.net/npm/gsap@3.14.2/dist/gsap.min.js"></script>
<link rel="stylesheet" href="assets/nls/tokens.css" />
<script src="assets/nls/motion.js"></script>
<style>{css}</style>
</head>
<body class="fmt-{FMT}">
<div id="root" data-composition-id="main" data-start="0" data-duration="{END}" data-width="{W}" data-height="{H}">
{chr(10).join(body)}
</div>
<script>
{chr(10).join(js)}
</script>
</body>
</html>
"""
(PROJ / "index.html").write_text(doc, encoding="utf-8")
(PROJ / "beats.json").write_text(json.dumps(dict(phrases=phrases, cards=cards, brolls=brolls, sfx=sfx,
                                                 specials=specials), ensure_ascii=False, indent=1), encoding="utf-8")
print(f"{len(phrases)} Phrasen, {len(cards)} Karten, {len(brolls)} B-Rolls, {len(sfx)} SFX, Dauer {END} s -> {PROJ}")
