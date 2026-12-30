"""The three doc tabs (data/*.xml) -> HTML sections, plus the glossary harvested from the Reference tab.

While it builds, Builder collects what other modules use (module globals, so one build per process):
ROWDEF/EN_NAMES (glossary), ROWS (stage rows, for search and the attack index), and for the Syllabus tab
SYL, SYL_REF, STAGES, STAGE_ROWS and Builder.parts.
"""
import copy
import re
import xml.etree.ElementTree as ET

from .config import SKIP_TERMS, EXTRA, TECH, tech_for, tk_attr
from .markers import TAG
from .markup import esc, heading, plain_text, slug, strip_tags, tab_open
from .text import CTX, inline, xlink
from .videos import videos


def para_html(p, in_cell=False):
    body = videos(inline(p))
    if in_cell:
        # split "notes ▸ videos" into two lines
        body = body.replace(" ▸ ", '<span class="watch">', 1)
        if '<span class="watch">' in body:
            body += "</span>"
    return body


def unwrap_td(td):
    """A cell's inner HTML."""
    return re.sub(r"^<td[^>]*>|</td>$", "", td)


ROWDEF = {}     # (tab prefix, table index, row index) -> glossary anchor id
EN_NAMES = []   # (english, def id, japanese)
ROWS = []       # stage-table rows: dict(id, name, first, section, iw, kai)
# for the Syllabus tab (sitegen/syllabus.py), collected while the Grades tab is built:
SYL = {}        # syllabus heading id -> [(grade, [checklist <li> html])], from the grade checklists
SYL_REF = {}    # syllabus heading id -> [(grade, html)], the "for reference" rows (Dan grades)
STAGES = []     # grade map rows: dict(n, iw, kai)
STAGE_ROWS = {} # stage number -> [dict(id, name, techs, iw, kai)], each style's cell html (notes, then videos)
GLOSS_TABLE_HEADS = {"Japanese", "Technique", "Term", "Form", "Principle", "Level", "Iwama"}
DEF_HEADS = ("In English", "What it does", "What it means", "Meaning", "What it is", "English")
TWO_NAME_HEADS = (["Iwama", "Kai"], ["Iwama", "Takemusu"])  # a table naming each term in both styles


def harvest(ref_xml, path_xml=None):
    """Collect term -> definition anchors from the Reference tab's tables, and from the Steps (the words you'll
    hear in class sit in Getting started)."""
    g, used = {}, set()
    for prefix, f in (("ref", ref_xml), ("path", path_xml)):
        if f:
            harvest_tab(prefix, ET.fromstring(open(f).read()), g, used)
    for t, v in EXTRA.items():
        g.setdefault(t, v)
    return add_technique_terms(g)


def def_text(cell):
    """A cell's plain text for a definition: without video links and the "(LABEL)" credit after them (the
    onegaishimasu row links a pronunciation video)."""
    c = copy.deepcopy(cell)
    for p in c.iter("paragraph"):
        drop = False
        for t in list(p):
            vid = any("youtube.com" in (l.get("href") or "") or "youtu.be" in (l.get("href") or "") for l in t.iter("link"))
            if vid or (drop and re.fullmatch(r"\s*\([A-Za-z]+\)\s*", "".join(t.itertext()))):
                p.remove(t)
                drop = vid
            else:
                drop = False
    return plain_text(c).strip()


