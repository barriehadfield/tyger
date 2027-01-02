"""The build: the doc tabs and generated sections arranged into the page, the side menu, the data the page's script
reads (search names, technique names, people, seminars, channels), the page shell around them, then finish.py."""
import datetime
import json
import os
import re

from .config import (SHARE_PNG, CACHE, DATA, CONCEPTS, LAB_PEOPLE, SOURCES, SYNC_LOCAL, SYNC_URL, TECHNIQUES, TITLE_PEOPLE, ATTACKS,
                     ATTACK_ALIASES, asset, load, page_js)
from .doc import Builder, EN_NAMES, ROWS, harvest
from .finish import finish
from .markers import GRADES, wrap
from .markup import esc, strip_tags, tab_open
from .sections import attack_index, channels_section, links_section, seminars_section
from .syllabus import syllabus_section
from .principles import principles_section
from .techniques import technique_shell
from .text import GLOSS, set_glossary
from .xref import write as write_split

# menu group headings say what each part is; the grade checklists are where progress gets ticked off
NAV_LABELS = {"grades": "Grade by grade", "ref": "Reference", "path": "My aikido path",
              "grades-grade-checklists": ("html", "Grade checklists <span class=\"okmark\">✓</span>")}


def noembed():
    """Videos whose owners block embedding (from check_channels.py's cache): these open on YouTube, not in the dialog."""
    try:
        cache = json.load(open(os.path.join(CACHE, "oembed.json")))
    except (OSError, ValueError):
        return ""
    return " ".join(sorted(k for k, v in cache.items() if v.get("channel") is None and v.get("status") in (401, 403)))


def caption_langs():
    """Videos whose captions aren't English (data/caption_langs.json, from captions.py): {id: language}. The CC button
    asks YouTube for its English translation of that track (80-video-dialog.js)."""
    path = os.path.join(DATA, "caption_langs.json")
    if not os.path.exists(path):
        return "{}"
    return json.dumps(load("caption_langs.json")["videos"], separators=(",", ":"), sort_keys=True).replace("&", "&amp;").replace('"', "&quot;")


def picks():
    """Recommended videos (data/picks.json): a muted star after the title, and Watch opens them first."""
    return " ".join(load("picks.json")["videos"])


def unsure():
    """Videos whose filing is unsure (data/unsure.json): marked with a ? that copies the link."""
    return " ".join(sorted(load("unsure.json")["videos"]))


def name_index(nav):
    """Search's Names group: glossary terms, English names, stage rows, attacks and every menu entry."""
    idx, seen = [], set()
    def add(n, e, h, k):
        key = (n.lower(), h)
        if n and key not in seen:
            seen.add(key)
            idx.append({"n": n, "e": e, "h": h, "k": k})
    for t, (did, short) in GLOSS.items():
        if did:
            add(t, short, "#" + did, "Definition")
    for en, did, ja in EN_NAMES:
        add(en, ja, "#" + did, "Definition")
    for r in ROWS:
        st = r["section"][1].split(":")[0]
        add(r["name"], r["first"][len(r["name"]):].lstrip(": ").split("Howcast")[0].strip(" ."), "#" + r["id"], st)
    attack_ja = {key: ja for key, ja, en in ATTACKS}
    for key, ja, en in ATTACKS:
        for part in ja.split(" / "):
            add(part, en, "#attack-" + key, "By attack")
        add(en.split(":")[0], ja, "#attack-" + key, "By attack")
    for alias, key in ATTACK_ALIASES:
        add(alias, attack_ja[key], "#attack-" + key, "By attack")
    for lvl, hid, title, tab in nav:
        if isinstance(title, tuple):
            title = strip_tags(title[1])
        add(title, "", "#" + hid, "Section")
    return idx


