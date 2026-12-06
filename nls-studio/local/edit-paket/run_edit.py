#!/usr/bin/env python3
"""Ein Beat-Edit für NLS Local (Format "edits", Erik 2026-12-06), aufgerufen vom Worker (renderEditsJob).

    python run_edit.py --paket <NLS_HOME>/Edit-Paket --state <NLS_HOME>/edits-verlauf.json --work <tmp> --seed N
                       [--grundvideo Burj14] [--sound Sky] [--name E1]

Wählt Grundvideo + Sound (die Kombi nie zweimal pro Kunde, alte und neue Grundvideos im Wechsel, Sounds gleichmäßig),
Beat-Einheiten nach Tempo, Untertitel-Stil 2/5/8/9 (nie der letzte), Lücke vor dem Drop 0,7-1,0 s; baut, rendert und
prüft mit kit.py (build/render/verify). Gibt eine JSON-Zeile aus: { file, grundvideo, sound, stil, onset_median }.
Der Verlauf wird erst nach einem fertigen Video geschrieben. Regeln: ANLEITUNG.md im Edit-Paket.
"""
import argparse, contextlib, io, json, os, random, re, shutil, sys

HERE = os.path.dirname(os.path.abspath(__file__))
STILE = ['2', '5', '8', '9']                   # Erik: nur 2 / 5 / 8 / 9 (1A, 1C verboten)
NIE = {'DeathBattle', 'DirtyCash', 'SexyBitch'}  # gestrichen bzw. ohne sauberen Drop (KOMBIS_BENUTZT.md)
NEU_BIS = 'Jet'                                # in kit.BASES stehen erst die neuen Grundvideos (bis 'Jet'), dann die alten


def load_state(path):
    try:
        with open(path, encoding='utf-8') as f:
            s = json.load(f)
    except (OSError, ValueError):
        s = {}
    for k in ('kombis', 'grundvideos', 'sounds', 'stile'):
        s.setdefault(k, [])
    return s


def save_state(path, s):
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    tmp = path + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(s, f, ensure_ascii=False, indent=1)
    os.replace(tmp, path)


def choose(kit, state, rnd, want_base=None, want_sound=None):
    """Grundvideo + Sound: nie eine benutzte Kombi; neu/alt im Wechsel; am wenigsten benutzte zuerst."""
    used = {tuple(k) for k in state['kombis']}
    keys = list(kit.BASES)
    neu = set(keys[:keys.index(NEU_BIS) + 1]) if NEU_BIS in keys else set()
    sounds = [s for s in kit.SOUNDS if s not in NIE and os.path.exists(kit.SND + kit.SOUNDS[s]['f'])]
    bases = [b for b in keys if os.path.exists(kit.L + 'g/' + kit.BASES[b][0])]
    if want_base:
        bases = [b for b in bases if b == want_base]
    if want_sound:
        sounds = [s for s in sounds if s == want_sound]
    # alte und neue Grundvideos ca. halb/halb: nach einem neuen ein altes und umgekehrt
    last = state['grundvideos'][-1] if state['grundvideos'] else None
    want_neu = None if last is None else (last not in neu)
    def base_key(b):
        return (0 if want_neu is None or (b in neu) == want_neu else 1, state['grundvideos'].count(b), rnd.random())
    for b in sorted(bases, key=base_key):
        free = [s for s in sounds if (b, s) not in used]
        if not free:
            continue
        # geprüfte Sounds vor den automatisch vermessenen (neu=True), dann die am wenigsten benutzten
        s = sorted(free, key=lambda s: (1 if kit.SOUNDS[s].get('neu') else 0, state['sounds'].count(s), rnd.random()))[0]
        return b, s
    raise SystemExit('KEINE_KOMBI: Jede Kombination aus Grundvideo und Sound wurde schon benutzt. Neue Sounds oder '
                     'Grundvideos ins Edit-Paket legen.')


def units_for(P, nb, rnd, nojet):
    """Beat-Einheiten pro Clip: schnelle Sounds meist 2er, langsame meist 1er, ein paar andere zur Abwechslung.
    Summe mind. 2 kleiner als nb (Rest = langer Endclip); höchstens 9 Clips (mit nojet gibt es nur 10 Szenarien)."""
    main, other = (2, 1) if P < 0.5 else (1, 2)
    target = nb - rnd.choice([2, 3])
    out = []
    while len(out) < 9:
        u = other if rnd.random() < 0.25 else main
        if sum(out) + u > target:
            if sum(out) + 1 <= target:
                u = 1
            else:
                break
        out.append(u)
    if nojet:
        out = out[:9]
    if len(out) < 3:
        out = [1] * max(1, min(3, nb - 2))
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--paket', required=True)
    ap.add_argument('--state', required=True)
    ap.add_argument('--work', required=True)
    ap.add_argument('--seed', type=int, default=1)
    ap.add_argument('--grundvideo')
    ap.add_argument('--sound')
    ap.add_argument('--name', default='edit')
    a = ap.parse_args()

    os.environ['NLS_EDIT_PAKET'] = os.path.abspath(a.paket)
    os.environ['NLS_EDIT_WORK'] = os.path.abspath(a.work)
    os.makedirs(a.work, exist_ok=True)
    sys.path.insert(0, HERE)
    import kit  # noqa: E402  (liest NLS_EDIT_PAKET beim Import)

    state = load_state(a.state)
    rnd = random.Random(a.seed)
    base, sound = choose(kit, state, rnd, a.grundvideo, a.sound)
    s = kit.SOUNDS[sound]
    nojet = base == 'Jet'                       # Jet-Selfie-Grundvideo: kein Jet-Clip
    units = units_for(s['P'], s['nb'], rnd, nojet)
    stil = rnd.choice([x for x in STILE if x != (state['stile'][-1] if state['stile'] else None)])
    gap = round(rnd.uniform(0.7, 1.0), 2)
    name = re.sub(r'[^A-Za-z0-9_]+', '_', f'{a.name}_{base}_{sound}')
    kw = {'nojet': True} if nojet else {}

    log = io.StringIO()
    with contextlib.redirect_stdout(log):
        out, names = None, None
        for tries in range(4):                 # pick() findet manchmal keine Clipwahl: Einheiten kürzen
            try:
                out, names = kit.build([(name, base, sound, units, stil, gap, a.seed, kw)], 'job')
                break
            except Exception as e:  # noqa: BLE001
                print('build:', e)
                units = units[:-1] if len(units) > 3 else units
        if not names:
            raise SystemExit('Kein Edit möglich: ' + log.getvalue()[-400:])
        kit.render(out, names, par=1)
        kit.verify(out, names)
    text = log.getvalue()
    sys.stderr.write(text[-3000:])
    file = os.path.join(out, 'out', 'hoch', name + '.mp4')
    if not os.path.exists(file):
        raise SystemExit('Render fehlgeschlagen: ' + text[-600:])
    m = re.search(r'Onset-Abw\. median ([0-9.]+)', text)
    med = float(m.group(1)) if m else None

    state['kombis'].append([base, sound])
    state['grundvideos'] = (state['grundvideos'] + [base])[-60:]
    state['sounds'] = (state['sounds'] + [sound])[-60:]
    state['stile'] = (state['stile'] + [stil])[-20:]
    save_state(a.state, state)
    print(json.dumps({'file': file, 'grundvideo': base, 'sound': sound, 'stil': stil, 'units': units, 'onset_median': med}, ensure_ascii=False))


if __name__ == '__main__':
    main()
