#!/usr/bin/env python3
"""Checks for the built page. build.py runs these after every build; a failure means don't push.

    python3 -I tools/aikido/check.py [aikido/index.html]
    python3 -I tools/aikido/check.py --browser     # also run browser_check.mjs (needs `npm install` in tools/aikido)

For video labels against their real YouTube channels, run check_channels.py (uses the network).
"""
import collections
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from sitegen import config, markers, xref  # noqa: E402

# Open to search engines since 27 Dec 2026 (Barrie): these must be in the head, and nothing may say noindex.
HEAD_META = [
    '<meta name="referrer" content="no-referrer">',
    '<link rel="canonical" href="https://tyger.com/aikido/">',
    f'<meta property="og:image" content="https://tyger.com/aikido/{config.SHARE_PNG}">',
    '<meta name="twitter:card" content="summary_large_image">',
]


def page_checks(h):
    errs, notes = [], []
    ids = re.findall(r'\sid="([^"]+)"', h)
    dupes = [k for k, v in collections.Counter(ids).items() if v > 1]
    if dupes:
        errs.append(f"duplicate ids: {dupes[:10]}")
    idset = set(ids)
    broken = sorted({t for t in re.findall(r'href="#([^"]*)"', h) if t not in idset})
    if broken:
        errs.append(f"broken # links: {broken[:10]}")
    for c in markers.ALL:
        if c in h:
            errs.append(f"leftover build marker {c!r} ({h.count(c)}x)")
    for m in HEAD_META:
        if m not in h:
            errs.append(f"missing head tag: {m}")
    if re.search(r'<meta name="(robots|googlebot)"[^>]*noindex', h):
        errs.append("the page says noindex; it is meant to be indexed")
    plain = re.findall(r'<a [^>]*href="http://[^"]*"', h)
    if plain:
        errs.append(f"{len(plain)} plain http:// links, e.g. {plain[0][:100]}")
    ext = re.findall(r'<a [^>]*href="https?://[^"]*"[^>]*>', h)
    no_blank = [a for a in ext if 'target="_blank"' not in a]
    if no_blank:
        errs.append(f"{len(no_blank)} external links without target=_blank, e.g. {no_blank[0][:100]}")
    if "vid-unk" in h or 'class="lbl unk"' in h:
        errs.append("videos with no Iwama/Kai/Aikido tag")
    techs = re.findall(r'<h3 id="tech-([\w-]+)"', h)
    tables = len(re.findall(r'<table class="t tech"[ >]', h))
    if len(techs) != tables:
        errs.append(f"{len(techs)} techniques but {tables} technique video tables")
    wl = re.search(r'<dialog id="welcome".*?</dialog>', h, re.S)
    if not wl:
        errs.append("no welcome dialog")
    elif wl.group(0).count("<div") != wl.group(0).count("</div>"):
        errs.append("welcome: unbalanced <div>")
    vids = len(re.findall(r'<span class="vid vid-', h))
    unlabelled = len(re.findall(r'<span class="vid vid-\w+"[^>]*><a class="yt"[^>]*>.*?</a> <span class="lbl[^>]*>[^<]*</span></span>', h))
    notes.append(f"{len(ids)} ids, {len(ext)} external links, {vids} video links ({unlabelled} without a source label), {len(techs)} techniques")
    return errs, notes


def data_checks():
    errs, notes = [], []
    keys = [k for g, items in config.TECHNIQUES for k, *_ in items]
    if len(keys) != len(set(keys)):
        errs.append("duplicate technique keys in techniques.json")
    for k, v in config.TECH_NOTES.items():
        if k not in keys:
            errs.append(f"technique_notes.json has '{k}', which is not in techniques.json")
        for s in v.get("sources", []):
            if not s.get("url", "").startswith("https://"):
                errs.append(f"technique note '{k}': source without an https url: {s}")
    without = [k for k in keys if k not in config.TECH_NOTES]
    if without:
        notes.append(f"techniques without notes: {without}")
    for g, items in config.TECHNIQUES:
        for k, names, en, rx, hc in items:
            try:
                re.compile(rx)
            except re.error as e:
                errs.append(f"technique '{k}': bad match regex: {e}")
            for n in hc:
                if n not in config.HOWCAST:
                    errs.append(f"technique '{k}': Howcast number {n} not in howcast.json")
            for n, o in names:
                if o not in ("both", "iw", "kai", "oth"):
                    errs.append(f"technique '{k}': name '{n}' has unknown origin '{o}'")
    from sitegen.attack_icons import ATTACK_ICONS
    akeys = {k for k, *_ in config.ATTACKS}
    for k in akeys - set(ATTACK_ICONS):
        notes.append(f"attack '{k}' has no icon")
    for alias, k in config.ATTACK_ALIASES:
        if k not in akeys:
            errs.append(f"search alias '{alias}' points at unknown attack '{k}'")
    return errs, notes


