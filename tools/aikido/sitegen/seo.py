"""One small static page per technique (aikido/<key>/index.html), for search engines and anyone arriving from a search:
the technique's names, meaning, notes with their sources and its videos by style, read back from the finished library
page (llms.techniques), with a link into the library. Also videos.json (every video with its channel, style and
techniques). Written by build.py after the page; listed in the sitemap and llms.txt (llms.py). Never hand-edit them.
"""
import datetime
import glob
import html
import json
import os
import re

from . import lastmod
from .xref import read_full
from .config import ATTACK_ITEMS, SHARE_PNG, ATTACKS, SOURCES, TECHNIQUES, TECH_NOTES, TITLE_PEOPLE, load, tech_for
from .principles import PR
from .llms import LICENCE, LICENCE_URL, STYLE, URL, techniques
from .markup import slug

BRAND = "Takemusu video library"
NEW_TAB = 'target="_blank" rel="noopener noreferrer"'
CSS = """:root{--bg:#2a2a2a;--ink:#ececec;--mute:#a8a8a8;--line:#444;--or:#FFA500;--kai:#5ec4b6;--oth:#b39ddb}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.6 Poppins,system-ui,sans-serif}
a{color:var(--or)}.w{max-width:820px;margin:0 auto;padding:18px 16px 40px}
.top{display:flex;justify-content:space-between;gap:12px;align-items:center;border-bottom:1px solid var(--line);padding-bottom:12px}
.top a{text-decoration:none;font-weight:700}.top small{color:var(--mute);font-weight:400}
h1{font-size:30px;line-height:1.2;margin:26px 0 6px;color:var(--or)}h2{font-size:20px;margin:30px 0 8px}
.mean{color:var(--mute);margin:0 0 8px}.lib{margin:0 0 16px}.go{display:inline-block;border:1px solid var(--or);border-radius:8px;padding:8px 14px;text-decoration:none;font-weight:600}
ul{padding-left:20px}li{margin:4px 0}.ch{color:var(--mute);font-size:14px}.n{color:var(--mute);font-size:14px}
.cite{color:var(--mute);font-size:13px}h2.iw{color:var(--or)}h2.kai{color:var(--kai)}h2.oth{color:var(--oth)}
.lbl{display:inline-block;font-size:12px;font-weight:600;border-radius:4px;padding:0 6px;color:#222}.lbl.iw{background:var(--or)}.lbl.kai{background:var(--kai)}.lbl.oth{background:var(--oth)}
table{border-collapse:collapse;width:100%;font-size:14px}th,td{border-bottom:1px solid var(--line);padding:6px 8px;text-align:left;vertical-align:top}
.tw{overflow-x:auto}details{margin:8px 0}summary{cursor:pointer;font-weight:600}h3 a,h4 a{color:inherit}.anchor{display:none}
nav.crumb{font-size:14px;color:var(--mute);margin-top:10px}nav.crumb a{color:var(--mute)}.tl li{margin:6px 0}
.chan-h{display:block;font-weight:600}.chan-tn{display:block}.chan-tc{white-space:nowrap;color:var(--mute)}
@media (max-width:640px){.chan-tab,.chan-tab tbody,.chan-tab tr,.chan-tab td,.chan-tab th{display:block;width:auto}.chan-tab thead{display:none}
.chan-tab td{border:0;padding:2px 0}.chan-tab tr{border-bottom:1px solid var(--line);padding:8px 0}}
.aicon{width:22px;height:22px;vertical-align:-5px;margin-right:6px}.aicon.sm{width:17px;height:17px;vertical-align:-3px;margin-right:4px}.chips a{display:inline-block;margin:0 10px 6px 0}.chips a span:last-child{color:var(--mute)}.chips a span:last-child::before{content:"· "}.niw{color:var(--or)}.nkai{color:var(--kai)}.noth{color:var(--oth)}.sub{color:var(--mute);margin:0 0 8px}th.c-iw{color:var(--or)}th.c-kai{color:var(--kai)}.vid{display:block}.pr h3{margin:26px 0 2px;font-size:18px}.pr ol{font-size:14px;color:var(--mute)}.pr .h{font-weight:600;margin:10px 0 2px}
footer{margin-top:36px;border-top:1px solid var(--line);padding-top:12px;color:var(--mute);font-size:13px}"""