def harvest_tab(prefix, root, g, used):
    for ti, tb in enumerate(root.iter("table")):
        rows = [r for r in tb if r.tag == "row"]
        if len(rows) < 2:
            continue
        heads = [plain_text(c) for c in rows[0] if c.tag == "cell"]
        if not heads or heads[0] not in GLOSS_TABLE_HEADS or (prefix == "path" and heads[0] != "Japanese"):
            continue
        two = heads[:2] in TWO_NAME_HEADS
        termcols = [0] + ([1] if two else [])
        defcol = next((i for i, h in enumerate(heads) if h in DEF_HEADS), None)
        for ri, r in enumerate(rows[1:]):
            cells = [def_text(c) for c in r if c.tag == "cell"]
            if not cells or not cells[0]:
                continue
            base = "def-" + slug(cells[0])
            did, i = base, 2
            while did in used:
                did, i = f"{base}-{i}", i + 1
            used.add(did)
            ROWDEF[(prefix, ti, ri)] = did
            short = cells[defcol] if defcol is not None and defcol < len(cells) else (cells[2] if len(cells) > 2 else "")
            if two and len(cells) > 2:
                short = cells[2]
            if defcol is not None and defcol < len(cells) and heads[defcol] in ("In English", "English") and cells[defcol]:
                EN_NAMES.append((cells[defcol], did, cells[0]))
            if two and len(cells) > 2:
                EN_NAMES.append((cells[2], did, cells[0]))
            for ci in termcols:
                if ci >= len(cells):
                    continue
                for t in re.split(r" / |, | \(|\)|…", cells[ci]):
                    t = t.strip().strip(".").lower()
                    t = re.sub(r"\s+\d.*$", "", t) if re.search(r"suburi|kumitachi", t) and re.search(r"\d", t) else t
                    if len(t) < 4 or t in SKIP_TERMS or not re.search(r"[a-z]", t) or t.startswith("open") or t.startswith("close"):
                        continue
                    g.setdefault(t, (did, short[:140]))


def add_technique_terms(g):
    # a technique name's popup uses the technique's own description (meaning first), from techniques.json
    for t in TECH.values():
        for n, o in t.names:
            if n.lower() in g:
                g[n.lower()] = (g[n.lower()][0], t.english)
    return g


