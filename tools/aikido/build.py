#!/usr/bin/env python3
"""Build aikido/index.html from the three tabs of the 'My aikido path' Claude Doc.

Usage: python3 build.py path.xml grades.xml ref.xml out.html
Each XML file is the doc's own export of one tab (Claude Docs `view` read).
"""
import re, sys, html, datetime
import xml.etree.ElementTree as ET
import importlib.util as _ilu, os as _os
# Attack icons live in their own file next to this one (loaded by path, so `python3 -I` works).
_spec = _ilu.spec_from_file_location("attack_icons", _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), "attack_icons.py"))
_mod = _ilu.module_from_spec(_spec); _spec.loader.exec_module(_mod)
ATTACK_ICONS = _mod.ATTACK_ICONS


def aicon(key, cls="aicon"):
    svg = ATTACK_ICONS.get(key, "")
    return svg.replace("<svg ", f'<svg class="{cls}" ', 1) if svg else ""

IWAMA = {"TAOD", "TAE", "TAKN", "AVD", "HK", "PV", "NR", "TS", "TIA", "MK", "CV", "WCA", "AW", "WMAA"}
KAI = {"TAN", "TAK", "UK", "BR"}
OTHER = {"AR", "Howcast"}
LABELS = IWAMA | KAI | OTHER
LABEL_RE = re.compile(r"(?<![\w-])(" + "|".join(sorted(LABELS, key=len, reverse=True)) + r")(:?)(?=[,)]|\s|$)")

TAB_IDS = {"ed9d0a0e-6269": "grades", "787d1c35-e5dd": "path", "cc662aa2-6ff0": "ref"}


def slug(s):
    s = re.sub(r"[^\w\s-]", "", s.lower()).strip()
    return re.sub(r"[\s_]+", "-", s)[:60]


def esc(s):
    return html.escape(s, quote=False)


def badge(m):
    return "\x02" + m.group(1) + "\x02" + m.group(2)


def badge_old(m):
    lab = m.group(1)
    if m.group(2):
        pass
    cls = "iw" if lab in IWAMA else "kai" if lab in KAI else "oth"
    return f'<span class="lbl {cls}">{lab}</span>'


def crosslink(text, prefix):
    """Add in-page links for 'Stage N', 'Stages N and M', 'Step N' in plain text."""
    def stage(m):
        return f'<a class="x" href="#grades-stage-{m.group(1)}">Stage {m.group(1)}</a>'
    text = re.sub(r"Stage (\d)\b", stage, text)
    text = re.sub(r"Stages (\d) (and|to) (\d)",
                  lambda m: f'Stages <a class="x" href="#grades-stage-{m.group(1)}">{m.group(1)}</a> {m.group(2)} <a class="x" href="#grades-stage-{m.group(3)}">{m.group(3)}</a>', text)
    text = re.sub(r"\bFootwork in Reference\b", '<a class="x" href="#ref-footwork-entering-and-turning">Footwork in Reference</a>', text)
    text = re.sub(r"\bStep (\d)\b", lambda m: f'<a class="x" href="#path-step-{m.group(1)}">Step {m.group(1)}</a>', text)
    return text


def merge_split_links(el):
    """The doc editor sometimes splits one link into two runs with the same href. Join them back into one."""
    kids = list(el)
    for a, b in zip(kids, kids[1:]):
        la, lb = a.find("link"), b.find("link")
        if (a.tag == b.tag == "text" and la is not None and lb is not None and len(a) == len(b) == 1
                and not (a.text or "").strip() and not (b.text or "").strip() and not (la.tail or "").strip()
                and la.get("href") == lb.get("href") and la.get("href")):
            la.text = (la.text or "") + (lb.text or "")
            lb.set("href", "")  # mark as merged
    for t in kids:
        l = t.find("link") if t.tag == "text" else None
        if l is not None and l.get("href") == "" and len(t) == 1:
            el.remove(t)


def inline(el, prefix, in_link=False):
    merge_split_links(el)
    out = []
    for ch in el:
        tag = ch.tag
        if tag == "text":
            out.append(runs(ch, prefix, in_link))
        elif tag == "mention":
            ref = ch.get("ref", "")
            if ref.startswith("file/"):
                tab = TAB_IDS.get(ref[5:], "")
                out.append(f'<a class="x" href="#{tab}">{esc(ch.get("label", ""))}</a>')
            else:
                out.append(esc(ch.get("name", "")))
        elif tag == "date":
            v = ch.get("value", "")
            try:
                out.append(datetime.date.fromisoformat(v).strftime("%-d %b %Y"))
            except Exception:
                out.append(esc(v))
        else:
            out.append(inline(ch, prefix, in_link))
    return "".join(out)


def runs(t, prefix, in_link):
    """A <text> run: plain text, or nested bold/italic/link."""
    parts = []
    if t.text:
        parts.append(fmt_text(t.text, prefix, in_link))
    for ch in t:
        if ch.tag == "link":
            href = ch.get("href", "")
            inner = runs(ch, prefix, True)
            if href.startswith("#"):
                parts.append(f'<a class="x" href="{esc(href)}">{inner}</a>')
            else:
                yt = "youtube.com" in href or "youtu.be" in href
                cls = ' class="yt"' if yt else ""
                a = f'<a{cls} href="{html.escape(href)}" target="_blank" rel="noopener noreferrer">{inner}</a>'
                plain_inner = re.sub(r"<[^>]+>", "", inner).strip()
                if yt and ("/@" in href or "/channel/" in href or "/c/" in href or "/playlist" in href and False or re.fullmatch(r"\d+:\d\d", plain_inner)):
                    yt = False
                if yt:
                    VIDS.append((href, a))
                    parts.append(f"\x01{len(VIDS)-1}\x01")
                else:
                    parts.append(a)
        elif ch.tag == "bold":
            parts.append(f"<strong>{runs(ch, prefix, in_link)}</strong>")
        elif ch.tag == "italic":
            parts.append(f"<em>{runs(ch, prefix, in_link)}</em>")
        else:
            parts.append(runs(ch, prefix, in_link))
        if ch.tail:
            parts.append(fmt_text(ch.tail, prefix, in_link))
    return "".join(parts)


GLOSS = {}      # term -> (def id, short definition)
TERM_RE = None
CTX = {"section": None, "row_def": None, "seen": None}
BACKLINKS = {}  # def id -> ordered {section id: title}
SKIP_TERMS = {"rei", "uke", "nage", "tori", "jo", "ken", "hajime", "yame", "kiritsu", "hanmi", "uchi", "soto", "waza", "hidari", "migi", "shichi", "connection", "continuity", "distance", "timing", "solid", "supple", "flowing", "flow of ki", "stance and basic strikes", "posture and balance", "hips and centre", "defensive awareness", "relaxed extension", "leading and blending"}
EXTRA = {
 "tai no henko": ("grades-stage-1", "Iwama blending turn: a partner holds your wrist and you turn to stand beside them"),
 "tai no henka": ("grades-stage-1", "Kai body change: a 180-degree turn around the front foot"),
 "tai sabaki": ("grades-stage-1", "Body movement: stepping and turning off the line of attack"),
 "irimi tenkan": ("grades-stage-1", "Enter, then turn"),
 "mae ukemi": ("grades-stage-1", "Forward roll"),
 "ushiro ukemi": ("grades-stage-1", "Backward roll or fall"),
 "ukemi": ("grades-stage-1", "Falling and rolling safely"),
 "shikko": ("grades-stage-1", "Knee walking, used in suwari waza"),
 "kokyu ho": ("grades-stage-1", "Breath exercise: unbalancing a partner with whole-body power"),
 "ken suburi": ("def-ken-bokken-suburi-17", "Seven solo sword cutting drills"),
 "isshin": ("ref-principles", "Focused attention and a feel for your partner\u2019s whole body"),
 "zanshin": ("ref-principles", "Wide awareness in all directions"),
 "mushin": ("ref-principles", "Calm and clear under pressure"),
 "kokyu ryoku": ("ref-principles", "Whole-body power from the ground through the centre"),
 "gyakute-dori": ("def-kosa-dori", "Aikido Virtual Dojo\u2019s name for the cross grab"),
 "takemusu": ("grades-how-the-two-styles-differ", "Iwama: where the system leads. Kai: technique arising by itself in response to an attack"),
}


def set_glossary(g):
    global TERM_RE
    GLOSS.update(g)
    terms = sorted(GLOSS, key=len, reverse=True)
    TERM_RE = re.compile(r"(?<![\w-])(" + "|".join(re.escape(t) for t in terms) + r")(?![\w-])", re.I) if terms else None


def link_terms(s, tokens):
    if not TERM_RE:
        return s
    seen = CTX["seen"] if CTX["seen"] is not None else set()
    def rep(m):
        t = m.group(1)
        did, short = GLOSS[t.lower()]
        if did == CTX["row_def"] or did in seen:
            return t
        seen.add(did)
        sec = CTX["section"]
        if sec and not sec[0].startswith("ref"):
            BACKLINKS.setdefault(did, {})[sec[0]] = sec[1]
        tokens.append(f'<a class="term" href="#{did}" title="{html.escape(short)}">{t}</a>')
        return f"\x00{len(tokens)-1}\x00"
    return TERM_RE.sub(rep, s)


def fmt_text(s, prefix, in_link):
    s = esc(s)
    if in_link:
        return s
    tokens = []
    s = link_terms(s, tokens)
    s = LABEL_RE.sub(badge, s)
    s = crosslink(s, prefix)
    s = re.sub(r"\x00(\d+)\x00", lambda m: tokens[int(m.group(1))], s)
    return s


VIDS = []
URLCAT = {}
CATS = {"iw": "Iwama", "kai": "Kai", "oth": "Aikido"}
SRC_NAMES = [("nick regnier", "iw"), ("aikido virtual dojo", "iw"), ("philippe voarino", "iw"), ("hiroki nemoto", "iw"), ("online dojo", "iw"), ("lewis bernaldo de quiros", "iw"), ("takemusu aikido kai", "kai"),
             ("norwich", "kai"), ("howcast", "oth"), ("aikikai", "oth"), ("iwama", "iw"), ("kai", "kai")]


def lab_cat(lab):
    return "iw" if lab in IWAMA else "kai" if lab in KAI else "oth"


