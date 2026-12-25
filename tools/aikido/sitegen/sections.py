"""Sections built from the JSON tables rather than the doc: Index by attack (attacks.json), Links (links.json),
Reference > Seminars (seminars.json) and About > Video channels (channels.json). The Techniques section is in
techniques.py. Each returns its HTML (and nav entries where it has menu entries)."""
import re

from .attack_icons import ATTACK_ICONS
from .config import ATTACKS, ATTACK_GROUPS, ATTACK_HOWCAST, ATTACK_ITEMS, CATS, handle, lab_cat, load, tech_for, tk_attr
from .doc import ROWS
from .markers import COUNT, wrap
from .markup import NEW_TAB, esc, ext_link, heading, slug, src_span, tab_open, video_span
from .techniques import howto_vid, tech_names
from .text import GLOSS, target_label


def aicon(key, cls="aicon"):
    svg = ATTACK_ICONS.get(key, "")
    return svg.replace("<svg ", f'<svg class="{cls}" ', 1) if svg else ""


def attack_names(ja):
    parts = ja.split(" / ")
    return tech_names([(parts[0], "iw")] + ([(parts[1], "kai")] if len(parts) > 1 else []))


def attack_index():
    rowid = {}
    for r in ROWS:
        rowid.setdefault((r["section"][0], r["name"]), r["id"])
    groups = {}
    for key, tech, iw, kai, stage, rname in ATTACK_ITEMS:
        rid = rowid.get((f"grades-stage-{stage}", rname))
        if not rid:
            raise SystemExit(f"no row for {stage} {rname}")
        groups.setdefault(key, []).append((tech, iw, kai, stage, rid))
    byk = {k: (k, ja, en) for k, ja, en in ATTACKS}
    grouped = [k for g, ks in ATTACK_GROUPS for k in ks]
    missing = [k for k in byk if k in groups and k not in grouped]
    if missing:
        raise SystemExit(f"attacks not in ATTACK_GROUPS: {missing}")
    out = [tab_open("attacks", "Index", "By attack"),
           '<p>Each technique the syllabuses name with an attack (Source: '
           + ext_link("https://traditionalaikido.eu/onewebmedia/TAE%20Syllabus%202025_final_en.docx.pdf", "TAE syllabus") + '; '
           + ext_link("https://www.takemusu-aikido-kai-norwich.com/_files/ugd/8ddcf3_8f6367ba2a7d455aa6c935c6463ce5e9.pdf", "Kai club syllabus")
           + '). From 3rd kyu the only new attack the TAE syllabus names is for nikkyo (front strike at 3rd and 2nd kyu, side strike at 1st kyu) and '
           'leaves the throws to freely chosen attacks, so later Iwama techniques mostly aren’t listed.</p>']
    nav = [(1, "attacks", "Index by attack", "attacks")]
    for group, keys in ATTACK_GROUPS:
        keys = [k for k in keys if k in groups]
        if not keys:
            continue
        gid = "attacks-" + slug(group.split(":")[0])
        out.append(heading(2, gid, esc(group)))
        out.append('<div class="chips">' + "".join(f'<a href="#attack-{k}">{aicon(k, "aicon sm")}{attack_names(byk[k][1])}<span> {esc(byk[k][2].split(":")[0])}</span></a>' for k in keys) + '</div>')
        nav.append((2, gid, group.split(":")[0], "attacks"))
        for key in keys:
            _, ja, en = byk[key]
            items = groups[key]
            did = GLOSS.get(ja.split(" / ")[0].lower(), (None,))[0]
            deflink = f' \u00b7 <a class="x" href="#{did}">{target_label(did)}</a>' if did else ""
            hc = "".join(f'<p class="hc">Overview from another style: {howto_vid(n)}</p>' for n in ATTACK_HOWCAST.get(key, []))
            out.append(heading(3, f"attack-{key}", aicon(key) + attack_names(ja)) + f'<p class="sub">{esc(en)}{deflink}</p>{hc}')
            nav.append((3, f"attack-{key}", ("html", aicon(key, "aicon nav") + '<span>' + attack_names(ja) + f' <span class="ne">{esc(en.split(":")[0])}</span></span>', "ai"), "attacks"))
            out.append('<div class="tw"><table class="t"><thead><tr><th>Technique</th><th class="c-iw">Iwama</th><th class="c-kai">Kai</th><th>Where</th></tr></thead><tbody>')
            for tech, iw, kai, stage, rid in items:
                ks = tech_for(tech)
                dt = f' data-tech="{ks[0]}"' if len(ks) == 1 else ""
                out.append(f'<tr><td class="tk"{tk_attr(ks)} data-label="Technique"><a class="x"{dt} href="#syllabus-{stage}">{esc(tech)}</a></td>'
                           f'<td class="c-iw" data-label="Iwama">{esc(iw) or "\u2013"}</td><td class="c-kai" data-label="Kai">{esc(kai) or "\u2013"}</td>'
                           f'<td data-label="Where"><a class="x" href="#syllabus-{stage}">Stage {stage}</a></td></tr>')
            out.append("</tbody></table></div>")
    out.append("</section>")
    return "".join(out), nav


