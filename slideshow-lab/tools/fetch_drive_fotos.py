# Downloads every photo of the NLS "Fotos" Drive folder (the folder the render PC uses for slideshows,
# TikTok Studio server/drive/sources.ts key "fotos") into slideshow-lab/drive-fotos/<id>__<name>.
# Public folder: listed through drive.google.com/embeddedfolderview, files through drive.usercontent.google.com,
# exactly like the Studio does. No login, no cookies.
# usage: python -I tools/fetch_drive_fotos.py
import concurrent.futures as cf
import html
import json
import os
import re
import urllib.request

FOLDER = '1V-U-lM5dwGyF9CjZcdn4-jpvQZ0I3zcP'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'drive-fotos')
UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36'
ENTRY = re.compile(r'<div class="flip-entry" id="entry-([^"]+)"[\s\S]*?<div class="flip-entry-last-modified"><div>([^<]*)</div></div></div>')


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=120) as r:
        return r.read()


def listing(folder):
    page = get(f'https://drive.google.com/embeddedfolderview?id={folder}').decode('utf-8', 'replace')
    out = []
    for m in ENTRY.finditer(page):
        block, fid = m.group(0), m.group(1)
        title = html.unescape((re.search(r'<div class="flip-entry-title">([^<]*)</div>', block) or [None, ''])[1]).strip()
        is_folder = '/drive/folders/' in block
        out.append({'id': fid, 'title': title, 'folder': is_folder, 'modified': m.group(2).strip()})
    return out


def safe(name):
    return re.sub(r'[<>:"/\\|?*\x00-\x1f]', '_', name).strip()[:90] or 'foto'


def fetch(e):
    name = f"{e['id']}__{safe(e['title'])}"
    path = os.path.join(OUT, name)
    if os.path.exists(path) and os.path.getsize(path) > 0:
        return name, True
    try:
        data = get(f"https://drive.usercontent.google.com/download?id={e['id']}&export=download&confirm=t")
        if len(data) < 2000 or data[:15].lower().startswith(b'<!doctype html'):
            return name, False
        with open(path, 'wb') as f:
            f.write(data)
        return name, True
    except Exception as ex:
        print('failed', e['title'], ex)
        return name, False


os.makedirs(OUT, exist_ok=True)
entries = listing(FOLDER)
for sub in [e for e in entries if e['folder']]:
    print('subfolder', sub['title'])
    entries += [dict(x, sub=sub['title']) for x in listing(sub['id'])]
files = [e for e in entries if not e['folder']]
with cf.ThreadPoolExecutor(6) as ex:
    res = list(ex.map(fetch, files))
json.dump([dict(e, file=n, ok=ok) for e, (n, ok) in zip(files, res)], open(os.path.join(OUT, '_listing.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(f'{len(files)} files, {sum(ok for _, ok in res)} downloaded')
