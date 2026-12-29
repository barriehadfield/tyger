"""When each public page last really changed, for the sitemap's <lastmod>, the pages' dateModified and their
"Updated" line. A page keeps its date until its content changes: a hash of the page with every date taken out is kept
with the date in data/lastmod.json (committed). Search engines stop trusting lastmod that is always today.

seo.py stamps the static pages with when(); llms.py stamps the library page and writes the sitemap from DATES, then save().
Pages write the placeholders {{MOD}} (29 Dec 2026) and {{MODISO}} (2026-12-29) where the date goes; stamp() fills them.
"""
import datetime
import hashlib
import json
import os
import re

from .config import DATA

PATH = os.path.join(DATA, "lastmod.json")
MONTHS = "January|February|March|April|May|June|July|August|September|October|November|December"
DATE = re.compile(r"\d{4}-\d{2}-\d{2}|\d{1,2} (?:%s|%s) \d{4}|\{\{MOD(?:ISO)?\}\}" % (MONTHS, "|".join(m[:3] for m in MONTHS.split("|"))))
DATES = {}
_db = json.load(open(PATH, encoding="utf-8")) if os.path.exists(PATH) else {}


def when(key, text):
    """The ISO date this page (key: 'aikido/', 'kote-gaeshi'…) last changed, today if its content is new or changed."""
    h = hashlib.sha1(DATE.sub("", text).encode("utf-8")).hexdigest()[:16]
    old = _db.get(key)
    if not old or old[0] != h:
        _db[key] = old = [h, datetime.date.today().isoformat()]
    DATES[key] = old[1]
    return old[1]


def human(iso):
    d = datetime.date.fromisoformat(iso)
    return f"{d.day} {d.strftime('%b')} {d.year}"


def stamp(key, text):
    iso = when(key, text)
    return text.replace("{{MODISO}}", iso).replace("{{MOD}}", human(iso))


def save():
    keep = {k: v for k, v in _db.items() if k in DATES}  # pages no longer built drop out
    with open(PATH, "w", encoding="utf-8") as f:
        json.dump(dict(sorted(keep.items())), f, indent=1)
        f.write("\n")
