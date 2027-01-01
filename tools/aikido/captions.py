#!/usr/bin/env python3
"""Record which library videos have captions that aren't in English, for the CC button's English translation.

The embedded player never says which caption tracks a video has, so this reads each video's watch page (one request
every 3 seconds) for its "captionTracks" and caches them in .cache/captions/<id>.json as [[languageCode, kind], ...]
([] for none, null for a video that can't be played). It then writes data/caption_langs.json: each video with
captions but no English track, with the language to translate from (a hand-made track before an automatic one).

  python3 -I tools/aikido/captions.py              fetch what isn't cached yet, then write caption_langs.json
  python3 -I tools/aikido/captions.py --refetch    fetch every video again
  python3 -I tools/aikido/captions.py ID ...       just these videos (still updates caption_langs.json)

The videos: every id in aikido/videos.json, the principles' videos, the seminar classes and every link in data/*.xml.
It stops at once if YouTube answers with a challenge page; never try to get past one.
"""
import json
import pathlib
import re
import sys
import time
import urllib.request

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))  # explicit, so `python3 -I` still finds sitegen/
from sitegen.youtube import CHALLENGE, HEADERS  # noqa: E402

DATA = HERE / 'data'
OUT = DATA / 'caption_langs.json'
CACHE = HERE / '.cache' / 'captions'
ID = re.compile(r'^[A-Za-z0-9_-]{11}$')


def video_ids():
    ids = [v['id'] for v in json.loads((HERE.parent.parent / 'aikido' / 'videos.json').read_text())['videos']]
    for p in json.loads((DATA / 'principles.json').read_text())['principles'].values():
        ids += [v[0] for v in p.get('videos', [])]
    for s in json.loads((DATA / 'seminars.json').read_text())['seminars']:
        ids += [c['id'] for c in s['classes']]
    for f in sorted(DATA.glob('*.xml')):
        ids += re.findall(r'watch\?v=([A-Za-z0-9_-]{11})', f.read_text())
    return list(dict.fromkeys(i for i in ids if ID.match(i)))


def fetch(vid):
    """The video's caption tracks as [[languageCode, kind], ...]; None if it has no player (removed, private)."""
    req = urllib.request.Request(f'https://www.youtube.com/watch?v={vid}', headers=HEADERS)
    page = urllib.request.urlopen(req, timeout=30).read().decode('utf-8', 'replace')
    if CHALLENGE.search(page) and '"videoDetails"' not in page:
        sys.exit(f'{vid}: YouTube sent a challenge page. Stopped; try again much later.')
    if '"videoDetails"' not in page or '"playabilityStatus":{"status":"OK"' not in page:
        return None
    m = re.search(r'"captionTracks":(\[.*?\])\s*,\s*"audioTracks"', page) or re.search(r'"captionTracks":(\[.*?\])', page)
    if not m:
        return []
    try:
        tracks = json.loads(m.group(1))
    except ValueError:
        tracks = [{'languageCode': c, 'kind': k or None} for c, k in
                  re.findall(r'"languageCode":"([^"]+)"(?:,"kind":"([^"]+)")?', m.group(1))]
    return [[t.get('languageCode', ''), t.get('kind')] for t in tracks]


def lang_for(tracks):
    """The language to translate into English from, or None (no captions, or an English track already)."""
    if not tracks or any(c.lower().startswith('en') for c, _ in tracks):
        return None
    manual = [c for c, k in tracks if not k]
    return (manual or [tracks[0][0]])[0]


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    refetch = '--refetch' in sys.argv
    CACHE.mkdir(parents=True, exist_ok=True)
    ids = args or video_ids()
    n = errors = 0
    for i, vid in enumerate(ids):
        f = CACHE / f'{vid}.json'
        if f.exists() and not refetch:
            continue
        if n:
            time.sleep(3)
        n += 1
        try:
            tracks = fetch(vid)
        except Exception as e:  # a network error: leave it uncached, so the next run tries again
            errors += 1
            print(f'{vid}: {e}', file=sys.stderr)
            continue
        f.write_text(json.dumps(tracks) + '\n')
        if n % 50 == 0:
            print(f'{i + 1} of {len(ids)}', flush=True)
    # caption_langs.json covers every cached video, so a run over a few ids keeps the rest
    langs = {}
    counts = {'none': 0, 'unplayable': 0, 'english': 0, 'other': 0}
    for f in sorted(CACHE.glob('*.json')):
        tracks = json.loads(f.read_text())
        if tracks is None:
            counts['unplayable'] += 1
        elif not tracks:
            counts['none'] += 1
        elif (lang := lang_for(tracks)):
            langs[f.stem] = lang
            counts['other'] += 1
        else:
            counts['english'] += 1
    data = json.loads(OUT.read_text()) if OUT.exists() else {}
    data['about'] = data.get('about') or ("Videos whose caption track is not English, from captions.py: YouTube id -> "
                                          "language code. The CC button asks for YouTube's English translation of it.")
    data['videos'] = dict(sorted(langs.items()))
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=1) + '\n')
    by = {}
    for lang in langs.values():
        by[lang] = by.get(lang, 0) + 1
    print(f'{n} fetched, {errors} errors; cached {sum(counts.values())}: {counts["none"]} no captions, '
          f'{counts["english"]} English, {counts["other"]} other ({", ".join(f"{k} {v}" for k, v in sorted(by.items()))}), '
          f'{counts["unplayable"]} unplayable')


if __name__ == '__main__':
    main()
