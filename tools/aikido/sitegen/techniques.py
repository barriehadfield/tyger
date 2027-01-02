"""The Techniques section (data/techniques.json, technique_notes.json, howcast.json).

technique_shell() writes each technique's heading, meaning, level box and notes, with a TECH marker where its video
table goes. fill_techniques() runs once every other video on the page is final (finish.py): it files each video under
its techniques and replaces the markers with the tables.
"""
import html
import json
import re

from .config import (PICKS, FORM_KEYS, HOWCAST, HOWTO_LIST, NOTES_TERMS, TECH_EXCLUDE, TECH_FIRST, TECH_INCLUDE, TECH_PLAYLIST, TECH_UNITS, TECH_NOTES,
                     TECHNIQUES, handle, load, norm_title, techs_matching)
from .markers import TECH, wrap
from .markup import NEW_TAB, attr, esc, ext_link, heading, slug, src_span, tab_open, video_span
from .text import link_plain

# the syllabuses and glossary the Techniques intro cites for names and meanings

# a name's colour by its sources (techniques.json _about); a name in both shows in the Iwama colour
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


OTH_MAX = 10  # other-style videos shown per technique; the rest stay in their topic rows


def howto_vid(n):
    """Howcast's 'How to Do Aikido' video number n (data/howcast.json), as a video line tagged Aikido."""
    vid, title, dur = HOWCAST[n]
    u = f"https://www.youtube.com/watch?v={vid}&list={HOWTO_LIST}&index={n}"
    return video_span("oth", esc(u), ext_link(u, esc(title), "yt"), "Aikido",
                      after=src_span("Howcast", handle("Howcast")) + f' <span class="dur">{esc(dur)}</span>')


STYLE = {"iw": "Iwama", "kai": "Kai"}
PR_NAMES = {k: v["name"] for k, v in load("principles.json")["principles"].items()}


def fn(n, url, label=None):
    """A small footnote number; the page's script scrolls to note n in the same panel or notes (data-n). The href is
    the source itself, so it still leads somewhere without the script."""
    return f'<a class="fnr" data-n="{n}" href="{attr(url)}" {NEW_TAB}>{label or n}</a>'


def fn_group(nums, srcs):
    """Footnote numbers after a sentence: '1–6' as one mark when they run on, else '1, 3'."""
    nums = sorted(nums)
    if len(nums) > 2 and nums == list(range(nums[0], nums[-1] + 1)):
        return f'<sup class="fn cite">{fn(nums[0], srcs[nums[0] - 1]["url"], f"{nums[0]}–{nums[-1]}")}</sup>'
    return '<sup class="fn cite">' + ", ".join(fn(n, srcs[n - 1]["url"]) for n in nums) + "</sup>"


def source_list(srcs, tagged=True):
    """The numbered footnotes: each source's text (its quote and where it is from), its style and a link."""
    out = ['<ol class="fnl cite">']
    for i, s in enumerate(srcs, 1):
        tag = f'<span class="lbl {s["style"]}">{STYLE[s["style"]]}</span> ' if tagged and s.get("style") else ""
        link = f' {ext_link(s["url"], "Source", "fns")}' if s.get("url") else ""
        out.append(f'<li data-n="{i}">{tag}{esc(s["text"])}{link}</li>')
    return "".join(out) + "</ol>"