LICENCE_LINE = (f'The site’s own text and data are free to reuse under <a href="{LICENCE_URL}" {NEW_TAB}>{LICENCE}</a>, '
                f'crediting the {BRAND} ({URL}); videos and linked sources belong to their owners.')
FOOT = (f'<footer>Updated {{{{MOD}}}}. Videos are linked, not copied, and stay with their owners. Learn aikido from a qualified '
        f'teacher. {LICENCE_LINE} <a href="{URL}">{BRAND}</a></footer>')


def channels():
    """{@handle: (channel title, its card on the channels page)}, from channels.json and the labels' handles."""
    out = {}
    for c in load("channels.json")["channels"]:
        for lab in c["labels"]:
            h = SOURCES["labels"].get(lab, {}).get("handle")
            if h:
                out.setdefault(h, (re.sub(r"[*_]", "", c["title"]), f"{URL}channels/#chan-{slug(c['labels'][0])}"))
    return out


CHANNELS = channels()
PEOPLE = sorted(TITLE_PEOPLE.items(), key=lambda kv: -len(kv[0]))


def teacher(title):
    """A teacher named in the video's own title (title_people, longest key first), else ''."""
    t = title.lower()
    return next((name for k, name in PEOPLE if k in t), "")


def esc(s):
    return html.escape(s, quote=True)


def cut(s, n):
    return s if len(s) <= n else s[: n - 1].rsplit(" ", 1)[0].rstrip(",;:") + "…"


STATIC = [("about", "About the library"), ("principles", "Principles"), ("techniques", "All techniques"),
          ("attacks", "By attack"), ("syllabus", "Syllabus"), ("channels", "Video channels")]
NAV = '<nav class="crumb">' + " · ".join(f'<a href="{URL}{k}/">{n}</a>' for k, n in STATIC) + "</nav>"


def shell(url, title, desc, h1, body, crumbs, og_type="website"):
    """A plain static page: head tags for search and sharing, one h1, the site's look without its script."""
    ld = {"@context": "https://schema.org", "@graph": [
        {"@type": "WebPage", "name": title, "url": url, "description": desc, "inLanguage": "en-GB",
         "isPartOf": {"@type": "WebSite", "name": BRAND, "url": URL}, "isAccessibleForFree": True,
         "dateModified": "{{MODISO}}", "license": LICENCE_URL},
        {"@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": i + 1, "name": n, "item": u} for i, (n, u) in enumerate([(BRAND, URL)] + crumbs)]}]}
    return f"""<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="referrer" content="no-referrer">
<title>{esc(title)}</title>
<meta name="description" content="{esc(desc)}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="{og_type}">
<meta property="og:site_name" content="{BRAND}">
<meta property="og:title" content="{esc(h1)}">
<meta property="og:description" content="{esc(desc)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{URL}{SHARE_PNG}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#333333">
<link href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><circle cx='50' cy='50' r='50' fill='%23FFA500'/></svg>" rel="icon" type="image/svg+xml">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;600;700&display=swap">
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>
<style>{CSS}</style>
</head>
<body><div class="w">
<div class="top"><a href="{URL}">{BRAND}</a><small>free · Iwama and Kai</small></div>
{NAV}
<h1>{esc(h1)}</h1>
{body}
{FOOT}
</div></body>
</html>
"""


def local_links(h):
    """The library's in-page links (#x) point back into the library from a separate page."""
    return re.sub(r'href="#', f'href="{URL}#', h)


def section(page, sid):
    """A finished section of the library page, without its own header."""
    i = page.find(f'<section class="tab" id="{sid}">')
    b = page.find("</section>", i)
    h = page[i:b]
    return local_links(re.sub(r"^<section[^>]*>(<header.*?</header>)?", "", h, flags=re.S))


