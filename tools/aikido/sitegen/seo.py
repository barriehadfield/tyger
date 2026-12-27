"""One small static page per technique (aikido/<key>/index.html), for search engines and anyone arriving from a search:
the technique's names, meaning, notes with their sources and its videos by style, read back from the finished library
page (llms.techniques), with a link into the library. Also videos.json (every video with its channel, style and
techniques). Written by build.py after the page; listed in the sitemap and llms.txt (llms.py). Never hand-edit them.
"""
import datetime
import html
import json
import os
import re

from .llms import STYLE, URL, techniques

BRAND = "Takemusu aikido video library"
NEW_TAB = 'target="_blank" rel="noopener noreferrer"'
CSS = """:root{--bg:#2a2a2a;--ink:#ececec;--mute:#a8a8a8;--line:#444;--or:#FFA500;--kai:#5ec4b6;--oth:#b39ddb}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.6 Poppins,system-ui,sans-serif}
a{color:var(--or)}.w{max-width:820px;margin:0 auto;padding:18px 16px 40px}
.top{display:flex;justify-content:space-between;gap:12px;align-items:center;border-bottom:1px solid var(--line);padding-bottom:12px}
.top a{text-decoration:none;font-weight:700}.top small{color:var(--mute);font-weight:400}
h1{font-size:30px;line-height:1.2;margin:26px 0 6px;color:var(--or)}h2{font-size:20px;margin:30px 0 8px}
.mean{color:var(--mute);margin:0 0 16px}.go{display:inline-block;border:1px solid var(--or);border-radius:8px;padding:8px 14px;text-decoration:none;font-weight:600}
ul{padding-left:20px}li{margin:4px 0}.ch{color:var(--mute);font-size:14px}.n{color:var(--mute);font-size:14px}
.cite{color:var(--mute);font-size:13px}h2.iw{color:var(--or)}h2.kai{color:var(--kai)}h2.oth{color:var(--oth)}
footer{margin-top:36px;border-top:1px solid var(--line);padding-top:12px;color:var(--mute);font-size:13px}"""


def esc(s):
    return html.escape(s, quote=True)


def cut(s, n):
    return s if len(s) <= n else s[: n - 1].rsplit(" ", 1)[0].rstrip(",;:") + "…"


def page_for(key, names, mean, summ, points, vids):
    first = names.split(" / ")[0]
    title = f"{first[:1].upper() + first[1:]}: aikido videos, Iwama and Kai | {BRAND}"
    n = sum(len(v) for v in vids.values())
    desc = cut(f"{mean}. {n} videos of {first} from Iwama, Kai and other aikido styles, with notes and their sources.", 155)
    url = f"{URL}{key}/"
    ld = {"@context": "https://schema.org", "@graph": [
        {"@type": "WebPage", "name": title, "url": url, "description": desc, "inLanguage": "en-GB",
         "isPartOf": {"@type": "WebSite", "name": BRAND, "url": URL}, "isAccessibleForFree": True},
        {"@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": BRAND, "item": URL},
            {"@type": "ListItem", "position": 2, "name": names, "item": url}]}]}
    srcs = sorted({r for _, refs in points for r in refs})
    notes = "".join(f"<p>{esc(p)}</p>" for p in summ)
    if points:
        notes += "<h3>Key points</h3><ul>" + "".join(
            f'<li>{esc(pt)} <span class="cite">' + " ".join(f'[<a href="{esc(u)}" {NEW_TAB}>{k}</a>]' for k, _, u in refs)
            + "</span></li>" for pt, refs in points) + "</ul>"
        notes += '<p class="cite">Sources: ' + "; ".join(
            f'[{k}] <a href="{esc(u)}" {NEW_TAB}>{esc(t)}</a>' for k, t, u in srcs) + "</p>"
    lists = ""
    for st in ("iw", "kai", "oth"):
        if vids.get(st):
            lists += f'<h2 class="{st}">{STYLE[st]} <span class="n">({len(vids[st])})</span></h2><ul>' + "".join(
                f'<li><a href="{esc(u)}" {NEW_TAB}>{esc(t)}</a>' + (f' <span class="ch">{esc(c)}</span>' if c else "") + "</li>"
                for t, c, u in vids[st]) + "</ul>"
    # a technique with no videos yet is a thin page: kept for links, but not indexed and not in the sitemap
    robots = '' if n else '<meta name="robots" content="noindex">\n'
    return f"""<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="referrer" content="no-referrer">
{robots}<title>{esc(title)}</title>
<meta name="description" content="{esc(desc)}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="{BRAND}">
<meta property="og:title" content="{esc(names)}: aikido videos and notes">
<meta property="og:description" content="{esc(desc)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{URL}share.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#333333">
<link href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><circle cx='50' cy='50' r='50' fill='%23FFA500'/></svg>" rel="icon" type="image/svg+xml">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;600;700&display=swap">
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>
<style>{CSS}</style>
</head>
<body><div class="w">
<div class="top"><a href="{URL}">{BRAND}</a><small>free · Iwama and Kai</small></div>
<h1>{esc(names)}</h1>
<p class="mean">{esc(mean)}</p>
<p><a class="go" href="{URL}#tech-{key}">Watch in the library ›</a></p>
{('<h2>About ' + esc(first) + '</h2>' + notes) if notes else ''}
{lists}
<footer>Videos are linked, not copied, and stay with their owners. Learn aikido from a qualified teacher.
<a href="{URL}">{BRAND}</a></footer>
</div></body>
</html>
"""


def write(out_html):
    page = open(out_html, encoding="utf-8").read()
    root = os.path.dirname(out_html)
    keys = re.findall(r'<h3 id="tech-([^"]+)"', page[page.find('id="techniques"'):])
    techs = techniques(page)
    written, videos = [], {}
    for key, (names, mean, summ, points, vids) in zip(keys, techs):
        d = os.path.join(root, key)
        os.makedirs(d, exist_ok=True)
        with open(os.path.join(d, "index.html"), "w", encoding="utf-8") as f:
            f.write(page_for(key, names, mean, summ, points, vids))
        if any(vids.values()):
            written.append((key, names))
        for st, vs in vids.items():
            for t, c, u in vs:
                vid = re.search(r"v=([\w-]{11})", u)
                if not vid:
                    continue
                e = videos.setdefault(vid.group(1), {"title": t, "url": u, "channel": c, "style": STYLE[st], "techniques": []})
                e["techniques"].append(names)
    with open(os.path.join(root, "videos.json"), "w", encoding="utf-8") as f:
        json.dump({"about": f"Videos filed under techniques in the {BRAND} ({URL}), with channel and style. "
                            "The videos belong to their owners.", "updated": datetime.date.today().isoformat(),
                   "videos": [dict(id=k, **v) for k, v in videos.items()]}, f, ensure_ascii=False, indent=1)
    return written
