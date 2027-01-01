"""The secondary sections at the end of About (<div class="xref">: More videos by topic, Reference with Seminars, Links,
Sources and credits, Video channels) live in their own file, aikido/xref.html, so the page's first load is smaller.
The page keeps an empty <div class="xref" data-src="xref.html?v=<hash>">, and page/js/05-xref.js fetches the file
into it after the page has loaded (or sooner, when a jump needs it).

The split happens after finish(), so filing, glossary links, cites and channel counts are as for one page. Anything
that reads the finished page (seo.py, llms.py, check.py, check_channels.py) reads read_full(): page plus fragment.
"""
import hashlib
import os
import re

FILE = "xref.html"
OPEN = '<div class="xref">'
_FILLED = re.compile(r'<div class="xref" data-src="[^"]*"></div>')


def _end(page, start):
    """The index just past the </div> that closes the div opening at start."""
    depth = 0
    for m in re.finditer(r"<div\b|</div>", page[start:]):
        depth += 1 if m.group(0) != "</div>" else -1
        if not depth:
            return start + m.end()
    raise ValueError("xref: unbalanced <div>")


def split(page):
    """(the page with an empty .xref pointing at the fragment, the fragment's HTML)."""
    i = page.index(OPEN)
    j = _end(page, i)
    frag = page[i + len(OPEN):j - len("</div>")]
    v = hashlib.sha1(frag.encode("utf-8")).hexdigest()[:10]
    return page[:i] + f'<div class="xref" data-src="{FILE}?v={v}"></div>' + page[j:], frag


def path_for(out_html):
    return os.path.join(os.path.dirname(out_html), FILE)


def write(out_html, page):
    """Split page and write both files: out_html and xref.html beside it. Returns (page, fragment)."""
    page, frag = split(page)
    with open(out_html, "w", encoding="utf-8") as f:
        f.write(page)
    with open(path_for(out_html), "w", encoding="utf-8") as f:
        f.write(frag)
    return page, frag


def join(page, frag):
    """The page as one: the fragment back inside .xref."""
    return _FILLED.sub(lambda m: OPEN + frag + "</div>", page, count=1)


def read_full(out_html):
    """The finished page with the fragment put back, as it is once loaded in a browser."""
    page = open(out_html, encoding="utf-8").read()
    p = path_for(out_html)
    return join(page, open(p, encoding="utf-8").read()) if os.path.exists(p) else page
