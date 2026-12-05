#!/usr/bin/env python3
"""Prüft Eriks Drive-Ordner auf neue Clips/Fotos/Takes (Erik 05.12.: "immer drauf achten, ob neue Videos in den
Drive-Ordnern sind"). Listet nur (ohne --laden) oder lädt neue Dateien nach ~/NLS/assets/media/<ordner>/<id>__<name>.
Neue Clips brauchen danach Tags (eigene/tags/clip-scenes.json), sonst nutzt NLS sie nicht."""
import os, sys, gdown
HOME = os.path.expanduser('~/NLS/assets/media')
FOLDERS = {'anonym': '1VHNZEVPflqO0Y8mt-Sr3B3Mm2cvzKQKx', 'justcut': '19Aij1NpQ0mRvfzcwwZ8p2rro6ZOaJy9S', 'fotos': '1V-U-lM5dwGyF9CjZcdn4-jpvQZ0I3zcP'}
load = '--laden' in sys.argv
only = [a for a in sys.argv[1:] if a in FOLDERS] or list(FOLDERS)
total = 0
for key in only:
    local = os.path.expanduser('~/NLS/Material/JustCut') if key == 'justcut' else os.path.join(HOME, key)
    have = os.listdir(local) if os.path.isdir(local) else []
    files = gdown.download_folder(id=FOLDERS[key], skip_download=True, quiet=True) or []
    new = [f for f in files if not any(h.startswith(f.id + '__') for h in have) and not os.path.basename(f.path).startswith('.')
           and (key == 'fotos' or os.path.basename(f.path).lower().endswith(('.mov', '.mp4', '.m4v')))
           and os.sep not in os.path.relpath(f.path, os.path.dirname(f.path))]
    print(f'{key}: {len(files)} im Drive, {len(new)} neu')
    for f in new:
        name = os.path.basename(f.path)
        print('  NEU', f.id, name)
        if load:
            out = os.path.join(local, f'{f.id}__{name}')
            gdown.download(id=f.id, output=out + '.part', quiet=True)
            os.replace(out + '.part', out)
    total += len(new)
print('neu gesamt:', total)