def xref_checks(out):
    """The .xref sections are in xref.html beside the page (sitegen/xref.py): the page's .xref is empty and names the
    fragment with its hash, so a changed fragment gets a new address."""
    errs = []
    page = open(out, encoding="utf-8").read()
    p = xref.path_for(out)
    m = re.search(r'<div class="xref" data-src="xref\.html\?v=(\w+)"></div>', page)
    if not m:
        errs.append('the page has no empty <div class="xref" data-src="xref.html?v=...">')
    elif not os.path.exists(p):
        errs.append(f"{xref.FILE} is missing beside the page")
    else:
        frag = open(p, encoding="utf-8").read()
        if xref.split(xref.join(page, frag))[0] != page:
            errs.append(f"{xref.FILE} doesn't match the hash in the page's data-src: rebuild")
        for want in ('id="topics"', 'id="ref"', 'id="ref-seminars"', 'id="links"', 'id="ref-sources-and-credits"', 'id="ref-video-channels"'):
            if want not in frag:
                errs.append(f"{xref.FILE} lacks {want}")
        if "<html" in frag or "<script" in frag:
            errs.append(f"{xref.FILE} should be a bare fragment, with no <html> or <script>")
    return errs


def site_checks():
    """The home page doesn't link the library (Barrie's choice); robots.txt, the sitemap, llms.txt, llms-full.txt and
    the share picture are in place (sitegen/llms.py, share_image.mjs)."""
    errs = []
    root = os.path.join(config.REPO, "index.html")
    if os.path.exists(root) and re.search(r"aikido", open(root, encoding="utf-8").read(), re.I):
        errs.append("index.html at the site root mentions aikido; the home page doesn't link the library")
    need = {"robots.txt": "Sitemap: https://tyger.com/sitemap.xml", "sitemap.xml": "https://tyger.com/aikido/",
            "llms.txt": "https://tyger.com/aikido/llms-full.txt", "aikido/llms-full.txt": "## ikkyo"}
    for f, want in need.items():
        p = os.path.join(config.REPO, f)
        if not os.path.exists(p) or want not in open(p, encoding="utf-8").read():
            errs.append(f"{f} is missing or lacks {want!r}")
    if re.search(r"(?im)^disallow:\s*/\S", open(os.path.join(config.REPO, "robots.txt")).read() if os.path.exists(os.path.join(config.REPO, "robots.txt")) else ""):
        errs.append("robots.txt disallows a path")
    if not os.path.exists(os.path.join(config.REPO, "aikido", "share.png")):
        errs.append("aikido/share.png is missing: run node share_image.mjs in tools/aikido")
    # the technique pages (sitegen/seo.py): each in the sitemap has its own title, canonical and one h1, and no noindex
    sm = open(os.path.join(config.REPO, "sitemap.xml"), encoding="utf-8").read() if os.path.exists(os.path.join(config.REPO, "sitemap.xml")) else ""
    pages = re.findall(r"<loc>https://tyger\.com/aikido/([^<]+)/</loc>", sm)
    if len(pages) < 30:
        errs.append(f"sitemap lists only {len(pages)} technique pages")
    full = xref.read_full(config.OUT) if os.path.exists(config.OUT) else ""  # the page and xref.html
    for k in pages:
        p = os.path.join(config.REPO, "aikido", k, "index.html")
        if not os.path.exists(p):
            errs.append(f"sitemap lists /aikido/{k}/ but the page is missing")
            continue
        h = open(p, encoding="utf-8").read()
        if (f'<link rel="canonical" href="https://tyger.com/aikido/{k}/">' not in h or h.count("<h1") != 1
                or "noindex" in h or "<title>" not in h or 'name="description"' not in h):
            errs.append(f"aikido/{k}/index.html: canonical, title, description, one h1 or noindex wrong")
        for sub in set(re.findall(r'href="https://tyger\.com/aikido/([\w-]+)/"', h)):  # links between the static pages
            if not os.path.exists(os.path.join(config.REPO, "aikido", sub, "index.html")):
                errs.append(f"aikido/{k}/: link to /aikido/{sub}/, which doesn't exist")
        for href in re.findall(r'href="(https://tyger\.com/aikido/#[^"]+)"', h):
            if href.split("#")[1] and f'id="{href.split("#")[1]}"' not in full:
                errs.append(f"aikido/{k}/: link {href} lands nowhere")
    for k in ("about", "principles", "techniques", "attacks", "syllabus", "channels"):  # the information pages (seo.STATIC)
        if k not in pages:
            errs.append(f"sitemap is missing /aikido/{k}/")
    if not os.path.exists(os.path.join(config.REPO, "aikido", "videos.json")):
        errs.append("aikido/videos.json is missing")
    return errs


def browser_check(out):
    js = os.path.join(HERE, "browser_check.mjs")
    if not os.path.isdir(os.path.join(HERE, "node_modules", "playwright")):
        return [f"browser check skipped: run `npm install` in {HERE} first"], False
    r = subprocess.run(["node", js, out], cwd=HERE, capture_output=True, text=True)
    lines = (r.stdout + r.stderr).strip().splitlines()
    return lines, r.returncode == 0


def main(argv):
    args = [a for a in argv if not a.startswith("--")]
    out = args[0] if args else config.OUT
    h = xref.read_full(out)  # the page and xref.html together: ids in either count as link targets
    errs, notes = page_checks(h)
    e2, n2 = data_checks()
    errs += e2 + xref_checks(out) + site_checks()
    notes += n2
    ok = not errs
    if "--browser" in argv:
        lines, bok = browser_check(out)
        notes += lines
        ok = ok and bok
    for n in notes:
        print("  " + n)
    for e in errs:
        print("FAIL " + e)
    print("checks passed" if ok else "CHECKS FAILED")
    return ok


if __name__ == "__main__":
    sys.exit(0 if main(sys.argv[1:]) else 1)