def links_section():
    """Links: useful pages outside the site, grouped, from data/links.json. Each group is a menu entry."""
    d = load("links.json")
    out = [tab_open("links", "Elsewhere", "Links"), f'<p>{esc(d["intro"])}</p>',
           '<p>The YouTube channels the videos come from are all in <a href="#ref-video-channels">About › Video channels</a>, each with why it’s included.</p>']
    nav = [(1, "links", "Links", "links")]
    for g in d["groups"]:
        gid = "links-" + slug(g["title"])
        out.append(heading(2, gid, esc(g["title"])) + '<ul class="links">')
        nav.append((2, gid, g["title"], "links"))
        for x in g["links"]:
            out.append(f'<li>{ext_link(x["url"], esc(x["title"]))}'
                       f' <span class="by">{esc(x["by"])}</span>' + (f'<br><span class="note">{esc(x["note"])}</span>' if x.get("note") else "") + "</li>")
        out.append("</ul>")
    out.append("</section>")
    return "".join(out), nav


def hms(s):
    return f"{s // 3600}:{s % 3600 // 60:02d}:{s % 60:02d}" if s >= 3600 else f"{s // 60}:{s % 60:02d}"


def seminars_section():
    """Reference > Seminars, from data/seminars.json: each seminar, its classes (whole videos, tagged like any other)
    and, folded under each class, its chapters from the YouTube description, each opening the video at that moment.
    Also returns {technique key: [[video id, seconds, chapter, where]]} for 'In seminars' in the video dialog.
    Class videos carry data-sem, so fill_techniques() doesn't file whole classes under a technique."""
    d = load("seminars.json")
    sid = "ref-seminars"
    out = [heading(2, sid, "Seminars"),
           '<p>Whole seminar classes. Where the video’s description lists what is taught when, '
           'the class has its chapters: click a time to start the video there. A chapter that names a technique also appears '
           'in that technique’s video window, under <b>In seminars</b>.</p><div class="sems">']
    by_tech = {}
    for s in d["seminars"]:
        cat = lab_cat(s["label"])
        out.append(f'<div class="sem"><h3 class="sem-h">{esc(s["name"])}</h3>')
        for c in s["classes"]:
            u = f'https://www.youtube.com/watch?v={c["id"]}'
            title = c["title"] or s["name"]
            out.append('<div class="sem-c">' + video_span(cat, u, ext_link(u, esc(title), "yt"), CATS[cat], after=src_span(s["label"], handle(s["label"])),
                                                         attrs=f' data-sem="{c["id"]}"'))
            ch = c.get("chapters") or []
            if ch:
                out.append(f'<details class="sem-ch"><summary>{len(ch)} chapters</summary><ol>')
                for secs, name in ch:
                    out.append(f'<li><a class="semt" href="{u}&amp;t={secs}s" data-v="{c["id"]}" data-t="{secs}" {NEW_TAB}>{hms(secs)}</a> {esc(name)}</li>')
                    if re.fullmatch(r"(?i)\s*(intro(duction)?|end|rei\b.*|bow.*|outro|q\s*&\s*a|questions)\s*", name):
                        continue
                    keys = tech_for(name)
                    # "suburi" and "awase" alone read as sword; in a jo context (the chapter, or a jo-only class) they're jo
                    jo = re.search(r"(?i)\bjo\b|tsuki|gaeshi|chudan|gedan", name) or (
                        re.search(r"(?i)\bjo\b", c["title"]) and not re.search(r"(?i)bokken|\bken\b", c["title"]))
                    if jo and "ken-suburi" in keys:
                        keys = [k for k in keys if k != "ken-suburi"] + ([] if "jo-suburi" in keys else ["jo-suburi"])
                    for k in keys:
                        by_tech.setdefault(k, []).append([c["id"], secs, name, s["name"] + (" · " + c["title"] if c["title"] else "")])
                out.append("</ol></details>")
            out.append("</div>")
        out.append("</div>")
    out.append("</div>")
    return "".join(out), (2, sid, "Seminars", "ref"), by_tech


def md_inline(t):
    """The research notes' Markdown, inline: **bold**, [text](url), `code` (style keys read as the tag)."""
    t = esc(t)
    t = re.sub(r"`(iw|kai|oth)`", lambda m: CATS[m.group(1)], t)
    t = re.sub(r"`([^`]+)`", r"<code>\1</code>", t)
    t = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", t)
    # plain http sites (no https): the address as text, not a link
    t = re.sub(r"\[([^\]]+)\]\(http://([^)\s]+)\)", r"\1 (\2)", t)
    t = re.sub(r"http://(\S+)", r"\1", t)
    t = re.sub(r"\[([^\]]+)\]\((https?://[^)\s]+)\)", rf'<a href="\2" {NEW_TAB}>\1</a>', t)
    t = re.sub(r"(?<![\"=>])(https?://[^\s<),]+[^\s<),.])", rf'<a href="\1" {NEW_TAB}>\1</a>', t)
    return t