NAME_LAB = {"nick regnier": "NR", "online dojo": "TAOD", "lewis bernaldo de quiros": "TAE", "aikido virtual dojo": "AVD",
            "philippe voarino": "PV", "hiroki nemoto": "TAOD", "takemusu aikido kai": "TAK", "norwich": "TAN", "howcast": "Howcast", "aikikai": "Howcast"}
URLLAB = {}


def src_lab(txt):
    t = re.sub(r"<[^>]+>", "", txt)
    m = re.search(r"\x02(\w+)\x02", t)
    if m:
        return m.group(1)
    return NAME_LAB.get(t.strip().lower())


def src_cat(txt):
    t = re.sub(r"<[^>]+>", "", txt)
    m = re.fullmatch(r"\s*\x02(\w+)\x02\s*", t)
    if m:
        return lab_cat(m.group(1))
    t = t.strip().lower()
    for name, c in SRC_NAMES:
        if t == name:
            return c
    return None


def videos(body):
    """Put each video on its own line with an Iwama / Kai / Aikido tag."""
    if "\x01" not in body:
        return body
    body = re.sub(r"\s*\(lineage not confirmed\)", "", body)
    # "NR (Iwama):" -> "NR:"
    body = re.sub(r"(\x02\w+\x02)\s*\([^()]*\)(:?)", r"\1\2", body)
    # a credit in brackets straight after a video
    def credit(m):
        inner = m.group(2)
        lab = re.search(r"\x02(\w+)\x02", inner)
        c = lab_cat(lab.group(1)) if lab else src_cat(inner)
        if not c:
            return m.group(0)
        return m.group(1) + "\x03" + c + "|" + (src_lab(inner) or "") + "\x03"
    body = re.sub(r"(\x01\d+\x01(?:\s*(?:\u00b7|,|and)\s*\x01\d+\x01)*)\s*\(([^()]*)\)", credit, body)
    toks = re.split(r"(\x01\d+\x01|\x02\w+\x02:?|\x03[\w|]+\x03)", body)
    res, cur, curlab = [], None, None
    for tk in toks:
        if not tk:
            continue
        if tk.startswith("\x02"):
            curlab = tk.strip("\x02:")
            cur = lab_cat(curlab)
            if tk.endswith(":"):
                continue
            # A label with no colon ("AVD [video]", "TAKN, with variations: [video]") still names the source
            # of the videos after it; it stays in the text as well.
            res.append(("txt", tk))
            continue
        if tk.startswith("\x03"):
            c, lab = tk.strip("\x03").split("|")
            j = len(res) - 1
            while j >= 0 and res[j][0] in ("vid", "sep"):
                if res[j][0] == "vid":
                    res[j][3] = c
                    res[j][4] = lab or res[j][4]
                j -= 1
            res.append(("mark",))
            continue
        if tk.startswith("\x01"):
            href, a = VIDS[int(tk.strip("\x01"))]
            res.append(["vid", href, a, cur, curlab])
            continue
        if res and res[-1][0] in ("vid", "sep") and re.fullmatch(r"[\s\u00b7,;:]*(and|or)?[\s\u00b7,;:]*", re.sub(r"<[^>]+>", "", tk)):
            res.append(("sep", tk))
            continue
        res.append(("txt", tk))
    out = []
    for i, it in enumerate(res):
        if it[0] == "vid":
            c = it[3]
            if c:
                URLCAT.setdefault(it[1], c)
            if it[4]:
                URLLAB.setdefault(it[1], it[4])
            out.append(f'<span class="vid vid-{c or "unk"}" data-u="{html.escape(it[1])}">{it[2]} <span class="lbl {c or "unk"}" data-u="{html.escape(it[1])}">{CATS.get(c, "")}</span>\x04{html.escape(it[1])}\x04</span>')
        elif it[0] == "txt":
            t = it[1]
            prev = [r for r in res[:i] if r[0] != "mark"]
            after_vid = bool(prev) and prev[-1][0] in ("vid", "sep")
            t = re.sub(r"[\s\u00b7]+$", " ", t)
            if after_vid:
                t = re.sub(r"^[\s\u00b7,;.]+", "", t)
                if not re.sub(r"<[^>]+>", "", t).strip(" ,;.:()"):
                    continue
                out.append(f'<span class="vt">{t}</span>')
            else:
                out.append(t)
    return "".join(out)


def para_html(p, prefix, in_cell=False):
    body = videos(inline(p, prefix))
    if in_cell:
        # split "notes ▸ videos" into two lines
        body = body.replace(" \u25b8 ", '<span class="watch">', 1)
        if '<span class="watch">' in body:
            body += "</span>"
    return body


ROWDEF = {}
EN_NAMES = []   # (english, def id, japanese)
ROWS = []       # stage-table rows: dict(id, name, first, section, iw, kai)
GLOSS_TABLE_HEADS = {"Japanese", "Technique", "Term", "Form", "Principle", "Level", "Iwama"}


def harvest(ref_xml):
    """Collect term -> definition anchors from the reference tab's tables."""
    root = ET.fromstring(open(ref_xml).read())
    g, used = {}, set()
    for ti, tb in enumerate(root.iter("table")):
        rows = [r for r in tb if r.tag == "row"]
        if len(rows) < 2:
            continue
        heads = ["".join(c.itertext()).strip() for c in rows[0] if c.tag == "cell"]
        if not heads or heads[0] not in GLOSS_TABLE_HEADS:
            continue
        termcols = [0] + ([1] if heads[:2] in (["Iwama", "Kai"], ["Iwama", "Takemusu"]) else [])
        defcol = next((i for i, h in enumerate(heads) if h in ("In English", "What it does", "What it means", "Meaning", "What it is", "English")), None)
        for ri, r in enumerate(rows[1:]):
            cells = ["".join(c.itertext()).strip() for c in r if c.tag == "cell"]
            if not cells or not cells[0]:
                continue
            base = "def-" + slug(cells[0])
            did, i = base, 2
            while did in used:
                did, i = f"{base}-{i}", i + 1
            used.add(did)
            ROWDEF[(ti, ri)] = did
            short = cells[defcol] if defcol is not None and defcol < len(cells) else (cells[2] if len(cells) > 2 else "")
            if heads[:2] in (["Iwama", "Kai"], ["Iwama", "Takemusu"]) and len(cells) > 2:
                short = cells[2]
            if defcol is not None and defcol < len(cells) and heads[defcol] in ("In English", "English") and cells[defcol]:
                EN_NAMES.append((cells[defcol], did, cells[0]))
            if heads[:2] in (["Iwama", "Kai"], ["Iwama", "Takemusu"]) and len(cells) > 2:
                EN_NAMES.append((cells[2], did, cells[0]))
            for ci in termcols:
                if ci >= len(cells):
                    continue
                for t in re.split(r" / |, | \(|\)|\u2026", cells[ci]):
                    t = t.strip().strip(".").lower()
                    t = re.sub(r"\s+\d.*$", "", t) if re.search(r"suburi|kumitachi", t) and re.search(r"\d", t) else t
                    if len(t) < 4 or t in SKIP_TERMS or not re.search(r"[a-z]", t) or t.startswith("open") or t.startswith("close"):
                        continue
                    g.setdefault(t, (did, short[:140]))
    for t, v in EXTRA.items():
        g.setdefault(t, v)
    return g


