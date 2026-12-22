"""Doc XML text runs -> HTML: bold/italic/links, glossary term links, label markers and cross-links.

Markers used between stages of the build (all replaced before the page is written; check.py fails if any remain):
  \x00n\x00  a glossary link, inside fmt_text only
  \x01n\x01  a video link, index into videos.VIDS
  \x02LAB\x02 a source label (e.g. TAOD) found in the text
"""
import datetime
import html
import re

from .config import TAB_IDS, LABEL_RE
from .videos import VIDS


def slug(s):
    s = re.sub(r"[^\w\s-]", "", s.lower()).strip()
    return re.sub(r"[\s_]+", "-", s)[:60]


def esc(s):
    return html.escape(s, quote=False)


def badge(m):
    return "\x02" + m.group(1) + "\x02" + m.group(2)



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


def set_glossary(g):
    global TERM_RE
    GLOSS.update(g)
    terms = sorted(GLOSS, key=len, reverse=True)
    TERM_RE = re.compile(r"(?<![\w-])(" + "|".join(re.escape(t) for t in terms) + r")(?![\w-])", re.I) if terms else None


def target_label(did):
    """Name a glossary link after where it goes, e.g. 'in Reference' or 'Stage 1 row'."""
    if did == "ref-footwork-entering-and-turning":
        return "Footwork in Reference"
    from .doc import DEF_WHERE
    if DEF_WHERE.get(did) == "path" or did.startswith("path-"):
        return "in Getting started"
    if did.startswith(("def-", "ref-")):
        return "in Reference"
    m = re.match(r"grades-stage-(\d)(-.+)?$", did)
    if m:
        return f"Stage {m.group(1)} row" if m.group(2) else f"Stage {m.group(1)}"
    if did.startswith("tech-"):
        return "in Techniques"
    return "in the grades"


def term_html(t, did, short):
    """A glossary term: shows a popup with the short definition (page.js); links to the full one when there is one."""
    d = html.escape(short)
    if did:
        return f'<a class="term" href="#{did}" data-d="{d}" data-to="{target_label(did)}">{t}</a>'
    return f'<span class="term" tabindex="0" data-d="{d}">{t}</span>'


def link_plain(s, extra=None, skip=()):
    """Plain text -> escaped HTML with glossary terms linked, first mention of each only. For generated text such as
    the technique notes; `extra` adds terms linked only here, `skip` names terms not to link (e.g. the technique's own names)."""
    gl = dict(GLOSS)
    gl.update(extra or {})
    terms = sorted((t for t in gl if t not in skip), key=len, reverse=True)
    rx = re.compile(r"(?<![\w-])(" + "|".join(re.escape(t) for t in terms) + r")(?![\w-])", re.I)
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