def about_page(page, techs, keys):
    n = len(set(re.findall(r'data-u="https://www\.youtube\.com/watch\?v=([\w-]{11})', page)))
    n = round(n, -1)
    tae = "https://traditionalaikido.eu/onewebmedia/TAE%20Syllabus%202025_final_en.docx.pdf"
    body = f"""<p class="mean">A free, unofficial library of {LIB_SIZE} aikido videos from YouTube, sorted by technique and by grade,
for two syllabuses in the Takemusu (Iwama) tradition.</p>
<p><a class="go" href="{URL}">Open the library ›</a></p>
<h2>What it is</h2>
<p>The {BRAND} gathers short, focused YouTube videos of aikido techniques from teachers and dojos, and files each one
under the technique it shows: the pins (ikkyo to rokkyo), the throws (shiho nage, irimi nage, kote gaeshi, kokyu nage
and more), the foundations (tai sabaki, ukemi, shikko), sword and staff (bokken basics, ken and jo suburi, happo giri, ken awase, kumitachi, the jo kata, kumijo, ken tai jo) and the
ways of practising (suwari waza, hanmi handachi, ushiro waza, buki dori). It is a personal reference, offered free for
anyone’s benefit. It doesn’t replace a teacher.</p>
<h2>The two syllabuses</h2>
<ul>
<li><b>Traditional Aikido Europe (Iwama)</b>: the <a href="{tae}" {NEW_TAB}>TAE Grading Syllabus, December 2025</a>, 6th to 1st kyu.</li>
<li><b>Takemusu Aikido Kai</b>: the Takemusu Aikido Kai Norwich grading syllabus, 7th to 1st kyu, available on request from the club.</li>
</ul>
<p>The library’s Syllabus tab lists what each grade asks for, stage by stage, with videos for every item. Visitors choose the syllabus they follow, or see both side by side.</p>
<h2>Iwama, Kai and other styles</h2>
<p>Every video is tagged by its teacher’s line: <span class="lbl iw">Iwama</span> for Morihiro Saito’s line,
<span class="lbl kai">Kai</span> for Takemusu Aikido Kai, and <span class="lbl oth">Aikido</span> for every other line.
Where a teacher’s Iwama lineage can’t be confirmed, the video is tagged Aikido. Each video also names its YouTube channel;
every channel, with who runs it and its lineage, is listed under <a href="{URL}channels/">Video channels</a>.</p>
<h2>How videos are chosen</h2>
<ul>
<li>Focused videos of one technique or topic, checked before they are added. Whole classes and seminars are kept apart, under Seminars, with chapter links.</li>
<li>Videos are linked, never copied: they play in YouTube’s own player and stay with their owners.</li>
<li>Teachers are credited only where a video’s own title or description names them.</li>
</ul>
<h2>Notes and sources</h2>
<p>Each technique has short notes: what the name means and key points, each citing its source. A statement about how
Iwama or Kai practise needs a source of that style (such as Traditional Aikido Europe, the Takemusu Aikido Online Dojo,
Morihiro Saito’s writings, or the Takemusu Aikido Kai clubs); general sources are used only for what a word means or for
general history.</p>
{section(page, "ref-sources-and-credits")}
<h2>Tracking your progress</h2>
<p>Visitors can mark each technique Aware, Learning, Practising or Confident, and each video Watched, Favourite or Not
useful. Progress stays in the browser, or follows you to any device if you sign in with a name and password. Which
videos are opened and marked is counted anonymously, and that can be switched off.</p>
<h2>Techniques</h2>
<p>Each has its own page with its names, meaning, notes and videos: see <a href="{URL}techniques/">all techniques</a>.</p>
<h2>For language models and tools</h2>
<ul>
<li><a href="{URL}llms-full.txt">llms-full.txt</a>: every technique as Markdown, with notes, sources and videos.</li>
<li><a href="{URL}videos.json">videos.json</a>: every video filed under a technique, with channel, style and teacher.</li>
<li><a href="https://tyger.com/llms.txt">llms.txt</a>: a map of the site for language models.</li>
</ul>
<h2>Reusing this</h2>
<p>The site’s own text and data (the notes, names, meanings and video lists) are free to reuse under
<a href="{LICENCE_URL}" {NEW_TAB}>{LICENCE}</a>: credit the {BRAND} and link to {URL}. The videos belong to their owners,
and the notes paraphrase the sources they cite.</p>
<h2>Feedback</h2>
<p>Corrections and suggestions are welcome: <a href="mailto:barrie@tyger.com?subject=Aikido%20site%20feedback">email</a>.</p>"""
    return shell(f"{URL}about/", f"About the {BRAND}: aikido videos for Iwama and Kai",
                 cut(f"What the {BRAND} is: {LIB_SIZE} free aikido videos sorted by technique and grade for the TAE (Iwama) "
                     "and Takemusu Aikido Kai syllabuses, with sourced notes.", 155),
                 f"About the {BRAND}", body, [("About", f"{URL}about/")])