def md_block(text):
    """Lines of text and "- " bullets (indented two spaces a level) into paragraphs and nested lists."""
    out, depth = [], -1
    for ln in text.split("\n"):
        if not ln.strip():
            continue
        m = re.match(r"( *)- (.*)", ln)
        if not m:
            while depth >= 0:
                out.append("</li></ul>")
                depth -= 1
            out.append(f"<p>{md_inline(ln.strip())}</p>")
            continue
        d = len(m.group(1)) // 2
        if d > depth:
            out.append("<ul><li>" * (d - depth))
        else:
            while depth > d:
                out.append("</li></ul>")
                depth -= 1
            out.append("</li><li>")
        depth = d
        out.append(md_inline(m.group(2)))
    while depth >= 0:
        out.append("</li></ul>")
        depth -= 1
    return "".join(out)


def channels_section():
    """About > Sources and credits > Video channels (data/channels.json): for each YouTube channel, who runs it,
    its lineage and style, and why it's here. Video counts are COUNT markers, filled in by finish.channel_counts."""
    d = load("channels.json")
    clean = lambda t: re.sub(r"\s*\(see \"Labels to check\"\)", "", t)
    out = [heading(3, "ref-video-channels", "Video channels"),
           '<p>Every video comes from one of these YouTube channels. Each is here because its teachers stand in one of the '
           'lines the library follows, or show a technique clearly. A video is tagged by its teacher’s line: '
           '<span class="lbl iw">Iwama</span> for Morihiro Saito’s line, <span class="lbl kai">Kai</span> for Takemusu '
           'Aikido Kai, and <span class="lbl oth">Aikido</span> for every other line. Where a teacher’s Iwama lineage '
           'can’t be confirmed, the video is tagged Aikido. Anything marked (?) is unconfirmed.</p>',
           f'<details class="chan chan-st"><summary>What the three lines are</summary><div class="chan-b">'
           f'{re.sub(r"<p>### (.+?)</p>", r"<h4>\1</h4>", md_block(re.sub(r"^### ", "- ### ", d["styles"], flags=re.M).replace("- ### ", "### ")))}</div></details>',
           ]
    # the table: every channel by line, then A–Z by its handle, with its handle linking to it and why it's here
    hs = lambda c: [handle(l) for l in c["labels"]]
    tab = ['<div class="tw chan-tw"><table class="t chan-tab"><thead><tr><th>Channel</th><th>Videos</th><th>Why it’s here</th></tr></thead>']
    for cat in ("iw", "kai", "oth"):
        cs = sorted((c for c in d["channels"] if lab_cat(c["labels"][0]) == cat), key=lambda c: (next((h for h in hs(c) if h), "") or c["title"]).lower().lstrip("@"))
        tab.append(f'<tbody><tr class="chan-g"><th colspan="3"><span class="lbl {cat}">{CATS[cat]}</span> {len(cs)} channels</th></tr>')
        for c in cs:
            links = " ".join(ext_link("https://www.youtube.com/" + h, esc(h), "chan-h") for h in hs(c) if h)
            why = c["why"].strip()
            why = why[:1].upper() + why[1:]
            cnt = "".join(wrap(COUNT, l) for l in c["labels"])
            tab.append(f'<tr><td>{links}<span class="chan-tn">{md_inline(c["title"])}</span> <a class="chan-more" href="#chan-{slug(c["labels"][0])}">more</a></td>'
                       f'<td class="chan-tc">{cnt}</td><td>{md_inline(why)}</td></tr>')
        tab.append('</tbody>')
    tab.append('</table></div>')
    out += tab
    out.append('<h4 class="chan-dh">Each channel in detail</h4><div class="chans">')
    for c in d["channels"]:
        cat = lab_cat(c["labels"][0])
        ch = "\n".join(l for l in c["channel"].split("\n") if "consent wall" not in l)
        ch = re.sub(r"\s*\*\*Videos in the library:\*\*[^\n]*", "", ch)
        rows = [("Channel", ch), ("Who runs it", c["runs"]), ("Lineage", c["lineage"]), ("Style", c["style"]),
                ("Why it’s here", c["why"]), ("Sources", c["sources"])]
        body = "".join(f'<dt>{k}</dt><dd>{md_block(clean(v))}</dd>' for k, v in rows
                       if v and not (k == "Sources" and v.strip().rstrip(".") in ("as linked above", "As linked above")))
        labs = " ".join(f'<b>{esc(h)}</b>' for h in hs(c) if h)
        cnt = "".join(wrap(COUNT, l) for l in c["labels"])
        out.append(f'<details class="chan" id="chan-{slug(c["labels"][0])}"><summary><span class="lbl {cat}">{CATS[cat]}</span> {labs} '
                   f'<span class="chan-t">{md_inline(c["title"])}</span><span class="chan-n">{cnt}</span></summary>'
                   f'<dl class="chan-b">{body}</dl></details>')
    out.append("</div>")
    return "".join(out)
