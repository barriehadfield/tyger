"""Generated sections: Techniques (with researched notes and every video for each technique) and Index by attack."""
import html
import re

from .attack_icons import ATTACK_ICONS
from .config import CATS, SOURCES, lab_cat, load, tech_for, FORM_KEYS, tk_attr, NOTES_TERMS, ATTACKS, ATTACK_GROUPS, ATTACK_ITEMS, ATTACK_HOWCAST, HOWCAST, HOWTO_LIST, TECHNIQUES, TECH_EXCLUDE, TECH_FIRST, TECH_INCLUDE, TECH_NOTES
from .doc import ROWS
from .text import GLOSS, slug, esc, link_plain, target_label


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
    out = ['<section class="tab" id="attacks"><header class="tabhead"><p class="kicker">Index</p><h1>By attack</h1></header>',
           '<p>Every named technique on the two syllabuses, grouped by the attack it answers. A technique opens its videos; the stage opens it in the Syllabus. From 3rd kyu, Iwama also asks for the main throws from attacks you choose. '
           'Names are coloured like the Techniques section: <span class="niw">Iwama</span> and <span class="nkai">Kai</span>.</p>']
    nav = [(1, "attacks", "Index by attack", "attacks")]
    for group, keys in ATTACK_GROUPS:
        keys = [k for k in keys if k in groups]
        if not keys:
            continue
        gid = "attacks-" + slug(group.split(":")[0])
        out.append(f'<h2 id="{gid}"><a class="anchor" href="#{gid}">#</a>{esc(group)}</h2>')
        out.append('<div class="chips">' + "".join(f'<a href="#attack-{k}">{aicon(k, "aicon sm")}{attack_names(byk[k][1])}<span> {esc(byk[k][2].split(":")[0])}</span></a>' for k in keys) + '</div>')
        nav.append((2, gid, group.split(":")[0], "attacks"))
        for key in keys:
            _, ja, en = byk[key]
            items = groups[key]
            did = GLOSS.get(ja.split(" / ")[0].lower(), (None,))[0]
            deflink = f' \u00b7 <a class="x" href="#{did}">{target_label(did)}</a>' if did else ""
            hc = "".join(f'<p class="hc">Overview from another style: {howto_vid(n)}</p>' for n in ATTACK_HOWCAST.get(key, []))
            out.append(f'<h3 id="attack-{key}"><a class="anchor" href="#attack-{key}">#</a>{aicon(key)}{attack_names(ja)}</h3><p class="sub">{esc(en)}{deflink}</p>{hc}')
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
    out = ['<section class="tab" id="links"><header class="tabhead"><p class="kicker">Elsewhere</p><h1>Links</h1></header>', f'<p>{esc(d["intro"])}</p>',
           '<p>The YouTube channels the videos come from are all in <a href="#ref-video-channels">About › Video channels</a>, each with why it’s included.</p>']
    nav = [(1, "links", "Links", "links")]
    for g in d["groups"]:
        gid = "links-" + slug(g["title"])
        out.append(f'<h2 id="{gid}"><a class="anchor" href="#{gid}">#</a>{esc(g["title"])}</h2><ul class="links">')
        nav.append((2, gid, g["title"], "links"))
        for x in g["links"]:
            out.append(f'<li><a href="{html.escape(x["url"])}" target="_blank" rel="noopener noreferrer">{esc(x["title"])}</a>'
                       f' <span class="by">{esc(x["by"])}</span>' + (f'<br><span class="note">{esc(x["note"])}</span>' if x.get("note") else "") + "</li>")
        out.append("</ul>")
    out.append("</section>")
    return "".join(out), nav


def howto_vid(n):
    vid, title, dur = HOWCAST[n]
    u = f"https://www.youtube.com/watch?v={vid}&list={HOWTO_LIST}&index={n}"
    return (f'<span class="vid vid-oth" data-u="{esc(u)}"><a class="yt" href="{esc(u)}" target="_blank" rel="noopener noreferrer">{esc(title)}</a>'
            f' <span class="lbl oth" data-u="{esc(u)}">Aikido</span> <span class="src">(Howcast)</span> <span class="dur">{esc(dur)}</span></span>')