class Builder:
    def __init__(self):
        self.nav = []  # (level, id, title, tab)
        self.used = set()
        self.tcount = {}

    def uid(self, base):
        u, i = base, 2
        while u in self.used:
            u, i = f"{base}-{i}", i + 1
        self.used.add(u)
        return u

    def block(self, el, prefix, tabtitle):
        tag = el.tag
        if tag == "gone":
            return ""
        if tag == "paragraph":
            lvl = el.get("heading")
            text_only = "".join(el.itertext()).strip()
            if lvl:
                lvl = int(lvl)
                if lvl == 1:
                    return ""  # tab title rendered separately
                m = re.match(r"(Stage|Step) (\d)", text_only)
                if m:
                    hid = f"{prefix}-{m.group(1).lower()}-{m.group(2)}"
                    self.used.add(hid)
                else:
                    hid = self.uid(f"{prefix}-{slug(text_only)}")
                self.nav.append((lvl, hid, text_only, prefix))
                if lvl == 2:
                    CTX["section"] = (hid, text_only)
                inner = esc(text_only)
                return f'<h{lvl} id="{hid}"><a class="anchor" href="#{hid}">#</a>{inner}</h{lvl}>\n'
            if not text_only and not list(el):
                return ""
            CTX["seen"] = set()
            out = f"<p>{videos(inline(el, prefix))}</p>\n"
            CTX["seen"] = None
            return out
        if tag == "table":
            return self.table(el, prefix)
        if tag == "list":
            kind = el.get("kind", "bullet")
            items = []
            for li in el:
                inner = "".join(self.block(c, prefix, tabtitle) if c.tag != "paragraph" else f"{videos(inline(c, prefix))}" for c in li)
                if kind == "check":
                    key = slug("".join(li.itertext()))[:50]
                    items.append(f'<li class="chk"><label><input type="checkbox" data-key="{prefix}-{key}"> <span>{inner}</span></label></li>')
                else:
                    items.append(f"<li>{inner}</li>")
            tagname = "ol" if kind == "ordered" else "ul"
            cls = ' class="checks"' if kind == "check" else ""
            return f"<{tagname}{cls}>" + "".join(items) + f"</{tagname}>\n"
        return ""

    def table(self, el, prefix):
        rows = [r for r in el if r.tag == "row"]
        if not rows:
            return ""
        header = rows[0]
        hcells = [c for c in header if c.tag == "cell"]
        is_header = hcells and hcells[0].get("header") == "true"
        heads = ["".join(c.itertext()).strip() for c in hcells] if is_header else []
        colcls = []
        for h in heads:
            colcls.append("c-iw" if re.match(r"(For )?Iwama", h) else "c-kai" if re.match(r"(For )?(Kai|Takemusu)", h) else "")
        compact = len(hcells) <= 3 or (len(hcells) <= 5 and all(len("".join(c.itertext())) < 110 for r in rows for c in r if c.tag == "cell"))
        out = [f'<div class="tw"><table class="t{" compact" if compact else ""}{" wide" if compact and len(hcells) >= 4 else ""}">']
        if is_header:
            out.append("<thead><tr>" + "".join(
                f'<th class="{colcls[i]}">{inline(c[0], prefix) if len(c) else ""}</th>' for i, c in enumerate(hcells)) + "</tr></thead>")
            body_rows = rows[1:]
        else:
            body_rows = rows
        out.append("<tbody>")
        stagecol = heads.index("Stage") if "Stage" in heads else -1
        ti = self.tcount.get(prefix, 0)
        self.tcount[prefix] = ti + 1
        for ri, r in enumerate(body_rows):
            cells = [c for c in r if c.tag == "cell"]
            tds = []
            first = "".join(cells[0].itertext()).strip() if cells else ""
            did = ROWDEF.get((ti, ri)) if prefix == "ref" and is_header else None
            CTX["row_def"] = did
            for i, c in enumerate(cells):
                cls = colcls[i] if i < len(colcls) else ""
                CTX["seen"] = set()
                inner = "".join(f'<div class="cp">{para_html(p, prefix, True)}</div>' for p in c if p.tag == "paragraph")
                CTX["seen"] = None
                if did and i == len(cells) - 1:
                    bl = BACKLINKS.get(did, {})
                    if bl:
                        inner += '<div class="seen">Appears in: ' + " \u00b7 ".join(f'<a class="x" href="#{k}">{esc(v.split(":")[0] if re.match(r"(Stage|Step) \d", v) else v)}</a>' for k, v in list(bl.items())[:12]) + "</div>"
                if i == stagecol:
                    txt = "".join(c.itertext()).strip()
                    inner = re.sub(r"\d", lambda m: f'<a class="x" href="#grades-stage-{m.group(0)}">{m.group(0)}</a>', esc(txt))
                lab = f' data-label="{esc(heads[i])}"' if i < len(heads) and heads[i] else ""
                tds.append(f'<td class="{cls}"{lab}>{inner}</td>')
            CTX["row_def"] = None
            rid = f' id="{did}" class="def"' if did else ""
            sec = CTX["section"]
            if prefix == "grades" and heads and heads[0] == "Technique" and sec and sec[0].startswith("grades-stage"):
                name = first.split(":")[0].strip()
                rowid = self.uid(f"{sec[0]}-{slug(name)}")
                rid = f' id="{rowid}" class="def"'
                txt = ["".join(c.itertext()).strip() for c in cells]
                ROWS.append(dict(id=rowid, name=name, first=txt[0], section=sec, iw=txt[1] if len(txt) > 1 else "", kai=txt[2] if len(txt) > 2 else ""))
            out.append(f"<tr{rid}>" + "".join(tds) + "</tr>")
        out.append("</tbody></table></div>\n")
        return "".join(out)

    def tab(self, xmlpath, prefix, title, lead_skip=False):
        root = ET.fromstring(open(xmlpath).read())
        h = [f'<section class="tab" id="{prefix}"><header class="tabhead"><p class="kicker">{esc(title[0])}</p><h1>{esc(title[1])}</h1></header>\n']
        self.used.add(prefix)
        self.nav.append((1, prefix, title[1], prefix))
        for el in root:
            h.append(self.block(el, prefix, title))
        h.append("</section>\n")
        return "".join(h)


CSS = r"""
:root{--bg:#2b2b2b;--panel:#333;--ink:#ececec;--mute:#a8a8a8;--line:#444;--or:#FFA500;--kai:#4fd1c5;--oth:#b39ddb}
*{box-sizing:border-box}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}html{scroll-behavior:auto}}
/* offset jump targets below the sticky top bar. Not scroll-padding on html: that makes Chrome scroll the page while typing in the sticky search box */
main [id]{scroll-margin-top:72px}
body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.55 'Poppins',system-ui,sans-serif}
a{color:var(--or)}
a.x{color:var(--or);text-decoration:none;border-bottom:1px dotted var(--or)}
a.yt{color:#ffd27a;text-decoration:none}
a.yt::before{content:'\25B6\FE0E';font-size:.7em;margin-right:.25em;opacity:.8}
a.yt:hover,a.x:hover{text-decoration:underline}
.vid{display:block;margin:3px 0;line-height:1.45}
.vid .lbl{margin-left:4px}
.src{color:var(--mute);font-size:12px;margin-left:2px}
.lbl.unk{display:none}
.vt{display:block;margin-top:4px}
.top{position:sticky;top:0;z-index:20;display:flex;gap:12px;align-items:center;padding:10px 18px;background:#222;border-bottom:1px solid var(--line)}
.brand{font-weight:700;color:var(--or);text-decoration:none;white-space:nowrap}
.brand small{color:var(--mute);font-weight:400;margin-left:6px}
.qw{position:relative;flex:1;min-width:120px;max-width:460px}
#dd{position:absolute;left:0;right:0;top:calc(100% + 6px);margin:0;padding:6px;list-style:none;background:#1e1e1e;border:1px solid #555;border-radius:10px;max-height:min(70vh,520px);overflow:auto;box-shadow:0 12px 30px rgba(0,0,0,.5);z-index:30}
#dd li{display:grid;grid-template-columns:1fr auto;gap:0 10px;padding:8px 10px;border-radius:7px;cursor:pointer}
#dd li.on,#dd li:hover{background:#3a3a3a}
#dd .nm{font-weight:700;color:var(--ink)}
#dd .kd{font-size:11px;color:var(--or);align-self:center;white-space:nowrap}
#dd .ds{grid-column:1/-1;font-size:12.5px;color:var(--mute);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#dd .none{color:var(--mute);cursor:default}
#dd li.grp{display:block;cursor:default;padding:10px 10px 4px;font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:var(--mute)}
#dd li.grp:hover{background:none}
#dd mark{background:none;color:var(--or);font-weight:700}
#dd .ds.wrap{white-space:normal}
#q{width:100%;background:#1b1b1b;border:1px solid var(--line);color:var(--ink);border-radius:8px;padding:8px 12px;font:inherit}
.seg{display:flex;border:1px solid var(--line);border-radius:8px;overflow:hidden}
.seg button{background:none;border:0;color:var(--mute);padding:7px 12px;font:inherit;cursor:pointer}
.seg button.on{background:#444;color:var(--ink)}
.seg button[data-v=iw]{color:var(--or)}.seg button[data-v=kai]{color:var(--kai)}
.seg button[data-v=iw].on{background:rgba(255,165,0,.2)}.seg button[data-v=kai].on{background:rgba(79,209,197,.2)}
.seg button:not(.on):hover{background:#333}
#menu{display:none;background:none;border:1px solid var(--line);color:var(--ink);border-radius:8px;padding:6px 10px;font:inherit}
.wrap{display:flex}
nav.side{position:sticky;top:57px;align-self:flex-start;width:270px;flex:none;height:calc(100vh - 57px);overflow:auto;padding:16px 10px 40px 18px;border-right:1px solid var(--line)}
nav.side a{display:block;color:var(--mute);text-decoration:none;padding:3px 8px;border-radius:6px;font-size:13.5px}
nav.side a:hover{color:var(--ink);background:#3a3a3a}
nav.side a.l1{color:var(--or);font-weight:700;font-size:12px;letter-spacing:.08em;text-transform:uppercase;margin-top:14px}
nav.side a.l3{padding-left:22px;font-size:12.5px}
nav.side a.act{color:var(--ink);background:#3a3a3a}
main{flex:1;min-width:0;padding:8px 32px 120px;max-width:1300px}
.tabhead{margin:36px 0 8px;padding-bottom:14px;border-bottom:2px solid var(--or)}
.kicker{margin:0;color:var(--mute);font-size:12px;letter-spacing:.12em;text-transform:uppercase}
h1{margin:4px 0 0;font-size:30px;color:var(--or)}
h2{margin:40px 0 10px;font-size:22px}
h3{margin:26px 0 8px;font-size:17px;color:#ddd}
h2 .anchor,h3 .anchor{opacity:0;margin-left:-20px;width:20px;display:inline-block;color:var(--mute);text-decoration:none}
h2:hover .anchor,h3:hover .anchor{opacity:1}
p{margin:8px 0;max-width:80ch}
.tw{overflow-x:auto;margin:12px 0 18px;border:1px solid var(--line);border-radius:10px}
table.t{border-collapse:collapse;width:100%;font-size:13.8px}
.t th{position:sticky;top:0;background:#3b3b3b;text-align:left;padding:9px 12px;font-weight:700;border-bottom:1px solid var(--line)}
.t td{vertical-align:top;padding:10px 12px;border-top:1px solid var(--line)}
.t tr:hover td{background:#303030}
.t th.c-iw{color:var(--or)}.t th.c-kai{color:var(--kai)}
.t td.c-iw{border-left:3px solid rgba(255,165,0,.35)}.t td.c-kai{border-left:3px solid rgba(79,209,197,.35)}
.t td:first-child{min-width:150px}
.cp+.cp{margin-top:6px}
.watch{display:block;margin-top:6px;color:var(--mute)}
.watch .arrow{color:var(--mute)}
.lbl{display:inline-block;font-size:10.5px;font-weight:700;letter-spacing:.04em;padding:0 5px;border-radius:4px;line-height:17px;vertical-align:1px}
.lbl.iw{background:rgba(255,165,0,.16);color:var(--or)}
.lbl.kai{background:rgba(79,209,197,.16);color:var(--kai)}
.lbl.oth{background:rgba(179,157,219,.16);color:var(--oth)}
ul.checks{list-style:none;padding-left:0}
li.chk label{display:flex;gap:8px;cursor:pointer}
li.chk input{accent-color:var(--or);margin-top:5px}
li.chk input:checked+span{color:var(--mute);text-decoration:line-through}
body.only-iw .vid-kai,body.only-kai .vid-iw,body.only-iw .c-kai,body.only-kai .c-iw,body.only-iw .t .c-kai,body.only-kai .t .c-iw{display:none!important}
.hide{display:none!important}
mark{background:rgba(255,165,0,.35);color:inherit;border-radius:2px}
.route{display:flex;flex-wrap:wrap;gap:8px;margin:18px 0 0}
.route a{background:#3a3a3a;color:var(--ink);text-decoration:none;padding:6px 12px;border-radius:20px;font-size:13px;border:1px solid var(--line)}
.route a:hover{border-color:var(--or)}
.route .sep{color:var(--mute);align-self:center}
a.term{color:inherit;text-decoration:none;border-bottom:1px dashed rgba(236,236,236,.45)}
a.term:hover{color:var(--or);border-bottom-color:var(--or)}
tr.def:target td{background:rgba(255,165,0,.12)}
.seen{margin-top:6px;font-size:12px;color:var(--mute)}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0}
.chips a{background:#3a3a3a;color:var(--ink);text-decoration:none;padding:6px 12px;border-radius:20px;font-size:13px;border:1px solid var(--line)}
.chips a:hover{border-color:var(--or)}
.chips a span{color:var(--mute);font-size:12px}
p.sub{color:var(--mute);margin-top:-4px}
nav.side .ne{display:block;color:var(--mute);font-size:12.5px;line-height:1.35}
svg.aicon{width:30px;height:30px;vertical-align:-7px;margin-right:10px;color:var(--ink);flex:none}
svg.aicon.sm{width:20px;height:20px;vertical-align:-5px;margin-right:6px}
.vid .dur{color:var(--mute);font-size:12px}
.niw{color:var(--or)}.nkai{color:var(--kai)}.noth{color:var(--oth)}
.chips a span.niw,.chips a span.nkai,.chips a span.noth,.chips a span.nb{font-size:inherit}.chips a span.niw{color:var(--or)}.chips a span.nkai{color:var(--kai)}.chips a span.noth{color:var(--oth)}.chips a span.nb{color:var(--ink)}
table.tech td{vertical-align:top}table.tech td>div{margin:0 0 6px}table.tech .none{color:var(--mute)}
p.hc{margin:-2px 0 10px;font-size:14px;color:var(--mute)}
@keyframes fl{from{background:rgba(255,165,0,.28)}to{background:transparent}}
.flash,.flash td{animation:fl 1.6s ease-out}
footer{color:var(--mute);font-size:12px;margin-top:60px;border-top:1px solid var(--line);padding-top:12px}
#totop{position:fixed;right:18px;bottom:18px;background:#444;color:var(--ink);border:0;border-radius:20px;padding:8px 12px;cursor:pointer;opacity:.85}
@media (max-width:900px){
 #menu{display:block}
 nav.side{position:fixed;top:57px;left:0;z-index:15;background:#262626;transform:translateX(-100%);transition:transform .2s;width:280px}
 nav.side.open{transform:none}
 main{padding:6px 14px 100px}
 .brand small{display:none}
 .tw{border:0;overflow:visible}
 table.t,.t tbody,.t tr,.t td{display:block;width:100%}
 .t thead{display:none}
 .t tr{border:1px solid var(--line);border-radius:10px;margin:0 0 12px;padding:4px 0;background:#303030}
 .t td{border-top:0;padding:6px 12px}
 .t td:first-child{font-size:15px;padding-top:10px;min-width:0}
 .t td[data-label]:not(:first-child)::before{content:attr(data-label);display:block;font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:var(--mute);margin-bottom:2px}
 .t td.c-iw::before{color:var(--or)!important}.t td.c-kai::before{color:var(--kai)!important}
 .t td.c-iw,.t td.c-kai{border-left:3px solid;margin-left:8px;width:calc(100% - 8px)}
 .t td.c-iw{border-left-color:rgba(255,165,0,.5)}.t td.c-kai{border-left-color:rgba(79,209,197,.5)}
 .top{flex-wrap:wrap;gap:8px;padding:8px 12px}
 .qw{order:5;flex:1 1 100%;max-width:none}
 #q{font-size:16px}
 .seg{margin-left:auto}
 .seg button{padding:6px 10px}
 nav.side{top:100px;height:calc(100vh - 100px)}
 main [id]{scroll-margin-top:112px}
 h1{font-size:24px}
 .tw:has(table.compact){overflow-x:auto}
 table.t.compact{display:table;width:100%}
 .tw:has(table.compact.wide) table{min-width:620px}
 .t.compact thead{display:table-header-group}.t.compact tbody{display:table-row-group}
 .t.compact tr{display:table-row;border:0;border-radius:0;margin:0;padding:0;background:none}
 .t.compact td,.t.compact td.c-iw,.t.compact td.c-kai{display:table-cell;width:auto;margin:0;border-left:0;border-top:1px solid var(--line);padding:8px 8px;font-size:14px}
 .t.compact td:first-child{font-size:14px;padding-top:8px}
 .t.compact td::before{display:none!important}
 .t.compact th{padding:6px 8px}
}
"""