def reference(b, ref_html):
    """Reference gets Seminars (data/seminars.json) at its end. Sources and credits (the end of ref.xml) and Video
    channels (data/channels.json) become two sections at the end of the Techniques tab, after Links, each with its
    own menu entry and keeping its id (ref-sources-and-credits, ref-video-channels, chan-*).
    Returns (Reference html, its nav, the two sections' html, their nav, seminar moments)."""
    sem_html, sem_nav, sem_tech = seminars_section()
    at = ref_html.index('<h2 id="ref-sources-and-credits"')
    end = ref_html.rindex("</section>")
    body = re.sub(r'^<h2 id="ref-sources-and-credits".*?</h2>\s*', "", ref_html[at:end], flags=re.S)
    credits_html = ('<section class="tab" id="ref-sources-and-credits"><header class="tabhead"><p class="kicker">Credits</p>'
                    f'<h1>Sources and credits</h1></header>{body}</section>')
    credits_nav = [(1, "ref-sources-and-credits", "Sources and credits", "sources")]
    chan = re.sub(r'^<h2 id="ref-video-channels".*?</h2>\s*', "", channels_section(), flags=re.S)
    credits_html += ('<section class="tab" id="ref-video-channels"><header class="tabhead"><p class="kicker">Credits</p>'
                     f'<h1>Video channels</h1></header>{chan}</section>')
    credits_nav.append((1, "ref-video-channels", "Video channels", "channels"))
    moved = set(re.findall(r'id="([^"]+)"', ref_html[at:end]))
    refnav = [n for n in b.nav if n[3] == "ref" and n[1] not in moved] + [sem_nav]
    return ref_html[:at] + sem_html + ref_html[end:], refnav, credits_html, credits_nav, sem_tech


def nav_html(nav):
    """The side menu: levels 1-3; a technique entry carries its level mark (data-techs)."""
    out = []
    for lvl, hid, title, tab in nav:
        if lvl > 3:
            continue
        label = title[1] if isinstance(title, tuple) else esc(title)
        tk = f' data-techs="{hid[5:]}"' if lvl == 3 and hid.startswith("tech-") else ""
        extra = f" {title[2]}" if isinstance(title, tuple) and len(title) > 2 else ""
        out.append(f'<a class="l{lvl}{" tk" if tk else ""}{extra}"{tk} href="#{hid}">{label}</a>')
    return "".join(out)


def page_data(nav, sem_tech):
    """The globals the page's script reads, as one <script>."""
    js = lambda v: json.dumps(v, ensure_ascii=False)
    data = {
        "NAMES": js(name_index(nav)).replace("</", "<\\/"),
        # technique names -> key: a click on any of them opens the technique's videos in the dialog
        "TECHNAMES": js({n.lower(): t.key for g, items in TECHNIQUES for t in items for n, o in t.names}),
        "LAB_PEOPLE": js(LAB_PEOPLE),
        "TITLE_PEOPLE": js(TITLE_PEOPLE),
        "CONCEPTS": js(CONCEPTS),
        "SEMS": js(sem_tech).replace("</", "<\\/"),
        # label -> [YouTube handle, channel link], for the video window's "Channel" line
        "CHANNELS": js({k: [v["handle"], "https://www.youtube.com/" + v["handle"]] for k, v in SOURCES["labels"].items() if v.get("handle")}),
    }
    return "<script>" + "".join(f"var {k}={v};" for k, v in data.items()) + "</script>"


SITE_URL = "https://tyger.com/aikido/"
SITE_DESC = ("Around 1,000 free aikido videos, sorted by technique and by grade for the TAE (Iwama) and Takemusu Aikido "
             "Kai syllabuses, with notes, sources and progress.")


def tech_pages():
    """Plain links to each technique's own page (sitegen/seo.py), so crawlers find them from the library."""
    return " · ".join(f'<a href="{t.key}/">{esc(t.key.replace("-", " "))}</a>' for _, items in TECHNIQUES for t in items)


def site_ld():
    """schema.org data for search engines: the page as a free collection of videos."""
    return {"@context": "https://schema.org", "@type": "CollectionPage", "name": "Takemusu video library",
            "url": SITE_URL, "description": SITE_DESC, "inLanguage": "en-GB", "isAccessibleForFree": True,
            "license": "https://creativecommons.org/licenses/by/4.0/",
            "hasPart": [{"@type": "WebPage", "url": SITE_URL + k + "/"} for k in ("about", "techniques", "channels")],
            "about": [{"@type": "Thing", "name": "Aikido"}, {"@type": "Thing", "name": "Iwama style aikido"},
                      {"@type": "Thing", "name": "Takemusu Aikido Kai"}]}


