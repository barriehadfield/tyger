"""The last passes over the assembled page, in order (finish()): resolve the markers, file the videos under their
techniques, apply per-video styles, drop the Grades tab, count each channel's videos and point old links at their
new places, and set each "(Source: …)" as a citation (cite.py). Each pass works on the whole page text."""
import html
import re

from .cite import cite
from .config import CATS, SOURCES, VIDEO_STYLES, handle, lab_cat
from .markers import COUNT, GRADES, LABEL, SRC, VID
from .markup import SRC_RE, src_span
from .techniques import fill_techniques
from .videos import URLCAT, URLLAB, VIDS


def labels(page):
    """A label in the text ('TAOD:') -> its Iwama / Kai / Aikido coloured label."""
    return re.sub(LABEL + r"(\w+)" + LABEL + "(:?)", lambda m: f'<span class="lbl {lab_cat(m.group(1))}">{m.group(1)}</span>' + m.group(2), page)


def untagged(page):
    """A video that had no label where it stood takes the style its URL got elsewhere on the page (else other)."""
    cat = lambda u: URLCAT.get(html.unescape(u), "oth")
    page = re.sub(r'<span class="lbl unk" data-u="([^"]*)"></span>', lambda m: f'<span class="lbl {cat(m.group(1))}" data-u="{m.group(1)}">{CATS[cat(m.group(1))]}</span>', page)
    return re.sub(r'<span class="vid vid-unk" data-u="([^"]*)">', lambda m: f'<span class="vid vid-{cat(m.group(1))}">', page)


def links(page):
    """VID markers -> the video's <a> (videos.VIDS)."""
    return re.sub(VID + r"(\d+)" + VID, lambda m: VIDS[int(m.group(1))][1], page)


def sources(page):
    """SRC slots -> the video's source (its channel's handle), from the first label seen for its URL."""
    def src(m):
        lab = URLLAB.get(html.unescape(m.group(1)))
        return src_span(lab, handle(lab)) if lab else ""
    return re.sub(SRC + "([^" + SRC + "]*)" + SRC, src, page)


def video_styles(page):
    """Single videos whose teacher isn't of their channel's line (sources.json video_styles), wherever they appear."""
    for vid_id, c in VIDEO_STYLES.items():
        u = r'data-u="[^"]*[?&]v=' + re.escape(vid_id) + r'[^"]*"'
        page = re.sub(r'(<span class="vid )vid-(?:iw|kai|oth)(" ' + u + ')', lambda m: m.group(1) + "vid-" + c + m.group(2), page)
        page = re.sub(r'<span class="lbl (?:iw|kai|oth)" (' + u + r')>[^<]*</span>', lambda m: f'<span class="lbl {c}" {m.group(1)}>{CATS[c]}</span>', page)
    return page


def drop_grades(page):
    """The Grades tab was in the page only so fill_techniques() could file its videos."""
    return re.sub(GRADES + ".*?" + GRADES, "", page, flags=re.S)


def channel_counts(page):
    """COUNT markers (About > Video channels) -> how many distinct videos each channel (one or more labels) has."""
    per = {}
    rx = r'<span class="vid vid-\w+" data-u="[^"]*[?&]v=([\w-]{11})[^"]*"[^>]*>(?:(?!<span class="vid ).)*?' + SRC_RE.lstrip()
    for vid_id, lab in re.findall(rx, page, flags=re.S):
        per.setdefault(lab, set()).add(vid_id)
    shorts = set(SOURCES.get("shorts", []))
    def count(m):
        ids = set().union(*(per.get(l, set()) for l in m.group(0).strip(COUNT).split(COUNT * 2)))
        n, s = len(ids), len(ids & shorts)
        if not n:
            return "no videos yet"
        return f"{n} video{'' if n == 1 else 's'}" + (f", {s} short{'' if s == 1 else 's'}" if s else "")
    return re.sub("(?:" + COUNT + r"\w+" + COUNT + ")+", count, page)


def moved_links(page):
    """Point links at things that moved to the Syllabus tab: a stage or one of its rows -> that stage's panel,
    the rest of Grade by grade -> the syllabus intro, the Steps tab -> Getting started."""
    ids = set(re.findall(r'\sid="([^"]+)"', page))
    def to(t):
        if t in ids:
            return t
        m = re.match(r"grades-stage-(\d)", t)
        if m:
            return f"syllabus-{m.group(1)}"
        if t == "grades":
            return "syllabus-1"
        if t.startswith("grades-"):
            return "syllabus-intro"
        if t == "path" or t.startswith("path-"):
            return "syllabus-0"
        return t
    page = re.sub(r'href="#([^"]*)"', lambda m: f'href="#{to(m.group(1))}"', page)
    return re.sub(r'"h": "#([^"]*)"', lambda m: f'"h": "#{to(m.group(1))}"', page)


PASSES = (labels, untagged, links, sources, fill_techniques, video_styles, drop_grades, channel_counts, moved_links, cite)


def finish(page):
    for p in PASSES:
        page = p(page)
    return page