JS = r"""
(function(){
 var store={get:function(k){try{return localStorage.getItem(k)}catch(e){return null}},set:function(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
 // column toggle
 var seg=document.querySelectorAll('.seg button');
 function setView(v){document.body.classList.remove('only-iw','only-kai');if(v!=='both')document.body.classList.add('only-'+v);
  seg.forEach(function(b){b.classList.toggle('on',b.dataset.v===v)});store.set('aikido-view',v)}
 seg.forEach(function(b){b.onclick=function(){setView(b.dataset.v)}});
 setView(store.get('aikido-view')||'both');
 // checkboxes
 document.querySelectorAll('li.chk input').forEach(function(c){c.checked=store.get('aikido-chk-'+c.dataset.key)==='1';
  c.onchange=function(){store.set('aikido-chk-'+c.dataset.key,c.checked?'1':'0')}});
 // mobile menu
 var nav=document.querySelector('nav.side');document.getElementById('menu').onclick=function(){nav.classList.toggle('open')};
 nav.addEventListener('click',function(e){if(e.target.tagName==='A')nav.classList.remove('open')});
 // typeahead over names
 var q=document.getElementById('q'),dd=document.getElementById('dd'),sel=-1,cur=[];
 NAMES.forEach(function(x){x.l=norm(x.n);x.le=norm(x.e||'')});
 function score(x,v){var i=x.l.indexOf(v);if(i===0)return 0;if(i>0&&/[\s\-\/(]/.test(x.l[i-1]))return 1;if(i>0)return 3;var j=x.le.indexOf(v);if(j===0||j>0&&/[\s\-\/(]/.test(x.le[j-1]))return 4;return -1}
 var kindRank={'Definition':0,'By attack':1,'Section':3};
 function esc(t){return String(t).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
 // full-text index, built from the page itself so it never drifts from the content
 function norm(t){return String(t).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[\u2019']/g,'').replace(/[-_\/\u2010-\u2014]/g,' ').replace(/\s+/g,' ').trim()}
 var UNITS=[],VIDS=[],fid=0;
 (function(){var sec='',sub='';
  document.querySelectorAll('main h2, main h3, main tbody tr, main li, main p, main .vid').forEach(function(el){
   var tg=el.tagName;
   function ht(){return el.textContent.replace(/^\s*#/,'').trim()}
   if(tg==='H2'){sec=ht();sub='';return}
   if(tg==='H3'){sub=ht();return}
   var where=sub?sec+' \u203a '+sub:sec;
   if(el.classList.contains('vid')){
    var a=el.querySelector('a'),lb=el.querySelector('.lbl'),sr=el.querySelector('.src');if(!a)return;
    var lab=sr?sr.textContent.replace(/[()]/g,'').trim():'',title=a.textContent.trim();
    var who=LAB_PEOPLE[lab]||'';Object.keys(TITLE_PEOPLE).forEach(function(k){var n=TITLE_PEOPLE[k];if(norm(title).indexOf(k)>=0&&who.indexOf(n)<0)who=n+(who?', '+who:'')});
    var row=el.closest('tr'),rn=row?(row.querySelector('td,th')||row).textContent.trim().split(/[.:\u25b8]/)[0].slice(0,60):'';
    if(!el.id)el.id='v'+(++fid);
    VIDS.push({el:el,title:title,tag:lb?lb.textContent.trim():'',lab:lab,who:who,where:rn||where,
     t:norm(title+' '+lab+' '+who+' '+(lb?lb.textContent:'')),kai:el.classList.contains('vid-kai'),iw:el.classList.contains('vid-iw')});return}
   if(el.closest('#dd,nav'))return;
   if(tg!=='TR'&&el.parentElement.closest('main tbody tr, main li'))return;
   if(tg==='P'&&el.closest('li'))return;
   var raw=el.textContent.replace(/\s+/g,' ').trim();if(raw.length<3)return;
   if(!el.id)el.id='f'+(++fid);
   var name=tg==='TR'?(el.querySelector('td,th')||el).textContent.trim().split(/[.:\u25b8]/)[0].slice(0,60):'';
   UNITS.push({el:el,raw:raw,t:norm(raw),where:where,name:name});
  });
  try{var h=location.hash.slice(1);if(/^[fv]\d+$/.test(h)){var el=document.getElementById(h);if(el)el.scrollIntoView({block:'start'})}}catch(_){}
 })();
 var CKEYS=Object.keys(CONCEPTS).map(function(k){return[norm(k),CONCEPTS[k].map(norm)]});
 // each query word becomes a set of alternatives: the word itself (weight 0) plus any idea it names (weight 1)
 function terms(v){var whole=null;CKEYS.forEach(function(c){if(c[0]===v||(v.length>3&&c[0].indexOf(v)===0&&c[0].indexOf(' ')<0))whole=c});
  if(whole)return[[[v,0]].concat(whole[1].map(function(x){return[x,1]}))];
  return v.split(' ').filter(Boolean).map(function(w){var alts=[[w,0]];
   CKEYS.forEach(function(c){if(c[0]===w||(w.length>3&&c[0].indexOf(w)===0))c[1].forEach(function(x){alts.push([x,1])})});return alts})}
 function hit(t,w){var i=t.indexOf(w);while(i>=0){if(i===0||!/[a-z0-9]/.test(t[i-1]))return 1;i=t.indexOf(w,i+1)}return 0}
 function match(t,ts){var sc=0;for(var k=0;k<ts.length;k++){var best=-1;
   for(var m=0;m<ts[k].length;m++){if(hit(t,ts[k][m][0])){var w=ts[k][m][1];if(best<0||w<best)best=w}}
   if(best<0)return -1;sc+=best}return sc}
 function snip(raw,ts){var n=norm(raw),pos=-1,len=0;
  ts.forEach(function(a){a.forEach(function(x){if(pos<0){var i=n.indexOf(x[0]);if(i>=0){pos=i;len=x[0].length}}})});
  // norm() keeps length except for removed quotes/accents; close enough for a snippet window
  var st=Math.max(0,pos-50),out=raw.slice(st,st+170);
  var e=esc(out);ts.forEach(function(a){a.forEach(function(x){if(x[0].length<3)return;
   var re=new RegExp('(^|[^a-z0-9])('+x[0].replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/ /g,'[\\s\\-]')+')','gi');e=e.replace(re,'$1<mark>$2</mark>')})});
  return(st>0?'\u2026':'')+e+(st+170<raw.length?'\u2026':'')}
 var VIEWHIDE=function(v){return document.body.classList.contains('only-iw')&&v.kai||document.body.classList.contains('only-kai')&&v.iw};
 function show(){var raw=q.value.trim(),v=norm(raw);if(!v){close();return}
  var names=NAMES.map(function(x){return[score(x,v),x]}).filter(function(p){return p[0]>=0})
   .sort(function(a,b){return a[0]-b[0]||(kindRank[a[1].k]||2)-(kindRank[b[1].k]||2)||a[1].n.length-b[1].n.length}).slice(0,8).map(function(p){return{type:'name',x:p[1]}});
  var ts=terms(v);
  var vids=VIDS.filter(function(x){return!VIEWHIDE(x)}).map(function(x){return[match(x.t,ts),x]}).filter(function(p){return p[0]>=0})
   .sort(function(a,b){return a[0]-b[0]}).map(function(p){return{type:'vid',x:p[1]}});
  var txt=UNITS.map(function(x){return[match(x.t,ts),x]}).filter(function(p){return p[0]>=0})
   .sort(function(a,b){return a[0]-b[0]||a[1].raw.length-b[1].raw.length}).map(function(p){return{type:'txt',x:p[1]}});
  // a person or channel search puts their videos first
  var personish=VIDS.some(function(x){return hit(norm(x.who+' '+x.lab),v)});
  var groups=[['Names',names,8],['On the page',txt,12],['Videos',vids,15]];
  if(personish)groups=[groups[2],groups[0],groups[1]];
  cur=[];var h=[];
  groups.forEach(function(g){if(!g[1].length)return;
   h.push('<li class="grp" aria-hidden="true">'+g[0]+(g[1].length>g[2]?' \u00b7 top '+g[2]+' of '+g[1].length:' \u00b7 '+g[1].length)+'</li>');
   g[1].slice(0,g[2]).forEach(function(r){var i=cur.length;cur.push(r);var x=r.x,li;
    if(r.type==='name')li='<span class="nm">'+esc(x.n)+'</span><span class="kd">'+esc(x.k)+'</span>'+(x.e?'<span class="ds">'+esc(x.e)+'</span>':'');
    else if(r.type==='vid')li='<span class="nm">'+esc(x.title)+'</span><span class="kd">'+esc(x.tag)+(x.lab?' \u00b7 '+esc(x.lab):'')+'</span><span class="ds">'+esc(x.where)+(x.who?' \u2014 '+esc(x.who.split(', ')[0]):'')+'</span>';
    else li='<span class="nm">'+esc(x.name||x.where.split(' \u203a ').pop())+'</span><span class="kd">'+esc(x.where.split(' \u203a ')[0].slice(0,28))+'</span><span class="ds wrap">'+snip(x.raw,ts)+'</span>';
    h.push('<li role="option" data-i="'+i+'">'+li+'</li>')})});
  sel=cur.length?0:-1;
  dd.innerHTML=cur.length?h.join(''):'<li class="none">Nothing matches \u201c'+esc(raw)+'\u201d</li>';
  mark();dd.hidden=false;q.setAttribute('aria-expanded','true')}
 function close(){dd.hidden=true;q.setAttribute('aria-expanded','false')}
 // in-page jumps go into browser history so Back returns to where you were.
 // pushState throws in the Claude artifact sandbox, so fall back to a plain scroll there.
 var canHist=true;try{history.scrollRestoration='manual';history.replaceState({y:window.scrollY},'')}catch(_){canHist=false}
 function flash(el){el.scrollIntoView({block:'start'});el.classList.remove('flash');void el.offsetWidth;el.classList.add('flash')}
 function jump(id){var el=document.getElementById(id);if(!el)return;
  if(canHist){try{history.replaceState({y:window.scrollY},'');history.pushState({id:id},'','#'+id)}catch(_){canHist=false}}
  flash(el)}
 window.addEventListener('popstate',function(e){var st=e.state||{};
  if(typeof st.y==='number'){window.scrollTo(0,st.y);return}
  var id=st.id||location.hash.slice(1),el=id&&document.getElementById(id);
  if(el)flash(el);else window.scrollTo(0,0)});
 function go(r){if(!r)return;close();q.value='';q.blur();
  var id=r.type==='name'?r.x.h.slice(1):r.x.el.id;jump(id)}
 function mark(){var on=null;dd.querySelectorAll('li[data-i]').forEach(function(li){var y=+li.dataset.i===sel;li.classList.toggle('on',y);if(y)on=li});
  // scroll only the dropdown, never the page
  if(on){var t=on.offsetTop,b=t+on.offsetHeight;if(t<dd.scrollTop)dd.scrollTop=t-6;else if(b>dd.scrollTop+dd.clientHeight)dd.scrollTop=b-dd.clientHeight+6}}
 q.addEventListener('input',show);q.addEventListener('focus',show);
 q.addEventListener('keydown',function(e){if(dd.hidden)return;
  if(e.key==='ArrowDown'){sel=Math.min(sel+1,cur.length-1);mark();e.preventDefault()}
  else if(e.key==='ArrowUp'){sel=Math.max(sel-1,0);mark();e.preventDefault()}
  else if(e.key==='Enter'){go(cur[sel]);e.preventDefault()}
  else if(e.key==='Escape'){close();q.blur()}});
 dd.addEventListener('mousedown',function(e){var li=e.target.closest('li[data-i]');if(li){e.preventDefault();go(cur[+li.dataset.i])}});
 document.addEventListener('click',function(e){if(!e.target.closest('.qw'))close()});
 document.addEventListener('keydown',function(e){if(e.key==='/'&&document.activeElement!==q){e.preventDefault();q.focus()}});
 // instant in-page jumps
 document.addEventListener('click',function(e){var a=e.target.closest('a[href^="#"]');if(!a||e.metaKey||e.ctrlKey)return;var id=a.getAttribute('href').slice(1);if(!document.getElementById(id))return;e.preventDefault();jump(id)});
 // external links always open in a new tab
 document.addEventListener('click',function(e){var a=e.target.closest('a[href]');if(!a||a.target==='_blank')return;var h=a.getAttribute('href');if(!/^https?:/i.test(h)||a.host===location.host)return;a.target='_blank';a.rel='noopener noreferrer'});
 // active nav item
 var links={};document.querySelectorAll('nav.side a').forEach(function(a){links[a.getAttribute('href').slice(1)]=a});
 var heads=[].slice.call(document.querySelectorAll('main h2[id], main section[id]'));
 var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){var a=links[e.target.id];if(a){document.querySelectorAll('nav.side a.act').forEach(function(x){x.classList.remove('act')});a.classList.add('act')}}})},{rootMargin:'-60px 0px -70% 0px'});
 heads.forEach(function(h){io.observe(h)});
 document.getElementById('totop').onclick=function(){window.scrollTo(0,0)};
})();
"""