def tech_note(key, names=()):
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
        out.append('<p class="srcs">Sources: ' + " \u00b7 ".join(
            f'<a href="{html.escape(x["url"])}" target="_blank" rel="noopener noreferrer">{esc(x["title"])}</a>'
            + (f' <span>({esc(x["publisher"])})</span>' if x.get("publisher") else "") for x in n["sources"]) + "</p>")
    out.append("</details>")
    return "".join(out)


ORIGIN_CLS = {"both": "niw",  # a name both clubs use shows in the Iwama colour
              "iw": "niw", "kai": "nkai", "oth": "noth"}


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


def technique_shell():
    """Section with a placeholder per technique; the videos are filled in by fill_techniques() once the page is final."""
    out = ['<section class="tab" id="techniques"><header class="tabhead"><p class="kicker">Index</p><h1>Techniques</h1></header>',
           '<p>Every technique, grouped into pins, throws and the rest, with your progress on its videos. Press <b>Watch</b> to see them all, with notes, in the video window. '
           'Where a technique has more than one name, the colour shows whose name it is: '
           '<span class="niw">Iwama, or both clubs</span>, <span class="nkai">Kai</span>, or <span class="noth">other styles</span>. The Howcast how-to video sits under Other styles.</p>',
           '<p class="tally-line">You\u2019ve set a level on <b class="tally">0</b> techniques<span class="tally-lv"></span>. '
           'Set one in the video window (press Watch on a technique), or on the matching item in the Syllabus. '
           'Its colour then shows next to it everywhere on the site, and the Progress tab lists everything by level.</p>']
    nav = [(1, "techniques", "Techniques", "techniques")]
    for group, items in TECHNIQUES:
        gid = "tech-" + slug(group.split(":")[0])
        out.append(f'<h2 id="{gid}"><a class="anchor" href="#{gid}">#</a>{esc(group)}</h2>')
        out.append('<div class="chips">' + "".join(f'<a class="tk" data-techs="{k}" data-tech="{k}" href="#tech-{k}">{tech_names(nm)}</a>' for k, nm, en, rx, hc in items) + '</div>')
        nav.append((2, gid, group.split(":")[0], "techniques"))
        for key, names, en, rx, hc in items:
            hid = f"tech-{key}"
            did = next((GLOSS[n.lower()][0] for n, o in names if n.lower() in GLOSS and GLOSS[n.lower()][0].startswith(("def-", "ref-", "grades-"))), None)
            deflink = f' · <a class="x" href="#{did}">{target_label(did)}</a>' if did else ""
            happy = f'<label class="happy"><input type="checkbox" data-techs="{key}"> happy with it</label>'
            out.append(f'<h3 id="{hid}" class="tk" data-techs="{key}"><a class="anchor" href="#{hid}">#</a>{tech_names(names)}</h3><p class="sub">{esc(en)}{deflink}</p>{happy}{tech_note(key, names)}\x05{key}\x05')
            nav.append((3, hid, ("html", tech_names(names, short=True)), "techniques"))
    out.append("</section>")
    return "".join(out), nav


