"""The page shell: nav, search data, CSS/JS from ../page, and the final marker substitutions."""
import datetime
import os
import html
import json
import re

from .config import SOURCES, TECHNIQUES, load, page_js, SYNC_URL, SYNC_LOCAL, TOOLS, ATTACKS, ATTACK_ALIASES, CATS, CONCEPTS, LAB_PEOPLE, TITLE_PEOPLE, asset, lab_cat
from .doc import Builder, EN_NAMES, ROWS, harvest
from .sections import attack_index, technique_shell, fill_techniques, links_section, seminars_section, channels_section
from .syllabus import syllabus_section
from .text import GLOSS, esc, set_glossary
from .videos import VIDS, URLCAT, URLLAB


def noembed():
    """Videos whose owners block embedding (from check_channels.py's cache): these open on YouTube, not in the dialog."""
    p = os.path.join(TOOLS, ".cache", "oembed.json")
    try:
        cache = json.load(open(p))
    except (OSError, ValueError):
        return ""
    return " ".join(sorted(k for k, v in cache.items() if v.get("channel") is None and v.get("status") in (401, 403)))


def unsure():
    """Videos whose filing is unsure (data/unsure.json): marked with a ? that copies the link."""
    return " ".join(sorted(load("unsure.json")["videos"]))


def moved_links(page):
    """Point links at things that moved to the Syllabus tab: a stage or one of its rows -> that stage's panel,
    the rest of Grade by grade -> the syllabus intro, the Steps tab -> Getting started."""
    ids = set(re.findall(r'\sid="([^"]+)"', page))
    def to(t):
        if t in ids:
            return t
        m = re.match(r"grades-stage-(\d)", t)
        if m:
            return f"syllabus-{m.group(1)}"
        if t == "grades":
            return "syllabus-1"
        if t.startswith("grades-"):
            return "syllabus-intro"
        if t == "path" or t.startswith("path-"):
            return "syllabus-0"
        return t
    page = re.sub(r'href="#([^"]*)"', lambda m: f'href="#{to(m.group(1))}"', page)
    return re.sub(r'"h": "#([^"]*)"', lambda m: f'"h": "#{to(m.group(1))}"', page)


def name_index(nav):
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
    for key, ja, en in ATTACKS:
        for part in ja.split(" / "):
            add(part, en, "#attack-" + key, "By attack")
        add(en.split(":")[0], ja, "#attack-" + key, "By attack")
    for alias, key in ATTACK_ALIASES:
        add(alias, dict((a[0], a[1]) for a in ATTACKS)[key], "#attack-" + key, "By attack")
    for lvl, hid, title, tab in nav:
        if isinstance(title, tuple):
            title = re.sub(r"<[^>]+>", "", title[1])
        add(title, "", "#" + hid, "Section")
    return idx


