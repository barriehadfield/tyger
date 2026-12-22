#!/usr/bin/env python3
"""Fill in the chapters of every seminar class in data/seminars.json from its YouTube description.

Seminar descriptions list what is taught by time ("00:18 - Shomen uchi ikkyo"). This reads each class's
description (one request every 3 seconds, cached in .cache/desc/<id>.txt so a video is fetched once) and
writes the times and names into data/seminars.json as "chapters": [[seconds, "name"], ...].

  python3 -I tools/aikido/seminars.py            fetch what isn't cached yet, then update seminars.json
  python3 -I tools/aikido/seminars.py --refetch  fetch every description again

It stops at once if YouTube answers with a challenge page instead of the video page; never try to get past one.
A class whose description has no times keeps "chapters": [] and is listed without them.
"""
import json
import pathlib
import re
import sys
import time
import urllib.request

HERE = pathlib.Path(__file__).resolve().parent
DATA = HERE / 'data' / 'seminars.json'
CACHE = HERE / '.cache' / 'desc'
UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36'


def fetch(vid):
    req = urllib.request.Request(f'https://www.youtube.com/watch?v={vid}', headers={
        'User-Agent': UA, 'Accept-Language': 'en', 'Cookie': 'CONSENT=YES+1; SOCS=CAI'})
    page = urllib.request.urlopen(req, timeout=30).read().decode('utf-8', 'replace')
    m = re.search(r'"shortDescription":"((?:[^"\\]|\\.)*)"', page)
    if not m:
        if re.search(r'(?i)unusual traffic|recaptcha', page) and '"videoDetails"' not in page:
            sys.exit(f'{vid}: YouTube sent a challenge page. Stopped; try again much later.')
        return ''
    return json.loads('"' + m.group(1) + '"')


TIME = re.compile(r'^\s*\(?((?:\d{1,2}:)?\d{1,2}:\d{2})\)?\s*[-–—:.)]*\s*(.+?)\s*$')


def chapters(desc):
    out = []
    for line in desc.splitlines():
        m = TIME.match(line)
        if not m:
            continue
        parts = [int(p) for p in m.group(1).split(':')]
        secs = sum(p * 60 ** i for i, p in enumerate(reversed(parts)))
        name = m.group(2).strip(' -–—')
        if name:
            out.append([secs, name])
    # a description's own list runs forwards in time; anything else (a stray time in the text) is dropped
    return out if len(out) >= 2 and all(a[0] <= b[0] for a, b in zip(out, out[1:])) else []


def main():
    refetch = '--refetch' in sys.argv
    CACHE.mkdir(parents=True, exist_ok=True)
    data = json.loads(DATA.read_text())
    n = 0
    for sem in data['seminars']:
        for c in sem['classes']:
            f = CACHE / f"{c['id']}.txt"
            if refetch or not f.exists():
                if n:
                    time.sleep(3)
                f.write_text(fetch(c['id']))
                n += 1
            c['chapters'] = chapters(f.read_text())
    DATA.write_text(json.dumps(data, ensure_ascii=False, indent=1) + '\n')
    total = sum(len(c['classes']) for c in data['seminars'])
    withc = sum(1 for s in data['seminars'] for c in s['classes'] if c['chapters'])
    print(f'{n} fetched; {withc} of {total} classes have chapters')


if __name__ == '__main__':
    main()