def fill_techniques(page):
    """Collect every video already on the page, file it under its techniques, and fill the placeholders."""
    norm = lambda t: re.sub(r"\s+", " ", re.sub(r"[-‐-—]", " ", html.unescape(re.sub(r"<[^>]+>", " ", t)).lower())).strip()
    techs = [(k, re.compile(rx)) for g, items in TECHNIQUES for k, nm, en, rx, hc in items]
    found = {k: {"iw": [], "kai": [], "oth": []} for k, _ in techs}
    seen = {k: set() for k, _ in techs}
    start = page.index('<section class="tab" id="techniques"')
    stop = page.index("</section>", start)
    pat = re.compile(r'<span class="vid vid-(iw|kai|oth|unk)"[^>]*><a class="yt" href="([^"]+)"[^>]*>(.*?)</a>.*?</span>(?: <span class="src">\([^)]*\)</span>)?(?: <span class="dur">[^<]*</span>)?</span>', re.S)
    for m in pat.finditer(page):
        if start <= m.start() <= stop or 'id="attacks"' in page[page.rfind('<section', 0, m.start()):m.start() + 1][:60]:
            continue
        c, href, title = m.group(1), m.group(2), norm(m.group(3))
        vid = re.search(r"v=([\w-]{11})", href)
        if not vid or c == "unk":
            continue
        tr = page.rfind("<tr", 0, m.start())
        row = ""
        if tr > page.rfind("</table>", 0, m.start()):
            td = re.search(r"<t[dh][^>]*>(.*?)</t[dh]>", page[tr:m.start()], re.S)
            row = norm(td.group(1)) if td else ""
        if "seminar" in row or "data-sem=" in m.group(0):
            continue
        hits = TECH_INCLUDE.get(vid.group(1)) or [k for k, r in techs if r.search(title)]
        if not hits:
            # the row names one technique (and perhaps one way of practising, as in 'suwari waza nikkyo')
            rows = [k for k, r in techs if r.search(row)]
            real = [k for k in rows if k not in FORM_KEYS]
            forms = [k for k in rows if k in FORM_KEYS]
            hits = (real if len(real) == 1 else []) + (forms if len(forms) == 1 else [])
        for k in hits:
            if vid.group(1) not in seen[k] and vid.group(1) not in TECH_EXCLUDE.get(k, ()):
                seen[k].add(vid.group(1))
                found[k][c].append(m.group(0))
    for g, items in TECHNIQUES:
        for k, nm, en, rx, hc in items:
            for n in hc:
                if HOWCAST[n][0] not in seen[k]:
                    seen[k].add(HOWCAST[n][0])
                    found[k]["oth"].append(howto_vid(n))
            f = found[k]
            # videos picked to lead their column ('first' in techniques.json), in that order
            first = TECH_FIRST.get(k, [])
            if first:
                rank = lambda v: next((i for i, x in enumerate(first) if f"v={x}" in v), len(first))
                f = {c: sorted(vs, key=rank) for c, vs in f.items()}
            cell = lambda vs, s: "".join(f"<div>{v}</div>" for v in vs) or f'<span class="none">No {s} video</span>'
            tbl = ('<div class="tw"><table class="t tech"><thead><tr><th class="c-iw">Iwama</th><th class="c-kai">Kai</th><th>Other styles</th></tr></thead><tbody><tr>'
                   f'<td class="c-iw" data-label="Iwama">{cell(f["iw"], "Iwama")}</td><td class="c-kai" data-label="Kai">{cell(f["kai"], "Kai")}</td>'
                   f'<td data-label="Other styles">{cell(f["oth"], "other-style")}</td></tr></tbody></table></div>')
            page = page.replace(f"\x05{k}\x05", tbl, 1)
    return page


def hms(s):
    return f"{s // 3600}:{s % 3600 // 60:02d}:{s % 60:02d}" if s >= 3600 else f"{s // 60}:{s % 60:02d}"


