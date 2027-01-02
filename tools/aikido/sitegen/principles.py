"""The Principles section, first on the Techniques tab (data/principles.json): one small card per principle,
grouped by theme. A card opens a reading panel (page/js/44-principles.js) filled from the principle's hidden
detail (.prx): its statement with footnote numbers, the techniques that exemplify it, its videos (Watch) and its sources (Further reading).
The statements are the site's own words; each source is tagged with the style it speaks for."""
from .config import CATS, TECHNIQUES, handle, lab_cat, load
from .markup import esc, ext_link, heading, slug, src_span, tab_open, video_span
from .techniques import fn_group, source_list, tech_names

PRINCIPLES = load("principles.json")
PR = PRINCIPLES["principles"]
TECH_BY_KEY = {t.key: t for _, items in TECHNIQUES for t in items}


def video_of(vid, lab, title, t=0):
    """A Watch video; t: start at that second (the part of a long interview about this principle)."""
    u = f"https://www.youtube.com/watch?v={vid}" + (f"&t={t}s" if t else "")
    cat = lab_cat(lab)
    # data-sem keeps fill_techniques() from filing a principle's video under a technique by its title
    return video_span(cat, u, ext_link(u, esc(title), "yt"), CATS[cat], after=src_span(lab, handle(lab)), attrs=' data-sem="principle"')


def style_lbl(p):
    """A principle stated in one style's sources only (style: kai) says so on its card and in its panel."""
    st = p.get("style")
    return f' <span class="lbl {st} pr-only" title="Stated in {CATS[st]} sources">{CATS[st]}</span>' if st else ""


def detail(key, p):
    """The principle's full entry, hidden on the page; the reading panel shows a copy."""
    srcs = p["sources"]
    out = [f'<div class="prx" data-pr="{key}" hidden>',
           (f'<p class="pr-only-l">{style_lbl(p).strip()} This principle comes from {CATS[p["style"]]} sources.</p>' if p.get("style") else "") + f'<p class="pr-st">{esc(p["statement"])}{fn_group(range(1, len(srcs) + 1), srcs) if srcs else ""}</p>']
    techs = [TECH_BY_KEY[k] for k in p.get("techniques", []) if k in TECH_BY_KEY]
    if techs:
        out.append('<p class="pr-h">Techniques that exemplify it</p><div class="chips">' + "".join(
            f'<a class="tk" data-techs="{t.key}" data-tech="{t.key}" href="#tech-{t.key}">{tech_names(t.names, short=True)}</a>' for t in techs) + "</div>")
    if p.get("videos"):
        out.append('<p class="pr-h">Watch</p><div class="pr-vids">' + "".join(video_of(*t) for t in p["videos"]) + "</div>")
    if srcs:
        out.append('<p class="pr-h">Further reading</p>' + source_list(srcs))
    return "".join(out) + "</div>"


def principles_section():
    """Returns (html, nav entries)."""
    out = [tab_open("principles", "Ideas", "Principles"),
           '<p class="pr-lead">The ideas behind every technique.</p>']
    nav = [(1, "principles", "Principles", "techniques")]
    for th in PRINCIPLES["themes"]:
        tid = "pr-" + slug(th["name"])
        out.append(heading(2, tid, esc(th["name"])) + '<div class="pcards">')
        nav.append((2, tid, th["name"], "techniques"))
        for key in th["keys"]:
            p = PR[key]
            out.append(f'<div class="pcard" id="pr-{key}"><button type="button" class="pc-b" data-pr="{key}" aria-haspopup="dialog">'
                       f'<b class="pc-n">{esc(p["name"])}</b><span class="pc-m">{esc(p["sub"])}</span>'
                       + "</button>" + detail(key, p) + "</div>")
        out.append("</div>")
    out.append("</section>")
    return "".join(out), nav


def principle_name(key):
    return PR[key]["name"] if key in PR else key
