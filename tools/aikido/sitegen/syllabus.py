"""The Syllabus tab: everything about grades and progress, laid out by grade. The Techniques tab has everything else.

    About the two syllabuses (folded): the two syllabuses with their links, the grade map, where the Kai extra rows come from
    Pills: Getting started (the Steps) · Stage 1 … Stage 6 · Dan
    A stage: Iwama and Kai side by side, each grade's items as cards (no comparison text: Barrie's rule, Dec 2026)

Each card is one syllabus item, from the grade checklists, with the same data-techs / data-key tick as everywhere.
An item about a technique also shows the technique's meaning, and
that style's videos, starting with the ones the stage table picks (page/js/48-syllabus.js fills in the rest from
the Techniques tab). A stage-table note that fits no item goes under "Also at this stage" in its column.

Built from what doc.py collects while building the Grades and Steps tabs (SYL, SYL_REF, STAGES, STAGE_ROWS,
Builder.parts). The Grades tab itself is then left out of the page (page.py)."""
import collections
import re

from .config import TECH, load, tech_for, tk_attr
from .doc import SYL, SYL_REF, STAGES, STAGE_ROWS
from .markup import NEW_TAB, esc, slug, strip_tags

# The two syllabuses, as columns of the Syllabus tab: class, column name, the syllabus heading id in grades.xml,
# what the column header says it is, its name in the picker, and the links.json title of the official document (None: not linked).
Style = collections.namedtuple("Style", "c name hid about pick link")
STYLES = [
    Style("iw", "Iwama", "grades-iwama-tae-grading-syllabus", "Traditional Aikido Europe grading syllabus",
          "Traditional Aikido Europe grading syllabus", "TAE Grading Syllabus, December 2025"),
    Style("kai", "Kai", "grades-kai-norwich-club-syllabus", "Takemusu Aikido Kai, Norwich club syllabus",
          "Takemusu Aikido Kai syllabus", None),  # members-only PDF: not linked (available on request from the club)
]


def picker():
    """The checkboxes at the top of the Syllabus tab: which syllabuses it shows (page/js/10-view.js)."""
    urls = {l["title"]: l["url"] for g in load("links.json")["groups"] for l in g["links"]}
    opts = "".join(f'<span class="syl-opt c-{s.c}"><label><input type="checkbox" value="{s.c}"> {esc(s.pick)}</label>'
                   + (f' <a href="{esc(urls[s.link])}" {NEW_TAB} title="The official syllabus (PDF), in a new tab">syllabus ↗</a>'
                      if s.link else ' <span class="syl-req">syllabus on request from the club</span>') + '</span>'
                   for s in STYLES)
    return f'<div class="syl-pick" role="group" aria-label="Syllabuses shown"><span class="syl-pick-l">Showing</span>{opts}</div>'


def grades_in(cell):
    """'6th kyu' -> ['6th kyu']; '4th and 3rd kyu' -> ['4th kyu', '3rd kyu']; 'Basics before 7th kyu' -> ['Basics']."""
    if cell.lower().startswith("basics"):
        return ["Basics"]
    return [f"{n} kyu" for n in re.findall(r"\d(?:st|nd|rd|th)", cell)]


def tech_name(key, c):
    """The name the column's club uses, else the first."""
    names = TECH[key].names
    return next((n for n, o in names if o in (c, "both")), names[0][0])


def meaning(key):
    en = TECH[key].english
    return re.split(r"(?<=[a-z\)])\. ", en)[0]


def split_cell(cell):
    """A stage-table cell -> (notes html, videos html). Each paragraph is 'notes<span class="watch">videos</span>'."""
    notes, vids = [], []
    for p in re.findall(r'<div class="cp">(.*?)</div>', cell, re.S) or [cell]:
        n, _, v = p.partition('<span class="watch">')
        notes.append(n.strip())
        if v:
            vids.append(v[:-len("</span>")] if v.endswith("</span>") else v)
    return " ".join(x for x in notes if x), "".join(vids)


def has_text(html):
    return bool(re.sub(r"<[^>]+>|[\s–—-]", "", html))


