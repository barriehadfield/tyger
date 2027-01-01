#!/usr/bin/env python3
"""Check every video's source label against its real YouTube channel (via YouTube oEmbed).

    python3 -I tools/aikido/check_channels.py [aikido/index.html]

Answers are cached in .cache/oembed.json, so only new videos are looked up. Requests are paced;
it stops at the first refusal and never tries to get past a CAPTCHA. Channel names per label are
in data/sources.json ("youtube").
"""
import html
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from sitegen import config  # noqa: E402
from sitegen.xref import read_full  # noqa: E402

CACHE = os.path.join(config.CACHE, "oembed.json")


def page_videos(h):
    """video id -> set of labels it carries on the page"""
    out = {}
    for m in re.finditer(r'<span class="vid vid-\w+"[^>]*><a class="yt" href="([^"]+)"[^>]*>.*?</a>(.*?)</span></span>', h, re.S):
        v = re.search(r"(?:v=|youtu\.be/)([\w-]{11})", html.unescape(m.group(1)))
        if not v:
            continue
        lab = re.search(r'<span class="src" data-l="(\w+)">', m.group(2))
        out.setdefault(v.group(1), set()).add(lab.group(1) if lab else None)
    return out


def main(argv):
    out = argv[0] if argv else config.OUT
    vids = page_videos(read_full(out))  # the page and xref.html
    cache = json.load(open(CACHE)) if os.path.exists(CACHE) else {}
    todo = [v for v in vids if v not in cache]
    print(f"{len(vids)} videos, {len(todo)} to look up")
    for i, v in enumerate(todo):
        u = "https://www.youtube.com/oembed?format=json&url=" + urllib.parse.quote(f"https://www.youtube.com/watch?v={v}")
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0"}), timeout=20) as r:
                d = json.load(r)
                cache[v] = {"channel": d.get("author_name", ""), "title": d.get("title", "")}
        except urllib.error.HTTPError as e:
            if e.code in (401, 403, 404):  # 401: embedding disabled; 404: removed or private
                cache[v] = {"channel": None, "status": e.code}
            else:
                print(f"stopped: HTTP {e.code} from YouTube; try again later")
                break
        except OSError as e:
            print(f"stopped: {e}")
            break
        time.sleep(0.4)
        if i % 50 == 49:
            print(f"  {i + 1} looked up")
    os.makedirs(os.path.dirname(CACHE), exist_ok=True)
    json.dump(cache, open(CACHE, "w"), ensure_ascii=False, indent=0)
    chan = {c: lab for lab, v in config.SOURCES["labels"].items() for c in v["youtube"]}
    bad, gone = [], []
    for v, labs in vids.items():
        c = cache.get(v)
        if not c:
            continue
        if c.get("channel") is None:
            gone.append(f"{v} (HTTP {c.get('status')})")
            continue
        want = chan.get(c["channel"])
        if want is None:
            bad.append(f"{v}: channel '{c['channel']}' is not in sources.json; labelled {sorted(map(str, labs))}")
        elif labs != {want}:
            bad.append(f"{v}: labelled {sorted(map(str, labs))}, channel '{c['channel']}' is {want}  ({c.get('title', '')[:50]})")
    for g in gone:
        print("  not embeddable or gone: " + g)
    for x in bad:
        print("MISMATCH " + x)
    print("labels match channels" if not bad else f"{len(bad)} mismatches")
    return not bad


if __name__ == "__main__":
    sys.exit(0 if main(sys.argv[1:]) else 1)
