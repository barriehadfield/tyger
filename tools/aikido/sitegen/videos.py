"""Video links: each on its own line, tagged Iwama / Kai / Aikido, with the source label that credits it.

A label applies to the videos after it: 'TAOD: [video] · [video]', 'AVD [video]', or a credit in brackets
straight after the videos, '[video] (Nick Regnier)'. The first label seen for a URL wins (URLCAT, URLLAB). The page
assembly (page.py) later fills in the tag of a video with no label of its own here, and every video's source span.

Reads the VID and LABEL markers that text.py writes; uses CREDIT internally and writes SRC (sitegen/markers.py).
"""
import html
import re

from .config import CATS, NAME_LAB, SRC_NAMES, lab_cat
from .markers import CREDIT, LABEL, VID
from .markup import src_slot, strip_tags, video_span

VIDS = []      # (href, <a> html) for each VID marker
URLCAT = {}    # url -> style
URLLAB = {}    # url -> source label

_LAB = LABEL + r"(\w+)" + LABEL


def src_lab(txt):
    t = strip_tags(txt)
    m = re.search(_LAB, t)
    if m:
        return m.group(1)
    return NAME_LAB.get(t.strip().lower())


def src_cat(txt):
    t = strip_tags(txt)
    m = re.fullmatch(r"\s*" + _LAB + r"\s*", t)
    if m:
        return lab_cat(m.group(1))
    t = t.strip().lower()
    for name, c in SRC_NAMES:
        if t == name:
            return c
    return None


def videos(body):
    """Put each video on its own line with an Iwama / Kai / Aikido tag."""
    if VID not in body:
        return body
    body = re.sub(r"\s*\(lineage not confirmed\)", "", body)
    # "NR (Iwama):" -> "NR:"
    body = re.sub("(" + LABEL + r"\w+" + LABEL + r")\s*\([^()]*\)(:?)", r"\1\2", body)
    # a credit in brackets straight after a video
    def credit(m):
        inner = m.group(2)
        lab = re.search(_LAB, inner)
        c = lab_cat(lab.group(1)) if lab else src_cat(inner)
        if not c:
            return m.group(0)
        return m.group(1) + CREDIT + c + "|" + (src_lab(inner) or "") + CREDIT
    vid = VID + r"\d+" + VID
    body = re.sub("(" + vid + r"(?:\s*(?:·|,|and)\s*" + vid + r")*)\s*\(([^()]*)\)", credit, body)
    toks = re.split("(" + vid + "|" + LABEL + r"\w+" + LABEL + ":?|" + CREDIT + r"[\w|]+" + CREDIT + ")", body)
    res, cur, curlab = [], None, None
    for tk in toks:
        if not tk:
            continue
        if tk.startswith(LABEL):
            curlab = tk.strip(LABEL + ":")
            cur = lab_cat(curlab)
            if tk.endswith(":"):
                continue
            # A label with no colon ("AVD [video]", "TAKN, with variations: [video]") still names the source
            # of the videos after it; it stays in the text as well.
            res.append(("txt", tk))
            continue
        if tk.startswith(CREDIT):
            c, lab = tk.strip(CREDIT).split("|")
            j = len(res) - 1
            while j >= 0 and res[j][0] in ("vid", "sep"):
                if res[j][0] == "vid":
                    res[j][3] = c
                    res[j][4] = lab or res[j][4]
                j -= 1
            res.append(("mark",))
            continue
        if tk.startswith(VID):
            href, a = VIDS[int(tk.strip(VID))]
            res.append(["vid", href, a, cur, curlab])
            continue
        if res and res[-1][0] in ("vid", "sep") and re.fullmatch(r"[\s·,;:]*(and|or)?[\s·,;:]*", strip_tags(tk)):
            res.append(("sep", tk))
            continue
        res.append(("txt", tk))
    out = []
    for i, it in enumerate(res):
        if it[0] == "vid":
            c = it[3]
            if c:
                URLCAT.setdefault(it[1], c)
            if it[4]:
                URLLAB.setdefault(it[1], it[4])
            u = html.escape(it[1])
            out.append(video_span(c or "unk", u, it[2], CATS.get(c, ""), after=src_slot(u)))
        elif it[0] == "txt":
            t = it[1]
            prev = [r for r in res[:i] if r[0] != "mark"]
            after_vid = bool(prev) and prev[-1][0] in ("vid", "sep")
            t = re.sub(r"[\s·]+$", " ", t)
            if after_vid:
                t = re.sub(r"^[\s·,;.]+", "", t)
                if not strip_tags(t).strip(" ,;.:()"):
                    continue
                out.append(f'<span class="vt">{t}</span>')
            else:
                out.append(t)
    return "".join(out)