class Card:
    def __init__(self, li, c):
        self.c = c
        self.attr = re.search(r'<input type="checkbox"([^>]*)>', li).group(1)
        self.text = re.search(r"<span>(.*)</span></label></li>$", li, re.S).group(1)
        m = re.search(r'data-techs="([^"]+)"', self.attr)
        self.techs = m.group(1).split() if m else []
        self.notes, self.pref = [], []

    def html(self):
        plain = strip_tags(self.text)
        head = " · ".join(f'<button type="button" class="syl-t" data-tech="{k}">{esc(tech_name(k, self.c))}</button>' for k in self.techs)
        out = [f'<li class="syl-item{"" if self.techs else " plain"}"><label class="syl-tick"><input type="checkbox"{self.attr} aria-label="Happy with it: {esc(plain)}"></label><div class="syl-body">',
               f'<div class="syl-head">{head}{" " if head else ""}<span class="syl-form">{self.text}</span></div>']
        if len(self.techs) == 1:
            out.append(f'<div class="syl-mean">{esc(meaning(self.techs[0]))}</div>')
        if len(self.techs) == 1:
            out.append(f'<div class="syl-vids" data-tech="{self.techs[0]}" data-c="{self.c}"><div class="syl-pref" hidden>{"".join(self.pref)}</div></div>')
        out.append("</div></li>")
        return "".join(out)


def stage_column(n, c, name, hid, about, grades):
    have = dict(SYL.get(hid, []))
    blocks = [(g, [Card(li, c) for li in have[g]]) for g in grades if g in have]
    cards = [x for g, cs in blocks for x in cs]
    grade_of = {id(x): g for g, cs in blocks for x in cs}
    also = []
    for row in STAGE_ROWS.get(n, []):
        cell = row[c]
        if not has_text(cell):
            continue
        notes, vids = split_cell(cell)
        # the row's name ("Sword") often names no technique, but the cell's lead does ("7th kyu: jo suburi 1–3")
        lead = re.search(r"<(?:b|strong)>(.*?)</(?:b|strong)>", notes, re.S)
        techs = row["techs"] or tech_for(strip_tags(lead.group(1))) if lead else row["techs"]
        # a note that names its grade ("1st kyu: …") joins a card of that grade only, never one in the other grade of
        # the stage; one naming a grade outside the stage ("5th kyu (Stage 4)") joins no card
        ng = grades_in(strip_tags(lead.group(1))) if lead else []
        home = next((x for x in cards if set(x.techs) & set(techs) and (not ng or grade_of[id(x)] in ng)), None)
        if home:
            if has_text(notes):
                home.notes.append(notes)
            home.pref.append(vids)
        elif vids or not re.match(r"\s*(<[^>]+>\s*)*(Not |No )", notes):  # skip bare "Not on the kyu syllabus"
            # every item gets a 'happy with it' box: the technique's tick if it is one, else its own
            attr = tk_attr(techs) if techs else f' data-key="syl-{n}-{c}-{slug(row["name"])[:50]}"'
            title = (f'<button type="button" class="syl-t" data-tech="{techs[0]}">{esc(row["name"])}</button>' if len(techs) == 1 else esc(row["name"]))
            also.append(f'<div class="syl-also-i"><label class="syl-tick"><input type="checkbox"{attr} aria-label="Happy with it: {esc(row["name"])}"></label>'
                        f'<div><h4>{title}</h4>{cell}</div></div>')
    out = [f'<div class="syl-col c-{c}" data-c="{c}"><div class="syl-ch"><b>{name}</b> <span>{about}</span></div>']
    for g, cs in blocks:
        out.append(f'<div class="syl-grade"><h3>{esc(g)}<span class="vh"> · {name}</span></h3><span class="syl-n"></span>'
                   f'<ul class="syl-items">{"".join(x.html() for x in cs)}</ul></div>')
    if not blocks:
        out.append('<p class="syl-none">Nothing listed for this stage.</p>')
    if also:
        out.append(f'<div class="syl-also"><h3>Also at this stage<span class="vh"> · {name}</span></h3>{"".join(also)}</div>')
    out.append("</div>")
    return "".join(out)


def fold_sections(blocks):
    """Getting started: a section with nothing to tick (Start here, Sources) is folded shut under its heading,
    to keep reading text out of the way; sections with checkboxes stay open."""
    groups, out = [], []
    for h, t, b in blocks:
        if not groups or (b.startswith("<h2") and groups[-1][1]):
            groups.append([h, []])
        groups[-1][1].append(b)
    for h, bs in groups:
        body = "".join(bs)
        m = re.match(r"(<h2[^>]*>.*?</h2>)\s*", body, re.S)
        if m and 'type="checkbox"' not in body:
            out.append(f'<details class="fold"><summary>{m.group(1)}</summary>{body[m.end():]}</details>')
        else:
            out.append(body)
    return "".join(out)


