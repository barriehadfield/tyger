"""Small HTML builders shared by the generator: one place for markup that the page's CSS, JS and checks rely on."""
import html
import re

from .markers import SRC, wrap

NEW_TAB = 'target="_blank" rel="noopener noreferrer"'  # every external link (check.py fails one without it)


def esc(s):
    return html.escape(s, quote=False)


def attr(s):
    return html.escape(s)


def slug(s):
    """Text -> an id fragment: lower case, words joined by '-', at most 60 characters."""
    s = re.sub(r"[^\w\s-]", "", s.lower()).strip()
    return re.sub(r"[\s_]+", "-", s)[:60]


def strip_tags(s):
    return re.sub(r"<[^>]+>", "", s)


def plain_text(el):
    """An XML element's text, stripped."""
    return "".join(el.itertext()).strip()


def ext_link(href, inner, cls=""):
    """An external link opening in a new tab; href is a raw URL, inner is HTML."""
    c = f' class="{cls}"' if cls else ""
    return f'<a{c} href="{attr(href)}" {NEW_TAB}>{inner}</a>'


def heading(level, hid, inner, attrs=""):
    """A heading with its '#' anchor link; inner is HTML."""
    return f'<h{level} id="{hid}"{attrs}><a class="anchor" href="#{hid}">#</a>{inner}</h{level}>'


def tab_open(sid, kicker, title, beside=""):
    """The start of a top-level section of the Techniques tab, with its kicker and h1 (both HTML); `beside` (HTML)
    sits on the heading's line, after it."""
    return f'<section class="tab" id="{sid}"><header class="tabhead"><p class="kicker">{kicker}</p><h1>{title}</h1>{beside}</header>'


def style_tag(c, u, text):
    """The Iwama / Kai / Aikido tag after a video (u: the video's data-u, already escaped)."""
    return f'<span class="lbl {c}" data-u="{u}">{text}</span>'


def video_span(c, u, link, tag_text, after="", attrs=""):
    """One video: <span class="vid vid-C" data-u=…><a class="yt">…</a> <tag>AFTER</span>. u is escaped; link and
    after are HTML (after: the source span, a duration). The page's JS and finish passes read this shape."""
    return f'<span class="vid vid-{c}" data-u="{u}"{attrs}>{link} {style_tag(c, u, tag_text)}{after}</span>'


def src_slot(u):
    """Where a video's source span goes once every label on the page is known (finish.sources)."""
    return wrap(SRC, u)


def src_span(lab, handle):
    """A video's source: shows the channel's YouTube handle (or the label); scripts read the label from data-l."""
    return f' <span class="src" data-l="{lab}">{attr(handle or lab)}</span>'


SRC_RE = r' <span class="src" data-l="(\w+)">[^<]*</span>'  # matches src_span(); group 1 is the label
