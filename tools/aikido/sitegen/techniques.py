"""The Techniques section (data/techniques.json, technique_notes.json, howcast.json).

technique_shell() writes each technique's heading, meaning, level box and notes, with a TECH marker where its video
table goes. fill_techniques() runs once every other video on the page is final (finish.py): it files each video under
its techniques and replaces the markers with the tables.
"""
import html
import re

from .config import (FORM_KEYS, HOWCAST, HOWTO_LIST, NOTES_TERMS, TECH_EXCLUDE, TECH_FIRST, TECH_INCLUDE, TECH_NOTES,
                     TECHNIQUES, handle, norm_title, techs_matching)
from .markers import TECH, wrap
from .markup import esc, ext_link, heading, slug, src_span, tab_open, video_span
from .text import GLOSS, link_plain, target_label

# a name's colour by its origin; a name both clubs use shows in the Iwama colour
ORIGIN_CLS = {"both": "niw", "iw": "niw", "kai": "nkai", "oth": "noth"}


def tech_names(names, short=False):
    """All a technique's names in their origin colours; short (the side menu) keeps only the first name in each colour,
    and other styles' names only when there is nothing else: "rokkyo / hiji shime"."""
    if short:
        seen, keep = set(), []
        for n, o in names:
            if ORIGIN_CLS[o] not in seen:
                seen.add(ORIGIN_CLS[o])
                keep.append((n, o))
        names = [x for x in keep if ORIGIN_CLS[x[1]] != "noth"] or keep[:1]
    return " / ".join(f'<span class="{ORIGIN_CLS[o]}">{esc(n)}</span>' for n, o in names)


def howto_vid(n):
    """Howcast's 'How to Do Aikido' video number n (data/howcast.json), as a video line tagged Aikido."""
    vid, title, dur = HOWCAST[n]
    u = f"https://www.youtube.com/watch?v={vid}&list={HOWTO_LIST}&index={n}"
    return video_span("oth", esc(u), ext_link(u, esc(title), "yt"), "Aikido",
                      after=src_span("Howcast", handle("Howcast")) + f' <span class="dur">{esc(dur)}</span>')


def tech_note(key, names=()):
    """The folded 'About this technique' notes (technique_notes.json), with glossary terms linked."""
    n = TECH_NOTES.get(key)
    if not n:
        return ""
    own = {nm.lower() for nm, o in names}
    lp = lambda s: link_plain(s, NOTES_TERMS, own)
    out = [f'<details class="tnote"><summary>About this technique: description, key points, sources</summary><p>{lp(n["summary"])}</p>']
    if n.get("key_points"):
        out.append('<p class="kp">Key points</p><ul>' + "".join(f"<li>{lp(k)}</li>" for k in n["key_points"]) + "</ul>")
    if n.get("iwama_kai"):
        out.append(f'<p><span class="niw">Iwama</span> and <span class="nkai">Kai</span>: {lp(n["iwama_kai"])}</p>')
    if n.get("sources"):
        out.append('<p class="srcs">Sources: ' + " · ".join(
            ext_link(x["url"], esc(x["title"])) + (f' <span>({esc(x["publisher"])})</span>' if x.get("publisher") else "")
            for x in n["sources"]) + "</p>")
    out.append("</details>")
    return "".join(out)


def technique_shell():
    """The section, with a TECH marker per technique for its video table. Returns (html, nav entries)."""
    out = [tab_open("techniques", "Index", "Techniques"),
           '<p>Every technique, grouped into pins, throws and the rest, with your progress on its videos. Press <b>Watch</b> to see them all, with notes, in the video window. '
           'Where a technique has more than one name, the colour shows whose name it is: '
           '<span class="niw">Iwama, or both clubs</span>, <span class="nkai">Kai</span>, or <span class="noth">other styles</span>. The Howcast how-to video sits under Other styles.</p>',
           '<p class="tally-line">You’ve set a level on <b class="tally">0</b> techniques<span class="tally-lv"></span>. '
           'Set one in the video window (press Watch on a technique), or on the matching item in the Syllabus. '
           'Its colour then shows next to it everywhere on the site, and the Progress tab lists everything by level.</p>']
    nav = [(1, "techniques", "Techniques", "techniques")]
    for group, items in TECHNIQUES:
        gid = "tech-" + slug(group.split(":")[0])
        out.append(heading(2, gid, esc(group)))
        out.append('<div class="chips">' + "".join(f'<a class="tk" data-techs="{t.key}" data-tech="{t.key}" href="#tech-{t.key}">{tech_names(t.names)}</a>' for t in items) + '</div>')
        nav.append((2, gid, group.split(":")[0], "techniques"))
        for t in items:
            hid = f"tech-{t.key}"
            did = next((GLOSS[n.lower()][0] for n, o in t.names if n.lower() in GLOSS and GLOSS[n.lower()][0].startswith(("def-", "ref-", "grades-"))), None)
            deflink = f' · <a class="x" href="#{did}">{target_label(did)}</a>' if did else ""
            happy = f'<label class="happy"><input type="checkbox" data-techs="{t.key}"> happy with it</label>'
            out.append(heading(3, hid, tech_names(t.names), f' class="tk" data-techs="{t.key}"')
                       + f'<p class="sub">{esc(t.english)}{deflink}</p>{happy}{tech_note(t.key, t.names)}{wrap(TECH, t.key)}')
            nav.append((3, hid, ("html", tech_names(t.names, short=True)), "techniques"))
    out.append("</section>")
    return "".join(out), nav


