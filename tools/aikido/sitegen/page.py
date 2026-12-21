"""The page shell: nav, search data, CSS/JS from ../page, and the final marker substitutions."""
import datetime
import os
import html
import json
import re

from .config import page_js, SYNC_URL, SYNC_LOCAL, TOOLS, ATTACKS, ATTACK_ALIASES, CATS, CONCEPTS, LAB_PEOPLE, TITLE_PEOPLE, asset, lab_cat
from .doc import Builder, EN_NAMES, ROWS, harvest
from .sections import attack_index, technique_shell, fill_techniques, links_section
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
    set_glossary(harvest(ref_xml))
    b = Builder()
    body = []
    body.append(b.tab(path_xml, "path", ("Start here", "My aikido path")))
    body.append(b.tab(grades_xml, "grades", ("Grade by grade", "Iwama and Kai, side by side")))
    body.append(b.tab(ref_xml, "ref", ("Reference", "Both styles")))
    att_html, att_nav = attack_index()
    tech_html, tech_nav = technique_shell()
    # Page order: Techniques, Index by attack, Grade by grade, Reference, then My aikido path last.
    path_html, grades_html, ref_html = body
    links_html, links_nav = links_section()
    body = [tech_html, att_html, grades_html, ref_html, path_html, links_html]
    tabnav = lambda t: [n for n in b.nav if n[3] == t]
    allnav = tech_nav + att_nav + tabnav("grades") + tabnav("ref") + tabnav("path") + links_nav
    # menu group headings say what each part is; the grade checklists are where progress gets ticked off
    NAV_LABELS = {"grades": "Grade by grade", "ref": "Reference", "path": "My aikido path", "grades-grade-checklists": ("html", "Grade checklists <span class=\"okmark\">\u2713</span>")}
    allnav = [(lvl, hid, NAV_LABELS.get(hid, t) if lvl <= 2 else t, tab) for lvl, hid, t, tab in allnav]
    names = json.dumps(name_index(allnav), ensure_ascii=False).replace("</", "<\\/")
    people = json.dumps(LAB_PEOPLE, ensure_ascii=False)
    concepts = json.dumps(CONCEPTS, ensure_ascii=False)
    tpeople = json.dumps(TITLE_PEOPLE, ensure_ascii=False)
    navh = []
    for lvl, hid, title, tab in allnav:
        if lvl > 3:
            continue
        label = title[1] if isinstance(title, tuple) else esc(title)
        tk = f' data-techs="{hid[5:]}"' if lvl == 3 and hid.startswith("tech-") else ""
        extra = f" {title[2]}" if isinstance(title, tuple) and len(title) > 2 else ""
        navh.append(f'<a class="l{lvl}{" tk" if tk else ""}{extra}"{tk} href="#{hid}">{label}</a>')
    # Quick links: Steps (the personal plan to a first grading) and Stages (the grade syllabus) side by side, labelled.
    titles = {hid: t for lvl, hid, t, tab in b.nav if isinstance(t, str)}
    step = lambda i: titles.get(f"path-step-{i}", "").split(":", 1)[-1].strip()
    iw_kyu = {1: "6th", 2: "5th", 3: "4th", 4: "3rd", 5: "2nd", 6: "1st"}
    route = ('<div class="route">'
             '<div class="rg"><a class="rl" href="#path"><b>Steps</b> my plan to a first grading</a><div class="rc">'
             + "".join(f'<a href="#path-step-{i}">Step {i} <span>{esc(step(i))}</span></a>' for i in range(1, 6))
             + '</div></div><div class="rg"><a class="rl" href="#grades"><b>Stages</b> the grade syllabus, Iwama beside Kai</a><div class="rc">'
             + "".join(f'<a href="#grades-stage-{i}">Stage {i} <span>Iwama {iw_kyu[i]} kyu</span></a>' for i in range(1, 7))
             + '<a href="#grades-grade-checklists">Checklists</a></div></div></div>')
    today = datetime.date.today().strftime("%-d %B %Y")
    page = f"""<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="robots" content="noindex, nofollow, noarchive, nosnippet">
<meta name="googlebot" content="noindex, nofollow">
<meta name="referrer" content="no-referrer">
<title>Aikido \u00b7 tyger.com</title>
<meta name="claude:search" content="A private reference site for aikido training at two clubs, Iwama and Takemusu Aikido Kai. Grade-by-grade tables compare the two syllabuses with linked training videos, and every technique name links to its definition. Dark, searchable, works on phone and desktop, with a column switch for one style.">
<link href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><circle cx='50' cy='50' r='50' fill='%23FFA500'/></svg>" rel="icon" type="image/svg+xml">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;700&display=swap">
<style>{asset('page.css')}</style>
</head>
<body data-noembed="{noembed()}" data-sync="{SYNC_URL}" data-sync-local="{SYNC_LOCAL}">
<div class="top">
 <button id="menu" aria-label="Menu">\u2630</button>
 <a class="brand" href="#techniques">Aikido<small>Iwama \u00b7 Kai</small></a>
 <div class="qw"><input id="q" type="search" autocomplete="off" spellcheck="false" placeholder="Search: ikkyo, footwork, Lewis, 5th kyu\u2026  ( / )" aria-label="Search the site" role="combobox" aria-expanded="false" aria-controls="dd"><ul id="dd" role="listbox" hidden></ul></div>
 <div class="seg" role="group" aria-label="Show columns"><button data-v="both">Both</button><button data-v="iw">Iwama</button><button data-v="kai">Kai</button></div>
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
{route}
{''.join(body)}
<footer>Built {today}. Videos are linked, not copied, and stay with their owners. Every video is tagged <span class="lbl iw">Iwama</span>, <span class="lbl kai">Kai</span> or <span class="lbl oth">Aikido</span> (other styles). Private page: not linked from tyger.com and not indexed.</footer>
</main>
</div>
<button id="totop" aria-label="Back to top">\u2191</button>
<dialog id="vd" aria-label="Video"><div class="vd-in"><div class="vd-left"><div class="vd-player"></div><div class="vd-ctl"><button type="button" class="vd-back" aria-label="Back 5 seconds">\u21ba 5s</button><button type="button" class="vd-play" aria-label="Play or pause">\u275a\u275a</button><span class="vd-now">0:00</span><input class="vd-seek" type="range" min="0" max="1000" value="0" aria-label="Position in the video"><span class="vd-dur"></span><span class="vd-rates"><button type="button" data-r="1">1\u00d7</button><button type="button" data-r="0.5">\u00bd\u00d7</button><button type="button" data-r="0.25">\u00bc\u00d7</button></span><button type="button" class="vd-mute" aria-label="Mute or unmute">\U0001F50A</button><button type="button" class="vd-fs" aria-label="Full screen">\u26f6</button><a class="vd-yt" href="https://www.youtube.com/" target="_blank" rel="noopener noreferrer" title="Open this video on YouTube" aria-label="Open this video on YouTube">\u2197</a></div><div class="vd-list"></div></div><div class="vd-right"><div class="vd-head"><div class="vd-title"></div><button type="button" class="vd-mark" title="Click to change: watched, favourite, not good, or clear"></button><button type="button" class="vd-x" aria-label="Close">\u2715</button></div><div class="vd-tabs"></div><div class="vd-info"></div></div></div></dialog>
<script>var NAMES={names};var LAB_PEOPLE={people};var TITLE_PEOPLE={tpeople};var CONCEPTS={concepts};</script>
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
    open(out, "w").write(page)
    print("wrote", out, len(page), "bytes;", len(b.nav), "nav entries")
