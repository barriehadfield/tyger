"""Paths, the editable data files (loaded once, here), and the lookups built from them. No HTML."""
import collections
import json
import os
import re

TOOLS = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # tools/aikido
DATA = os.path.join(TOOLS, "data")
PAGE = os.path.join(TOOLS, "page")
CACHE = os.path.join(TOOLS, ".cache")  # helper scripts' caches (gitignored); the build reads only oembed.json
REPO = os.path.dirname(os.path.dirname(TOOLS))
# share.png?v=<hash>: a new address whenever the picture changes, so sites that cached the old one fetch it again.
SHARE_PNG = "share.png?v=" + __import__("hashlib").sha1(open(os.path.join(REPO, "aikido", "share.png"), "rb").read()).hexdigest()[:8]
OUT = os.path.join(REPO, "aikido", "index.html")

# Claude Doc tab node ids -> data/<tab>.xml (legacy: refresh.py only)
TAB_FILES = {"5d271d1d-bc1e": "path", "caa1d545-8dfe": "grades", "49999e7c-d182": "ref"}
# Doc file ids used by @-mentions of a tab -> the section id on the page
TAB_IDS = {"ed9d0a0e-6269": "grades", "787d1c35-e5dd": "path", "cc662aa2-6ff0": "ref"}


def load(name):
    with open(os.path.join(DATA, name), encoding="utf-8") as f:
        return json.load(f)


def asset(name):
    """A file from page/ (CSS, HTML fragments)."""
    with open(os.path.join(PAGE, name), encoding="utf-8") as f:
        return f.read()


def page_js():
    """page/js/*.js joined in name order inside one function, so they share variables (store, tick, jump, tip...).
    Order matters: later files use names from earlier ones."""
    d = os.path.join(PAGE, "js")
    parts = [asset(os.path.join("js", f)) for f in sorted(os.listdir(d)) if f.endswith(".js")]
    return "(function(){\n" + "\n".join(parts) + "})();\n"


# --- styles: the three tags, by their class ---
CATS = {"iw": "Iwama", "kai": "Kai", "oth": "Aikido"}

# --- sources.json: labels, credits, people ---
SOURCES = load("sources.json")
_LAB_STYLE = {k: v["style"] for k, v in SOURCES["labels"].items()}
LABELS = set(_LAB_STYLE)
LABEL_RE = re.compile(r"(?<![\w-])(" + "|".join(sorted(LABELS, key=len, reverse=True)) + r")(:?)(?=[,)]|\s|$)")
LAB_PEOPLE = {k: v["people"] for k, v in SOURCES["labels"].items() if v["people"]}
NAME_LAB = SOURCES["credit_names"]
SRC_NAMES = [tuple(x) for x in SOURCES["credit_styles"]]
TITLE_PEOPLE = SOURCES["title_people"]
VIDEO_STYLES = SOURCES.get("video_styles", {})


def lab_cat(lab):
    """A label's style: 'iw', 'kai' or 'oth' (unknown labels count as other styles)."""
    s = _LAB_STYLE.get(lab)
    return s if s in ("iw", "kai") else "oth"


def handle(lab):
    """A label's YouTube handle ('@Name'), or None."""
    return SOURCES["labels"].get(lab, {}).get("handle")


# --- glossary.json, search.json, howcast.json ---
_g = load("glossary.json")
SKIP_TERMS = set(_g["skip_terms"])
EXTRA = {k: tuple(v) for k, v in _g["extra"].items()}
NOTES_TERMS = {k: tuple(v) for k, v in _g.get("notes_only", {}).items()}

CONCEPTS = load("search.json")["concepts"]

_h = load("howcast.json")
HOWTO_LIST = _h["playlist"]
HOWCAST = {int(k): tuple(v) for k, v in _h["videos"].items()}

# --- techniques.json ---
# A technique row unpacks as before: key, names [(name, origin)], english, match (regex source), howcast numbers.
Technique = collections.namedtuple("Technique", "key names english match howcast")
_tj = load("techniques.json")["groups"]
TECHNIQUES = [(g["title"], [Technique(t["key"], [tuple(n) for n in t["names"]], t["english"], t["match"], t["howcast"])
                            for t in g["techniques"]]) for g in _tj]
TECH = {t.key: t for _, items in TECHNIQUES for t in items}
_traw = [t for g in _tj for t in g["techniques"]]
# ways of practising (suwari waza, jiyu waza...): they collect videos, but give way to a real technique in the same text
FORM_KEYS = {t["key"] for t in _traw if t.get("form")}
# technique key -> video ids shown first in their style's column, in this order ('first' in techniques.json)
TECH_FIRST = {t["key"]: t["first"] for t in _traw if t.get("first")}
PICKS = load("picks.json")["videos"]  # recommended videos (Barrie's favourites)
TECH_INCLUDE = {}  # video id -> technique keys, for videos whose title and row say too little ('full', 'in sections')
for _t in _traw:
    for _v in _t.get("include", []):
        TECH_INCLUDE.setdefault(_v, []).append(_t["key"])
TECH_EXCLUDE = {t["key"]: set(t.get("exclude", [])) for t in _traw}
# units: a large technique's videos in short rows on its card and in the video window ([label, regex on the title])
TECH_UNITS = {t["key"]: [(u[0], re.compile(u[1]), u[2] if len(u) > 2 else i) for i, u in enumerate(t["units"])] for t in _traw if t.get("units")}
TECH_PLAYLIST = {t["key"]: t["playlist"] for t in _traw if t.get("playlist")}
TECH_NOTES = load("technique_notes.json") if os.path.exists(os.path.join(DATA, "technique_notes.json")) else {}
TECH_RX = [(t.key, re.compile(t.match)) for t in TECH.values()]

# --- attacks.json ---
_a = load("attacks.json")
ATTACKS = [(a["key"], a["names"], a["english"]) for a in _a["attacks"]]
ATTACK_GROUPS = [(g["title"], g["attacks"]) for g in _a["groups"]]
ATTACK_ITEMS = [(t["attack"], t["technique"], t["iwama"], t["kai"], t["stage"], t["row"]) for t in _a["techniques"]]
ATTACK_HOWCAST = _a["howcast"]
ATTACK_ALIASES = [tuple(x) for x in _a["search_aliases"]]


def norm_title(text):
    """Text as the technique regexes see it: lower case, dashes as spaces, single spaces."""
    return re.sub(r"\s+", " ", re.sub(r"[-‐-—]", " ", text.lower())).strip()


def techs_matching(text):
    """Every technique key whose `match` regex finds the (already normalised) text, forms included."""
    return [k for k, r in TECH_RX if r.search(text)]


def tech_for(text):
    """Technique keys whose `match` regex finds the text. A way of practising (FORM_KEYS) counts only when no real
    technique matches: 'suwari waza nikkyo' is nikkyo."""
    keys = techs_matching(norm_title(text))
    real = [k for k in keys if k not in FORM_KEYS]
    return real or keys


def tk_attr(keys):
    """Mark an element as standing for these techniques; the page's JS gives it their level."""
    return f' data-techs="{" ".join(keys)}"' if keys else ""


# Tick sync service (tools/aikido/sync-worker). An empty SYNC_URL hides the Sign in button.
SYNC_URL = "https://aikido-sync.tyger.workers.dev"
SYNC_LOCAL = "http://127.0.0.1:8787"   # used only when the page URL has ?localsync
