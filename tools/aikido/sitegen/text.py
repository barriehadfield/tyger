"""Doc XML text runs -> HTML: bold/italic/links, glossary term links, label markers and cross-links.

Writes the VID, LABEL and GLOSS markers (sitegen/markers.py); videos.py and finish.py resolve them.
"""
import datetime
import html
import re

from .config import TAB_IDS, LABEL_RE
from .markers import GLOSS as GLOSS_MARK, LABEL, VID, wrap
from .markup import attr, esc, ext_link, strip_tags
from .videos import VIDS


def slug(s):
    s = re.sub(r"[^\w\s-]", "", s.lower()).strip()
    return re.sub(r"[\s_]+", "-", s)[:60]


def badge(m):
    return wrap(LABEL, m.group(1)) + m.group(2)


def xlink(target, text):
    """An in-page link."""
    return f'<a class="x" href="#{target}">{text}</a>'


def crosslink(text):
    """Add in-page links for 'Stage N', 'Stages N and M', 'Step N' and 'Footwork in Reference' in plain text."""
    text = re.sub(r"Stage (\d)\b", lambda m: xlink(f"grades-stage-{m.group(1)}", f"Stage {m.group(1)}"), text)
    text = re.sub(r"Stages (\d) (and|to) (\d)",
                  lambda m: f'Stages {xlink("grades-stage-" + m.group(1), m.group(1))} {m.group(2)} {xlink("grades-stage-" + m.group(3), m.group(3))}', text)
    text = re.sub(r"\bFootwork in Reference\b", xlink("ref-footwork-entering-and-turning", "Footwork in Reference"), text)
    text = re.sub(r"\bStep (\d)\b", lambda m: xlink(f"path-step-{m.group(1)}", f"Step {m.group(1)}"), text)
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


def inline(el, in_link=False):
    """A paragraph's (or cell's) children -> HTML."""
    merge_split_links(el)
    out = []
    for ch in el:
        tag = ch.tag
        if tag == "text":
            out.append(runs(ch, in_link))
        elif tag == "mention":
            ref = ch.get("ref", "")
            if ref.startswith("file/"):
                out.append(xlink(TAB_IDS.get(ref[5:], ""), esc(ch.get("label", ""))))
            else:
                out.append(esc(ch.get("name", "")))
        elif tag == "date":
            v = ch.get("value", "")
            try:
                out.append(datetime.date.fromisoformat(v).strftime("%-d %b %Y"))
            except Exception:
                out.append(esc(v))
        else:
            out.append(inline(ch, in_link))
    return "".join(out)


def is_video_link(href, inner):
    """A YouTube link to one video (not a channel, and not a bare chapter time like '12:30')."""
    if "youtube.com" not in href and "youtu.be" not in href:
        return False
    return not ("/@" in href or "/channel/" in href or "/c/" in href or re.fullmatch(r"\d+:\d\d", strip_tags(inner).strip()))


def runs(t, in_link):
    """A <text> run: plain text, or nested bold/italic/link. A video link becomes a VID marker (videos.VIDS)."""
    parts = []
    if t.text:
        parts.append(fmt_text(t.text, in_link))
    for ch in t:
        if ch.tag == "link":
            href = ch.get("href", "")
            inner = runs(ch, True)
            if href.startswith("#"):
                parts.append(f'<a class="x" href="{esc(href)}">{inner}</a>')
            else:
                yt = "youtube.com" in href or "youtu.be" in href
                a = ext_link(href, inner, "yt" if yt else "")
                if is_video_link(href, inner):
                    VIDS.append((href, a))
                    parts.append(wrap(VID, len(VIDS) - 1))
                else:
                    parts.append(a)
        elif ch.tag == "bold":
            parts.append(f"<strong>{runs(ch, in_link)}</strong>")
        elif ch.tag == "italic":
            parts.append(f"<em>{runs(ch, in_link)}</em>")
        else:
            parts.append(runs(ch, in_link))
        if ch.tail:
            parts.append(fmt_text(ch.tail, in_link))
    return "".join(parts)


# --- the glossary ---
GLOSS = {}      # term -> (def id, short definition)
TERM_RE = None
CTX = {"section": None, "row_def": None, "seen": None}  # set by doc.Builder while it builds a block
BACKLINKS = {}  # def id -> ordered {section id: title}


def terms_re(terms):
    terms = sorted(terms, key=len, reverse=True)
    return re.compile(r"(?<![\w-])(" + "|".join(re.escape(t) for t in terms) + r")(?![\w-])", re.I)


def set_glossary(g):
    global TERM_RE
    GLOSS.update(g)
    TERM_RE = terms_re(GLOSS) if GLOSS else None


def target_label(did):
    """Name a glossary link after where it goes, e.g. 'in Reference' or 'Stage 1'."""
    if did == "ref-footwork-entering-and-turning":
        return "Footwork in Reference"
    from .doc import DEF_WHERE
    if DEF_WHERE.get(did) == "path" or did.startswith("path-"):
        return "in Getting started"
    if did.startswith(("def-", "ref-")):
        return "in Reference"
    m = re.match(r"grades-stage-(\d)(-.+)?$", did)
    if m:
        return f"Stage {m.group(1)}"
    if did.startswith("tech-"):
        return "in Techniques"
    return "in the grades"


def term_html(t, did, short):
    """A glossary term: shows a popup with the short definition (60-popups.js); links to the full one when there is one."""
    d = attr(short)
    if did:
        return f'<a class="term" href="#{did}" data-d="{d}" data-to="{target_label(did)}">{t}</a>'
    return f'<span class="term" tabindex="0" data-d="{d}">{t}</span>'


def link_plain(s, extra=None, skip=()):
    """Plain text -> escaped HTML with glossary terms linked, first mention of each only. For generated text such as
    the technique notes; `extra` adds terms linked only here, `skip` names terms not to link (e.g. the technique's own names)."""
    gl = dict(GLOSS)
    gl.update(extra or {})
    rx = terms_re(t for t in gl if t not in skip)
    seen = set()
    out, last = [], 0
    for m in rx.finditer(s):
        t = m.group(1)
        did, short = gl[t.lower()]
        key = (did, short)  # each definition once; aliases share one
        out.append(esc(s[last:m.start()]))
        out.append(esc(t) if key in seen else term_html(esc(t), did, short))
        seen.add(key)
        last = m.end()
    out.append(esc(s[last:]))
    return "".join(out)


def link_terms(s, tokens):
    """Doc text: link each definition's first mention in this paragraph or cell (CTX['seen']), never the row's own term."""
    if not TERM_RE:
        return s
    seen = CTX["seen"] if CTX["seen"] is not None else set()
    def rep(m):
        t = m.group(1)
        did, short = GLOSS[t.lower()]
        key = (did, short)  # each definition once; aliases share one
        if (did and did == CTX["row_def"]) or key in seen:
            return t
        seen.add(key)
        sec = CTX["section"]
        if did and sec and not sec[0].startswith("ref"):
            BACKLINKS.setdefault(did, {})[sec[0]] = sec[1]
        tokens.append(term_html(t, did, short))
        return wrap(GLOSS_MARK, len(tokens) - 1)
    return TERM_RE.sub(rep, s)


def fmt_text(s, in_link):
    s = esc(s)
    if in_link:
        return s
    tokens = []
    s = link_terms(s, tokens)
    s = LABEL_RE.sub(badge, s)
    s = crosslink(s)
    s = re.sub(GLOSS_MARK + r"(\d+)" + GLOSS_MARK, lambda m: tokens[int(m.group(1))], s)
    return s