def techniques_page(techs, keys):
    by = dict(zip(keys, techs))
    body = ['<p class="mean">Every technique in the library, with its names, what it means and how many videos it has.</p>']
    for title, items in TECHNIQUES:
        body.append(f"<h2>{esc(title)}</h2><ul class=\"tl\">")
        for t in items:
            if t.key not in by:
                continue
            names, mean, _, _, vids = by[t.key]
            n = sum(len(v) for v in vids.values())
            body.append(f'<li><a href="{URL}{t.key}/"><b>{esc(names)}</b></a>: {esc(mean)}'
                        + (f' <span class="n">({n} video{"s" if n != 1 else ""})</span>' if n else "") + "</li>")
        body.append("</ul>")
    return shell(f"{URL}techniques/", f"Aikido techniques: pins, throws, weapons | {BRAND}",
                 "Every aikido technique in the library, from ikkyo to kokyu nage, ken and jo: names, meaning and videos "
                 "from Iwama, Kai and other styles.", "Aikido techniques", "\n".join(body),
                 [("Techniques", f"{URL}techniques/")])


def channels_page(page):
    body = '<p class="mean">The YouTube channels the library’s videos come from: who runs each, its lineage and style, and why it’s here.</p>' + section(page, "ref-video-channels")
    body = re.sub(r"<h2[^>]*>Video channels.*?</h2>", "", body, count=1, flags=re.S)
    body = body.replace(f'href="{URL}#chan-', 'href="#chan-')  # the detail cards are on this page too
    return shell(f"{URL}channels/", f"Aikido YouTube channels: Iwama, Kai and others | {BRAND}",
                 "The aikido YouTube channels behind the library, by line: Iwama (Morihiro Saito), Takemusu Aikido Kai and "
                 "other styles, with who runs each and its lineage.", "Video channels", body,
                 [("Video channels", f"{URL}channels/")])


TAG = {"iw": "Iwama", "kai": "Kai", "oth": "Aikido"}


def principles_page():
    """Every principle (principles.json) with its statement, techniques, videos and sources, grouped by theme."""
    from .config import handle, lab_cat
    from .principles import PRINCIPLES, TECH_BY_KEY
    body = [f'<p class="mean">The ideas behind every technique in Takemusu aikido, in plain words. Each comes with the '
            f'techniques it shows in, videos, and its sources: Traditional Aikido Europe, Morihiro Saito and Hitohiro Saito '
            f'for Iwama, and the Takemusu Aikido Kai clubs for Kai.</p>'
            f'<p><a class="go" href="{URL}#principles">Open the principles in the library ›</a></p><div class="pr">']
    for th in PRINCIPLES["themes"]:
        body.append(f"<h2>{esc(th['name'])}</h2>")
        for k in th["keys"]:
            p = PR[k]
            body.append(f'<h3 id="pr-{k}">{esc(p["name"])}</h3><p class="sub">{esc(p["sub"])}</p>')
            if p.get("style"):
                body.append(f'<p class="n"><span class="lbl {p["style"]}">{TAG[p["style"]]}</span> This principle comes from {TAG[p["style"]]} sources.</p>')
            body.append(f"<p>{esc(p['statement'])}</p>")
            techs = [TECH_BY_KEY[t] for t in p.get("techniques", []) if t in TECH_BY_KEY and t in INDEXED]
            if techs:
                body.append('<p class="h">Techniques</p><p>' + " · ".join(
                    f'<a href="{URL}{t.key}/">{esc(" / ".join(n for n, _ in t.names))}</a>' for t in techs) + "</p>")
            if p.get("videos"):
                body.append('<p class="h">Watch</p><ul>')
                for v in p["videos"]:
                    vid, lab, title = v[:3]
                    u = f"https://www.youtube.com/watch?v={vid}" + (f"&t={v[3]}s" if len(v) > 3 and v[3] else "")
                    body.append(f'<li><a href="{esc(u)}" {NEW_TAB}>{esc(title)}</a> {video_meta(lab_cat(lab), title, handle(lab))}</li>')
                body.append("</ul>")
            if p.get("sources"):
                body.append(f'<details><summary>Sources ({len(p["sources"])})</summary><ol>' + "".join(
                    f'<li><span class="lbl {x["style"]}">{TAG[x["style"]]}</span> {esc(x["text"])} '
                    f'<a href="{esc(x["url"])}" {NEW_TAB}>Source</a></li>' for x in p["sources"]) + "</ol></details>")
    body.append("</div>")
    n = len(PR)
    return shell(f"{URL}principles/", f"Takemusu aikido principles: kihon, awase, musubi, zanshin | {BRAND}",
                 cut(f"The {n} principles behind Takemusu (Iwama) aikido, from kihon and riai to awase, musubi, kuzushi "
                     "and zanshin: each with sources, techniques and videos.", 155),
                 "Principles of Takemusu aikido", "\n".join(body), [("Principles", f"{URL}principles/")])


