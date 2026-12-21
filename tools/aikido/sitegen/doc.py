"""The three doc tabs -> HTML sections, plus the glossary harvested from the Reference tab."""
import re
import xml.etree.ElementTree as ET

from .config import SKIP_TERMS, EXTRA, TECHNIQUES, tech_for, tk_attr
from .text import CTX, BACKLINKS, slug, esc, inline
from .videos import videos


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
    # a technique name's popup uses the technique's own description (meaning first), from techniques.json
    for _, items in TECHNIQUES:
        for key, names, en, rx, hc in items:
            for n, o in names:
                if n.lower() in g:
                    g[n.lower()] = (g[n.lower()][0], en)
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
                    techs = tech_for("".join(li.itertext()))
                    # an item about techniques is the same tick as 'happy with it' on those techniques
                    attr = f'{tk_attr(techs)} data-old="{prefix}-{key}"' if techs else f' data-key="{prefix}-{key}"'
                    items.append(f'<li class="chk"><label><input type="checkbox"{attr}> <span>{inner}</span></label></li>')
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
                if (i == 1 and heads[:2] == ["Grade", "Items"] and CTX["section"] and CTX["section"][0] == "grades-grade-checklists"
                        and not re.search(r"for reference", first, re.I)):
                    inner = self.grade_checklist(inner, first)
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
                techs = tech_for(name) or tech_for(first.split(".")[0])  # e.g. "Moving off the line: tai sabaki"
                if techs and tds:
                    tds[0] = tds[0].replace('<td class="', f'<td{tk_attr(techs)} class="tk tkrow ', 1)
                    # the tick sits right after the row's name ("Falling:"), not at the end of the cell
                    mark = '<span class="tkm">\u2713</span>'
                    tds[0] = tds[0].replace("</strong>", "</strong>" + mark, 1) if "</strong>" in tds[0] else tds[0].replace('<div class="cp">', '<div class="cp">' + mark, 1)
                ROWS.append(dict(id=rowid, name=name, first=txt[0], section=sec, iw=txt[1] if len(txt) > 1 else "", kai=txt[2] if len(txt) > 2 else ""))
            out.append(f"<tr{rid}>" + "".join(tds) + "</tr>")
        out.append("</tbody></table></div>\n")
        return "".join(out)

    def grade_checklist(self, inner, grade):
        """A grade's items ('a · b · c', or 'a; b') as checkboxes. An item about techniques shares their
        'happy with it' tick (data-techs); any other item has its own key, per syllabus and grade."""
        body = "".join(re.findall(r'<div class="cp">(.*?)</div>', inner, re.S)) or inner
        syllabus = next((hid for lvl, hid, t, tab in reversed(self.nav) if lvl == 3), "grades")
        lis = []
        tags = []
        body = re.sub(r"<[^>]+>", lambda m: tags.append(m.group(0)) or f"\x06{len(tags) - 1}\x06", body)  # don't split inside tags
        for piece in re.split(r"\s*(?:\u00b7|;)\s+", body):
            piece = re.sub(r"\x06(\d+)\x06", lambda m: tags[int(m.group(1))], piece)
            plain = re.sub(r"<[^>]+>", "", piece).strip(" .")
            if not plain:
                continue
            techs = tech_for(plain)
            attr = tk_attr(techs) if techs else f' data-key="{syllabus}-{slug(grade)}-{slug(plain)[:40]}"'
            lis.append(f'<li class="chk"><label><input type="checkbox"{attr}> <span>{piece.strip()}</span></label></li>')
        return '<ul class="checks gchk">' + "".join(lis) + "</ul>"

    def tab(self, xmlpath, prefix, title, lead_skip=False):
        root = ET.fromstring(open(xmlpath).read())
        h = [f'<section class="tab" id="{prefix}"><header class="tabhead"><p class="kicker">{esc(title[0])}</p><h1>{esc(title[1])}</h1></header>\n']
        self.used.add(prefix)
        self.nav.append((1, prefix, title[1], prefix))
        for el in root:
            h.append(self.block(el, prefix, title))
        h.append("</section>\n")
        return "".join(h)
