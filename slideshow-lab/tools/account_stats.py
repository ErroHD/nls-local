# Performance analysis of one account in the reference library (needs slides.json with format/audience/cta).
# usage: python -I -X utf8 tools/account_stats.py <account> [top_n]
import collections
import glob
import json
import os
import re
import statistics as st
import sys

LIB = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'nls-studio', 'docs', 'video-style', 'slideshows-2026-11-18', 'library') + os.sep
acc = sys.argv[1]
top_n = int(sys.argv[2]) if len(sys.argv) > 2 else 20
R = []
for f in glob.glob(f'{LIB}{acc}/*/meta.json'):
    d = os.path.dirname(f)
    if not os.path.exists(d + '/slides.json'):
        continue
    m = json.load(open(f, encoding='utf-8'))
    s = json.load(open(d + '/slides.json', encoding='utf-8'))
    R.append((m['stats'].get('playCount', 0), m, s))
print('posts', len(R), 'median views', st.median(r[0] for r in R))


def group(name, key):
    g = collections.defaultdict(list)
    for r in R:
        g[key(r)].append(r[0])
    print(name)
    for k, x in sorted(g.items(), key=lambda kv: -st.median(kv[1])):
        print(f'  {str(k):18} n={len(x):3} median={st.median(x):7.0f} mean={st.mean(x):8.0f} max={max(x)}')


group('format', lambda r: r[2]['format'])
group('audience', lambda r: r[2].get('audience'))
group('slides', lambda r: '1' if len(r[1]['images']) == 1 else '2-3' if len(r[1]['images']) <= 3 else '4-6' if len(r[1]['images']) <= 6 else '7+')
group('cta on a slide', lambda r: bool(r[2].get('cta')))
kw = collections.Counter()
for r in R:
    for w in re.findall(r'[„"“]\s*([A-Za-zÄÖÜäöü]+)\s*[“"”]', r[2].get('cta') or ''):
        kw[w.upper()] += 1
print('cta keywords', kw.most_common(12))
styles = collections.Counter(x.get('text_style', '')[:34] for r in R for x in r[2]['slides'] if x.get('text'))
print('text styles', styles.most_common(6))
print('sizes', collections.Counter(x.get('text_size') for r in R for x in r[2]['slides'] if x.get('text')).most_common())
T = [x['text'] for r in R for x in r[2]['slides'] if x.get('text', '').strip()]
L = [l for t in T for l in t.split('\n') if l.strip()]
print('words/line', st.median(len(l.split()) for l in L), 'lines/slide', st.median(len([l for l in t.split('\n') if l.strip()]) for t in T))
print('emoji', collections.Counter(e for r in R for e in r[2].get('emoji_used', [])).most_common(12))
print('comments: median', st.median(r[1]['stats'].get('commentCount', 0) for r in R), '| cta posts', st.median([r[1]['stats'].get('commentCount', 0) for r in R if r[2].get('cta')] or [0]))
R.sort(key=lambda r: -r[0])
print(f'TOP {top_n}')
for r in R[:top_n]:
    s = r[1]['stats']
    print(f"{r[0]:7} cm={s.get('commentCount', 0):5} sh={s.get('shareCount', 0):4} {r[2]['format'][:14]:14} {r[2].get('audience')} n={len(r[1]['images'])} | {r[2]['hook'].replace(chr(10), ' / ')[:70]} | CTA: {(r[2].get('cta') or '').replace(chr(10), ' ')[:60]} | {r[1]['sound']['title'][:18]} ({r[1]['sound']['author'][:12]})")