def tech_links(h):
    """A technique named in a library section opens the video window there; here it links to its own page."""
    h = re.sub(r'<a ([^>]*?)data-tech="([\w-]+)"([^>]*?)href="[^"]*"', lambda m: f'<a {m.group(1)}href="{URL}{m.group(2)}/"{m.group(3)}', h)
    return re.sub(r'href="#tech-([\w-]+)"', lambda m: f'href="{URL}{m.group(1)}/"', h)


def attacks_page(page):
    body = section(page, "attacks")
    body = tech_links(body.replace(f'href="{URL}#attack', 'href="#attack'))
    return shell(f"{URL}attacks/", f"Aikido techniques by attack: strikes, grabs, weapons | {BRAND}",
                 "Aikido techniques by attack in the TAE (Iwama) and Takemusu Aikido Kai syllabuses: shomen uchi, yokomen "
                 "uchi, tsuki, katate dori, kata dori and more.", "Aikido techniques by attack",
                 f'<p><a class="go" href="{URL}#attacks">Open the index in the library ›</a></p>' + body,
                 [("By attack", f"{URL}attacks/")])


def syllabus_page():
    """The grade checklists of both syllabuses (doc.SYL, from grades.xml), each item linked to its technique's page."""
    from . import doc
    tae = "https://traditionalaikido.eu/onewebmedia/TAE%20Syllabus%202025_final_en.docx.pdf"

    def item(li):
        keys = [k for k in (re.search(r'data-techs="([^"]*)"', li) or re.search("()", "")).group(1).split() if k in INDEXED]
        h = re.sub(r"</?(label|input)[^>]*>", "", li)
        h = re.sub(r'<a class="term"[^>]*>(.*?)</a>', r"\1", h)
        h = re.sub(r"^<li[^>]*>\s*(<span>)?|(</span>)?\s*</li>$", "", h.strip()).strip()
        if len(keys) == 1 and "<a " not in h:
            h = f'<a href="{URL}{keys[0]}/">{h}</a>'
        elif keys:
            h += ' <span class="n">(' + ", ".join(f'<a href="{URL}{k}/">{esc(k.replace("-", " "))}</a>' for k in keys) + ")</span>"
        return f"<li>{local_links(h)}</li>"

    body = [f'<p class="mean">What each grade asks for, 6th to 1st kyu in the TAE (Iwama) syllabus and 7th to 1st kyu in the '
            f'Takemusu Aikido Kai syllabus, with a page of videos for every technique.</p>'
            f'<p><a class="go" href="{URL}#syllabus">Open the Syllabus tab in the library ›</a></p>'
            f'<ul><li><b>Iwama</b>: the <a href="{tae}" {NEW_TAB}>TAE Grading Syllabus, December 2025</a>, from Traditional Aikido Europe.</li>'
            f'<li><b>Kai</b>: the Takemusu Aikido Kai Norwich grading syllabus, available on request from the club.</li></ul>'
            '<h2>Grade map</h2><p class="n">The library pairs the grades in stages; the pairing is the library’s own, not official.</p>'
            '<div class="tw"><table><thead><tr><th>Stage</th><th class="c-iw">Iwama</th><th class="c-kai">Kai</th></tr></thead><tbody>'
            + "".join(f'<tr><td>{esc(r["n"])}</td><td>{esc(r["iw"])}</td><td>{esc(r["kai"])}</td></tr>' for r in doc.STAGES)
            + "</tbody></table></div>"]
    names = {"grades-iwama-tae-grading-syllabus": ("iw", "Iwama: TAE Grading Syllabus"),
             "grades-kai-norwich-club-syllabus": ("kai", "Kai: Takemusu Aikido Kai syllabus")}
    for sid in ("grades-iwama-tae-grading-syllabus", "grades-kai-norwich-club-syllabus"):
        st, title = names[sid]
        body.append(f'<h2 class="{st}">{title}</h2>')
        for grade, lis in doc.SYL.get(sid, []):
            body.append(f"<h3>{esc(grade)}</h3><ul>" + "".join(item(li) for li in lis) + "</ul>")
        for grade, h in doc.SYL_REF.get(sid, []):
            h = re.sub(r'<a class="term"[^>]*>(.*?)</a>', r"\1", h)
            body.append(f"<h3>{esc(grade)}</h3>" + local_links(re.sub(r"</?div[^>]*>", "", f"<p>{h}</p>")))
    return shell(f"{URL}syllabus/", f"Aikido grading syllabus, kyu grades: TAE (Iwama) and Kai | {BRAND}",
                 "What each aikido kyu grade asks for in the TAE (Iwama) and Takemusu Aikido Kai syllabuses, 7th to 1st kyu, "
                 "with videos for every technique.", "Aikido grading syllabuses: Iwama and Kai", "\n".join(body),
                 [("Syllabus", f"{URL}syllabus/")])


