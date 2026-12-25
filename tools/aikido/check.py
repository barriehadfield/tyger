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
from sitegen import config, markers  # noqa: E402

PRIVACY_META = [
    '<meta name="robots" content="noindex, nofollow, noarchive, nosnippet">',
    '<meta name="googlebot" content="noindex, nofollow">',
    '<meta name="referrer" content="no-referrer">',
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
    for m in PRIVACY_META:
        if m not in h:
            errs.append(f"missing privacy tag: {m}")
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
    tables = h.count('<table class="t tech">')
    if len(techs) != tables:
        errs.append(f"{len(techs)} techniques but {tables} technique video tables")
    for i, art in enumerate(re.findall(r'<article class="wz-feat">(.*?)</article>', h, re.S)):
        ft = art.split('<div class="wz-demo"', 1)[0]  # the text column must be closed before its demo starts
        if ft.count("<div") != ft.count("</div>") or art.count("<div") != art.count("</div>"):
            errs.append(f"welcome feature {i + 1}: unbalanced <div> (the demo must sit beside .wz-ft, not inside it)")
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


def site_checks():
    """The microsite must not be discoverable from the main site."""
    errs = []
    root = os.path.join(config.REPO, "index.html")
    if os.path.exists(root) and re.search(r"aikido", open(root, encoding="utf-8").read(), re.I):
        errs.append("index.html at the site root mentions aikido; the microsite must not be linked")
    for f in ("robots.txt", "sitemap.xml"):
        p = os.path.join(config.REPO, f)
        if os.path.exists(p) and "aikido" in open(p, encoding="utf-8").read().lower():
            errs.append(f"{f} names the aikido path")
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
    h = open(out, encoding="utf-8").read()
    errs, notes = page_checks(h)
    e2, n2 = data_checks()
    errs += e2 + site_checks()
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