def syllabus_section(parts):
    """parts: Builder.parts, {'grades': [(h2 id, tag, html)], 'path': [...]}."""
    if not STAGES or not SYL:
        return ""
    g = parts["grades"]
    # the grade checklists' own headings stay in the Grades tab; only their lead paragraph joins the intro
    intro = "".join(b for h, t, b in g if h in (None, "grades-grade-map")
                    or (h == "grades-grade-checklists" and t == "paragraph" and not b.startswith("<h")))
    path = fold_sections(parts["path"])
    pills, panels = [], []
    pills.append('<button type="button" data-stage="0"><b>Getting started</b><span>Steps 1–5, to a first grading</span><span class="syl-ps"><i class="syl-p p1"></i><i class="syl-p p2"></i><i class="syl-p p3"></i><i class="syl-p p4"></i></span></button>')
    panels.append(f'<div class="syl-stage syl-path" id="syllabus-0" data-stage="0" hidden><h2 class="vh">Getting started</h2>{path}</div>')
    for i, st in enumerate(STAGES, 1):
        cols = "".join(stage_column(i, c, name, hid, about, grades_in(st[c])) for c, name, hid, about, *_ in STYLES)
        iw, kai = st["iw"].replace(" kyu", ""), re.sub(r"(?i)^basics.*", "basics", st["kai"]).replace(" kyu", "")
        pills.append(f'<button type="button" data-stage="{i}"><b>Stage {i}</b><span><i class="c-iw">Iwama {esc(iw)}</i><i class="syl-sep"> · </i><i class="c-kai">Kai {esc(kai)}</i></span><span class="syl-ps"><i class="syl-p p1"></i><i class="syl-p p2"></i><i class="syl-p p3"></i><i class="syl-p p4"></i></span></button>')
        panels.append(f'<div class="syl-stage" id="syllabus-{i}" data-stage="{i}" hidden><h2 class="vh">Stage {i} · Iwama {esc(st["iw"])} · Kai {esc(st["kai"])}</h2>'
                      f'<div class="syl-cols">{cols}</div></div>')
    # the Dan grades, for reference only (no checkboxes)
    n = len(STAGES) + 1
    cols = "".join(f'<div class="syl-col c-{c}" data-c="{c}"><div class="syl-ch"><b>{name}</b> <span>{about}</span></div>'
                   + "".join(f'<div class="syl-grade"><h3>{esc(gr)}<span class="vh"> · {name}</span></h3><div class="syl-ref">{h}</div></div>' for gr, h in SYL_REF.get(hid, []))
                   + "</div>" for c, name, hid, about, *_ in STYLES)
    pills.append(f'<button type="button" data-stage="{n}"><b>Dan</b><span>for reference</span></button>')
    panels.append(f'<div class="syl-stage" id="syllabus-{n}" data-stage="{n}" hidden><h2 class="vh">Dan grades, for reference</h2>'
                  f'<p class="syl-new">What each syllabus asks for at the first Dan grade. There is nothing to tick here.</p><div class="syl-cols">{cols}</div></div>')
    # shown until a syllabus is chosen (body.syl-unset, page/js/10-view.js)
    empty = ('<div class="syl-empty"><h2>Which syllabus do you follow?</h2>'
             '<p>Choose one to see what each grade asks for, stage by stage, with videos for every item.</p>'
             '<p class="syl-eb"><button type="button" data-v="iw" class="c-iw">Traditional Aikido Europe (Iwama)</button>'
             '<button type="button" data-v="kai" class="c-kai">Takemusu Aikido Kai</button>'
             '</p>'
             '<p class="syl-en">You can change it at any time with the boxes above.</p></div>')
    return (f'<section id="syllabus" class="syl" hidden>{picker()}{empty}'
            f'<details class="syl-about" id="syllabus-intro"><summary>About the two syllabuses</summary>{intro}</details>'
            f'<div class="syl-pills" role="tablist" aria-label="Stage">{"".join(pills)}</div>{"".join(panels)}</section>')