ATTACKS = [
 ("shomen-uchi", "shomen uchi", "Front strike: hand blade straight down onto the head", r"shomen uchi|front[- ]strike|overhead strike"),
 ("yokomen-uchi", "yokomen uchi / yokumen uchi", "Side strike: diagonal swing at the side of the head", r"yok[ou]men uchi|side[- ]strike"),
 ("tsuki", "tsuki / mune tsuki", "Punch to the stomach or chest", r"\bpunch|mune[- ]tsuki|\btsuki (irimi|kote|ushiro|gyaku|rokkyo)|from a punch"),
 ("gyaku-hanmi-katate-dori", "gyaku hanmi katate dori / katate tori gyaku hanmi", "Mirror-side wrist grab: their left on your right", r"mirror-side|gyaku hanmi|katate[- ]dori(?! jiyu)|\ba wrist grab|katate tori (sankyo|nikkyo)"),
 ("kosa-dori", "kosa dori / katate tori ai hanmi", "Cross grab: their right on your right", r"cross[- ]grab|ai hanmi|kosa dori|gyakute"),
 ("ryote-dori", "ryote dori / ryote tori", "Both wrists held from the front", r"both wrists|ryote[- ](dori|tori)"),
 ("morote-dori", "morote dori / gyaku morote tori", "Two hands on one arm", r"two hands on one arm|two-hand grab|morote"),
 ("kata-dori", "kata dori / kata tori", "Grab at one shoulder", r"shoulder[- ]grab|kata[- ](dori|tori)\b|katadori"),
 ("ryokata-dori", "ryo kata dori / ryokata tori", "Both shoulders grabbed", r"both shoulders|ryo ?kata"),
 ("ushiro-ryote-dori", "ushiro ryote dori / ushiro ryote tori", "Both wrists grabbed from behind", r"rear two-wrist|ushiro ryote|from behind|attacks from behind"),
 ("tachi-dori", "tachi dori / bokken dori", "Sword attack: taking the sword", r"against the sword|sword taking|tachi[- ]dori|bokken dori|against sword|against the bokken"),
 ("jo-dori", "jo dori", "Staff attack: taking the staff", r"against the staff|jo[- ](dori|tori)|middle thrust|staff, (and|one)"),
 ("tanto-dori", "tanken dori / tanto dori", "Knife attack: taking the knife", r"knife|tanken|tanto"),
]
SKIP_ROWS = re.compile(r"^(Sword|Staff|Warm-up|Falling|Stance|Moving off|See a grading|Rolls|Breakfalls|Foundations|The blending turn|Flowing turn|Standing breath|Seated breath)", re.I)


def notes(cell):
    return cell.split("\u25b8")[0]