def tech_note(key, names=()):
    """The folded 'About this technique' notes (technique_notes.json), with glossary terms linked."""
    n = TECH_NOTES.get(key)
    if not n:
        return ""
    own = {nm.lower() for nm, o in names}
    lp = lambda s: link_plain(s, NOTES_TERMS, own)
    srcs = n.get("sources", [])

    def ref(i):
        """A small numbered link to source i of this technique, after the key point it backs."""
        x = srcs[i]
        t = x["title"] + (f' ({x["publisher"]})' if x.get("publisher") else "")
        return f'<a class="sref" href="{attr(x["url"])}" title="{attr(t)}" {NEW_TAB}>{i + 1}</a>'

    def point(k):
        """A key point: plain text, or [text, source index, …] (indexes into this technique's sources)."""
        if isinstance(k, str):
            return f"<li>{lp(k)}</li>"
        text, *idx = k
        return f'<li>{lp(text)} <span class="kps cite">[' + ", ".join(ref(i) for i in sorted(idx)) + "]</span></li>"

    def sentence(x):
        """A summary sentence: plain text, or [text, source index, …] like a key point."""
        if isinstance(x, str):
            return lp(x)
        text, *idx = x
        return f'{lp(text)} <span class="kps cite">[' + ", ".join(ref(i) for i in sorted(idx)) + "]</span>"

    summ = n["summary"] if isinstance(n["summary"], list) else [n["summary"]]
    if any("text" in x for x in srcs):
        return tech_note_fn(n, lp, summ, srcs)
    out = [f'<details class="tnote"><summary>About this technique</summary><p class="tsum">'
           + " ".join(sentence(x) for x in summ) + "</p>"]
    if n.get("key_points"):
        out.append('<p class="kp">Key points</p><ul>' + "".join(point(k) for k in n["key_points"]) + "</ul>")
    out.append(principles_line(n))
    if srcs:
        out.append('<p class="srcs cite">Sources: ' + " · ".join(
            f'<span class="sn">{i + 1}</span> ' + ext_link(x["url"], esc(x["title"]))
            + (f' <span>({esc(x["publisher"])})</span>' if x.get("publisher") else "")
            for i, x in enumerate(srcs)) + "</p>")
    out.append("</details>")
    return "".join(out)


def principles_line(n):
    """The principles a technique draws on most (`principles` in its notes, chosen per technique, Jan 2027), each
    opening its reading panel (44-principles.js). The same lists give each principle its technique chips."""
    prs = [k for k in n.get("principles", []) if k in PR_NAMES]
    return ('<p class="kp">Principles</p><div class="tprs">' + "".join(
        f'<button type="button" class="ptag" data-pr="{k}">{esc(PR_NAMES[k])}</button>' for k in prs) + "</div>") if prs else ""


def tech_note_fn(n, lp, summ, srcs):
    """Notes with footnotes (Barrie, Jan 2027): a plain description of the technique (summary, then key points), each
    sentence followed by small footnote numbers leading to the numbered sources under Further reading; then
    "Principles", the principles this technique draws on (`principles`: keys), each opening its reading panel."""
    def sent(x):
        if isinstance(x, str):
            return lp(x)
        text, *idx = x
        return lp(text) + (fn_group([i + 1 for i in idx], srcs) if idx else "")
    out = ['<details class="tnote fnote"><summary>About this technique</summary><p class="tsum">'
           + " ".join(sent(x) for x in summ) + "</p>"]
    if n.get("key_points"):
        out.append('<p class="kp">Key points</p><ul>' + "".join(f"<li>{sent(k)}</li>" for k in n["key_points"]) + "</ul>")
    out.append(principles_line(n))
    if n.get("gap"):
        out.append(f'<p class="tgap">{esc(n["gap"])}</p>')
    if srcs:
        out.append('<p class="kp">Further reading</p>' + source_list(
            [{"text": s.get("text") or (s["title"] + (f' ({s["publisher"]})' if s.get("publisher") else "")),
              "url": s["url"], "style": s.get("style")} for s in srcs]))
    out.append("</details>")
    return "".join(out)

def playlist(key):
    """A technique that follows a YouTube playlist links it after its meaning."""
    u = TECH_PLAYLIST.get(key)
    return f' ({ext_link(u, "the playlist on YouTube")})' if u else ""


def technique_shell():
    """The section, with a TECH marker per technique for its video table. Returns (html, nav entries)."""
    out = [tab_open("techniques", "Index", "Techniques",
                    '<p class="tally-line"><span class="tally-n">Your progress: none yet</span><span class="tally-lv"></span></p>'),
           '<p class="key"><span class="niw">Iwama</span> · <span class="nkai">Kai</span> · <span class="noth">other</span></p>']
    nav = [(1, "techniques", "Techniques", "techniques")]
    for group, items in TECHNIQUES:
        gid = "tech-" + slug(group.split(":")[0])
        out.append(heading(2, gid, esc(group)))
        out.append('<div class="chips">' + "".join(f'<a class="tk" data-techs="{t.key}" data-tech="{t.key}" href="#tech-{t.key}">{tech_names(t.names)}</a>' for t in items) + '</div>')
        nav.append((2, gid, group.split(":")[0], "techniques"))
        for t in items:
            hid = f"tech-{t.key}"
            happy = f'<label class="happy"><input type="checkbox" data-techs="{t.key}"> happy with it</label>'
            out.append(heading(3, hid, tech_names(t.names), f' class="tk" data-techs="{t.key}"')
                       + f'<p class="sub">{esc(t.english)}{playlist(t.key)}</p>{happy}{tech_note(t.key, t.names)}{wrap(TECH, t.key)}')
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


