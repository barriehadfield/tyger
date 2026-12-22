"""Paths and the editable data files. Everything here is content, not logic."""
import json
import os
import re

TOOLS = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # tools/aikido
DATA = os.path.join(TOOLS, "data")
PAGE = os.path.join(TOOLS, "page")
REPO = os.path.dirname(os.path.dirname(TOOLS))
OUT = os.path.join(REPO, "aikido", "index.html")

# Claude Doc tab node ids -> data/<tab>.xml
TAB_FILES = {"5d271d1d-bc1e": "path", "caa1d545-8dfe": "grades", "49999e7c-d182": "ref"}
# Doc file ids used by @-mentions of a tab -> the section id on the page
TAB_IDS = {"ed9d0a0e-6269": "grades", "787d1c35-e5dd": "path", "cc662aa2-6ff0": "ref"}


def load(name):
    with open(os.path.join(DATA, name), encoding="utf-8") as f:
        return json.load(f)


def page_js():
    """page/js/*.js joined in name order inside one function, so they share variables (store, tick, jump, tip...).
    Order matters: later files use names from earlier ones."""
    d = os.path.join(PAGE, "js")
    parts = [open(os.path.join(d, f), encoding="utf-8").read() for f in sorted(os.listdir(d)) if f.endswith(".js")]
    return "(function(){\n" + "\n".join(parts) + "})();\n"


def asset(name):
    with open(os.path.join(PAGE, name), encoding="utf-8") as f:
        return f.read()


SOURCES = load("sources.json")
IWAMA = {k for k, v in SOURCES["labels"].items() if v["style"] == "iw"}
KAI = {k for k, v in SOURCES["labels"].items() if v["style"] == "kai"}
OTHER = {k for k, v in SOURCES["labels"].items() if v["style"] == "oth"}
LABELS = IWAMA | KAI | OTHER
LABEL_RE = re.compile(r"(?<![\w-])(" + "|".join(sorted(LABELS, key=len, reverse=True)) + r")(:?)(?=[,)]|\s|$)")
LAB_PEOPLE = {k: v["people"] for k, v in SOURCES["labels"].items() if v["people"]}
NAME_LAB = SOURCES["credit_names"]
SRC_NAMES = [tuple(x) for x in SOURCES["credit_styles"]]
TITLE_PEOPLE = SOURCES["title_people"]

_g = load("glossary.json")
SKIP_TERMS = set(_g["skip_terms"])
EXTRA = {k: tuple(v) for k, v in _g["extra"].items()}
NOTES_TERMS = {k: tuple(v) for k, v in _g.get("notes_only", {}).items()}

CONCEPTS = load("search.json")["concepts"]

_h = load("howcast.json")
HOWTO_LIST = _h["playlist"]
HOWCAST = {int(k): tuple(v) for k, v in _h["videos"].items()}

TECHNIQUES = [(g["title"], [(t["key"], [tuple(n) for n in t["names"]], t["english"], t["match"], t["howcast"]) for t in g["techniques"]])
              for g in load("techniques.json")["groups"]]
# ways of practising (suwari waza, jiyu waza...): they collect videos, but give way to a real technique in the same text
FORM_KEYS = {t["key"] for g in load("techniques.json")["groups"] for t in g["techniques"] if t.get("form")}
# technique key -> video ids shown first in their style's column, in this order ('first' in techniques.json)
TECH_FIRST = {_t['key']: _t['first'] for _g in load("techniques.json")["groups"] for _t in _g["techniques"] if _t.get('first')}
TECH_INCLUDE = {}  # video id -> technique keys, for videos whose title and row say too little ('full', 'in sections')
for _g in load("techniques.json")["groups"]:
    for _t in _g["techniques"]:
        for _v in _t.get("include", []):
            TECH_INCLUDE.setdefault(_v, []).append(_t["key"])
TECH_EXCLUDE = {t["key"]: set(t.get("exclude", [])) for g in load("techniques.json")["groups"] for t in g["techniques"]}
TECH_NOTES = load("technique_notes.json") if os.path.exists(os.path.join(DATA, "technique_notes.json")) else {}

_a = load("attacks.json")
ATTACKS = [(a["key"], a["names"], a["english"]) for a in _a["attacks"]]
ATTACK_GROUPS = [(g["title"], g["attacks"]) for g in _a["groups"]]
ATTACK_ITEMS = [(t["attack"], t["technique"], t["iwama"], t["kai"], t["stage"], t["row"]) for t in _a["techniques"]]
ATTACK_HOWCAST = _a["howcast"]
ATTACK_ALIASES = [tuple(x) for x in _a["search_aliases"]]

CATS = {"iw": "Iwama", "kai": "Kai", "oth": "Aikido"}


TECH_RX = [(t[0], re.compile(t[3])) for _, items in TECHNIQUES for t in items]


def tech_for(text):
    """Technique keys whose `match` regex finds the text (lowercased, dashes as spaces). A way of practising
    (FORM_KEYS) counts only when no real technique matches: 'suwari waza nikkyo' is nikkyo."""
    t = re.sub(r"\s+", " ", re.sub(r"[-\u2010-\u2014]", " ", text.lower())).strip()
    keys = [k for k, r in TECH_RX if r.search(t)]
    real = [k for k in keys if k not in FORM_KEYS]
    return real or keys


def tk_attr(keys):
    """Mark an element as standing for these techniques; page.js adds a tick when they are all 'happy with it'."""
    return f' data-techs="{" ".join(keys)}"' if keys else ""


def lab_cat(lab):
    return "iw" if lab in IWAMA else "kai" if lab in KAI else "oth"


# Tick sync service (tools/aikido/sync-worker). An empty SYNC_URL hides the Sign in button.
SYNC_URL = "https://aikido-sync.tyger.workers.dev"
SYNC_LOCAL = "http://127.0.0.1:8787"   # used only when the page URL has ?localsync
