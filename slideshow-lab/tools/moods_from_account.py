# Gives every sound of a reference account a mood (Familie / Business / Realtalk / Deep) from the slide text of the
# account's posts that used it, and adds it to sound-moods.json (existing entries are kept).
# usage: python -I -X utf8 tools/moods_from_account.py <account> [<account> ...]
import collections
import glob
import json
import os
import re
import sys

HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
LIB = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'nls-studio', 'docs', 'video-style', 'slideshows-2026-11-18', 'library') + os.sep
path = os.path.join(HERE, 'sound-moods.json')
moods = json.load(open(path, encoding='utf-8'))


def mood_of(s):
    t = ' '.join(x.get('text', '') for x in s['slides'])
    if re.search(r'mama|eltern|familie|papa|rente', t, re.I):
        return 'familie'
    if re.search(r'\bbro\b|business|pov|erste[rs]? |gestartet|arbeitsplatz|online|dealmaking|kunde', t, re.I):
        return 'business'
    if re.search(r'geld macht|9to5|9-5|chef|job|realistisch|hater|neid|traumjob|arzt|anwalt|pilot|verpasst', t, re.I):
        return 'realtalk'
    return 'deep'


added = 0
for acc in sys.argv[1:]:
    by = collections.defaultdict(list)
    for f in glob.glob(f'{LIB}{acc}/*/meta.json'):
        d = os.path.dirname(f)
        if not os.path.exists(d + '/slides.json'):
            continue
        m = json.load(open(f, encoding='utf-8'))
        s = json.load(open(d + '/slides.json', encoding='utf-8'))
        by[m['sound']['id']].append((m['stats'].get('playCount', 0), mood_of(s), s['hook'].replace('\n', ' ')[:60]))
    for sid, posts in by.items():
        if sid in moods:
            continue
        posts.sort(reverse=True)
        mood = collections.Counter(p[1] for p in posts).most_common(1)[0][0]
        moods[sid] = {'mood': mood, 'why': f'@{acc}: „{posts[0][2]}“ ({posts[0][0]:,} Aufrufe)'.replace(',', '.'), 'source': acc}
        added += 1
json.dump(moods, open(path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('added', added, 'total', len(moods))