# a finished video line: its style, link and title (then its tag, source and duration)
VIDEO_RE = re.compile(r'<span class="vid vid-(iw|kai|oth|unk)"[^>]*><a class="yt" href="([^"]+)"[^>]*>(.*?)</a>.*?</span>'
                      r'(?: <span class="src"[^>]*>[^<]*</span>)?(?: <span class="dur">[^<]*</span>)?</span>', re.S)


def section_span(page, sid):
    start = page.index(f'<section class="tab" id="{sid}"')
    return start, page.index("</section>", start)


def norm(h):
    """HTML as the technique regexes see it."""
    return norm_title(html.unescape(re.sub(r"<[^>]+>", " ", h)))


def row_name(page, at):
    """The first cell of the table row the video at `at` sits in, normalised ('' outside a table)."""
    tr = page.rfind("<tr", 0, at)
    if tr <= page.rfind("</table>", 0, at):
        return ""
    td = re.search(r"<t[dh][^>]*>(.*?)</t[dh]>", page[tr:at], re.S)
    return norm(td.group(1)) if td else ""


def techs_for_video(vid, title, row):
    """The techniques a video files under: its 'include' entries, else every technique its title names, else the
    one technique its row names (plus at most one way of practising, as in 'suwari waza nikkyo')."""
    hits = TECH_INCLUDE.get(vid) or techs_matching(title)
    if hits:
        return hits
    rows = techs_matching(row)
    real = [k for k in rows if k not in FORM_KEYS]
    forms = [k for k in rows if k in FORM_KEYS]
    return (real if len(real) == 1 else []) + (forms if len(forms) == 1 else [])


def video_table(f):
    """A technique's videos in three columns: Iwama, Kai, other styles."""
    cell = lambda vs, s: "".join(f"<div>{v}</div>" for v in vs) or f'<span class="none">No {s} video</span>'
    return ('<div class="tw"><table class="t tech"><thead><tr><th class="c-iw">Iwama</th><th class="c-kai">Kai</th><th>Other styles</th></tr></thead><tbody><tr>'
            f'<td class="c-iw" data-label="Iwama">{cell(f["iw"], "Iwama")}</td><td class="c-kai" data-label="Kai">{cell(f["kai"], "Kai")}</td>'
            f'<td data-label="Other styles">{cell(f["oth"], "other-style")}</td></tr></tbody></table></div>')


def fill_techniques(page):
    """File every video on the page under its techniques and put each technique's table in place of its marker.
    Skipped: the Techniques and By attack sections themselves, untagged videos, seminar rows and whole seminar
    classes (data-sem). Each video goes in once per technique, minus the technique's 'exclude' list."""
    found = {t.key: {"iw": [], "kai": [], "oth": []} for _, items in TECHNIQUES for t in items}
    seen = {k: set() for k in found}
    skip = [section_span(page, "techniques"), section_span(page, "attacks")]
    for m in VIDEO_RE.finditer(page):
        if any(a <= m.start() <= b for a, b in skip):
            continue
        c, href = m.group(1), m.group(2)
        vid = re.search(r"v=([\w-]{11})", href)
        if not vid or c == "unk":
            continue
        row = row_name(page, m.start())
        if "seminar" in row or "data-sem=" in m.group(0):
            continue
        vid = vid.group(1)
        for k in techs_for_video(vid, norm(m.group(3)), row):
            if vid not in seen[k] and vid not in TECH_EXCLUDE.get(k, ()):
                seen[k].add(vid)
                found[k][c].append(m.group(0))
    for _, items in TECHNIQUES:
        for t in items:
            f = found[t.key]
            for n in t.howcast:
                if HOWCAST[n][0] not in seen[t.key]:
                    seen[t.key].add(HOWCAST[n][0])
                    f["oth"].append(howto_vid(n))
            # videos picked to lead their column ('first' in techniques.json), in that order
            first = TECH_FIRST.get(t.key, [])
            if first:
                rank = lambda v: next((i for i, x in enumerate(first) if f"v={x}" in v), len(first))
                f = {c: sorted(vs, key=rank) for c, vs in f.items()}
            page = page.replace(wrap(TECH, t.key), video_table(f), 1)
    return page