def grade_of(cell):
    n = notes(cell)
    m = re.search(r"((?:\d(?:st|nd|rd|th) (?:and \d(?:st|nd|rd|th) )?kyu|[1-3](?:st|nd|rd) Dan|After the kyu grades|Not on [^.]*|Not named[^.]*|One of the attacks you can choose|From 3rd kyu[^.]*|Part of every grade[^.]*|Spread across[^.]*))", n)
    return m.group(1) if m else ""


# (attack key, technique, Iwama grade, Kai grade, stage, row name)
ATTACK_ITEMS = [
 ("gyaku-hanmi-katate-dori", "tai no henko", "6th kyu, static; 5th kyu, flowing", "", 1, "The blending turn"),
 ("gyaku-hanmi-katate-dori", "ikkyo", "5th kyu", "", 2, "Ikkyo"),
 ("gyaku-hanmi-katate-dori", "nikkyo", "4th kyu", "3rd kyu (katate tori)", 3, "Nikkyo"),
 ("gyaku-hanmi-katate-dori", "shiho nage / shihonage", "4th kyu", "7th kyu", 3, "Shihonage"),
 ("gyaku-hanmi-katate-dori", "sumi otoshi", "", "7th kyu", 2, "Sumi otoshi"),
 ("gyaku-hanmi-katate-dori", "sokumen irimi nage", "", "7th kyu", 2, "Sokumen irimi nage"),
 ("gyaku-hanmi-katate-dori", "uchi kaiten nage", "", "5th kyu", 4, "Inside rotary throw"),
 ("gyaku-hanmi-katate-dori", "sankyo", "", "4th kyu (katate tori)", 5, "Sankyo from a wrist grab"),
 ("gyaku-hanmi-katate-dori", "kote gaeshi", "", "3rd kyu", 5, "The main throws, two ways each"),
 ("gyaku-hanmi-katate-dori", "gokyo", "", "2nd kyu", 6, "Gokyo"),
 ("gyaku-hanmi-katate-dori", "koshi nage", "", "1st kyu", 6, "Koshi nage"),
 ("gyaku-hanmi-katate-dori", "suwari waza irimi nage", "", "4th kyu", 5, "Kneeling techniques"),
 ("gyaku-hanmi-katate-dori", "suwari waza kote gaeshi", "", "3rd kyu", 5, "Kneeling techniques"),
 ("gyaku-hanmi-katate-dori", "suwari waza yonkyo, rokkyo", "", "1st kyu", 6, "Kneeling techniques"),
 ("gyaku-hanmi-katate-dori", "hanmi handachi shihonage", "", "1st kyu", 6, "You kneel, they stand"),
 ("kosa-dori", "kote gaeshi", "5th kyu", "", 2, "Kote gaeshi"),
 ("kosa-dori", "ikkyo", "", "7th kyu", 2, "Ikkyo"),
 ("kosa-dori", "sokumen irimi nage", "", "5th kyu", 4, "Sokumen irimi nage from the cross grab"),
 ("kosa-dori", "yonkyo", "", "2nd kyu", 6, "Sankyo and yonkyo"),
 ("kosa-dori", "suwari waza yonkyo", "", "2nd kyu", 6, "Kneeling techniques"),
 ("ryote-dori", "suwari waza kokyu ho", "6th kyu", "6th kyu", 1, "Seated breath exercise"),
 ("ryote-dori", "tenchi nage", "", "4th kyu", 5, "Tenchi nage"),
 ("ryote-dori", "juji garami", "", "2nd kyu", 6, "Juji garami / juji nage"),
 ("ryote-dori", "hanmi handachi aiki nage", "", "2nd kyu", 6, "You kneel, they stand"),
 ("morote-dori", "kokyu ho", "6th kyu", "", 1, "Standing breath exercise"),
 ("morote-dori", "ikkyo", "", "1st kyu", 6, "Two-hand grab"),
 ("morote-dori", "sokumen irimi nage", "", "1st kyu", 6, "Two-hand grab"),
 ("kata-dori", "nikkyo", "", "6th kyu", 3, "Nikkyo"),
 ("kata-dori", "suwari waza nikkyo", "", "4th kyu", 5, "Kneeling techniques"),
 ("kata-dori", "rokkyo", "", "2nd kyu", 6, "Rokkyo / hiji shime"),
 ("kata-dori", "suwari waza sokumen irimi nage", "", "1st kyu", 6, "Kneeling techniques"),
 ("ryokata-dori", "aiki otoshi", "", "1st kyu", 6, "Aiki otoshi, ushiro ate"),
 ("ryokata-dori", "hanmi handachi tenchi nage", "", "1st kyu", 6, "You kneel, they stand"),
 ("ushiro-ryote-dori", "ushiro waza (three, your choice)", "1st kyu", "", 6, "Attacks from behind"),
 ("ushiro-ryote-dori", "sankyo", "", "2nd kyu", 6, "Sankyo and yonkyo"),
 ("ushiro-ryote-dori", "sokumen irimi nage, tenchi nage", "", "2nd kyu", 6, "Attacks from behind"),
 ("ushiro-ryote-dori", "aiki nage", "", "1st kyu", 6, "Attacks from behind"),
 ("shomen-uchi", "irimi nage", "", "7th kyu", 2, "Irimi nage"),
 ("shomen-uchi", "ikkyo", "3rd kyu (attack not fixed)", "6th kyu", 4, "Ikkyo from a front strike"),
 ("shomen-uchi", "nikkyo", "3rd kyu", "5th kyu", 4, "Nikkyo from a front strike"),
 ("shomen-uchi", "suwari waza ikkyo", "1st kyu (attack not fixed)", "5th kyu", 6, "Kneeling ikkyo"),
 ("shomen-uchi", "suwari waza sankyo", "", "4th kyu", 5, "Kneeling techniques"),
 ("yokomen-uchi", "nikkyo", "1st kyu", "", 6, "Side-strike nikkyo"),
 ("yokomen-uchi", "shihonage", "", "5th kyu", 4, "Side-strike shihonage"),
 ("yokomen-uchi", "kokyu nage", "", "4th kyu", 5, "Kokyu nage"),
 ("yokomen-uchi", "tenbinage", "", "3rd kyu", 5, "Tenbinage"),
 ("yokomen-uchi", "suwari waza shihonage", "", "2nd kyu", 6, "Kneeling techniques"),
 ("tsuki", "irimi nage", "", "6th kyu", 3, "Punch defences"),
 ("tsuki", "kote gaeshi", "", "6th kyu", 3, "Punch defences"),
 ("tsuki", "ushiro ate", "", "1st kyu", 6, "Aiki otoshi, ushiro ate"),
 ("tachi-dori", "tachi dori (one, two, then three)", "3rd, 2nd and 1st kyu", "", 4, "Taking a weapon"),
 ("tachi-dori", "bokken dori: sokumen irimi nage, kote gaeshi", "", "1st kyu", 6, "Taking a weapon"),
 ("jo-dori", "jo dori (one, two, then three)", "3rd, 2nd and 1st kyu", "", 4, "Taking a weapon"),
 ("jo-dori", "two responses to a middle thrust", "1st kyu", "", 6, "Staff"),
 ("tanto-dori", "tanken dori (three)", "1st kyu", "", 6, "Taking a weapon"),
 ("tanto-dori", "gokyo (the knife grip)", "1st kyu, ura only", "", 6, "Gokyo"),
]