def seminars_section():
    """Reference > Seminars, from data/seminars.json: each seminar, its classes (whole videos, tagged like any other)
    and, folded under each class, its chapters from the YouTube description, each opening the video at that moment.
    Also returns {technique key: [[video id, seconds, chapter, where]]} for 'In seminars' in the video dialog.
    Class videos carry data-sem, so fill_techniques() doesn't file whole classes under a technique."""
    d = load("seminars.json")
    sid = "ref-seminars"
    out = [f'<h2 id="{sid}"><a class="anchor" href="#{sid}">#</a>Seminars</h2>',
           '<p>Whole seminar classes, for watching through. Where the video’s description lists what is taught when, '
           'the class has its chapters: click a time to start the video there. A chapter that names a technique also appears '
           'in that technique’s video window, under <b>In seminars</b>.</p><div class="sems">']
    by_tech = {}
    for s in d["seminars"]:
        cat = lab_cat(s["label"])
        out.append(f'<div class="sem"><h3 class="sem-h">{esc(s["name"])}</h3>')
        for c in s["classes"]:
            u = f'https://www.youtube.com/watch?v={c["id"]}'
            title = c["title"] or s["name"]
            out.append(f'<div class="sem-c"><span class="vid vid-{cat}" data-u="{u}" data-sem="{c["id"]}"><a class="yt" href="{u}" target="_blank" rel="noopener noreferrer">{esc(title)}</a>'
                       f' <span class="lbl {cat}" data-u="{u}">{CATS[cat]}</span> <span class="src">({esc(s["label"])})</span></span>')
            ch = c.get("chapters") or []
            if ch:
                out.append(f'<details class="sem-ch"><summary>{len(ch)} chapters</summary><ol>')
                for secs, name in ch:
                    out.append(f'<li><a class="semt" href="{u}&amp;t={secs}s" data-v="{c["id"]}" data-t="{secs}" target="_blank" rel="noopener noreferrer">{hms(secs)}</a> {esc(name)}</li>')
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
    t = re.sub(r"\[([^\]]+)\]\((https?://[^)\s]+)\)", r'<a href="\2" target="_blank" rel="noopener noreferrer">\1</a>', t)
    t = re.sub(r"(?<![\"=>])(https?://[^\s<),]+[^\s<),.])", r'<a href="\1" target="_blank" rel="noopener noreferrer">\1</a>', t)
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
    its lineage and style, and why it's here. Video counts are filled in at the end of the build (\\x0eLABEL\\x0e)."""
    d = load("channels.json")
    clean = lambda t: re.sub(r"\s*\(see \"Labels to check\"\)", "", t)
    out = ['<h3 id="ref-video-channels"><a class="anchor" href="#ref-video-channels">#</a>Video channels</h3>',
           '<p>Every video comes from one of these YouTube channels. Each is here because its teachers stand in one of the '
           'lines the library follows, or show a technique clearly. A video is tagged by its teacher’s line: '
           '<span class="lbl iw">Iwama</span> for Morihiro Saito’s line, <span class="lbl kai">Kai</span> for Takemusu '
           'Aikido Kai, and <span class="lbl oth">Aikido</span> for every other line. Where a teacher’s Iwama lineage '
           'can’t be confirmed, the video is tagged Aikido. Anything marked (?) is unconfirmed.</p>',
           f'<details class="chan chan-st"><summary>What the three lines are</summary><div class="chan-b">'
           f'{re.sub(r"<p>### (.+?)</p>", r"<h4>\1</h4>", md_block(re.sub(r"^### ", "- ### ", d["styles"], flags=re.M).replace("- ### ", "### ")))}</div></details>',
           ]
    # the table: every channel by line, then A–Z by its handle, with its handle linking to it and why it's here
    hs = lambda c: [SOURCES["labels"].get(l, {}).get("handle") for l in c["labels"]]
    tab = ['<div class="tw chan-tw"><table class="t chan-tab"><thead><tr><th>Channel</th><th>Videos</th><th>Why it’s here</th></tr></thead>']
    for cat in ("iw", "kai", "oth"):
        cs = sorted((c for c in d["channels"] if lab_cat(c["labels"][0]) == cat), key=lambda c: (next((h for h in hs(c) if h), "") or c["title"]).lower().lstrip("@"))
        tab.append(f'<tbody><tr class="chan-g"><th colspan="3"><span class="lbl {cat}">{CATS[cat]}</span> {len(cs)} channels</th></tr>')
        for c in cs:
            links = " ".join(f'<a class="chan-h" href="https://www.youtube.com/{esc(h)}" target="_blank" rel="noopener noreferrer">{esc(h)}</a>' for h in hs(c) if h)
            why = c["why"].strip()
            why = why[:1].upper() + why[1:]
            cnt = "".join(f"\x0e{l}\x0e" for l in c["labels"])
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
        cnt = "".join(f"\x0e{l}\x0e" for l in c["labels"])
        out.append(f'<details class="chan" id="chan-{slug(c["labels"][0])}"><summary><span class="lbl {cat}">{CATS[cat]}</span> {labs} '
                   f'<span class="chan-t">{md_inline(c["title"])}</span><span class="chan-n">{cnt}</span></summary>'
                   f'<dl class="chan-b">{body}</dl></details>')
    out.append("</div>")
    return "".join(out)
