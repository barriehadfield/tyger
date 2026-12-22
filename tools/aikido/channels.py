#!/usr/bin/env python3
"""List what's new on the YouTube channels the site takes videos from.

Every label in data/sources.json with a "channel_id" is a channel we watch. This lists each channel's videos and
Shorts (YouTube's own browse API, one request every 2.5 seconds, cached in .cache/channels/<label>.json), then
prints every video that isn't on the site yet and hasn't been looked at and turned down (data/skipped_videos.json).

  python3 -I tools/aikido/channels.py                 list new videos, using cached channel lists where present
  python3 -I tools/aikido/channels.py --refetch       fetch every channel's list again first (do this for a real check)
  python3 -I tools/aikido/channels.py --refetch TAE   just one channel (or several labels)

It also writes the list to .cache/channels/new.md. It stops at once if YouTube answers with a challenge page;
never try to get past one. To add a channel: add its label to sources.json (style, youtube name, people) with
"channel_id": "UC…", then run with --refetch <LABEL>.
"""
import json
import pathlib
import re
import sys
import time
import urllib.request

HERE = pathlib.Path(__file__).resolve().parent
DATA = HERE / 'data'
OUT = HERE / '.cache' / 'channels'
UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36'
HEAD = {'User-Agent': UA, 'Accept-Language': 'en', 'Cookie': 'CONSENT=YES+1; SOCS=CAI'}
CTX = {'client': {'clientName': 'WEB', 'clientVersion': '2.20241201.00.00', 'hl': 'en'}}
TABS = ('EgZ2aWRlb3PyBgQKAjoA', 'EgZzaG9ydHPyBgUKA5oBAA==')  # the Videos tab, the Shorts tab
_last = [0.0]


def post(body):
    wait = 2.5 - (time.time() - _last[0])
    if wait > 0:
        time.sleep(wait)
    _last[0] = time.time()
    req = urllib.request.Request('https://www.youtube.com/youtubei/v1/browse?prettyPrint=false',
                                 data=json.dumps({'context': CTX, **body}).encode(),
                                 headers={**HEAD, 'Content-Type': 'application/json'})
    text = urllib.request.urlopen(req, timeout=30).read().decode('utf-8', 'replace')
    if re.search(r'(?i)unusual traffic|recaptcha', text[:5000]) and not text.lstrip().startswith('{'):
        sys.exit('YouTube sent a challenge page. Stopped; try again much later.')
    return json.loads(text)


def walk(o, vids, toks):
    """Collect videos (old and new page formats), Shorts and continuation tokens from a browse response."""
    if isinstance(o, dict):
        if 'videoRenderer' in o:
            v = o['videoRenderer']
            vids[v['videoId']] = {'t': ''.join(x.get('text', '') for x in v.get('title', {}).get('runs', [])),
                                  'when': v.get('publishedTimeText', {}).get('simpleText', ''),
                                  'len': v.get('lengthText', {}).get('simpleText', '')}
        if 'lockupViewModel' in o:
            v = o['lockupViewModel']
            md = v.get('metadata', {}).get('lockupMetadataViewModel', {})
            when = re.search(r'"content": "([^"]*ago)"', json.dumps(md.get('metadata', {})))
            if len(v.get('contentId', '')) == 11:
                vids[v['contentId']] = {'t': md.get('title', {}).get('content', ''),
                                        'when': when.group(1) if when else '', 'len': ''}
        if 'shortsLockupViewModel' in o:
            v = o['shortsLockupViewModel']
            m = re.search(r'"videoId": "([\w-]{11})"', json.dumps(v))
            if m:
                vids[m.group(1)] = {'t': v.get('overlayMetadata', {}).get('primaryText', {}).get('content', ''),
                                    'when': '', 'len': 'Short'}
        if 'continuationCommand' in o:
            toks.append(o['continuationCommand']['token'])
        for x in o.values():
            walk(x, vids, toks)
    elif isinstance(o, list):
        for x in o:
            walk(x, vids, toks)


def fetch(lab, info):
    # (channel_id must be the channel's own: the canonical link on its page, not the first id the page mentions)
    vids = {}
    for tab in TABS:
        toks, done = [], set()
        walk(post({'browseId': info['channel_id'], 'params': tab}), vids, toks)
        while toks and len(done) < 80:
            t = toks.pop(0)
            if t not in done:
                done.add(t)
                walk(post({'continuation': t}), vids, toks)
    (OUT / f'{lab}.json').write_text(json.dumps({'label': lab, 'channel': (info.get('youtube') or [''])[0],
                                                 'id': info['channel_id'], 'fetched': time.strftime('%Y-%m-%d'),
                                                 'videos': vids}, ensure_ascii=False, indent=0))
    return vids


def on_site():
    ids = set()
    for f in DATA.iterdir():
        if f.suffix in ('.xml', '.json'):
            ids |= set(re.findall(r'(?:v=|youtu\.be/|"id": ")([\w-]{11})', f.read_text()))
    return ids


def main():
    args = sys.argv[1:]
    refetch = '--refetch' in args
    only = [a for a in args if not a.startswith('--')]
    OUT.mkdir(parents=True, exist_ok=True)
    labels = {k: v for k, v in json.loads((DATA / 'sources.json').read_text())['labels'].items() if v.get('channel_id')}
    skipped = json.loads((DATA / 'skipped_videos.json').read_text())['videos']
    have = on_site()
    lines = ['# New videos on the channels we watch', '']
    total = 0
    for lab, info in labels.items():
        if only and lab not in only:
            continue
        f = OUT / f'{lab}.json'
        if refetch or not f.exists():
            vids = fetch(lab, info)
        else:
            vids = json.loads(f.read_text())['videos']
        new = {k: v for k, v in vids.items() if k not in have and k not in skipped}
        print(f'{lab:8} {len(vids):4} on the channel, {len(new):4} new', flush=True)
        if new:
            lines += [f'## {lab}: {(info.get("youtube") or [""])[0]} ({len(new)} new of {len(vids)})', '']
            for k, v in new.items():
                lines.append(f'- https://www.youtube.com/watch?v={k}  {v["t"]}  [{v["len"] or "?"}{", " + v["when"] if v["when"] else ""}]')
            lines.append('')
            total += len(new)
    (OUT / 'new.md').write_text('\n'.join(lines) + '\n')
    print(f'{total} new videos; listed in {OUT / "new.md"}')


if __name__ == '__main__':
    main()