def build(path_xml, grades_xml, ref_xml, out):
    set_glossary(harvest(ref_xml, path_xml))
    b = Builder()
    body = []
    body.append(b.tab(path_xml, "path", ("Start here", "My aikido path")))
    body.append(b.tab(grades_xml, "grades", ("Grade by grade", "Iwama and Kai, side by side")))
    body.append(b.tab(ref_xml, "ref", ("Reference", "Both styles")))
    att_html, att_nav = attack_index()
    tech_html, tech_nav = technique_shell()
    # Techniques tab: Techniques, More videos by topic, Index by attack, Reference, Links.
    # Syllabus tab (sitegen/syllabus.py): the Steps and everything from Grade by grade except More videos by topic.
    path_html, grades_html, ref_html = body
    # Reference > Seminars (data/seminars.json), at the end of Reference
    sem_html, sem_nav, sem_tech = seminars_section()
    at = ref_html.index('<h2 id="ref-sources-and-credits"')
    ref_html = ref_html[:at] + sem_html + ref_html[at:]
    # Sources and credits (the end of ref.xml) and its Video channels (data/channels.json) move out of Reference to
    # the About page (page/help.html, at its "sources" comment). Their ids stay, so links to them still work.
    at = ref_html.index('<h2 id="ref-sources-and-credits"')
    end = ref_html.rindex("</section>")
    sources_html = f'<div id="about-sources">{ref_html[at:end]}{channels_section()}</div>'
    ref_html = ref_html[:at] + ref_html[end:]
    moved = set(re.findall(r'id="([^"]+)"', sources_html))
    refnav = [n for n in b.nav if n[3] == "ref" and n[1] not in moved]
    refnav.append(sem_nav)  # Seminars ends Reference
    links_html, links_nav = links_section()
    topics_html = ('<section class="tab" id="topics"><header class="tabhead"><p class="kicker">Videos</p><h1>More videos by topic</h1></header>'
                   + "".join(h for sec, t, h in b.parts["grades"] if sec == "grades-more-videos-by-topic" and not h.startswith("<h2")) + "</section>")
    # The Grades tab stays in the page (between \x07 markers) only until its videos are filed under techniques.
    body = [tech_html, topics_html, att_html, ref_html, links_html, "\x07" + grades_html + "\x07"]
    tabnav = lambda t: [n for n in b.nav if n[3] == t]
    allnav = tech_nav + [(1, "topics", "More videos by topic", "topics")] + att_nav + refnav + links_nav
    # menu group headings say what each part is; the grade checklists are where progress gets ticked off
    NAV_LABELS = {"grades": "Grade by grade", "ref": "Reference", "path": "My aikido path", "grades-grade-checklists": ("html", "Grade checklists <span class=\"okmark\">\u2713</span>")}
    allnav = [(lvl, hid, NAV_LABELS.get(hid, t) if lvl <= 2 else t, tab) for lvl, hid, t, tab in allnav]
    names = json.dumps(name_index(allnav), ensure_ascii=False).replace("</", "<\\/")
    # technique names -> key: a click on any of them opens the technique's videos in the dialog
    technames = json.dumps({n.lower(): k for g, items in TECHNIQUES for k, nm, *_ in items for n, o in nm}, ensure_ascii=False)
    syllabus = syllabus_section(b.parts)
    people = json.dumps(LAB_PEOPLE, ensure_ascii=False)
    concepts = json.dumps(CONCEPTS, ensure_ascii=False)
    sems = json.dumps(sem_tech, ensure_ascii=False).replace("</", "<\\/")
    tpeople = json.dumps(TITLE_PEOPLE, ensure_ascii=False)
    # label -> [YouTube handle, channel link], for the video window's "Channel" line
    chans = json.dumps({k: [v["handle"], "https://www.youtube.com/" + v["handle"]]
                        for k, v in SOURCES["labels"].items() if v.get("handle")}, ensure_ascii=False)
    navh = []
    for lvl, hid, title, tab in allnav:
        if lvl > 3:
            continue
        label = title[1] if isinstance(title, tuple) else esc(title)
        tk = f' data-techs="{hid[5:]}"' if lvl == 3 and hid.startswith("tech-") else ""
        extra = f" {title[2]}" if isinstance(title, tuple) and len(title) > 2 else ""
        navh.append(f'<a class="l{lvl}{" tk" if tk else ""}{extra}"{tk} href="#{hid}">{label}</a>')
    today = datetime.date.today().strftime("%-d %B %Y")
    page = f"""<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="robots" content="noindex, nofollow, noarchive, nosnippet">
<meta name="googlebot" content="noindex, nofollow">
<meta name="referrer" content="no-referrer">
<title>Takemusu aikido video library</title>
<meta name="claude:search" content="A private reference site for aikido training at two clubs, Iwama and Takemusu Aikido Kai. Grade-by-grade tables compare the two syllabuses with linked training videos, and every technique name links to its definition. Dark, searchable, works on phone and desktop, with a column switch for one style.">
<link href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><circle cx='50' cy='50' r='50' fill='%23FFA500'/></svg>" rel="icon" type="image/svg+xml">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;700&display=swap">
<style>{asset('page.css')}</style>
</head>
<body data-noembed="{noembed()}" data-unsure="{unsure()}" data-sync="{SYNC_URL}" data-sync-local="{SYNC_LOCAL}">
<div class="top">
 <button id="menu" aria-label="Menu">\u2630</button>
 <a class="brand" href="#techniques"><span class="b-long">Takemusu aikido</span><span class="b-short">Aikido</span><small>video library</small></a>
 <div class="tabsw" role="tablist" aria-label="View"><button type="button" data-tab="lib" class="on">Techniques</button><button type="button" data-tab="syl">Syllabus</button><button type="button" data-tab="prog">Progress</button></div>
 <span class="brk"></span>
 <div class="qw"><input id="q" type="search" autocomplete="off" spellcheck="false" placeholder="Search: ikkyo, footwork, Lewis, 5th kyu\u2026  ( / )" aria-label="Search the site" role="combobox" aria-expanded="false" aria-controls="dd"><ul id="dd" role="listbox" hidden></ul></div>
 <button id="helpbtn" type="button" aria-label="About this site: how it works, sources and terms">About</button>
 <button id="acct" type="button" aria-label="Sign in to sync ticks">Sign in</button>
 <div id="acctbox" hidden>
  <div class="out"><p>Sign in to keep your ticks in step across your devices. A new name makes a new account; use the same name and password on each device.</p>
   <form><input name="n" autocomplete="username" placeholder="Name" required maxlength="40"><input name="p" type="password" autocomplete="current-password" placeholder="Password" required minlength="4"><button type="submit">Sign in</button></form></div>
  <div class="in" hidden><p>Signed in as <b class="who"></b>. Each tick saves as you make it. Your other devices pick it up when you next open or return to the site.</p><button type="button" class="signout">Sign out</button></div>
  <p id="acctmsg" role="status"></p>
 </div>
</div>
<div class="wrap">
<nav class="side">{''.join(navh)}</nav>
<main>
{''.join(body)}
<footer>Built {today}. Videos are linked, not copied, and stay with their owners. Every video is tagged <span class="lbl iw">Iwama</span>, <span class="lbl kai">Kai</span> or <span class="lbl oth">Aikido</span> (other styles). Private page: not linked from tyger.com and not indexed.</footer>
</main>
</div>
{syllabus}
<section id="progress" class="prog" hidden><h1 class="vh">Progress</h1><div class="prog-in"></div></section>
<section id="help" class="help" hidden>{asset('help.html').replace('<!--sources-->', sources_html)}</section>
{asset('welcome.html')}
<button id="totop" aria-label="Back to top">\u2191</button>
<dialog id="vd" aria-label="Video"><div class="vd-in"><div class="vd-left"><div class="vd-player"></div><div class="vd-ctl"><button type="button" class="vd-back" aria-label="Back 5 seconds">\u21ba 5s</button><button type="button" class="vd-play" aria-label="Play or pause">\u275a\u275a</button><button type="button" class="vd-fwd" aria-label="Forward 5 seconds">5s \u21bb</button><span class="vd-now">0:00</span><input class="vd-seek" type="range" min="0" max="1000" value="0" aria-label="Position in the video"><span class="vd-dur"></span><button type="button" class="vd-rate" title="Speed: click to change (1\u00d7, \u00bd\u00d7, \u00bc\u00d7)" aria-label="Playback speed">1\u00d7</button><button type="button" class="vd-mark" hidden></button><button type="button" class="vd-mute" aria-label="Mute or unmute">\U0001F50A</button><button type="button" class="vd-fs" aria-label="Full screen">\u26f6</button><a class="vd-yt" href="https://www.youtube.com/" target="_blank" rel="noopener noreferrer" title="Open this video on YouTube" aria-label="Open this video on YouTube">\u2197</a></div><div class="vd-list"></div></div><div class="vd-right"><div class="vd-head"><div class="vd-title"></div><button type="button" class="vd-x" aria-label="Close">\u2715</button></div><div class="vd-tabs"></div><div class="vd-info"></div></div></div></dialog>
<script>var NAMES={names};var TECHNAMES={technames};var LAB_PEOPLE={people};var TITLE_PEOPLE={tpeople};var CONCEPTS={concepts};var SEMS={sems};var CHANNELS={chans};</script>
<script>{page_js()}</script>
</body>
</html>
"""
    def fin_lab(m):
        lab = m.group(1)
        c = lab_cat(lab)
        return f'<span class="lbl {c}">{lab}</span>' + m.group(2)
    page = re.sub(r"\x02(\w+)\x02(:?)", fin_lab, page)
    def fin_unk(m):
        c = URLCAT.get(html.unescape(m.group(1)), "oth")
        return f'<span class="lbl {c}" data-u="{m.group(1)}">{CATS[c]}</span>'
    page = re.sub(r'<span class="lbl unk" data-u="([^"]*)"></span>', fin_unk, page)
    page = re.sub(r'<span class="vid vid-unk" data-u="([^"]*)">', lambda m: f'<span class="vid vid-{URLCAT.get(html.unescape(m.group(1)), "oth")}">', page)
    page = re.sub(r"\x01(\d+)\x01", lambda m: VIDS[int(m.group(1))][1], page)
    def fin_src(m):
        lab = URLLAB.get(html.unescape(m.group(1)))
        return f' <span class="src">({lab})</span>' if lab else ""
    page = re.sub(r"\x04([^\x04]*)\x04", fin_src, page)
    page = fill_techniques(page)
    # single videos whose teacher isn't of their channel's line (data/sources.json video_styles), wherever they appear
    for vid_id, c in SOURCES.get("video_styles", {}).items():
        u = r'data-u="[^"]*[?&]v=' + re.escape(vid_id) + r'[^"]*"'
        page = re.sub(r'(<span class="vid )vid-(?:iw|kai|oth)(" ' + u + ')', lambda m: m.group(1) + "vid-" + c + m.group(2), page)
        page = re.sub(r'<span class="lbl (?:iw|kai|oth)" (' + u + r')>[^<]*</span>', lambda m: f'<span class="lbl {c}" {m.group(1)}>{CATS[c]}</span>', page)
    page = re.sub(r"\x07.*?\x07", "", page, flags=re.S)
    # each channel's video count (Reference > Sources and credits > Video channels): distinct videos credited to it
    per = {}
    for vid_id, lab in re.findall(r'<span class="vid vid-\w+" data-u="[^"]*[?&]v=([\w-]{11})[^"]*"[^>]*>(?:(?!<span class="vid ).)*?<span class="src">\((\w+)\)</span>', page, flags=re.S):
        per.setdefault(lab, set()).add(vid_id)
    shorts = set(SOURCES.get("shorts", []))
    def chan_n(m):
        ids = set().union(*(per.get(l, set()) for l in m.group(0).strip("\x0e").split("\x0e\x0e")))
        n, s = len(ids), len(ids & shorts)
        if not n:
            return "no videos yet"
        return f"{n} video{'' if n == 1 else 's'}" + (f", {s} short{'' if s == 1 else 's'}" if s else "")
    page = re.sub(r"(?:\x0e\w+\x0e)+", chan_n, page)
    # last: a video's source shows as its channel's YouTube handle (@Name), as YouTube writes it; the label stays in
    # data-l for the scripts (search, the video window's Channel line, progress)
    def handle(m):
        h = SOURCES["labels"].get(m.group(1), {}).get("handle") or m.group(1)
        return f'<span class="src" data-l="{m.group(1)}">{html.escape(h)}</span>'
    page = re.sub(r'<span class="src">\((\w+)\)</span>', handle, page)
    page = moved_links(page)
    open(out, "w").write(page)
    print("wrote", out, len(page), "bytes;", len(b.nav), "nav entries")