def unit_of(units, v):
    """The index of the unit a video belongs to: of the units whose regex finds its title, the first in match order."""
    a = re.search(r'class="yt"[^>]*>(.*?)</a>', v, re.S)
    t = norm(html.unescape(re.sub(r"<[^>]+>", "", a.group(1)))) if a else ""
    hits = [(p, i) for i, (_, rx, p) in enumerate(units) if rx.search(t)]
    return min(hits)[1] if hits else len(units) - 1


def video_table(f, units=None):
    """A technique's videos in three columns: Iwama, Kai, other styles. With units, each column's entries are
    (unit index, video) and each video's box says its unit (data-unit), the table lists them (data-units)."""
    if units:
        cell = lambda vs, s: "".join(f'<div data-unit="{i}">{v}</div>' for i, v in vs) or f'<span class="none">No {s} video</span>'
    else:
        cell = lambda vs, s: "".join(f"<div>{v}</div>" for v in vs) or f'<span class="none">No {s} video</span>'
    du = f' data-units="{attr(json.dumps(units, ensure_ascii=False))}"' if units else ""
    return (f'<div class="tw"><table class="t tech"{du}><thead><tr><th class="c-iw">Iwama</th><th class="c-kai">Kai</th><th>Other styles</th></tr></thead><tbody><tr>'
            f'<td class="c-iw" data-label="Iwama">{cell(f["iw"], "Iwama")}</td><td class="c-kai" data-label="Kai">{cell(f["kai"], "Kai")}</td>'
            f'<td data-label="Other styles">{cell(f["oth"], "other-style")}</td></tr></tbody></table></div>')


def rl_before_avd(vs):
    """Aikido Šiauliai (RL) always before Aikido Virtual Dojo (AVD), even when a pick or a 'first' id would put AVD
    ahead (Barrie, Jan 2027): any AVD video before the last RL one moves to just after it, in its own order."""
    rl = [i for i, v in enumerate(vs) if 'data-l="RL"' in v]
    if not rl:
        return vs
    early = [i for i in range(rl[-1]) if 'data-l="AVD"' in vs[i] and i not in rl]
    if not early:
        return vs
    keep = [i for i in range(len(vs)) if i not in early]
    at = keep.index(rl[-1]) + 1
    order = keep[:at] + early + keep[at:]
    return [vs[i] for i in order]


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
            # videos picked to lead their column ('first' in techniques.json) in that order, then recommended ones, then TAE's own
            # videos, then the Aikido Šiauliai tutorials (RL; Barrie, Dec 2026), then the rest in page order
            # (sorted() is stable)
            first = TECH_FIRST.get(t.key, [])
            lead = {'data-l="TAE"': 0, 'data-l="RL"': 1}
            # (then recommended videos, data/picks.json, ahead of TAE's)
            rank = lambda v: (next((i for i, x in enumerate(first) if f"v={x}" in v), len(first)),
                              0 if any(f"v={x}" in v for x in PICKS) else 1,
                              next((n for k, n in lead.items() if k in v), len(lead)))
            f = {c: rl_before_avd(sorted(vs, key=rank)) for c, vs in f.items()}
            f["oth"] = f["oth"][:OTH_MAX]  # other styles: at most 10 per technique (Barrie, Dec 2026)
            units = TECH_UNITS.get(t.key)
            if units:
                # each video in its unit (the first whose regex finds its title), the units in their order
                f = {c: sorted(((unit_of(units, v), v) for v in vs), key=lambda x: x[0]) for c, vs in f.items()}
            page = page.replace(wrap(TECH, t.key), video_table(f, [u[0] for u in units] if units else None), 1)
    return page