def build(path_xml, grades_xml, ref_xml, out):
    set_glossary(harvest(ref_xml, path_xml))
    b = Builder()
    b.tab(path_xml, "path", ("Start here", "My aikido path"))  # only its parts are used, by the Syllabus tab
    grades_html = b.tab(grades_xml, "grades", ("Grade by grade", "Iwama and Kai, side by side"))
    ref_html = b.tab(ref_xml, "ref", ("Reference", "Both styles"))
    att_html, att_nav = attack_index()
    tech_html, tech_nav = technique_shell()
    pr_html, pr_nav = principles_section()
    ref_html, ref_nav, credits_html, credits_nav, sem_tech = reference(b, ref_html)
    links_html, links_nav = links_section()
    topics_html = (tab_open("topics", "Videos", "More videos by topic")
                   + "".join(h for sec, t, h in b.parts["grades"] if sec == "grades-more-videos-by-topic" and not h.startswith("<h2")) + "</section>")
    # Techniques tab: Techniques and Index by attack only. The secondary sections (More videos by topic, Reference, Links,
    # Sources and credits, Video channels) sit at the end of the About page, in .xref (Barrie, 30 Dec 2026).
    # Syllabus tab (syllabus.py): the Steps and everything from Grade by grade except More videos by topic.
    # The Grades tab stays in the page (between GRADES markers) only until its videos are filed under techniques.
    main = [pr_html, tech_html, att_html, wrap(GRADES, grades_html)]
    xref = [topics_html, ref_html, links_html, credits_html]
    full = pr_nav + tech_nav + att_nav + [(1, "topics", "More videos by topic", "topics")] + ref_nav + links_nav + credits_nav
    full = [(lvl, hid, NAV_LABELS.get(hid, t) if lvl <= 2 else t, tab) for lvl, hid, t, tab in full]
    nav = [e for e in full if e[1] in {h for _, h, _, _ in pr_nav + tech_nav + att_nav}]  # the side menu: Techniques tab only
    today = datetime.date.today().strftime("%-d %B %Y")
    page = f"""<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="referrer" content="no-referrer">
<title>Takemusu video library: aikido by technique, Iwama and Kai</title>
<meta name="description" content="{esc(SITE_DESC)}">
<link rel="canonical" href="{SITE_URL}">
<link rel="alternate" type="text/markdown" href="{SITE_URL}llms-full.txt" title="The library as Markdown, for language models">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Takemusu video library">
<meta property="og:title" content="Takemusu video library: aikido videos">
<meta property="og:description" content="{esc(SITE_DESC)}">
<meta property="og:url" content="{SITE_URL}">
<meta property="og:image" content="{SITE_URL}{SHARE_PNG}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Takemusu video library: aikido videos by technique and grade, Iwama and Kai">
<meta property="og:locale" content="en_GB">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#333333">
<script type="application/ld+json">{json.dumps(site_ld(), ensure_ascii=False)}</script>
<meta name="claude:search" content="{esc(SITE_DESC)} Every technique has its videos, notes with sources, and a progress level you can record; search covers names, page text and videos.">
<link href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><circle cx='50' cy='50' r='50' fill='%23FFA500'/></svg>" rel="icon" type="image/svg+xml">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;700&display=swap">
<style>{asset('page.css')}</style>
</head>
<body data-noembed="{noembed()}" data-unsure="{unsure()}" data-picks="{picks()}" data-ccl="{caption_langs()}" data-sync="{SYNC_URL}" data-sync-local="{SYNC_LOCAL}">
{asset('top.html')}<div class="wrap">
<nav class="side">{nav_html(nav)}</nav>
<main>
{''.join(main)}
<footer>Built {today}. Videos are linked, not copied, and stay with their owners. Every video is tagged <span class="lbl iw">Iwama</span>, <span class="lbl kai">Kai</span> or <span class="lbl oth">Aikido</span> (other styles). Free, for anyone’s benefit: please share it. The site’s own text and data are free to reuse under <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>, crediting the Takemusu video library; videos and linked sources belong to their owners.<br><a href="about/">About the library</a> · <a href="principles/">Principles</a> · <a href="techniques/">All techniques</a> · <a href="attacks/">By attack</a> · <a href="syllabus/">Syllabus</a> · <a href="channels/">Video channels</a><br>Technique pages: {tech_pages()}</footer>
</main>
</div>
{syllabus_section(b.parts)}
<section id="progress" class="prog" hidden><h1 class="vh">Progress</h1><div class="prog-in"></div></section>
<section id="help" class="help" hidden>{asset('help.html')}<div class="xref">{''.join(xref)}</div></section>
{asset('welcome.html')}
<button id="totop" aria-label="Back to top">↑</button>
{asset('video-dialog.html')}{page_data(full, sem_tech)}
<script>{page_js()}</script>
</body>
</html>
"""
    page = finish(page)
    page, frag = write_split(out, page)  # the .xref sections go to xref.html beside it, loaded after the page (xref.py)
    print("wrote", out, len(page), "bytes, and", len(frag), "in xref.html;", len(b.nav), "nav entries")
