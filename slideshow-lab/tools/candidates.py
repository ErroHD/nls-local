# Lists complete stories from the reference library as candidates for the curated story bank:
# every slide has text (screenshot slides and CTA slides dropped), no money claims, at most 6 slides.
# usage: python -I -X utf8 tools/candidates.py > cache/candidates.txt
import glob
import json
import os
import re

LIB = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'nls-studio', 'docs', 'video-style', 'slideshows-2026-11-18', 'library') + os.sep
MONEY = re.compile(r'\d+\s*(k|K)\b|million|mio|€|euro|rolex|lambo|umsatz|\d{2,}\.\d{3}|10k|5k|netto/monat|\$', re.I)
CTA = re.compile(r'kommentier|dm mir|schreib(e)? (mir|„|")|link in bio|folg(e)? mir|in die kommentare', re.I)
rows = []
for f in glob.glob(LIB + '*/*/meta.json'):
    d = os.path.dirname(f)
    if not os.path.exists(d + '/slides.json'):
        continue
    m = json.load(open(f, encoding='utf-8'))
    s = json.load(open(d + '/slides.json', encoding='utf-8'))
    slides = [x for x in s['slides'] if x.get('photo_type') != 'screenshot' or not x.get('text', '').strip()]
    cta = [x for x in slides if CTA.search(x.get('text', ''))]
    body = [x for x in slides if x not in cta and x.get('text', '').strip()]
    if not body or len(body) > 5:
        continue
    txt = ' '.join(x['text'] for x in body)
    if MONEY.search(txt) or re.search(r'[A-Za-z]{3,} (the|you|my|is|are|like)\b', txt):
        continue
    rows.append((m['stats'].get('playCount', 0), m['account'], m['id'], s['format'], s.get('audience', ''), [x['text'].replace('\n', ' / ') for x in body], [x.get('photo_type', '') for x in body], s.get('cta', '')))
rows.sort(key=lambda r: -r[0])
for v, acc, pid, fmt, aud, texts, types, cta in rows:
    print(f'## {v} {acc[:6]} {pid} {fmt} {aud}')
    for t, ty in zip(texts, types):
        print(f'   - [{ty[:8]}] {t}')
    if cta:
        print(f'   CTA: {cta}')
print(len(rows), 'candidates')