class Builder:
    def __init__(self):
        self.nav = []  # (level, id, title, tab)
        self.used = set()
        self.tcount = {}
        self.parts = {}

    def uid(self, base):
        u, i = base, 2
        while u in self.used:
            u, i = f"{base}-{i}", i + 1
        self.used.add(u)
        return u

    def block(self, el, prefix):
        tag = el.tag
        if tag == "gone":
            return ""
        if tag == "paragraph":
            lvl = el.get("heading")
            text_only = plain_text(el)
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
                return heading(lvl, hid, esc(text_only)) + "\n"
            if not text_only and not list(el):
                return ""
            CTX["seen"] = set()
            out = f"<p>{videos(inline(el))}</p>\n"
            CTX["seen"] = None
            return out
        if tag == "table":
            return self.table(el, prefix)
        if tag == "list":
            return self.list(el, prefix)
        return ""

    def list(self, el, prefix):
        kind = el.get("kind", "bullet")
        items = []
        for li in el:
            inner = "".join(self.block(c, prefix) if c.tag != "paragraph" else f"{videos(inline(c))}" for c in li)
            if kind == "check":
                key = slug("".join(li.itertext()))[:50]
                techs = tech_for("".join(li.itertext()))
                # an item about techniques is the same tick as 'happy with it' on those techniques
                items.append(f'<li class="chk"><label><input type="checkbox"{self.tick_attr(techs, f"{prefix}-{key}")}> <span>{inner}</span></label></li>')
            else:
                items.append(f"<li>{inner}</li>")
        tagname = "ol" if kind == "ordered" else "ul"
        cls = ' class="checks"' if kind == "check" else ""
        return f"<{tagname}{cls}>" + "".join(items) + f"</{tagname}>\n"

    @staticmethod
    def tick_attr(techs, key):
        """A checkbox's identity: the techniques it stands for (data-old carries over a tick saved under its own key
        before it was linked to them), or its own key."""
        return f'{tk_attr(techs)} data-old="{key}"' if techs else f' data-key="{key}"'

    def table(self, el, prefix):
        rows = [r for r in el if r.tag == "row"]
        if not rows:
            return ""
        header = rows[0]
        hcells = [c for c in header if c.tag == "cell"]
        is_header = hcells and hcells[0].get("header") == "true"
        heads = [plain_text(c) for c in hcells] if is_header else []
        colcls = []
        for h in heads:
            colcls.append("c-iw" if re.match(r"(For )?Iwama", h) else "c-kai" if re.match(r"(For )?(Kai|Takemusu)", h) else "")
        # the class etiquette table (When | …) becomes cards on phones even though it's short
        compact = len(hcells) <= 3 or (len(hcells) <= 5 and heads[:1] != ["When"] and all(len("".join(c.itertext())) < 110 for r in rows for c in r if c.tag == "cell"))
        out = [f'<div class="tw"><table class="t{" compact" if compact else ""}{" wide" if compact and len(hcells) >= 4 else ""}">']
        if is_header:
            out.append("<thead><tr>" + "".join(
                f'<th class="{colcls[i]}">{inline(c[0]) if len(c) else ""}</th>' for i, c in enumerate(hcells)) + "</tr></thead>")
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
            first = plain_text(cells[0]) if cells else ""
            did = ROWDEF.get((prefix, ti, ri)) if is_header else None
            CTX["row_def"] = did
            for i, c in enumerate(cells):
                cls = colcls[i] if i < len(colcls) else ""
                CTX["seen"] = set()
                inner = "".join(f'<div class="cp">{para_html(p, True)}</div>' for p in c if p.tag == "paragraph")
                CTX["seen"] = None
                if i == 1 and heads[:2] == ["Grade", "Items"] and CTX["section"] and CTX["section"][0] == "grades-grade-checklists":
                    if re.search(r"for reference", first, re.I):
                        SYL_REF.setdefault(self.syllabus(), []).append((first, inner))
                    else:
                        inner = self.grade_checklist(inner, first)
                if i == stagecol:
                    inner = re.sub(r"\d", lambda m: xlink(f"grades-stage-{m.group(0)}", m.group(0)), esc(plain_text(c)))
                lab = f' data-label="{esc(heads[i])}"' if i < len(heads) and heads[i] else ""
                tds.append(f'<td class="{cls}"{lab}>{inner}</td>')
            CTX["row_def"] = None
            if prefix != "grades" and heads[:1] == ["Technique"] and tds and "<a " not in tds[0]:
                tds[0] = self.link_technique_names(tds[0])
            rid = f' id="{did}" class="def"' if did else ""
            sec = CTX["section"]
            if prefix == "grades" and heads and heads[0] == "Technique" and sec and sec[0].startswith("grades-stage"):
                rid = self.stage_row(cells, tds, first, sec)
            if sec and sec[0] == "grades-grade-map" and heads[:3] == ["Stage", "Iwama", "Kai"] and len(tds) >= 3:
                plain = [plain_text(c) for c in cells]
                STAGES.append(dict(n=plain[0], iw=plain[1], kai=plain[2]))
            if prefix == "path" and heads and heads[0] in ("When", "Japanese") and tds:
                # etiquette and class words: their own tick, never a technique's (seiza here is not shikko)
                tds[0] = self.row_check(tds[0], " ".join([plain_text(c) for c in cells[:2]]), plain=True)
            if prefix == "path" and heads and heads[0] in ("Practise", "Order") and tds:
                tds[0] = self.row_check(tds[0], "".join(cells[1].itertext()) if heads[0] == "Order" and len(cells) > 1 else first)
            out.append(f"<tr{rid}>" + "".join(tds) + "</tr>")
        out.append("</tbody></table></div>\n")
        return "".join(out)

    @staticmethod
    def link_technique_names(td):
        """A Reference row naming a technique: its name opens that technique's video window (48-syllabus.js);
        "aiki nage, aiki otoshi" links each name."""
        def link(m):
            whole = tech_for(m.group(2))
            parts = [m.group(2)] if len(whole) == 1 else m.group(2).split(", ")
            ks = [tech_for(p) for p in parts]
            if not all(len(k) == 1 and k[0] in TECH for k in ks):
                return m.group(0)
            return m.group(1) + ", ".join(f'<a class="x" data-tech="{k[0]}" href="#tech-{k[0]}">{p}</a>' for p, k in zip(parts, ks)) + m.group(3)
        return re.sub(r'(<div class="cp">)([^<]*)(</div>)', link, td, count=1)

    def stage_row(self, cells, tds, first, sec):
        """A stage table row (Technique | Iwama | Kai): its own id, its techniques' tick on the name, and recorded in
        ROWS and STAGE_ROWS. Returns the row's id attribute."""
        name = first.split(":")[0].strip()
        rowid = self.uid(f"{sec[0]}-{slug(name)}")
        txt = [plain_text(c) for c in cells]
        techs = tech_for(name) or tech_for(first.split(".")[0])  # e.g. "Moving off the line: tai sabaki"
        if techs and tds:
            tds[0] = tds[0].replace('<td class="', f'<td{tk_attr(techs)} class="tk tkrow ', 1)
            # the tick sits right after the row's name ("Falling:"), not at the end of the cell
            mark = '<span class="tkm">✓</span>'
            tds[0] = tds[0].replace("</strong>", "</strong>" + mark, 1) if "</strong>" in tds[0] else tds[0].replace('<div class="cp">', '<div class="cp">' + mark, 1)
        ROWS.append(dict(id=rowid, name=name, first=txt[0], section=sec, iw=txt[1] if len(txt) > 1 else "", kai=txt[2] if len(txt) > 2 else ""))
        cell = lambda i: unwrap_td(tds[i]) if i < len(tds) else ""
        STAGE_ROWS.setdefault(int(sec[0].split("-")[2]), []).append(dict(id=rowid, name=name, techs=techs, iw=cell(1), kai=cell(2)))
        return f' id="{rowid}" class="def"'

    def row_check(self, td, name, plain=False):
        """A 'happy with it' checkbox at the start of a Steps practice row. A row about techniques shares their
        tick (data-techs); any other row (warm-up, sword, staff) has its own key."""
        techs = [] if plain else tech_for(name)
        box = f'<label class="rowchk"><input type="checkbox"{self.tick_attr(techs, f"path-row-{slug(name)[:50]}")} aria-label="Happy with it"></label>'
        if '<div class="cp">' in td:
            return td.replace('<div class="cp">', '<div class="cp">' + box, 1)
        i = td.index(">") + 1
        return td[:i] + box + td[i:]

    def grade_checklist(self, inner, grade):
        """A grade's items ('a · b · c', or 'a; b') as checkboxes. An item about techniques shares their
        'happy with it' tick (data-techs); any other item has its own key, per syllabus and grade."""
        body = "".join(re.findall(r'<div class="cp">(.*?)</div>', inner, re.S)) or inner
        syllabus = self.syllabus()
        lis = []
        tags = []
        body = re.sub(r"<[^>]+>", lambda m: tags.append(m.group(0)) or f"{TAG}{len(tags) - 1}{TAG}", body)  # don't split inside tags
        for piece in re.split(r"\s*(?:·|;)\s+", body):
            piece = re.sub(TAG + r"(\d+)" + TAG, lambda m: tags[int(m.group(1))], piece)
            plain = strip_tags(piece).strip(" .")
            if not plain:
                continue
            techs = tech_for(plain)
            key = f"{syllabus}-{slug(grade)}-{slug(plain)[:40]}"
            lis.append(f'<li class="chk"><label><input type="checkbox"{self.tick_attr(techs, key)}> <span>{piece.strip()}</span></label></li>')
        SYL.setdefault(syllabus, []).append((grade, lis))
        return '<ul class="checks gchk">' + "".join(lis) + "</ul>"

    def syllabus(self):
        """The syllabus (h3) the current checklist table sits under."""
        return next((hid for lvl, hid, t, tab in reversed(self.nav) if lvl == 3), "grades")

    def tab(self, xmlpath, prefix, title):
        root = ET.fromstring(open(xmlpath).read())
        h = [tab_open(prefix, esc(title[0]), esc(title[1])) + "\n"]
        self.used.add(prefix)
        self.nav.append((1, prefix, title[1], prefix))
        # parts: each block with the h2 it sits under (None before the first), for moving content between tabs
        self.parts[prefix], cur = [], None
        for el in root:
            b = self.block(el, prefix)
            m = re.match(r'<h2 id="([^"]+)"', b)
            cur = m.group(1) if m else cur
            self.parts[prefix].append((cur, el.tag, b))
            h.append(b)
        h.append("</section>\n")
        return "".join(h)
