"""Video links: each on its own line, tagged Iwama / Kai / Aikido, with the source label that credits it.

A label applies to the videos after it: 'TAOD: [video] · [video]', 'AVD [video]', or a credit in brackets
straight after the videos, '[video] (Nick Regnier)'. The first label seen for a URL wins.
"""
import html
import re

from .config import CATS, NAME_LAB, SRC_NAMES, lab_cat

VIDS = []      # (href, <a> html) for each \x01n\x01 marker
URLCAT = {}    # url -> style
URLLAB = {}    # url -> source label


def src_lab(txt):
    t = re.sub(r"<[^>]+>", "", txt)
    m = re.search(r"\x02(\w+)\x02", t)
    if m:
        return m.group(1)
    return NAME_LAB.get(t.strip().lower())


def src_cat(txt):
    t = re.sub(r"<[^>]+>", "", txt)
    m = re.fullmatch(r"\s*\x02(\w+)\x02\s*", t)
    if m:
        return lab_cat(m.group(1))
    t = t.strip().lower()
    for name, c in SRC_NAMES:
        if t == name:
            return c
    return None


def videos(body):
    """Put each video on its own line with an Iwama / Kai / Aikido tag."""
    if "\x01" not in body:
        return body
    body = re.sub(r"\s*\(lineage not confirmed\)", "", body)
    # "NR (Iwama):" -> "NR:"
    body = re.sub(r"(\x02\w+\x02)\s*\([^()]*\)(:?)", r"\1\2", body)
    # a credit in brackets straight after a video
    def credit(m):
        inner = m.group(2)
        lab = re.search(r"\x02(\w+)\x02", inner)
        c = lab_cat(lab.group(1)) if lab else src_cat(inner)
        if not c:
            return m.group(0)
        return m.group(1) + "\x03" + c + "|" + (src_lab(inner) or "") + "\x03"
    body = re.sub(r"(\x01\d+\x01(?:\s*(?:\u00b7|,|and)\s*\x01\d+\x01)*)\s*\(([^()]*)\)", credit, body)
    toks = re.split(r"(\x01\d+\x01|\x02\w+\x02:?|\x03[\w|]+\x03)", body)
    res, cur, curlab = [], None, None
    for tk in toks:
        if not tk:
            continue
        if tk.startswith("\x02"):
            curlab = tk.strip("\x02:")
            cur = lab_cat(curlab)
            if tk.endswith(":"):
                continue
            # A label with no colon ("AVD [video]", "TAKN, with variations: [video]") still names the source
            # of the videos after it; it stays in the text as well.
            res.append(("txt", tk))
            continue
        if tk.startswith("\x03"):
            c, lab = tk.strip("\x03").split("|")
            j = len(res) - 1
            while j >= 0 and res[j][0] in ("vid", "sep"):
                if res[j][0] == "vid":
                    res[j][3] = c
                    res[j][4] = lab or res[j][4]
                j -= 1
            res.append(("mark",))
            continue
        if tk.startswith("\x01"):
            href, a = VIDS[int(tk.strip("\x01"))]
            res.append(["vid", href, a, cur, curlab])
            continue
        if res and res[-1][0] in ("vid", "sep") and re.fullmatch(r"[\s\u00b7,;:]*(and|or)?[\s\u00b7,;:]*", re.sub(r"<[^>]+>", "", tk)):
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
            out.append(f'<span class="vid vid-{c or "unk"}" data-u="{html.escape(it[1])}">{it[2]} <span class="lbl {c or "unk"}" data-u="{html.escape(it[1])}">{CATS.get(c, "")}</span>\x04{html.escape(it[1])}\x04</span>')
        elif it[0] == "txt":
            t = it[1]
            prev = [r for r in res[:i] if r[0] != "mark"]
            after_vid = bool(prev) and prev[-1][0] in ("vid", "sep")
            t = re.sub(r"[\s\u00b7]+$", " ", t)
            if after_vid:
                t = re.sub(r"^[\s\u00b7,;.]+", "", t)
                if not re.sub(r"<[^>]+>", "", t).strip(" ,;.:()"):
                    continue
                out.append(f'<span class="vt">{t}</span>')
            else:
                out.append(t)
    return "".join(out)
