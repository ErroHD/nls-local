"""Generated sound kits (owner 2026-12-03: "generell auch viele Soundeffekte ein, um Variation einzubringen, da es sehr
viele Leute mit diesem Prompt machen werden").

The ~50 recorded effects (erik-editor/sounds, sfx-nls) would sound the same for every customer. This builds many kits
out of them: every kit has its own character (pitch, tightness, a layer under or over the recording), so a whoosh,
hit or pop of kit 7 is audibly a different sound than the one of kit 19, while each one is still a real recording at
its core (no cheap synth beeps). Every file is measured like the recordings (high-pass 150 Hz, momentary max via
ffmpeg ebur128), so lib/soundkit.mjs places it at the same distance under the voice.

usage: python sfxgen.py OUT_DIR ROLES_JSON [--kits 32]
  ROLES_JSON: {"whoosh": ["/path/a.wav", ...], "hit": [...], ...} (lib/soundkit.mjs writes it)
writes OUT_DIR/gk<NN>-<role>-<n>.wav and OUT_DIR/manifest.json {"kits": {name: {role: [file]}}, "mmax": {file: dB}}
"""
import json
import math
import os
import re
import subprocess
import sys

import numpy as np
from scipy import signal
from scipy.io import wavfile

SR = 48000
ROLES = ('whoosh', 'pop', 'hit', 'click', 'shutter', 'chime', 'typing', 'riser')
TARGET_DB = -18.0  # loudest 400 ms after the 150 Hz high-pass, before the kit level puts it under the voice


def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
                         capture_output=True, check=True).stdout
    x = np.frombuffer(raw, dtype=np.float32).astype(np.float64)
    return x / (np.max(np.abs(x)) + 1e-9)


def rate(x, r):
    """Play at r times the speed (pitch and length together, like a tape)."""
    if abs(r - 1) < 1e-3:
        return x
    n = max(8, int(round(len(x) / r)))
    return signal.resample(x, n)


def env_exp(n, tau):
    return np.exp(-np.arange(n) / (tau * SR))


def sub_thump(rng, dur):
    n = int(dur * SR)
    f0 = rng.uniform(42, 70)
    f = f0 * (0.65 + 0.35 * env_exp(n, 0.06))
    ph = 2 * np.pi * np.cumsum(f) / SR
    a = np.minimum(1, np.arange(n) / (0.003 * SR)) * env_exp(n, rng.uniform(0.09, 0.2))
    return np.sin(ph) * a


def air(rng, n, lo, hi, shape):
    """Band-passed noise sweeping lo->hi, envelope 'swell' (up then down) or 'rise' (up, cut)."""
    noise = rng.standard_normal(n)
    out = np.zeros(n)
    hop = 1024
    for s in range(0, n, hop):
        p = s / max(1, n - 1)
        fc = lo * (hi / lo) ** p
        b, a = signal.butter(2, [max(80, fc / 1.6) / (SR / 2), min(SR / 2 - 100, fc * 1.6) / (SR / 2)], 'band')
        seg = noise[max(0, s - 512):s + hop]
        y = signal.lfilter(b, a, seg)[-min(hop, n - s):]
        out[s:s + len(y)] = y
    t = np.linspace(0, 1, n)
    e = np.sin(np.pi * t) ** 1.5 if shape == 'swell' else t ** 2.2 * (1 - np.clip((t - 0.97) / 0.03, 0, 1))
    return out * e / (np.max(np.abs(out)) + 1e-9)


def blip(rng, dur=0.07):
    n = int(dur * SR)
    f0 = rng.uniform(550, 1300)
    f = f0 * (1.0 + 0.6 * env_exp(n, 0.008))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env_exp(n, rng.uniform(0.012, 0.025)) * np.minimum(1, np.arange(n) / 48)


def mix(a, b, gain, at=0):
    n = max(len(a), at + len(b))
    out = np.zeros(n)
    out[:len(a)] += a
    out[at:at + len(b)] += b * gain
    return out


def tidy(x):
    x = x - np.mean(x)
    k = np.nonzero(np.abs(x) > 10 ** (-60 / 20) * np.max(np.abs(x)))[0]
    if len(k):
        x = x[:k[-1] + 1]
    n_in, n_out = min(len(x), 96), min(len(x), int(0.015 * SR))
    x[:n_in] *= np.linspace(0, 1, n_in)
    x[-n_out:] *= np.linspace(1, 0, n_out)
    return x