def video_meta(st, title, handle):
    """After a video's link: its style tag, the teacher its title names, and its channel by name (linked to its card)."""
    who = teacher(title)
    name, card = CHANNELS.get(handle, (handle, ""))
    ch = (f'<a href="{card}">{esc(name)}</a>' if card else esc(name)) + (f" ({esc(handle)})" if handle and name != handle else "")
    return (f'<span class="lbl {st}">{TAG[st]}</span>' + (f" {esc(who)}," if who else "")
            + (f' <span class="ch">{ch}</span>' if handle else ""))


def _attacks_by_tech():
    names = {k: n.split(" / ")[0] for k, n, _ in ATTACKS}
    out = {}
    for atk, tech, *_ in ATTACK_ITEMS:
        for k in tech_for(tech):
            if atk in names and (names[atk], atk) not in out.setdefault(k, []):
                out[k].append((names[atk], atk))
    return out


ATTACKS_BY_TECH = _attacks_by_tech()
GROUP_OF = {t.key: (g, items) for g, items in TECHNIQUES for t in items}
INDEXED = set()  # filled by write(): the technique pages with videos, the only ones worth linking


def related(key):
    """Links from a technique page: the attacks the Index by attack files it under, and the other techniques in its group."""
    out = ""
    prs = [k for k in TECH_NOTES.get(key, {}).get("principles", []) if k in PR]
    if prs:  # each opens its reading panel in the library (44-principles.js reads #pr-<key> on load)
        out += ("<h2>Principles</h2><ul>" + "".join(
            f'<li><a href="{URL}#pr-{k}">{esc(PR[k]["name"])}</a>: {esc(PR[k]["sub"][:1].lower() + PR[k]["sub"][1:])}</li>'
            for k in prs) + "</ul>")
    atks = ATTACKS_BY_TECH.get(key, [])
    if atks:
        out += ("<h2>Attacks</h2><p>In the library’s Index by attack under: " + ", ".join(
            f'<a href="{URL}#attack-{a}">{esc(n)}</a>' for n, a in atks) + ".</p>")
    g, items = GROUP_OF.get(key, ("", []))
    others = [t for t in items if t.key != key and t.key in INDEXED]
    if others:
        out += (f"<h2>More in {esc(g.split(':')[0])}</h2><p>" + " · ".join(
            f'<a href="{URL}{t.key}/">{esc(t.names[0][0])}</a>' for t in others) + "</p>")
    return out


# the library's size, as the site says it everywhere (CLAUDE.md: "around 1,000" until the count passes 1,000)
LIB_SIZE = "around 1,000"
N_TECH = sum(len(items) for _, items in TECHNIQUES)


def search_names(key, names):
    """The name a technique page leads with, and one other name: the name matching the page's address (people search
    "tanto dori", which the syllabus calls tanken dori), else a name ending in it (jo-kata: "31 jo kata"), else the key
    itself, which names the group ("ken awase" for migi and hidari, go and shichi no awase)."""
    ns = names.split(" / ")
    k = key.replace("-", " ")
    lead = (next((x for x in ns if slug(x) == key), None) or next((x for x in ns if x.endswith(" " + k)), None) or k)
    alt = next((x for x in ns if x != lead), "")
    return lead, alt


