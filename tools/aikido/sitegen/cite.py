"""Source citations read as references: every "(Source: …)" in the page's text is wrapped in <span class="cite">,
which page.css sets smaller and muted. A finish pass (finish.PASSES), so it covers the doc text and the generator's
own strings alike.

The match works on text only: tags are copied as they are (so attribute values, such as the glossary popups'
data-d, are never changed), and the closing ")" is found by counting parentheses in the text that follows, across
any <a> or <b> inside. The span is only added when the citation opens and closes at the same element depth, so the
HTML stays balanced. <script>, <style>, <title> and <textarea> contents are left alone."""
import re

TOKEN = re.compile(r"<!--.*?-->|<[^>]*>|[^<]+", re.S)
RAW = ("script", "style", "title", "textarea")
VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}
OPEN = "(Source:"


def tag_info(tok):
    """'<a href=…>' -> ('a', +1); '</a>' -> ('a', -1); void, self-closing or comment -> (name, 0)."""
    m = re.match(r"<(/?)([a-zA-Z][\w-]*)", tok)
    if not m:
        return "", 0
    name = m.group(2).lower()
    if m.group(1):
        return name, -1
    if name in VOID or tok.endswith("/>"):
        return name, 0
    return name, 1


def cite(page):
    toks = TOKEN.findall(page)
    out = []
    i, raw = 0, None
    while i < len(toks):
        tok = toks[i]
        if tok.startswith("<"):
            name, d = tag_info(tok)
            if raw:
                if d < 0 and name == raw:
                    raw = None
            elif d > 0 and name in RAW:
                raw = name
            out.append(tok)
            i += 1
            continue
        if raw or OPEN not in tok:
            out.append(tok)
            i += 1
            continue
        # a text token holding at least one "(Source:"
        start = tok.index(OPEN)
        out.append(tok[:start])
        end = close_at(toks, i, start)
        if end is None:  # unbalanced: leave this one as it is, carry on after its "("
            out.append(OPEN)
            toks[i] = tok[start + len(OPEN):]
            continue
        j, k = end
        if j == i:
            out.append('<span class="cite">' + tok[start:k + 1] + "</span>")
        else:
            out.append('<span class="cite">' + tok[start:])
            out.extend(toks[i + 1:j])
            out.append(toks[j][:k + 1] + "</span>")
            tok = toks[j]
            i = j
        toks[i] = tok[k + 1:]
    return "".join(out)


def close_at(toks, i, start):
    """From the '(' at toks[i][start], the (token, offset) of its matching ')', or None if it isn't found at the
    same element depth (or a raw-text element or the end of a block gets in the way first)."""
    depth, level = 0, 0
    j, pos = i, start
    while j < len(toks):
        tok = toks[j]
        if tok.startswith("<"):
            name, d = tag_info(tok)
            if name in RAW and d:
                return None
            level += d
            if level < 0:
                return None
        else:
            for k in range(pos, len(tok)):
                c = tok[k]
                if c == "(":
                    depth += 1
                elif c == ")":
                    depth -= 1
                    if depth == 0:
                        return (j, k) if level == 0 else None
        j += 1
        pos = 0
    return None