ATTACK_GROUPS = [
    ("Strikes: uchi and tsuki", ["shomen-uchi", "yokomen-uchi", "tsuki"]),
    ("Wrist grabs: katate dori", ["gyaku-hanmi-katate-dori", "kosa-dori", "ryote-dori", "morote-dori"]),
    ("Shoulder grabs: kata dori", ["kata-dori", "ryokata-dori"]),
    ("From behind: ushiro", ["ushiro-ryote-dori"]),
    ("Weapon attacks: buki dori", ["tachi-dori", "jo-dori", "tanto-dori"]),
]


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
    byk = {k: (k, ja, en, rx) for k, ja, en, rx in ATTACKS}
    grouped = [k for g, ks in ATTACK_GROUPS for k in ks]
    missing = [k for k in byk if k in groups and k not in grouped]
    if missing:
        raise SystemExit(f"attacks not in ATTACK_GROUPS: {missing}")
    out = ['<section class="tab" id="attacks"><header class="tabhead"><p class="kicker">Index</p><h1>By attack</h1></header>',
           '<p>Every named technique on the two syllabuses, grouped by the attack it answers. The technique jumps to its row in the grade tables. From 3rd kyu, Iwama also asks for the main throws from attacks you choose. '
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
            _, ja, en, rx = byk[key]
            items = groups[key]
            did = GLOSS.get(ja.split(" / ")[0].lower(), (None,))[0]
            deflink = f' \u00b7 <a class="x" href="#{did}">definition</a>' if did else ""
            hc = "".join(f'<p class="hc">Overview from another style: {howto_vid(n)}</p>' for n in ATTACK_HOWCAST.get(key, []))
            out.append(f'<h3 id="attack-{key}"><a class="anchor" href="#attack-{key}">#</a>{aicon(key)}{attack_names(ja)}</h3><p class="sub">{esc(en)}{deflink}</p>{hc}')
            nav.append((3, f"attack-{key}", ("html", attack_names(ja) + f' <span class="ne">{esc(en.split(":")[0])}</span>'), "attacks"))
            out.append('<div class="tw"><table class="t"><thead><tr><th>Technique</th><th class="c-iw">Iwama</th><th class="c-kai">Kai</th><th>Where</th></tr></thead><tbody>')
            for tech, iw, kai, stage, rid in items:
                out.append(f'<tr><td data-label="Technique"><a class="x" href="#{rid}">{esc(tech)}</a></td>'
                           f'<td class="c-iw" data-label="Iwama">{esc(iw) or "\u2013"}</td><td class="c-kai" data-label="Kai">{esc(kai) or "\u2013"}</td>'
                           f'<td data-label="Where"><a class="x" href="#{rid}">Stage {stage}</a></td></tr>')
            out.append("</tbody></table></div>")
    out.append("</section>")
    return "".join(out), nav


# Howcast "How to Do Aikido" (New York Aikikai): playlist number -> (video id, title, length).
HOWTO_LIST = "PL970B7BDB368DB950"
HOWCAST = {
    2: ("OQ7e-8yKfI4", "How to Do Tai Sabaki", "3:28"), 3: ("qa_FqblUxLU", "How to Do Te Sabaki", "2:45"),
    4: ("jWDN6bxlC98", "How to Do Suwari Waza", "2:28"), 5: ("CQRrpGQWtoo", "How to Do Ukemi Nage", "3:11"),
    6: ("7ZhiuhbWD5E", "How to Do Katatetori", "2:15"), 7: ("3I2dGhDeZjU", "How to Do Katatori", "1:43"),
    8: ("NoU2wlNrup0", "How to Do Morotetori & Ushiro", "2:28"), 9: ("TLnIpDVA4P0", "How to Do Shomen, Yokomen & Tsuki", "3:24"),
    10: ("KihiVy0in4E", "How to Do Irimi Nage", "2:11"), 11: ("T9vWR7EdQdM", "How to Do Shihonage", "1:47"),
    12: ("tLsXsaGlMWQ", "How to Do Kokyu Nage", "1:26"), 13: ("gqvZ4KzIESw", "How to Do Kaiten Nage", "1:57"),
    14: ("tpkrD9hxiJE", "How to Do Udekime Nage", "1:37"), 15: ("JT9b4ZnLF6E", "How to Do Juji Nage", "1:46"),
    16: ("i8uu52XeZno", "How to Do Koshi Nage", "2:11"), 17: ("uEEV-ZzoWgo", "How to Do Aiki Otoshi", "2:12"),
    18: ("ZGOtPXAPYx0", "How to Do Sumi Otoshi", "1:32"), 19: ("SVdY3AwlH_w", "How to Do Ikkyo", "1:59"),
    20: ("ummLn3M_Sk8", "How to Do Nikyo", "2:30"), 21: ("u71nroaAXnM", "How to Do Sankyo", "2:33"),
    22: ("ksGerDJYcc8", "How to Do Yonkyo", "2:02"), 23: ("b3MGSYIzUFw", "How to Do Gokyo", "2:34"),
    24: ("ll1GCzl4Bxg", "How to Do Kotegaeshi", "1:40"), 25: ("mjbZDCkIZeU", "How to Do Hiji Waza", "3:01"),
    26: ("05hBVD0tHgg", "How to Do Kubishime", "3:02"), 27: ("iLU5Q5vt2QQ", "How to Do Tanto Tori", "3:32"),
    28: ("oEbok4Ckddc", "How to Do Jo Tori", "3:25"), 29: ("0chEhBFIT1M", "How to Do Tachi Tori", "2:51"),
}
# Howcast's attack videos go on the matching attack in "Index by attack".
ATTACK_HOWCAST = {"gyaku-hanmi-katate-dori": [6], "kosa-dori": [6], "kata-dori": [7], "ryokata-dori": [7],
                  "morote-dori": [8], "ushiro-ryote-dori": [8], "shomen-uchi": [9], "yokomen-uchi": [9], "tsuki": [9]}


def howto_vid(n):
    vid, title, dur = HOWCAST[n]
    u = f"https://www.youtube.com/watch?v={vid}&list={HOWTO_LIST}&index={n}"
    return (f'<span class="vid vid-oth" data-u="{esc(u)}"><a class="yt" href="{esc(u)}" target="_blank" rel="noopener noreferrer">{esc(title)}</a>'
            f' <span class="lbl oth" data-u="{esc(u)}">Aikido</span> <span class="src">(Howcast)</span> <span class="dur">{esc(dur)}</span></span>')


# The Techniques index. Names carry where they come from: "both" (both clubs), "iw", "kai" or "oth" (other styles,
# mostly Howcast's Aikikai names). `rx` finds the technique in a video title, or in the grade-table row a video sits in.
# (key, [(name, origin)], English, rx, [Howcast playlist numbers])
TECHNIQUES = [
    ("Foundations: moving, falling, kneeling", [
        ("tai-sabaki", [("tai sabaki", "both")], "Moving off the line", r"tai sabaki|footwork|body turn|four and eight|enter, turn, pivot", [2]),
        ("tai-no-henko", [("tai no henko", "iw"), ("tai no henka", "kai")], "The blending turn. Not quite the same exercise", r"tai no hen[kc][oa]|irimi tenkan|blending turn|flowing turn", []),
        ("ukemi", [("ukemi", "both"), ("ukemi nage", "oth")], "Falling and rolling", r"ukemi|\broll|breakfall|backward fall|getting ready to fall|falling", [5]),
        ("shikko", [("seiza", "both"), ("shikko", "both")], "Kneeling and knee walking", r"shikko|seiza|knee walking|kneeling and knee|stance and kneeling", [4]),
        ("kokyu-ho", [("kokyu ho", "both")], "Breath exercise", r"kokyu ho|breath exercise", []),
        ("te-sabaki", [("te sabaki", "oth")], "Hand movement. Not on either syllabus", r"te sabaki", [3]),
    ]),
    ("Pins: osae waza", [
        ("ikkyo", [("ikkyo", "both")], "First pin", r"\bikkyo", [19]),
        ("nikkyo", [("nikkyo", "both"), ("nikyo", "oth")], "Second pin", r"\bnikk?yo", [20]),
        ("sankyo", [("sankyo", "both")], "Third pin", r"\bsankyo", [21]),
        ("yonkyo", [("yonkyo", "both")], "Fourth pin", r"\byonkyo", [22]),
        ("gokyo", [("gokyo", "both")], "Fifth pin", r"\bgokyo", [23]),
        ("rokkyo", [("rokkyo", "both"), ("hiji kime osae", "iw"), ("hiji shime", "kai"), ("hiji waza", "oth")], "Elbow lock", r"rokkyo|hiji", [25]),
    ]),
    ("Throws: nage waza", [
        ("shiho-nage", [("shiho nage", "iw"), ("shihonage", "kai")], "Four-direction throw", r"shiho ?nage", [11]),
        ("irimi-nage", [("irimi nage", "both")], "Entering throw", r"(?<!sokumen )irimi nage", [10]),
        ("sokumen-irimi-nage", [("sokumen irimi nage", "kai")], "Side entering throw", r"sokumen", []),
        ("kote-gaeshi", [("kote gaeshi", "both"), ("kotegaeshi", "oth")], "Wrist-turn throw", r"kote ?gaeshi", [24]),
        ("kokyu-nage", [("kokyu nage", "both")], "Breath throw", r"kokyu nage", [12]),
        ("kaiten-nage", [("kaiten nage", "both")], "Rotary throw, inside (uchi) and outside (soto)", r"kaiten nage|rotary throw", [13]),
        ("tenchi-nage", [("tenchi nage", "both")], "Heaven-and-earth throw", r"tenchi nage", []),
        ("sumi-otoshi", [("sumi otoshi", "both")], "Corner drop", r"sumi otoshi", [18]),
        ("koshi-nage", [("koshi nage", "both")], "Hip throw", r"koshi nage", [16]),
        ("juji-nage", [("juji nage", "iw"), ("juji garami", "kai")], "Arm-entangling throw", r"juji", [15]),
        ("aiki-otoshi", [("aiki otoshi", "kai")], "Aiki drop", r"aiki otoshi", [17]),
        ("ushiro-kiri-otoshi", [("ushiro kiri otoshi", "iw"), ("ushiro ate", "kai")], "Rear pull-down", r"ushiro (kiri otoshi|ate)", []),
        ("aiki-nage", [("aiki nage", "kai")], "Aiki throw", r"aiki nage", []),
        ("tenbinage", [("tenbinage", "kai")], "Balance-beam throw", r"tenbi ?nage", []),
        ("ude-kime-nage", [("ude kime nage", "oth")], "Arm-lock throw. Not on either syllabus", r"ude ?kime", [14]),
    ]),
    ("Taking weapons: buki dori", [
        ("tachi-dori", [("tachi dori", "iw"), ("bokken dori", "kai"), ("tachi tori", "oth")], "Taking the sword", r"tachi [dt]ori|bokken dori|sword taking", [29]),
        ("jo-dori", [("jo dori", "iw"), ("jo tori", "oth")], "Taking the staff", r"\bjo [dt]ori", [28]),
        ("tanto-dori", [("tanken dori", "iw"), ("tanto dori", "kai"), ("tanto tori", "oth")], "Taking the knife", r"tanken|tanto [dt]ori", [27]),
    ]),
    ("Also in the Howcast series", [
        ("kubi-shime", [("kubi shime", "oth")], "Defence against a choke. Not on either syllabus", r"kubi ?shime", [26]),
    ]),
]
ORIGIN_CLS = {"both": "niw",  # a name both clubs use shows in the Iwama colour
              "iw": "niw", "kai": "nkai", "oth": "noth"}


def tech_names(names):
    return " / ".join(f'<span class="{ORIGIN_CLS[o]}">{esc(n)}</span>' for n, o in names)


def technique_shell():
    """Section with a placeholder per technique; the videos are filled in by fill_techniques() once the page is final."""
    out = ['<section class="tab" id="techniques"><header class="tabhead"><p class="kicker">Index</p><h1>Techniques</h1></header>',
           '<p>Every technique with all the videos on this site for it, grouped into pins, throws and the rest. '
           'Where a technique has more than one name, the colour shows whose name it is: '
           '<span class="niw">Iwama, or both clubs</span>, <span class="nkai">Kai</span>, or <span class="noth">other styles</span>. The Howcast how-to video sits under Other styles.</p>']
    nav = [(1, "techniques", "Techniques", "techniques")]
    for group, items in TECHNIQUES:
        gid = "tech-" + slug(group.split(":")[0])
        out.append(f'<h2 id="{gid}"><a class="anchor" href="#{gid}">#</a>{esc(group)}</h2>')
        out.append('<div class="chips">' + "".join(f'<a href="#tech-{k}">{tech_names(nm)}</a>' for k, nm, en, rx, hc in items) + '</div>')
        nav.append((2, gid, group.split(":")[0], "techniques"))
        for key, names, en, rx, hc in items:
            hid = f"tech-{key}"
            did = next((GLOSS[n.lower()][0] for n, o in names if n.lower() in GLOSS), None)
            deflink = f' · <a class="x" href="#{did}">definition</a>' if did else ""
            out.append(f'<h3 id="{hid}"><a class="anchor" href="#{hid}">#</a>{tech_names(names)}</h3><p class="sub">{esc(en)}{deflink}</p>\x05{key}\x05')
            nav.append((3, hid, ("html", tech_names(names)), "techniques"))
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
        if "seminar" in row:
            continue
        hits = [k for k, r in techs if r.search(title)]
        if not hits:
            rows = [k for k, r in techs if r.search(row)]
            hits = rows if len(rows) == 1 else []
        for k in hits:
            if vid.group(1) not in seen[k]:
                seen[k].add(vid.group(1))
                found[k][c].append(m.group(0))
    for g, items in TECHNIQUES:
        for k, nm, en, rx, hc in items:
            for n in hc:
                if HOWCAST[n][0] not in seen[k]:
                    seen[k].add(HOWCAST[n][0])
                    found[k]["oth"].append(howto_vid(n))
            f = found[k]
            cell = lambda vs, s: "".join(f"<div>{v}</div>" for v in vs) or f'<span class="none">No {s} video</span>'
            tbl = ('<div class="tw"><table class="t tech"><thead><tr><th class="c-iw">Iwama</th><th class="c-kai">Kai</th><th>Other styles</th></tr></thead><tbody><tr>'
                   f'<td class="c-iw" data-label="Iwama">{cell(f["iw"], "Iwama")}</td><td class="c-kai" data-label="Kai">{cell(f["kai"], "Kai")}</td>'
                   f'<td data-label="Other styles">{cell(f["oth"], "other-style")}</td></tr></tbody></table></div>')
            page = page.replace(f"\x05{k}\x05", tbl, 1)
    return page


# Search helpers. Who appears on each video source, so a search for a person finds their videos.
# Public teachers only: never name the two club teachers (see CLAUDE.md).
LAB_PEOPLE = {
    "TAOD": "Lewis Bernaldo de Quiros, Takemusu Aikido Online Dojo",
    "TAE": "Lewis Bernaldo de Quiros, Traditional Aikido Europe",
    "TAKN": "TakemusuAikidoNL, Netherlands",  # who performs is named in the title; see TITLE_PEOPLE
    "AVD": "Miles Kessler, Aikido Virtual Dojo",
    "MK": "Miles Kessler, Integral Dojo",
    "HK": "Marco Rubatto, Hara Kai",
    "PV": "Philippe Voarino",
    "NR": "Nick Regnier",
    "TS": "Tony Sargeant",
    "TIA": "Takemusu Iwama Aikido Europe",
    "CV": "Lewis Bernaldo de Quiros, Chet Valley Aikido",
    "WCA": "Lewis Bernaldo de Quiros, West Cumbria Aikido",
    "AW": "aikiweesp, Weesp, Netherlands",
    "WMAA": "Morihiro Saito, West Midlands Aikido Association",
    "TAN": "Takemusu Aikido Norwich, Norwich",
    "TAK": "Takemusu Aikido Kai, Japan, Australia",
    "UK": "UK Takemusu Aikido Kai",
    "BR": "Bristol",
    "AR": "Aikido Ryu, Talant, France",
    "Howcast": "Howcast, New York Aikikai",
}

# A first name or surname in a video title credits that person too.
TITLE_PEOPLE = {"lewis": "Lewis Bernaldo de Quiros", "arjan": "Arjan de Haan", "saito": "Morihiro Saito", "nemoto": "Hiroki Nemoto"}

# English ideas -> words used on the page. A search for the idea also finds these.
CONCEPTS = {
    "footwork": ["tai sabaki", "tai no henko", "tenkan", "shikko", "pivot", "feet", "ashi", "step"],
    "movement": ["tai sabaki", "tai no henko", "tenkan", "irimi", "shikko"],
    "falling": ["ukemi", "roll", "breakfall"],
    "rolling": ["ukemi", "roll", "breakfall"],
    "breathing": ["kokyu", "breath"],
    "breath": ["kokyu"],
    "distance": ["maai", "ma ai"],
    "timing": ["awase", "blend"],
    "blending": ["awase", "blend", "musubi"],
    "balance": ["kuzushi", "off balance"],
    "posture": ["kamae", "hanmi", "stance", "seiza"],
    "stance": ["kamae", "hanmi", "posture"],
    "kneeling": ["suwari waza", "seiza", "shikko", "hanmi handachi"],
    "pins": ["ikkyo", "nikyo", "sankyo", "yonkyo", "gokyo", "osae", "pin"],
    "locks": ["nikyo", "sankyo", "yonkyo", "kotegaeshi", "kote gaeshi"],
    "throws": ["nage", "throw", "kotegaeshi", "kote gaeshi"],
    "strikes": ["atemi", "uchi", "tsuki", "strike"],
    "centre": ["hara", "hips", "center"],
    "center": ["hara", "hips", "centre"],
    "awareness": ["zanshin"],
    "weapons": ["bokken", "jo", "tanto", "ken", "suburi", "kumitachi", "kumijo", "buki waza"],
    "sword": ["bokken", "ken", "kumitachi", "tachi", "suburi"],
    "staff": ["jo", "kumijo"],
    "stick": ["jo", "kumijo"],
    "knife": ["tanto", "tanken"],
    "warm up": ["aiki taiso", "taiso", "warm", "stretch"],
    "warmup": ["aiki taiso", "taiso", "warm", "stretch"],
    "etiquette": ["rei", "bow", "onegaishimasu", "dojo"],
    "relaxation": ["relax", "soft"],
    "connection": ["connect", "musubi", "contact"],
    "extension": ["extend", "unbendable"],
    "solo": ["suburi", "solo", "home"],
    "basics": ["kihon", "basic"],
    "flowing": ["ki no nagare", "flow"],
    "freestyle": ["jiyu waza", "randori"],
    "behind": ["ushiro"],
    "grab": ["dori", "grip"],
    "grading": ["kyu", "exam", "syllabus"],
    "exam": ["kyu", "grading", "syllabus"],
}


def name_index(nav):
    idx, seen = [], set()
    def add(n, e, h, k):
        key = (n.lower(), h)
        if n and key not in seen:
            seen.add(key)
            idx.append({"n": n, "e": e, "h": h, "k": k})
    for t, (did, short) in GLOSS.items():
        add(t, short, "#" + did, "Definition")
    for en, did, ja in EN_NAMES:
        add(en, ja, "#" + did, "Definition")
    for r in ROWS:
        st = r["section"][1].split(":")[0]
        add(r["name"], r["first"][len(r["name"]):].lstrip(": ").split("Howcast")[0].strip(" ."), "#" + r["id"], st)
    for key, ja, en, rx in ATTACKS:
        for part in ja.split(" / "):
            add(part, en, "#attack-" + key, "By attack")
        add(en.split(":")[0], ja, "#attack-" + key, "By attack")
    for alias, key in [("Overhead strike", "shomen-uchi"), ("Front hand overhead blow", "shomen-uchi"), ("Strike to the head", "shomen-uchi"),
                       ("Diagonal strike", "yokomen-uchi"), ("Punch", "tsuki"), ("Thrust", "tsuki"), ("Wrist grab, same side", "kosa-dori"),
                       ("Wrist grab, opposite hand", "gyaku-hanmi-katate-dori"), ("Shoulder grab", "kata-dori"), ("Grab from behind", "ushiro-ryote-dori"),
                       ("Sword attack", "tachi-dori"), ("Staff attack", "jo-dori"), ("Knife attack", "tanto-dori")]:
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
    body = [tech_html, att_html, grades_html, ref_html, path_html]
    tabnav = lambda t: [n for n in b.nav if n[3] == t]
    allnav = tech_nav + att_nav + tabnav("grades") + tabnav("ref") + tabnav("path")
    import json as _json
    names = _json.dumps(name_index(allnav), ensure_ascii=False).replace("</", "<\\/")
    people = _json.dumps(LAB_PEOPLE, ensure_ascii=False)
    concepts = _json.dumps(CONCEPTS, ensure_ascii=False)
    tpeople = _json.dumps(TITLE_PEOPLE, ensure_ascii=False)
    navh = []
    for lvl, hid, title, tab in allnav:
        if lvl > 3:
            continue
        label = title[1] if isinstance(title, tuple) else esc(title)
        navh.append(f'<a class="l{lvl}" href="#{hid}">{label}</a>')
    route = ('<div class="route">'
             '<a class="x" href="#path">My path</a><span class="sep">\u2192</span>'
             + "".join(f'<a href="#path-step-{i}">Step {i}</a>' for i in range(1, 6))
             + '<span class="sep">\u2192</span>'
             + "".join(f'<a href="#grades-stage-{i}">Stage {i}</a>' for i in range(1, 7))
             + '<span class="sep">\u2192</span><a href="#grades-grade-checklists">Checklists</a><a href="#attacks">By attack</a><a href="#ref">Reference</a></div>')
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
<style>{CSS}</style>
</head>
<body>
<div class="top">
 <button id="menu" aria-label="Menu">\u2630</button>
 <a class="brand" href="#techniques">Aikido<small>Iwama \u00b7 Kai</small></a>
 <div class="qw"><input id="q" type="search" autocomplete="off" spellcheck="false" placeholder="Search: ikkyo, footwork, Lewis, 5th kyu\u2026  ( / )" aria-label="Search the site" role="combobox" aria-expanded="false" aria-controls="dd"><ul id="dd" role="listbox" hidden></ul></div>
 <div class="seg" role="group" aria-label="Show columns"><button data-v="both">Both</button><button data-v="iw">Iwama</button><button data-v="kai">Kai</button></div>
</div>
<div class="wrap">
<nav class="side">{''.join(navh)}</nav>
<main>
{route}
{''.join(body)}
<footer>Built {today} from the Claude Doc \u201cMy aikido path: training at two clubs\u201d. Videos are linked, not copied, and stay with their owners. Every video is tagged <span class="lbl iw">Iwama</span>, <span class="lbl kai">Kai</span> or <span class="lbl oth">Aikido</span> (other styles). Private page: not linked from tyger.com and not indexed.</footer>
</main>
</div>
<button id="totop" aria-label="Back to top">\u2191</button>
<script>var NAMES={names};var LAB_PEOPLE={people};var TITLE_PEOPLE={tpeople};var CONCEPTS={concepts};</script>
<script>{JS}</script>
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


if __name__ == "__main__":
    build(*sys.argv[1:5])