def page_for(key, names, mean, summ, points, vids):
    first = names.split(" / ")[0]
    lead, alt = search_names(key, names)
    n = sum(len(v) for v in vids.values())
    cap = lead[:1].upper() + lead[1:]
    # the searched name and the count first (Barrie, 31 Dec 2026: a searcher should see it is a library of videos)
    title = (f"{cap}{f' ({alt})' if alt else ''}: " + (f"{n} aikido video{'' if n == 1 else 's'}" if n else "aikido notes")
             + f" | {BRAND}")
    gloss = re.split(r"[:.(]", mean)[0].strip()
    gloss = gloss[:1].lower() + gloss[1:]
    have = [s for s, w in (("iw", "Iwama"), ("kai", "Kai"), ("oth", "other")) if vids.get(s)]
    who = {("iw", "kai", "oth"): "Iwama, Kai and other teachers", ("iw", "kai"): "Iwama and Kai teachers",
           ("iw", "oth"): "Iwama and other teachers", ("kai", "oth"): "Kai and other teachers", ("iw",): "Iwama teachers",
           ("kai",): "Kai teachers", ("oth",): "aikido teachers"}.get(tuple(have), "aikido teachers")
    lib = f" Part of a free library of {LIB_SIZE} aikido videos."
    desc = ((f"{n} {lead} video{'' if n == 1 else 's'} ({gloss}) from {who}, with sourced notes." if n
             else f"{cap} ({gloss}): notes with sources. No videos yet.") + lib)
    if len(desc) > 155:  # Google cuts near 155 characters: keep the library sentence, drop the notes
        desc = desc.replace(", with sourced notes.", ".")
    url = f"{URL}{key}/"
    ld = {"@context": "https://schema.org", "@graph": [
        {"@type": "WebPage", "name": title, "url": url, "description": desc, "inLanguage": "en-GB",
         "isPartOf": {"@type": "WebSite", "name": BRAND, "url": URL}, "isAccessibleForFree": True,
         "dateModified": "{{MODISO}}", "license": LICENCE_URL},
        {"@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": BRAND, "item": URL},
            {"@type": "ListItem", "position": 2, "name": names, "item": url}]}]}
    srcs = sorted({r for _, refs in summ + points for r in refs})
    cites = lambda refs: ('<span class="cite">' + " ".join(f'[<a href="{esc(u)}" {NEW_TAB}>{k}</a>]' for k, _, u in refs)
                          + "</span>") if refs else ""
    notes = ("<p>" + " ".join(f"{esc(t)} {cites(refs)}" for t, refs in summ) + "</p>") if summ else ""
    if points:
        notes += "<h3>Key points</h3><ul>" + "".join(f"<li>{esc(pt)} {cites(refs)}</li>" for pt, refs in points) + "</ul>"
    if srcs:
        notes += '<p class="cite">Sources: ' + "; ".join(
            f'[{k}] <a href="{esc(u)}" {NEW_TAB}>{esc(t)}</a>' for k, t, u in srcs) + "</p>"
    lists = ""
    for st in ("iw", "kai", "oth"):
        if vids.get(st):
            lists += f'<h2 class="{st}">{STYLE[st]} <span class="n">({len(vids[st])})</span></h2><ul>' + "".join(
                f'<li><a href="{esc(u)}" {NEW_TAB}>{esc(t)}</a> {video_meta(st, t, c)}</li>' for t, c, u in vids[st]) + "</ul>"
    lists += related(key)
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
<meta property="og:title" content="{esc(cap)}: {n} aikido videos and notes">
<meta property="og:description" content="{esc(desc)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{URL}{SHARE_PNG}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#333333">
<link href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><circle cx='50' cy='50' r='50' fill='%23FFA500'/></svg>" rel="icon" type="image/svg+xml">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;600;700&display=swap">
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>
<style>{CSS}</style>
</head>
<body><div class="w">
<div class="top"><a href="{URL}">{BRAND}</a><small>free · Iwama and Kai</small></div>
{NAV}
<h1>{esc(names)}</h1>
<p class="mean">{esc(mean)}</p>
<p class="lib">One of {N_TECH} techniques in a free library of {LIB_SIZE} aikido videos, sorted by technique and by grade.</p>
<p><a class="go" href="{URL}#tech-{key}">Watch in the library ›</a></p>
{('<h2>About ' + esc(first) + '</h2>' + notes) if notes else ''}
{lists}
{FOOT}
</div></body>
</html>
"""


def yt_cache():
    """{YouTube id: (real title, length)} from the local channel and meta caches (.cache/, not committed), where known."""
    out = {}
    base = os.path.join(os.path.dirname(os.path.dirname(__file__)), ".cache")
    for f in glob.glob(os.path.join(base, "channels", "*.json")):
        try:
            for k, v in json.load(open(f, encoding="utf-8")).get("videos", {}).items():
                out[k] = (v.get("t", ""), v.get("len", ""))
        except (ValueError, OSError):
            pass
    for f in glob.glob(os.path.join(base, "meta", "*.json")):
        try:
            m = json.load(open(f, encoding="utf-8"))
        except (ValueError, OSError):
            continue
        k = os.path.basename(f)[:-5]
        sec = m.get("len") or 0
        out[k] = (m.get("title") or out.get(k, ("", ""))[0],
                  f"{sec // 60}:{sec % 60:02d}" if sec else out.get(k, ("", ""))[1])
    return out


# pages that were techniques and moved (their address stays, so old links and search results still land)
MOVED = {"kubi-shime": ("Kubi shime", "#attack-kubi-shime", "now an attack in the Index by attack")}


def moved_page(name, anchor, why):
    to = URL + anchor
    return (f'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex">'
            f'<meta name="referrer" content="no-referrer"><link rel="canonical" href="{URL}">'
            f'<meta http-equiv="refresh" content="0; url={to}"><title>{esc(name)} | {BRAND}</title></head>'
            f'<body><p>{esc(name)} is {esc(why)}: <a href="{to}">{to}</a></p></body></html>')


def write(out_html):
    page = read_full(out_html)  # with the .xref sections (xref.py)
    root = os.path.dirname(out_html)
    keys = re.findall(r'<h3 id="tech-([^"]+)"', page[page.find('id="techniques"'):])
    techs = techniques(page)
    INDEXED.update(k for k, t in zip(keys, techs) if any(t[4].values()))
    written, videos, yt = [], {}, yt_cache()
    for key, (name, anchor, why) in MOVED.items():
        if key not in keys:
            with open(os.path.join(root, key, "index.html"), "w", encoding="utf-8") as f:
                f.write(moved_page(name, anchor, why))
    for key, (names, mean, summ, points, vids) in zip(keys, techs):
        d = os.path.join(root, key)
        os.makedirs(d, exist_ok=True)
        with open(os.path.join(d, "index.html"), "w", encoding="utf-8") as f:
            f.write(lastmod.stamp(key, page_for(key, names, mean, summ, points, vids)))
        if key in INDEXED:
            written.append((key, names, mean))
        for st, vs in vids.items():
            for t, c, u in vs:
                vid = re.search(r"v=([\w-]{11})", u)
                if not vid:
                    continue
                k = vid.group(1)
                e = videos.get(k)
                if not e:
                    real, length = yt.get(k, ("", ""))
                    name, card = CHANNELS.get(c, (c, ""))
                    e = videos[k] = {"title": t, "youtube_title": real or None, "length": length or None,
                                     "url": u, "channel": name, "channel_handle": c or None,
                                     "channel_url": f"https://www.youtube.com/{c}" if c.startswith("@") else None,
                                     "channel_card": card or None, "style": TAG[st], "teacher": teacher(real or t) or None,
                                     "techniques": [], "pages": []}
                e["techniques"].append(names)
                e["pages"].append(f"{URL}{key}/")
    made = {"about": about_page(page, techs, keys), "principles": principles_page(), "techniques": techniques_page(techs, keys),
            "attacks": attacks_page(page), "syllabus": syllabus_page(), "channels": channels_page(page)}
    for name, html_ in made.items():
        os.makedirs(os.path.join(root, name), exist_ok=True)
        with open(os.path.join(root, name, "index.html"), "w", encoding="utf-8") as f:
            f.write(lastmod.stamp(name, html_))
    written = [(k, n, "") for k, n in STATIC] + written
    with open(os.path.join(root, "videos.json"), "w", encoding="utf-8") as f:
        json.dump({"about": f"Videos filed under techniques in the {BRAND} ({URL}), with title, channel, style "
                            "(Iwama, Kai or Aikido for other lines), the teacher where the video's own title names them, "
                            "and the techniques and pages each is filed under. The videos belong to their owners.",
                   "license": f"{LICENCE} ({LICENCE_URL}) for this data; credit the {BRAND}, {URL}",
                   "updated": datetime.date.today().isoformat(),
                   "videos": [dict(id=k, **{a: b for a, b in v.items() if b is not None}) for k, v in videos.items()]},
                  f, ensure_ascii=False, indent=1)
    return written