def build(role, rng, bank, ch):
    """One sound of `role` in the kit character `ch`."""
    srcs = bank[role]
    x = load(srcs[rng.integers(len(srcs))])
    semis = ch['pitch'] + rng.uniform(-1.2, 1.2)
    if role == 'chime':  # tonal: stay on whole semitones so it never sounds out of tune
        semis = round(ch['pitch'] + rng.integers(-2, 3))
    x = rate(x, 2 ** (semis / 12))
    if role == 'hit' and ch['sub'] > 0:
        x = mix(x, sub_thump(rng, 0.45), ch['sub'])
    elif role == 'whoosh' and ch['air'] > 0:
        x = mix(x, air(rng, len(x), rng.uniform(300, 700), rng.uniform(2500, 6000), 'swell'), ch['air'])
    elif role == 'riser' and ch['air'] > 0:
        x = mix(x, air(rng, len(x), 200, rng.uniform(3000, 7000), 'rise'), ch['air'] * 0.8)
    elif role == 'pop' and ch['blip'] > 0:
        x = mix(x, blip(rng), ch['blip'])
    elif role in ('click', 'shutter') and ch['double']:
        x = mix(x, x * 0.4, 1.0, int(rng.uniform(0.022, 0.045) * SR))
    if ch['tight'] and role in ('whoosh', 'hit', 'pop', 'click', 'shutter'):
        x = x * env_exp(len(x), ch['tight'])
    return tidy(x)


def mmax(path):
    p = subprocess.run(['ffmpeg', '-nostats', '-i', path, '-af', 'highpass=f=150,apad=pad_dur=1,ebur128=peak=none',
                        '-f', 'null', '-'], capture_output=True, text=True)
    vals = [float(v) for v in re.findall(r'M:\s*(-?[\d.]+)', p.stderr) if float(v) > -120]
    return max(vals) if vals else -70.0


def write(path, x, gain_db):
    y = x * 10 ** (gain_db / 20)
    peak = np.max(np.abs(y))
    if peak > 0.89:  # -1 dBFS ceiling
        y = y * 0.89 / peak
    wavfile.write(path, SR, (np.clip(y, -1, 1) * 32767).astype(np.int16))


def character(rng):
    return {
        'pitch': float(rng.uniform(-4, 3.5)),
        'sub': float(rng.choice([0, 0.35, 0.6, 0.85])),
        'air': float(rng.choice([0, 0.3, 0.5])),
        'blip': float(rng.choice([0, 0, 0.35])),
        'double': bool(rng.random() < 0.3),
        'tight': float(rng.choice([0, 0, 0.12, 0.2])),
    }


def main():
    out, roles_json = sys.argv[1], sys.argv[2]
    kits = int(sys.argv[sys.argv.index('--kits') + 1]) if '--kits' in sys.argv else 32
    bank = {r: [f for f in fs if os.path.exists(f)] for r, fs in json.load(open(roles_json, encoding='utf-8')).items()}
    os.makedirs(out, exist_ok=True)
    man = {'kits': {}, 'mmax': {}}
    for k in range(1, kits + 1):
        rng = np.random.default_rng(7919 * k)
        ch = character(rng)
        name = f'gk{k:02d}'
        man['kits'][name] = {}
        for role in ROLES:
            if not bank.get(role):
                continue
            files = []
            for n in (1, 2):
                f = os.path.join(out, f'{name}-{role}-{n}.wav')
                x = build(role, rng, bank, ch)
                write(f, x, -12)
                m = mmax(f)
                # second pass: the measured level lands on TARGET_DB (within the -1 dBFS ceiling)
                write(f, x, -12 + (TARGET_DB - m))
                man['mmax'][os.path.basename(f)] = round(mmax(f), 1)
                files.append(os.path.basename(f))
            man['kits'][name][role] = files
        print(name, json.dumps(ch), flush=True)
    tmp = os.path.join(out, 'manifest.json.tmp')
    json.dump(man, open(tmp, 'w', encoding='utf-8'), indent=1)
    os.replace(tmp, os.path.join(out, 'manifest.json'))
    print('ok', kits, 'kits')


if __name__ == '__main__':
    main()
